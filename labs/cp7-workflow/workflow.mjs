#!/usr/bin/env node
/**
 * Lab CP7 · Dây chuyền TestGen: gate_story → route → generate → gate_output (mô phỏng, không tốn API).
 *   npm run cp7                        # chạy cả 10 story
 *   npm run cp7 -- --kill-switch       # (hoặc biến môi trường AI_ENABLED=false) tắt AI → mọi story vào human queue, 0 lời gọi model
 *   npm run cp7 -- --flaky 0.5         # mỗi lời gọi model lỗi tạm thời 50% → retry từng bước; hết lượt → dead-letter queue
 * Khác: --only US-101,US-110 · --seed N · --run-timeout <giây>
 * Kết quả: out/report.md · out/human-queue.jsonl · out/dead-letter.jsonl · out/runs.jsonl (ghi nối) · out/cases/*.testcases.json
 */
import { readFileSync, writeFileSync, appendFileSync, mkdirSync, rmSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash, randomBytes } from 'node:crypto';
import { parseArgs, num } from '../shared/lib/args.mjs';
import { loadStories } from '../shared/lib/stories.mjs';
import { backoffDelay, isTransient } from '../shared/lib/resilience.mjs';
import { rng } from '../shared/lib/rng.mjs';
import { c, OK, FAIL, WARN, title, table, short } from '../shared/lib/fmt.mjs';
import { checkStoryQuality, routeStory, generateCases, validateCases } from './steps.mjs';
import { createFakeModel } from './fake-model.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const OUT = join(HERE, 'out');

const steps = [
  { name: 'gate_story', run: checkStoryQuality }, // đủ "Là… tôi muốn… để…"? có AC? nghi injection?
  { name: 'route', run: routeStory },             // api | ui | bug, kèm confidence
  { name: 'generate', run: generateCases },       // gọi model theo prompt của nhánh
  { name: 'gate_output', run: validateCases },    // schema + mỗi AC có positive & negative
];

// ---------------------------------------------------------------- Cấu hình (model PIN, kill switch, giới hạn)
const args = parseArgs();
let cfg, killSwitch, flaky, rand, runTimeoutMs, only, prompts;
try {
  cfg = JSON.parse(readFileSync(join(HERE, 'config.json'), 'utf8'));
  if (!cfg.model || /latest/i.test(cfg.model)) throw new Error(`config.json: model "${cfg.model}" chưa được pin. Ghi một model ID cụ thể (ví dụ claude-opus-5-5); đổi model phải qua review + eval.`);
  killSwitch = args['kill-switch'] === true || String(process.env.AI_ENABLED ?? '').toLowerCase() === 'false' || cfg.ai_enabled === false;
  flaky = args.flaky === undefined ? 0 : num(args.flaky, 'flaky', { min: 0, max: 1 });
  rand = rng(num(args.seed ?? 3, 'seed'));
  runTimeoutMs = num(args['run-timeout'] ?? cfg.run_timeout_s, 'run-timeout', { min: 1 }) * 1000;
  only = args.only ? String(args.only).toUpperCase().split(',').map((s) => s.trim()) : null;
  prompts = Object.fromEntries(['ui', 'api', 'bug', 'generic'].map((b) => {
    const file = `prompts/${b}.${cfg.prompt_version}.md`;
    const text = readFileSync(join(HERE, file), 'utf8');
    return [b, { file, version: cfg.prompt_version, sha: createHash('sha256').update(text).digest('hex').slice(0, 8), text }];
  }));
} catch (e) {
  console.error(`${FAIL} ${e.code === 'ENOENT' ? `Thiếu file: ${e.path}` : e.message}`);
  process.exit(2);
}

const model = createFakeModel({ flaky, rand, stepTimeoutMs: cfg.step_timeout_s * 1000 });
const clock = { t: 0 }; // ms mô phỏng
const runId = `r-${randomBytes(2).toString('hex')}`;
const startedAt = new Date().toISOString();
const results = [];

const vn = (x, d = 1) => Number(x).toFixed(d).replace('.', ',');
const fmtS = (ms) => `${vn(ms / 1000)}s`;
const usd = (x) => x.toLocaleString('vi-VN', { minimumFractionDigits: 4, maximumFractionDigits: 4 });
const costOf = (tin, tout) => (tin * cfg.price_usd_per_mtok.input + tout * cfg.price_usd_per_mtok.output) / 1e6;

// ---------------------------------------------------------------- Gọi model (đếm lời gọi, token)
function render(tpl, story, repairErrors) {
  const repair = repairErrors
    ? `<previous_errors>\nLần trước output sai: ${repairErrors.slice(0, 5).join('; ')}. Sửa đúng các lỗi này, giữ nguyên phần đã đúng.\n</previous_errors>`
    : '';
  return tpl
    .replaceAll('{{STORY_ID}}', story.id)
    .replaceAll('{{STORY_TEXT}}', story.text)
    .replaceAll('{{AC_JSON}}', JSON.stringify(story.acceptance_criteria, null, 2))
    .replaceAll('{{REPAIR}}', repair);
}

async function callModel(ctx, repairErrors = null) {
  const text = render(prompts[ctx.branch].text, ctx.story, repairErrors);
  ctx.meter.calls++;
  try {
    const res = await model.generate({ story: ctx.story, promptText: text, repairErrors });
    clock.t += res.ms;
    ctx.meter.tokensIn += res.tokensIn;
    ctx.meter.tokensOut += res.tokensOut;
    return res;
  } catch (err) {
    if (err.code === 'ETIMEDOUT') ctx.meter.tokensIn += Math.round(text.length / 3); // input đã gửi vẫn có thể bị tính
    throw err;
  }
}

/** Retry TỪNG BƯỚC: chỉ lỗi tạm thời, tối đa `max` lần, backoff + jitter, tôn trọng retry-after. */
async function withRetry(fn, { max, onlyTransient = true, log }) {
  for (let attempt = 1; ; attempt++) {
    try {
      return { ...(await fn()), attempts: attempt };
    } catch (err) {
      clock.t += err.elapsedMs ?? 0;
      if (onlyTransient && !isTransient(err)) return { status: 'error', error: err.message, attempts: attempt };
      if (attempt >= max) return { status: 'error', error: `hết ${max} lần thử, lỗi cuối: ${err.message}`, attempts: attempt };
      const d = backoffDelay(attempt - 1, { rand, retryAfterMs: err.retryAfterMs });
      log(`  ↻ ${err.message} → lỗi tạm thời, chờ ${fmtS(d.ms)} (${d.why}), thử lần ${attempt + 1}/${max}`);
      clock.t += d.ms;
    }
  }
}

// ---------------------------------------------------------------- Kết thúc một story
function finish(ctx, result, step, reason, t0, extra = {}) {
  const m = ctx.meter;
  const rec = {
    story_id: ctx.story.id, title: ctx.story.title, result, step, reason,
    needs_review: !!ctx.needsReview, branch: ctx.branch ?? null,
    route: ctx.route ? { route: ctx.route.route, confidence: ctx.route.confidence } : null,
    notes: ctx.notes, calls: m.calls, tokens_in: m.tokensIn, tokens_out: m.tokensOut,
    cost_usd: costOf(m.tokensIn, m.tokensOut), ms: clock.t - t0, trail: ctx.trail, ...extra,
  };
  results.push(rec);
  const label = {
    done: rec.needs_review ? c.yellow('DONE (cần review)') : c.green('DONE'),
    human: c.yellow('→ HUMAN QUEUE'),
    dead_letter: c.red('→ DEAD-LETTER QUEUE'),
  }[result];
  console.log(`  ${label} · ${rec.calls} lời gọi model · $${usd(rec.cost_usd)} · ${fmtS(rec.ms)}`);
  if (result === 'done') writeFileSync(join(OUT, 'cases', `${rec.story_id}.testcases.json`), JSON.stringify(ctx.doc, null, 2));
  return rec;
}
const toHumanQueue = (ctx, step, reason, extra) => finish(ctx, 'human', step, reason, ctx.t0, extra);
const toDeadLetter = (ctx, step, error, extra) => finish(ctx, 'dead_letter', step, error, ctx.t0, extra);

async function processStory(story) {
  let ctx = { story, t0: clock.t, notes: [], branch: null, meter: { calls: 0, tokensIn: 0, tokensOut: 0 }, trail: [] };
  const log = (msg) => console.log(c.dim(msg));
  const deps = { cfg, callModel, log };
  console.log(`\n${c.bold(story.id)} · ${story.title}`);
  for (const step of steps) {
    const s0 = clock.t;
    const r = await withRetry(() => step.run(ctx, deps), { max: cfg.max_retries, onlyTransient: true, log }); // retry TỪNG BƯỚC
    ctx.trail.push({ step: step.name, status: r.status, attempts: r.attempts, ms: clock.t - s0 });
    const head = `  ${step.name.padEnd(12)}`;
    if (r.status === 'reject') { // escalate
      console.log(`${head}${WARN} ${r.reason}`);
      return toHumanQueue(ctx, step.name, r.reason, { action: r.action });
    }
    if (r.status === 'error') { // hết lượt hoặc lỗi vĩnh viễn → DLQ
      console.log(`${head}${FAIL} ${r.error}`);
      return toDeadLetter(ctx, step.name, r.error, { attempts: r.attempts });
    }
    console.log(`${head}${OK} ${r.info ?? ''}${r.attempts > 1 ? c.yellow(` (thành công ở lần ${r.attempts})`) : ''}`);
    ctx = r.ctx; // chỉ đi tiếp khi hợp lệ
  }
  return finish(ctx, 'done', 'gate_output', ctx.needsReview ? 'cần review: router không chắc' : '', ctx.t0);
}

// ---------------------------------------------------------------- Luồng chính
title(`CP7 · Workflow TestGen · lần chạy ${runId}`);
console.log(c.dim(`Model: ${cfg.model} (pin trong config.json) · prompt ${cfg.prompt_version} · owner: ${cfg.owner}`));
console.log(c.dim(`Retry ≤ ${cfg.max_retries} lần/bước (chỉ lỗi tạm thời) · sửa output ≤ ${cfg.max_repairs} lần · timeout cả lần chạy ${runTimeoutMs / 1000}s · ngưỡng router ${vn(cfg.confidence.high, 2)} / ${vn(cfg.confidence.low, 2)}${flaky ? c.yellow(` · GÂY LỖI: flaky ${String(flaky).replace(".", ",")}`) : ''}`));

rmSync(join(OUT, 'cases'), { recursive: true, force: true });
mkdirSync(join(OUT, 'cases'), { recursive: true });

const stories = loadStories().filter((s) => !only || only.includes(s.id));
if (!stories.length) { console.error(`${FAIL} --only không khớp story nào.`); process.exit(2); }

if (killSwitch) {
  console.log(`\n${c.red(c.bold('⛔ KILL SWITCH: AI_ENABLED=false → KHÔNG gọi model; mọi story chuyển sang xử lý thủ công'))}`);
  for (const story of stories) {
    console.log(`${c.bold(story.id)} · ${story.title}`);
    toHumanQueue({ story, t0: clock.t, notes: [], meter: { calls: 0, tokensIn: 0, tokensOut: 0 }, trail: [] }, 'kill_switch', 'AI_ENABLED=false: không gọi model', { action: 'Viết test case thủ công, hoặc chờ bật lại AI' });
  }
} else {
  for (const story of stories) {
    if (clock.t >= runTimeoutMs) { // timeout cả lần chạy: không mở việc mới
      results.push({ story_id: story.id, title: story.title, result: 'not_processed', step: null, reason: `hết thời gian cả lần chạy (${runTimeoutMs / 1000}s)`, calls: 0, tokens_in: 0, tokens_out: 0, cost_usd: 0, ms: 0, notes: [] });
      console.log(`\n${c.bold(story.id)} · ${c.yellow(`chưa xử lý: hết thời gian cả lần chạy (${runTimeoutMs / 1000}s)`)}`);
      continue;
    }
    await processStory(story);
  }
}

// ---------------------------------------------------------------- Ghi hàng đợi, log, báo cáo
const now = new Date().toISOString();
const byResult = (r) => results.filter((x) => x.result === r);
const human = byResult('human');
const dlq = byResult('dead_letter');
const done = byResult('done');
const skipped = byResult('not_processed');

writeFileSync(join(OUT, 'human-queue.jsonl'), human.map((x) => JSON.stringify({ run: runId, at: now, story_id: x.story_id, step: x.step, reason: x.reason, action: x.action })).join('\n') + (human.length ? '\n' : ''));
writeFileSync(join(OUT, 'dead-letter.jsonl'), dlq.map((x) => JSON.stringify({ run: runId, at: now, story_id: x.story_id, step: x.step, error: x.reason, attempts: x.attempts, replay: `npm run cp7 -- --only ${x.story_id}` })).join('\n') + (dlq.length ? '\n' : ''));
for (const x of results) {
  const p = x.branch ? prompts[x.branch] : null;
  appendFileSync(join(OUT, 'runs.jsonl'), JSON.stringify({
    run: runId, at: now, story_id: x.story_id, result: x.result, step: x.step, reason: x.reason, needs_review: !!x.needs_review,
    model: killSwitch ? null : cfg.model, prompt: p && { file: p.file, version: p.version, sha256_8: p.sha },
    route: x.route ?? null, calls: x.calls, tokens_in: x.tokens_in, tokens_out: x.tokens_out, cost_usd: Number(x.cost_usd.toFixed(6)),
    ms_simulated: x.ms, trail: x.trail ?? [], kill_switch: killSwitch, flaky,
  }) + '\n');
}

const totalCost = results.reduce((a, x) => a + x.cost_usd, 0);
const totalCalls = results.reduce((a, x) => a + x.calls, 0);
const resultText = (x) => ({ done: x.needs_review ? 'xong · cần review' : 'xong', human: 'chờ người', dead_letter: 'dead-letter', not_processed: 'chưa xử lý' }[x.result]);
const rows = results.map((x) => [
  x.story_id, resultText(x), x.branch ? `${x.branch}${x.route ? ` (${String(x.route.confidence).replace('.', ',')})` : ''}` : '-',
  x.result === 'done' ? (x.needs_review ? 'cần người duyệt lại' : '-') : x.step ? `${x.step}: ${x.reason}` : x.reason,
  x.calls, `${x.tokens_in}/${x.tokens_out}`, `$${usd(x.cost_usd)}`, fmtS(x.ms),
]);

const md = [
  `# Báo cáo lần chạy ${runId}`,
  '',
  `- Thời điểm: ${startedAt} · Model: \`${killSwitch ? '(AI tắt)' : cfg.model}\` (pin trong config.json) · Prompt: ${cfg.prompt_version} · Owner: ${cfg.owner}`,
  `- Kill switch: ${killSwitch ? '**BẬT** (không gọi model)' : 'tắt'} · Gây lỗi flaky: ${flaky || 'không'}`,
  `- Kết quả: **${done.length} xong** (${done.filter((x) => x.needs_review).length} cần review) · **${human.length} chờ người** · **${dlq.length} dead-letter** · ${skipped.length} chưa xử lý`,
  `- Chi phí ước lượng: tổng $${usd(totalCost)} · trung bình $${usd(done.length ? done.reduce((a, x) => a + x.cost_usd, 0) / done.length : 0)} mỗi story xong · ${totalCalls} lời gọi model · thời gian mô phỏng ${fmtS(clock.t)}`,
  '',
  '| Story | Kết quả | Nhánh (confidence) | Dừng ở bước / lý do | Lời gọi | Token vào/ra | Chi phí (USD) | Thời gian |',
  '|---|---|---|---|:---:|---|---|---|',
  ...rows.map((r) => `| ${r.map((v) => String(v).replaceAll('|', '/')).join(' | ')} |`),
  '',
  '## Human queue (cần người quyết định)',
  '',
  ...(human.length ? ['| Story | Bước | Lý do | Việc cần làm |', '|---|---|---|---|', ...human.map((x) => `| ${x.story_id} | ${x.step} | ${x.reason.replaceAll('|', '/')} | ${(x.action ?? '').replaceAll('|', '/')} |`)] : ['(trống)']),
  '',
  '## Dead-letter queue (đã retry/sửa có giới hạn mà vẫn lỗi)',
  '',
  ...(dlq.length ? ['| Story | Bước | Lỗi | Số lần thử | Chạy lại thủ công |', '|---|---|---|:---:|---|', ...dlq.map((x) => `| ${x.story_id} | ${x.step} | ${x.reason.replaceAll('|', '/')} | ${x.attempts} | \`npm run cp7 -- --only ${x.story_id}\` |`)] : ['(trống)']),
  '',
  '> Token và thời gian là số MÔ PHỎNG; chi phí = token × giá trong config.json. Kiểm tra giá chính thức trước khi dùng số này cho dự án.',
  '',
].join('\n');
writeFileSync(join(OUT, 'report.md'), md);

title('Tổng kết');
table(['Story', 'Kết quả', 'Nhánh', 'Dừng ở bước / lý do', 'Gọi', 'Token vào/ra', 'Chi phí', 'Thời gian'], rows.map((r) => [r[0], r[1], r[2], short(r[3], 58), r[4], r[5], r[6], r[7]]));
console.log(`${OK} ${done.length} xong (${done.filter((x) => x.needs_review).length} cần review) · ${WARN} ${human.length} chờ người · ${FAIL} ${dlq.length} dead-letter${skipped.length ? ` · ${skipped.length} chưa xử lý` : ''} · ${totalCalls} lời gọi model · tổng $${usd(totalCost)} · thời gian mô phỏng ${fmtS(clock.t)}`);
console.log(c.dim('File: cp7-workflow/out/report.md · human-queue.jsonl · dead-letter.jsonl · runs.jsonl (ghi nối) · cases/'));
