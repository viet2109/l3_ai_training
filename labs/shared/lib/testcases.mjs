/**
 * Kiểm tra bộ test case: schema + luật nghiệp vụ. Dùng chung cho CP4 (completion gate),
 * CP5 (integrator), CP6 (evaluator), CP7 (gate_output), CP8 (hook validate-after-write).
 */
import { readFileSync } from 'node:fs';
import { validateSchema } from './schema.mjs';
import { storyCorpus } from './stories.mjs';

export const SCHEMA = JSON.parse(readFileSync(new URL('../testcases.schema.json', import.meta.url), 'utf8'));

// Dữ liệu test "chung chung" mà reviewer sẽ trả lại.
export const GENERIC = /^\s*(dữ liệu|data|giá trị|input|thông tin)?\s*(hợp lệ|không hợp lệ|bất kỳ|đúng|sai|valid|invalid|any|tbd|n\/a|\.\.\.|…)\s*\.?\s*$/iu;

/**
 * @returns {{ok:boolean, errors:string[], warnings:string[], stats:object|null}}
 */
export function validateTestcases(doc, { story } = {}) {
  const errors = validateSchema(SCHEMA, doc);
  const warnings = [];
  if (errors.length) return { ok: false, errors, warnings, stats: null };

  const acIds = doc.acceptance_criteria.map((a) => a.id);

  const seen = new Set();
  doc.cases.forEach((tc, i) => {
    if (seen.has(tc.id)) errors.push(`cases[${i}].id: trùng ID ${tc.id}`);
    seen.add(tc.id);
    for (const ref of tc.ac_refs) {
      if (!acIds.includes(ref)) errors.push(`cases[${i}] (${tc.id}).ac_refs: ${ref} không có trong acceptance_criteria [${acIds.join(', ')}]`);
    }
    if (GENERIC.test(tc.test_data)) errors.push(`cases[${i}] (${tc.id}).test_data: "${tc.test_data}" quá chung chung, cần giá trị cụ thể`);
  });

  if (story) {
    if (doc.story_id !== story.id) errors.push(`story_id: là ${doc.story_id} nhưng đang kiểm tra story ${story.id}`);
    const storyIds = (story.acceptance_criteria || []).map((a) => a.id);
    for (const id of storyIds) if (!acIds.includes(id)) errors.push(`acceptance_criteria: thiếu ${id} của story ${story.id}`);
    for (const id of acIds) if (!storyIds.includes(id)) errors.push(`acceptance_criteria: ${id} không có trong story ${story.id} (AC bịa?)`);
    warnings.push(...inventedNumbers(doc, story));
  }

  const coverage = Object.fromEntries(acIds.map((id) => [id, { positive: 0, negative: 0 }]));
  for (const tc of doc.cases) {
    for (const ref of tc.ac_refs) {
      if (!coverage[ref]) continue;
      if (tc.type === 'positive') coverage[ref].positive++;
      else coverage[ref].negative++; // negative / boundary / security đều tính là nhánh "không suôn sẻ"
    }
  }
  for (const [id, cv] of Object.entries(coverage)) {
    if (!cv.positive) errors.push(`độ phủ: ${id} chưa có case positive`);
    if (!cv.negative) errors.push(`độ phủ: ${id} chưa có case negative/boundary/security`);
  }

  const byType = {};
  for (const tc of doc.cases) byType[tc.type] = (byType[tc.type] || 0) + 1;
  return { ok: errors.length === 0, errors, warnings, stats: { cases: doc.cases.length, byType, coverage } };
}

const numbersIn = (s) => String(s).match(/\d+(?:[.,]\d+)*/g) || [];

/**
 * Heuristic "bịa nghiệp vụ": con số trong kết quả mong đợi mà không có trong story
 * và cũng không có trong dữ liệu test của chính case đó (ví dụ "khoá sau 5 lần" khi story không nói).
 */
export function inventedNumbers(doc, story) {
  const corpus = new Set(numbersIn(storyCorpus(story)));
  const out = [];
  for (const tc of doc.cases || []) {
    const local = new Set(numbersIn([tc.test_data, ...(tc.steps || []), ...(tc.preconditions || [])].join(' ')));
    for (const n of numbersIn(tc.expected)) {
      if (!corpus.has(n) && !local.has(n)) out.push(`${tc.id}.expected có số "${n}" không có trong story hay test_data (nghi bịa nghiệp vụ)`);
    }
  }
  return out;
}

const FIXTURES = JSON.parse(readFileSync(new URL('../fixtures/testcases.json', import.meta.url), 'utf8'));

/** Bộ test case "tốt" mẫu cho một story (bản sao, sửa thoải mái). */
export function goodDoc(story) {
  const cases = FIXTURES[story.id];
  if (!cases) throw new Error(`Chưa có fixture test case cho ${story.id}`);
  return {
    story_id: story.id,
    acceptance_criteria: structuredClone(story.acceptance_criteria || []),
    cases: structuredClone(cases),
  };
}

/** Đọc + parse + validate một file JSON test case. */
export function validateFile(path, opts) {
  let doc;
  try {
    doc = JSON.parse(readFileSync(path, 'utf8'));
  } catch (e) {
    return { ok: false, errors: [`${path}: không đọc/parse được JSON (${e.message})`], warnings: [], stats: null };
  }
  return validateTestcases(doc, opts);
}
