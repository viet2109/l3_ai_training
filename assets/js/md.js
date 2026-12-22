/*!
 * L3+ Companion — mini Markdown renderer (không phụ thuộc thư viện ngoài).
 * Hỗ trợ: heading, đoạn văn, **đậm**, *nghiêng*, `code`, link, ảnh, danh sách lồng nhau,
 * task list (- [ ] ...), code fence + tô màu cú pháp đơn giản, bảng, trích dẫn, ---,
 * khối HTML thô, container  :::loai [tiêu đề] ... :::  (lồng được) và directive {{ten tham_so}}.
 * Chạy được cả trong trình duyệt lẫn Node (để kiểm tra nội dung).
 */
(function (root) {
  'use strict';
  var L3 = (root.L3 = root.L3 || {});

  var ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) { return ESC[c]; });
  }

  function slugify(s) {
    return (
      String(s)
        .replace(/<[^>]+>/g, '')
        .toLowerCase()
        .replace(/đ/g, 'd')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '') || 'muc'
    );
  }

  function hash(s) {
    var h = 5381;
    for (var i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) >>> 0;
    return h.toString(36);
  }

  // HTML → văn bản thuần (bỏ thẻ, giải mã entity). Nơi dùng kết quả phải tự esc() lại nếu đưa vào innerHTML.
  var UNESC = { '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&#39;': "'" };
  function stripTags(s) {
    return String(s).replace(/<[^>]+>/g, '').replace(/&(amp|lt|gt|quot|#39);/g, function (m) { return UNESC[m]; });
  }

  /* ------------------------------------------------------------------ icon */
  // icons.js là tuỳ chọn: thiếu nó thì emoji trong nội dung vẫn hiển thị bình thường.
  function ico(name, cls) { return L3.icon ? L3.icon(name, cls) : ''; }
  function iconize(html) { return L3.iconize ? L3.iconize(html) : html; }

  var TIER = {
    must: { icon: 'flag', label: 'Bắt buộc' },
    should: { icon: 'star', label: 'Nên biết' },
    could: { icon: 'sprout', label: 'Mở rộng' }
  };
  var TIER_MARK = { '🔴': 'must', '🟡': 'should', '🟢': 'could' };
  function tierPill(t) {
    var x = TIER[t];
    return x ? '<span class="tier-pill tier-' + t + '">' + ico(x.icon) + x.label + '</span>' : '';
  }

  /* ------------------------------------------------------------------ inline */

  function emph(s) {
    s = s.replace(/\{(must|should|could)\}/g, function (m, t) { return tierPill(t); });
    s = s.replace(/\*\*(?=\S)([\s\S]*?\S)\*\*/g, '<strong>$1</strong>');
    s = s.replace(/(^|[^\w*])\*(?=\S)([^*\n]*?\S)\*(?![\w*])/g, '$1<em>$2</em>');
    s = s.replace(/(^|[^\w])_(?=\S)([^_\n]*?\S)_(?!\w)/g, '$1<em>$2</em>');
    s = s.replace(/~~(?=\S)([\s\S]*?\S)~~/g, '<del>$1</del>');
    // ký hiệu cấp độ đứng một mình ("xong phần 🔴 của CP3") → nhãn có chữ cho dễ hiểu
    s = s.replace(/(🔴|🟡|🟢)(?!\s?(?:<strong>)?(?:Bắt|Nên|Mở))/g, function (m) { return tierPill(TIER_MARK[m]); });
    return iconize(s);
  }

  function inline(src) {
    var stash = [];
    function keep(html) {
      return '\u0000' + (stash.push(html) - 1) + '\u0000';
    }
    var s = String(src);
    // code span
    s = s.replace(/(`+)([\s\S]*?[^`])\1(?!`)/g, function (m, t, code) {
      return keep('<code>' + esc(code.replace(/^ (.*) $/, '$1')) + '</code>');
    });
    // vài thẻ HTML inline an toàn (không thuộc tính)
    s = s.replace(/<(\/?)(kbd|br|mark|small|sub|sup|b|i|u|s)\s*\/?>/gi, function (m) {
      return keep(m.toLowerCase());
    });
    s = esc(s);
    // ảnh ![alt](src "title")
    s = s.replace(/!\[([^\]]*)\]\(([^)\s]+)(?:\s+&quot;(.*?)&quot;)?\)/g, function (m, alt, href, title) {
      return keep(
        '<img src="' + href + '" alt="' + alt + '"' + (title ? ' title="' + title + '"' : '') + ' loading="lazy">'
      );
    });
    // link [text](href)
    s = s.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, function (m, text, href) {
      var ext = /^(https?:)?\/\//.test(href);
      return keep(
        '<a href="' + href + '"' + (ext ? ' target="_blank" rel="noopener"' : '') + '>' + emph(text) + '</a>'
      );
    });
    s = emph(s);
    for (var k = 0; k < 3 && s.indexOf('\u0000') >= 0; k++) {
      s = s.replace(/\u0000(\d+)\u0000/g, function (m, i) {
        return stash[+i];
      });
    }
    return s;
  }

  /* ------------------------------------------------------------ highlighting */
  var ALIAS = {
    javascript: 'js', mjs: 'js', cjs: 'js', ts: 'js', typescript: 'js', js: 'js',
    json: 'json', jsonc: 'json',
    python: 'py', py: 'py',
    bash: 'sh', sh: 'sh', shell: 'sh', console: 'sh', powershell: 'sh', ps1: 'sh', pwsh: 'sh', cmd: 'sh',
    yaml: 'yaml', yml: 'yaml', toml: 'yaml',
    md: 'md', markdown: 'md',
    xml: 'xml', html: 'xml', prompt: 'xml', svg: 'xml'
  };
  var RULES = {
    js: [
      [/\/\/[^\n]*|\/\*[\s\S]*?\*\//, 'c'],
      [/"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'|`(?:\\.|[^`\\])*`/, 's'],
      [/\b\d+(?:\.\d+)?\b/, 'n'],
      [/\b(?:const|let|var|function|return|if|else|for|while|do|switch|case|break|continue|new|class|extends|import|export|from|default|async|await|try|catch|finally|throw|typeof|instanceof|in|of|null|undefined|true|false|this)\b/, 'k']
    ],
    json: [
      [/"(?:\\.|[^"\\\n])*"(?=\s*:)/, 'p'],
      [/"(?:\\.|[^"\\\n])*"/, 's'],
      [/-?\b\d+(?:\.\d+)?\b/, 'n'],
      [/\b(?:true|false|null)\b/, 'k']
    ],
    py: [
      [/#[^\n]*/, 'c'],
      [/"""[\s\S]*?"""|'''[\s\S]*?'''|"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'/, 's'],
      [/\b\d+(?:\.\d+)?\b/, 'n'],
      [/\b(?:def|return|if|elif|else|for|while|import|from|as|class|try|except|finally|raise|with|lambda|yield|async|await|None|True|False|and|or|not|in|is|pass|break|continue)\b/, 'k'],
      [/@[\w.]+/, 'p']
    ],
    sh: [
      [/(?:^|[ \t])#[^\n]*/, 'c'],
      [/"(?:\\.|[^"\\])*"|'[^'\n]*'/, 's'],
      [/(?:^|[ \t])--?[A-Za-z][\w-]*/, 'n'],
      [/\b(?:npm|npx|node|git|claude|codex|cd|export|echo|mkdir|curl|pip|python|uv|code|set|ls|cat)\b/, 'k']
    ],
    yaml: [
      [/#[^\n]*/, 'c'],
      [/^[ \t]*-?[ \t]*[\w.-]+(?=[ \t]*:)/m, 'p'],
      [/"(?:\\.|[^"\\\n])*"|'[^'\n]*'/, 's'],
      [/\b\d+(?:\.\d+)?\b|\b(?:true|false|null)\b/, 'n']
    ],
    md: [
      [/^#{1,6} [^\n]*/m, 'k'],
      [/^---[ \t]*$/m, 'c'],
      [/`[^`\n]+`/, 's'],
      [/\*\*[^*\n]+\*\*/, 'p'],
      [/^[ \t]*[-*] \[[ x]\]/m, 'n']
    ],
    xml: [
      [/<!--[\s\S]*?-->/, 'c'],
      [/<\/?[A-Za-z_][\w:.-]*(?:\s[^<>]*?)?\/?>/, 'k'],
      [/\{\{[^}\n]+\}\}/, 's']
    ]
  };
  var RULE_RE = {};

  function highlight(code, lang) {
    var key = ALIAS[lang] || lang;
    var rules = RULES[key];
    if (!rules) return esc(code);
    var re = RULE_RE[key];
    if (!re) {
      re = RULE_RE[key] = new RegExp(
        rules.map(function (r) { return '(' + r[0].source + ')'; }).join('|'),
        'gm'
      );
    }
    re.lastIndex = 0;
    var out = '', last = 0, m;
    while ((m = re.exec(code))) {
      if (m[0] === '') { re.lastIndex++; continue; }
      out += esc(code.slice(last, m.index));
      var cls = 'x';
      for (var g = 1; g < m.length; g++) {
        if (m[g] !== undefined) { cls = rules[g - 1][1]; break; }
      }
      out += '<span class="t-' + cls + '">' + esc(m[0]) + '</span>';
      last = m.index + m[0].length;
    }
    return out + esc(code.slice(last));
  }

  function codeBlock(code, lang, info) {
    var l = (lang || 'text').toLowerCase();
    return (
      '<div class="code"><div class="code-head"><span class="code-lang">' + esc(l) + '</span>' +
      (info ? '<span class="code-title">' + esc(info) + '</span>' : '') +
      '<button class="copy" type="button" title="Sao chép đoạn này">' + ico('copy') + '<span>Sao chép</span></button></div>' +
      '<pre><code class="lang-' + esc(l) + '">' + highlight(code, l) + '</code></pre></div>'
    );
  }

  /* ------------------------------------------------------------------ blocks */
  var RE = {
    fence: /^([ \t]*)(`{3,}|~{3,})[ \t]*([\w+#.-]*)[ \t]*(.*)$/,
    container: /^[ \t]*:::[ \t]*([a-z][\w-]*)[ \t]*(.*)$/i,
    containerEnd: /^[ \t]*:::[ \t]*$/,
    heading: /^(#{1,6})[ \t]+(.*?)[ \t]*#*[ \t]*$/,
    hr: /^[ \t]*(?:(?:-[ \t]*){3,}|(?:\*[ \t]*){3,}|(?:_[ \t]*){3,})$/,
    list: /^([ \t]*)([-*+]|\d{1,3}[.)])[ \t]+(.*)$/,
    quote: /^[ \t]*>[ \t]?(.*)$/,
    tableSep: /^[ \t]*\|?[ \t]*:?-{2,}:?[ \t]*(?:\|[ \t]*:?-{2,}:?[ \t]*)*\|?[ \t]*$/,
    directive: /^[ \t]*\{\{[ \t]*([\w-]+)[ \t]*(.*?)[ \t]*\}\}[ \t]*$/,
    html: /^[ \t]*<(?:!--|\/?(?:div|section|article|aside|details|summary|figure|figcaption|table|thead|tbody|tr|td|th|ul|ol|li|p|nav|header|footer|style|iframe|svg|h[1-6]|hr|dl|dt|dd)\b)/i
  };

  function indentOf(line) {
    var m = line.match(/^[ \t]*/);
    return m ? m[0].length : 0;
  }

  function isBlockStart(line) {
    return (
      RE.fence.test(line) || RE.container.test(line) || RE.heading.test(line) || RE.hr.test(line) ||
      RE.list.test(line) || RE.quote.test(line) || RE.directive.test(line) || RE.html.test(line)
    );
  }

  function closingFence(fence) {
    return new RegExp('^[ \\t]*' + (fence[0] === '`' ? '`' : '~') + '{' + fence.length + ',}[ \\t]*$');
  }

  function dedent(lines) {
    var min = Infinity;
    lines.forEach(function (l) {
      if (l.trim()) min = Math.min(min, indentOf(l));
    });
    if (!isFinite(min) || min === 0) return lines.slice();
    return lines.map(function (l) { return l.slice(Math.min(min, indentOf(l))); });
  }

  function splitRow(line) {
    var s = line.trim();
    if (s[0] === '|') s = s.slice(1);
    if (s[s.length - 1] === '|' && s[s.length - 2] !== '\\') s = s.slice(0, -1);
    var cells = [], cur = '', inCode = false;
    for (var i = 0; i < s.length; i++) {
      var c = s[i];
      if (c === '\\' && s[i + 1] === '|') { cur += '|'; i++; continue; }
      if (c === '`') inCode = !inCode;
      if (c === '|' && !inCode) { cells.push(cur.trim()); cur = ''; continue; }
      cur += c;
    }
    cells.push(cur.trim());
    return cells;
  }

  var GROUP_TYPES = { must: 1, should: 1, could: 1, lab: 1, gate: 1 };
  var CONTAINERS = {
    must: { tier: true, def: 'Thiếu là chưa qua checkpoint' },
    should: { tier: true, def: 'Biết là vững L3+' },
    could: { tier: true, def: 'Dành cho người tiến nhanh / chuẩn bị làm mentor' },
    tip: { cls: 'callout callout-tip', icon: 'lightbulb', def: 'Mẹo' },
    note: { cls: 'callout callout-note', icon: 'notebook-pen', def: 'Ghi chú' },
    info: { cls: 'callout callout-note', icon: 'info', def: 'Thông tin' },
    warn: { cls: 'callout callout-warn', icon: 'triangle-alert', def: 'Cẩn thận' },
    danger: { cls: 'callout callout-danger', icon: 'ban', def: 'Không được làm' },
    example: { cls: 'callout callout-example', icon: 'flask-conical', def: 'Ví dụ' },
    analogy: { cls: 'callout callout-analogy', icon: 'target', def: 'Hình dung đời thường' },
    key: { cls: 'callout callout-key', icon: 'key-round', def: 'Ý chính cần nhớ' },
    lab: { cls: 'lab', icon: 'wrench', def: 'Lab thực hành' },
    gate: { cls: 'gate', icon: 'badge-check', def: 'Cổng checkpoint' },
    card: { cls: 'card-box', icon: '', def: '' },
    details: { details: 'details', def: 'Xem chi tiết' },
    answer: { details: 'answer', icon: 'lightbulb', def: 'Gợi ý trả lời' }
  };

  function container(type, title, inner, ctx) {
    var spec = CONTAINERS[type];
    var prev = ctx.group;
    if (GROUP_TYPES[type]) ctx.group = type;
    var html;
    if (type === 'cols') {
      var cols = [[]];
      inner.forEach(function (l) {
        if (/^[ \t]*\+\+\+[ \t]*$/.test(l)) cols.push([]);
        else cols[cols.length - 1].push(l);
      });
      html =
        '<div class="cols cols-' + cols.length + '">' +
        cols.map(function (c) { return '<div class="col">' + blocks(c, ctx) + '</div>'; }).join('') +
        '</div>';
    } else if (!spec) {
      html = '<div class="box box-' + esc(type) + '">' + blocks(inner, ctx) + '</div>';
    } else if (spec.details) {
      html =
        '<details class="' + spec.details + '"><summary>' + ico('chevron-right', 'chev') + '<span>' + inline(title || spec.def) + '</span></summary>' +
        '<div class="details-body">' + blocks(inner, ctx) + '</div></details>';
    } else if (spec.tier) {
      html =
        '<section class="tier tier-' + type + '" data-tier="' + type + '"><header class="tier-head">' +
        '<span class="tier-label">' + ico(TIER[type].icon) + TIER[type].label + '</span><span class="tier-sub">' + inline(title || spec.def) +
        '</span><span class="tier-count" data-count="' + type + '"></span></header><div class="tier-body">' +
        blocks(inner, ctx) + '</div></section>';
    } else {
      var head = title || spec.def;
      html =
        '<div class="' + spec.cls + '">' +
        (head ? '<div class="box-head">' + (spec.icon ? ico(spec.icon) : '') +
          '<span>' + inline(head) + '</span></div>' : '') +
        '<div class="box-body">' + blocks(inner, ctx) + '</div></div>';
    }
    ctx.group = prev;
    return html;
  }

  function table(head, aligns, rows) {
    function cell(tag, txt, i) {
      var a = aligns[i] ? ' style="text-align:' + aligns[i] + '"' : '';
      return '<' + tag + a + '>' + inline(txt || '') + '</' + tag + '>';
    }
    var h = '<div class="table-wrap"><table><thead><tr>';
    head.forEach(function (c, i) { h += cell('th', c, i); });
    h += '</tr></thead><tbody>';
    rows.forEach(function (r) {
      h += '<tr>';
      for (var i = 0; i < head.length; i++) h += cell('td', r[i], i);
      h += '</tr>';
    });
    return h + '</tbody></table></div>';
  }

  function list(lines, start, ctx) {
    var first = lines[start].match(RE.list);
    var base = first[1].length;
    var ordered = /\d/.test(first[2]);
    var startNum = ordered ? parseInt(first[2], 10) : 1;
    var items = [];
    var i = start;
    while (i < lines.length) {
      var line = lines[i];
      if (!line.trim()) {
        var j = i + 1;
        while (j < lines.length && !lines[j].trim()) j++;
        if (j >= lines.length) { i = j; break; }
        var nm = lines[j].match(RE.list);
        var ind = indentOf(lines[j]);
        if (ind > base && items.length) {
          items[items.length - 1].sub.push('');
          i = j;
          continue;
        }
        if (nm && nm[1].length === base && /\d/.test(nm[2]) === ordered) { i = j; continue; }
        break;
      }
      var lm = line.match(RE.list);
      if (lm && lm[1].length === base) {
        if (/\d/.test(lm[2]) !== ordered) break;
        items.push({ text: lm[3], sub: [] });
        i++;
        continue;
      }
      if (indentOf(line) > base && items.length) {
        items[items.length - 1].sub.push(line);
        i++;
        continue;
      }
      if (items.length && !items[items.length - 1].sub.length && !isBlockStart(line) && indentOf(line) <= base) {
        items[items.length - 1].text += ' ' + line.trim();
        i++;
        continue;
      }
      break;
    }
    var html = ordered ? '<ol' + (startNum !== 1 ? ' start="' + startNum + '"' : '') + '>' : '<ul>';
    items.forEach(function (it) {
      var text = it.text, check = '', cls = '';
      var tm = text.match(/^\[([ xX])\][ \t]+([\s\S]*)$/);
      if (tm) {
        var key = ctx.page + ':' + hash(tm[2].trim());
        ctx.tasks.push({ key: key, group: ctx.group || 'other', text: tm[2].trim() });
        check =
          '<input type="checkbox" class="task" data-key="' + key + '"' +
          (ctx.group ? ' data-group="' + ctx.group + '"' : '') + (tm[1] !== ' ' ? ' checked' : '') + '>';
        text = tm[2];
        cls = ' class="task-item"';
      }
      var sub = dedent(it.sub);
      var subHtml = sub.some(function (l) { return l.trim(); }) ? blocks(sub, ctx) : '';
      html +=
        '<li' + cls + '>' +
        (check ? '<label class="task-label">' + check + '<span>' + inline(text) + '</span></label>' : inline(text)) +
        subHtml + '</li>';
    });
    html += ordered ? '</ol>' : '</ul>';
    return { html: html, next: i };
  }

  function blocks(lines, ctx) {
    var out = '';
    var i = 0, n = lines.length, m;
    while (i < n) {
      var line = lines[i];
      if (!line.trim()) { i++; continue; }

      // code fence
      if ((m = line.match(RE.fence))) {
        var indent = m[1].length, fence = m[2], lang = m[3] || '', info = (m[4] || '').trim();
        var tq = info.match(/^title=(["'])(.*)\1$/);
        if (tq) info = tq[2];
        var close = closingFence(fence), body = [];
        i++;
        while (i < n && !close.test(lines[i])) {
          body.push(lines[i].slice(Math.min(indent, indentOf(lines[i]))));
          i++;
        }
        i++;
        out += codeBlock(body.join('\n'), lang, info);
        continue;
      }

      // container :::type title ... :::
      if ((m = line.match(RE.container)) && !RE.containerEnd.test(line)) {
        var type = m[1].toLowerCase(), title = m[2].trim(), inner = [], depth = 1, inFence = null;
        i++;
        while (i < n) {
          var l = lines[i];
          if (inFence) {
            if (inFence.test(l)) inFence = null;
            inner.push(l); i++;
            continue;
          }
          var fm = l.match(RE.fence);
          if (fm) { inFence = closingFence(fm[2]); inner.push(l); i++; continue; }
          if (RE.containerEnd.test(l)) {
            depth--;
            if (depth === 0) { i++; break; }
            inner.push(l); i++;
            continue;
          }
          if (RE.container.test(l)) depth++;
          inner.push(l); i++;
        }
        out += container(type, title, dedent(inner), ctx);
        continue;
      }

      // directive {{name arg}}
      if ((m = line.match(RE.directive))) {
        out += '<div class="directive" data-directive="' + esc(m[1]) + '" data-arg="' + esc(m[2] || '') + '"></div>';
        i++;
        continue;
      }

      // heading
      if ((m = line.match(RE.heading))) {
        var level = m[1].length, text = m[2];
        var id = slugify(text.replace(/[`*_]/g, ''));
        if (ctx.ids[id]) { ctx.ids[id]++; id += '-' + ctx.ids[id]; } else ctx.ids[id] = 1;
        var htmlText = inline(text);
        if (level >= 2 && level <= 3) ctx.headings.push({ level: level, id: id, text: stripTags(htmlText).trim() });
        out +=
          '<h' + level + ' id="' + id + '">' + htmlText +
          (level > 1 ? '<a class="anchor" data-anchor="' + id + '" href="#" aria-label="Liên kết tới mục này">#</a>' : '') +
          '</h' + level + '>';
        i++;
        continue;
      }

      // hr
      if (RE.hr.test(line)) { out += '<hr>'; i++; continue; }

      // table
      if (line.indexOf('|') >= 0 && i + 1 < n && RE.tableSep.test(lines[i + 1])) {
        var head = splitRow(line);
        var aligns = splitRow(lines[i + 1]).map(function (c) {
          return /^:-+:$/.test(c) ? 'center' : /-+:$/.test(c) ? 'right' : /^:-+$/.test(c) ? 'left' : '';
        });
        i += 2;
        var rows = [];
        while (i < n && lines[i].trim() && lines[i].indexOf('|') >= 0) { rows.push(splitRow(lines[i])); i++; }
        out += table(head, aligns, rows);
        continue;
      }

      // blockquote
      if (RE.quote.test(line)) {
        var q = [];
        while (i < n && RE.quote.test(lines[i])) { q.push(lines[i].replace(/^[ \t]*>[ \t]?/, '')); i++; }
        out += '<blockquote>' + blocks(q, ctx) + '</blockquote>';
        continue;
      }

      // list
      if (RE.list.test(line)) {
        var res = list(lines, i, ctx);
        out += res.html;
        i = res.next;
        continue;
      }

      // raw html block (đến dòng trống)
      if (RE.html.test(line)) {
        var buf = [];
        while (i < n && lines[i].trim()) { buf.push(lines[i]); i++; }
        out += buf.join('\n');
        continue;
      }

      // paragraph
      var para = [line.trim()];
      i++;
      while (i < n && lines[i].trim() && !isBlockStart(lines[i]) &&
             !(lines[i].indexOf('|') >= 0 && i + 1 < n && RE.tableSep.test(lines[i + 1]))) {
        para.push(lines[i].trim());
        i++;
      }
      var fig = para.length === 1 && para[0].match(/^!\[([^\]]*)\]\(([^)\s]+)(?:\s+"(.*?)")?\)$/);
      if (fig) {
        // Sơ đồ SVG của site: app.js nhúng thẳng vào trang để đổi màu theo giao diện sáng/tối và phóng to được.
        out += '<figure class="fig">' +
          (/^assets\/img\/[\w-]+\.svg$/.test(fig[2])
            ? '<div class="diagram" data-src="' + esc(fig[2]) + '" data-alt="' + esc(fig[1]) + '"></div>'
            : '<img src="' + esc(fig[2]) + '" alt="' + esc(fig[1]) + '" loading="lazy">') +
          (fig[3] || fig[1] ? '<figcaption>' + inline(fig[3] || fig[1]) + '</figcaption>' : '') + '</figure>';
        continue;
      }
      out += '<p>' + inline(para.join('\n')) + '</p>';
    }
    return out;
  }

  /**
   * render(markdown, { page }) -> { html, headings, tasks, title }
   */
  function render(src, opts) {
    var ctx = { page: (opts && opts.page) || 'page', group: null, headings: [], ids: {}, tasks: [] };
    var text = String(src).replace(/\r\n?/g, '\n').replace(/\t/g, '    ');
    var title = '';
    var tm = text.match(/^#[ \t]+(.+)$/m);
    if (tm) title = stripTags(inline(tm[1])).trim();
    var html = blocks(text.split('\n'), ctx);
    return { html: html, headings: ctx.headings, tasks: ctx.tasks, title: title };
  }

  L3.md = { render: render, tierPill: tierPill, inline: inline, esc: esc, slugify: slugify, hash: hash, highlight: highlight };
})(typeof globalThis !== 'undefined' ? globalThis : this);
