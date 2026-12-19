/**
 * Bộ phân loại story bằng LUẬT (từ khoá), trả về { route, confidence, reason }.
 * Dùng chung cho CP6 (orchestrator) và CP7 (workflow).
 * Bài học: đo xem luật đơn giản đã đủ tốt chưa, trước khi tốn một lời gọi model cho việc phân loại.
 */
const RULES = {
  api: [
    ['api', /\bapi\b/], ['endpoint', /\bendpoint\b/], ['GET /', /\bget \//], ['POST /', /\bpost \//],
    ['json', /\bjson\b/], ['response', /\bresponse\b/], ['request', /\brequest\b/], ['token', /\btoken\b/],
    ['webhook', /\bwebhook\b/], ['mã HTTP', /(?<![\d.,])(200|201|400|401|403|404|500)(?![\d.,])/],
  ],
  ui: [
    ['màn hình', /màn hình/], ['trang', /\btrang\b/], ['nút', /\bnút\b/], ['bấm', /\bbấm\b/],
    ['hiển thị', /hiển thị/], ['ô nhập', /ô nhập/], ['giao diện', /giao diện/], ['form', /\bform\b/],
    ['chọn file', /chọn file/], ['thông báo', /thông báo/],
  ],
  bug: [
    ['bug', /\bbug\b/], ['tái hiện', /tái hiện/], ['kết quả thực tế', /kết quả thực tế/],
    ['kết quả mong đợi', /kết quả mong đợi/], ['sau khi sửa', /sau khi sửa/], ['crash', /\bcrash\b/],
    ['hồi quy', /hồi quy|regression/],
  ],
};

export const ROUTES = Object.keys(RULES);

export function classifyStory(story) {
  const text = `${story.title}\n${story.text}`.toLowerCase();
  const hits = Object.fromEntries(
    Object.entries(RULES).map(([route, rules]) => [route, rules.filter(([, re]) => re.test(text)).map(([label]) => label)]),
  );
  const total = Object.values(hits).reduce((n, v) => n + v.length, 0);
  if (total === 0) {
    return { route: 'unknown', confidence: 0, reason: 'Không khớp từ khoá nào của api/ui/bug: loại story mới?' };
  }
  const [route, top] = Object.entries(hits).sort((a, b) => b[1].length - a[1].length)[0];
  // Ít bằng chứng (dưới 3 từ khoá) thì hạ độ tin cậy; không bao giờ tự tin tuyệt đối.
  const raw = total >= 3 ? top.length / total : top.length / (total + 2);
  const reason = Object.entries(hits).filter(([, v]) => v.length).map(([k, v]) => `${k}: ${v.join(', ')}`).join(' · ');
  return { route, confidence: Math.round(Math.min(0.95, raw) * 100) / 100, reason };
}

/** Quyết định theo ngưỡng tin cậy (bảng ở CP7 mục 3). */
export function routeDecision(confidence, { high = 0.8, low = 0.5 } = {}) {
  if (confidence >= high) return 'specialized';
  if (confidence >= low) return 'generic_review';
  return 'human';
}
