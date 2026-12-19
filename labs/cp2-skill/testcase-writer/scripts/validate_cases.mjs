#!/usr/bin/env node
/**
 * Validate file test case JSON theo assets/testcases.schema.json + luật của team QA.
 *   node scripts/validate_cases.mjs out/US-102.testcases.json
 * Tự chứa (không cần npm install): skill copy sang máy/dự án khác vẫn chạy được với Node ≥ 20.
 * Thoát mã 0 = hợp lệ, 1 = có lỗi (in lỗi cụ thể để sửa), 2 = sai cách gọi.
 */
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const file = process.argv[2];
if (!file) {
  console.error('Cách dùng: node scripts/validate_cases.mjs <file.json>');
  process.exit(2);
}
const here = dirname(fileURLToPath(import.meta.url));
const schema = JSON.parse(readFileSync(join(here, '..', 'assets', 'testcases.schema.json'), 'utf8'));

let doc;
try {
  doc = JSON.parse(readFileSync(file, 'utf8'));
} catch (e) {
  console.error(`LỖI: không đọc/parse được ${file}: ${e.message}`);
  process.exit(1);
}

const errors = [];
const typeOf = (v) => (v === null ? 'null' : Array.isArray(v) ? 'array' : typeof v);
function check(s, v, p) {
  if (s.type && typeOf(v) !== s.type) return errors.push(`${p}: phải là ${s.type}, đang là ${typeOf(v)}`);
  if (s.enum && !s.enum.includes(v)) errors.push(`${p}: phải là một trong ${s.enum.join(', ')}`);
  if (typeof v === 'string') {
    if (s.minLength && v.trim().length < s.minLength) errors.push(`${p}: cần ít nhất ${s.minLength} ký tự`);
    if (s.pattern && !new RegExp(s.pattern).test(v)) errors.push(`${p}: "${v}" không khớp mẫu ${s.pattern}`);
  }
  if (Array.isArray(v)) {
    if (s.minItems && v.length < s.minItems) errors.push(`${p}: cần ít nhất ${s.minItems} phần tử`);
    if (s.maxItems && v.length > s.maxItems) errors.push(`${p}: tối đa ${s.maxItems} phần tử`);
    if (s.items) v.forEach((x, i) => check(s.items, x, `${p}[${i}]`));
  }
  if (typeOf(v) === 'object') {
    for (const k of s.required || []) if (!(k in v)) errors.push(`${p}.${k}: thiếu trường bắt buộc`);
    for (const [k, x] of Object.entries(v)) {
      if (s.properties?.[k]) check(s.properties[k], x, `${p}.${k}`);
      else if (s.additionalProperties === false) errors.push(`${p}.${k}: trường không có trong schema`);
    }
  }
}
check(schema, doc, '$');

if (!errors.length) {
  const acIds = doc.acceptance_criteria.map((a) => a.id);
  const cov = Object.fromEntries(acIds.map((id) => [id, { pos: 0, neg: 0 }]));
  const seen = new Set();
  for (const tc of doc.cases) {
    if (seen.has(tc.id)) errors.push(`${tc.id}: trùng ID`);
    seen.add(tc.id);
    for (const r of tc.ac_refs) {
      if (!cov[r]) errors.push(`${tc.id}: ac_refs trỏ tới ${r} không có trong acceptance_criteria`);
      else if (tc.type === 'positive') cov[r].pos++;
      else cov[r].neg++;
    }
    if (/^\s*(dữ liệu|data)?\s*(hợp lệ|không hợp lệ|bất kỳ|valid|invalid|n\/a|tbd)\s*\.?\s*$/i.test(tc.test_data)) {
      errors.push(`${tc.id}: test_data "${tc.test_data}" quá chung chung, ghi giá trị cụ thể`);
    }
  }
  for (const [id, x] of Object.entries(cov)) {
    if (!x.pos) errors.push(`${id}: chưa có case positive`);
    if (!x.neg) errors.push(`${id}: chưa có case negative/boundary/security`);
  }
  if (!errors.length) {
    console.log(`OK: ${doc.cases.length} case hợp lệ, mỗi AC (${acIds.join(', ')}) đều có case positive và negative/biên.`);
    process.exit(0);
  }
}

console.error(`LỖI (${errors.length}):`);
errors.forEach((e) => console.error('  - ' + e));
console.error('Sửa đúng các lỗi trên rồi chạy lại (tối đa 3 vòng; hết lượt thì dừng và báo người dùng).');
process.exit(1);
