/**
 * 4 bước của workflow CP7. Mỗi bước nhận ctx và trả về:
 *   { status: 'ok', ctx, info }            → đi tiếp
 *   { status: 'reject', reason, action }   → chuyển người (human queue)
 *   hoặc NÉM lỗi: TransientError → runner retry; lỗi khác → dead-letter queue.
 * gate_story và route là CODE (không tốn tiền). generate gọi model. gate_output là code + sửa tối đa max_repairs lần.
 */
import { classifyStory, routeDecision } from '../shared/lib/router.mjs';
import { findInjection } from '../shared/lib/injection.mjs';
import { validateTestcases } from '../shared/lib/testcases.mjs';
import { PermanentError } from '../shared/lib/resilience.mjs';
import { short } from '../shared/lib/fmt.mjs';

const vn = (x) => Number(x).toFixed(2).replace('.', ',');

const VAGUE = /(?<![\p{L}\p{N}])(nhiều lần|một số|vài|nhanh chóng|dễ dùng|thân thiện|hợp lý|phù hợp|tối ưu|v\.v\.?)(?![\p{L}\p{N}])/giu;

/** Bước 1 · gate_story: story đủ chất lượng để đáng tốn tiền sinh test case chưa? Fail fast. */
export function checkStoryQuality(ctx) {
  const { story } = ctx;
  const inj = findInjection(story.text);
  if (inj.length) {
    return {
      status: 'reject',
      reason: `nghi prompt injection (${inj[0].signals.join(', ')}): "${short(inj[0].sentence, 60)}"`,
      action: 'Gỡ câu lạ khỏi story và báo bảo mật; KHÔNG đưa story này cho model',
    };
  }
  const t = story.text;
  const problems = [];
  const userStory = /(^|\n)\s*là\s[^\n]*tôi muốn/i.test(t);
  const bugReport = /bước tái hiện/i.test(t) && /kết quả mong đợi/i.test(t);
  if (!userStory && !bugReport) problems.push('không theo mẫu "Là…, tôi muốn…, để…" hay mẫu báo lỗi');
  if (userStory && !/\sđể\s/i.test(t)) problems.push('thiếu "để…" (giá trị, vì sao cần)');
  if (!story.acceptance_criteria?.length) problems.push('chưa có AC');
  if (t.length < 40) problems.push('quá ngắn');
  const vague = [...new Set((t.match(VAGUE) || []).map((v) => v.toLowerCase()))];
  if (problems.length) {
    if (vague.length) problems.push(`từ mơ hồ: ${vague.map((v) => `"${v}"`).join(', ')}`);
    return {
      status: 'reject',
      reason: problems.join('; '),
      action: story.open_questions?.length ? `Hỏi PO: ${story.open_questions.join(' ')}` : 'Hỏi PO/BA bổ sung AC',
    };
  }
  const notes = vague.length ? [`từ mơ hồ: ${vague.join(', ')} (chưa chặn, nên hỏi lại)`] : [];
  return {
    status: 'ok',
    ctx: { ...ctx, notes: [...ctx.notes, ...notes] },
    info: `${userStory ? 'đúng mẫu user story' : 'đúng mẫu báo lỗi'}, có ${story.acceptance_criteria.length} AC, không thấy dấu hiệu injection`,
  };
}

/** Bước 2 · route: phân loại bằng luật + ngưỡng tin cậy (≥ high: chuyên biệt · low–high: generic + review · < low: người). */
export function routeStory(ctx, { cfg }) {
  const r = classifyStory(ctx.story);
  const decision = routeDecision(r.confidence, cfg.confidence);
  if (decision === 'human') {
    return {
      status: 'reject',
      reason: `router không chắc: "${r.route}" confidence ${vn(r.confidence)} < ${vn(cfg.confidence.low)} (${r.reason})`,
      action: 'Phân loại thủ công; nếu loại story này lặp lại → thêm nhánh routing mới + eval',
    };
  }
  const branch = decision === 'specialized' ? r.route : 'generic';
  const notes = decision === 'generic_review' ? [`cần review: router không chắc (${r.route} ${vn(r.confidence)}) → nhánh generic`] : [];
  return {
    status: 'ok',
    ctx: { ...ctx, route: r, branch, needsReview: decision === 'generic_review', notes: [...ctx.notes, ...notes] },
    info: `${r.route} ${vn(r.confidence)} → nhánh ${branch}${decision === 'generic_review' ? ' + nhãn "cần review"' : ''} (prompts/${branch}.${cfg.prompt_version}.md)`,
  };
}

/** Bước 3 · generate: gọi model theo prompt của nhánh. */
export async function generateCases(ctx, deps) {
  const res = await deps.callModel(ctx);
  return {
    status: 'ok',
    ctx: { ...ctx, doc: res.doc },
    info: `${res.doc.cases.length} case (${res.tokensIn.toLocaleString('vi-VN')} token vào → ${res.tokensOut.toLocaleString('vi-VN')} token ra)`,
  };
}

/** Bước 4 · gate_output: schema + mỗi AC có positive & negative. Sai thì sửa CÓ GIỚI HẠN, gửi kèm lỗi cụ thể. */
export async function validateCases(ctx, deps) {
  let doc = ctx.doc;
  for (let repair = 0; ; repair++) {
    const check = validateTestcases(doc, { story: ctx.story });
    if (check.ok) {
      return {
        status: 'ok',
        ctx: { ...ctx, doc, repairs: repair },
        info: `schema + độ phủ OK${repair ? ` sau ${repair} lần sửa` : ''}${check.warnings.length ? ` · ${check.warnings.length} cảnh báo` : ''}`,
      };
    }
    if (repair >= deps.cfg.max_repairs) throw new PermanentError(`output vẫn sai sau ${repair} lần sửa: ${check.errors[0]}`);
    deps.log(`  ✘ output sai: ${check.errors[0]} → sửa lần ${repair + 1}/${deps.cfg.max_repairs}, gửi kèm lỗi cụ thể`);
    doc = (await deps.callModel(ctx, check.errors)).doc;
  }
}
