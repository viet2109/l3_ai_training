/** In màu và bảng cho console (tự tắt màu khi không phải terminal hoặc có NO_COLOR). */
const useColor = process.stdout.isTTY && !process.env.NO_COLOR;
const wrap = (code) => (s) => (useColor ? `\x1b[${code}m${s}\x1b[0m` : String(s));

export const c = {
  bold: wrap('1'), dim: wrap('2'), red: wrap('31'), green: wrap('32'),
  yellow: wrap('33'), blue: wrap('34'), magenta: wrap('35'), cyan: wrap('36'), gray: wrap('90'),
};

export const OK = c.green('✔');
export const FAIL = c.red('✘');
export const WARN = c.yellow('⚠');

const visible = (s) => String(s).replace(/\x1b\[[0-9;]*m/g, '');

/** In bảng đơn giản. rows: mảng mảng chuỗi. */
export function table(headers, rows) {
  const all = [headers, ...rows].map((r) => r.map((x) => String(x ?? '')));
  const widths = headers.map((_, i) => Math.max(...all.map((r) => visible(r[i] ?? '').length)));
  const line = (r) => '│ ' + r.map((x, i) => x + ' '.repeat(Math.max(0, widths[i] - visible(x).length))).join(' │ ') + ' │';
  const sep = (l, m, r) => l + widths.map((w) => '─'.repeat(w + 2)).join(m) + r;
  const out = [sep('┌', '┬', '┐'), line(all[0].map((h) => c.bold(h))), sep('├', '┼', '┤'), ...all.slice(1).map(line), sep('└', '┴', '┘')];
  console.log(out.join('\n'));
}

export function title(s) {
  console.log('\n' + c.bold(c.cyan('━━ ' + s + ' ' + '━'.repeat(Math.max(3, 60 - visible(s).length)))));
}

export function short(s, n = 80) {
  const t = String(s).replace(/\s+/g, ' ');
  return t.length > n ? t.slice(0, n - 1) + '…' : t;
}
