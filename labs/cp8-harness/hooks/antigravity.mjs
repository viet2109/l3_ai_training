#!/usr/bin/env node
/**
 * Adapter: chạy các hook của lab (viết theo định dạng Claude Code) trong Google Antigravity.
 *   node antigravity.mjs guard-bash | guard-write-path | validate-after-write      (cấu hình: .agents/hooks.json)
 *
 * Vì sao cần? Hai harness đọc câu trả lời của hook KHÁC NHAU:
 *   Claude Code : mã thoát 2 = CHẶN.
 *   Antigravity : mã thoát khác 0 = "hook bị lỗi" → BỎ QUA hook, lệnh vẫn chạy (fail-open).
 *                 Muốn chặn phải thoát mã 0 và in {"decision":"deny","reason":"..."}.
 * Vì vậy adapter LUÔN thoát mã 0, và mọi trục trặc ở PreToolUse đều thành "deny" (fail-closed).
 * Còn một lỗ hổng adapter không vá được: nếu harness không khởi động nổi file này (sai đường dẫn, thiếu node, quá timeout)
 * thì hook bị bỏ qua. Nên sau khi cài phải thử chặn thật một lần.
 */
import { spawnSync } from 'node:child_process';
import { resolve, relative, isAbsolute, join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
// Tên tool + tham số của Antigravity → tên tool + tham số mà hook gốc đang đọc.
const HOOKS = {
  'guard-bash': { event: 'PreToolUse', tool: 'Bash', from: 'CommandLine', to: 'command' },
  'guard-write-path': { event: 'PreToolUse', tool: 'Write', from: 'Path', to: 'file_path' },
  'validate-after-write': { event: 'PostToolUse', tool: 'Write', from: 'Path', to: 'file_path' },
};

const name = process.argv[2];
const spec = HOOKS[name];
const isPost = spec?.event === 'PostToolUse';

function reply(obj) {
  process.stdout.write(JSON.stringify(obj));
  process.exitCode = 0;
}
/** PreToolUse: chặn. PostToolUse: tool đã chạy xong nên không chặn được, chỉ nối lỗi vào kết quả tool cho model đọc. */
function block(reason, input) {
  if (!isPost) return reply({ decision: 'deny', reason });
  return reply({ overwriteResult: [input?.result, reason].filter(Boolean).join('\n\n') });
}

async function readStdin() {
  let data = '';
  for await (const chunk of process.stdin) data += chunk;
  return data;
}

// Windows: chấp nhận cả dạng "/C:/repo"
const clean = (p) => String(p).replace(/^\/(?=[a-z]:)/i, '');
const inside = (root, file) => {
  const r = relative(resolve(root), resolve(root, file));
  return !r.startsWith('..') && !isAbsolute(r);
};

async function main() {
  if (!spec) return block(`antigravity.mjs: không có hook "${name}". Có: ${Object.keys(HOOKS).join(', ')}.`);
  const input = JSON.parse(await readStdin());
  const value = input.toolCall?.args?.[spec.from];
  if (typeof value !== 'string' || !value) {
    return block(`${name}: input không có toolCall.args.${spec.from} (tool "${input.toolCall?.name}"). Kiểm tra matcher trong .agents/hooks.json.`, input);
  }
  const roots = [...(input.workspacePaths ?? []), input.cwd].filter(Boolean).map(clean);
  const arg = spec.from === 'Path' ? clean(value) : value;
  const root = (spec.from === 'Path' && isAbsolute(arg) && roots.find((r) => inside(r, arg))) || clean(input.cwd || roots[0] || '');
  if (!root && spec.from === 'Path') return block(`${name}: không biết gốc project (workspacePaths và cwd đều trống).`, input);

  const r = spawnSync(process.execPath, [join(HERE, `${name}.mjs`)], {
    input: JSON.stringify({ hook_event_name: spec.event, cwd: root, tool_name: spec.tool, tool_input: { [spec.to]: arg } }),
    encoding: 'utf8', timeout: 8_000, env: { ...process.env, CLAUDE_PROJECT_DIR: root },
  });
  if (r.status === 2) return block(r.stderr.trim() || `${name}: bị chặn.`, input);
  if (r.status !== 0) return block(`${name}: hook lỗi hoặc quá thời gian (${r.error?.message ?? `mã ${r.status}`}) → chặn để an toàn.`, input);
  if (r.stdout.trim()) {
    const out = JSON.parse(r.stdout).hookSpecificOutput;
    if (out?.permissionDecision === 'deny') return block(out.permissionDecisionReason, input);
  }
  return reply({}); // không ý kiến: luật quyền bình thường (deny > ask > allow) vẫn áp dụng
}

try {
  await main();
} catch (e) {
  block(`${name}: không xử lý được input của hook (${e.message}) → chặn để an toàn.`);
}
