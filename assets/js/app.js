/*!
 * L3+ Companion — ứng dụng chính (router, layout, tiến độ, tìm kiếm, ôn tập).
 * Không cần build. Nội dung nằm trong content/ (Markdown + JSON).
 */
(function () {
  'use strict';
  var L3 = window.L3;
  var esc = L3.md.esc;

  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }

  var SITE_PATH = 'content/site.json';
  var cache = {};
  var site = null;
  var modIndex = {};
  var docCache = {};
  var current = null;
  var spy = null;
  var practice = null;

  /* ------------------------------------------------------------- loading */
  function fetchText(path) {
    var B = window.__BUNDLE__;
    if (B && Object.prototype.hasOwnProperty.call(B, path)) return Promise.resolve(B[path]);
    if (!cache[path]) {
      cache[path] = fetch(path, { cache: 'no-cache' }).then(function (r) {
        if (!r.ok) throw new Error('Không tải được ' + path + ' (HTTP ' + r.status + ')');
        return r.text();
      });
      cache[path].catch(function () { delete cache[path]; });
    }
    return cache[path];
  }
  function fetchJSON(path) {
    return fetchText(path).then(function (t) {
      try { return JSON.parse(t); } catch (e) { throw new Error('JSON lỗi trong ' + path + ': ' + e.message); }
    });
  }

  /* --------------------------------------------------------------- dates */
  function parseDate(s) { var p = String(s).split('-'); return new Date(+p[0], +p[1] - 1, +p[2]); }
  function dd(d) { return ('0' + d.getDate()).slice(-2) + '/' + ('0' + (d.getMonth() + 1)).slice(-2); }
  function today() {
    var o = new URLSearchParams(location.search).get('today');
    var d = o ? parseDate(o) : new Date();
    d.setHours(0, 0, 0, 0);
    return d;
  }
  var WD = ['Chủ nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'];
  function weekOf(d) {
    var ws = site.weeks || [];
    for (var i = 0; i < ws.length; i++) {
      if (d >= parseDate(ws[i].from) && d <= parseDate(ws[i].to)) return ws[i];
    }
    if (ws.length && d < parseDate(ws[0].from)) return { before: true, first: ws[0] };
    return { after: true };
  }

  /* -------------------------------------------------------------- stats */
  var STATUS = {
    todo: ['○', 'Chưa bắt đầu'],
    doing: ['◐', 'Đang học'],
    ready: ['●', 'Sẵn sàng checkpoint'],
    verified: ['✔', 'Đã qua checkpoint']
  };

  function moduleDoc(m) {
    if (docCache[m.id]) return Promise.resolve(docCache[m.id]);
    return fetchText(m.file).then(function (t) {
      docCache[m.id] = L3.md.render(t, { page: m.id });
      return docCache[m.id];
    });
  }

  function stats(m, doc) {
    var g = {};
    doc.tasks.forEach(function (t) {
      var x = g[t.group] || (g[t.group] = { total: 0, done: 0 });
      x.total++;
      if (L3.store.isChecked(t.key)) x.done++;
    });
    var q = L3.store.quiz(m.id);
    function full(k) { return !g[k] || g[k].done >= g[k].total; }
    var any = Object.keys(g).some(function (k) { return g[k].done > 0; }) || !!q;
    var quizOk = !!(q && q.bestMust >= L3.quiz.READY);
    var status = any ? 'doing' : 'todo';
    if (full('must') && full('lab') && quizOk) status = 'ready';
    if (g.gate && g.gate.total && g.gate.done >= g.gate.total) status = 'verified';
    var num = 0, den = 0;
    ['must', 'lab'].forEach(function (k) { if (g[k]) { num += g[k].done; den += g[k].total; } });
    den += 1; if (quizOk) num += 1;
    if (g.gate) { num += g.gate.done; den += g.gate.total; }
    return { groups: g, quiz: q, quizOk: quizOk, status: status, pct: den ? num / den : 0 };
  }

  function allStats() {
    return Promise.all(site.modules.map(function (m) {
      return moduleDoc(m).then(function (d) { return { m: m, s: stats(m, d) }; }, function () {
        return { m: m, s: { groups: {}, quiz: null, status: 'todo', pct: 0 } };
      });
    }));
  }

  function refreshStatuses() {
    return allStats().then(function (arr) {
      var verified = 0;
      arr.forEach(function (x) {
        if (x.s.status === 'verified') verified++;
        var el = document.querySelector('[data-status="' + x.m.id + '"]');
        if (el) {
          el.className = 'nav-status st-' + x.s.status;
          el.textContent = STATUS[x.s.status][0];
          el.title = STATUS[x.s.status][1];
        }
        var hs = document.getElementById('heroStatus');
        if (hs && hs.getAttribute('data-id') === x.m.id) {
          hs.className = 'chip st-' + x.s.status;
          hs.textContent = STATUS[x.s.status][0] + ' ' + STATUS[x.s.status][1];
        }
      });
      var pill = $('#progressPill span');
      if (pill) pill.textContent = verified + '/' + arr.length;
      return arr;
    });
  }

  /* ------------------------------------------------------------- layout */
  function renderSidebar() {
    var h = '';
    site.nav.forEach(function (sec) {
      h += '<div class="nav-sec"><div class="nav-title">' + esc(sec.section) + '</div>';
      (sec.items || []).forEach(function (it) {
        h += '<a class="nav-item" href="#' + it.route + '" data-route="' + it.route + '">' +
          '<span class="nav-ico">' + it.icon + '</span><span class="nav-label">' + esc(it.title) + '</span></a>';
      });
      (sec.modules || []).forEach(function (id) {
        var m = modIndex[id];
        if (!m) return;
        h += '<a class="nav-item nav-mod" href="#/m/' + id + '" data-route="/m/' + id + '">' +
          '<span class="nav-num">' + m.num + '</span><span class="nav-label">' + esc(m.title) + '</span>' +
          '<span class="nav-status st-todo" data-status="' + id + '" title="Chưa bắt đầu">○</span></a>';
      });
      h += '</div>';
    });
    h += '<div class="nav-foot">';
    if (site.links && site.links.roadmap) {
      h += '<a href="' + esc(site.links.roadmap) + '" target="_blank" rel="noopener">↗ Roadmap chính thức (v1.1)</a>';
    }
    h += '<span>Tiến độ lưu trên trình duyệt của bạn.</span></div>';
    $('#sidebar').innerHTML = h;
  }

  function highlightNav(path) {
    $$('.nav-item').forEach(function (a) {
      a.classList.toggle('active', a.getAttribute('data-route') === path);
    });
  }

  function setTOC(headings) {
    var toc = $('#toc');
    if (spy) { spy.disconnect(); spy = null; }
    var h2 = (headings || []).filter(function (h) { return h.level === 2; });
    if (h2.length < 3) { toc.innerHTML = ''; toc.classList.remove('has'); return; }
    var h = '<div class="toc-title">Trên trang này</div><ul>';
    headings.forEach(function (x) {
      h += '<li class="lv' + x.level + '"><a href="#" data-toc="' + x.id + '">' + esc(x.text) + '</a></li>';
    });
    toc.innerHTML = h + '</ul>';
    toc.classList.add('has');
    if ('IntersectionObserver' in window) {
      spy = new IntersectionObserver(function (entries) {
        entries.forEach(function (e) {
          if (e.isIntersecting) {
            $$('#toc a').forEach(function (a) { a.classList.toggle('on', a.getAttribute('data-toc') === e.target.id); });
          }
        });
      }, { rootMargin: '-70px 0px -70% 0px' });
      headings.forEach(function (x) { var el = document.getElementById(x.id); if (el) spy.observe(el); });
    }
  }

  function scrollToAnchor(id) {
    if (!id) { window.scrollTo(0, 0); return; }
    var el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      el.classList.add('flash');
      setTimeout(function () { el.classList.remove('flash'); }, 1600);
    }
  }

  function openMenu() { document.body.classList.add('menu-open'); $('#scrim').hidden = false; }
  function closeMenu() { document.body.classList.remove('menu-open'); $('#scrim').hidden = true; }

  function errorBox(err) {
    var fileHint = location.protocol === 'file:'
      ? '<p>Bạn đang mở file trực tiếp (file://) nên trình duyệt chặn tải nội dung. Hãy chạy <code>node tools/serve.mjs</code> rồi mở <code>http://localhost:5173</code>, hoặc dùng bản 1-file trong <code>dist/</code>.</p>'
      : '';
    return '<div class="callout callout-danger"><div class="box-head"><span class="ico">⛔</span><span>Có lỗi khi tải nội dung</span></div>' +
      '<div class="box-body"><p>' + esc(err && err.message ? err.message : String(err)) + '</p>' + fileHint + '</div></div>';
  }

  /* ------------------------------------------------------------- router */
  function parseRoute() {
    var h = location.hash.replace(/^#/, '');
    try { h = decodeURIComponent(h); } catch (e) { /* keep raw */ }
    var parts = h.split('/').filter(Boolean);
    if (!parts.length) return { name: 'home', path: '/' };
    switch (parts[0]) {
      case 'p': return { name: 'page', id: parts[1], anchor: parts[2], path: '/p/' + parts[1] };
      case 'm': return { name: 'module', id: parts[1], anchor: parts[2], path: '/m/' + parts[1] };
      case 'review':
      case 'interview':
      case 'progress': return { name: parts[0], anchor: parts[1], path: '/' + parts[0] };
      case 'search': return { name: 'search', q: parts.slice(1).join('/'), path: '/search' };
    }
    return { name: '404', path: '/' + parts.join('/') };
  }

  function route() {
    var r = parseRoute();
    if (practice && practice.stop) { practice.stop(); practice = null; }
    var same = current && current.name === r.name && current.path === r.path && r.name !== 'search';
    current = r;
    highlightNav(r.path);
    closeMenu();
    if (same) { scrollToAnchor(r.anchor); return; }
    var view = $('#view');
    view.innerHTML = '<div class="loading">Đang tải…</div>';
    var p;
    switch (r.name) {
      case 'home': p = renderPage('home'); break;
      case 'page': p = renderPage(r.id); break;
      case 'module': p = renderModule(r.id); break;
      case 'review': p = renderReview(); break;
      case 'interview': p = renderInterview(); break;
      case 'progress': p = renderProgress(); break;
      case 'search': p = renderSearch(r.q); break;
      default: p = Promise.resolve(notFound());
    }
    Promise.resolve(p).then(function () {
      L3.store.visit(r.path);
      fixAnchors(view, r);
      if (r.anchor) setTimeout(function () { scrollToAnchor(r.anchor); }, 30);
      else window.scrollTo(0, 0);
      refreshStatuses();
    }).catch(function (err) {
      view.innerHTML = errorBox(err);
      setTOC([]);
    });
  }

  function fixAnchors(view, r) {
    $$('.anchor[data-anchor]', view).forEach(function (a) {
      a.setAttribute('href', '#' + r.path + '/' + a.getAttribute('data-anchor'));
    });
  }

  function notFound() {
    $('#view').innerHTML = '<div class="prose"><h1>Không tìm thấy trang</h1><p>Đường dẫn không tồn tại. <a href="#/">Về trang chủ</a>.</p></div>';
    setTOC([]);
  }

  /* -------------------------------------------------------------- pages */
  function editLink(path) {
    if (!site.repoEditBase) return '';
    return '<div class="edit-link"><a href="' + esc(site.repoEditBase + path) + '" target="_blank" rel="noopener">✏️ Góp ý / sửa trang này trên GitHub</a></div>';
  }

  function renderPage(id) {
    if (!/^[\w-]+$/.test(id || '')) return Promise.resolve(notFound());
    var path = 'content/pages/' + id + '.md';
    return fetchText(path).then(function (text) {
      var res = L3.md.render(text, { page: 'p-' + id });
      $('#view').innerHTML = '<div class="prose page-' + id + '">' + res.html + '</div>' + editLink(path);
      setTOC(res.headings);
      document.title = (id === 'home' ? site.title + ' — ' + site.tagline : res.title + ' · ' + site.title);
      return mountDirectives($('#view'), { page: id });
    });
  }

  function moduleHero(m) {
    return '<header class="hero hero-mod">' +
      '<div class="hero-num"><small>CP</small><b>' + m.num + '</b></div>' +
      '<div class="hero-body">' +
      '<div class="hero-kicker">' + esc(m.category) + ' · Mã chính thức ' + esc(m.ids) + '</div>' +
      '<h1>' + m.icon + ' ' + esc(m.title) + '</h1>' +
      '<p class="hero-sub">' + esc(m.subtitle) + '</p>' +
      '<div class="chips">' +
      '<span class="chip">🗓️ Tuần ' + esc(m.week) + '</span>' +
      '<span class="chip">⏱ ~' + esc(m.hours) + ' giờ</span>' +
      '<span class="chip st-todo" id="heroStatus" data-id="' + m.id + '">○ Chưa bắt đầu</span>' +
      (m.roadmap ? '<a class="chip chip-link" href="' + esc(m.roadmap) + '" target="_blank" rel="noopener">↗ Trang roadmap chính thức</a>' : '') +
      '</div></div></header>';
  }

  function moduleNav(m) {
    var i = site.modules.indexOf(m);
    var prev = site.modules[i - 1], next = site.modules[i + 1];
    var h = '<nav class="pager">';
    h += prev ? '<a class="pg prev" href="#/m/' + prev.id + '"><small>← Trước</small><b>CP' + prev.num + ' · ' + esc(prev.title) + '</b></a>' : '<span></span>';
    h += next ? '<a class="pg next" href="#/m/' + next.id + '"><small>Tiếp →</small><b>CP' + next.num + ' · ' + esc(next.title) + '</b></a>'
      : '<a class="pg next" href="#/p/project"><small>Tiếp →</small><b>🚀 Hoàn thiện Mock Project</b></a>';
    return h + '</nav>';
  }

  function renderModule(id) {
    var m = modIndex[id];
    if (!m) return Promise.resolve(notFound());
    return fetchText(m.file).then(function (text) {
      var res = L3.md.render(text, { page: m.id });
      var html = res.html.replace(/^\s*<h1[^>]*>[\s\S]*?<\/h1>/, '');
      $('#view').innerHTML = moduleHero(m) + '<div class="prose">' + html + '</div>' + editLink(m.file) + moduleNav(m);
      setTOC(res.headings);
      document.title = 'CP' + m.num + ' · ' + m.title + ' · ' + site.title;
      return mountDirectives($('#view'), { module: m });
    });
  }

  /* --------------------------------------------------------- directives */
  function mountDirectives(rootEl, ctx) {
    var jobs = $$('.directive', rootEl).map(function (el) {
      var name = el.getAttribute('data-directive');
      var arg = el.getAttribute('data-arg') || '';
      var fn = DIRECTIVES[name];
      if (!fn) {
        el.innerHTML = '<div class="callout callout-warn"><div class="box-body">Không hiểu directive <code>' + esc(name) + '</code></div></div>';
        return Promise.resolve();
      }
      return Promise.resolve().then(function () { return fn(el, arg.trim(), ctx); }).catch(function (e) { el.innerHTML = errorBox(e); });
    });
    syncTasks(rootEl);
    return Promise.all(jobs);
  }

  function moduleFor(arg, ctx) {
    return modIndex[arg] || (ctx && ctx.module) || null;
  }

  var DIRECTIVES = {
    quiz: function (el, arg, ctx) {
      var m = moduleFor(arg, ctx);
      if (!m) throw new Error('{{quiz}} cần nằm trong trang module hoặc có tham số id');
      return fetchJSON(m.quiz).then(function (d) {
        el.classList.add('quiz-host');
        L3.quiz.mount(el, {
          quizId: m.id,
          questions: d.questions,
          title: 'Tự kiểm tra · CP' + m.num + ' ' + m.title,
          onDone: function () { refreshStatuses(); }
        });
        var q = L3.store.quiz(m.id);
        if (q && q.best) {
          var note = document.createElement('p');
          note.className = 'muted small quiz-note';
          note.textContent = 'Điểm tốt nhất: ' + Math.round(q.best.pct * 100) + '% · Câu Bắt buộc tốt nhất: ' +
            Math.round((q.bestMust || 0) * 100) + '% · Số lần làm: ' + q.attempts;
          el.parentNode.insertBefore(note, el);
        }
      });
    },
    interview: function (el, arg, ctx) {
      var m = moduleFor(arg, ctx);
      if (!m) throw new Error('{{interview}} cần nằm trong trang module');
      return fetchJSON(m.quiz).then(function (d) { L3.quiz.interviewList(el, d.interview || []); });
    },
    modules: function (el) {
      return allStats().then(function (arr) {
        var h = '<div class="mod-grid">';
        arr.forEach(function (x) {
          var m = x.m, s = x.s;
          h += '<a class="mod-card st-' + s.status + '" href="#/m/' + m.id + '">' +
            '<div class="mc-top"><span class="mc-num">CP' + m.num + '</span><span class="mc-status">' + STATUS[s.status][0] + ' ' + STATUS[s.status][1] + '</span></div>' +
            '<div class="mc-title">' + m.icon + ' ' + esc(m.title) + '</div>' +
            '<div class="mc-sub">' + esc(m.subtitle) + '</div>' +
            '<div class="mc-meta">Tuần ' + esc(m.week) + ' · ~' + esc(m.hours) + 'h · ' + esc(m.ids) + '</div>' +
            '<div class="bar"><i style="width:' + Math.round(s.pct * 100) + '%"></i></div></a>';
        });
        el.innerHTML = h + '</div>';
      });
    },
    timeline: function (el) {
      var now = weekOf(today());
      var h = '<div class="timeline">';
      (site.weeks || []).forEach(function (w) {
        var isNow = now === w;
        var past = today() > parseDate(w.to);
        h += '<div class="tl-week' + (isNow ? ' is-now' : '') + (past ? ' is-past' : '') + '">';
        h += '<div class="tl-dot">' + (w.n === 0 ? 'T0' : 'T' + w.n) + '</div><div class="tl-card">';
        h += '<div class="tl-head"><b>' + esc(w.title) + '</b><span class="tl-date">' + dd(parseDate(w.from)) + ' – ' + dd(parseDate(w.to)) + '</span>' +
          '<span class="chip sm">⏱ ' + esc(w.hours) + '</span>' + (isNow ? '<span class="chip sm now">Tuần này</span>' : '') + '</div>';
        h += '<div class="tl-focus">' + L3.md.inline(w.focus || '') + '</div>';
        if (w.modules && w.modules.length) {
          h += '<div class="tl-mods">' + w.modules.map(function (id) {
            var m = modIndex[id];
            return m ? '<a class="chip" href="#/m/' + id + '">' + m.icon + ' CP' + m.num + ' ' + esc(m.title) + '</a>' : '';
          }).join('') + '</div>';
        }
        if (w.note) h += '<div class="tl-note">📌 ' + L3.md.inline(w.note) + '</div>';
        if (w.mentor) h += '<div class="tl-mentor">🧑‍🏫 ' + L3.md.inline(w.mentor) + '</div>';
        h += '</div></div>';
      });
      el.innerHTML = h + '</div>';
    },
    today: function (el) {
      var d = today();
      var w = weekOf(d);
      return allStats().then(function (arr) {
        var byId = {};
        arr.forEach(function (x) { byId[x.m.id] = x; });
        var h = '<div class="today">';
        h += '<div class="today-date">📅 ' + WD[d.getDay()] + ', ' + dd(d) + '/' + d.getFullYear() + '</div>';
        if (w.before) {
          var days = Math.round((parseDate(w.first.from) - d) / 86400000);
          h += '<div class="today-title">Còn ' + days + ' ngày nữa bắt đầu <b>' + esc(w.first.title) + '</b></div>' +
            '<p>Chuẩn bị trước: đọc <a href="#/p/setup">Tuần 0 · Chuẩn bị</a> và <a href="#/p/how">Cách học & đánh giá</a>.</p>';
        } else if (w.after) {
          h += '<div class="today-title">Chương trình Batch 1 đã kết thúc 🎉</div>' +
            '<p>Tiếp tục ôn bằng <a href="#/review">Ôn tập trắc nghiệm</a>, hoàn thiện <a href="#/p/project">Mock Project</a> và chuẩn bị làm mentor cho batch sau.</p>';
        } else {
          h += '<div class="today-title">Bạn đang ở <b>' + esc(w.title) + '</b> <span class="muted">(' + dd(parseDate(w.from)) + ' – ' + dd(parseDate(w.to)) + ' · ' + esc(w.hours) + ')</span></div>';
          h += '<p class="today-focus">🎯 ' + L3.md.inline(w.focus || '') + '</p>';
          var next = null;
          (w.modules || []).forEach(function (id) {
            var x = byId[id];
            if (x && !next && x.s.status !== 'verified') next = x;
          });
          if (!next) {
            arr.forEach(function (x) { if (!next && x.s.status !== 'verified') next = x; });
          }
          if (next) {
            h += '<a class="btn primary" href="#/m/' + next.m.id + '">▶ Tiếp tục: CP' + next.m.num + ' · ' + esc(next.m.title) +
              ' <small>(' + STATUS[next.s.status][1] + ')</small></a>';
          }
          if (w.mentor) h += '<p class="today-mentor">🧑‍🏫 ' + L3.md.inline(w.mentor) + '</p>';
          if (w.note) h += '<p class="today-note">📌 ' + L3.md.inline(w.note) + '</p>';
        }
        if (site.program && site.program.demoFrom) {
          var left = Math.round((parseDate(site.program.demoFrom) - d) / 86400000);
          if (left >= 0) h += '<div class="today-count">⏳ Còn <b>' + left + ' ngày</b> tới tuần Demo & Interview (dự kiến ' + esc(site.program.demoLabel || '') + ')</div>';
        }
        el.innerHTML = h + '</div>';
      });
    },
    tierlegend: function (el) {
      el.innerHTML =
        '<div class="legend">' +
        '<div class="lg tier-must"><b>🔴 Bắt buộc</b><span>Thiếu là <b>chưa qua</b> checkpoint. Mentor luôn hỏi phần này.</span></div>' +
        '<div class="lg tier-should"><b>🟡 Nên biết</b><span>Biết thì <b>vững L3+</b>. Mentor hỏi 1–2 câu, thiếu thì ghi nhận để bổ sung.</span></div>' +
        '<div class="lg tier-could"><b>🟢 Mở rộng</b><span>Cho người <b>tiến nhanh</b> / chuẩn bị làm mentor batch sau. Không bắt buộc.</span></div>' +
        '<div class="lg lg-icons"><b>📖 Lý thuyết</b><span>đánh giá bằng <b>hỏi – đáp</b>: tự giải thích được bằng lời của mình + ví dụ.</span>' +
        '<b>🛠️ Thực hành</b><span>đánh giá bằng <b>sản phẩm/evidence</b>: làm được, chạy được, chỉ ra được.</span></div>' +
        '</div>';
    },
    progress: function (el) { return progressView(el); },
    profile: function (el) { profileForm(el); },
    stats: function (el) {
      var qCount = 0, ivCount = 0;
      return Promise.all(site.modules.map(function (m) {
        return fetchJSON(m.quiz).then(function (d) {
          qCount += (d.questions || []).length;
          ivCount += (d.interview || []).length;
        }, function () { /* ignore */ });
      })).then(function () {
        el.innerHTML = '<div class="stat-row">' +
          '<div class="stat"><b>9</b><span>checkpoint (CP1–CP9)</span></div>' +
          '<div class="stat"><b>' + qCount + '</b><span>câu trắc nghiệm tình huống</span></div>' +
          '<div class="stat"><b>' + ivCount + '</b><span>câu hỏi checkpoint với mentor</span></div>' +
          '<div class="stat"><b>~26h</b><span>tổng thời lượng gợi ý / 4 tuần</span></div></div>';
      });
    }
  };

  /* ------------------------------------------------------- task checkboxes */
  function syncTasks(rootEl) {
    $$('input.task', rootEl).forEach(function (cb) {
      cb.checked = L3.store.isChecked(cb.getAttribute('data-key'));
    });
    updateTierCounts(rootEl);
  }

  function updateTierCounts(rootEl) {
    $$('.tier, .lab, .gate', rootEl).forEach(function (box) {
      var boxes = $$('input.task', box);
      if (!boxes.length) return;
      var done = boxes.filter(function (b) { return b.checked; }).length;
      var badge = $('.tier-count', box);
      if (!badge) {
        var head = $('.box-head', box);
        if (head) { badge = document.createElement('span'); badge.className = 'tier-count'; head.appendChild(badge); }
      }
      if (badge) {
        badge.textContent = done + '/' + boxes.length;
        badge.classList.toggle('full', done === boxes.length);
      }
    });
  }

  /* -------------------------------------------------------------- progress */
  function profileForm(el) {
    var p = L3.store.profile();
    el.innerHTML = '<div class="profile">' +
      '<label>Tên của bạn <input data-p="name" value="' + esc(p.name || '') + '" placeholder="VD: Nguyễn Văn A"></label>' +
      '<label>Vai trò <select data-p="role">' +
      ['', 'DEV', 'Tester/QA', 'BA', 'PM/Khác'].map(function (r) {
        return '<option' + (p.role === r ? ' selected' : '') + '>' + r + '</option>';
      }).join('') + '</select></label>' +
      '<label class="wide">Mock project <input data-p="project" value="' + esc(p.project || '') + '" placeholder="Tên/ý tưởng mock project"></label>' +
      '<label>Mentor <input data-p="mentor" value="' + esc(p.mentor || '') + '" placeholder="Tên mentor"></label>' +
      '</div>';
    el.addEventListener('change', function (e) {
      var k = e.target.getAttribute('data-p');
      if (k) { var o = {}; o[k] = e.target.value.trim(); L3.store.setProfile(o); }
    });
  }

  function reportText(arr) {
    var p = L3.store.profile();
    var d = today();
    var lines = ['L3+ Companion — Báo cáo tiến độ (' + dd(d) + '/' + d.getFullYear() + ')'];
    if (p.name) lines.push('Học viên: ' + p.name + (p.role ? ' (' + p.role + ')' : ''));
    if (p.mentor) lines.push('Mentor: ' + p.mentor);
    if (p.project) lines.push('Mock project: ' + p.project);
    lines.push('');
    arr.forEach(function (x) {
      var g = x.s.groups, q = x.s.quiz;
      function part(k, label) { return g[k] ? label + ' ' + g[k].done + '/' + g[k].total : null; }
      var bits = [part('must', 'Bắt buộc'), part('should', 'Nên biết'), part('lab', 'Lab')].filter(Boolean);
      bits.push(q && q.best ? 'Quiz ' + Math.round(q.best.pct * 100) + '% (Bắt buộc ' + Math.round((q.bestMust || 0) * 100) + '%)' : 'Quiz chưa làm');
      lines.push('CP' + x.m.num + ' ' + x.m.title + ': ' + STATUS[x.s.status][0] + ' ' + STATUS[x.s.status][1] + ' | ' + bits.join(' | '));
    });
    return lines.join('\n');
  }

  function progressView(el) {
    return allStats().then(function (arr) {
      var verified = arr.filter(function (x) { return x.s.status === 'verified'; }).length;
      var ready = arr.filter(function (x) { return x.s.status === 'ready'; }).length;
      var mustD = 0, mustT = 0;
      arr.forEach(function (x) { var g = x.s.groups.must; if (g) { mustD += g.done; mustT += g.total; } });
      var h = '<div class="stat-row">' +
        '<div class="stat"><b>' + verified + '/9</b><span>checkpoint mentor đã xác nhận</span></div>' +
        '<div class="stat"><b>' + ready + '</b><span>checkpoint sẵn sàng để verify</span></div>' +
        '<div class="stat"><b>' + (mustT ? Math.round(mustD / mustT * 100) : 0) + '%</b><span>mục 🔴 Bắt buộc tự tick</span></div>' +
        '<div class="stat"><b>' + Object.keys(L3.store.get().interview).length + '</b><span>câu phỏng vấn đã luyện</span></div></div>';
      h += '<div class="table-wrap"><table class="prog"><thead><tr><th>Checkpoint</th><th>Trạng thái</th><th>🔴 Bắt buộc</th><th>🟡 Nên biết</th><th>🛠️ Lab</th><th>Quiz tốt nhất</th></tr></thead><tbody>';
      arr.forEach(function (x) {
        var g = x.s.groups, q = x.s.quiz;
        function c(k) { return g[k] ? g[k].done + '/' + g[k].total : '—'; }
        h += '<tr><td><a href="#/m/' + x.m.id + '">CP' + x.m.num + ' · ' + esc(x.m.title) + '</a></td>' +
          '<td><span class="chip sm st-' + x.s.status + '">' + STATUS[x.s.status][0] + ' ' + STATUS[x.s.status][1] + '</span></td>' +
          '<td>' + c('must') + '</td><td>' + c('should') + '</td><td>' + c('lab') + '</td>' +
          '<td>' + (q && q.best ? Math.round(q.best.pct * 100) + '% <small class="muted">(BB ' + Math.round((q.bestMust || 0) * 100) + '%, ' + q.attempts + ' lần)</small>' : '—') + '</td></tr>';
      });
      h += '</tbody></table></div>';
      h += '<div class="actions">' +
        '<button type="button" class="btn primary" data-pa="copy">📋 Sao chép báo cáo (dán vào Teams/Sheet)</button>' +
        '<button type="button" class="btn" data-pa="download">⬇️ Tải file tiến độ (.json)</button>' +
        '<label class="btn">⬆️ Nhập file tiến độ<input type="file" accept="application/json,.json" data-pa="import" hidden></label>' +
        '<button type="button" class="btn danger" data-pa="reset">🗑️ Xoá toàn bộ tiến độ</button></div>' +
        '<pre class="report" hidden></pre>';
      el.innerHTML = h;
      el.onclick = function (e) {
        var b = e.target.closest('[data-pa]');
        if (!b) return;
        var act = b.getAttribute('data-pa');
        if (act === 'copy') {
          var text = reportText(arr);
          var pre = $('.report', el);
          pre.textContent = text; pre.hidden = false;
          copyText(text).then(function () { flashBtn(b, '✅ Đã sao chép'); }, function () { flashBtn(b, 'Hãy chép thủ công bên dưới'); });
        } else if (act === 'download') {
          var blob = new Blob([L3.store.exportJSON()], { type: 'application/json' });
          var a = document.createElement('a');
          a.href = URL.createObjectURL(blob);
          a.download = 'l3-companion-tien-do.json';
          document.body.appendChild(a); a.click(); a.remove();
          setTimeout(function () { URL.revokeObjectURL(a.href); }, 2000);
        } else if (act === 'reset') {
          if (confirm('Xoá toàn bộ tiến độ (checklist, điểm quiz, hồ sơ) trên trình duyệt này?')) {
            L3.store.reset(); progressView(el); refreshStatuses();
          }
        }
      };
      el.onchange = function (e) {
        if (e.target.getAttribute('data-pa') !== 'import' || !e.target.files[0]) return;
        var fr = new FileReader();
        fr.onload = function () {
          try { L3.store.importJSON(fr.result); progressView(el); refreshStatuses(); alert('Đã nhập tiến độ.'); }
          catch (err) { alert('Không nhập được: ' + err.message); }
        };
        fr.readAsText(e.target.files[0]);
      };
    });
  }

  function renderProgress() {
    $('#view').innerHTML = '<div class="prose"><h1>📈 Tiến độ của tôi</h1>' +
      '<p class="lead">Mọi thứ lưu trên trình duyệt này (không gửi đi đâu). Trước mỗi buổi checkpoint, bấm <b>Sao chép báo cáo</b> và dán vào Google Sheet/Teams cho mentor.</p>' +
      '<h2 id="ho-so">Hồ sơ</h2><div class="directive" data-directive="profile"></div>' +
      '<h2 id="bang-tien-do">Bảng tiến độ theo checkpoint</h2><div class="directive" data-directive="progress"></div>' +
      '<div class="callout callout-note"><div class="box-head"><span class="ico">📝</span><span>Trạng thái được tính thế nào?</span></div><div class="box-body">' +
      '<ul><li><b>◐ Đang học</b>: đã tick ít nhất 1 mục hoặc đã làm quiz.</li>' +
      '<li><b>● Sẵn sàng checkpoint</b>: tick đủ mục 🔴 Bắt buộc + Definition of Done của lab + quiz đạt ≥ 80% câu Bắt buộc.</li>' +
      '<li><b>✔ Đã qua checkpoint</b>: tick đủ "Cổng checkpoint" cuối trang module (gồm cả mục <i>Mentor đã xác nhận</i>).</li></ul></div></div></div>';
    setTOC([]);
    document.title = 'Tiến độ của tôi · ' + site.title;
    return mountDirectives($('#view'), {});
  }

  /* ---------------------------------------------------------- review/quiz */
  function loadAllQuizzes() {
    return Promise.all(site.modules.map(function (m) {
      return fetchJSON(m.quiz).then(function (d) { return { m: m, d: d }; }, function () { return { m: m, d: { questions: [], interview: [] } }; });
    }));
  }

  function filterUI(prefix, arr, extra) {
    var h = '<div class="filters"><div class="f-row"><span class="f-label">Checkpoint:</span>';
    arr.forEach(function (x) {
      h += '<label class="f-chip"><input type="checkbox" data-' + prefix + '-mod="' + x.m.id + '" checked> CP' + x.m.num + ' ' + esc(x.m.title) + '</label>';
    });
    h += '</div><div class="f-row"><span class="f-label">Cấp độ:</span>' +
      '<label class="f-chip"><input type="checkbox" data-' + prefix + '-tier="must" checked> 🔴 Bắt buộc</label>' +
      '<label class="f-chip"><input type="checkbox" data-' + prefix + '-tier="should" checked> 🟡 Nên biết</label>' +
      '<label class="f-chip"><input type="checkbox" data-' + prefix + '-tier="could"> 🟢 Mở rộng</label>' + (extra || '') + '</div></div>';
    return h;
  }

  function picked(prefix, root) {
    var mods = {}, tiers = {};
    $$('[data-' + prefix + '-mod]', root).forEach(function (c) { if (c.checked) mods[c.getAttribute('data-' + prefix + '-mod')] = 1; });
    $$('[data-' + prefix + '-tier]', root).forEach(function (c) { if (c.checked) tiers[c.getAttribute('data-' + prefix + '-tier')] = 1; });
    return { mods: mods, tiers: tiers };
  }

  function renderReview() {
    return loadAllQuizzes().then(function (arr) {
      var total = arr.reduce(function (s, x) { return s + (x.d.questions || []).length; }, 0);
      $('#view').innerHTML = '<div class="prose"><h1>🧠 Ôn tập trắc nghiệm</h1>' +
        '<p class="lead">Trộn câu hỏi từ nhiều checkpoint để ôn ngắt quãng (spaced practice) — hiệu quả hơn học dồn. Ngân hàng hiện có <b>' + total + '</b> câu.</p>' +
        filterUI('rv', arr, '<label class="f-chip">Số câu <select data-rv-n><option>10</option><option selected>15</option><option>25</option><option value="999">Tất cả</option></select></label>') +
        '<div class="actions"><button type="button" class="btn primary" data-rv-start>▶ Bắt đầu ôn tập</button></div>' +
        '<div class="quiz-host" id="reviewHost"></div></div>';
      setTOC([]);
      document.title = 'Ôn tập · ' + site.title;
      var view = $('#view');
      $('[data-rv-start]', view).onclick = function () {
        var f = picked('rv', view);
        var n = +$('[data-rv-n]', view).value;
        var pool = [];
        arr.forEach(function (x) {
          if (!f.mods[x.m.id]) return;
          (x.d.questions || []).forEach(function (q) {
            if (f.tiers[q.tier]) pool.push(Object.assign({ _module: 'CP' + x.m.num + ' ' + x.m.title }, q));
          });
        });
        pool = L3.quiz.shuffle(pool).slice(0, n);
        var host = $('#reviewHost');
        host.innerHTML = '';
        var fresh = host.cloneNode(false);
        host.parentNode.replaceChild(fresh, host);
        if (!pool.length) { fresh.innerHTML = '<div class="quiz-empty">Không có câu nào khớp bộ lọc.</div>'; return; }
        L3.quiz.mount(fresh, { quizId: 'review', questions: pool, title: 'Ôn tập tổng hợp', showModule: true });
        fresh.scrollIntoView({ behavior: 'smooth', block: 'start' });
        fresh.focus();
      };
    });
  }

  function renderInterview() {
    return loadAllQuizzes().then(function (arr) {
      var total = arr.reduce(function (s, x) { return s + (x.d.interview || []).length; }, 0);
      $('#view').innerHTML = '<div class="prose"><h1>🎤 Luyện phỏng vấn checkpoint</h1>' +
        '<p class="lead">Mentor không hỏi hết checklist mà chọn vài câu trọng yếu và hỏi đào sâu. Luyện trả lời thành tiếng theo <a href="#/p/how">khung 5 ý</a>: khái niệm → định nghĩa → khi nào áp dụng → ví dụ → bạn đã áp dụng ở đâu. Ngân hàng: <b>' + total + '</b> câu.</p>' +
        filterUI('iv', arr) +
        '<div class="actions"><button type="button" class="btn primary" data-iv-start>▶ Bốc câu hỏi ngẫu nhiên</button></div>' +
        '<div id="ivHost"></div></div>';
      setTOC([]);
      document.title = 'Luyện phỏng vấn · ' + site.title;
      var view = $('#view');
      $('[data-iv-start]', view).onclick = function () {
        var f = picked('iv', view);
        var pool = [];
        arr.forEach(function (x) {
          if (!f.mods[x.m.id]) return;
          (x.d.interview || []).forEach(function (q) {
            if (f.tiers[q.tier]) pool.push(Object.assign({ _module: 'CP' + x.m.num + ' ' + x.m.title }, q));
          });
        });
        var host = $('#ivHost');
        var fresh = host.cloneNode(false);
        host.parentNode.replaceChild(fresh, host);
        if (practice && practice.stop) practice.stop();
        practice = L3.quiz.interviewPractice(fresh, pool);
      };
    });
  }

  /* --------------------------------------------------------------- search */
  var searchIndex = null;
  function norm(s) {
    return String(s).toLowerCase().replace(/đ/g, 'd').normalize('NFD').replace(/[̀-ͯ]/g, '');
  }

  function buildIndex() {
    if (searchIndex) return Promise.resolve(searchIndex);
    var docs = [];
    (site.searchPages || []).forEach(function (p) {
      docs.push({ path: 'content/pages/' + p.id + '.md', route: p.id === 'home' ? '/' : '/p/' + p.id, title: p.title, page: 'p-' + p.id });
    });
    site.modules.forEach(function (m) {
      docs.push({ path: m.file, route: '/m/' + m.id, title: 'CP' + m.num + ' · ' + m.title, page: m.id });
    });
    return Promise.all(docs.map(function (d) {
      return fetchText(d.path).then(function (t) {
        var res = L3.md.render(t, { page: d.page });
        var div = document.createElement('div');
        div.innerHTML = res.html;
        var sections = [], cur = { id: '', head: d.title, text: '' };
        Array.prototype.forEach.call(div.children, function (ch) {
          if (/^H[23]$/.test(ch.tagName)) {
            sections.push(cur);
            cur = { id: ch.id, head: ch.textContent.replace(/#$/, '').trim(), text: '' };
          } else {
            cur.text += ' ' + ch.textContent;
          }
        });
        sections.push(cur);
        return sections.filter(function (s) { return s.text.trim() || s.id; }).map(function (s) {
          var text = s.text.replace(/\s+/g, ' ').trim();
          return { route: d.route + (s.id ? '/' + s.id : ''), title: d.title, head: s.head, text: text, n: norm(s.head + ' ' + text), nh: norm(s.head) };
        });
      }, function () { return []; });
    })).then(function (lists) {
      searchIndex = [].concat.apply([], lists);
      return searchIndex;
    });
  }

  function search(q) {
    var terms = norm(q).split(/\s+/).filter(function (t) { return t.length > 1; });
    if (!terms.length) return Promise.resolve([]);
    return buildIndex().then(function (idx) {
      var res = [];
      idx.forEach(function (e) {
        var score = 0, ok = true;
        terms.forEach(function (t) {
          var c = e.n.split(t).length - 1;
          if (!c) ok = false;
          score += c + (e.nh.indexOf(t) >= 0 ? 6 : 0);
        });
        if (ok) res.push({ e: e, score: score });
      });
      res.sort(function (a, b) { return b.score - a.score; });
      return res.slice(0, 40).map(function (r) {
        var e = r.e, pos = e.n.indexOf(terms[0]);
        var start = Math.max(0, pos - 60);
        var snip = (start ? '…' : '') + e.text.slice(start, start + 170) + (e.text.length > start + 170 ? '…' : '');
        return { route: e.route, title: e.title, head: e.head, snip: snip };
      });
    });
  }

  function hl(text, q) {
    var out = esc(text);
    norm(q).split(/\s+/).filter(function (t) { return t.length > 1; }).forEach(function (t) {
      // tô sáng theo vị trí trong chuỗi đã bỏ dấu
      var n = norm(text), i = n.indexOf(t);
      if (i >= 0) {
        var orig = text.substr(i, t.length);
        out = out.split(esc(orig)).join('<mark>' + esc(orig) + '</mark>');
      }
    });
    return out;
  }

  function renderSearch(q) {
    $('#q').value = q || '';
    return search(q || '').then(function (res) {
      var h = '<div class="prose"><h1>🔎 Kết quả tìm kiếm</h1><p class="lead">Từ khoá: <b>' + esc(q || '') + '</b> — ' + res.length + ' kết quả.</p><div class="results">';
      res.forEach(function (r) {
        h += '<a class="result" href="#' + r.route + '"><div class="r-title">' + esc(r.title) + (r.head && r.head !== r.title ? ' › ' + esc(r.head) : '') + '</div><div class="r-snip">' + hl(r.snip, q) + '</div></a>';
      });
      if (!res.length) h += '<p>Không thấy kết quả. Thử từ khoá ngắn hơn, ví dụ: <code>stop reason</code>, <code>mcp</code>, <code>skill</code>, <code>rag</code>.</p>';
      $('#view').innerHTML = h + '</div></div>';
      setTOC([]);
      document.title = 'Tìm kiếm · ' + site.title;
    });
  }

  function setupSearch() {
    var input = $('#q'), pop = $('#searchPop'), timer = null, sel = -1;
    function close() { pop.hidden = true; sel = -1; }
    function show(res, q) {
      if (!q.trim()) return close();
      var h = res.slice(0, 7).map(function (r, i) {
        return '<a class="sp-item" data-i="' + i + '" href="#' + r.route + '"><b>' + esc(r.title) + (r.head && r.head !== r.title ? ' › ' + esc(r.head) : '') + '</b><span>' + hl(r.snip, q) + '</span></a>';
      }).join('');
      h += '<a class="sp-all" href="#/search/' + encodeURIComponent(q) + '">Xem tất cả kết quả (' + res.length + ') ↵</a>';
      pop.innerHTML = res.length ? h : '<div class="sp-empty">Không có kết quả cho “' + esc(q) + '”</div>';
      pop.hidden = false;
    }
    input.addEventListener('input', function () {
      clearTimeout(timer);
      var q = input.value;
      timer = setTimeout(function () { search(q).then(function (r) { show(r, q); }); }, 160);
    });
    input.addEventListener('keydown', function (e) {
      var items = $$('.sp-item', pop);
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        if (!items.length) return;
        sel = (sel + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length;
        items.forEach(function (a, i) { a.classList.toggle('on', i === sel); });
      } else if (e.key === 'Enter') {
        e.preventDefault();
        if (sel >= 0 && items[sel]) location.hash = items[sel].getAttribute('href');
        else if (input.value.trim()) location.hash = '#/search/' + encodeURIComponent(input.value.trim());
        close(); input.blur();
      } else if (e.key === 'Escape') { close(); input.blur(); }
    });
    input.addEventListener('focus', function () { if (input.value.trim()) input.dispatchEvent(new Event('input')); });
    document.addEventListener('click', function (e) { if (!e.target.closest('.search')) close(); });
    pop.addEventListener('click', function () { setTimeout(close, 0); });
    document.addEventListener('keydown', function (e) {
      if (e.key === '/' && !/INPUT|TEXTAREA|SELECT/.test((document.activeElement || {}).tagName || '')) {
        e.preventDefault(); input.focus();
      }
    });
  }

  /* --------------------------------------------------------------- utils */
  function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(text);
    return new Promise(function (resolve, reject) {
      var ta = document.createElement('textarea');
      ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy') ? resolve() : reject(); } catch (e) { reject(e); }
      ta.remove();
    });
  }
  function flashBtn(b, text) {
    var old = b.getAttribute('data-old') || b.textContent;
    b.setAttribute('data-old', old);
    b.textContent = text;
    setTimeout(function () { b.textContent = old; }, 1600);
  }

  function setTheme(t) {
    document.documentElement.setAttribute('data-theme', t);
    L3.store.pref('theme', t);
  }

  function bindGlobal() {
    document.addEventListener('change', function (e) {
      var cb = e.target;
      if (cb.classList && cb.classList.contains('task')) {
        L3.store.setCheck(cb.getAttribute('data-key'), cb.checked);
        updateTierCounts($('#view'));
        refreshStatuses();
      }
    });
    document.addEventListener('click', function (e) {
      var copy = e.target.closest('.copy');
      if (copy) {
        var code = copy.closest('.code').querySelector('code');
        copyText(code.textContent).then(function () { flashBtn(copy, 'Đã chép ✓'); }, function () { flashBtn(copy, 'Không chép được'); });
        return;
      }
      var t = e.target.closest('[data-toc]');
      if (t) {
        e.preventDefault();
        var id = t.getAttribute('data-toc');
        history.replaceState(null, '', '#' + current.path + '/' + id);
        current.anchor = id;
        scrollToAnchor(id);
      }
    });
    $('#themeBtn').addEventListener('click', function () {
      setTheme(document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark');
    });
    $('#menuBtn').addEventListener('click', function () {
      if (document.body.classList.contains('menu-open')) closeMenu(); else openMenu();
    });
    $('#scrim').addEventListener('click', closeMenu);
    window.addEventListener('hashchange', route);
  }

  /* ---------------------------------------------------------------- boot */
  function boot() {
    bindGlobal();
    fetchJSON(SITE_PATH).then(function (s) {
      site = s;
      site.modules.forEach(function (m) { modIndex[m.id] = m; });
      renderSidebar();
      setupSearch();
      route();
    }).catch(function (err) {
      $('#view').innerHTML = errorBox(err);
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
