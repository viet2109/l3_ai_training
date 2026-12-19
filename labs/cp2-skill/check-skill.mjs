#!/usr/bin/env node
/**
 * Linter cho một skill folder (chuẩn Agent Skills).
 *   node labs/cp2-skill/check-skill.mjs .claude/skills/testcase-writer
 * ✘ lỗi = vi phạm chuẩn, skill có thể không được nạp · ⚠ cảnh báo = nên sửa để skill kích hoạt đúng và an toàn.
 */
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join, basename, resolve, relative } from 'node:path';

const dir = process.argv[2];
if (!dir) {
  console.log('Cách dùng: node check-skill.mjs <thư-mục-skill>');
  process.exit(2);
}
const root = resolve(dir);
const errors = [], warnings = [], passes = [];
const ok = (m) => passes.push(m), err = (m) => errors.push(m), warn = (m) => warnings.push(m);

function report() {
  const out = (sym, list) => list.forEach((m) => console.log(`  ${sym} ${m}`));
  console.log(`\nSkill: ${relative(process.cwd(), root) || '.'}`);
  out('✔', passes); out('⚠', warnings); out('✘', errors);
  console.log(`\n${errors.length ? '✘' : '✔'} ${errors.length} lỗi · ${warnings.length} cảnh báo`);
  process.exit(errors.length ? 1 : 0);
}

if (!existsSync(root) || !statSync(root).isDirectory()) { err(`Không thấy thư mục ${dir}`); report(); }
const skillFile = join(root, 'SKILL.md');
if (!existsSync(skillFile)) { err('Thiếu SKILL.md (bắt buộc, đúng chữ hoa)'); report(); }

const src = readFileSync(skillFile, 'utf8').replace(/^﻿/, '');
const fm = src.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
if (!fm) { err('SKILL.md phải bắt đầu bằng frontmatter YAML giữa hai dòng ---'); report(); }
ok('Có SKILL.md với frontmatter YAML');

/** YAML tối giản: key: value, giá trị nhiều dòng thụt lề, một cấp map lồng (metadata). */
function parseYaml(text) {
  const obj = {};
  let lastKey = null, nested = null;
  for (const line of text.split(/\r?\n/)) {
    if (!line.trim() || line.trim().startsWith('#')) continue;
    const top = line.match(/^([A-Za-z0-9_-]+):\s*(.*)$/);
    if (top) {
      lastKey = top[1];
      const v = top[2].trim();
      if (v === '' ) { obj[lastKey] = {}; nested = lastKey; }
      else { obj[lastKey] = unquote(v); nested = null; }
      continue;
    }
    const sub = line.match(/^\s+([A-Za-z0-9_-]+):\s*(.*)$/);
    if (nested && sub) { obj[nested][sub[1]] = unquote(sub[2].trim()); continue; }
    if (lastKey && /^\s+/.test(line) && typeof obj[lastKey] === 'string') { obj[lastKey] += ' ' + line.trim(); continue; }
    warn(`Không hiểu dòng frontmatter: "${line.trim()}"`);
  }
  return obj;
}
const unquote = (v) => v.replace(/^(['"])(.*)\1$/, '$2');
const meta = parseYaml(fm[1]);
const body = fm[2];

// ---- name
const name = meta.name;
if (!name) err('Thiếu trường name');
else {
  if (name.length > 64) err(`name dài ${name.length} ký tự (tối đa 64)`);
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(name)) err(`name "${name}" chỉ được gồm a–z, 0–9 và dấu gạch nối đơn, không ở đầu/cuối`);
  if (/anthropic|claude/.test(name)) err('name không được chứa từ dành riêng "anthropic" hoặc "claude"');
  if (name !== basename(root)) err(`name "${name}" phải trùng tên thư mục "${basename(root)}"`);
  if (!errors.length) ok(`name hợp lệ và trùng tên thư mục: ${name}`);
}

// ---- description
const desc = meta.description;
if (!desc) err('Thiếu trường description (tín hiệu để agent quyết định nạp skill)');
else {
  if (desc.length > 1024) err(`description dài ${desc.length} ký tự (tối đa 1024)`);
  if (/<[a-z][^>]*>/i.test(desc)) err('description không được chứa thẻ XML/HTML');
  if (desc.length < 60) warn('description quá ngắn: nêu rõ làm gì + khi nào dùng');
  const when = /(dùng khi|sử dụng khi|khi người dùng|khi cần|use when|when the user|when asked)/i.test(desc);
  const whenNot = /(không dùng|không sử dụng|do not use|don't use|not for)/i.test(desc);
  if (!when) warn('description chưa nói KHI NÀO dùng (ví dụ "Dùng khi người dùng yêu cầu…")');
  if (!whenNot) warn('description chưa nói KHI NÀO KHÔNG dùng (giúp tránh kích hoạt nhầm với skill "anh em")');
  if (/^(tôi|mình|bạn|i |you )/i.test(desc.trim())) warn('description nên viết ở ngôi thứ ba ("Sinh test case…"), không "Tôi/Bạn…"');
  if (when && whenNot && desc.length <= 1024) ok('description có: làm gì + khi nào dùng + khi nào không dùng');
}

// ---- body
const lines = body.split(/\r?\n/).length;
if (lines > 500) warn(`Body SKILL.md dài ${lines} dòng (> 500): đưa chi tiết sang references/`);
else ok(`Body gọn: ${lines} dòng`);
if (!/^\s*(- \[ \]\s*)?1\./m.test(body)) warn('Nên có quy trình đánh số (1., 2., 3.…) để agent làm theo và tự đánh dấu');
if (!/(tối đa|max(imum)?)\s*\d+\s*(vòng|lần|round|attempt)/i.test(body)) warn('Vòng validate → sửa nên có giới hạn rõ ("tối đa 3 vòng") và nói khi hết lượt thì làm gì');
else ok('Vòng sửa lỗi có giới hạn');
if (/\\/.test(body.replace(/`[^`]*`/g, '').replace(/\\n/g, ''))) warn('Có dấu "\\" trong SKILL.md: dùng đường dẫn kiểu a/b/c để chạy được trên mọi hệ điều hành');

// ---- file được nhắc tới phải tồn tại
const refs = [...new Set([...body.matchAll(/((?:references|scripts|assets)\/[A-Za-z0-9._\-/]+)/g)].map((m) => m[1].replace(/[.,;:)]+$/, '')))];
for (const r of refs) {
  if (!existsSync(join(root, r))) err(`SKILL.md nhắc tới "${r}" nhưng file không tồn tại`);
}
if (refs.length && refs.every((r) => existsSync(join(root, r)))) ok(`Mọi file được nhắc tới đều tồn tại (${refs.length})`);

// ---- references: một cấp, không dẫn chuỗi
const refDir = join(root, 'references');
if (existsSync(refDir)) {
  for (const f of readdirSync(refDir)) {
    const p = join(refDir, f);
    if (statSync(p).isDirectory()) { warn(`references/${f}/ là thư mục con: giữ references một cấp`); continue; }
    const t = readFileSync(p, 'utf8');
    if (/references\/[A-Za-z0-9._-]+\.md/.test(t)) warn(`references/${f} dẫn sang file references khác: tránh tham chiếu lồng nhau`);
  }
}

// ---- scripts: được nhắc tới + review như review code
const scriptDir = join(root, 'scripts');
if (existsSync(scriptDir)) {
  const DANGER = [
    [/\brm\s+-rf?\b|rmSync\([^)]*recursive/, 'xoá file/thư mục'],
    [/curl[^|\n]*\|\s*(sh|bash)|iwr[^|\n]*\|\s*iex/i, 'tải và chạy script từ mạng'],
    [/https?:\/\/(?!localhost|127\.0\.0\.1|json-schema\.org)/, 'gọi địa chỉ mạng bên ngoài'],
    [/process\.env\.[A-Z_]*(KEY|TOKEN|SECRET|PASSWORD)/, 'đọc secret từ biến môi trường'],
    [/child_process|execSync|spawn\(/, 'chạy lệnh shell'],
  ];
  for (const f of readdirSync(scriptDir)) {
    const p = join(scriptDir, f);
    if (statSync(p).isDirectory()) continue;
    if (!body.includes(`scripts/${f}`)) warn(`scripts/${f} không được nhắc tới trong SKILL.md (agent sẽ không biết dùng)`);
    const t = readFileSync(p, 'utf8');
    for (const [re, what] of DANGER) if (re.test(t)) warn(`scripts/${f} có thao tác "${what}": review kỹ trước khi dùng (skill chạy bằng quyền của bạn)`);
  }
}

report();
