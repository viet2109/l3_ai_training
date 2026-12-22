#!/usr/bin/env node
/**
 * Tạo cấu hình Google Antigravity cho lab, với đường dẫn tuyệt đối của máy bạn.
 *   npm run antigravity -- mcp                     → .agents/mcp_config.json  (lab CP3)
 *   npm run antigravity -- hooks                   → .agents/hooks.json       (lab CP8)
 *   thêm --print      chỉ in ra, không ghi file
 *   thêm --dir <repo> ghi vào repo khác (ví dụ mock project)
 * File đã có thì KHÔNG ghi đè: script in nội dung để bạn tự gộp.
 * Vì sao đường dẫn tuyệt đối? Tài liệu Antigravity không nói hook chạy từ thư mục nào. Sai đường dẫn → hook không
 * khởi động được → bị bỏ qua (fail-open). Đường dẫn chứa tên máy/tài khoản nên hai file này nằm trong .gitignore.
 */
import { existsSync, mkdirSync, statSync, writeFileSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const LABS = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const posix = (...p) => join(...p).replaceAll('\\', '/');
const adapter = posix(LABS, 'cp8-harness/hooks/antigravity.mjs');
const hook = (n) => ({ type: 'command', command: `node "${adapter}" ${n}`, timeout: 15 });

const CONFIGS = {
  mcp: {
    file: 'mcp_config.json',
    data: { mcpServers: { 'story-tracker': { command: 'node', args: [posix(LABS, 'cp3-mcp/server.mjs')], env: { STORY_TRACKER_MODE: 'readwrite' } } } },
    next: 'Mở phiên agy mới ở thư mục này, gõ /mcp: story-tracker phải ở trạng thái connected.',
  },
  hooks: {
    file: 'hooks.json',
    data: {
      'l3-guards': {
        PreToolUse: [
          { matcher: 'run_command', hooks: [hook('guard-bash')] },
          { matcher: 'write_file|edit_file', hooks: [hook('guard-write-path')] },
        ],
        PostToolUse: [{ matcher: 'write_file|edit_file', hooks: [hook('validate-after-write')] }],
      },
    },
    next: 'Mở phiên agy mới, gõ /hooks để thấy l3-guards, rồi THỬ CHẶN THẬT một lần (xem labs/cp8-harness/README.md).',
  },
};

const args = process.argv.slice(2);
const cfg = Object.hasOwn(CONFIGS, args[0] ?? '') ? CONFIGS[args[0]] : null;
const di = args.indexOf('--dir');
const unknown = args.slice(1).filter((a, i) => a !== '--print' && a !== '--dir' && !(di > 0 && i + 1 === di + 1));
if (!cfg || unknown.length || (di > 0 && !args[di + 1])) {
  console.error('Cách dùng: npm run antigravity -- <mcp|hooks> [--print] [--dir <thư-mục-repo>]');
  process.exit(1);
}
const text = JSON.stringify(cfg.data, null, 2) + '\n';
if (args.includes('--print')) {
  process.stdout.write(text);
  process.exit(0);
}
const root = di > 0 ? resolve(process.env.INIT_CWD ?? process.cwd(), args[di + 1]) : resolve(LABS, '..');
if (!existsSync(root) || !statSync(root).isDirectory()) {
  console.error(`✘ Không có thư mục ${root}`);
  process.exit(1);
}
const target = join(root, '.agents', cfg.file);
if (existsSync(target)) {
  console.error(`✘ ${target} đã có, không ghi đè. Tự gộp phần sau vào file đó:\n\n${text}`);
  process.exit(1);
}
mkdirSync(dirname(target), { recursive: true });
writeFileSync(target, text);
console.log(`✔ Đã tạo ${target}\n  ${cfg.next}`);
if (di > 0) console.log(`  File chứa đường dẫn trên máy bạn: thêm ".agents/${cfg.file}" vào .gitignore của repo đó.`);
