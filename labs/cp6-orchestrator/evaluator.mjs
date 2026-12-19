/**
 * Evaluator ĐỘC LẬP cho Lab CP6: chỉ nhìn bộ case + story + rubric, không thấy "lý lẽ" của worker.
 * Mọi tiêu chí ở đây chấm bằng code (grounded). Trong dự án thật, phần cần phán đoán mới giao cho model,
 * với prompt và ngữ cảnh khác generator.
 */
import { readFileSync } from 'node:fs';
import { GENERIC, inventedNumbers, validateTestcases } from '../shared/lib/testcases.mjs';

// Kết quả mong đợi không quan sát/đo được.
const VAGUE = /^\s*(hệ thống\s+)?(xử lý\s+)?(thành công|ok|đúng|hợp lệ|chạy đúng|hoạt động (bình thường|đúng)|như mong đợi|đúng như (mong đợi|yêu cầu)|không (có )?lỗi)\s*\.?\s*$/iu;

const CHECKS = {
  /** Tỉ lệ ô (AC × {positive, negative/biên}) đã có case. */
  coverage(doc, story, issues) {
    const ids = story.acceptance_criteria.map((a) => a.id);
    const slots = Object.fromEntries(ids.map((id) => [id, { positive: false, negative: false }]));
    for (const tc of doc.cases) {
      for (const ref of tc.ac_refs || []) if (slots[ref]) slots[ref][tc.type === 'positive' ? 'positive' : 'negative'] = true;
    }
    let covered = 0;
    for (const [id, s] of Object.entries(slots)) {
      if (s.positive) covered++;
      else issues.push({ criterion: 'coverage', ac: id, kind: 'positive', msg: `${id} thiếu case positive` });
      if (s.negative) covered++;
      else issues.push({ criterion: 'coverage', ac: id, kind: 'negative', msg: `${id} thiếu case negative/biên` });
    }
    return ids.length ? covered / (2 * ids.length) : 0;
  },
  /** Tỉ lệ case có dữ liệu cụ thể và kết quả mong đợi quan sát được. */
  concrete(doc, story, issues) {
    let good = 0;
    for (const tc of doc.cases) {
      const bad = [];
      if (GENERIC.test(tc.test_data || '')) bad.push(`dữ liệu "${tc.test_data}" chung chung`);
      if (VAGUE.test(tc.expected || '')) bad.push(`kết quả "${tc.expected}" không quan sát được`);
      if (bad.length) issues.push({ criterion: 'concrete', case: tc.id, msg: `${tc.id}: ${bad.join('; ')}` });
      else good++;
    }
    return doc.cases.length ? good / doc.cases.length : 0;
  },
  /** Tỉ lệ case trích AC có thật. */
  traceable(doc, story, issues) {
    const ids = story.acceptance_criteria.map((a) => a.id);
    let good = 0;
    for (const tc of doc.cases) {
      const refs = tc.ac_refs || [];
      const wrong = refs.filter((r) => !ids.includes(r));
      if (!refs.length || wrong.length) {
        issues.push({ criterion: 'traceable', case: tc.id, msg: `${tc.id}: trích ${wrong.join(', ') || '(trống)'}, story chỉ có ${ids.join(', ')}` });
      } else good++;
    }
    return doc.cases.length ? good / doc.cases.length : 0;
  },
  /** Mỗi con số không có nguồn (không có trong story, không có trong dữ liệu của chính case) trừ 0,5. */
  no_invent(doc, story, issues) {
    const found = inventedNumbers(doc, story);
    for (const msg of found) issues.push({ criterion: 'no_invent', case: msg.match(/^TC-\d+/)?.[0], msg });
    return Math.max(0, 1 - 0.5 * found.length);
  },
};

export function loadRubric(path) {
  const r = JSON.parse(readFileSync(path, 'utf8'));
  const problems = [];
  if (!(r.threshold > 0 && r.threshold <= 1)) problems.push('threshold phải trong (0, 1]');
  if (!Number.isInteger(r.max_rounds) || r.max_rounds < 1) problems.push('max_rounds phải là số nguyên ≥ 1');
  r.min_improvement ??= 0.03;
  const sum = (r.criteria || []).reduce((a, cr) => a + cr.weight, 0);
  if (Math.abs(sum - 1) > 0.001) problems.push(`tổng trọng số phải bằng 1 (đang là ${sum.toFixed(2)})`);
  for (const cr of r.criteria || []) if (!CHECKS[cr.id]) problems.push(`evaluator.mjs chưa có cách chấm tiêu chí "${cr.id}" (thêm hàm chấm vào CHECKS hoặc bỏ tiêu chí)`);
  if (problems.length) throw new Error(`rubric ${path} không hợp lệ:\n- ${problems.join('\n- ')}`);
  return r;
}

/**
 * @returns {{score:number, values:Object<string,number>, issues:object[], gate:{ok:boolean, errors:string[]}}}
 */
export function evaluate(doc, story, rubric) {
  const issues = [];
  const values = {};
  for (const cr of rubric.criteria) values[cr.id] = CHECKS[cr.id](doc, story, issues);
  const score = Math.round(rubric.criteria.reduce((a, cr) => a + cr.weight * values[cr.id], 0) * 1000) / 1000;
  // Gate cứng: schema + độ phủ + ID AC + dữ liệu chung chung. Điểm cao mà trượt gate vẫn KHÔNG đạt.
  const gate = validateTestcases(doc, { story });
  return { score, values, issues, gate: { ok: gate.ok, errors: gate.errors } };
}
