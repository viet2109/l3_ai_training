/*!
 * L3+ Companion — lưu tiến độ học trên trình duyệt (localStorage).
 * Không gửi dữ liệu đi đâu. Có thể xuất/nhập JSON để chuyển máy.
 */
(function (root) {
  'use strict';
  var L3 = (root.L3 = root.L3 || {});
  var KEY = 'l3c.v1';
  var memory = null; // dự phòng khi localStorage bị chặn
  var state = null;
  var listeners = [];

  function readRaw() {
    try {
      return root.localStorage ? root.localStorage.getItem(KEY) : memory;
    } catch (e) {
      return memory;
    }
  }

  function writeRaw(v) {
    memory = v;
    try {
      if (root.localStorage) root.localStorage.setItem(KEY, v);
    } catch (e) { /* bỏ qua: chế độ riêng tư / sandbox */ }
  }

  function normalize(s) {
    s = s && typeof s === 'object' ? s : {};
    s.v = 1;
    s.checks = s.checks || {};
    s.quiz = s.quiz || {};
    s.profile = s.profile || {};
    s.interview = s.interview || {};
    s.visits = s.visits || {};
    s.prefs = s.prefs || {};
    return s;
  }

  function get() {
    if (!state) {
      try {
        state = normalize(JSON.parse(readRaw() || '{}'));
      } catch (e) {
        state = normalize({});
      }
    }
    return state;
  }

  function save() {
    writeRaw(JSON.stringify(get()));
    listeners.slice().forEach(function (f) {
      try { f(state); } catch (e) { /* ignore */ }
    });
  }

  var store = {
    get: get,
    save: save,
    on: function (f) {
      listeners.push(f);
      return function () { listeners = listeners.filter(function (x) { return x !== f; }); };
    },
    isChecked: function (key) { return !!get().checks[key]; },
    setCheck: function (key, on) {
      var s = get();
      if (on) s.checks[key] = Date.now();
      else delete s.checks[key];
      save();
    },
    quiz: function (id) { return get().quiz[id] || null; },
    saveQuiz: function (id, r) {
      // r = { correct, total, mustCorrect, mustTotal }
      var s = get();
      var cur = s.quiz[id] || { attempts: 0 };
      var pct = r.total ? r.correct / r.total : 0;
      var mustPct = r.mustTotal ? r.mustCorrect / r.mustTotal : pct;
      cur.attempts = (cur.attempts || 0) + 1;
      cur.last = { pct: pct, mustPct: mustPct, correct: r.correct, total: r.total, ts: Date.now() };
      if (!cur.best || pct > cur.best.pct || (pct === cur.best.pct && mustPct > cur.best.mustPct)) cur.best = cur.last;
      if (!cur.bestMust || mustPct > cur.bestMust) cur.bestMust = mustPct;
      s.quiz[id] = cur;
      save();
      return cur;
    },
    rateInterview: function (qid, rating) {
      var s = get();
      s.interview[qid] = { r: rating, ts: Date.now() };
      save();
    },
    visit: function (route) {
      var s = get();
      s.visits[route] = Date.now();
      s.lastRoute = route;
      save();
    },
    profile: function () { return get().profile; },
    setProfile: function (p) {
      var s = get();
      Object.keys(p).forEach(function (k) { s.profile[k] = p[k]; });
      save();
    },
    pref: function (k, v) {
      var s = get();
      if (arguments.length === 1) return s.prefs[k];
      s.prefs[k] = v;
      save();
      return v;
    },
    exportJSON: function () { return JSON.stringify(get(), null, 2); },
    importJSON: function (text) {
      var data = JSON.parse(text);
      if (!data || typeof data !== 'object' || !data.checks) throw new Error('File không đúng định dạng tiến độ L3+ Companion');
      state = normalize(data);
      save();
    },
    reset: function () {
      state = normalize({ prefs: get().prefs });
      save();
    }
  };

  L3.store = store;
})(typeof globalThis !== 'undefined' ? globalThis : this);
