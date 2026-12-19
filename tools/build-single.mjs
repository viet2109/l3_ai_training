#!/usr/bin/env node
// Đóng gói cả site thành MỘT file HTML mở được bằng double-click, không cần server hay mạng:
//   node tools/build-single.mjs   → dist/l3-companion.html
// Cách làm: nhúng CSS/JS vào <style>/<script>, nhúng toàn bộ content/ vào window.__BUNDLE__ (app.js đọc từ đó trước khi fetch),
// đổi mọi đường dẫn assets/img/*.svg thành data URI. Tiến độ vẫn lưu trong localStorage của trình duyệt.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');
const walk = (dir) => fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true }).flatMap((d) => {
  const p = `${dir}/${d.name}`;
  return d.isDirectory() ? walk(p) : [p];
});

// 1) Ảnh → data URI
const images = {};
for (const p of walk('assets/img').filter((f) => f.endsWith('.svg'))) {
  images[p] = `data:image/svg+xml;base64,${Buffer.from(read(p)).toString('base64')}`;
}
const inlineImages = (text) => text.replace(/assets\/img\/[a-z0-9-]+\.svg/gi, (m) => images[m] || m);

// 2) Nội dung
const bundle = {};
for (const p of walk('content').filter((f) => /\.(md|json)$/.test(f))) bundle[p] = inlineImages(read(p));

// 3) Ghép HTML. JSON nhúng trong <script> phải tránh chuỗi "</script" và "<!--".
const safeJson = JSON.stringify(bundle).replace(/<\/(script)/gi, '<\\/$1').replace(/<!--/g, '<\\!--');
const safeJs = (js) => js.replace(/<\/(script)/gi, '<\\/$1');
let html = read('index.html');
html = html.replace(/<link rel="stylesheet" href="assets\/css\/app\.css">/, () => `<style>\n${read('assets/css/app.css')}\n</style>`);
const scripts = ['md', 'store', 'quiz', 'app'];
html = html.replace(/\s*<script src="assets\/js\/md\.js"><\/script>[\s\S]*?<script src="assets\/js\/app\.js"><\/script>/, () =>
  `\n  <script>window.__BUNDLE__ = ${safeJson};</script>\n` +
  scripts.map((s) => `  <script>\n${safeJs(read(`assets/js/${s}.js`))}\n</script>`).join('\n'));
html = inlineImages(html);
html = html.replace('<meta charset="utf-8">', `<meta charset="utf-8">\n  <!-- Bản đóng gói offline, tạo bởi tools/build-single.mjs lúc ${new Date().toISOString()} -->`);

const leftovers = html.match(/(src|href)="assets\/[^"]+"/g);
if (leftovers) {
  console.error('Còn đường dẫn chưa nhúng:', leftovers);
  process.exit(1);
}
fs.mkdirSync(path.join(ROOT, 'dist'), { recursive: true });
const out = path.join(ROOT, 'dist', 'l3-companion.html');
fs.writeFileSync(out, html);
console.log(`✔ ${path.relative(ROOT, out)} · ${(fs.statSync(out).size / 1024).toFixed(0)} KB · ${Object.keys(bundle).length} file nội dung · ${Object.keys(images).length} ảnh`);
