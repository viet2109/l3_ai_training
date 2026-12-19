#!/usr/bin/env node
/**
 * Lab CP5 · Fan-out có giới hạn + hợp nhất có bằng chứng (mô phỏng, không tốn API).
 *   npm run cp5 -- --story US-102
 * Coordinator: kiểm tra brief đủ 7 phần → chạy 3 worker SONG SONG → kiểm hợp đồng đầu ra → retry ≤ 1 với brief chỉnh lại
 * Integrator (MỘT người chịu trách nhiệm): gộp case, bỏ trùng, loại khẳng định thiếu bằng chứng, ghi mâu thuẫn vào decision log.
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from '../shared/lib/args.mjs';
import { getStory } from '../shared/lib/stories.mjs';
import { SCHEMA, validateTestcases } from '../shared/lib/testcases.mjs';
import { validateSchema } from '../shared/lib/schema.mjs';
import { c, OK, FAIL, WARN, title } from '../shared/lib/fmt.mjs';
import { WORKERS } from './workers.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const OUT = join(HERE, 'out');
const LIMITS = { MAX_FANOUT: 3, MAX_DEPTH: 1, WORKER_RETRY: 1 };
const BRIEF_PARTS = [
  ['Mục tiêu', /mục tiêu/i], ['Phạm vi & ngoài phạm vi', /phạm vi[\s\S]*ngoài phạm vi|ngoài phạm vi/i], ['Input', /input/i],
  ['Tool được phép', /tool được phép/i], ['Định dạng đầu ra', /định dạng đầu ra/i], ['Ngân sách', /ngân sách/i], ['Điều kiện dừng', /điều kiện dừng/i],
];
const CONTRACT = {
  type: 'object', required: ['status', 'cases', 'claims', 'open_questions'], additionalProperties: false,
  properties: {
    status: { enum: ['done', 'blocked'] },
    cases: { type: 'array', items: SCHEMA.properties.cases.items },
    claims: { type: 'array', items: { type: 'object', required: ['topic', 'claim', 'evidence'], properties: { topic: { type: 'string' }, claim: { type: 'string' }, evidence: { type: 'string' } } } },
    open_questions: { type: 'array', items: { type: 'string' } },
  },
};

const args = parseArgs();
const story = getStory(String(args.story || 'US-102').toUpperCase());
const log = (who, msg) => console.log(`${c.cyan(`[${who}]`.padEnd(20))} ${msg}`);
const events = [];

title(`CP5 · Multi-agent cho ${story.id} · ${story.title}`);
if (!story.acceptance_criteria.length) {
  log('coordinator', `${FAIL} ${story.id} chưa có AC: không có gì để chia việc → không fan-out, hỏi lại BA/PO.`);
  process.exit(1);
}

// ---------------------------------------------------------------- 1) Kiểm tra brief trước khi giao
const names = Object.keys(WORKERS);
if (names.length > LIMITS.MAX_FANOUT) { log('coordinator', `${FAIL} fan-out ${names.length} > ${LIMITS.MAX_FANOUT}`); process.exit(1); }
const briefs = {};
for (const n of names) {
  const text = readFileSync(join(HERE, 'briefs', WORKERS[n].brief), 'utf8').replaceAll('{{STORY_ID}}', story.id);
  const missing = BRIEF_PARTS.filter(([, re]) => !re.test(text)).map(([p]) => p);
  if (missing.length) { log('coordinator', `${FAIL} brief ${WORKERS[n].brief} thiếu: ${missing.join(', ')} → không giao việc`); process.exit(1); }
  briefs[n] = text;
}
log('coordinator', `${OK} 3/3 brief đủ 7 phần · giới hạn: fan-out ≤ ${LIMITS.MAX_FANOUT}, độ sâu ≤ ${LIMITS.MAX_DEPTH}, retry worker ≤ ${LIMITS.WORKER_RETRY}`);
log('coordinator', `Fan-out ${names.length} worker SONG SONG, mỗi worker một ngữ cảnh riêng…`);

// ---------------------------------------------------------------- 2) Chạy song song, kiểm hợp đồng, retry có giới hạn
async function runWithContract(name) {
  let brief = briefs[name], tokens = 0, ms = 0;
  for (let attempt = 0; attempt <= LIMITS.WORKER_RETRY; attempt++) {
    const r = await WORKERS[name].run({ story, brief, attempt });
    tokens += r.tokens; ms += r.ms;
    if (r.delegate) {
      log(name, `${WARN} cố giao việc cho worker con "${r.delegate.to}" (${r.delegate.task}) → ${c.red('CHẶN')}: độ sâu tối đa ${LIMITS.MAX_DEPTH}, worker không được giao việc tiếp`);
      events.push({ type: 'depth_block', worker: name, detail: r.delegate });
    }
    const errors = r.output ? validateSchema(CONTRACT, r.output) : ['trả về văn bản tự do, không phải JSON theo "Định dạng đầu ra"'];
    if (!errors.length) {
      log(name, `${OK} lần ${attempt + 1}: ${r.output.cases.length} case, ${r.output.claims.length} khẳng định (${r.ms} ms mô phỏng)`);
      return { name, ok: true, output: r.output, attempts: attempt + 1, tokens, ms };
    }
    log(name, `${FAIL} lần ${attempt + 1}: sai hợp đồng đầu ra: ${errors[0]}`);
    if (attempt < LIMITS.WORKER_RETRY) {
      brief += `\n\n## Ghi chú lần ${attempt + 2} (coordinator)\nLần trước sai hợp đồng: ${errors.join('; ')}. CHỈ trả về JSON đúng mục "Định dạng đầu ra".`;
      log(name, `↻ retry 1 lần với brief ĐÃ CHỈNH (thêm lỗi cụ thể), không chạy lại y nguyên`);
      events.push({ type: 'retry', worker: name, reason: errors[0] });
    }
  }
  log(name, `${FAIL} hết lượt retry → bỏ phần việc này, báo người (kết quả sẽ bị gắn nhãn thiếu)`);
  return { name, ok: false, attempts: LIMITS.WORKER_RETRY + 1, tokens, ms };
}

const started = Date.now();
const results = await Promise.all(names.map(runWithContract));
const wallMs = Date.now() - started;

// ---------------------------------------------------------------- 3) Integrator: một người chịu trách nhiệm hợp nhất
log('integrator', 'Hợp nhất kết quả…');
const decisions = [];
const accepted = [], rejected = [];
const cases = [], provenance = {}, seen = new Map();
let openQuestions = [];

for (const r of results.filter((x) => x.ok)) {
  for (const tc of r.output.cases) {
    const key = `${tc.ac_refs.join('+')}|${tc.test_data}`;
    if (seen.has(key)) {
      decisions.push({ conflict: `Case trùng cho ${tc.ac_refs.join('+')} giữa ${seen.get(key)} và ${r.name} (cùng dữ liệu test)`, choice: `Giữ bản của ${seen.get(key)}, bỏ bản của ${r.name}`, reason: 'Cùng AC + cùng dữ liệu = cùng một phép thử; giữ 1 bản để không đếm trùng độ phủ', who: 'Integrator' });
      continue;
    }
    seen.set(key, r.name);
    const id = `TC-${String(cases.length + 1).padStart(2, '0')}`;
    provenance[id] = r.name;
    cases.push({ ...tc, id });
  }
  for (const cl of r.output.claims) (cl.evidence.trim() ? accepted : rejected).push({ ...cl, worker: r.name });
  openQuestions.push(...r.output.open_questions);
}

for (const cl of rejected) log('integrator', `${FAIL} loại khẳng định THIẾU BẰNG CHỨNG của ${cl.worker}: "${cl.claim}"`);

// Mâu thuẫn: cùng chủ đề nhưng nội dung khác nhau → nêu ra, không "hoà"
const byTopic = new Map();
for (const cl of [...accepted, ...rejected]) byTopic.set(cl.topic, [...(byTopic.get(cl.topic) || []), cl]);
for (const [topic, list] of byTopic) {
  if (new Set(list.map((x) => x.claim)).size < 2) continue;
  const sourced = list.filter((x) => x.evidence.trim());
  const desc = list.map((x) => `${x.worker}: "${x.claim}"${x.evidence.trim() ? '' : ' (không nguồn)'}`).join(' vs ');
  decisions.push({ conflict: `${topic}: ${desc}`, choice: 'Ghi vào open_questions, không chọn con số nào', reason: `${list.filter((x) => !x.evidence.trim()).map((x) => x.worker).join(', ') || 'Không bên nào'} không trích được nguồn; ${sourced.map((x) => x.evidence).join('; ') || 'story không nêu'}`, who: 'Integrator → hỏi PO' });
  log('integrator', `${WARN} mâu thuẫn "${topic}" → decision log + open_questions (không "hoà" hai ý)`);
  openQuestions.push(topic.endsWith('?') ? topic : `${topic}?`);
}
openQuestions = [...new Set(openQuestions)];

const doc = { story_id: story.id, acceptance_criteria: story.acceptance_criteria, cases, open_questions: openQuestions };
const check = validateTestcases(doc, { story });
const failedWorkers = results.filter((r) => !r.ok).map((r) => r.name);
const status = !check.ok ? 'needs_review' : failedWorkers.length ? 'partial' : 'done';
log('integrator', `${check.ok ? OK : FAIL} ${cases.length} case sau khi bỏ trùng · validator: ${check.ok ? 'OK' : check.errors[0]}`);

// ---------------------------------------------------------------- 4) Ghi kết quả
mkdirSync(OUT, { recursive: true });
const integrated = {
  story_id: story.id,
  status,
  labels: failedWorkers.map((w) => `thiếu phần việc của worker ${w}`),
  testcases: doc,
  provenance,
  claims_accepted: accepted,
  claims_rejected: rejected.map((x) => ({ ...x, reason: 'Không có bằng chứng (nguồn/trích dẫn)' })),
  harness_events: events,
  metrics: { workers: results.map(({ name, ok, attempts, tokens, ms }) => ({ name, ok, attempts, tokens, ms })), wall_ms: wallMs, sequential_ms_estimate: results.reduce((a, r) => a + r.ms, 0) },
};
writeFileSync(join(OUT, `${story.id}.integrated.json`), JSON.stringify(integrated, null, 2));

const md = [
  `# Decision log · ${story.id}`,
  '',
  '| # | Xung đột | Lựa chọn | Lý do / bằng chứng | Ai quyết |',
  '|---|---|---|---|---|',
  ...(decisions.length ? decisions.map((d, i) => `| ${i + 1} | ${d.conflict} | ${d.choice} | ${d.reason} | ${d.who} |`) : ['| - | Không có xung đột | - | - | Integrator |']),
  '',
  '## Khẳng định bị loại vì thiếu bằng chứng',
  ...(rejected.length ? rejected.map((x) => `- ${x.worker}: "${x.claim}"`) : ['- (không có)']),
  '',
  '## Sự kiện harness',
  ...events.map((e) => (e.type === 'retry' ? `- Retry 1 lần: worker ${e.worker} (lý do: ${e.reason}) với brief đã chỉnh` : `- Chặn giao việc: worker ${e.worker} → "${e.detail.to}" (vượt độ sâu ${LIMITS.MAX_DEPTH})`)),
  '',
].join('\n');
writeFileSync(join(OUT, 'decision-log.md'), md);

const tokens = results.reduce((a, r) => a + r.tokens, 0);
console.log(`\nTrạng thái: ${status === 'done' ? c.green(status) : c.yellow(status)} · ${cases.length} case · ${decisions.length} quyết định · token mô phỏng ${tokens.toLocaleString('vi-VN')}`);
console.log(`Thời gian mô phỏng: song song ≈ ${Math.max(...results.map((r) => r.ms))} ms (đo thật ${wallMs} ms) vs tuần tự ≈ ${integrated.metrics.sequential_ms_estimate} ms`);
console.log(c.dim(`Kết quả: cp5-multi-agent/out/${story.id}.integrated.json · cp5-multi-agent/out/decision-log.md`));
