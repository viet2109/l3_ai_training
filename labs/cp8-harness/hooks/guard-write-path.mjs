#!/usr/bin/env node
/**
 * Hook PreToolUse cho Write|Edit: chỉ cho ghi vào thư mục được phép bên trong project.
 * Minh hoạ cách trả lời thứ hai của hook: in JSON quyết định ra stdout ("permissionDecision": "deny")
 * thay vì thoát mã 2. Được phép thì không in gì: luật quyền bình thường (allow/ask/deny) vẫn áp dụng.
 * Gốc project = biến môi trường CLAUDE_PROJECT_DIR (harness đặt sẵn); không có thì dùng cwd trong input.
 */
import { resolve, relative, isAbsolute, sep } from 'node:path';

const ALLOW_DIRS = ['out', 'src', 'tests', 'docs', 'prompts', 'briefs'];
const DENY = [
  [/(^|\/)\.env(\.[\w-]+)?$/i, 'file .env chứa secret'],
  [/(^|\/)\.git(\/|$)/i, 'thư mục .git (lịch sử repo)'],
  [/(^|\/)\.(claude|agents|gemini)(\/|$)/i, 'cấu hình harness (.claude/, .agents/, .gemini/): agent không được tự sửa quyền hay hook của chính nó'],
  [/(^|\/)node_modules(\/|$)/i, 'node_modules (thư viện cài sẵn)'],
];

async function readStdin() {
  let data = '';
  for await (const chunk of process.stdin) data += chunk;
  return data;
}

function decide(filePath, root) {
  if (!filePath) return { deny: 'lời gọi không có file_path' };
  const abs = isAbsolute(filePath) ? resolve(filePath) : resolve(root, filePath);
  let rel = relative(resolve(root), abs);
  if (rel.startsWith('..') || isAbsolute(rel)) return { deny: `"${filePath}" nằm NGOÀI project (${root})` };
  rel = rel.split(sep).join('/');
  for (const [re, why] of DENY) if (re.test(rel)) return { deny: `${rel}: ${why}` };
  const parts = rel.split('/');
  if (parts.length === 1 && /\.md$/i.test(rel)) return { allow: `${rel}: file .md ở thư mục gốc` };
  if (parts.slice(0, -1).some((p) => ALLOW_DIRS.includes(p))) return { allow: `${rel}: nằm trong thư mục được phép` };
  return { deny: `${rel}: không nằm trong thư mục được phép ghi (${ALLOW_DIRS.map((d) => `${d}/`).join(', ')} hoặc file .md ở thư mục gốc)` };
}

let input;
try {
  input = JSON.parse(await readStdin());
} catch {
  console.error('guard-write-path: không đọc được JSON input của hook → chặn để an toàn. Kiểm tra cấu hình hook.');
  process.exit(2);
}

const root = process.env.CLAUDE_PROJECT_DIR || input.cwd || process.cwd();
const d = decide(input.tool_input?.file_path, root);
if (d.deny) {
  process.stdout.write(JSON.stringify({
    hookSpecificOutput: {
      hookEventName: 'PreToolUse',
      permissionDecision: 'deny',
      permissionDecisionReason: `Bị chặn bởi guard-write-path: ${d.deny}.`,
    },
  }));
}
process.exit(0);
