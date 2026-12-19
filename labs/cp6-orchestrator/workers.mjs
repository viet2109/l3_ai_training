/**
 * FakeModel cho Lab CP6: "lead" lập kế hoạch + các worker. Hoàn toàn xác định (deterministic), không gọi API.
 * Worker bắt đầu từ bộ case tốt (shared/fixtures) rồi CỐ Ý mắc lỗi ở vòng 1 và sửa khi nhận góp ý,
 * để bạn quan sát evaluator-optimizer, retry và circuit breaker.
 * Đừng học "trí tuệ" ở file này: nó chỉ là diễn viên đóng vai model. Thứ cần học nằm ở orchestrator.mjs.
 */
import { goodDoc } from '../shared/lib/testcases.mjs';
import { TransientError, PermanentError } from '../shared/lib/resilience.mjs';
import { short } from '../shared/lib/fmt.mjs';

/** Lời gọi model của lead để lập kế hoạch. */
export const LEAD = { latencyMs: 1500, tokens: 900 };

export const WORKER_INFO = {
  functional: { label: 'chức năng', latencyMs: 4200, tokens: 2600 },
  edge: { label: 'negative & biên', latencyMs: 5100, tokens: 3100 },
  regression: { label: 'tái hiện lỗi', latencyMs: 4800, tokens: 2900 },
  security: { label: 'bảo mật', latencyMs: 3600, tokens: 2200 },
};

/**
 * Chỗ story còn bỏ ngỏ mà model hay tự "lấp" bằng con số nghĩ ra (xem open_questions của story).
 * stubborn = góp ý chung chung không sửa được: model tin đó là nghiệp vụ hợp lý → phải hỏi PO, không phải thêm vòng.
 */
const INVENTED = {
  'US-102': {
    stubborn: false,
    case: { title: 'Link mở sau 24 giờ bị từ chối', type: 'boundary', ac_refs: ['AC3'], steps: ['Gửi link đặt lại cho an.nguyen@example.com', 'Chờ 25 giờ rồi mở link'], test_data: 'link gửi cho an.nguyen@example.com, mở sau 25 giờ', expected: 'Hiển thị "Link đã hết hiệu lực" vì link chỉ có hiệu lực 24 giờ' },
  },
  'US-104': {
    stubborn: true,
    case: { title: 'Đơn dưới giá trị tối thiểu không dùng được mã', type: 'negative', ac_refs: ['AC1'], steps: ['Tạo giỏ hàng tạm tính 150.000đ', 'Nhập mã GIAM10', 'Bấm Áp dụng'], test_data: 'mã=GIAM10; tạm tính=150.000đ', expected: 'Hiển thị "Đơn tối thiểu 200.000đ mới dùng được mã"; tổng tiền giữ nguyên' },
  },
};

/**
 * Lead lập kế hoạch: cần những worker nào, ai lo phần nào của từng AC.
 * (Bản giả lập đọc loại case trong fixture; lead thật sẽ đọc story và quyết định.)
 */
export function makePlan(story, route) {
  const fixture = goodDoc(story).cases;
  const second = route === 'bug' ? 'regression' : 'edge';
  const hasSecurity = fixture.some((tc) => tc.type === 'security');
  const workers = ['functional', second, ...(hasSecurity ? ['security'] : [])];
  const ownerOf = (tc) => (tc.type === 'positive' ? 'functional' : tc.type === 'security' ? 'security' : second);
  const assigned = Object.fromEntries(workers.map((w) => [w, fixture.filter((tc) => ownerOf(tc) === w)]));

  // Ai chịu trách nhiệm nhánh "không suôn sẻ" (negative/biên/bảo mật) của từng AC.
  const negOwner = {};
  for (const tc of fixture) if (tc.type !== 'positive') for (const ac of tc.ac_refs) negOwner[ac] ??= ownerOf(tc);

  const acsOf = (w) => [...new Set(assigned[w].flatMap((tc) => tc.ac_refs))];
  const acText = (id) => short(story.acceptance_criteria.find((a) => a.id === id)?.text ?? '', 55);
  const reasonOf = {
    functional: () => `case positive cho ${acsOf('functional').join(', ')}`,
    edge: () => `case negative/biên cho ${acsOf('edge').join(', ')}`,
    regression: () => `tái hiện bước lỗi + case biên cho ${acsOf('regression').join(', ')}`,
    security: () => acsOf('security').map((id) => `${id} (“${acText(id)}”)`).join('; '),
  };
  const notes = hasSecurity ? [] : ['Không AC nào cần góc nhìn bảo mật riêng → không tạo worker bảo mật (fan-out nhỏ hơn = rẻ hơn)'];
  return { workers, assigned, negOwner, reasons: Object.fromEntries(workers.map((w) => [w, reasonOf[w]()])), notes };
}

const VAGUE_EXPECTED = 'Hệ thống xử lý thành công';
const lastAcWithCases = (cases) => cases.flatMap((tc) => tc.ac_refs).at(-1);

/**
 * Một lời gọi worker. round 1 = viết lần đầu; round ≥ 2 = sửa theo góp ý của optimizer.
 * inject: lỗi giả lập do orchestrator yêu cầu ('timeout' | '429' | '400').
 */
export async function runWorker(worker, { story, plan, round, inject, timeoutMs }) {
  const info = WORKER_INFO[worker];
  const revising = round > 1;
  const scale = revising ? 0.7 : 1; // sửa thì ngắn hơn viết mới

  if (inject === 'timeout') throw new TransientError(`timeout: không phản hồi sau ${timeoutMs / 1000}s`, { code: 'ETIMEDOUT', elapsedMs: timeoutMs });
  if (inject === '429') throw new TransientError('429 rate_limit_error (retry-after: 2)', { status: 429, retryAfterMs: 2000, elapsedMs: 300 });
  if (inject === '400') throw new PermanentError('400 invalid_request_error: brief vượt giới hạn độ dài', { status: 400, elapsedMs: 200 });

  let cases = structuredClone(plan.assigned[worker]);
  let note = '';
  const inv = INVENTED[story.id];

  if (worker === 'functional' && !revising && cases.length) {
    // Vòng 1: một case dữ liệu chung chung, case cuối kết quả mơ hồ + trích sai ID AC (đánh số AC lệch).
    const i = Math.min(1, cases.length - 1);
    if (/\d/.test(cases[i].expected)) cases[i].expected = VAGUE_EXPECTED;
    else cases[i].test_data = 'dữ liệu hợp lệ';
    const last = cases.at(-1);
    last.expected = VAGUE_EXPECTED;
    last.ac_refs = [`AC${story.acceptance_criteria.length + 1}`];
  }

  if (worker === 'edge' || worker === 'regression') {
    if (!revising) {
      // Vòng 1: bỏ sót AC cuối, và tự "lấp" chỗ story bỏ ngỏ bằng một con số.
      const skip = lastAcWithCases(cases);
      cases = cases.filter((tc) => !tc.ac_refs.includes(skip));
      if (inv) cases.push(structuredClone(inv.case));
    } else if (inv?.stubborn) {
      cases.push(structuredClone(inv.case));
      note = 'vẫn giữ case có con số (model tin đó là nghiệp vụ hợp lý)';
      if (round >= 3) {
        // Sửa quá tay: bỏ luôn một case biên để "gọn", điểm có thể TỤT so với vòng trước.
        const b = cases.findIndex((tc) => tc.type === 'boundary');
        if (b >= 0) cases.splice(b, 1);
        note = 'vẫn giữ con số, lại bỏ mất một case biên để "gọn hơn"';
      }
    } else {
      note = 'bổ sung case thiếu, bỏ con số không có nguồn';
    }
  }

  if (revising && !note) note = 'sửa theo góp ý';
  return { cases, ms: Math.round(info.latencyMs * scale), tokens: Math.round(info.tokens * scale), note };
}
