#!/usr/bin/env node
/**
 * Lab CP7 · Phần D: báo cáo chi phí và độ trễ mỗi việc, đọc từ out/runs.jsonl (log của workflow).
 *
 *   npm run cp7 && npm run cp7:cost          # báo cáo cho lần chạy gần nhất
 *   npm run cp7:cost -- --run r-1a2b         # một lần chạy cụ thể
 *   npm run cp7:cost -- --all                # gộp mọi lần chạy trong log
 *   npm run cp7:cost -- --per-day 50         # ước lượng chi phí tháng nếu xử lý 50 story/ngày
 *
 * Điểm dễ sai: "chi phí mỗi việc XONG" phải chia TỔNG tiền (kể cả việc hỏng) cho số việc xong, không chỉ tính các việc thành công.
 */
import { existsSync, readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs, num } from '../shared/lib/args.mjs';
import { c, OK, FAIL, WARN, title, table } from '../shared/lib/fmt.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const LOG = join(HERE, 'out', 'runs.jsonl');
const SECRET = /sk-ant-[\w-]{8,}|Bearer\s+[\w.-]{12,}|-----BEGIN [A-Z ]*PRIVATE KEY|"(api[_-]?key|password|secret|access_token)"\s*:/i;

const usd = (x, d = 4) => `$${x.toLocaleString('vi-VN', { minimumFractionDigits: d, maximumFractionDigits: d })}`;
const sec = (ms) => `${(ms / 1000).toFixed(1).replace('.', ',')}s`;
const sum = (list, f) => list.reduce((a, x) => a + f(x), 0);
/** Phân vị theo thứ hạng gần nhất (nearest-rank). */
const percentile = (values, p) => { const s = [...values].sort((a, b) => a - b); return s.length ? s[Math.max(0, Math.ceil((p / 100) * s.length) - 1)] : 0; };

try {
  const args = parseArgs();
  if (!existsSync(LOG)) throw new Error('Chưa có out/runs.jsonl. Chạy `npm run cp7` trước.');
  const raw = readFileSync(LOG, 'utf8').trim();
  const all = raw ? raw.split('\n').map((l) => JSON.parse(l)) : [];
  if (!all.length) throw new Error('out/runs.jsonl đang trống. Chạy `npm run cp7` trước.');
  const cfg = JSON.parse(readFileSync(join(HERE, 'config.json'), 'utf8'));
  const runId = args.all ? null : String(args.run || all.at(-1).run);
  const rows = runId ? all.filter((x) => x.run === runId) : all;
  if (!rows.length) throw new Error(`Không có lần chạy ${runId} trong log.`);

  const total = sum(rows, (x) => x.cost_usd);
  const done = rows.filter((x) => x.result === 'done');
  title(`CP7 · Báo cáo chi phí · ${runId ? `lần chạy ${runId}` : `${new Set(rows.map((x) => x.run)).size} lần chạy`}`);

  const LABEL = { done: 'xong', human: 'chờ người', dead_letter: 'dead-letter', not_processed: 'chưa xử lý' };
  table(['Kết quả', 'Số story', 'Lời gọi', 'Token vào/ra', 'Chi phí', '% tổng chi phí'], Object.entries(LABEL).map(([key, label]) => {
    const g = rows.filter((x) => x.result === key);
    return [label, g.length, sum(g, (x) => x.calls), `${sum(g, (x) => x.tokens_in)}/${sum(g, (x) => x.tokens_out)}`, usd(sum(g, (x) => x.cost_usd)), total ? `${((sum(g, (x) => x.cost_usd) / total) * 100).toFixed(0)}%` : '-'];
  }).filter((r) => r[1] > 0));

  const groups = {};
  for (const x of rows.filter((r) => r.prompt)) (groups[`${x.model} · ${x.prompt.file} · ${x.prompt.sha256_8}`] ||= []).push(x);
  if (Object.keys(groups).length) {
    title('Theo model + phiên bản prompt');
    table(['Model · prompt · mã băm', 'Story', 'Chi phí TB', 'Độ trễ TB'], Object.entries(groups).map(([key, g]) => [key, g.length, usd(sum(g, (x) => x.cost_usd) / g.length), sec(sum(g, (x) => x.ms_simulated) / g.length)]));
  }

  const perDone = done.length ? total / done.length : null;
  const latency = rows.filter((x) => x.calls > 0).map((x) => x.ms_simulated);
  const p50 = percentile(latency, 50), p95 = percentile(latency, 95);
  const slo = cfg.slo;
  const verdict = (value, limit) => (value === null ? `${WARN} không có việc nào xong` : value <= limit ? `${OK} đạt` : `${FAIL} vượt`);
  title('So với SLO (config.json → slo)');
  table(['Chỉ số', 'Đo được', 'Mục tiêu', ''], [
    ['Chi phí / story xong (gồm cả tiền của việc hỏng)', perDone === null ? '-' : usd(perDone), `≤ ${usd(slo.cost_usd_per_done)}`, verdict(perDone, slo.cost_usd_per_done)],
    ['Độ trễ p50', sec(p50), '-', ''],
    ['Độ trễ p95', sec(p95), `≤ ${sec(slo.latency_p95_s * 1000)}`, latency.length ? verdict(p95, slo.latency_p95_s * 1000) : '-'],
    ['Tỉ lệ tự xử lý xong', `${((done.length / rows.length) * 100).toFixed(0)}%`, `≥ ${(slo.done_rate_min * 100).toFixed(0)}%`, done.length / rows.length >= slo.done_rate_min ? `${OK} đạt` : `${FAIL} dưới mục tiêu`],
  ]);
  if (args['per-day'] !== undefined) {
    const n = num(args['per-day'], 'per-day', { min: 1 });
    console.log(`Ước lượng: ${n} story/ngày × 22 ngày ≈ ${usd((total / rows.length) * n * 22, 2)}/tháng.`);
  }
  console.log(SECRET.test(raw) ? `${FAIL} runs.jsonl có chuỗi giống secret: xoá khỏi log và thu hồi key đó.` : `${OK} Không thấy chuỗi giống secret trong runs.jsonl (kiểm tra theo mẫu, không thay cho review).`);
  console.log(c.dim('Token và thời gian là số MÔ PHỎNG. Dự án thật: lấy từ trường usage của response và giá ở trang giá chính thức.'));
} catch (e) {
  console.error(`${FAIL} ${e.message}`);
  process.exit(1);
}
