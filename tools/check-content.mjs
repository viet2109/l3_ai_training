#!/usr/bin/env node
// Kiểm tra nội dung trước khi commit:  node tools/check-content.mjs
// - site.json hợp lệ, file module/quiz tồn tại
// - Markdown render được, container ::: đóng đủ, ảnh và link nội bộ trỏ đúng chỗ
// - Quiz JSON: id duy nhất, tier/type hợp lệ, đáp án nằm trong options, có giải thích
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const rel = (p) => path.join(ROOT, p);
const errors = [];
const warns = [];
const err = (m) => errors.push(m);
const warn = (m) => warns.push(m);

// nạp md.js vào sandbox
const sandbox = { globalThis: {} };
sandbox.globalThis = sandbox;
vm.createContext(sandbox);
for (const f of ['icons', 'md']) vm.runInContext(fs.readFileSync(rel(`assets/js/${f}.js`), 'utf8'), sandbox);
const { md, icons } = sandbox.L3;

const site = JSON.parse(fs.readFileSync(rel('content/site.json'), 'utf8'));
const modIds = new Set(site.modules.map((m) => m.id));
const pageIds = new Set(fs.readdirSync(rel('content/pages')).filter((f) => f.endsWith('.md')).map((f) => f.replace(/\.md$/, '')));
const routes = new Set(['/', '/review', '/interview', '/progress']);
site.nav.forEach((s) => (s.items || []).forEach((it) => routes.add(it.route)));

// Emoji chưa có icon tương ứng sẽ hiện mỗi máy một kiểu: nhắc thêm vào bảng EMOJI trong tools/icons.mjs
function checkEmoji(where, html) {
  const text = html.replace(/<code[\s\S]*?<\/code>/g, '');
  const left = new Set(text.match(/\p{Emoji_Presentation}|\p{Extended_Pictographic}\uFE0F/gu) || []);
  if (left.size) warn(`${where}: emoji chưa có icon ${[...left].join(' ')} (thêm vào tools/icons.mjs)`);
}
[...site.nav.flatMap((s) => s.items || []), ...site.modules].forEach((x) => {
  if (!icons[x.icon]) err(`content/site.json: "${x.title}" dùng icon không tồn tại "${x.icon}"`);
});

function checkMarkdown(file, pageKey) {
  const text = fs.readFileSync(rel(file), 'utf8');
  // container cân bằng
  let depth = 0, inFence = false;
  text.split(/\r?\n/).forEach((line, i) => {
    if (/^\s*(```|~~~)/.test(line)) inFence = !inFence;
    if (inFence) return;
    if (/^\s*:::\s*$/.test(line)) depth--;
    else if (/^\s*:::\s*[a-z]/i.test(line)) depth++;
    if (depth < 0) { err(`${file}:${i + 1} có ':::' đóng thừa`); depth = 0; }
  });
  if (depth !== 0) err(`${file}: còn ${depth} container ':::' chưa đóng`);
  if (inFence) err(`${file}: code fence chưa đóng`);
  const res = md.render(text, { page: pageKey });
  checkEmoji(file, res.html);
  // ảnh và sơ đồ
  for (const m of res.html.matchAll(/(?:<img src|data-src)="([^"]+)"/g)) {
    const src = m[1];
    if (!/^https?:/.test(src) && !fs.existsSync(rel(src))) err(`${file}: ảnh không tồn tại ${src}`);
  }
  // link nội bộ
  for (const m of res.html.matchAll(/href="#(\/[^"]*)"/g)) {
    const r = m[1];
    const parts = r.split('/').filter(Boolean);
    if (parts[0] === 'm' && !modIds.has(parts[1])) err(`${file}: link tới module không tồn tại ${r}`);
    else if (parts[0] === 'p' && !pageIds.has(parts[1])) err(`${file}: link tới trang không tồn tại ${r}`);
    else if (!['m', 'p', 'search'].includes(parts[0]) && !routes.has('/' + parts.join('/')) && parts.length) {
      if (!routes.has('/' + parts[0])) err(`${file}: route lạ ${r}`);
    }
  }
  // directive
  for (const m of res.html.matchAll(/data-directive="([^"]+)"/g)) {
    if (!['quiz', 'interview', 'modules', 'timeline', 'today', 'tierlegend', 'progress', 'profile', 'stats'].includes(m[1])) {
      err(`${file}: directive lạ {{${m[1]}}}`);
    }
  }
  // task trùng key
  const seen = new Set();
  res.tasks.forEach((t) => {
    if (seen.has(t.key)) warn(`${file}: checklist trùng nội dung "${t.text.slice(0, 50)}"`);
    seen.add(t.key);
  });
  return res;
}

const TIERS = new Set(['must', 'should', 'could']);
const allQ = new Set();
function checkQuiz(file) {
  let d;
  try { d = JSON.parse(fs.readFileSync(rel(file), 'utf8')); } catch (e) { err(`${file}: JSON lỗi — ${e.message}`); return null; }
  (d.questions || []).forEach((q, i) => {
    const at = `${file} câu #${i + 1} (${q.id || '?'})`;
    if (!q.id) err(`${at}: thiếu id`);
    else if (allQ.has(q.id)) err(`${at}: id trùng`);
    allQ.add(q.id);
    if (!TIERS.has(q.tier)) err(`${at}: tier không hợp lệ`);
    if (!['single', 'multi'].includes(q.type)) err(`${at}: type phải là single|multi`);
    if (!Array.isArray(q.options) || q.options.length < 2) err(`${at}: cần ≥ 2 options`);
    if (!Array.isArray(q.answer) || !q.answer.length) err(`${at}: thiếu answer`);
    else {
      q.answer.forEach((a) => { if (!(a >= 0 && a < (q.options || []).length)) err(`${at}: answer ${a} ngoài phạm vi`); });
      if (q.type === 'single' && q.answer.length !== 1) err(`${at}: single phải có đúng 1 đáp án`);
      if (new Set(q.answer).size !== q.answer.length) err(`${at}: answer bị lặp`);
    }
    if (!q.explain || q.explain.length < 20) err(`${at}: thiếu giải thích (explain)`);
    // Đáp án kiểu "Tất cả các đáp án trên" / "Cả A và B" phụ thuộc vị trí → không được xáo trộn
    if ((q.options || []).some((o) => /^\s*(tất cả (các )?(đáp án|phương án|ý)|cả [a-d] và [a-d]|không (có )?(đáp án|phương án) nào|all of the above|none of the above)/i.test(o)) && !q.fixed) {
      warn(`${at}: option kiểu "tất cả các đáp án trên…" nên đặt "fixed": true`);
    }
  });
  (d.interview || []).forEach((it, i) => {
    const at = `${file} interview #${i + 1}`;
    if (!it.id) err(`${at}: thiếu id`);
    else if (allQ.has(it.id)) err(`${at}: id trùng`);
    allQ.add(it.id);
    if (!TIERS.has(it.tier)) err(`${at}: tier không hợp lệ`);
    if (!it.q) err(`${at}: thiếu q`);
    if (!Array.isArray(it.look) || !it.look.length) err(`${at}: thiếu look[]`);
  });
  return d;
}

const summary = [];
for (const m of site.modules) {
  if (!fs.existsSync(rel(m.file))) { err(`Thiếu file module ${m.file}`); continue; }
  const res = checkMarkdown(m.file, m.id);
  const g = {};
  res.tasks.forEach((t) => { g[t.group] = (g[t.group] || 0) + 1; });
  let q = null;
  if (!fs.existsSync(rel(m.quiz))) err(`Thiếu file quiz ${m.quiz}`);
  else q = checkQuiz(m.quiz);
  if (!res.html.includes('data-directive="quiz"')) warn(`${m.file}: chưa có {{quiz}}`);
  if (!g.must) warn(`${m.file}: chưa có checklist :::must`);
  const qs = q ? q.questions || [] : [];
  summary.push({
    module: `CP${m.num} ${m.title}`,
    must: g.must || 0, should: g.should || 0, could: g.could || 0, lab: g.lab || 0, gate: g.gate || 0,
    quiz: qs.length,
    'quiz must': qs.filter((x) => x.tier === 'must').length,
    interview: q ? (q.interview || []).length : 0,
    kB: +(fs.statSync(rel(m.file)).size / 1024).toFixed(1)
  });
}
for (const p of pageIds) checkMarkdown(`content/pages/${p}.md`, 'p-' + p);
(site.searchPages || []).forEach((p) => { if (!pageIds.has(p.id)) err(`searchPages: không có trang ${p.id}`); });
site.nav.forEach((s) => (s.items || []).forEach((it) => {
  const parts = it.route.split('/').filter(Boolean);
  if (parts[0] === 'p' && !pageIds.has(parts[1])) err(`nav: trang không tồn tại ${it.route}`);
}));

console.table(summary);
if (warns.length) console.log('\n⚠️  Cảnh báo:\n - ' + warns.join('\n - '));
if (errors.length) {
  console.log('\n❌ Lỗi:\n - ' + errors.join('\n - '));
  process.exit(1);
}
console.log(`\n✅ Nội dung hợp lệ: ${site.modules.length} module, ${pageIds.size} trang, ${allQ.size} câu hỏi (quiz + interview).`);
