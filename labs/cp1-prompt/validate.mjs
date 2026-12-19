#!/usr/bin/env node
/**
 * Validate toàn bộ output trong một thư mục.
 *   node validate.mjs outputs/v1
 *   node validate.mjs outputs/v2
 * Mỗi file đặt tên theo story: US-101.json, US-102.json… (dán NGUYÊN VĂN output, kể cả khi không phải JSON).
 */
import { readdirSync, readFileSync, existsSync, statSync } from 'node:fs';
import { join, basename, extname } from 'node:path';
import { checkOutput } from './check-ac.mjs';
import { loadStories } from '../shared/lib/stories.mjs';
import { c, OK, FAIL, WARN, table, short } from '../shared/lib/fmt.mjs';

const dir = process.argv[2];
if (!dir) {
  console.log('Cách dùng: node validate.mjs <thư-mục-output>   (ví dụ: node validate.mjs outputs/v2)');
  process.exit(2);
}
if (!existsSync(dir) || !statSync(dir).isDirectory()) {
  console.error(`${FAIL} Không thấy thư mục "${dir}". Bạn đang đứng ở thư mục nào? (thử: cd labs/cp1-prompt)`);
  process.exit(2);
}

const stories = Object.fromEntries(loadStories().map((s) => [s.id, s]));
const files = readdirSync(dir).filter((f) => /^US-\d{3}\.(json|txt|md)$/i.test(f)).sort();
if (!files.length) {
  console.log(`${WARN} Thư mục ${dir} chưa có file nào dạng US-xxx.json. Lưu output của model vào đó rồi chạy lại.`);
  process.exit(1);
}

let valid = 0, inventedStories = 0;
const rows = [];
const details = [];
for (const f of files) {
  const id = basename(f, extname(f)).toUpperCase();
  const story = stories[id];
  const raw = readFileSync(join(dir, f), 'utf8');
  if (!story) {
    rows.push([f, FAIL, `Không có story ${id} trong shared/stories.json`]);
    continue;
  }
  const r = checkOutput(raw, story);
  if (r.ok) valid++;
  if (r.invented) inventedStories++;
  const note = r.ok
    ? (r.warnings.length ? `${r.data.acceptance_criteria.length} AC · ${r.warnings.length} cảnh báo` : `${r.data.acceptance_criteria.length} AC · ${r.data.open_questions.length} câu hỏi mở`)
    : short(r.errors[0], 70);
  rows.push([f, r.ok ? (r.warnings.length ? WARN : OK) : FAIL, note]);
  if (r.errors.length || r.warnings.length) details.push({ f, r });
}

console.log(`\nKiểm tra ${files.length} file trong ${c.bold(dir)} theo ac.schema.json + luật nghiệp vụ\n`);
table(['File', '', 'Kết quả'], rows);

for (const { f, r } of details) {
  console.log(`\n${c.bold(f)}`);
  r.errors.forEach((e) => console.log(`  ${FAIL} ${e}`));
  r.warnings.forEach((w) => console.log(`  ${WARN} ${w}`));
}

const pct = Math.round((valid / files.length) * 100);
console.log(`\n${valid === files.length ? OK : WARN} Hợp lệ: ${c.bold(`${valid}/${files.length}`)} (${pct}%) · Story nghi bịa chi tiết: ${inventedStories}`);
if (valid < files.length) console.log(c.dim('Gợi ý: đọc lỗi cụ thể ở trên → sửa PROMPT (không sửa tay output) → chạy lại model → validate lại.'));
process.exit(valid === files.length ? 0 : 1);
