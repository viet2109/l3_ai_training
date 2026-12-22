#!/usr/bin/env node
/**
 * Evaluation harness mini (Lab CP4 · Phần D): chạy agent NHIỀU LẦN trên nhiều task, chấm bằng code, tính pass@k và pass^k.
 *
 *   npm run cp4:eval                              # so sánh agent v1 và v2, 5 story × 5 lần
 *   npm run cp4:eval -- --k 10 --seed 7           # đổi số lần thử / seed
 *   npm run cp4:eval -- --profile v2 --min-pass-all 0.6   # dùng làm cổng regression: không đạt → exit 1
 *   npm run cp4:eval -- --backend claude --k 3 --story US-102   # (tuỳ chọn, TỐN PHÍ) agent với Claude API thật
 *
 * Từ vựng:  task = một story · trial = một lần chạy · grader = code chấm kết quả · transcript = file trace · outcome = file test case.
 * v1 và v2 là agent GIẢ LẬP: tỉ lệ gặp từng loại lỗi nằm trong PROFILES. Số liệu để tập đọc eval, không phải chất lượng của model nào.
 */
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs, num } from '../shared/lib/args.mjs';
import { rng } from '../shared/lib/rng.mjs';
import { getStory } from '../shared/lib/stories.mjs';
import { validateFile } from '../shared/lib/testcases.mjs';
import { c, OK, FAIL, table, title } from '../shared/lib/fmt.mjs';
import { runAgent } from './agent.mjs';
import { outFile } from './tools.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const TRACE_DIR = join(HERE, 'traces', 'eval');
const TASKS = ['US-101', 'US-102', 'US-103', 'US-104', 'US-106'];

// Xác suất mỗi lần chạy rơi vào một kịch bản của FakeModel. happy, bad-args, hallucinated-tool: agent tự sửa được → vẫn đạt.
const PROFILES = {
  v1: { happy: 0.45, 'bad-args': 0.15, 'hallucinated-tool': 0.10, lazy: 0.15, truncated: 0.08, loop: 0.07 },
  v2: { happy: 0.80, 'bad-args': 0.10, 'hallucinated-tool': 0.04, lazy: 0.03, truncated: 0.02, loop: 0.01 },
};
const FAILURE_CLASS = {
  unverified: 'xong sớm ("xong ảo")', no_progress: 'lặp / không tiến triển', oscillation: 'dao động', truncated: 'output bị cắt',
  refused: 'model từ chối', max_turns: 'hết ngân sách (số vòng)', timeout: 'hết ngân sách (thời gian)',
};

const pct = (x) => `${(x * 100).toFixed(0)}%`;
const pick = (mix, r) => { for (const [name, p] of Object.entries(mix)) { if ((r -= p) < 0) return name; } return Object.keys(mix)[0]; };

/** Grader bằng CODE: chấm OUTCOME (file trên đĩa), không chấm lời model nói. */
function grade(result, story) {
  const v = validateFile(outFile(story.id), { story });
  return { pass: result.status === 'done' && v.ok, reason: result.status === 'done' ? (v.ok ? '' : v.errors[0]) : FAILURE_CLASS[result.status] || result.status };
}

/** Token lấy từ transcript: eval harness và agent dùng chung một nguồn sự thật. */
function tokensOf(traceFile) {
  return readFileSync(traceFile, 'utf8').trim().split('\n').map((l) => JSON.parse(l))
    .filter((e) => e.type === 'model_call').reduce((a, e) => a + (e.in_tokens || 0) + (e.out_tokens || 0), 0);
}

async function evaluate({ name, backend, k, seed, tasks }) {
  const rand = rng(seed);
  const perTask = [];
  const trials = [];
  for (const id of tasks) {
    const story = getStory(id);
    const marks = [];
    for (let i = 1; i <= k; i++) {
      const scenario = backend === 'claude' ? 'claude' : pick(PROFILES[name], rand());
      const r = await runAgent({ scenario, storyId: id, backend, quiet: true, traceDir: TRACE_DIR });
      const g = grade(r, story);
      marks.push(g.pass);
      trials.push({ task: id, trial: i, pass: g.pass, status: r.status, reason: g.reason, turns: r.turns, tokens: tokensOf(r.trace), trace: r.trace });
    }
    perTask.push({ task: id, marks, passed: marks.filter(Boolean).length });
  }
  const mean = (f) => perTask.reduce((a, t) => a + f(t), 0) / perTask.length;
  return {
    name, backend, k, seed, perTask, trials,
    per_trial: trials.filter((t) => t.pass).length / trials.length, // p: tỉ lệ đạt mỗi lần chạy
    pass_at_k: mean((t) => (t.passed > 0 ? 1 : 0)),                 // task đạt ÍT NHẤT 1 lần trong k
    pass_all_k: mean((t) => (t.passed === k ? 1 : 0)),              // pass^k: task đạt CẢ k lần
    avg_turns: trials.reduce((a, t) => a + t.turns, 0) / trials.length,
    avg_tokens: trials.reduce((a, t) => a + t.tokens, 0) / trials.length,
  };
}

function report(e) {
  title(`Agent ${e.name} · ${e.perTask.length} task × ${e.k} lần`);
  table(['Task', 'Các lần chạy', 'Đạt'], e.perTask.map((t) => [t.task, t.marks.map((m) => (m ? OK : FAIL)).join(' '), `${t.passed}/${e.k}`]));
  const byClass = {};
  for (const t of e.trials.filter((x) => !x.pass)) (byClass[t.reason] ||= []).push(t);
  const rows = Object.entries(byClass).sort((a, b) => b[1].length - a[1].length)
    .map(([why, list]) => [why, String(list.length), `${list[0].task} lần ${list[0].trial}: ${list[0].trace.split(/[\\/]/).pop()}`]);
  if (rows.length) table(['Lớp lỗi', 'Số lần', 'Transcript nên đọc trước'], rows);
}

// ---------------------------------------------------------------- CLI
try {
  const args = parseArgs();
  const backend = args.backend === 'claude' ? 'claude' : 'fake';
  const k = num(args.k ?? (backend === 'claude' ? 3 : 5), 'k', { min: 1, max: 50 });
  const seed = num(args.seed ?? 2, 'seed');
  const minAll = args['min-pass-all'] === undefined ? null : num(args['min-pass-all'], 'min-pass-all', { min: 0, max: 1 });
  const tasks = args.story ? String(args.story).toUpperCase().split(',').map((s) => s.trim()) : backend === 'claude' ? ['US-102'] : TASKS;
  const names = backend === 'claude' ? ['claude'] : args.profile ? [String(args.profile)] : ['v1', 'v2'];
  for (const n of names) if (backend === 'fake' && !PROFILES[n]) throw new Error(`Không có profile "${n}". Có: ${Object.keys(PROFILES).join(', ')}`);

  rmSync(TRACE_DIR, { recursive: true, force: true }); // chỉ xoá trace của lần eval trước
  const evals = [];
  for (const name of names) evals.push(await evaluate({ name, backend, k, seed, tasks }));
  evals.forEach(report);

  title('Tổng hợp');
  table(['Agent', 'Đạt mỗi lần (p)', `pass@${k}`, `pass^${k}`, 'Vòng TB', 'Token TB'],
    evals.map((e) => [e.name, pct(e.per_trial), pct(e.pass_at_k), c.bold(pct(e.pass_all_k)), e.avg_turns.toFixed(1).replace('.', ','), String(Math.round(e.avg_tokens))]));
  console.log(c.dim(`pass@${k}: tỉ lệ task đạt ít nhất 1 lần · pass^${k}: tỉ lệ task đạt cả ${k} lần (độ tin cậy người dùng cảm nhận).`));
  console.log(c.dim(`Mẫu nhỏ (${tasks.length} task): đổi --seed sẽ thấy số dao động. Đừng kết luận "tốt hơn" từ một lần đo sát nhau.`));

  mkdirSync(join(HERE, 'out'), { recursive: true });
  writeFileSync(join(HERE, 'out', 'eval.json'), JSON.stringify({ at: new Date().toISOString(), evals }, null, 2));
  console.log(c.dim('Chi tiết: cp4-agent/out/eval.json · transcript: cp4-agent/traces/eval/'));

  if (minAll !== null) {
    const bad = evals.filter((e) => e.pass_all_k < minAll);
    if (bad.length) { console.log(`\n${FAIL} Cổng regression: ${bad.map((e) => `${e.name} pass^${k} = ${pct(e.pass_all_k)}`).join(', ')} < ngưỡng ${pct(minAll)} → KHÔNG phát hành`); process.exit(1); }
    console.log(`\n${OK} Cổng regression: pass^${k} ≥ ${pct(minAll)}`);
  }
} catch (e) {
  console.error(c.red(`✘ ${e.message}`));
  process.exit(1);
}
