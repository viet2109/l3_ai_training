#!/usr/bin/env node
/**
 * Kiểm tra môi trường lab: `npm run check` (chạy trong thư mục labs/).
 *   1. Node ≥ 20   2. Đã `npm install`   3. Dữ liệu mẫu đủ   4. Chạy thử nhanh từng lab (offline, không gọi API)
 * Không đọc, không in giá trị API key. Lab nào lỗi → in lệnh để chạy lại và xem chi tiết.
 */
import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { c, OK, FAIL, WARN, title, table } from './shared/lib/fmt.mjs';

const ROOT = dirname(fileURLToPath(import.meta.url));
const rows = [];
let failed = 0;
let warned = 0;
const add = (status, name, note = '') => {
  if (status === FAIL) failed++;
  if (status === WARN) warned++;
  rows.push([status, name, note]);
};

title('Kiểm tra môi trường lab L3+');

// 1) Node
const major = Number(process.versions.node.split('.')[0]);
add(major >= 20 ? OK : FAIL, 'Node.js ≥ 20', major >= 20 ? `v${process.versions.node}` : `đang dùng v${process.versions.node}: cài Node LTS mới`);

// 2) Thư viện
const require = createRequire(join(ROOT, 'package.json'));
for (const dep of ['@anthropic-ai/sdk', '@modelcontextprotocol/server', '@modelcontextprotocol/client', 'zod']) {
  let ok = existsSync(join(ROOT, 'node_modules', ...dep.split('/'), 'package.json'));
  if (!ok) try { require.resolve(dep); ok = true; } catch { /* chưa cài */ }
  add(ok ? OK : FAIL, `thư viện ${dep}`, ok ? '' : 'chạy: npm install');
}

// 3) Dữ liệu mẫu
try {
  const stories = JSON.parse(readFileSync(join(ROOT, 'shared/stories.json'), 'utf8'));
  const list = Array.isArray(stories) ? stories : stories.stories || [];
  add(list.length >= 10 ? OK : FAIL, 'shared/stories.json', `${list.length} user story`);
} catch (e) {
  add(FAIL, 'shared/stories.json', e.message);
}
const docs = existsSync(join(ROOT, 'shared/docs')) ? readdirSync(join(ROOT, 'shared/docs')).filter((f) => f.endsWith('.md')) : [];
add(docs.length >= 6 ? OK : FAIL, 'shared/docs (corpus CP9)', `${docs.length} tài liệu`);
try {
  const cfg = JSON.parse(readFileSync(join(ROOT, 'shared/config.json'), 'utf8'));
  const pinned = typeof cfg.model === 'string' && !/latest/i.test(cfg.model);
  add(pinned ? OK : WARN, 'shared/config.json: model được pin', pinned ? cfg.model : 'model nên là ID cố định, không dùng "latest"');
} catch (e) {
  add(FAIL, 'shared/config.json', e.message);
}

// 4) Chạy thử từng lab (offline). expect: chuỗi phải có trong output; todo: chuỗi báo bài tập chưa làm (chỉ cảnh báo).
const LABS = [
  { name: 'CP1 · ghép prompt', args: ['run.mjs', '--prompt', 'prompt.v1.md', '--print', 'US-102'], cwd: 'cp1-prompt' },
  { name: 'CP2 · lint skill', args: ['cp2-skill/check-skill.mjs', 'cp2-skill/testcase-writer'] },
  { name: 'CP3 · MCP client ↔ server', args: ['cp3-mcp/test-client.mjs'] },
  { name: 'CP4 · agent loop (7 kịch bản)', args: ['cp4-agent/agent.mjs', '--all'], todo: 'chưa làm TODO detectOscillation', todoNote: 'bài tập CP4 Phần B: detectOscillation chưa làm (bình thường nếu chưa tới CP4)' },
  { name: 'CP4 · eval pass@k / pass^k', args: ['cp4-agent/eval.mjs', '--k', '2'] },
  { name: 'CP5 · multi-agent', args: ['cp5-multi-agent/run.mjs'] },
  { name: 'CP6 · orchestrator + evaluator', args: ['cp6-orchestrator/orchestrator.mjs', '--story', 'US-102'] },
  { name: 'CP7 · workflow production', args: ['cp7-workflow/workflow.mjs', '--only', 'US-102'] },
  { name: 'CP7 · so sánh kiểu workflow', args: ['cp7-workflow/compare.mjs', '--trials', '5'] },
  { name: 'CP7 · báo cáo chi phí', args: ['cp7-workflow/cost-report.mjs'] },
  { name: 'CP8 · hook test', args: ['cp8-harness/test-hooks.mjs'] },
  { name: 'CP8 · hook test (Antigravity)', args: ['cp8-harness/test-hooks.mjs', '--harness', 'antigravity'] },
  { name: 'CP9 · RAG eval', args: ['cp9-rag/rag.mjs', 'eval'] },
];

const env = { ...process.env, NO_COLOR: '1', FORCE_COLOR: '0' };
delete env.ANTHROPIC_API_KEY; // chạy thử luôn offline, không tốn phí
for (const lab of LABS) {
  const cwd = join(ROOT, lab.cwd || '.');
  const t0 = Date.now();
  const r = spawnSync(process.execPath, lab.args, { cwd, env, encoding: 'utf8', timeout: 90_000 });
  const ms = Date.now() - t0;
  const out = `${r.stdout || ''}${r.stderr || ''}`;
  const cmd = `${lab.cwd ? `cd ${lab.cwd} && ` : ''}node ${lab.args.join(' ')}`;
  if (r.error || r.status !== 0) {
    const why = r.error?.code === 'ETIMEDOUT' ? 'quá 90 giây' : `exit ${r.status}`;
    const lastLine = out.trim().split('\n').filter(Boolean).pop() || '';
    add(FAIL, lab.name, `${why}: ${lastLine.slice(0, 70)} · chạy lại: ${cmd}`);
  } else if (lab.todo && out.includes(lab.todo)) {
    add(WARN, lab.name, lab.todoNote);
  } else {
    add(OK, lab.name, `${(ms / 1000).toFixed(1).replace('.', ',')} giây`);
  }
}

// 5) Claude API (tuỳ chọn): chỉ báo có hay không, không in giá trị
const hasKey = Boolean(process.env.ANTHROPIC_API_KEY);
rows.push([c.dim('·'), 'Claude API (tuỳ chọn)', hasKey ? 'có ANTHROPIC_API_KEY trong môi trường' : 'không bắt buộc. Muốn dùng --backend claude: `ant auth login` (hoặc đặt ANTHROPIC_API_KEY)']);

table(['', 'Hạng mục', 'Ghi chú'], rows);
if (failed) {
  console.log(`\n${FAIL} ${failed} mục lỗi. Sửa từ trên xuống: thường chỉ cần cài Node ≥ 20 rồi \`npm install\` trong thư mục labs/.`);
  process.exit(1);
}
console.log(`\n${OK} Môi trường sẵn sàng${warned ? ` (${warned} cảnh báo, không chặn)` : ''}. Bắt đầu từ trang học CP1.`);
console.log(c.dim('Lưu ý: chạy thử có tạo file trong các thư mục out/ và traces/ của lab; xoá thoải mái.'));
