#!/usr/bin/env node
/**
 * Sinh assets/js/icons.js từ bộ icon Lucide (giấy phép ISC). Chỉ cần chạy lại khi muốn thêm/đổi icon:
 *   npm pack lucide-static && tar xzf lucide-static-*.tgz
 *   node tools/icons.mjs <đường-dẫn>/package
 * Site không cần cài gì: file sinh ra đã nằm trong repo.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const pkg = process.argv[2];
if (!pkg || !fs.existsSync(path.join(pkg, 'icons'))) {
  console.error('Cách dùng: node tools/icons.mjs <thư mục package của lucide-static>');
  process.exit(1);
}

/** Emoji trong nội dung → [icon, lớp màu, nhãn cho trình đọc màn hình]. Markdown vẫn viết emoji cho dễ đọc. */
const EMOJI = {
  '🔴': ['flag', 'c-must', 'Bắt buộc'], '🟡': ['star', 'c-should', 'Nên biết'], '🟢': ['sprout', 'c-could', 'Mở rộng'],
  '📖': ['book-open', 'c-theory', 'Lý thuyết'], '🛠': ['wrench', 'c-lab', 'Thực hành'],
  '✅': ['circle-check', 'c-ok', 'Đúng'], '❌': ['circle-x', 'c-bad', 'Sai'], '⛔': ['ban', 'c-bad', 'Không được'],
  '⚠': ['triangle-alert', 'c-warn', 'Cảnh báo'], '⏸': ['circle-pause', 'c-warn'],
  '○': ['circle', 'c-muted', 'Chưa bắt đầu'], '◐': ['status-doing', 'c-primary', 'Đang học'],
  '●': ['status-ready', 'c-warn', 'Sẵn sàng checkpoint'], '✔': ['status-verified', 'c-ok', 'Đã qua checkpoint'],
  '⏱': ['timer'], '🚀': ['rocket'], '📌': ['pin'], '🧑‍🏫': ['presentation'], '🎯': ['target'], '🧰': ['toolbox'],
  '📈': ['trending-up'], '🗓': ['calendar-days'], '🧠': ['brain'], '🔎': ['search'], '📋': ['clipboard-list'],
  '📝': ['notebook-pen'], '🎤': ['mic'], '💡': ['lightbulb'], '🧪': ['flask-conical'], '✍': ['pen-line'],
  '🧩': ['puzzle'], '🔌': ['plug'], '🤖': ['bot'], '👥': ['users'], '🎼': ['network'], '🔀': ['workflow'],
  '📚': ['library'], '🛡': ['shield-check'], '🧭': ['compass'], '🔗': ['link'], '👍': ['thumbs-up'], '👎': ['thumbs-down'],
  '👩‍💻': ['laptop'], '🏠': ['house'], '🔑': ['key-round'], 'ℹ': ['info'],
};

/** Icon chỉ dùng trong giao diện hoặc trong sơ đồ. */
const EXTRA = ['arrow-up-right', 'arrow-left', 'arrow-right', 'badge-check', 'calendar-check', 'chevron-right', 'clock', 'copy', 'check',
  'download', 'upload', 'trash-2', 'hourglass', 'layers', 'list-checks', 'maximize-2', 'menu', 'messages-square', 'moon', 'sun', 'x',
  'paperclip', 'pencil', 'play', 'refresh-cw', 'smile', 'meh', 'frown', 'scissors', 'octagon-x', 'power', 'user', 'archive', 'circle-stop'];

/** Vài hình tự vẽ (trạng thái checkpoint, logo) trên cùng lưới 24×24. */
const CUSTOM = {
  'status-doing': '<circle cx="12" cy="12" r="9"/><path d="M12 3a9 9 0 0 1 0 18z" fill="currentColor" stroke="none"/>',
  'status-ready': '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4.5" fill="currentColor" stroke="none"/>',
  'status-verified': '<circle cx="12" cy="12" r="10" fill="currentColor" stroke="none"/><path d="m7.8 12.3 2.9 2.9 5.6-6" stroke="var(--surface,#fff)" stroke-width="2.4"/>',
  brand: '<path d="M4 19.5h4.6v-4.6h4.6v-4.6h4.6V5.7" stroke-width="2.6"/><path d="m14.6 7.4 3.2-3.2 3.2 3.2" stroke-width="2.6"/>',
};

const names = [...new Set([...Object.values(EMOJI).map((e) => e[0]), ...EXTRA])].filter((n) => !CUSTOM[n]).sort();
const shapes = {};
for (const n of names) {
  const f = path.join(pkg, 'icons', n + '.svg');
  if (!fs.existsSync(f)) { console.error('Lucide không có icon: ' + n); process.exit(1); }
  shapes[n] = fs.readFileSync(f, 'utf8').replace(/<!--[\s\S]*?-->/g, '').replace(/^[\s\S]*?<svg[\s\S]*?>/, '').replace(/<\/svg>[\s\S]*$/, '')
    .replace(/\s*\n\s*/g, '').replace(/\s+\/>/g, '/>').trim();
}
Object.assign(shapes, CUSTOM);
const version = JSON.parse(fs.readFileSync(path.join(pkg, 'package.json'), 'utf8')).version;

const out = `/*!
 * L3+ Companion — bộ icon. FILE SINH TỰ ĐỘNG bởi tools/icons.mjs, đừng sửa tay.
 * Hình lấy từ Lucide v${version} (https://lucide.dev), giấy phép ISC: xem assets/LICENSES.md.
 */
(function (root) {
  'use strict';
  var L3 = (root.L3 = root.L3 || {});
  var SHAPES = ${JSON.stringify(shapes, null, 2).replace(/\n/g, '\n  ')};
  var EMOJI = ${JSON.stringify(EMOJI).replace(/\],/g, '],\n    ').replace('{', '{\n    ').replace(/\}$/, '\n  }')};
  var RE = new RegExp('(' + Object.keys(EMOJI).sort(function (a, b) { return b.length - a.length; }).join('|') + ')\\\\uFE0F?', 'g');

  /** icon('flag', 'c-must', 'Bắt buộc') → chuỗi <svg>. Không có nhãn thì ẩn với trình đọc màn hình. */
  function icon(name, cls, label) {
    if (!SHAPES[name]) return '';
    return '<svg class="i' + (cls ? ' ' + cls : '') + '"' +
      (label ? ' role="img" aria-label="' + label + '"' : ' aria-hidden="true"') + '><use href="#i-' + name + '"/></svg>';
  }
  /** Thay emoji trong một đoạn HTML bằng icon cùng bộ. */
  function iconize(html) {
    return html.replace(RE, function (m, e) { var x = EMOJI[e]; return icon(x[0], x[1], x[2]); });
  }

  L3.icons = SHAPES;
  L3.icon = icon;
  L3.iconize = iconize;

  if (typeof document !== 'undefined') {
    var box = document.createElement('div');
    box.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" width="0" height="0" style="position:absolute" aria-hidden="true">' +
      Object.keys(SHAPES).map(function (n) { return '<symbol id="i-' + n + '" viewBox="0 0 24 24">' + SHAPES[n] + '</symbol>'; }).join('') + '</svg>';
    document.body.insertBefore(box.firstChild, document.body.firstChild);
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
`;
fs.writeFileSync(path.join(ROOT, 'assets', 'js', 'icons.js'), out);
console.log(`✔ assets/js/icons.js · ${Object.keys(shapes).length} icon · ${(out.length / 1024).toFixed(1)} KB`);
