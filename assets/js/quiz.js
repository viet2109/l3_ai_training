/*!
 * L3+ Companion — trắc nghiệm tự kiểm tra + bộ câu hỏi phỏng vấn checkpoint.
 * Định dạng câu hỏi (content/quizzes/cpX.json):
 *   questions: [{ id, tier: must|should|could, type: single|multi, q, options[], answer[], explain, fixed? }]
 *   interview: [{ id, tier, q, look[], followup?, evidence? }]
 */
(function (root) {
  'use strict';
  var L3 = (root.L3 = root.L3 || {});
  var KEYS = 'ABCDEFGHIJ';
  var READY = 0.8; // ngưỡng câu Bắt buộc để "sẵn sàng checkpoint"

  function md(s) { return L3.md.render(s || '', { page: 'quiz' }).html; }
  function inl(s) { return L3.md.inline(s || ''); }
  function ico(name, cls) { return L3.icon ? L3.icon(name, cls) : ''; }
  function pill(t) { return L3.md.tierPill(t); }
  function esc(s) { return L3.md.esc(s == null ? '' : s); }

  function shuffle(a) {
    a = a.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }

  function sameSet(a, b) {
    if (a.length !== b.length) return false;
    var x = a.slice().sort(), y = b.slice().sort();
    for (var i = 0; i < x.length; i++) if (x[i] !== y[i]) return false;
    return true;
  }

  function pct(x) { return Math.round((x || 0) * 100) + '%'; }

  /**
   * mount(el, { quizId, questions, title?, shuffleQuestions?, showModule?, onDone? })
   */
  function mount(el, opts) {
    var all = (opts.questions || []).filter(function (q) { return q && q.options && q.options.length; });
    if (!all.length) {
      el.innerHTML = '<div class="quiz-empty">Chưa có câu hỏi cho phần này.</div>';
      return;
    }
    var st;

    function start(doShuffle) {
      var qs = doShuffle || opts.shuffleQuestions ? shuffle(all) : all.slice();
      st = {
        qs: qs,
        idx: 0,
        sel: qs.map(function () { return []; }),
        done: qs.map(function () { return false; }),
        ok: qs.map(function () { return false; }),
        order: qs.map(function (q) {
          var idx = q.options.map(function (_, i) { return i; });
          return q.fixed ? idx : shuffle(idx);
        }),
        finished: false
      };
      draw();
    }

    function header() {
      var answered = st.done.filter(Boolean).length;
      return (
        '<div class="quiz-top">' +
        '<span class="quiz-title">' + esc(opts.title || 'Tự kiểm tra') + '</span>' +
        '<span class="quiz-count">' + Math.min(st.idx + 1, st.qs.length) + '/' + st.qs.length + '</span>' +
        '<div class="quiz-bar" aria-hidden="true"><i style="width:' + (answered / st.qs.length) * 100 + '%"></i></div>' +
        '</div>'
      );
    }

    function draw() {
      if (st.idx >= st.qs.length) return summary();
      var q = st.qs[st.idx];
      var done = st.done[st.idx];
      var sel = st.sel[st.idx];
      var multi = q.type === 'multi';
      var h = header();
      h += '<div class="quiz-card" data-tier="' + esc(q.tier) + '">';
      h += '<div class="quiz-meta">' + pill(q.tier) + '';
      if (opts.showModule && q._module) h += '<span class="quiz-mod">' + esc(q._module) + '</span>';
      h += '<span class="quiz-kind">' + (multi ? 'Chọn TẤT CẢ đáp án đúng' : 'Chọn 1 đáp án') + '</span></div>';
      h += '<div class="quiz-q">' + md(q.q) + '</div><div class="quiz-opts" role="listbox">';
      st.order[st.idx].forEach(function (oi, k) {
        var cls = 'opt';
        var isSel = sel.indexOf(oi) >= 0;
        var isAns = q.answer.indexOf(oi) >= 0;
        if (isSel) cls += ' sel';
        if (done) {
          if (isAns) cls += isSel ? ' right' : ' missed';
          else if (isSel) cls += ' wrong';
        }
        h +=
          '<button type="button" class="' + cls + '" data-oi="' + oi + '"' + (done ? ' disabled' : '') + '>' +
          '<span class="opt-key">' + KEYS[k] + '</span><span class="opt-text">' + inl(q.options[oi]) + '</span></button>';
      });
      h += '</div>';
      if (done) {
        h +=
          '<div class="quiz-fb ' + (st.ok[st.idx] ? 'ok' : 'no') + '"><div class="fb-head">' +
          (st.ok[st.idx] ? ico('circle-check') + 'Chính xác!' : ico('circle-x') + 'Chưa đúng') + '</div>' + md(q.explain) + '</div>';
      }
      h += '</div><div class="quiz-actions">';
      h += '<button type="button" class="btn ghost" data-act="prev"' + (st.idx === 0 ? ' disabled' : '') + '>' + ico('arrow-left') + 'Câu trước</button>';
      if (!done) {
        h += '<button type="button" class="btn primary" data-act="check"' + (sel.length ? '' : ' disabled') + '>Kiểm tra <kbd>Enter</kbd></button>';
      } else {
        var last = st.idx === st.qs.length - 1;
        var allDone = st.done.every(Boolean);
        h += '<button type="button" class="btn primary" data-act="next">' +
          (last ? (allDone ? 'Xem kết quả' : 'Câu chưa làm') : 'Câu tiếp') + ico('arrow-right') + '<kbd>Enter</kbd></button>';
      }
      h += '</div>';
      el.innerHTML = h;
    }

    function summary() {
      var total = st.qs.length, correct = 0, mustT = 0, mustC = 0;
      st.qs.forEach(function (q, i) {
        if (st.ok[i]) correct++;
        if (q.tier === 'must') { mustT++; if (st.ok[i]) mustC++; }
      });
      var res = { correct: correct, total: total, mustCorrect: mustC, mustTotal: mustT };
      if (!st.finished) {
        st.finished = true;
        if (opts.quizId && L3.store) L3.store.saveQuiz(opts.quizId, res);
        if (opts.onDone) try { opts.onDone(res); } catch (e) { /* ignore */ }
      }
      var p = total ? correct / total : 0;
      var mp = mustT ? mustC / mustT : p;
      var ready = mp >= READY;
      var h = '<div class="quiz-summary">';
      h += '<div class="score-ring" style="--p:' + Math.round(p * 100) + '"><span>' + pct(p) + '</span></div>';
      h += '<div class="score-text"><div class="score-main">Đúng <b>' + correct + '/' + total + '</b> câu</div>';
      if (mustT) h += '<div>Câu Bắt buộc: <b>' + mustC + '/' + mustT + '</b> (' + pct(mp) + ')</div>';
      h += '<div class="verdict ' + (ready ? 'ok' : 'no') + '">' +
        (ready
          ? ico('circle-check') + '<span>Đạt ngưỡng tự kiểm tra (≥ 80% câu Bắt buộc). Hãy nộp evidence lab và hẹn mentor verify.</span>'
          : ico('refresh-cw') + '<span>Chưa đạt 80% câu Bắt buộc — đọc lại các phần liên quan rồi làm lại (câu hỏi sẽ được xáo trộn).</span>') +
        '</div></div>';
      var wrong = [];
      st.qs.forEach(function (q, i) { if (!st.ok[i]) wrong.push(i); });
      if (wrong.length) {
        h += '<div class="wrong-list"><div class="wl-head">Các câu cần xem lại</div><ol>';
        wrong.forEach(function (i) {
          var q = st.qs[i];
          var plain = String(q.q).replace(/```[\s\S]*?```/g, ' [code] ').replace(/[`*_>#]/g, '').trim();
          if (plain.length > 140) plain = plain.slice(0, 137) + '…';
          h += '<li><button type="button" class="link" data-goto="' + i + '">' + esc(plain) + '</button> ' +
            '' + pill(q.tier) + '</li>';
        });
        h += '</ol></div>';
      }
      h += '<div class="quiz-actions"><button type="button" class="btn" data-act="review">Xem lại từ đầu</button>' +
        '<button type="button" class="btn primary" data-act="restart">' + ico('refresh-cw') + 'Làm lại (xáo trộn)</button></div></div>';
      el.innerHTML = header() + h;
    }

    function check() {
      var q = st.qs[st.idx];
      if (!st.sel[st.idx].length || st.done[st.idx]) return;
      st.done[st.idx] = true;
      st.ok[st.idx] = sameSet(st.sel[st.idx], q.answer);
      draw();
    }

    function next() {
      if (st.idx < st.qs.length - 1) { st.idx++; return draw(); }
      var firstOpen = st.done.indexOf(false);
      st.idx = firstOpen >= 0 ? firstOpen : st.qs.length;
      draw();
    }

    el.addEventListener('click', function (e) {
      var t = e.target.closest('button');
      if (!t || !el.contains(t)) return;
      if (t.hasAttribute('data-oi')) {
        var oi = +t.getAttribute('data-oi');
        var q = st.qs[st.idx];
        if (st.done[st.idx]) return;
        var sel = st.sel[st.idx];
        if (q.type === 'multi') {
          var k = sel.indexOf(oi);
          if (k >= 0) sel.splice(k, 1); else sel.push(oi);
        } else {
          st.sel[st.idx] = [oi];
        }
        draw();
        return;
      }
      var act = t.getAttribute('data-act');
      if (act === 'check') check();
      else if (act === 'next') next();
      else if (act === 'prev') { if (st.idx > 0) { st.idx--; draw(); } }
      else if (act === 'restart') start(true);
      else if (act === 'review') { st.idx = 0; draw(); }
      else if (t.hasAttribute('data-goto')) { st.idx = +t.getAttribute('data-goto'); draw(); }
    });

    el.addEventListener('keydown', function (e) {
      if (e.target && /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
      if (!st || st.idx >= st.qs.length) return;
      var q = st.qs[st.idx];
      if (e.key === 'Enter') {
        e.preventDefault();
        if (st.done[st.idx]) next(); else check();
        return;
      }
      var n = parseInt(e.key, 10);
      if (n >= 1 && n <= q.options.length && !st.done[st.idx]) {
        var oi = st.order[st.idx][n - 1];
        var btn = el.querySelector('[data-oi="' + oi + '"]');
        if (btn) btn.click();
        var again = el.querySelector('[data-oi="' + oi + '"]');
        if (again) again.focus();
      }
    });
    if (!el.hasAttribute('tabindex')) el.setAttribute('tabindex', '-1');
    start(false);
  }

  /* --------------------------------------------- câu hỏi checkpoint (mentor) */
  function interviewList(el, items, opts) {
    opts = opts || {};
    if (!items || !items.length) { el.innerHTML = ''; return; }
    var h = '<div class="iv-list">';
    items.forEach(function (it, i) {
      h += '<div class="iv-card" data-tier="' + esc(it.tier) + '">';
      h += '<div class="iv-top"><span class="iv-n">Q' + (i + 1) + '</span>' + pill(it.tier) + '</div>';
      h += '<div class="iv-q">' + inl(it.q) + '</div>';
      if ((it.look && it.look.length) || it.followup || it.evidence) {
        h += '<details class="iv-look"><summary>' + ico('chevron-right', 'chev') + '<span>Câu trả lời tốt cần có…</span></summary><div class="details-body">';
        if (it.look && it.look.length) h += '<ul>' + it.look.map(function (x) { return '<li>' + inl(x) + '</li>'; }).join('') + '</ul>';
        if (it.followup) h += '<p class="iv-follow"><b>' + ico('search') + 'Hỏi đào sâu:</b> ' + inl(it.followup) + '</p>';
        if (it.evidence) h += '<p class="iv-evidence"><b>' + ico('paperclip') + 'Mentor xem:</b> ' + inl(it.evidence) + '</p>';
        h += '</div></details>';
      }
      h += '</div>';
    });
    h += '</div>';
    el.innerHTML = h;
  }

  /**
   * interviewPractice(el, pool, { onRate? })  — pool: [{ id, tier, q, look[], followup?, _module }]
   */
  function interviewPractice(el, pool) {
    var deck = shuffle(pool);
    var i = 0, timer = null, t0 = 0, revealed = false;

    var RATE = ['', ico('frown') + 'Chưa được', ico('meh') + 'Tạm', ico('smile') + 'Tốt'];

    function stopTimer() { if (timer) { clearInterval(timer); timer = null; } }
    function fmt(s) { var m = Math.floor(s / 60); s = s % 60; return m + ':' + (s < 10 ? '0' : '') + s; }

    function draw() {
      stopTimer();
      if (!deck.length) { el.innerHTML = '<div class="quiz-empty">Không có câu hỏi phù hợp bộ lọc.</div>'; return; }
      var it = deck[i % deck.length];
      var rated = L3.store ? L3.store.get().interview[it.id] : null;
      revealed = false;
      var h = '<div class="ivp">';
      h += '<div class="ivp-top">' + pill(it.tier) + '' +
        (it._module ? '<span class="quiz-mod">' + esc(it._module) + '</span>' : '') +
        '<span class="ivp-timer" title="Thời gian suy nghĩ + trả lời (gợi ý ≤ 2 phút)">' + ico('timer') + '<span>0:00</span></span></div>';
      h += '<div class="ivp-q">' + inl(it.q) + '</div>';
      h += '<p class="muted small">Hãy trả lời <b>thành tiếng</b> (hoặc viết nháp) theo khung 5 ý: khái niệm → định nghĩa → khi nào áp dụng → ví dụ → bạn đã áp dụng ở đâu trong mock project. Rồi mới bấm xem gợi ý.</p>';
      h += '<div class="ivp-look" hidden><ul>' + (it.look || []).map(function (x) { return '<li>' + inl(x) + '</li>'; }).join('') + '</ul>' +
        (it.followup ? '<p class="iv-follow"><b>' + ico('search') + 'Mentor có thể hỏi tiếp:</b> ' + inl(it.followup) + '</p>' : '') + '</div>';
      h += '<div class="quiz-actions">' +
        '<button type="button" class="btn" data-act="reveal">Xem ý chính</button>' +
        '<span class="ivp-rate"><span>Tự đánh giá</span>' +
        '<button type="button" class="btn sm" data-rate="3">' + RATE[3] + '</button>' +
        '<button type="button" class="btn sm" data-rate="2">' + RATE[2] + '</button>' +
        '<button type="button" class="btn sm" data-rate="1">' + RATE[1] + '</button></span>' +
        '<button type="button" class="btn primary" data-act="next">Câu khác' + ico('arrow-right') + '</button></div>';
      if (rated) h += '<p class="muted small">Lần trước bạn tự chấm: ' + RATE[rated.r] + '</p>';
      h += '</div>';
      el.innerHTML = h;
      t0 = Date.now();
      var tEl = el.querySelector('.ivp-timer');
      timer = setInterval(function () {
        if (!document.body.contains(tEl)) return stopTimer();
        var s = Math.round((Date.now() - t0) / 1000);
        tEl.lastChild.textContent = fmt(s);
        tEl.classList.toggle('over', s > 120);
      }, 1000);
    }

    el.addEventListener('click', function (e) {
      var t = e.target.closest('button');
      if (!t || !el.contains(t)) return;
      var it = deck[i % deck.length];
      if (t.getAttribute('data-act') === 'reveal') {
        var box = el.querySelector('.ivp-look');
        revealed = !revealed;
        if (box) box.hidden = !revealed;
        t.textContent = revealed ? 'Ẩn ý chính' : 'Xem ý chính';
      } else if (t.getAttribute('data-act') === 'next') {
        i++;
        if (i % deck.length === 0) deck = shuffle(deck);
        draw();
      } else if (t.hasAttribute('data-rate')) {
        if (L3.store) L3.store.rateInterview(it.id, +t.getAttribute('data-rate'));
        el.querySelectorAll('[data-rate]').forEach(function (b) { b.classList.toggle('on', b === t); });
      }
    });
    draw();
    return { stop: stopTimer };
  }

  L3.quiz = { mount: mount, interviewList: interviewList, interviewPractice: interviewPractice, shuffle: shuffle, READY: READY };
})(typeof globalThis !== 'undefined' ? globalThis : this);
