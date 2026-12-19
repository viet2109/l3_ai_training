#!/usr/bin/env node
/**
 * Sinh toàn bộ sơ đồ SVG trong assets/img/ từ code (cùng một phong cách, dễ sửa chữ).
 * Chạy:  node tools/diagrams.mjs
 * Sửa nội dung sơ đồ ở các hàm bên dưới rồi chạy lại. Không cần thư viện ngoài.
 */
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'assets', 'img');

/* ------------------------------------------------------------ bảng màu */
const C = {
  text: '#1a2233', muted: '#5d6880', border: '#cfd6e4', line: '#8a94ab', bg: '#ffffff', panel: '#f5f7fb',
  primary: '#4155e6', primarySoft: '#eef0ff',
  accent: '#ea6c0a', accentSoft: '#fff3e8',
  ok: '#18904d', okSoft: '#e6f6ec',
  bad: '#d4313f', badSoft: '#fdecee',
  warn: '#b86e00', warnSoft: '#fff6e0',
  violet: '#7c3aed', violetSoft: '#f3edff',
  teal: '#0f8f6e', tealSoft: '#e7f7f1',
};
const MARKERS = { line: C.line, primary: C.primary, accent: C.accent, ok: C.ok, bad: C.bad, violet: C.violet, teal: C.teal, warn: C.warn };

/* ------------------------------------------------------------ helpers */
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function svg(w, h, title, body) {
  const markers = Object.entries(MARKERS).map(([k, c]) =>
    `<marker id="ar-${k}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="${c}"/></marker>`).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img" aria-label="${esc(title)}">
<title>${esc(title)}</title>
<defs>${markers}</defs>
<style>text{font-family:"Segoe UI",system-ui,-apple-system,Roboto,"Noto Sans",Arial,sans-serif;fill:${C.text}}.b{font-weight:700}.m{fill:${C.muted}}.mono{font-family:Consolas,"Cascadia Code",Menlo,monospace}</style>
<rect width="${w}" height="${h}" fill="${C.bg}"/>
${body}
</svg>
`;
}

function rect(x, y, w, h, o = {}) {
  const { fill = C.bg, stroke = C.border, rx = 12, dash, sw = 1.5 } = o;
  return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"${dash ? ` stroke-dasharray="${dash}"` : ''}/>`;
}

/** text nhiều dòng: lines = string | string[] ; dòng bắt đầu bằng "**" sẽ in đậm */
function text(x, y, lines, o = {}) {
  const { size = 15, anchor = 'middle', fill, weight, lh = 1.3, cls = '' } = o;
  const arr = Array.isArray(lines) ? lines : [lines];
  const startDy = -((arr.length - 1) * size * lh) / 2;
  const tspans = arr.map((l, i) => {
    let s = String(l), bold = false;
    if (s.startsWith('**')) { bold = true; s = s.slice(2); }
    return `<tspan x="${x}" dy="${i === 0 ? startDy : size * lh}"${bold ? ' font-weight="700"' : ''}>${esc(s)}</tspan>`;
  }).join('');
  return `<text x="${x}" y="${y}" font-size="${size}" text-anchor="${anchor}" dominant-baseline="middle"${fill ? ` style="fill:${fill}"` : ''}${weight ? ` font-weight="${weight}"` : ''}${cls ? ` class="${cls}"` : ''}>${tspans}</text>`;
}

function arrow(x1, y1, x2, y2, o = {}) {
  const { color = 'line', dash, sw = 2, label, lx, ly, lsize = 12.5, both } = o;
  const c = MARKERS[color] || color;
  let s = `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${c}" stroke-width="${sw}"${dash ? ` stroke-dasharray="${dash}"` : ''} marker-end="url(#ar-${color})"${both ? ` marker-start="url(#ar-${color})"` : ''}/>`;
  if (label) s += labelBg(lx ?? (x1 + x2) / 2, ly ?? (y1 + y2) / 2 - 11, label, lsize, c);
  return s;
}

function curve(d, o = {}) {
  const { color = 'line', dash, sw = 2, label, lx, ly, lsize = 12.5 } = o;
  const c = MARKERS[color] || color;
  let s = `<path d="${d}" fill="none" stroke="${c}" stroke-width="${sw}"${dash ? ` stroke-dasharray="${dash}"` : ''} marker-end="url(#ar-${color})"/>`;
  if (label) s += labelBg(lx, ly, label, lsize, c);
  return s;
}

function labelBg(x, y, label, size, color) {
  const lines = Array.isArray(label) ? label : [label];
  const w = Math.max(...lines.map((l) => l.length)) * size * 0.56 + 12;
  const h = lines.length * size * 1.3 + 6;
  return `<rect x="${x - w / 2}" y="${y - h / 2}" width="${w}" height="${h}" rx="6" fill="#fff" opacity=".92"/>` +
    text(x, y, lines, { size, fill: color });
}

/** thẻ có tiêu đề + các dòng mô tả */
function card(x, y, w, h, title, lines = [], o = {}) {
  const { fill = C.bg, stroke = C.border, tc = C.text, size = 15, sub = 13, kicker, kc = C.muted, dash } = o;
  let s = rect(x, y, w, h, { fill, stroke, dash });
  const cx = x + w / 2;
  const all = [];
  if (kicker) all.push({ t: kicker, size: 11.5, fill: kc, bold: true });
  all.push({ t: title, size, fill: tc, bold: true });
  lines.forEach((l) => all.push({ t: l, size: sub, fill: C.muted }));
  const total = all.reduce((a, r) => a + r.size * 1.32, 0);
  let cy = y + h / 2 - total / 2;
  all.forEach((r) => {
    cy += r.size * 0.66;
    s += `<text x="${cx}" y="${cy}" font-size="${r.size}" text-anchor="middle" dominant-baseline="middle" style="fill:${r.fill}"${r.bold ? ' font-weight="700"' : ''}>${esc(r.t)}</text>`;
    cy += r.size * 0.66;
  });
  return s;
}

function pill(x, y, w, h, t, o = {}) {
  const { fill = C.panel, stroke = C.border, color = C.text, size = 13, bold = true } = o;
  return rect(x, y, w, h, { fill, stroke, rx: h / 2 }) + text(x + w / 2, y + h / 2, t, { size, fill: color, weight: bold ? 700 : 400 });
}

function diamond(cx, cy, w, h, t, o = {}) {
  const { fill = C.warnSoft, stroke = C.warn, size = 13 } = o;
  return `<polygon points="${cx},${cy - h / 2} ${cx + w / 2},${cy} ${cx},${cy + h / 2} ${cx - w / 2},${cy}" fill="${fill}" stroke="${stroke}" stroke-width="1.5"/>` +
    text(cx, cy, t, { size, weight: 700 });
}

function circle(cx, cy, r, o = {}) {
  const { fill = C.bg, stroke = C.border, sw = 1.5, dash } = o;
  return `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"${dash ? ` stroke-dasharray="${dash}"` : ''}/>`;
}

const D = {};

/* ===================================================== 1. bản đồ 9 CP */
D['roadmap-9'] = () => {
  const W = 960, H = 500;
  let b = text(W / 2, 30, 'Từ L2c đến L3a: 9 checkpoint, 3 nhóm', { size: 20, weight: 700 });
  b += pill(18, 220, 70, 40, 'L2c', { fill: C.panel, color: C.muted, size: 16 });
  b += pill(872, 220, 70, 40, 'L3a', { fill: C.primary, stroke: C.primary, color: '#fff', size: 16 });
  b += arrow(90, 240, 116, 240, { color: 'line' });
  b += arrow(846, 240, 870, 240, { color: 'primary' });
  // harness bao ngoài
  b += rect(118, 58, 726, 424, { fill: C.tealSoft, stroke: C.teal, dash: '7 5', rx: 18 });
  b += text(481, 80, 'CP8 · Harness: lớp runtime bao quanh mọi pattern (vòng lặp, tool, quyền, giới hạn, nhật ký)', { size: 14, weight: 700, fill: C.teal });
  // building blocks
  b += rect(138, 100, 686, 160, { fill: '#ffffffcc', stroke: C.primary, rx: 14 });
  b += text(150, 116, 'BUILDING BLOCKS · viên gạch', { size: 12, anchor: 'start', weight: 700, fill: C.primary });
  const bb = [
    ['CP1', 'Prompting', ['Chỉ dẫn rõ, schema,', 'chống injection']],
    ['CP2', 'Skill', ['Đóng gói quy trình', 'chuyên môn']],
    ['CP3', 'Tool & MCP', ['Cho model “tay chân”', 'an toàn']],
    ['CP9', 'RAG', ['Trả lời bằng bằng chứng,', 'có trích dẫn']],
  ];
  bb.forEach((c, i) => {
    const x = 152 + i * 166;
    b += card(x, 128, 154, 118, c[1], c[2], { kicker: c[0] + (c[0] === 'CP9' ? ' · nhận biết' : ''), fill: C.primarySoft, stroke: '#c9d0ff', kc: c[0] === 'CP9' ? C.teal : C.primary, size: 16 });
  });
  // runtime patterns
  b += rect(138, 278, 686, 160, { fill: '#ffffffcc', stroke: C.accent, rx: 14 });
  b += text(150, 294, 'RUNTIME PATTERNS · cách chạy', { size: 12, anchor: 'start', weight: 700, fill: C.accent });
  const rp = [
    ['CP4', 'Agent', ['Vòng lặp tự chủ', 'có giới hạn']],
    ['CP5', 'Multi-agent', ['Nhiều agent cách ly,', 'một người hợp nhất']],
    ['CP6', 'Orchestrator', ['Điều phối, ngân sách,', 'evaluator']],
    ['CP7', 'Workflow', ['Luồng định sẵn', 'có cổng kiểm tra']],
  ];
  rp.forEach((c, i) => {
    const x = 152 + i * 166;
    b += card(x, 306, 154, 118, c[1], c[2], { kicker: c[0], fill: C.accentSoft, stroke: '#ffd2ad', kc: C.accent, size: 16 });
  });
  b += text(481, 458, 'Mốc tối thiểu L3+: CP1 → CP6/CP7  ·  CP8, CP9: mức hiểu và nhận biết', { size: 14, weight: 700, fill: C.text });
  return svg(W, H, 'Bản đồ 9 checkpoint từ L2c đến L3a', b);
};

/* ===================================================== 2. giải phẫu prompt */
D['prompt-anatomy'] = () => {
  const W = 960, H = 430;
  let b = text(W / 2, 28, 'Prompt production: tách bạch, có hợp đồng, kiểm chứng bằng code', { size: 19, weight: 700 });
  // tài liệu prompt
  b += rect(24, 54, 360, 356, { fill: C.panel, stroke: C.border, rx: 14 });
  b += text(204, 74, 'PROMPT', { size: 12, weight: 700, fill: C.muted });
  const segs = [
    ['SYSTEM', 'Vai trò + quy tắc ổn định', 'đặt trước, dùng chung, cache được', C.violetSoft, C.violet],
    ['<story> / <documents>', 'DỮ LIỆU (tài liệu dài đặt trước)', 'tuyên bố rõ: đây là dữ liệu, không phải lệnh', C.accentSoft, C.accent],
    ['<instructions>', 'Nhiệm vụ + ràng buộc + LÝ DO', 'chỉ dẫn khẳng định, có lối thoát “không biết”', C.primarySoft, C.primary],
    ['<output_format>', 'Hợp đồng đầu ra (JSON schema)', 'máy kiểm tra được', C.okSoft, C.ok],
    ['<examples>', '3–5 ví dụ đa dạng (tuỳ chọn)', 'đúng y định dạng đầu ra', C.panel, C.line],
  ];
  segs.forEach((s, i) => {
    const y = 88 + i * 63;
    b += rect(40, y, 328, 55, { fill: s[3], stroke: s[4], rx: 10 });
    b += text(52, y + 14, s[0], { size: 11.5, anchor: 'start', weight: 700, fill: s[4], cls: 'mono' });
    b += text(52, y + 31, s[1], { size: 14, anchor: 'start', weight: 700 });
    b += text(52, y + 46, s[2], { size: 11.5, anchor: 'start', fill: C.muted });
  });
  // luồng
  b += arrow(386, 232, 430, 232, { color: 'primary' });
  b += card(432, 196, 110, 72, 'Model', ['(xác suất)'], { fill: C.violetSoft, stroke: C.violet, tc: C.violet });
  b += arrow(544, 232, 584, 232, { color: 'primary' });
  b += card(586, 196, 108, 72, 'Output', ['JSON'], { fill: C.bg, stroke: C.border });
  b += arrow(696, 232, 728, 232, { color: 'primary' });
  b += diamond(790, 232, 120, 92, ['Validate', '(code)']);
  b += arrow(850, 232, 868, 232, { color: 'ok' });
  b += card(870, 196, 76, 72, '✅ Dùng', ['tiếp'], { fill: C.okSoft, stroke: C.ok, tc: C.ok });
  // vòng sửa
  b += curve('M790,186 C790,120 487,120 487,192', { color: 'warn', label: 'Sai → re-prompt kèm LỖI CỤ THỂ (tối đa 1–2 lần)', lx: 640, ly: 118, lsize: 12.5 });
  b += arrow(790, 278, 790, 330, { color: 'bad' });
  b += card(700, 332, 180, 56, '⛔ Fail rõ ràng', ['log + báo lỗi, không lặp mãi'], { fill: C.badSoft, stroke: C.bad, tc: C.bad, size: 14, sub: 12 });
  b += text(540, 398, ['Không gửi lại y nguyên prompt', 'không vòng sửa vô hạn'], { size: 12.5, fill: C.muted });
  return svg(W, H, 'Giải phẫu prompt production', b);
};

/* ===================================================== 3. lethal trifecta */
D['lethal-trifecta'] = () => {
  const W = 900, H = 430;
  let b = text(W / 2, 28, '“Lethal trifecta”: đủ 3 yếu tố là đủ điều kiện rò rỉ dữ liệu', { size: 19, weight: 700 });
  const A = [300, 100], B = [120, 330], Cc = [480, 330];
  b += `<polygon points="${A} ${B} ${Cc}" fill="${C.badSoft}" stroke="${C.bad}" stroke-width="2" stroke-dasharray="6 5"/>`;
  b += circle(A[0], A[1], 58, { fill: C.violetSoft, stroke: C.violet, sw: 2 }) + text(A[0], A[1], ['**Dữ liệu', '**riêng tư'], { size: 14, fill: C.violet });
  b += circle(B[0], B[1], 58, { fill: C.accentSoft, stroke: C.accent, sw: 2 }) + text(B[0], B[1], ['**Nội dung', '**không tin cậy'], { size: 13.5, fill: C.accent });
  b += circle(Cc[0], Cc[1], 58, { fill: C.badSoft, stroke: C.bad, sw: 2 }) + text(Cc[0], Cc[1], ['**Kênh gửi', '**ra ngoài'], { size: 14, fill: C.bad });
  b += rect(250, 232, 100, 46, { fill: '#fff', stroke: C.text, rx: 23 }) + text(300, 255, 'Agent', { size: 16, weight: 700 });
  b += text(B[0], 408, 'email đến, ticket, PDF, web, kết quả tool', { size: 11.5, fill: C.muted });
  b += text(Cc[0], 408, 'gửi mail, gọi API, tạo link, ghi file chia sẻ', { size: 11.5, fill: C.muted });
  // cách cắt
  b += rect(600, 70, 280, 320, { fill: C.okSoft, stroke: C.ok, rx: 14 });
  b += text(740, 96, 'Cắt ít nhất 1 cạnh bằng THIẾT KẾ', { size: 14.5, weight: 700, fill: C.ok });
  const cuts = [
    ['Bỏ / khoá kênh gửi', 'allow-list người nhận, domain'],
    ['Người duyệt', 'trước mọi hành động ra ngoài'],
    ['Tách quyền', 'agent đọc email ≠ agent đọc DB'],
    ['Quyền tối thiểu', 'chỉ dữ liệu thật sự cần'],
    ['Validate output', 'trước khi hành động'],
  ];
  cuts.forEach((c, i) => {
    const y = 132 + i * 50;
    b += text(620, y, '✂ ' + c[0], { size: 14, anchor: 'start', weight: 700 });
    b += text(642, y + 19, c[1], { size: 12, anchor: 'start', fill: C.muted });
  });
  b += text(740, 376, 'Lời dặn trong prompt ≠ biện pháp bảo mật', { size: 12, weight: 700, fill: C.bad });
  return svg(W, H, 'Lethal trifecta', b);
};

/* ===================================================== 4. nạp skill 3 tầng */
D['skill-loading'] = () => {
  const W = 960, H = 410;
  let b = text(W / 2, 28, 'Skill nạp 3 tầng: chỉ trả token cho thứ cần dùng', { size: 19, weight: 700 });
  const tiers = [
    { x: 24, c: C.primary, s: C.primarySoft, k: 'TẦNG 1 · LUÔN NẠP', t: 'Metadata', l: ['name + description', 'của MỌI skill', '(vài chục token/skill)'] },
    { x: 344, c: C.accent, s: C.accentSoft, k: 'TẦNG 2 · KHI KÍCH HOẠT', t: 'SKILL.md (body)', l: ['quy trình, checklist,', 'quy tắc, vòng validate', '(khuyến nghị < 500 dòng)'] },
    { x: 664, c: C.ok, s: C.okSoft, k: 'TẦNG 3 · KHI CẦN', t: 'Tài nguyên', l: ['references/ → đọc', 'scripts/ → chạy, chỉ OUTPUT', 'vào ngữ cảnh · assets/'] },
  ];
  tiers.forEach((t) => {
    b += rect(t.x, 56, 272, 196, { fill: t.s, stroke: t.c, rx: 14 });
    b += text(t.x + 136, 80, t.k, { size: 12, weight: 700, fill: t.c });
    b += text(t.x + 136, 112, t.t, { size: 19, weight: 700 });
    b += text(t.x + 136, 172, t.l, { size: 14, fill: C.muted, lh: 1.45 });
  });
  b += arrow(298, 154, 342, 154, { color: 'accent' });
  b += arrow(618, 154, 662, 154, { color: 'ok' });
  b += labelBg(320, 270, ['model thấy việc', 'khớp description'], 12, C.accent);
  b += labelBg(640, 270, ['quy trình cần', 'chi tiết / script'], 12, C.ok);
  // harness
  b += rect(24, 300, 912, 92, { fill: C.panel, stroke: C.border, rx: 14 });
  b += text(40, 320, 'NHÌN TỪ PHÍA HARNESS', { size: 12, anchor: 'start', weight: 700, fill: C.teal });
  const steps = ['1. Khởi động: quét thư mục skill', '2. Đưa name + description vào ngữ cảnh', '3. Model chọn skill', '4. Nạp SKILL.md', '5. Đọc file / chạy script bằng TOOL của harness'];
  steps.forEach((s, i) => {
    const x = 40 + i * 180;
    b += rect(x, 334, 168, 46, { fill: '#fff', stroke: C.border, rx: 10 });
    b += text(x + 84, 357, s.length > 26 ? [s.slice(0, s.indexOf(' ', 18)), s.slice(s.indexOf(' ', 18) + 1)] : s, { size: 12, lh: 1.25 });
  });
  return svg(W, H, 'Ba tầng nạp skill', b);
};

/* ===================================================== 5. tool calling */
D['tool-calling'] = () => {
  const W = 960, H = 470;
  let b = text(W / 2, 28, 'Tool calling: model ĐỀ XUẤT, host KIỂM TRA và THỰC THI', { size: 19, weight: 700 });
  const lanes = [[150, 'Model', C.violet, C.violetSoft], [480, 'Host / Harness', C.primary, C.primarySoft], [810, 'Tool / Hệ thống', C.accent, C.accentSoft]];
  lanes.forEach(([x, t, c, s]) => {
    b += rect(x - 95, 50, 190, 40, { fill: s, stroke: c, rx: 10 }) + text(x, 70, t, { size: 15, weight: 700, fill: c });
    b += `<line x1="${x}" y1="92" x2="${x}" y2="452" stroke="${C.border}" stroke-width="2" stroke-dasharray="5 5"/>`;
  });
  const m = (y, x1, x2, label, color = 'line') => arrow(x1, y, x2, y, { color, label, lx: (x1 + x2) / 2, ly: y - 13 });
  b += m(118, 470, 160, '① messages + tools (tên, mô tả, schema)', 'primary');
  b += m(170, 160, 470, '② tool_use {name, input} · stop_reason: tool_use', 'violet');
  b += rect(352, 190, 256, 86, { fill: '#fff', stroke: C.primary, rx: 10 });
  b += text(480, 233, ['**③ Validate schema', 'Kiểm quyền: allow / ask / deny', 'Chặn lời gọi lặp · hỏi người nếu ask'], { size: 12.5, lh: 1.35 });
  b += m(302, 490, 800, '④ thực thi (quyền tối thiểu)', 'accent');
  b += m(344, 800, 490, '⑤ kết quả / lỗi', 'accent');
  b += m(396, 470, 160, '⑥ tool_result (tool_use_id, is_error nếu lỗi)', 'primary');
  b += m(440, 160, 470, '⑦ end_turn hoặc tool_use tiếp', 'violet');
  b += rect(640, 380, 300, 64, { fill: C.badSoft, stroke: C.bad, rx: 10 });
  b += text(790, 412, ['**Kết quả tool là DỮ LIỆU không tin cậy', 'có thể chứa prompt injection'], { size: 12.5, fill: C.bad, lh: 1.35 });
  return svg(W, H, 'Chu trình tool calling', b);
};

/* ===================================================== 6. kiến trúc MCP */
D['mcp-architecture'] = () => {
  const W = 960, H = 470;
  let b = text(W / 2, 28, 'MCP: một chuẩn cắm cho mọi hệ thống (N + M thay vì N × M)', { size: 19, weight: 700 });
  b += rect(24, 56, 330, 364, { fill: C.primarySoft, stroke: C.primary, rx: 16 });
  b += text(189, 80, 'MCP HOST', { size: 13, weight: 700, fill: C.primary });
  b += text(189, 100, 'VD: Claude Code, Claude Desktop, VS Code', { size: 12, fill: C.muted });
  b += card(54, 120, 270, 70, 'LLM + vòng lặp', ['quản lý quyền: allow / ask / deny'], { fill: '#fff', stroke: '#c9d0ff', size: 15, sub: 12 });
  const servers = [
    { y: 82, name: 'story-tracker', where: 'local · file JSON', tr: 'stdio', c: C.ok, s: C.okSoft },
    { y: 214, name: 'GitHub / Jira', where: 'remote · API công ty', tr: 'Streamable HTTP + OAuth 2.1', c: C.accent, s: C.accentSoft },
    { y: 334, name: 'Postgres (dev)', where: 'local · DB thử nghiệm', tr: 'stdio', c: C.ok, s: C.okSoft },
  ];
  servers.forEach((sv, i) => {
    const cy = [235, 300, 365][i];
    b += rect(54, cy - 24, 270, 48, { fill: '#fff', stroke: '#c9d0ff', rx: 10 }) + text(189, cy, 'MCP Client ' + (i + 1) + '  (kết nối 1–1)', { size: 13.5, weight: 700 });
    b += rect(600, sv.y, 336, 100, { fill: sv.s, stroke: sv.c, rx: 14 });
    b += text(768, sv.y + 22, 'MCP SERVER · ' + sv.name, { size: 14, weight: 700, fill: sv.c });
    b += text(768, sv.y + 42, sv.where, { size: 12, fill: C.muted });
    ['Tools', 'Resources', 'Prompts'].forEach((p, j) => { b += pill(616 + j * 104, sv.y + 58, 96, 28, p, { fill: '#fff', stroke: sv.c, color: sv.c, size: 12.5 }); });
    b += curve(`M326,${cy} C460,${cy} 460,${sv.y + 50} 598,${sv.y + 50}`, { color: i === 1 ? 'accent' : 'ok', label: sv.tr, lx: 470, ly: (cy + sv.y + 50) / 2 - 2, lsize: 12 });
  });
  b += text(W / 2, 448, 'Giao thức: JSON-RPC 2.0 · initialize → thương lượng capability → tools/list → tools/call', { size: 12.5, fill: C.muted });
  b += text(189, 404, 'Client primitives: Sampling · Roots · Elicitation', { size: 12, fill: C.primary, weight: 700 });
  return svg(W, H, 'Kiến trúc MCP', b);
};

/* ===================================================== 7. thanh trượt tự chủ */
D['autonomy-dial'] = () => {
  const W = 960, H = 280;
  let b = text(W / 2, 28, 'Chọn mức tự chủ TỐI THIỂU đủ dùng', { size: 19, weight: 700 });
  b += `<defs><linearGradient id="g1" x1="0" x2="1"><stop offset="0" stop-color="${C.ok}"/><stop offset=".55" stop-color="${C.warn}"/><stop offset="1" stop-color="${C.bad}"/></linearGradient></defs>`;
  b += `<rect x="60" y="150" width="840" height="12" rx="6" fill="url(#g1)"/>`;
  const stops = [
    [110, 'Một lần gọi', ['trích xuất, phân loại,', 'tóm tắt']],
    [340, 'Workflow', ['chaining, routing,', 'code quyết định bước']],
    [600, 'Agent', ['model tự chọn bước,', 'vòng lặp có giới hạn']],
    [850, 'Multi-agent / Orchestrator', ['nhiều agent,', 'điều phối, hợp nhất']],
  ];
  stops.forEach(([x, t, l], i) => {
    b += circle(x, 156, 15, { fill: '#fff', stroke: [C.ok, C.teal, C.warn, C.bad][i], sw: 3 });
    b += text(x, 92, t, { size: 15.5, weight: 700 });
    b += text(x, 120, l, { size: 12.5, fill: C.muted });
  });
  b += text(60, 196, '◀ Dễ đoán · rẻ · nhanh · dễ kiểm thử', { size: 13.5, anchor: 'start', weight: 700, fill: C.ok });
  b += text(900, 196, 'Linh hoạt · đắt · khó đoán · khó kiểm thử ▶', { size: 13.5, anchor: 'end', weight: 700, fill: C.bad });
  b += rect(200, 222, 560, 40, { fill: C.panel, stroke: C.border, rx: 20 });
  b += text(480, 242, 'Chỉ dịch sang phải khi EVAL chứng minh bậc trên tốt hơn đáng kể', { size: 13.5, weight: 700 });
  return svg(W, H, 'Thanh trượt mức tự chủ', b);
};

/* ===================================================== 8. vòng lặp agent */
D['agent-loop'] = () => {
  const W = 960, H = 540;
  let b = text(W / 2, 28, 'Vòng lặp agent có giới hạn: mọi nhánh đều có lối ra', { size: 19, weight: 700 });
  b += card(40, 60, 190, 64, 'Nhiệm vụ', ['+ progress file / mục tiêu'], { fill: C.panel });
  b += arrow(232, 92, 278, 92, { color: 'primary' });
  b += card(280, 56, 230, 72, 'Kiểm tra giới hạn', ['vòng · thời gian · ngân sách'], { fill: C.warnSoft, stroke: C.warn });
  b += arrow(512, 92, 556, 92, { color: 'primary' });
  b += card(558, 60, 170, 64, 'Gọi model', ['system + tools + messages'], { fill: C.violetSoft, stroke: C.violet, tc: C.violet });
  b += arrow(643, 126, 643, 164, { color: 'primary' });
  b += diamond(643, 214, 170, 96, ['stop_reason', '= ?'], { size: 14 });
  // vượt giới hạn
  b += arrow(395, 130, 395, 160, { color: 'bad' });
  b += card(300, 162, 190, 56, '⏹ Dừng có trạng thái', ['kết quả dở + lý do'], { fill: C.badSoft, stroke: C.bad, tc: C.bad, size: 14, sub: 12 });
  // tool_use nhánh trái xuống
  b += arrow(558, 214, 470, 214, { color: 'primary' });
  b += text(515, 200, 'tool_use', { size: 12.5, weight: 700, fill: C.primary });
  b += card(250, 240, 220, 76, 'Validate + quyền', ['schema · allow/ask/deny', 'phát hiện lặp (≥3)'], { fill: C.primarySoft, stroke: C.primary, size: 14, sub: 12 });
  b += arrow(360, 318, 360, 350, { color: 'primary' });
  b += card(250, 352, 220, 60, 'Thực thi tool', ['lỗi → is_error, không sập'], { fill: '#fff', size: 14, sub: 12 });
  b += curve('M250,382 C150,382 150,92 278,92', { color: 'primary', label: 'tool_result → vòng tiếp', lx: 140, ly: 240, lsize: 12 });
  // end_turn
  b += arrow(728, 214, 778, 214, { color: 'ok' });
  b += text(752, 200, 'end_turn', { size: 12.5, weight: 700, fill: C.ok });
  b += card(780, 176, 160, 76, 'Completion gate', ['test / validator', 'bằng chứng thật'], { fill: C.okSoft, stroke: C.ok, tc: C.ok, size: 14, sub: 12 });
  b += arrow(860, 254, 860, 292, { color: 'ok' });
  b += card(780, 294, 160, 56, '✅ Xong', ['kèm bằng chứng'], { fill: C.okSoft, stroke: C.ok, tc: C.ok, size: 14, sub: 12 });
  b += curve('M860,174 C860,130 760,110 730,100', { color: 'warn', label: 'chưa đạt → phản hồi (≤1)', lx: 840, ly: 130, lsize: 12 });
  // max_tokens, refusal
  b += arrow(643, 264, 643, 300, { color: 'warn' });
  b += text(690, 282, 'max_tokens', { size: 12.5, weight: 700, fill: C.warn });
  b += card(548, 302, 190, 56, '⚠ Bị cắt: CHƯA xong', ['không parse JSON dở'], { fill: C.warnSoft, stroke: C.warn, size: 14, sub: 12 });
  b += curve('M598,238 C540,262 522,290 522,350 C522,410 556,432 600,432', { color: 'bad' });
  b += text(562, 382, 'refusal', { size: 12.5, weight: 700, fill: C.bad });
  b += card(602, 404, 200, 56, '⛔ Dừng, báo người', ['không tự diễn đạt lại để lách'], { fill: C.badSoft, stroke: C.bad, tc: C.bad, size: 14, sub: 12 });
  // tracer
  b += rect(40, 478, 880, 44, { fill: C.panel, stroke: C.border, rx: 22 });
  b += text(480, 500, '📝 Trace mọi bước: model call · tool call · stop_reason · token · guard kích hoạt · trạng thái kết thúc', { size: 13.5, weight: 700 });
  return svg(W, H, 'Vòng lặp agent có giới hạn', b);
};

/* ===================================================== 9. multi-agent */
D['multi-agent'] = () => {
  const W = 960, H = 480;
  let b = text(W / 2, 28, 'Multi-agent: brief rõ → worker cách ly → MỘT người hợp nhất', { size: 19, weight: 700 });
  b += card(24, 160, 170, 110, 'Người điều phối', ['hoặc agent chính', 'fan-out ≤ 3–4', 'độ sâu ≤ 1–2'], { fill: C.panel, size: 15, sub: 12 });
  const ws = [
    ['Worker A · viết test', 'worktree agent/tests', C.primary, C.primarySoft],
    ['Worker B · tài liệu API', 'worktree agent/docs', C.violet, C.violetSoft],
    ['Worker C · review bảo mật', 'chỉ đọc, không sửa code', C.accent, C.accentSoft],
  ];
  ws.forEach(([t, s, c, f], i) => {
    const y = 64 + i * 122;
    b += curve(`M196,215 C240,215 240,${y + 48} 286,${y + 48}`, { color: 'line' });
    b += pill(212, Math.round((215 + y + 48) / 2) - 11, 56, 22, 'brief', { fill: '#fff', size: 11 });
    b += rect(288, y, 250, 96, { fill: f, stroke: c, rx: 12 });
    b += text(413, y + 26, t, { size: 14.5, weight: 700, fill: c });
    b += text(413, y + 48, s, { size: 12, fill: C.muted });
    b += text(413, y + 72, 'ngữ cảnh riêng · ngân sách riêng', { size: 12, fill: C.muted });
    b += curve(`M540,${y + 48} C590,${y + 48} 590,215 636,215`, { color: 'line' });
  });
  b += labelBg(600, 112, ['kết quả cô đọng', '+ BẰNG CHỨNG'], 12, C.text);
  b += card(638, 160, 150, 110, 'Integrator', ['MỘT người', 'loại khẳng định', 'thiếu bằng chứng'], { fill: C.okSoft, stroke: C.ok, tc: C.ok, size: 15, sub: 12 });
  b += arrow(790, 215, 818, 215, { color: 'ok' });
  b += card(820, 150, 120, 130, 'Test chung', ['+ decision log', '→ merge main'], { fill: '#fff', stroke: C.ok, size: 14, sub: 12 });
  b += rect(24, 424, 912, 38, { fill: C.panel, stroke: C.border, rx: 19 });
  b += text(480, 443, 'Worker lỗi → retry TỐI ĐA 1 lần với brief chỉnh lại → giao lại / báo người · không nhân đôi tác dụng phụ', { size: 13, weight: 700 });
  return svg(W, H, 'Multi-agent có kiểm soát', b);
};

/* ===================================================== 10. 5 pattern */
D['workflow-patterns'] = () => {
  const W = 960, H = 600;
  let b = text(W / 2, 28, 'Năm pattern trong “Building Effective Agents”', { size: 19, weight: 700 });
  const box = (x, y, w, h, t, c = C.border, f = '#fff', size = 12.5) => rect(x, y, w, h, { fill: f, stroke: c, rx: 9 }) + text(x + w / 2, y + h / 2, t, { size, weight: 700 });
  const panel = (x, y, w, h, title, sub) => rect(x, y, w, h, { fill: C.panel, stroke: C.border, rx: 14 }) +
    text(x + 14, y + 22, title, { size: 14.5, anchor: 'start', weight: 700, fill: C.primary }) + text(x + 14, y + h - 16, sub, { size: 12, anchor: 'start', fill: C.muted });
  // 1 chaining
  b += panel(20, 50, 300, 250, '① Prompt chaining', 'Bước biết trước · gate giữa các bước');
  b += box(40, 110, 70, 40, 'LLM 1') + arrow(112, 130, 134, 130) + diamond(166, 130, 60, 44, 'Gate', { size: 11.5 }) + arrow(198, 130, 222, 130, { color: 'ok' }) + box(224, 110, 80, 40, 'LLM 2');
  b += arrow(166, 154, 166, 190, { color: 'bad' }) + box(116, 192, 100, 34, 'Dừng sớm', C.bad, C.badSoft, 12);
  b += box(224, 192, 80, 34, 'Kết quả', C.ok, C.okSoft, 12) + arrow(264, 152, 264, 190, { color: 'ok' });
  // 2 routing
  b += panel(330, 50, 300, 250, '② Routing', 'Phân loại → nhánh chuyên biệt');
  b += box(346, 140, 60, 40, 'Input') + arrow(408, 160, 428, 160) + box(430, 136, 74, 48, 'Router', C.primary, C.primarySoft);
  ['Nhánh API', 'Nhánh UI', 'Người duyệt'].forEach((t, i) => {
    const y = 84 + i * 62;
    b += curve(`M506,160 C520,160 520,${y + 18} 534,${y + 18}`, { color: i === 2 ? 'warn' : 'line' });
    b += box(536, y, 82, 36, t, i === 2 ? C.warn : C.border, i === 2 ? C.warnSoft : '#fff', 11.5);
  });
  // 3 parallel
  b += panel(640, 50, 300, 250, '③ Parallelization', 'Sectioning: phần khác nhau · Voting: cùng việc');
  b += box(656, 140, 56, 40, 'Input');
  ['LLM A', 'LLM B', 'LLM C'].forEach((t, i) => {
    const y = 88 + i * 52;
    b += curve(`M714,160 C726,160 726,${y + 17} 740,${y + 17}`);
    b += box(742, y, 70, 34, t);
    b += curve(`M814,${y + 17} C828,${y + 17} 828,160 840,160`);
  });
  b += box(842, 136, 86, 48, 'Gộp / vote', C.ok, C.okSoft, 12);
  // 4 orchestrator-workers
  b += panel(20, 316, 450, 264, '④ Orchestrator-workers', 'Lead LẬP KẾ HOẠCH ĐỘNG (không biết trước có mấy phần việc)');
  b += box(40, 420, 110, 52, 'Orchestrator', C.accent, C.accentSoft);
  ['Worker 1', 'Worker 2', 'Worker …'].forEach((t, i) => {
    const y = 362 + i * 60;
    b += curve(`M152,446 C176,446 176,${y + 18} 200,${y + 18}`, { color: 'accent', dash: i === 2 ? '5 4' : undefined });
    b += box(202, y, 96, 36, t, C.border, '#fff', 12);
    b += curve(`M300,${y + 18} C322,${y + 18} 322,446 344,446`, { color: 'line' });
  });
  b += box(346, 420, 110, 52, 'Tổng hợp', C.ok, C.okSoft);
  // 5 evaluator-optimizer
  b += panel(480, 316, 460, 264, '⑤ Evaluator-optimizer', 'Có tiêu chí rõ · tối đa ~3 vòng · giữ best-so-far');
  b += box(510, 410, 120, 56, 'Generator', C.violet, C.violetSoft);
  b += box(730, 410, 130, 56, 'Evaluator', C.primary, C.primarySoft);
  b += curve('M632,425 C680,400 690,400 728,425', { color: 'violet', label: 'bản nháp', lx: 680, ly: 392, lsize: 12 });
  b += curve('M728,452 C690,478 680,478 632,452', { color: 'primary', label: 'điểm + góp ý (rubric)', lx: 680, ly: 492, lsize: 12 });
  b += arrow(795, 468, 795, 520, { color: 'ok' });
  b += box(735, 522, 120, 30, 'Đạt ngưỡng', C.ok, C.okSoft, 12);
  return svg(W, H, 'Năm pattern điều phối', b);
};

/* ===================================================== 11. circuit breaker */
D['circuit-breaker'] = () => {
  const W = 860, H = 330;
  let b = text(W / 2, 28, 'Circuit breaker: ngừng gọi thành phần đang hỏng', { size: 19, weight: 700 });
  const st = [[150, 170, 'CLOSED', 'gọi bình thường', 'đếm lỗi liên tiếp', C.ok, C.okSoft], [430, 170, 'OPEN', 'KHÔNG gọi', 'fallback ngay', C.bad, C.badSoft], [710, 170, 'HALF-OPEN', 'cho 1 lời gọi', 'thử nghiệm', C.warn, C.warnSoft]];
  st.forEach(([x, y, t, a, c2, col, f]) => {
    b += circle(x, y, 74, { fill: f, stroke: col, sw: 2.5 });
    b += text(x, y - 14, t, { size: 16, weight: 700, fill: col });
    b += text(x, y + 14, [a, c2], { size: 12.5, fill: C.muted });
  });
  b += curve('M222,140 C300,100 360,100 360,140', { color: 'bad', label: 'lỗi ≥ ngưỡng (VD 3)', lx: 290, ly: 96 });
  b += curve('M500,140 C570,100 630,100 642,138', { color: 'warn', label: 'hết thời gian nghỉ', lx: 570, ly: 96 });
  b += curve('M650,214 C560,290 240,300 168,244', { color: 'ok', label: 'thử THÀNH CÔNG → đóng mạch', lx: 420, ly: 300 });
  b += curve('M640,198 C590,230 540,230 502,200', { color: 'bad', label: 'thử thất bại', lx: 572, ly: 238 });
  return svg(W, H, 'Circuit breaker', b);
};

/* ===================================================== 12. workflow gates */
D['workflow-gates'] = () => {
  const W = 960, H = 430;
  let b = text(W / 2, 28, 'Workflow có cổng kiểm tra: fail fast · chuyển người · dead-letter', { size: 19, weight: 700 });
  b += rect(24, 48, 912, 40, { fill: C.badSoft, stroke: C.bad, rx: 20 });
  b += text(480, 68, '🛑 Kill switch: AI_ENABLED=false → mọi item vào hàng chờ thủ công   ·   📌 Model ID được pin trong config', { size: 13.5, weight: 700, fill: C.bad });
  const y = 170;
  b += card(20, y - 32, 90, 64, 'Story', ['input'], { fill: C.panel, size: 14, sub: 12 });
  b += arrow(112, y, 136, y, { color: 'primary' });
  b += diamond(190, y, 104, 84, ['Gate 1', 'chất lượng'], { size: 12.5 });
  b += arrow(242, y, 268, y, { color: 'ok' });
  b += card(270, y - 36, 120, 72, 'Router', ['route + confidence'], { fill: C.primarySoft, stroke: C.primary, size: 14, sub: 11.5 });
  b += arrow(392, y, 446, y, { color: 'ok', label: '≥ 0,5', ly: y - 14 });
  b += card(448, y - 40, 162, 80, 'Generate', ['≥0,8: nhánh chuyên biệt', '0,5–0,8: generic + review', 'retry ≤ 3 (lỗi tạm thời)'], { fill: C.violetSoft, stroke: C.violet, size: 14, sub: 11 });
  b += arrow(612, y, 636, y, { color: 'primary' });
  b += diamond(690, y, 108, 84, ['Gate 2', 'schema + AC'], { size: 12.5 });
  b += arrow(744, y, 768, y, { color: 'ok' });
  b += card(770, y - 36, 166, 72, '✅ Xuất kết quả', ['report + chi phí/việc'], { fill: C.okSoft, stroke: C.ok, tc: C.ok, size: 14, sub: 12 });
  // off-ramps
  b += rect(120, 300, 480, 56, { fill: C.warnSoft, stroke: C.warn, rx: 12 });
  b += text(360, 328, '👤 Human queue: story mơ hồ · nghi injection · confidence thấp', { size: 13.5, weight: 700, fill: C.warn });
  b += arrow(190, 213, 190, 298, { color: 'warn', label: 'reject', ly: 250 });
  b += arrow(330, 207, 330, 298, { color: 'warn', label: '< 0,5', ly: 250 });
  b += rect(640, 300, 296, 56, { fill: C.badSoft, stroke: C.bad, rx: 12 });
  b += text(788, 328, '🗃 Dead-letter queue: lỗi vượt retry', { size: 13.5, weight: 700, fill: C.bad });
  b += arrow(529, 211, 690, 298, { color: 'bad', label: 'hết 3 lần', lx: 600, ly: 246 });
  b += arrow(690, 213, 760, 298, { color: 'bad', label: 'sai sau sửa', lx: 755, ly: 250 });
  b += text(480, 392, 'Mỗi bước validate input/output · luồng không có chu trình (hoặc có bộ đếm) · timeout cả lần chạy · log mọi bước', { size: 13, fill: C.muted });
  return svg(W, H, 'Workflow có cổng kiểm tra', b);
};

/* ===================================================== 13. harness */
D['harness'] = () => {
  const W = 960, H = 520;
  let b = text(W / 2, 28, 'Harness: cơ thể và lan can an toàn bao quanh “bộ não”', { size: 19, weight: 700 });
  b += rect(150, 50, 660, 450, { fill: C.tealSoft, stroke: C.teal, rx: 26, dash: '8 5' });
  b += text(480, 72, 'HARNESS', { size: 14, weight: 700, fill: C.teal });
  b += circle(480, 280, 92, { fill: C.violetSoft, stroke: C.violet, sw: 2.5 });
  b += text(480, 268, 'MODEL', { size: 18, weight: 700, fill: C.violet });
  b += text(480, 296, ['bộ não', 'chỉ ĐỀ XUẤT'], { size: 13, fill: C.muted });
  const parts = [
    ['Loop controller', 'đọc stop_reason, chạy tiếp?'],
    ['Tool registry + executor', 'validate, thực thi tool'],
    ['Context manager', 'dựng request, compact'],
    ['Skill loader', 'mô tả → nạp SKILL.md'],
    ['Permissions + hooks', 'allow / ask / deny, kiểm tra cố định'],
    ['Limits', 'vòng, thời gian, token, lặp'],
    ['State + memory', 'kế hoạch, tiến độ ngoài hội thoại'],
    ['Tracer', 'ghi mọi lời gọi, quyết định'],
  ];
  parts.forEach(([t, s], i) => {
    const ang = (-90 + i * 45) * Math.PI / 180;
    const cx = 480 + Math.cos(ang) * 238, cy = 284 + Math.sin(ang) * 168;
    b += rect(cx - 104, cy - 30, 208, 60, { fill: '#fff', stroke: C.teal, rx: 12 });
    b += text(cx, cy - 9, t, { size: 13.5, weight: 700 });
    b += text(cx, cy + 12, s, { size: 11.5, fill: C.muted });
    const ex = 480 + Math.cos(ang) * 96, ey = 280 + Math.sin(ang) * 96;
    const sx = 480 + Math.cos(ang) * 150, sy = 282 + Math.sin(ang) * 112;
    b += `<line x1="${sx}" y1="${sy}" x2="${ex}" y2="${ey}" stroke="${C.teal}" stroke-width="1.5" stroke-dasharray="4 4"/>`;
  });
  b += card(16, 230, 118, 100, 'Người dùng', ['nhiệm vụ', 'phê duyệt'], { fill: C.panel, size: 14, sub: 12 });
  b += arrow(136, 280, 166, 280, { color: 'teal', both: true });
  b += card(826, 230, 118, 100, 'Thế giới', ['file, shell,', 'MCP, API'], { fill: C.accentSoft, stroke: C.accent, size: 14, sub: 12 });
  b += arrow(796, 280, 824, 280, { color: 'accent', both: true });
  return svg(W, H, 'Tám bộ phận của agent harness', b);
};

/* ===================================================== 14. RAG */
D['rag-pipeline'] = () => {
  const W = 960, H = 470;
  let b = text(W / 2, 28, 'RAG: truy xuất → bổ sung → trả lời có trích dẫn (hoặc từ chối)', { size: 19, weight: 700 });
  b += rect(20, 50, 920, 120, { fill: C.panel, stroke: C.border, rx: 14 });
  b += text(36, 70, 'CHUẨN BỊ (một lần, khi tài liệu đổi)', { size: 12, anchor: 'start', weight: 700, fill: C.muted });
  const prep = [['Corpus', 'tài liệu được phép'], ['Chuyển text', 'PDF, docx → text'], ['Chunk', 'theo mục + giữ NGUỒN'], ['Index', 'BM25 / embedding']];
  prep.forEach(([t, s], i) => {
    const x = 50 + i * 226;
    b += card(x, 84, 180, 70, t, [s], { fill: '#fff', size: 15, sub: 12 });
    if (i < 3) b += arrow(x + 182, 119, x + 224, 119, { color: 'line' });
  });
  b += rect(20, 186, 920, 268, { fill: '#fff', stroke: C.primary, rx: 14 });
  b += text(36, 206, 'MỖI CÂU HỎI', { size: 12, anchor: 'start', weight: 700, fill: C.primary });
  b += card(40, 236, 130, 70, 'Câu hỏi', ['người dùng'], { fill: C.panel, size: 15, sub: 12 });
  b += arrow(172, 271, 204, 271, { color: 'primary' });
  b += card(206, 230, 166, 82, 'Retriever', ['top-k chunk + điểm', '(+ rerank, filter)'], { fill: C.primarySoft, stroke: C.primary, size: 15, sub: 12 });
  b += arrow(374, 271, 410, 271, { color: 'primary' });
  b += diamond(470, 271, 116, 90, ['Đủ', 'bằng chứng?'], { size: 12.5 });
  b += arrow(528, 271, 560, 271, { color: 'ok', label: 'có', ly: 258 });
  b += card(562, 230, 170, 82, 'Augmented prompt', ['<documents> + câu hỏi', 'chỉ dùng tài liệu'], { fill: C.violetSoft, stroke: C.violet, size: 14, sub: 12 });
  b += arrow(734, 271, 764, 271, { color: 'primary' });
  b += card(766, 226, 160, 90, 'Trả lời', ['mỗi ý có [nguồn]', 'kiểm chứng được'], { fill: C.okSoft, stroke: C.ok, tc: C.ok, size: 15, sub: 12 });
  b += arrow(470, 318, 470, 352, { color: 'warn', label: 'không', ly: 334, lx: 500 });
  b += card(380, 354, 180, 54, '“Không tìm thấy', ['trong tài liệu” (abstain)'], { fill: C.warnSoft, stroke: C.warn, size: 13.5, sub: 12.5 });
  b += arrow(250, 152, 280, 228, { color: 'line', dash: '5 4' });
  b += text(140, 380, ['Đo truy xuất:', 'recall@k · precision@k · MRR'], { size: 12.5, fill: C.primary, weight: 700 });
  b += text(800, 380, ['Đo câu trả lời:', 'faithfulness · citation · abstain'], { size: 12.5, fill: C.ok, weight: 700 });
  b += text(480, 436, 'Chất lượng câu trả lời không bao giờ tốt hơn chất lượng phần được truy xuất', { size: 13, weight: 700, fill: C.muted });
  return svg(W, H, 'Pipeline RAG', b);
};

/* ===================================================== favicon */
D['favicon'] = () => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="${C.primary}"/><text x="32" y="41" font-family="Segoe UI,system-ui,Arial,sans-serif" font-size="25" font-weight="800" text-anchor="middle" fill="#fff">L3+</text><circle cx="52" cy="12" r="6" fill="${C.accent}"/></svg>
`;

/* ------------------------------------------------------------ main */
mkdirSync(OUT, { recursive: true });
const only = process.argv.slice(2);
for (const [name, fn] of Object.entries(D)) {
  if (only.length && !only.includes(name)) continue;
  writeFileSync(join(OUT, name + '.svg'), fn(), 'utf8');
  console.log('✔ assets/img/' + name + '.svg');
}
