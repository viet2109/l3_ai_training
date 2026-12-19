#!/usr/bin/env node
/**
 * Lab CP6 · Orchestrator (mô phỏng: không tốn API, thời gian là thời gian MÔ PHỎNG).
 *   router (luật) → lead lập kế hoạch → worker SONG SONG (ngân sách chung, retry theo loại lỗi, circuit breaker)
 *   → tổng hợp (chỉ dùng case worker trả về) → evaluator độc lập chấm theo rubric → optimizer gửi góp ý đúng worker
 *   → lặp tối đa max_rounds; dừng khi đạt / không cải thiện / hết ngân sách; luôn giữ bản tốt nhất.
 *
 *   npm run cp6 -- --story US-102
 *   npm run cp6 -- --story US-102 --inject timeout     # worker bảo mật timeout liên tục → retry + circuit breaker
 *   npm run cp6 -- --story US-102 --budget-steps 5     # không đủ ngân sách → best-so-far + trạng thái
 *   npm run cp6 -- --story US-104 --threshold 0.95     # ngưỡng quá cao → dừng khi không cải thiện / đủ vòng
 * Tuỳ chọn khác: --inject 429|400 · --max-rounds N · --budget-tokens N · --deadline <giây> · --cooldown <giây> · --seed N · --rubric <file>
 */
import { writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs, num } from '../shared/lib/args.mjs';
import { getStory } from '../shared/lib/stories.mjs';
import { classifyStory, routeDecision } from '../shared/lib/router.mjs';
import { findInjection } from '../shared/lib/injection.mjs';
import { CircuitBreaker, backoffDelay, isTransient } from '../shared/lib/resilience.mjs';
import { rng } from '../shared/lib/rng.mjs';
import { c, OK, FAIL, WARN, title, table, short } from '../shared/lib/fmt.mjs';
import { loadRubric, evaluate } from './evaluator.mjs';
import { LEAD, WORKER_INFO, makePlan, runWorker } from './workers.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const OUT = join(HERE, 'out');
const RETRY = { maxAttempts: 3, timeoutMs: 8000 }; // mỗi lời gọi: tối đa 3 lần, mỗi lần chờ tối đa 8s

// ---------------------------------------------------------------- Tham số
const args = parseArgs();
let story, rubric, LIMITS, BREAKER, inject, rand;
try {
  story = getStory(String(args.story || 'US-102').toUpperCase());
  rubric = loadRubric(args.rubric ? resolve(String(args.rubric)) : join(HERE, 'rubric.json'));
  if (args.threshold !== undefined) rubric.threshold = num(args.threshold, 'threshold', { min: 0.01, max: 1 });
  if (args['max-rounds'] !== undefined) rubric.max_rounds = num(args['max-rounds'], 'max-rounds', { min: 1, max: 10 });
  LIMITS = {
    steps: num(args['budget-steps'] ?? 12, 'budget-steps', { min: 1, max: 200 }),
    tokens: num(args['budget-tokens'] ?? 40_000, 'budget-tokens', { min: 1000 }),
    timeMs: num(args.deadline ?? 120, 'deadline', { min: 1 }) * 1000,
    fanout: 4,
  };
  BREAKER = { threshold: 3, cooldownMs: num(args.cooldown ?? 3, 'cooldown', { min: 0 }) * 1000 };
  inject = args.inject === undefined ? null : String(args.inject);
  if (inject && !['timeout', '429', '400'].includes(inject)) throw new Error(`--inject chỉ nhận timeout | 429 | 400, bạn đã gửi "${inject}".`);
  rand = rng(num(args.seed ?? 7, 'seed'));
} catch (e) {
  console.error(`${FAIL} ${e.message}`);
  process.exit(2);
}

// Tên file kết quả theo kịch bản, để 4 lệnh của lab không ghi đè nhau.
const tag = [story.id,
  inject && `inject-${inject}`,
  args['budget-steps'] !== undefined && `budget-steps-${LIMITS.steps}`,
  args.threshold !== undefined && `threshold-${rubric.threshold}`,
  args['max-rounds'] !== undefined && `max-rounds-${rubric.max_rounds}`,
].filter(Boolean).join('.');

// ---------------------------------------------------------------- Trạng thái lần chạy
let clock = 0; // ms mô phỏng
const used = { steps: 0, tokens: 0 };
const events = [];
const labels = [];
const rounds = [];
let plan = null;
let routeInfo = null;
let best = null;
let breakers = {};
const rootCause = {}; // worker → lỗi GỐC đầu tiên (để nhãn nói đúng nguyên nhân, không chỉ "circuit open")

const vn = (x, d = 2) => Number(x).toFixed(d).replace('.', ',');
const signed = (x) => `${x >= 0 ? '+' : '−'}${vn(Math.abs(x))}`;
const fmtS = (ms) => `${vn(ms / 1000, 1)}s`;
const nameOf = (w) => WORKER_INFO[w]?.label ?? w;
const say = (who, msg, t = clock) => console.log(`${c.gray(`[t=${fmtS(t).padStart(6)}]`)} ${c.cyan(who.padEnd(15))} ${msg}`);
const stepsLeft = () => LIMITS.steps - used.steps;
const takeStep = () => (stepsLeft() > 0 ? (used.steps++, true) : false);

/** Bản A tốt hơn bản B? Qua gate cứng quan trọng hơn điểm; bằng điểm thì giữ bản cũ. */
const better = (a, b) => !b || (a.gate_ok !== b.gate_ok ? a.gate_ok : a.score > b.score);

// ---------------------------------------------------------------- Tổng hợp: chỉ dùng case worker trả về
function integrate(sections) {
  const cases = [];
  const provenance = {};
  const seen = new Set();
  let dupes = 0;
  for (const w of plan.workers) {
    for (const tc of sections[w] || []) {
      const key = `${tc.ac_refs.join('+')}|${tc.test_data}`;
      if (seen.has(key)) { dupes++; continue; }
      seen.add(key);
      const id = `TC-${String(cases.length + 1).padStart(2, '0')}`;
      provenance[id] = w;
      cases.push({ ...tc, id });
    }
  }
  const doc = { story_id: story.id, acceptance_criteria: story.acceptance_criteria, cases };
  if (story.open_questions?.length) doc.open_questions = [...story.open_questions];
  return { doc, provenance, dupes };
}

/** Optimizer: mỗi nhận xét → đúng worker chịu trách nhiệm (theo nguồn gốc case, hoặc theo kế hoạch). */
function routeFeedback(issues, provenance) {
  const fb = {};
  for (const i of issues) {
    const w = i.case ? provenance[i.case] : i.kind === 'positive' ? 'functional' : plan.negOwner[i.ac] ?? plan.workers[1];
    if (w) (fb[w] ||= []).push(i.msg);
  }
  return Object.fromEntries(plan.workers.filter((w) => fb[w]).map((w) => [w, fb[w]]));
}

// ---------------------------------------------------------------- Gọi một worker: ngân sách + retry + circuit breaker
async function callWorker(worker, round, start, lines, injectTarget) {
  const br = breakers[worker];
  let t = start;
  let logged = br.history.length;
  const log = (msg, at = t) => lines.push({ t: at, who: worker, msg });
  const flushBreaker = () => {
    for (; logged < br.history.length; logged++) {
      const ev = br.history[logged];
      log(`${c.magenta('⚡ circuit')} ${ev.from} → ${c.bold(ev.to.toUpperCase())}: ${ev.why}`, ev.at_ms);
      events.push({ type: 'breaker', worker, ...ev });
    }
  };

  for (let attempt = 1; attempt <= RETRY.maxAttempts; attempt++) {
    const allowed = br.allow(t);
    flushBreaker();
    if (!allowed) {
      log(`${FAIL} circuit đang OPEN → fail fast, KHÔNG gọi (khỏi chờ ${RETRY.timeoutMs / 1000}s timeout)`);
      events.push({ type: 'fail_fast', worker, round, at_ms: t });
      return { worker, ok: false, end: t, reason: 'circuit breaker OPEN' };
    }
    if (!takeStep()) {
      log(`${FAIL} hết ngân sách bước → không gọi`);
      return { worker, ok: false, end: t, reason: 'hết ngân sách' };
    }
    const injectNow = worker !== injectTarget ? null : inject === '429' ? (round === 1 && attempt === 1 ? '429' : null) : inject;
    try {
      const res = await runWorker(worker, { story, plan, round, inject: injectNow, timeoutMs: RETRY.timeoutMs });
      t += res.ms;
      used.tokens += res.tokens;
      br.success(t);
      flushBreaker();
      log(`${OK} ${round === 1 ? 'viết xong' : 'sửa xong'} ${res.cases.length} case (${fmtS(res.ms)}, ${res.tokens.toLocaleString('vi-VN')} token)${res.note ? c.dim(` · ${res.note}`) : ''}`);
      return { worker, ok: true, cases: res.cases, end: t };
    } catch (err) {
      t += err.elapsedMs ?? 0;
      if (err.code === 'ETIMEDOUT') used.tokens += Math.round(WORKER_INFO[worker].tokens * 0.5); // input đã gửi vẫn tốn
      const transient = isTransient(err);
      // Breaker chỉ đếm lỗi cho thấy dịch vụ "ốm" (tạm thời). 400 là lỗi của chính request, dịch vụ vẫn khoẻ.
      if (transient) br.failure(t);
      rootCause[worker] ??= err.message;
      log(`${FAIL} lần ${attempt}: ${err.message} → ${transient ? 'lỗi TẠM THỜI' : c.red('lỗi VĨNH VIỄN: không retry, không gọi lại ở vòng sau')}`);
      flushBreaker();
      events.push({ type: 'error', worker, round, attempt, transient, message: err.message, at_ms: t });
      if (!transient) return { worker, ok: false, end: t, reason: err.message, permanent: true };
      if (attempt === RETRY.maxAttempts) {
        log(`hết ${RETRY.maxAttempts} lần thử → bỏ phần việc này ở vòng ${round}`);
        return { worker, ok: false, end: t, reason: `${err.message} (×${attempt})` };
      }
      if (br.state === 'open') {
        log('circuit vừa mở lại → không retry nữa');
        return { worker, ok: false, end: t, reason: 'circuit breaker OPEN' };
      }
      const d = backoffDelay(attempt - 1, { rand, retryAfterMs: err.retryAfterMs });
      log(`↻ chờ ${fmtS(d.ms)} (${d.why}) rồi thử lại`);
      events.push({ type: 'retry', worker, round, attempt, wait_ms: d.ms, why: d.why });
      t += d.ms;
    }
  }
  return { worker, ok: false, end: t, reason: 'không rõ' };
}

// ---------------------------------------------------------------- Kết thúc: trạng thái + nhãn + file
function finalize(stop) {
  let status;
  if (stop.type === 'escalated') status = 'escalated';
  else if (stop.type === 'budget') status = 'budget_exhausted';
  else if (best?.failed.size) status = 'partial';
  else if (stop.type === 'passed') status = 'done';
  else status = 'below_threshold';

  if (stop.type === 'budget') labels.push(`dừng vì ngân sách: ${stop.msg}`);
  if (best) {
    for (const [w, reason] of best.failed) {
      const st = breakers[w]?.state;
      labels.push(`${best.failed.size}/${plan.workers.length} worker lỗi: ${nameOf(w)} (${rootCause[w] ?? reason}${st && st !== 'closed' ? `; circuit breaker đang ${st.toUpperCase()}` : ''}) → kết quả MỘT PHẦN`);
    }
    if (best.score < rubric.threshold) labels.push(`chưa đạt ngưỡng ${vn(rubric.threshold)} (tốt nhất ${vn(best.score)} ở vòng ${best.round})`);
    const ge = best.ev.gate.errors;
    if (!best.gate_ok) labels.push(`chưa qua gate${ge.length > 1 ? ` (${ge.length} lỗi, ví dụ)` : ''}: ${ge[0]}`);
    for (const i of best.ev.issues.filter((x) => x.criterion === 'no_invent')) labels.push(`cảnh báo bịa nghiệp vụ: ${i.msg} → hỏi PO, không tự quyết`);
  }

  const result = {
    story_id: story.id,
    status,
    labels,
    stop,
    route: routeInfo,
    plan: plan && { workers: plan.workers, reasons: plan.reasons, notes: plan.notes },
    rubric: { threshold: rubric.threshold, max_rounds: rubric.max_rounds, min_improvement: rubric.min_improvement, weights: Object.fromEntries(rubric.criteria.map((cr) => [cr.id, cr.weight])) },
    best_round: best?.round ?? null,
    score: best?.score ?? null,
    rounds,
    testcases: best?.doc ?? null,
    provenance: best?.provenance ?? null,
    budget: { limits: { steps: LIMITS.steps, tokens: LIMITS.tokens, time_ms: LIMITS.timeMs, fanout: LIMITS.fanout }, used: { steps: used.steps, tokens: used.tokens, time_ms: clock, fanout: plan?.workers.length ?? 0 } },
    breakers: Object.fromEntries(Object.entries(breakers).map(([w, b]) => [w, { state: b.state, history: b.history }])),
    events,
    simulated: true,
  };
  mkdirSync(OUT, { recursive: true });
  writeFileSync(join(OUT, `${tag}.result.json`), JSON.stringify(result, null, 2));
  writeFileSync(join(OUT, `${tag}.rounds.md`), roundsMarkdown(status));

  title('Kết quả');
  if (rounds.length) {
    table(['Vòng', 'Điểm', ...rubric.criteria.map((cr) => cr.id), 'Gate', 'Quyết định'],
      rounds.map((r) => [r.round + (best?.round === r.round ? ' ★' : ''), vn(r.score), ...rubric.criteria.map((cr) => vn(r.values[cr.id])), r.gate_ok ? OK : FAIL, short(r.decision, 64)]));
  }
  const color = status === 'done' ? c.green : c.yellow;
  console.log(`Trạng thái: ${c.bold(color(status))}${best ? ` · bản tốt nhất (★): vòng ${best.round}, điểm ${vn(best.score)}` : ' · chưa có bản nào'} · ngưỡng ${vn(rubric.threshold)}`);
  for (const l of labels) console.log(`  ${WARN} ${l}`);
  console.log(`Ngân sách đã dùng: bước ${used.steps}/${LIMITS.steps} · token ${used.tokens.toLocaleString('vi-VN')}/${LIMITS.tokens.toLocaleString('vi-VN')} · thời gian mô phỏng ${fmtS(clock)}/${LIMITS.timeMs / 1000}s · fan-out ${plan?.workers.length ?? 0}/${LIMITS.fanout}`);
  console.log(c.dim(`File: cp6-orchestrator/out/${tag}.result.json · cp6-orchestrator/out/${tag}.rounds.md`));
}

function roundsMarkdown(status) {
  const head = `| Vòng | Điểm | ${rubric.criteria.map((cr) => `${cr.id} (${vn(cr.weight)})`).join(' | ')} | Gate | Nhận xét chính của evaluator | Quyết định |`;
  const sep = `|:---:|:---:|${rubric.criteria.map(() => ':---:').join('|')}|:---:|---|---|`;
  const rows = rounds.map((r) => `| ${r.round}${best?.round === r.round ? ' ★' : ''} | ${vn(r.score)} | ${rubric.criteria.map((cr) => vn(r.values[cr.id])).join(' | ')} | ${r.gate_ok ? '✔' : '✘'} | ${r.issues.slice(0, 3).join('; ').replaceAll('|', '/') || '(không còn)'}${r.issues.length > 3 ? ` … (+${r.issues.length - 3})` : ''} | ${r.decision} |`);
  return [
    `# Bảng điểm evaluator · ${story.id}${tag !== story.id ? ` · ${tag.slice(story.id.length + 1)}` : ''}`,
    '',
    `Rubric: ngưỡng ${vn(rubric.threshold)} · tối đa ${rubric.max_rounds} vòng · dừng nếu cải thiện < ${vn(rubric.min_improvement)} · ★ = bản tốt nhất được trả về`,
    '',
    ...(rounds.length ? [head, sep, ...rows] : ['(chưa chạy vòng nào)']),
    '',
    `**Trạng thái:** ${status}`,
    ...labels.map((l) => `- ${l}`),
    '',
    `Ngân sách đã dùng: bước ${used.steps}/${LIMITS.steps} · token ${used.tokens}/${LIMITS.tokens} · thời gian mô phỏng ${fmtS(clock)} · (dữ liệu mô phỏng, không phải đo thật)`,
    '',
  ].join('\n');
}

// ---------------------------------------------------------------- Luồng chính
async function main() {
  title(`CP6 · Orchestrator cho ${story.id} · ${story.title}`);
  console.log(c.dim(`Ngân sách CHUNG cả lần chạy: ≤ ${LIMITS.steps} bước (lời gọi model, kể cả retry) · ≤ ${LIMITS.tokens.toLocaleString('vi-VN')} token · ≤ ${LIMITS.timeMs / 1000}s · fan-out ≤ ${LIMITS.fanout}`));
  console.log(c.dim(`Rubric: ngưỡng ${vn(rubric.threshold)} · tối đa ${rubric.max_rounds} vòng · dừng nếu cải thiện < ${vn(rubric.min_improvement)} | Retry: ≤ ${RETRY.maxAttempts} lần/lời gọi, chỉ lỗi tạm thời | Circuit breaker: mở sau ${BREAKER.threshold} lỗi liên tiếp, nghỉ ${BREAKER.cooldownMs / 1000}s`));

  // 0) Cổng đầu vào: không lập kế hoạch cho input hỏng
  if (!story.acceptance_criteria.length) {
    say('orchestrator', `${WARN} Story chưa có AC → không có gì để lập kế hoạch, chuyển người (hỏi lại BA/PO)`);
    labels.push('story chưa có AC → chuyển người');
    return finalize({ type: 'escalated', msg: 'no_ac' });
  }
  const inj = findInjection(story.text);
  if (inj.length) {
    say('orchestrator', `${WARN} Story có câu nghi prompt injection (${inj[0].signals.join(', ')}): "${short(inj[0].sentence, 70)}" → chuyển người, không chạy worker`);
    labels.push('nghi prompt injection trong story → chuyển người');
    return finalize({ type: 'escalated', msg: 'injection' });
  }

  // 1) Routing bằng luật
  const r = classifyStory(story);
  const decision = routeDecision(r.confidence);
  routeInfo = { ...r, decision };
  const text = { specialized: `nhánh chuyên biệt "${r.route}"`, generic_review: 'nhánh generic + nhãn "cần review"', human: 'chuyển người (không đoán)' };
  say('router', `${r.route} · confidence ${vn(r.confidence)} → ${text[decision]} ${c.dim(`(${r.reason})`)}`);
  if (decision === 'human') {
    labels.push(`router không chắc (confidence ${vn(r.confidence)} < 0,50) → chuyển người`);
    return finalize({ type: 'escalated', msg: 'low_confidence' });
  }
  if (decision === 'generic_review') labels.push(`router không chắc (${vn(r.confidence)}) → nhánh generic, cần người review`);

  // 2) Lead lập kế hoạch: 1 lời gọi model = 1 bước
  if (!takeStep()) return finalize({ type: 'budget', msg: 'không đủ 1 bước để lập kế hoạch' });
  used.tokens += LEAD.tokens;
  clock += LEAD.latencyMs;
  plan = makePlan(story, r.route);
  say('lead', `Lập kế hoạch (${fmtS(LEAD.latencyMs)}, ${LEAD.tokens} token): ${plan.workers.length} worker`);
  for (const w of plan.workers) say('lead', `  • ${nameOf(w)}: ${plan.reasons[w]}`);
  for (const n of plan.notes) say('lead', c.dim(`  ${n}`));
  if (plan.workers.length > LIMITS.fanout) {
    labels.push(`kế hoạch cần ${plan.workers.length} worker > fan-out ${LIMITS.fanout}`);
    return finalize({ type: 'escalated', msg: 'fanout' });
  }
  breakers = Object.fromEntries(plan.workers.map((w) => [w, new CircuitBreaker(w, BREAKER)]));
  const injectTarget = !inject ? null : inject === '429' ? plan.workers[1] : plan.workers.includes('security') ? 'security' : plan.workers.at(-1);
  if (inject) {
    const what = { timeout: 'timeout ở MỌI lời gọi', 429: 'bị 429 (retry-after 2s) ở lời gọi đầu tiên', 400: 'bị 400 (lỗi vĩnh viễn)' }[inject];
    say('harness', `${WARN} GÂY LỖI CÓ CHỦ ĐÍCH: worker ${nameOf(injectTarget)} sẽ ${what}`);
  }

  // 3) Các vòng: worker → tổng hợp → evaluator → optimizer
  const sections = {};
  const failed = new Map();
  const permanent = new Map(); // worker lỗi vĩnh viễn: không gọi lại trong lần chạy này
  let feedback = null;
  let stop = null;

  for (let round = 1; round <= rubric.max_rounds; round++) {
    const wanted = round === 1 ? plan.workers : Object.keys(feedback);
    for (const w of wanted.filter((x) => permanent.has(x))) {
      say('orchestrator', `${WARN} bỏ qua ${nameOf(w)}: đã lỗi VĨNH VIỄN (${permanent.get(w)}) → không gọi lại, cần người xử lý`);
    }
    const todo = wanted.filter((w) => !permanent.has(w));
    // Kiểm ngân sách TRƯỚC khi bắt đầu vòng: không mở việc mà không đủ tiền làm xong.
    if (!todo.length) { stop = { type: 'no_feedback', msg: 'không còn worker nào gọi được để sửa' }; }
    else if (todo.length > stepsLeft()) { stop = { type: 'budget', msg: `vòng ${round} cần ${todo.length} bước, chỉ còn ${stepsLeft()}/${LIMITS.steps}` }; }
    else if (used.tokens >= LIMITS.tokens) { stop = { type: 'budget', msg: `đã dùng ${used.tokens} token ≥ ${LIMITS.tokens}` }; }
    else if (clock >= LIMITS.timeMs) { stop = { type: 'budget', msg: `đã chạy ${fmtS(clock)} ≥ ${LIMITS.timeMs / 1000}s` }; }
    if (stop) {
      say('orchestrator', `${WARN} ${stop.msg} → dừng có kiểm soát, trả bản tốt nhất hiện có`);
      if (rounds.length) rounds.at(-1).decision += ` → nhưng ${stop.msg}: DỪNG`;
      break;
    }

    say('orchestrator', c.bold(`Vòng ${round}: ${round === 1 ? 'giao việc' : 'gửi góp ý'} cho ${todo.length > 1 ? `${todo.length} worker SONG SONG` : '1 worker'} (${todo.map(nameOf).join(', ')})`));
    const start = clock;
    const lines = [];
    const results = await Promise.all(todo.map((w) => callWorker(w, round, start, lines, injectTarget)));
    lines.sort((a, b) => a.t - b.t).forEach((l) => say(nameOf(l.who), l.msg, l.t));
    clock = Math.max(start, ...results.map((x) => x.end));
    for (const x of results) {
      if (x.ok) { sections[x.worker] = x.cases; failed.delete(x.worker); } else failed.set(x.worker, x.reason);
      if (x.permanent) permanent.set(x.worker, x.reason);
    }

    const { doc, provenance, dupes } = integrate(sections);
    say('integrator', `Gộp ${doc.cases.length} case từ ${Object.keys(sections).length}/${plan.workers.length} worker${dupes ? `, bỏ ${dupes} case trùng` : ''}; mỗi case ghi nguồn (worker)${failed.size ? c.yellow(` · THIẾU phần của: ${[...failed.keys()].map(nameOf).join(', ')}`) : ''}`);

    const ev = evaluate(doc, story, rubric);
    const improvement = best ? ev.score - best.score : null;
    const passed = ev.score >= rubric.threshold && ev.gate.ok;
    say('evaluator', `Vòng ${round}: điểm ${c.bold(vn(ev.score))} (${rubric.criteria.map((cr) => `${cr.id} ${vn(ev.values[cr.id])}`).join(' · ')}) · gate ${ev.gate.ok ? OK : FAIL}${improvement !== null ? ` · so với bản tốt nhất ${signed(improvement)}` : ''}`);
    for (const i of ev.issues.slice(0, 8)) say('evaluator', c.dim(`  - ${i.msg}`));
    if (ev.issues.length > 8) say('evaluator', c.dim(`  … và ${ev.issues.length - 8} nhận xét khác`));
    if (!ev.issues.length && !ev.gate.ok) for (const e of ev.gate.errors.slice(0, 3)) say('evaluator', c.dim(`  - gate: ${e}`));

    const entry = { round, score: ev.score, values: ev.values, gate_ok: ev.gate.ok, gate_errors: ev.gate.errors, issues: ev.issues.map((i) => i.msg), workers_called: todo, failed_workers: [...failed.keys()], improvement, decision: '' };
    rounds.push(entry);
    if (better(entry, best)) best = { round, score: ev.score, gate_ok: ev.gate.ok, doc, provenance, ev, failed: new Map(failed) };

    if (passed) { entry.decision = 'Đạt ngưỡng + qua gate → dừng'; stop = { type: 'passed' }; }
    else if (improvement !== null && improvement < rubric.min_improvement) {
      entry.decision = `Cải thiện ${signed(improvement)} < ${vn(rubric.min_improvement)} → dừng${round === rubric.max_rounds ? ` (cũng vừa đủ ${rubric.max_rounds} vòng)` : ''}`;
      stop = { type: 'no_improvement' };
    } else if (round === rubric.max_rounds) { entry.decision = `Đủ ${rubric.max_rounds} vòng (max_rounds) → dừng`; stop = { type: 'max_rounds' }; }
    else {
      feedback = routeFeedback(ev.issues, provenance);
      if (!Object.keys(feedback).length) { entry.decision = 'Không còn góp ý cụ thể để sửa → dừng'; stop = { type: 'no_feedback' }; }
      else entry.decision = `Sửa: góp ý cho ${Object.entries(feedback).map(([w, l]) => `${nameOf(w)} (${l.length})`).join(', ')}`;
    }
    say(stop ? 'orchestrator' : 'optimizer', `${stop?.type === 'passed' ? OK : stop ? WARN : '↻'} ${entry.decision}${stop && best ? ` · trả bản tốt nhất: vòng ${best.round} (${vn(best.score)})` : ''}${!stop ? c.dim(' · chỉ gọi lại worker có lỗi') : ''}`);
    if (stop) break;
  }
  return finalize(stop ?? { type: 'max_rounds' });
}

await main();
