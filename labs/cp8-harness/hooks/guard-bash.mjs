#!/usr/bin/env node
/**
 * Hook PreToolUse cho Bash (và PowerShell trên Windows): chặn lệnh nguy hiểm.
 * Harness gửi JSON qua stdin: { hook_event_name, tool_name, tool_input: { command }, cwd, ... }
 * Thoát mã 2 = CHẶN, nội dung stderr được gửi lại cho model làm lý do. Thoát mã 0 = cho qua.
 * Giữ hook NHANH, TẤT ĐỊNH, không gọi mạng. Thêm mẫu đặc thù dự án vào BLOCK, kèm 1 ca trong test-hooks.mjs.
 */
const BLOCK = [
  [/(?<!git\s)\brm\s+(-[a-z]*r[a-z]*|--recursive)\b/i, 'xoá đệ quy (rm -r / rm -rf)'],
  [/\bRemove-Item\b[^|;]*-Recurse\b/i, 'xoá đệ quy (Remove-Item -Recurse)'],
  [/\b(rd|rmdir)\s+\/s\b/i, 'xoá đệ quy (rd /s)'],
  [/\bgit\s+push\b[^|;&]*\s(--force(-with-lease)?|-f)\b/, 'git push --force (ghi đè lịch sử trên remote)'],
  [/\bgit\s+reset\s+--hard\b/, 'git reset --hard (mất thay đổi chưa commit)'],
  [/\bkubectl\s+delete\b/, 'kubectl delete (xoá tài nguyên cluster)'],
  [/\b(curl|wget|iwr|Invoke-WebRequest)\b[^|]*\|\s*(sudo\s+)?(sh|bash|zsh|iex|Invoke-Expression)\b/i, 'tải script từ mạng rồi chạy thẳng'],
  [/(^|[\s;&|(])(cat|type|more|less|head|tail|Get-Content|gc)\s+[^|;&]*\.env(\s|$|\.(local|production|prod|development|dev)\b)/i, 'đọc file .env (secret)'],
];

async function readStdin() {
  let data = '';
  for await (const chunk of process.stdin) data += chunk;
  return data;
}

let input;
try {
  input = JSON.parse(await readStdin());
} catch {
  // Guard bảo mật thì "fail-closed": không đọc được input thì chặn, đừng cho qua.
  console.error('guard-bash: không đọc được JSON input của hook → chặn để an toàn. Kiểm tra cấu hình hook.');
  process.exit(2);
}

const cmd = String(input?.tool_input?.command ?? '');
const hit = BLOCK.find(([re]) => re.test(cmd));
if (hit) {
  console.error(`Bị chặn bởi guard-bash: lệnh "${cmd.slice(0, 120)}" khớp mẫu nguy hiểm: ${hit[1]}. Hãy dùng cách an toàn hơn (ví dụ xoá đúng một file cụ thể) hoặc hỏi người dùng.`);
  process.exit(2);
}
process.exit(0);
