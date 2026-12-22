#!/usr/bin/env node
// Đóng gói cả site thành MỘT file HTML mở được bằng double-click, không cần server hay mạng:
//   node tools/build-single.mjs   → dist/l3-companion.html
// Cách làm: nhúng CSS/JS vào <style>/<script>, nhúng toàn bộ content/ vào window.__BUNDLE__ (app.js đọc từ đó trước khi fetch),
// kèm sơ đồ SVG và font. Tiến độ vẫn lưu trong localStorage của trình duyệt.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');
const walk = (dir) => fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true }).flatMap((d) => {
  const p = `${dir}/${d.name}`;
  return d.isDirectory() ? walk(p) : [p];
});

const dataURI = (p, type) => `data:${type};base64,${fs.readFileSync(path.join(ROOT, p)).toString('base64')}`;

// 1) Nội dung và sơ đồ: app.js lấy cả hai qua fetchText() nên chỉ cần bỏ nguyên văn vào bundle
const images = walk('assets/img').filter((f) => f.endsWith('.svg') && !f.endsWith('favicon.svg'));
const pages = walk('content').filter((f) => /\.(md|json)$/.test(f));
const bundle = {};
for (const p of [...pages, ...images]) bundle[p] = read(p);

// 2) CSS: nhúng font
const css = read('assets/css/app.css').replace(/url\("\.\.\/(fonts\/[\w-]+\.woff2)"\)/g, (m, p) => `url("${dataURI('assets/' + p, 'font/woff2')}")`);

// 3) Ghép HTML. JSON nhúng trong <script> phải tránh chuỗi "</script" và "<!--".
const safeJson = JSON.stringify(bundle).replace(/<\/(script)/gi, '<\\/$1').replace(/<!--/g, '<\\!--');
const safeJs = (js) => js.replace(/<\/(script)/gi, '<\\/$1');
let html = read('index.html');
html = html.replace(/<link rel="stylesheet" href="assets\/css\/app\.css">/, () => `<style>\n${css}\n</style>`);
const scripts = ['icons', 'md', 'store', 'quiz', 'app'];
html = html.replace(/\s*<script src="assets\/js\/icons\.js"><\/script>[\s\S]*?<script src="assets\/js\/app\.js"><\/script>/, () =>
  `\n  <script>window.__BUNDLE__ = ${safeJson};</script>\n` +
  scripts.map((s) => `  <script>\n${safeJs(read(`assets/js/${s}.js`))}\n</script>`).join('\n'));
html = html.replace('assets/img/favicon.svg', dataURI('assets/img/favicon.svg', 'image/svg+xml'));
html = html.replace('<meta charset="utf-8">', `<meta charset="utf-8">\n  <!-- Bản đóng gói offline, tạo bởi tools/build-single.mjs lúc ${new Date().toISOString()} -->`);

const leftovers = html.match(/(src|href)="assets\/[^"]+"|url\("\.\.\/[^"]+"\)/g);
if (leftovers) {
  console.error('Còn đường dẫn chưa nhúng:', leftovers);
  process.exit(1);
}
fs.mkdirSync(path.join(ROOT, 'dist'), { recursive: true });
const out = path.join(ROOT, 'dist', 'l3-companion.html');
fs.writeFileSync(out, html);
console.log(`✔ ${path.relative(ROOT, out)} · ${(fs.statSync(out).size / 1024).toFixed(0)} KB · ${pages.length} file nội dung · ${images.length} sơ đồ`);
