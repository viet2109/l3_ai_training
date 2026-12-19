#!/usr/bin/env node
/**
 * Hook PostToolUse cho Write|Edit: sau khi ghi một file *.testcases.json thì chạy validator.
 * Sai → thoát mã 2, stderr liệt kê lỗi; harness gửi lại cho model để model tự sửa
 * (tool đã chạy xong, PostToolUse không huỷ được thao tác, chỉ phản hồi).
 * File khác → thoát ngay: hook chạy sau MỖI lần ghi file nên phải nhanh.
 * Lưu ý: hook dùng validator chung ở labs/shared. Copy sang repo khác thì copy kèm, hoặc trỏ tới validator của project.
 */
import { readFileSync, existsSync } from 'node:fs';
import { resolve, isAbsolute } from 'node:path';
import { validateFile } from '../../shared/lib/testcases.mjs';
import { loadStories } from '../../shared/lib/stories.mjs';

async function readStdin() {
  let data = '';
  for await (const chunk of process.stdin) data += chunk;
  return data;
}

let input;
try {
  input = JSON.parse(await readStdin());
} catch {
  process.exit(0); // không phải việc của hook này; guard ở PreToolUse đã lo phần chặn
}

const fp = input.tool_input?.file_path;
if (!fp || !/\.testcases\.json$/i.test(fp)) process.exit(0);

const root = process.env.CLAUDE_PROJECT_DIR || input.cwd || process.cwd();
const abs = isAbsolute(fp) ? fp : resolve(root, fp);
if (!existsSync(abs)) {
  console.error(`validate-after-write: không thấy file ${fp} sau khi ghi.`);
  process.exit(2);
}

// Có story_id trong dữ liệu lab thì đối chiếu AC; không có thì chỉ kiểm schema + luật chung.
let story;
try {
  const id = JSON.parse(readFileSync(abs, 'utf8')).story_id;
  story = loadStories().find((s) => s.id === id);
} catch {
  /* JSON hỏng: validateFile sẽ báo lỗi cụ thể */
}

const r = validateFile(abs, story ? { story } : {});
if (r.ok) process.exit(0);
console.error(`validate-after-write: ${fp} CHƯA hợp lệ (${r.errors.length} lỗi). Sửa đúng các lỗi sau rồi ghi lại:\n- ${r.errors.slice(0, 10).join('\n- ')}${r.errors.length > 10 ? `\n- … và ${r.errors.length - 10} lỗi khác` : ''}`);
process.exit(2);
