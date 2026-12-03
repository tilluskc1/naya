/* Naya module screen: performance. Registers with NayaApp.register; loads after app/screens.js.
   Tabs: Overview, Reviews, Goals, 1:1s, Calibration (#performance-<tab>); a review page per person (#performance-review-<id>).
   All state lives in api.ms (UI) or D.perf (data, app/modules/performance.data.js). Library widgets are mounted again after
   every render in after(); the ones that keep their own lists (checklist, comments) are handed the arrays from D.perf. */
(function () {
  'use strict';
  var D = window.NayaData, P = D.perf;
  if (!P || !window.NayaApp) return;
  var TABS = [['overview', 'Overview'], ['reviews', 'Reviews'], ['goals', 'Goals'], ['ones', '1:1s'], ['calibration', 'Calibration']];
  var TAB_IDS = TABS.map(function (t) { return t[0]; });
  /* the signed-in person: Aarav (HR) by default, or the manager writing their own report's review from My space */
  var me = function () { return D.viewer ? D.viewer().id : 'aarav'; };
  var HR = ['aarav', 'siddharth-banerjee', 'meera-das', 'gaurav-bhat', 'abhishek-qureshi'];
  var EDS = {}; /* NayaEditor instances on the open review page, by question id */
  var person = function (id) { return D.person[id]; };
  var first = function (p) { return p.name.split(' ')[0]; };
  var plural = function (n, one, many) { return n + ' ' + (n === 1 ? one : many); };
  var ratingWord = function (n) { return n ? P.RATINGS[n - 1][1] : ''; };
  var lc = function (s) { return s.charAt(0).toLowerCase() + s.slice(1); };
  var poss = function (p) { return p.name + '’s'; };

  /* ---------- small shared pieces ---------- */
  function sbadge(api, s) { return api.badge(s.word, s.tone); }
  function kpi(api, label, value, sub) { return '<div class="n-kpi"><span class="n-kpi__label">' + api.esc(label) + '</span><span class="n-kpi__value">' + api.esc(value) + '</span>' + (sub ? '<span class="n-kpi__delta">' + api.esc(sub) + '</span>' : '') + '</div>'; }
  function chartFig(api, key, title, sub, foot) {
    return '<figure class="n-chart" data-pchart="' + key + '"><div class="n-chart__head"><div><h3>' + api.esc(title) + '</h3><p>' + api.esc(sub) + '</p></div><div class="n-seg" data-view role="group" aria-label="Show ' + api.esc(lc(title)) + ' as"><button type="button" data-v="chart" aria-pressed="true">Chart</button><button type="button" data-v="table" aria-pressed="false">Table</button></div></div><div class="n-chart__plot"></div><div data-legend></div>' + (foot || '') + '</figure>';
  }
  /* plain sentence from a refused data call; data codes such as 'changed' get the fallback */
  function why(u, fb) { var m = u && (u.message || u.error); return typeof m === 'string' && /\s/.test(m) ? m : fb; }
  function hidden(api, id, viewer) { return !P.ratingVisibleTo(id, viewer || me()); }
  var RULE = 'Each person sees their final rating only when results are shared on ' + P.day(P.cycle.shareOn) + '.';
  function rule(api) { return '<p class="n-note">' + api.icon('lock', 'ic--sm') + '<span><b>Ratings are private until ' + P.day(P.cycle.shareOn) + '.</b> ' + RULE.replace(/^Each/, 'Each') + ' Managers and HR see them before then; Naya never picks or submits a rating.</span></p>'; }
  function personBtn(api, p, go) { return '<button type="button" class="n-tb__person" data-go="' + (go || 'person-' + p.id) + '">' + api.avatar(p, 'n-avatar--sm') + '<span>' + api.esc(p.name) + '</span></button>'; }
  function daysTo(api, k) { return Math.round((api.toD(k) - api.toD(D.today)) / 864e5); }
  function dueText(api, k) { var n = daysTo(api, k); return P.day(k) + (n > 1 ? ', in ' + n + ' days' : n === 1 ? ', tomorrow' : n === 0 ? ', today' : ', ' + plural(-n, 'day', 'days') + ' late'); }
  function goTab(api, tab, focusSel) { api.ms.tab = tab; api.ms.dialog = null; if (api.st.route !== 'performance-' + tab) api.go('performance-' + tab); else api.render(); if (focusSel) api.refocus(focusSel); }

  /* api.field() drops required, hint and error on textareas, so textareas are built here */
  function area(api, name, label, value, x) {
    x = x || {}; var esc = api.esc, fid = 'pf-f-' + name + '-' + api.uid, desc = [x.hint ? fid + '-h' : '', x.error ? fid + '-e' : ''].filter(Boolean).join(' ');
    return '<div class="n-field"><label class="n-label" for="' + fid + '">' + esc(label) + (x.required ? ' <span aria-hidden="true">*</span>' : '') + '</label><textarea class="n-input n-textarea" id="' + fid + '" name="' + name + '" rows="3"' + (x.required ? ' aria-required="true"' : '') + (x.error ? ' aria-invalid="true"' : '') + (desc ? ' aria-describedby="' + desc + '"' : '') + '>' + esc(value || '') + '</textarea>' +
      (x.hint ? '<p class="n-hint" id="' + fid + '-h">' + esc(x.hint) + '</p>' : '') + (x.error ? '<p class="n-error" id="' + fid + '-e">' + api.icon('alert', 'ic--sm') + esc(x.error) + '</p>' : '') + '</div>';
  }

  /* ---------- Overview ---------- */
  function stageStrip(api) {
    var cur = P.cycle.stage(), stIds = P.cycle.stages.map(function (s) { return s.id; }), ci = stIds.indexOf(cur);
    var dates = function (s) { return s.from === s.to ? P.day(s.from) : P.day(s.from).replace(/^\w+ /, '') + ' to ' + P.day(s.to).replace(/^\w+ /, ''); };
    return '<ol class="n-stepper pf-steps" style="--n:4" aria-label="Review cycle stages">' + P.cycle.stages.map(function (s, i) {
      return '<li' + (i < ci ? ' class="is-done"' : i === ci ? ' class="is-current" aria-current="step"' : '') + '><b>' + api.esc(s.name) + '</b>' + api.esc(dates(s)) + (i < ci ? ' · Ended' : i === ci ? ' · Now' : '') + '</li>';
    }).join('') + '</ol>';
  }
  function attention(api) {
    var c = P.counts(), items = [], esc = api.esc;
    var late = P.list().filter(function (r) { return P.inCycle(r) && r.self.state !== 'submitted' && D.today > P.cycle.selfDue; });
    if (late.length) items.push(['view', 'reviews:overdue', plural(late.length, 'self review is', 'self reviews are') + ' overdue', 'Due ' + P.day(P.cycle.selfDue) + ' · ' + late.map(function (r) { return person(r.person).name; }).join(', '), 'Overdue', 'danger']);
    P.toRemind().forEach(function (g) {
      items.push(['view', 'reviews:open:' + g.manager.id, g.manager.name + ': ' + plural(g.reviews.length, 'manager review', 'manager reviews') + ' open', g.reviews.map(function (r) { return person(r.person).name; }).join(', ') + ' · due ' + P.day(P.cycle.managerDue), g.reminded ? 'Reminded' : 'Open', g.reminded ? 'info' : 'warning']);
    });
    var back = P.list().filter(function (r) { return P.inCycle(r) && r.mgr.state === 'sentback'; });
    back.forEach(function (r) { items.push(['go', 'performance-review-' + r.person, poss(person(r.person)) + ' review was sent back', 'Waiting on ' + person(r.managerId).name + ' · ' + (r.mgr.backNote || ''), 'Sent back', 'warning']); });
    var gap = P.list().filter(function (r) { return P.ready(r) && r.self.overall && Math.abs(r.self.overall - r.mgr.overall) >= 1 && r.self.overall - r.mgr.overall >= 1; });
    if (gap.length) items.push(['view', 'reviews:gap', plural(gap.length, 'person rated themselves', 'people rated themselves') + ' above their manager', 'Worth a look before calibration on ' + P.day(P.cycle.calStart), 'Check', 'info']);
    var closable = P.calDepts().filter(function (d) { return P.canClose(d).ok; });
    if (closable.length) items.push(['cal', closable[0], closable.join(' and ') + (closable.length === 1 ? ' is' : ' are') + ' ready for calibration', 'Every manager review is in', 'Ready', 'success']);
    if (c.goalsAtRisk) items.push(['tab', 'goals', plural(c.goalsAtRisk, 'goal is', 'goals are') + ' at risk or off track', 'Q4 2026 goals · last check-ins this month', 'At risk', 'warning']);
    if (!items.length) return api.nEmpty('Nothing needs you', 'Every review is in and no goal is at risk.');
    return '<ul class="n-entries">' + items.map(function (x) {
      var attr = x[0] === 'go' ? 'data-go="' + x[1] + '"' : 'data-mact="' + x[0] + '" data-v="' + esc(x[1]) + '"';
      return '<li><button type="button" class="n-entry n-entry--2" ' + attr + '><span class="n-entry__t">' + esc(x[2]) + '<small class="n-entry__s">' + esc(x[3]) + '</small></span>' + api.badge(x[4], x[5]) + '</button></li>';
    }).join('') + '</ul>';
  }
  function nudgeSlot(api) {
    var c = P.counts(), rem = P.toRemind().filter(function (g) { return !g.reminded; });
    if (!rem.length) return '';
    return '<div class="pf-nudge" data-pf-nudge></div>';
  }
  function nudgeCfg(api) {
    var rem = P.toRemind().filter(function (g) { return !g.reminded; }), n = rem.reduce(function (a, g) { return a + g.reviews.length; }, 0);
    return { from: 'Naya noticed', title: plural(n, 'manager review is', 'manager reviews are') + ' due ' + P.day(P.cycle.managerDue) + '. Remind the ' + plural(rem.length, 'manager', 'managers') + '?', due: dueText(api, P.cycle.managerDue),
      consequence: 'Calibration on ' + P.day(P.cycle.calStart) + ' starts without ' + (n === 1 ? 'this person' : 'these ' + n + ' people'), action: 'Review the reminders',
      laterText: 'Hidden until tomorrow, 9 am.', state: api.ms.nudge === 'later' ? 'later' : 'open',
      onAction: function () { openDialog(api, 'remind', '[data-pf-nudge] [data-na="act"]'); },
      onChange: function (state) { api.ms.nudge = state; } };
  }
  function overview(api) {
    var c = P.counts(), esc = api.esc;
    var stage = '<section class="n-plate pf-cycle" aria-labelledby="pf-cy-' + api.uid + '"><div class="pf-cycle__top"><h2 class="psec__h" id="pf-cy-' + api.uid + '">' + esc(P.cycle.name) + '</h2>' + api.badge('Manager reviews', 'info') + '</div>' + stageStrip(api) +
      '<p class="pf-cycle__now">Today is ' + esc(P.day(D.today)) + '. Manager reviews are due <b>' + esc(dueText(api, P.cycle.managerDue)) + '</b>. Calibration runs ' + esc(P.day(P.cycle.calStart)) + ' to ' + esc(P.day(P.cycle.calEnd)) + '; results are shared ' + esc(P.day(P.cycle.shareOn)) + '.</p>' +
      '<p class="pf-cycle__p n-muted">' + plural(c.inCycle, 'person is', 'people are') + ' in this cycle. ' + c.tooNew + ' joined in November and are too new to review; the chief executive is reviewed by the board.</p></section>';
    var kpis = '<div class="n-kpis">' + kpi(api, 'Self reviews done', c.selfDone + ' of ' + c.inCycle, c.selfLate ? c.selfLate + ' still open' : 'All in') + kpi(api, 'Manager reviews done', c.managerDone + ' of ' + c.inCycle, c.managerOpen ? c.managerOpen + ' due ' + c.dueLabel : 'All in') +
      kpi(api, 'Overdue', String(c.overdue), c.overdue ? 'Self reviews due ' + P.day(P.cycle.selfDue) : 'Nothing late') + kpi(api, 'Ready for calibration', String(c.ready), 'Manager review submitted') + '</div>';
    var chart = chartFig(api, 'dist', 'Ratings so far', 'Manager ratings for ' + plural(c.ready, 'person', 'people') + ' against the company guideline');
    var log = P.log.slice(0, 5);
    var act = log.length ? '<section class="n-plate" aria-labelledby="pf-act-' + api.uid + '"><h2 class="psec__h" id="pf-act-' + api.uid + '">Recent activity</h2><ol class="n-timeline">' + log.map(function (e) { return '<li class="is-done"><span class="n-tl-dot" aria-hidden="true">' + api.icon('check', 'ic--sm') + '</span><span><b>' + esc(e.who + ' ' + e.what) + '</b>' + (e.reason ? '<small>' + esc(e.reason) + '</small>' : '') + '</span><span class="n-r">' + esc(e.when) + '</span></li>'; }).join('') + '</ol></section>' : '';
    return kpis + '<div class="cols"><div class="col-main">' + stage + chart + '</div><div class="col-side">' + nudgeSlot(api) +
      '<section class="n-plate" aria-labelledby="pf-att-' + api.uid + '"><h2 class="psec__h" id="pf-att-' + api.uid + '">Needs your attention</h2>' + attention(api) + '</section>' + act + '</div></div>';
  }

  /* ---------- Reviews table ---------- */
  function reviewsTable(api) {
    var ms = api.ms, esc = api.esc, key = 'perfReviews';
    var rating = function (r) { if (!P.ready(r)) return null; return hidden(api, r.person) ? null : P.finalRating(r); };
    var cfg = {
      label: 'Reviews, H2 2026', rowHeader: true, sort: 'name', size: 50, rows: P.list(), rowId: function (r) { return r.id; },
      views: [['all', 'In this cycle', P.inCycle], ['overdue', 'Overdue', P.overdue], ['ready', 'Ready for calibration', P.ready], ['open', 'Manager review open', function (r) { return P.inCycle(r) && !P.ready(r); }],
        ['gap', 'Rated above their manager', function (r) { return P.ready(r) && r.self.overall && r.self.overall > r.mgr.overall; }], ['out', 'Not in this cycle', function (r) { return !P.inCycle(r); }]],
      cols: [
        { k: 'name', label: 'Person', fixed: true, get: function (r) { return person(r.person).name; }, fmt: function (r) { return personBtn(api, person(r.person), 'performance-review-' + r.person); } },
        { k: 'department', label: 'Department', filter: true, get: function (r) { return person(r.person).department; } },
        { k: 'manager', label: 'Manager', filter: true, get: function (r) { return r.managerId ? person(r.managerId).name : 'No manager'; } },
        { k: 'self', label: 'Self review', filter: true, get: function (r) { return P.selfStatus(r).word; }, fmt: function (r) { return sbadge(api, P.selfStatus(r)); } },
        { k: 'mgr', label: 'Manager review', filter: true, get: function (r) { return P.mgrStatus(r).word; }, fmt: function (r) { return sbadge(api, P.mgrStatus(r)); } },
        { k: 'rating', label: 'Rating', get: function (r) { var v = rating(r); return v == null ? 0 : v; }, csv: function (r) { var v = rating(r); return v == null ? '' : v; },
          fmt: function (r) { if (P.ready(r) && hidden(api, r.person)) return '<span class="n-muted">Hidden until ' + esc(P.day(P.cycle.shareOn)) + '</span>'; var v = rating(r); return v == null ? '<span class="n-muted">Not rated</span>' : '<b>' + v + '</b> <span class="n-muted">' + esc(ratingWord(v)) + '</span>'; } },
        { k: 'due', label: 'Due', get: function (r) { return P.dueOf(r) || '9999'; }, csv: function (r) { return P.dueOf(r) ? P.day(P.dueOf(r)) : ''; }, find: function (r) { return P.dueOf(r) ? P.day(P.dueOf(r)) : ''; },
          fmt: function (r) { var d = P.dueOf(r); if (!d) return P.inCycle(r) ? '<span class="n-muted">Done</span>' : ''; return esc(P.day(d)) + (d < D.today ? ' ' + api.badge('Late', 'danger') : ''); } }
      ]
    };
    if (ms.view) { var t = api.st.tb[key] || (api.st.tb[key] = window.NayaTable.state(cfg)); t.view = ms.view; t.page = 0; t.q = ''; t.f = {}; if (ms.viewMgr) t.f.manager = person(ms.viewMgr).name; if (ms.viewDept) t.f.department = ms.viewDept; ms.view = ms.viewMgr = ms.viewDept = null; }
    return '<p class="pf-lede">Every person at Meridian India, with where their review stands. Open a person to read and complete their review.</p>' + api.table(key, cfg) + rule(api);
  }

  /* ---------- the review page ---------- */
  function formData(api, id) {
    var r = P.reviewOf(id), d = api.ms.form[id];
    return d || { ratings: JSON.parse(JSON.stringify(r.mgr.ratings)), na: JSON.parse(JSON.stringify(r.mgr.na)), comments: JSON.parse(JSON.stringify(r.mgr.comments || {})), answers: JSON.parse(JSON.stringify(r.mgr.answers)), overall: r.mgr.overall, summary: r.mgr.summary || '' };
  }
  function grab(api, id) {
    var f = api.root.querySelector('form[data-mform="review"]'); if (!f) return api.ms.form[id] || null;
    var d = { ratings: {}, na: {}, comments: {}, answers: {}, overall: null, summary: '' };
    P.COMPETENCIES.forEach(function (c) {
      var x = f.querySelector('input[name="r-' + c.id + '"]:checked'), na = f.querySelector('input[name="na-' + c.id + '"]'), cm = f.querySelector('[name="c-' + c.id + '"]');
      if (na && na.checked) d.na[c.id] = true; else if (x) d.ratings[c.id] = +x.value;
      if (cm && cm.value.trim()) d.comments[c.id] = cm.value.trim();
    });
    P.QUESTIONS.forEach(function (q) { d.answers[q.id] = EDS[q.id] ? EDS[q.id].getHTML() : (formData(api, id).answers[q.id] || ''); });
    var o = f.querySelector('input[name="overall"]:checked'); d.overall = o ? +o.value : null;
    d.summary = f.elements.summary ? f.elements.summary.value : '';
    api.ms.form[id] = d; return d;
  }
  function ratingField(api, r, c, d, err) {
    var esc = api.esc, fid = 'pf-r-' + c.id + '-' + api.uid, na = !!d.na[c.id], v = d.ratings[c.id], self = P.selfView(r.person, me()), sv = self.na[c.id] ? 'Not applicable' : self.ratings[c.id];
    var opts = [1, 2, 3, 4, 5].map(function (n) { return '<label class="n-rating__opt"><input type="radio" name="r-' + c.id + '" value="' + n + '"' + (v === n && !na ? ' checked' : '') + (na ? ' disabled' : '') + '><span>' + n + '</span>' + (n === 1 ? '<span class="sr">, well below expectations</span>' : n === 5 ? '<span class="sr">, well above expectations</span>' : '') + '</label>'; }).join('');
    return '<fieldset class="n-rating' + (err ? ' is-error' : '') + (na ? ' is-na' : '') + '" id="' + fid + '" aria-describedby="' + fid + '-h"><legend>' + esc(c.name) + '</legend>' +
      '<p class="n-hint" id="' + fid + '-h">' + esc(c.behaviours.join('. ')) + '.' + (sv ? ' ' + esc(first(person(r.person))) + ' rated ' + (sv === 'Not applicable' ? 'this not applicable' : 'this ' + sv) + ' in the self review.' : '') + '</p>' +
      '<div class="n-rating__track"><div class="n-rating__scale">' + opts + '</div><div class="n-rating__ends" aria-hidden="true"><span>Well below</span><span>Well above</span></div></div>' +
      '<p class="n-error" data-rating-error' + (err ? '' : ' hidden') + '>' + api.icon('alert', 'ic--sm') + esc(err || 'Pick a score, or mark it Not applicable.') + '</p>' +
      '<label class="n-check n-rating__na"><input type="checkbox" data-na name="na-' + c.id + '"' + (na ? ' checked' : '') + '>Not applicable this cycle</label>' +
      '<div class="n-field n-rating__comment"><label class="n-label" for="' + fid + '-c">Comment <span class="n-opt">(optional)</span></label><textarea class="n-textarea" id="' + fid + '-c" name="c-' + c.id + '" rows="2">' + esc(d.comments[c.id] || '') + '</textarea></div></fieldset>';
  }
  function readRating(api, label, v, na, who, comment) {
    var esc = api.esc;
    if (na) return '<div class="n-rating n-rating--read"><span class="n-rating__name">' + esc(label) + '</span><b>Not applicable</b><small>' + esc(who) + '</small></div>';
    if (!v) return '<div class="n-rating n-rating--read"><span class="n-rating__name">' + esc(label) + '</span><b>Not rated</b><small>' + esc(who) + '</small></div>';
    return '<div class="n-rating n-rating--read"><span class="n-rating__name">' + esc(label) + '</span><span class="n-rating__pips" aria-hidden="true">' + [1, 2, 3, 4, 5].map(function (n) { return '<i' + (n <= v ? ' class="is-on"' : '') + '></i>'; }).join('') + '</span><b>' + v + ' of 5</b><span>' + esc(ratingWord(v)) + '</span><small>' + esc(who) + (comment ? ' · “' + esc(comment) + '”' : '') + '</small></div>';
  }
  function compare(api, r) {
    var esc = api.esc, p = person(r.person), m = person(r.managerId), side = api.ms.side || 'a', self = P.selfView(r.person, me());
    /* an unsubmitted self review shows its status only: its draft belongs to its author (D.perf.selfView) */
    var selfState = function () { return self.visible ? (self.state === 'submitted' ? 'Submitted ' + P.day(self.at) : 'Draft, not submitted') : 'Self review not submitted, due ' + P.day(self.due); };
    var who = function (q, col) { var s = r.mgr, w = col === 'a' ? p : m; return '<div class="n-compare__who" data-col="' + col + '">' + api.avatar(w, '') + '<span><b>' + (col === 'a' ? 'Self review · ' : 'Manager review · ') + esc(w.name) + '</b><small>' + esc(col === 'a' ? selfState() : s.state === 'submitted' ? 'Submitted ' + P.day(s.at) : s.state === 'draft' ? 'Draft, not submitted' : s.state === 'sentback' ? 'Sent back to ' + first(m) : 'Not started') + '</small></span></div>'; };
    var ans = function (s, col, q) { var t = s.answers[q.id], empty = !String(t || '').replace(/<[^>]*>/g, '').trim(), shut = col === 'a' && !self.visible; return '<div class="n-compare__a' + (empty ? ' n-compare__a--empty' : '') + '" data-col="' + col + '"><span class="sr">' + esc((col === 'a' ? p : m).name) + ', ' + (col === 'a' ? 'self review' : 'manager review') + ':</span>' + (shut ? '<p>Not submitted.</p>' : empty ? '<p>Not answered yet.</p>' : window.NayaEditor.sanitize(t)) + '</div>'; };
    var ov = function (s, col) { var hid = hidden(api, r.person) && col === 'b'; return '<div class="n-compare__a' + (s.overall ? '' : ' n-compare__a--empty') + '" data-col="' + col + '">' + (col === 'a' && !self.visible ? '<p>Not submitted.</p>' : hid ? '<p>Hidden until ' + esc(P.day(P.cycle.shareOn)) + '.</p>' : s.overall ? '<span class="n-compare__rate"><b>' + s.overall + '</b>of 5 · ' + esc(ratingWord(s.overall)) + '</span>' : '<p>Not rated yet.</p>') + '</div>'; };
    var diff = self.overall && r.mgr.overall && !hidden(api, r.person) ? Math.abs(self.overall - r.mgr.overall) : null;
    return '<section class="n-compare n-compare--text" data-side="' + side + '" aria-label="Self review and manager review, ' + esc(p.name) + ', H2 2026">' +
      '<div class="n-compare__switch n-seg" role="group" aria-label="Show answers from"><button type="button" data-side="a" data-mact="side" data-v="a" aria-pressed="' + (side === 'a') + '">Self review</button><button type="button" data-side="b" data-mact="side" data-v="b" aria-pressed="' + (side === 'b') + '">Manager review</button></div>' +
      '<div class="n-compare__head">' + who(null, 'a') + who(null, 'b') + '</div>' +
      '<div class="n-compare__row"><h4 class="n-compare__q">Overall rating ' + (diff == null ? '' : diff === 0 ? api.badge('Ratings match', 'success') : api.badge('Ratings differ by ' + diff, 'warning')) + '</h4>' + ov(self, 'a') + ov(r.mgr, 'b') + '</div>' +
      P.QUESTIONS.map(function (q) { return '<div class="n-compare__row"><h4 class="n-compare__q">' + esc(q.q) + '</h4>' + ans(self, 'a', q) + ans(r.mgr, 'b', q) + '</div>'; }).join('') + '</section>';
  }
  function facts(api, r) {
    var esc = api.esc, p = person(r.person), m = r.managerId && person(r.managerId), g = P.goalsOf(p.id).filter(function (x) { return x.level === 'person'; });
    var b = P.boxOf(r), one = m ? P.oneOnOne(m.id, p.id) : null, last = one && one.notes[0];
    return '<dl class="n-dl">' + '<div><dt>Position</dt><dd>' + esc(p.position) + '</dd></div><div><dt>Department</dt><dd>' + esc(p.department) + ', ' + esc(p.location) + '</dd></div>' +
      (m ? '<div><dt>Manager</dt><dd><button type="button" class="linkbtn" data-go="person-' + m.id + '">' + esc(m.name) + '</button></dd></div>' : '') + '<div><dt>Started</dt><dd>' + esc(P.day(p.start)) + ' ' + esc(p.start.slice(0, 4)) + '</dd></div></dl>' +
      '<h3>Q4 goals</h3>' + (g.length ? g.map(function (x) { var tone = x.status === 'risk' ? 'warning' : x.status === 'off' ? 'danger' : x.status === 'done' ? 'success' : ''; return '<div class="n-progress"><div class="n-progress__top"><span>' + esc(x.title) + '</span><b>' + (x.progress || 0) + '%</b></div><div class="n-bar' + (tone === 'danger' ? ' n-bar--danger' : tone === 'success' ? ' n-bar--success' : '') + '"><i style="width:' + (x.progress || 0) + '%"></i></div>' + (tone === 'warning' || tone === 'danger' ? '<p>' + api.badge(tone === 'warning' ? 'At risk' : 'Off track', tone) + '</p>' : '') + '</div>'; }).join('') : '<p class="n-muted">No goals this quarter.</p>') +
      '<h3>Last 1:1</h3>' + (last ? '<p>' + esc(P.day(last.date)) + ': ' + esc(last.text) + '</p>' : '<p class="n-muted">No 1:1 notes yet.</p>') +
      (b ? '<h3>Calibration</h3><p>' + esc(P.BOX[b.perf + '-' + b.pot]) + (r.box ? ', moved in calibration' : ', from the manager rating') + '. ' + esc(p.department) + ' calibration is ' + (P.calClosed(r) ? 'closed' : 'open') + '.</p>' : '') +
      '<div class="pf-dock__acts"><button type="button" class="n-btn n-btn--secondary" data-go="person-' + p.id + '">Open profile</button></div>';
  }
  function reviewForm(api, r) {
    var esc = api.esc, p = person(r.person), m = person(r.managerId), d = formData(api, r.person), errs = api.ms.errs || {}, own = r.managerId === me();
    var hid = hidden(api, r.person);
    return '<form class="n-plate pf-form" data-mform="review" novalidate aria-labelledby="pf-mf-' + api.uid + '">' +
      '<div class="pf-form__top"><h2 class="psec__h" id="pf-mf-' + api.uid + '">Manager review by ' + esc(m.name) + '</h2>' + sbadge(api, P.mgrStatus(r)) + '</div>' +
      (own ? '' : '<p class="n-note">' + api.icon('user', 'ic--sm') + '<span>' + esc(first(m)) + ' writes this review. As HR you can finish a draft for them; it is logged as <b>' + esc(D.me.name) + ' for ' + esc(m.name) + '</b>.</span></p>') +
      (r.mgr.state === 'sentback' ? '<div class="n-alert n-alert--warning">' + api.icon('alert', 'ic--sm') + '<div><b>Sent back to ' + esc(first(m)) + '.</b> ' + esc(r.mgr.backNote || '') + '</div></div>' : '') +
      '<h3 class="pf-sub">Competencies</h3><div class="pf-ratings">' + P.COMPETENCIES.map(function (c) { return ratingField(api, r, c, d, errs[c.id]); }).join('') + '</div>' +
      '<h3 class="pf-sub">Written answers</h3>' + P.QUESTIONS.map(function (q) { return '<div class="n-field"><span class="n-label" id="pf-q-' + q.id + '-' + api.uid + '-l">' + esc(q.q) + (q.required ? ' <span class="n-req" aria-hidden="true">*</span>' : ' <span class="n-opt">(optional)</span>') + '</span><div id="pf-q-' + q.id + '-' + api.uid + '" data-pf-ed="' + q.id + '"></div></div>'; }).join('') +
      '<div class="n-field"><label class="n-label" for="pf-sum-' + api.uid + '">Summary for ' + esc(first(p)) + ' <span class="n-opt">(optional)</span></label><textarea class="n-textarea" id="pf-sum-' + api.uid + '" name="summary" rows="3" aria-describedby="pf-sum-h-' + api.uid + '">' + esc(d.summary || '') + '</textarea><p class="n-hint" id="pf-sum-h-' + api.uid + '">' + esc(first(p)) + ' reads this with the rating on ' + esc(P.day(P.cycle.shareOn)) + '.' + (P.draftSummary(r.person) ? ' Naya can draft it from the written answers; you choose what goes in.' : '') + '</p>' +
        (P.draftSummary(r.person) ? '<div class="pf-naya-open"><button type="button" class="n-btn n-btn--secondary" data-mact="nayadraft" aria-haspopup="dialog">Draft the summary with Naya</button></div>' : '') + '</div>' +
      '<fieldset class="n-rating n-rating--desc' + (errs.overall ? ' is-error' : '') + '" id="pf-ov-' + api.uid + '" aria-describedby="pf-ov-h-' + api.uid + '"><legend>Overall rating for ' + esc(p.name) + ' <span class="n-req" aria-hidden="true">*</span></legend>' +
      '<p class="n-hint" id="pf-ov-h-' + api.uid + '">' + (hid ? 'You can set it, but you won’t see your own final rating after calibration until ' + esc(P.day(P.cycle.shareOn)) + '.' : esc(first(p)) + ' can’t see this rating until results are shared on ' + esc(P.day(P.cycle.shareOn)) + '. Calibration can change it.') + (P.selfView(r.person, me()).overall ? ' Self rating: ' + r.self.overall + ', ' + esc(lc(ratingWord(r.self.overall))) + '.' : '') + '</p>' +
      '<div class="n-rating__track"><div class="n-rating__scale">' + P.RATINGS.map(function (x) { return '<label class="n-rating__opt"><input type="radio" name="overall" value="' + x[0] + '"' + (d.overall === x[0] ? ' checked' : '') + '><b>' + x[0] + '</b><span>' + esc(x[1]) + '</span></label>'; }).join('') + '</div></div>' +
      '<p class="n-error" data-rating-error' + (errs.overall ? '' : ' hidden') + '>' + api.icon('alert', 'ic--sm') + esc(errs.overall || '') + '</p></fieldset>' +
      '<div class="n-form-foot pf-form__foot"><button type="button" class="n-btn n-btn--secondary" data-mact="savedraft">Save draft</button><button type="submit" class="n-btn n-btn--primary">Submit review</button></div></form>';
  }
  function reviewRead(api, r) {
    var esc = api.esc, p = person(r.person), m = person(r.managerId), hid = hidden(api, r.person), closed = P.calClosed(r);
    var who = (r.mgr.by || m.name) + ' · submitted ' + P.day(r.mgr.at);
    var acts = closed ? '<p class="n-note">' + api.icon('lock', 'ic--sm') + '<span><b>Final.</b> ' + esc(p.department) + ' calibration closed ' + esc(P.depts[p.department].closedAt) + '. The rating is shared with ' + esc(first(p)) + ' on ' + esc(P.day(P.cycle.shareOn)) + '.</span></p>'
      : D.persona && D.persona !== 'hr' ? '<p class="n-note">' + api.icon('info', 'ic--sm') + '<span>Submitted and in ' + esc(p.department) + ' calibration. To change it, ask HR to reopen it; they can until calibration closes.</span></p>'
      : '<div class="n-btn-group"><button type="button" class="n-btn n-btn--secondary" data-mact="dlg" data-v="sendback" aria-haspopup="dialog">Send back to ' + esc(first(m)) + '</button><button type="button" class="n-btn n-btn--ghost" data-mact="dlg" data-v="reopen" aria-haspopup="dialog">Reopen review</button></div><p class="n-hint">HR can reopen or send back a submitted review until ' + esc(p.department) + ' calibration closes.</p>';
    return '<section class="n-plate pf-form" aria-labelledby="pf-mr-' + api.uid + '"><div class="pf-form__top"><h2 class="psec__h" id="pf-mr-' + api.uid + '">Manager review by ' + esc(m.name) + '</h2>' + sbadge(api, P.mgrStatus(r)) + '</div>' +
      '<h3 class="pf-sub">Competencies</h3><div class="n-stack pf-read">' + P.COMPETENCIES.map(function (c) { return readRating(api, c.name, hid ? null : r.mgr.ratings[c.id], r.mgr.na[c.id], hid ? 'Hidden until ' + P.day(P.cycle.shareOn) : who, hid ? '' : (r.mgr.comments || {})[c.id]); }).join('') + '</div>' +
      (r.mgr.summary ? '<h3 class="pf-sub">Summary for ' + esc(first(p)) + '</h3><p class="pf-sum">' + esc(r.mgr.summary) + '</p>' : '') +
      '<h3 class="pf-sub">Overall rating</h3>' + (hid ? '<p class="n-note">' + api.icon('lock', 'ic--sm') + '<span>Your own rating stays hidden until results are shared on ' + esc(P.day(P.cycle.shareOn)) + '.</span></p>'
        : readRating(api, 'Overall', P.finalRating(r), false, P.finalRating(r) !== r.mgr.overall ? 'Calibrated from ' + r.mgr.overall + ' by ' + (r.calLog[0] ? r.calLog[0].by : 'HR') : who)) +
      (hid ? '' : '<p class="n-hint">' + esc(first(p)) + ' can’t see this rating until ' + esc(P.day(P.cycle.shareOn)) + '.</p>') + acts + '</section>';
  }
  function history(api, r) {
    var esc = api.esc, rows = r.mgr.history.slice().reverse();
    (r.reminded ? [{ what: 'Reminder sent to ' + person(r.managerId).name, by: r.reminded.by, at: P.day(r.reminded.at) }] : []).forEach(function (x) { rows.unshift(x); });
    if (r.self.state === 'submitted') rows.push({ what: 'Self review submitted', by: person(r.person).name, at: P.day(r.self.at) });
    r.calLog.forEach(function (e) { rows.unshift({ what: 'Moved to ' + e.toName + ' in calibration', by: e.by, at: e.at, note: e.reason }); });
    return '<section class="n-plate" aria-labelledby="pf-hi-' + api.uid + '"><h2 class="psec__h" id="pf-hi-' + api.uid + '">History</h2>' + (rows.length ? '<ol class="n-timeline">' + rows.map(function (x) { return '<li><span class="n-tl-dot" aria-hidden="true"></span><span><b>' + esc(x.what) + '</b><small>' + esc(x.by) + (x.note ? ': ' + esc(x.note) : '') + '</small></span><span class="n-r">' + esc(x.at) + '</span></li>'; }).join('') + '</ol>' : '<p class="n-muted">Nothing yet.</p>') + '</section>';
  }
  /* the review page. opt.base is the address of the page without the person id: 'performance-review-' for HR,
     'me-review-' when a manager writes their own report's review from My space (window.NayaPerfReview below). */
  function reviewPage(api, id, opt) {
    var r = P.reviewOf(id), p = person(id), esc = api.esc; prep(api);
    if (!r) return '<section class="screen" aria-label="Review">' + api.head('Review not found', null, { back: true }) + api.nEmpty('No review for this person', 'Go back to Reviews and pick someone from the list.') + '</section>';
    if (!P.inCycle(r)) return '<section class="screen" aria-label="Review">' + api.head(p.name, 'H2 2026 review', { back: true }) + '<section class="n-plate pf-out">' + api.badge(r.reason, 'plain') + '<h2 class="psec__h">' + esc(p.name) + ' is not in this cycle</h2><p>' + esc(r.note) + '</p><div class="n-btn-group"><button type="button" class="n-btn n-btn--secondary" data-go="person-' + p.id + '">Open profile</button>' + (P.goalsOf(p.id).length ? '<button type="button" class="n-btn n-btn--secondary" data-mact="goalof" data-v="' + P.goalsOf(p.id)[0].id + '">See their Q4 goal</button>' : '') + '</div></section></section>';
    var m = person(r.managerId), due = r.mgr.state !== 'submitted' ? 'due ' + dueText(api, P.cycle.managerDue) : P.day(r.mgr.at);
    var kvRow = function (k, v) { return '<div><dt>' + esc(k) + '</dt><dd>' + v + '</dd></div>'; };
    var main = '<section class="n-plate psec pf-status" aria-labelledby="pf-st-' + api.uid + '"><div class="psec__top"><h2 class="psec__h" id="pf-st-' + api.uid + '">Where the review stands</h2></div><dl class="n-dl">' +
      kvRow('Self review', sbadge(api, P.selfStatus(r)) + ' <span class="n-muted">' + esc(r.self.state === 'submitted' ? P.day(r.self.at) : 'was due ' + P.day(P.cycle.selfDue)) + '</span>') +
      kvRow('Manager review', sbadge(api, P.mgrStatus(r)) + ' <span class="n-muted">' + esc(due) + '</span>') + '</dl>' +
      (r.self.state !== 'submitted' ? '<p class="n-hint">' + esc(first(p)) + '’s self review was due ' + esc(P.day(P.cycle.selfDue)) + '. Its draft stays private to ' + esc(first(p)) + ' until it is submitted. The manager review can go ahead without it.</p>' : '') + '</section>' +
      '<section class="n-plate psec pf-cmp" aria-labelledby="pf-cm-' + api.uid + '"><div class="psec__top"><h2 class="psec__h" id="pf-cm-' + api.uid + '">Self review and manager review</h2></div>' + compare(api, r) + '</section>' + (r.mgr.state === 'submitted' ? reviewRead(api, r) : P.calClosed(r) ? '' : reviewForm(api, r)) +
      '<section class="n-plate pf-notes" aria-label="HR and manager notes"><div data-pf-comments></div><p class="n-hint">' + esc(first(p)) + ' can’t see these notes.</p></section>' + history(api, r);
    var aside = '<aside class="n-drawer n-drawer--docked" id="pf-dock-' + api.uid + '" role="complementary" aria-labelledby="pf-dock-t-' + api.uid + '" data-name="facts panel"><div class="n-drawer__head"><h2 id="pf-dock-t-' + api.uid + '">' + esc(first(p)) + '’s facts</h2><button type="button" class="n-btn n-btn--ghost n-btn--icon" data-dock-toggle aria-controls="pf-dock-' + api.uid + '" aria-label="Collapse facts panel">' + api.icon('chev-r') + '</button></div><div class="n-drawer__body">' + facts(api, r) + '</div></aside>';
    return '<section class="screen" aria-label="Review">' + api.head(p.name, 'H2 2026 review · ' + p.position + ', ' + p.department, { back: true }) +
      '<div class="n-dockwrap pf-dockwrap"><div class="n-dockwrap__main"><button type="button" class="n-btn n-btn--secondary n-dockwrap__open" data-dock-open aria-haspopup="dialog" aria-controls="pf-dock-' + api.uid + '">Show ' + esc(first(p)) + '’s facts</button>' + main + '</div>' + aside + '</div></section>';
  }

  /* ---------- Goals ---------- */
  function goalTone(s) { return s === 'risk' ? ['At risk', 'warning'] : s === 'off' ? ['Off track', 'danger'] : s === 'done' ? ['Completed', 'success'] : s === 'not' ? ['Not started', 'plain'] : ['On track', 'success']; }
  function curGoal(api) {
    var ms = api.ms, g = ms.goal && P.goal(ms.goal);
    if (!g || P.goalKids(g.id).length) { g = P.goalsOf('pooja')[0] || P.goals.filter(function (x) { return x.level === 'person'; })[0]; ms.goal = g.id; }
    return g;
  }
  function goals(api) {
    var esc = api.esc, g = curGoal(api), owner = person(g.owner), tone = goalTone(g.status), last = g.checkins[g.checkins.length - 1], parent = P.goal(g.parent);
    var leaves = P.goals.filter(function (x) { return !P.goalKids(x.id).length && x.level === 'person'; });
    var depts = []; leaves.forEach(function (x) { if (depts.indexOf(x.dept) < 0) depts.push(x.dept); }); depts.sort();
    var sel = '<div class="n-field"><label class="n-label" for="pf-gs-' + api.uid + '">Goal</label><span class="n-select"><select class="n-input" id="pf-gs-' + api.uid + '" data-mchange="goal">' + depts.map(function (d) { return '<optgroup label="' + esc(d) + '">' + leaves.filter(function (x) { return x.dept === d; }).map(function (x) { return '<option value="' + esc(x.id) + '"' + (x.id === g.id ? ' selected' : '') + '>' + esc(person(x.owner).name + ': ' + x.title) + '</option>'; }).join('') + '</optgroup>'; }).join('') + '</select>' + api.icon('down', 'ic--sm') + '</span></div>';
    var errs = api.ms.gErr || {}, v = api.ms.gVals || { value: g.progress || 0, note: '' };
    var check = '<section class="n-plate pf-check" aria-labelledby="pf-ck-' + api.uid + '"><div class="pf-check__form"><h2 class="psec__h" id="pf-ck-' + api.uid + '">Check in</h2>' + sel +
      '<div class="pf-goalhead"><p><b>' + esc(g.title) + '</b><small>' + esc(owner.name) + ' · supports “' + esc(parent ? parent.title : '') + '” · due ' + esc(P.day(g.due)) + '</small></p>' + api.badge(tone[0], tone[1]) + '</div>' +
      '<form data-mform="checkin" novalidate class="pf-checkform"><div class="n-slider" data-pf-slider><label class="n-label" for="pf-sl-' + api.uid + '">Progress</label><div class="n-slider__track"><span class="n-slider__bubble" aria-hidden="true"></span><input type="range" id="pf-sl-' + api.uid + '" name="value" min="0" max="100" step="5" value="' + (+v.value) + '" aria-describedby="pf-sl-h-' + api.uid + '"></div><div class="n-slider__ends" aria-hidden="true"><span>0%</span><span>100%</span></div><span class="n-hint" id="pf-sl-h-' + api.uid + '">Last check-in ' + (last ? last.value + '% on ' + esc(P.day(last.date)) + ' by ' + esc(last.by) : 'none yet') + '. Steps of 5%.</span></div>' +
      area(api, 'note', 'What changed', v.note, { error: errs.note }) +
      '<div class="n-form-foot"><button type="button" class="n-btn n-btn--secondary" data-mact="gstatus" data-v="' + (g.status === 'risk' ? 'on' : 'risk') + '">' + (g.status === 'risk' ? 'Mark on track' : 'Mark at risk') + '</button><button type="submit" class="n-btn n-btn--primary">Save check-in</button></div></form>' +
      '</div><div class="pf-check__hist"><h3 class="pf-sub">Check-ins</h3><ol class="n-timeline">' + g.checkins.slice().reverse().map(function (c) { return '<li><span class="n-tl-dot" aria-hidden="true"></span><span><b>' + c.value + '% · ' + esc(c.note) + '</b><small>' + esc(c.by) + '</small></span><span class="n-r">' + esc(P.day(c.date)) + '</span></li>'; }).join('') + '</ol></div></section>';
    var risk = P.goals.filter(function (x) { return x.status === 'risk' || x.status === 'off'; }).length;
    var tree = '<section class="n-plate pf-tree" aria-labelledby="pf-gt-' + api.uid + '"><div class="pf-tree__top"><div><h2 class="psec__h" id="pf-gt-' + api.uid + '">Q4 2026 goals</h2><p class="n-muted">Company, then department, then each person. A goal with goals under it shows their average. ' + plural(risk, 'goal is', 'goals are') + ' at risk or off track.</p></div><button type="button" class="n-btn n-btn--secondary" data-mact="dlg" data-v="addgoal" aria-haspopup="dialog">' + api.icon('plus', 'ic--sm') + 'Add goal</button></div><div class="n-goaltree" id="pf-goals-' + api.uid + '" data-pf-goals></div><p class="n-hint">Arrow keys move through the goals. Right opens a goal, left closes it. Choose a person’s goal to check in on it.</p></section>';
    return check + tree;
  }
  function treeData(api) {
    var sel = api.ms.goal, path = []; var g = P.goal(sel); while (g) { path.push(g.id); g = P.goal(g.parent); }
    var walk = function (list) { return list.map(function (n) { var x = { id: n.id, title: n.title, owner: n.owner, kind: n.kind, status: n.status, progress: n.progress, open: path.indexOf(n.id) > -1 }; if (n.children) { x.children = walk(n.children); var roll = Math.round(x.children.reduce(function (a, c) { return a + rollOf(c); }, 0) / x.children.length), bad = x.children.filter(function (c) { return c.status === 'risk' || c.status === 'off'; }).length; x.status = roll >= 100 ? 'done' : bad * 4 >= x.children.length ? 'risk' : 'on'; } return x; }); };
    var rollOf = function (n) { return n.children ? Math.round(n.children.reduce(function (a, c) { return a + rollOf(c); }, 0) / n.children.length) : (n.progress || 0); };
    return walk(P.goalTree());
  }

  /* ---------- 1:1s ---------- */
  function pair(api) { var ms = api.ms; if (!ms.pair) ms.pair = { m: 'rohit', r: 'aarav' }; return ms.pair; }
  function ones(api) {
    var esc = api.esc, pr = pair(api), m = person(pr.m), p = person(pr.r), o = P.oneOnOne(pr.m, pr.r), errs = api.ms.oErr || {};
    var mgrs = P.managers(), reps = P.reportsOf(pr.m);
    var picker = '<section class="n-plate pf-pair" aria-label="Choose a 1:1"><div class="pf-pair__row" data-mchange="pair">' +
      '<div class="n-field"><label class="n-label" for="pf-pm-' + api.uid + '">Manager</label><span class="n-select"><select class="n-input" id="pf-pm-' + api.uid + '" name="m">' + mgrs.map(function (x) { return '<option value="' + x.id + '"' + (x.id === pr.m ? ' selected' : '') + '>' + esc(x.name) + '</option>'; }).join('') + '</select>' + api.icon('down', 'ic--sm') + '</span></div>' +
      '<div class="n-field"><label class="n-label" for="pf-pr-' + api.uid + '">With</label><span class="n-select"><select class="n-input" id="pf-pr-' + api.uid + '" name="r">' + reps.map(function (x) { return '<option value="' + x.id + '"' + (x.id === pr.r ? ' selected' : '') + '>' + esc(x.name + (x.id === me() ? ' (you)' : '')) + '</option>'; }).join('') + '</select>' + api.icon('down', 'ic--sm') + '</span></div></div>' +
      '<p class="n-muted">' + (pr.r === me() ? 'Your 1:1 with ' + esc(m.name) + '.' : 'HR can read every 1:1 between a manager and their report.') + ' ' + esc(o.cadence) + '.</p></section>';
    var next = '<section class="n-plate pf-next" aria-labelledby="pf-nx-' + api.uid + '"><h2 class="psec__h" id="pf-nx-' + api.uid + '">Next 1:1</h2><p class="pf-next__d"><b>' + esc(P.day(o.next)) + '</b> <span class="n-muted">' + esc(dueText(api, o.next).replace(/^[^,]*,\s*/, '')) + '</span></p>' +
      '<form data-mform="next" class="pf-inline" novalidate>' + api.field('date', 'Move to', 'date', api.ms.oDate || o.next, { error: errs.date }) + '<button type="submit" class="n-btn n-btn--secondary">Save date</button></form></section>';
    var notes = '<section class="n-plate" aria-labelledby="pf-pn-' + api.uid + '"><h2 class="psec__h" id="pf-pn-' + api.uid + '">Notes from earlier 1:1s</h2>' +
      '<form data-mform="note1" novalidate class="pf-noteform">' + area(api, 'text', 'Add a note from today', api.ms.oNote || '', { error: errs.text }) + '<div class="n-form-foot"><button type="submit" class="n-btn n-btn--primary">Add note</button></div></form>' +
      (o.notes.length ? '<ol class="n-timeline">' + o.notes.map(function (n) { return '<li><span class="n-tl-dot" aria-hidden="true"></span><span><b>' + esc(n.text) + '</b><small>' + esc(n.by || m.name) + '</small></span><span class="n-r">' + esc(P.day(n.date)) + '</span></li>'; }).join('') + '</ol>' : '<p class="n-muted">No earlier 1:1s. ' + esc(first(p)) + ' joined on ' + esc(P.day(p.start)) + '.</p>') + '</section>';
    return picker + '<div class="cols"><div class="col-main"><div class="n-checklist" id="pf-ag-' + api.uid + '" data-pf-cl="agenda"></div><div class="n-checklist" id="pf-ac-' + api.uid + '" data-pf-cl="actions"></div></div><div class="col-side">' + next + notes + '</div></div>';
  }

  /* ---------- Calibration ---------- */
  /* "Of 10 people, the company guideline expects 1 at Well below, 1 at Below, 5 at Meets, 2 at Exceeds and 1 at Well above expectations." */
  function guideText(n) {
    var g = P.guide(n), parts = g.map(function (k, i) { return k + ' at ' + P.RATINGS[i][1].replace(' expectations', ''); });
    return 'Of ' + plural(n, 'person', 'people') + ', the company guideline expects ' + parts.slice(0, -1).join(', ') + ' and ' + parts[parts.length - 1] + ' expectations.';
  }
  function dept(api) { var ms = api.ms, list = P.calDepts(); if (!ms.dept || list.indexOf(ms.dept) < 0) ms.dept = 'Engineering'; return ms.dept; }
  function finalTable(api, d) {
    return api.table('perfFinal' + d.replace(/\W/g, ''), { label: 'Final ratings, ' + d, rowHeader: true, sort: 'name', size: 50, rows: P.inDept(d).filter(P.ready), rowId: function (r) { return r.id; },
      cols: [
        { k: 'name', label: 'Person', fixed: true, get: function (r) { return person(r.person).name; }, fmt: function (r) { return personBtn(api, person(r.person), 'performance-review-' + r.person); } },
        { k: 'box', label: '9-box', get: function (r) { var b = P.boxOf(r); return P.BOX[b.perf + '-' + b.pot]; } },
        { k: 'mgr', label: 'Manager rating', num: true, get: function (r) { return r.mgr.overall; } },
        { k: 'final', label: 'Final rating', get: function (r) { return P.finalRating(r); }, fmt: function (r) { var v = P.finalRating(r); return '<b>' + v + '</b> <span class="n-muted">' + api.esc(ratingWord(v).replace(' expectations', '')) + '</span>'; } }
      ] });
  }
  function calibration(api) {
    var esc = api.esc, d = dept(api), info = P.depts[d], can = P.canClose(d), list = P.inDept(d), missing = list.filter(function (r) { return !P.ready(r); });
    var top = '<section class="n-plate pf-calhead" aria-label="Calibration controls"><div class="pf-calhead__row"><div class="n-field"><label class="n-label" for="pf-cd-' + api.uid + '">Department</label><span class="n-select"><select class="n-input" id="pf-cd-' + api.uid + '" data-mchange="dept">' + P.calDepts().map(function (x) { return '<option value="' + esc(x) + '"' + (x === d ? ' selected' : '') + '>' + esc(x) + (P.depts[x].closed ? ' (closed)' : '') + '</option>'; }).join('') + '</select>' + api.icon('down', 'ic--sm') + '</span></div>' +
      '<p class="pf-calhead__st">' + (info.closed ? api.badge('Closed', 'success') + ' <span>Closed by ' + esc(info.closedBy) + ', ' + esc(info.closedAt) + '. Ratings are final.</span>' : api.badge('Open', 'info') + ' <span>Session ' + esc(P.day(P.cycle.calStart)) + ' to ' + esc(P.day(P.cycle.calEnd)) + '. You can prepare moves now; each one is logged.</span>') + '</p>' +
      '<div class="pf-calhead__act">' + (info.closed ? '<button type="button" class="n-btn n-btn--secondary" data-mact="dlg" data-v="reopencal" aria-haspopup="dialog">Reopen ' + esc(d) + ' calibration</button>'
        : '<button type="button" class="n-btn n-btn--primary" data-mact="dlg" data-v="closecal" aria-haspopup="dialog"' + (can.ok ? '' : ' disabled aria-describedby="pf-why-' + api.uid + '"') + '>Close ' + esc(d) + ' calibration</button>' + (can.ok ? '' : '<p class="n-hint" id="pf-why-' + api.uid + '">' + esc(can.reason) + ' ' + (missing.length === 1 ? '<button type="button" class="linkbtn" data-go="performance-review-' + esc(missing[0].person) + '">Open ' + esc(poss(person(missing[0].person))) + ' review</button>' : '<button type="button" class="linkbtn" data-mact="view" data-v="reviews:open::' + esc(d) + '">See the ' + missing.length + ' open reviews</button>') + '</p>')) + '</div></div></section>';
    var grid = info.closed ? '<section class="n-plate psec pf-final" aria-labelledby="pf-fn-' + api.uid + '"><div class="psec__top"><h2 class="psec__h" id="pf-fn-' + api.uid + '">Final ratings, ' + esc(d) + '</h2>' + api.badge('Closed', 'success') + '</div>' +
        '<p class="psec__p">These ratings are final; no one can move people in the grid. To change one, reopen ' + esc(d) + ' calibration with a reason, until results are shared on ' + esc(P.day(P.cycle.shareOn)) + '.</p>' + finalTable(api, d) + '</section>'
      : '<section class="n-plate" aria-label="9-box"><div data-pf-nb></div></section>';
    var waiting = missing.length ? '<section class="n-plate" aria-labelledby="pf-wt-' + api.uid + '"><h2 class="psec__h" id="pf-wt-' + api.uid + '">Not in the grid yet</h2><p class="n-muted">People join the grid when their manager review is submitted.</p><ul class="n-entries">' + missing.map(function (r) { var p = person(r.person); return '<li><button type="button" class="n-entry" data-go="performance-review-' + p.id + '">' + api.avatar(p, 'n-avatar--sm') + '<span class="n-entry__t">' + esc(p.name) + '<small class="n-entry__s">' + esc(person(r.managerId).name) + ' · due ' + esc(P.day(P.cycle.managerDue)) + '</small></span>' + sbadge(api, P.mgrStatus(r)) + '</button></li>'; }).join('') + '</ul></section>' : '';
    var before = P.distribution(d, 'manager'), after = P.distribution(d, 'final'), moved = info.history.filter(function (e) { return e.person; });
    var tot = before.reduce(function (a, b) { return a + b; }, 0);
    var dist = chartFig(api, 'stack', 'Ratings in ' + d, 'People per rating, before and after calibration moves', tot ? '<p class="n-hint">' + esc(guideText(tot)) + '</p>' : '');
    var logHtml = '<section class="n-plate" aria-labelledby="pf-cl-' + api.uid + '"><h2 class="psec__h" id="pf-cl-' + api.uid + '">Calibration log</h2>' + (info.history.length ? '<ol class="n-timeline">' + info.history.map(function (e) {
      if (!e.person) return '<li class="is-done"><span class="n-tl-dot" aria-hidden="true">' + api.icon('lock', 'ic--sm') + '</span><span><b>' + (e.closed ? 'Calibration closed' : 'Calibration reopened') + '</b><small>' + esc(e.by) + (e.reason ? ': ' + esc(e.reason) : '') + '</small></span><span class="n-r">' + esc(e.at) + '</span></li>';
      return '<li><span class="n-tl-dot" aria-hidden="true"></span><span><b>' + esc(person(e.person).name) + ': ' + esc(e.fromName) + ' to ' + esc(e.toName) + (e.ratingFrom !== e.ratingTo ? ', rating ' + e.ratingFrom + ' to ' + e.ratingTo : '') + '</b><small>Moved by ' + esc(e.by) + ', ' + esc(e.at) + ': ' + esc(e.reason) + '</small></span></li>';
    }).join('') + '</ol>' : '<p class="n-muted">' + (info.closed ? 'No one was moved before calibration closed.' : 'No moves yet. Drag a person, use Space and the arrow keys, or choose a person for the Move to menu. Every move asks for a reason.') + '</p>') + '</section>';
    return top + '<div class="cols"><div class="col-main">' + grid + waiting + '</div><div class="col-side">' + dist + logHtml + rule(api) + '</div></div>' + (moved.length ? '' : '');
  }

  /* ---------- dialogs ---------- */
  function openDialog(api, kind, from) { api.ms.dialog = kind; api.ms.from = from || null; api.ms.dErr = null; api.focusNext(); api.render(); }
  function errP(api, id, msg) { return msg ? '<p class="n-error" id="' + id + '">' + api.icon('alert', 'ic--sm') + api.esc(msg) + '</p>' : ''; }
  function dform(api, name, body, label) { return '<form data-mform="' + name + '" novalidate><div class="n-dialog__body">' + body + '</div>' + api.formFoot(label) + '</form>'; }
  /* the review page's own dialogs: submit, HR's reopen and send back, and Naya's draft summary */
  function reviewOverlay(api, rid) {
    var ms = api.ms, k = ms.dialog, esc = api.esc, e = ms.dErr || {}, r = P.reviewOf(rid), p = person(rid); if (!k || !r) return '';
    var form = function (name, body, label) { return dform(api, name, body, label); }, own = r.managerId === me();
    if (k === 'submit') {
      var d = ms.form[rid] || {};
      return api.dialog('Submit ' + poss(p) + ' review?', form('submitok', '<dl class="n-dl"><div><dt>Overall rating</dt><dd>' + esc(d.overall + ', ' + ratingWord(d.overall)) + '</dd></div><div><dt>Submitted as</dt><dd>' + esc(own ? D.me.name : D.me.name + ' for ' + person(r.managerId).name) + '</dd></div></dl>' +
        '<p>The review locks and goes to ' + esc(p.department) + ' calibration on ' + esc(P.day(P.cycle.calStart)) + '. ' + esc(first(p)) + ' sees the final rating on ' + esc(P.day(P.cycle.shareOn)) + ', not before.</p><p class="n-hint">' + (own && D.persona !== 'hr' ? 'You can undo it right after. Later, HR can reopen it with a reason until ' : 'HR can reopen it with a reason until ') + esc(p.department) + ' calibration closes.</p>' + errP(api, 'pf-sb-e', e.form), 'Submit review'));
    }
    if (k === 'reopen') return api.dialog('Reopen ' + poss(p) + ' review?', form('reopen', '<p>The review goes back to draft for ' + esc(person(r.managerId).name) + '. It leaves calibration until it is submitted again.</p>' + area(api, 'reason', 'Reason', ms.dVal || '', { required: true, error: e.reason, hint: person(r.managerId).name + ' sees this reason in the review history.' }) + errP(api, 'pf-ro-e', e.form), 'Reopen review'));
    if (k === 'sendback') return api.dialog('Send the review back to ' + person(r.managerId).name + '?', form('sendback', '<p>' + esc(first(person(r.managerId))) + ' gets your note and the review goes back to draft. ' + esc(first(p)) + ' leaves calibration until it is submitted again, due ' + esc(P.day(P.cycle.managerDue)) + '.</p>' + area(api, 'note', 'Note for ' + person(r.managerId).name, ms.dVal || '', { required: true, error: e.note }) + errP(api, 'pf-sk-e', e.form), 'Send back'));
    if (k === 'naya') return api.dialog('Draft a summary with Naya', '<div class="n-dialog__body"><div class="pf-naya" data-pf-naya></div></div>', '', 'n-dialog--wide');
    return '';
  }
  function overlay(api, arg) {
    var ms = api.ms, k = ms.dialog, esc = api.esc, e = ms.dErr || {}; if (!k) return '';
    var rid = (arg || '').indexOf('review-') === 0 ? arg.slice(7) : null;
    var form = function (name, body, label) { return dform(api, name, body, label); };
    if (k === 'remind') {
      var g = P.toRemind().filter(function (x) { return !x.reminded; }), n = g.reduce(function (a, x) { return a + x.reviews.length; }, 0);
      return api.dialog('Remind ' + plural(g.length, 'manager', 'managers') + '?', form('remind', '<p>Each manager gets an email and a Naya notification that names their open reviews and the deadline, ' + esc(P.day(P.cycle.managerDue)) + '. Naya drafted this; nothing goes until you send it.</p>' +
        '<fieldset class="pf-who" data-mchange="remindpick"><legend class="n-label">Who gets a reminder</legend>' + g.map(function (x) { return '<label class="n-check"><input type="checkbox" name="m" value="' + x.manager.id + '" checked><span>' + esc(x.manager.name) + '<small>' + esc(x.reviews.map(function (r) { return person(r.person).name + ' (' + lc(P.mgrStatus(r).word) + ')'; }).join(', ')) + '</small></span></label>'; }).join('') + '</fieldset>' +
        errP(api, 'pf-rm-e', e.m) + '<p class="n-hint">' + plural(n, 'review', 'reviews') + ' in all. You can take the reminders back for 10 minutes.</p>', 'Send ' + plural(g.length, 'reminder', 'reminders')));
    }
    if (rid) { var ro = reviewOverlay(api, rid); if (ro) return ro; }
    if (k === 'move' && ms.pending) {
      var mv = ms.pending, mp = person(mv.id), fromN = P.BOX[mv.from], toN = P.BOX[mv.to];
      return api.dialog('Move ' + mp.name + ' to ' + toN + '?', form('move', '<dl class="n-dl"><div><dt>Now</dt><dd>' + esc(fromN) + '</dd></div><div><dt>After the move</dt><dd>' + esc(toN) + '</dd></div></dl>' +
        api.field('reason', 'Why, in one line', 'text', ms.dVal || '', { required: true, error: e.reason, hint: 'It is saved as "Moved by ' + D.me.name + ', ' + P.day(D.today) + ': your reason" in the calibration log.' }), 'Move ' + first(mp)));
    }
    if (k === 'closecal') { var dn = dept(api), cc = P.canClose(dn);
      var early = !P.calStarted(), n = plural(cc.count || 0, 'person', 'people');
      return api.dialog('Close ' + dn + ' calibration' + (early ? ' before the session?' : '?'), form('closecal', (early ? '<div class="n-alert n-alert--warning">' + api.icon('alert', 'ic--sm') + '<div><b>The ' + esc(dn) + ' session has not started.</b> It runs ' + esc(P.day(P.cycle.calStart)) + ' to ' + esc(P.day(P.cycle.calEnd)) + '. Every manager review in ' + esc(dn) + ' is in, so you can close it now, without the session.</div></div>' : '') +
        '<p>Ratings for these ' + n + ' in ' + esc(dn) + ' freeze now, today, ' + esc(P.day(D.today)) + ', as their final ratings. No one can move them in the grid and managers can’t change these reviews. Each person sees their final rating and summary on ' + esc(P.day(P.cycle.shareOn)) + '.</p><p>You can reopen ' + esc(dn) + ' calibration with a reason until results are shared on ' + esc(P.day(P.cycle.shareOn)) + '.</p>' + errP(api, 'pf-cc-e', e.form), early ? 'Close it now' : 'Close ' + dn + ' calibration')); }
    if (k === 'reopencal') { var dr = dept(api); return api.dialog('Reopen ' + dr + ' calibration?', form('reopencal', '<p>Ratings in ' + esc(dr) + ' can change again until calibration closes. Results are still shared on ' + esc(P.day(P.cycle.shareOn)) + '.</p>' + area(api, 'reason', 'Reason', ms.dVal || '', { required: true, error: e.reason }), 'Reopen calibration')); }
    if (k === 'addgoal') {
      var v = ms.dVals || { title: '', owner: (P.goal(ms.goal) || {}).owner || 'pooja', parent: (P.goal(ms.goal) || {}).parent || 'd-engineering', due: '2026-12-31' };
      var owners = D.people.filter(function (x) { return x.managerId; }).sort(function (a, b) { return a.name < b.name ? -1 : 1; }).map(function (x) { return [x.id, x.name + ', ' + x.department]; });
      var parents = P.goals.filter(function (x) { return x.level !== 'person'; }).map(function (x) { return [x.id, (x.level === 'company' ? 'Company: ' : x.dept + ': ') + x.title]; });
      return api.dialog('Add a goal', form('addgoal', '<div class="n-form-grid">' + api.field('title', 'Goal', 'text', v.title, { required: true, error: e.title, hint: 'Say what done looks like, for example "Close ₹80 lakh of new business".' }) + api.field('owner', 'Owner', 'select', v.owner, { options: owners, error: e.owner }) +
        api.field('parent', 'Supports', 'select', v.parent, { options: parents, error: e.parent }) + api.field('due', 'Due', 'date', v.due, { required: true, error: e.due }) + '</div>', 'Add goal'));
    }
    return '';
  }
  function bad(api, errs, vals) { api.ms.dErr = errs; if (vals !== undefined) api.ms.dVal = vals; api.render(); api.refocus('.n-dialog [aria-invalid="true"], .n-dialog .n-error'); }
  function closeDlg(api) { var from = api.ms.from; api.ms.dialog = null; api.ms.dErr = null; api.ms.dVal = null; api.ms.dVals = null; api.ms.pending = null; api.render(); if (from) api.refocus(from); return from; }

  /* ---------- the review page as a part: HR uses it here, a manager from My space (#me-review-<id>) ----------
     Its state lives in the calling module's api.ms (form, errs, side, dialog), so it works inside either module. */
  function prep(api) { var ms = api.ms; if (!ms.form) ms.form = {}; if (!ms.naya) ms.naya = {}; if (!ms.side) ms.side = 'a'; }
  function reviewAfter(api, id, opt) {
    var root = api.root, ms = api.ms; opt = opt || { base: 'performance-review-' };
        var r = P.reviewOf(id); EDS = {}; prep(api); if (!r) return;
        var wrap = root.querySelector('.pf-dockwrap'); if (wrap && NayaUI.dock) NayaUI.dock(wrap);
        var cmp = root.querySelector('.n-compare--text'); if (cmp && NayaUI.compareText) NayaUI.compareText(cmp);
        var form = root.querySelector('form[data-mform="review"]');
        if (form) {
          if (window.NayaRating) NayaRating.init(form);
          var d = formData(api, id), errs = ms.errs || {};
          root.querySelectorAll('[data-pf-ed]').forEach(function (el) {
            var q = el.getAttribute('data-pf-ed');
            EDS[q] = NayaEditor(el, { labelledby: el.id + '-l', value: d.answers[q] || '', limit: 400, placeholder: q === 'q1' ? 'Outcomes, with examples.' : q === 'q2' ? 'What to focus on next half.' : 'Anything else worth knowing.', error: errs[q] || '',
              onInput: function (ed) { if (!ms.form[id]) ms.form[id] = formData(api, id); ms.form[id].answers[q] = ed.getHTML(); if (ed.count() && ms.errs && ms.errs[q]) { delete ms.errs[q]; ed.setError(''); } } });
          });
        }
        var nay = root.querySelector('.n-dialog [data-pf-naya]');
        if (nay && window.NayaAgent) {
          var sum = P.draftSummary(id), p = person(id), m = person(r.managerId), own = r.managerId === me(), cur0 = formData(api, id);
          if (!sum) nay.innerHTML = '<p>Naya has nothing to draft from yet. Write an answer first.</p>';
          else NayaAgent.action(nay, { title: 'Draft a summary of ' + poss(p) + ' review', affects: 'Fills the summary in ' + (own ? 'your' : poss(m)) + ' draft. Naya read the written answers only; it never picks or submits a rating.',
            before: (cur0.summary ? 'Summary written by hand' : 'No summary yet'), after: 'Naya’s draft in the summary field', draftLabel: 'Draft summary for ' + first(p), draft: sum.text,
            sources: sum.sources.map(function (s) { return { label: s.label, href: '#' + opt.base + id }; }), confirm: 'Add summary to the review', busy: 'Adding…', doneVerb: 'Added', me: D.me.name,
            onConfirm: function (data) {
              var was = formData(api, id).summary || '', res = P.setSummary(id, data.text, D.me.name);
              if (res.error) { ms.nayaErr = res.error; api.render(); api.refocus('.n-dialog .n-error, .n-dialog h2'); return; }
              if (!ms.form[id]) ms.form[id] = formData(api, id); ms.form[id].summary = data.text; ms.nayaErr = null;
              var back = 'form[data-mform="review"] [name="summary"]'; ms.dialog = null; ms.from = null; api.render(); api.refocus(back);
              api.toast('Naya’s draft is in the summary. Read it and change what you like before you submit.', 'Undo', function () {
                var x = res.undo(); if (x && x.error) { api.toast(why(x, 'The summary changed after Naya added it. Nothing was undone.')); return; }
                if (ms.form[id]) ms.form[id].summary = was; api.render(); api.refocus(back); api.toast('Undone. The summary is back as it was.');
              });
            },
            onDismiss: function () { var from = ms.from; ms.dialog = null; ms.from = null; ms.nayaErr = null; api.render(); if (from) api.refocus(from); } });
          if (ms.nayaErr) nay.insertAdjacentHTML('afterbegin', '<p class="n-error" role="alert">' + api.icon('alert', 'ic--sm') + api.esc(ms.nayaErr) + '</p>');
        }
        var cEl = root.querySelector('[data-pf-comments]');
        if (cEl && window.NayaComments && r && P.inCycle(r)) {
          var ppl = HR.concat([r.managerId, person(r.managerId).managerId]).filter(function (x, i, a) { return x && a.indexOf(x) === i; }).map(function (x) { return { name: person(x).name, sub: person(x).position }; });
          NayaComments(cEl, { label: 'HR and manager notes', me: D.me.name, now: D.clock(), people: ppl, comments: r.comments, empty: 'Notes for HR and ' + person(r.managerId).name + ' about this review. Type @ to mention someone.' });
        }
        if (ms.errs && ms.errFocus) { ms.errFocus = false; var ef = root.querySelector('form[data-mform="review"] .is-error input, form[data-mform="review"] .n-editor.is-error .n-editor__area'); if (ef) ef.focus(); }
  }
  function reviewAct(api, name, v, el, rid) {
    var ms = api.ms; prep(api);
    if (name === 'side') { ms.side = v; var c = api.root.querySelector('.n-compare--text'); if (c) { c.setAttribute('data-side', v); c.querySelectorAll('.n-compare__switch button').forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-v') === v)); }); } return true; }
    if (name === 'dlg' && (v === 'sendback' || v === 'reopen')) { grab(api, rid); ms.dVal = ''; openDialog(api, v, '[data-mact="dlg"][data-v="' + v + '"]'); return true; }
    if (name === 'nayadraft') { grab(api, rid); ms.nayaErr = null; openDialog(api, 'naya', '[data-mact="nayadraft"]'); return true; }
    if (name === 'savedraft') {
      var d = grab(api, rid), res = P.saveDraft(rid, d, D.me.name), own = P.reviewOf(rid).managerId === me();
      if (res.error) { api.toast(res.error); return true; }
      ms.errs = null; api.rerender('[data-mact="savedraft"]');
      api.toast(own ? 'Draft saved. Only you and HR can see it until you submit.' : 'Draft saved. ' + person(P.reviewOf(rid).managerId).name + ' sees your changes.', 'Undo', function () { var u = res.undo(); if (u && u.error) { api.toast(why(u, 'The review changed after this draft was saved. Nothing was undone.')); return; } delete ms.form[rid]; api.render(); api.toast('Draft changes undone.'); });
      return true;
    }
    return false;
  }
  function reviewSubmit(api, name, f, rid) {
    var ms = api.ms, val = function (n) { var x = f.elements[n]; return x ? x.value.trim() : ''; }; prep(api);
    if (name === 'review') {
      var d = grab(api, rid), errs = P.errorsOf(d);
      if (Object.keys(errs).length) { ms.errs = errs; ms.errFocus = true; api.render(); api.toast('Fix ' + plural(Object.keys(errs).length, 'item', 'items') + ' before you submit.'); return true; }
      ms.errs = null; openDialog(api, 'submit', 'form[data-mform="review"] [type="submit"]'); return true;
    }
    if (name === 'submitok') {
      var res = P.submit(rid, ms.form[rid], D.me.name), p = person(rid);
      if (res.errors) { ms.dialog = null; ms.errs = res.errors; ms.errFocus = true; api.render(); return true; }
      if (res.error) { bad(api, { form: res.error }); return true; }
      delete ms.form[rid]; ms.dialog = null; ms.dErr = null; api.render(); api.refocus('.pf-form h2');
      api.toast(poss(p) + ' review is submitted and goes to calibration.', 'Undo', function () { var u = res.undo(); if (u && u.error) { api.toast(why(u, 'This review changed since. Nothing undone.')); return; } api.render(); api.toast('Undone. The review is a draft again.'); });
      return true;
    }
    if (name === 'reopen') {
      var r1 = P.reopen(rid, val('reason'), D.me.name); if (r1.errors) { bad(api, r1.errors, val('reason')); return true; } if (r1.error) { bad(api, { form: r1.error }, val('reason')); return true; }
      ms.dialog = null; ms.dVal = null; delete ms.form[rid]; api.render(); api.refocus('.pf-form h2');
      api.toast('Reopened. ' + person(P.reviewOf(rid).managerId).name + ' can edit the review again.', 'Undo', function () { var u = r1.undo(); if (u && u.error) { api.toast(why(u, 'This review changed since. Nothing undone.')); return; } api.render(); api.toast('Undone. The review is submitted again.'); });
      return true;
    }
    if (name === 'sendback') {
      var mg = person(P.reviewOf(rid).managerId), r2 = P.sendBack(rid, val('note'), D.me.name); if (r2.errors) { bad(api, r2.errors, val('note')); return true; } if (r2.error) { bad(api, { form: r2.error }, val('note')); return true; }
      ms.dialog = null; ms.dVal = null; delete ms.form[rid]; api.render(); api.refocus('.pf-form h2');
      api.toast('Sent back to ' + mg.name + ' with your note.', 'Undo', function () { var u = r2.undo(); if (u && u.error) { api.toast(why(u, 'This review changed since. Nothing undone.')); return; } api.render(); api.toast('Undone. The review is submitted again.'); });
      return true;
    }
    return false;
  }
  /* one review page for HR and for the manager who writes it: { page, after, overlay, act, submit } take the calling
     module's api and the person id; opt.base is the page's address without the id. Access is D.perf.canOpen(id). */
  window.NayaPerfReview = {
    page: function (api, id, opt) { return reviewPage(api, id, opt || { base: 'performance-review-' }); },
    after: function (api, id, opt) { reviewAfter(api, id, opt); },
    overlay: function (api, id) { prep(api); return reviewOverlay(api, id); },
    act: function (api, name, v, el, id) { return reviewAct(api, name, v, el, id); },
    submit: function (api, name, f, id) { return reviewSubmit(api, name, f, id); },
    closed: function (api) { api.ms.dErr = null; api.ms.dVal = null; api.ms.nayaErr = null; }
  };
  /* ---------- the module ---------- */
  window.NayaApp.register({
    id: 'performance', label: 'Performance', icon: 'target',
    keywords: 'reviews appraisal rating calibration goals okr one on one 1:1 feedback nine box h2',
    state: function () { return { tab: 'overview', form: {}, side: 'a', naya: {}, nudge: 'open', dept: 'Engineering', goal: null, pair: null }; },
    title: function (api, arg) { if (arg && arg.indexOf('review-') === 0) { var p = person(arg.slice(7)); return p ? p.name + ', review' : 'Review'; } var t = TABS.filter(function (x) { return x[0] === arg; })[0]; return 'Performance' + (t && t[0] !== 'overview' ? ' · ' + t[1] : ''); },
    render: function (api, arg) {
      var ms = api.ms;
      if (arg && arg.indexOf('review-') === 0) return reviewPage(api, arg.slice(7));
      if (TAB_IDS.indexOf(arg) > -1) ms.tab = arg;
      else if (arg) { ms.tab = TAB_IDS[0]; api.route('performance'); } /* an unknown sub-route (#performance-11s) shows the first tab, and the address says so */
      var c = P.counts(), tab = ms.tab;
      var body = tab === 'reviews' ? reviewsTable(api) : tab === 'goals' ? goals(api) : tab === 'ones' ? ones(api) : tab === 'calibration' ? calibration(api) : overview(api);
      return '<section class="screen" aria-label="Performance">' + api.head('Performance', P.cycle.name + ' · ' + (c.managerOpen ? plural(c.managerOpen, 'manager review', 'manager reviews') + ' due ' + c.dueLabel : 'every manager review is in')) +
        api.tabs('tab', TABS, tab, 'Performance section') + api.tabpanel('tab', tab, body) + '</section>';
    },
    overlay: overlay,
    after: function (api, arg) {
      var root = api.root, ms = api.ms;
      /* charts */
      var dEl = root.querySelector('[data-pchart="dist"]');
      if (dEl && window.NayaChart && NayaChart.dist) {
        var dv = P.distribution(null, 'manager'), n = dv.reduce(function (a, b) { return a + b; }, 0), gd = P.guide(n);
        NayaChart.dist(dEl, { title: 'Ratings so far', xLabel: 'Rating', categories: P.RATINGS.map(function (x) { return x[0] + ' ' + x[1].replace(' expectations', ''); }), shortCategories: ['1', '2', '3', '4', '5'], series: [{ name: 'People', values: dv }], target: gd, targetName: 'Company guideline', words: { same: 'at guideline', over: 'above', under: 'below', noun: 'guideline' },
          format: function (v) { return plural(v, 'person', 'people'); }, tick: function (v) { return v % 1 ? '' : String(v); }, summary: 'Bar chart of ' + n + ' manager ratings. ' + dv.map(function (v, i) { return 'Rating ' + (i + 1) + ': ' + v + ', guideline ' + gd[i]; }).join('. ') + '.' });
      }
      var sEl = root.querySelector('[data-pchart="stack"]');
      if (sEl && NayaChart.stack) {
        var dn = dept(api), b0 = P.distribution(dn, 'manager'), b1 = P.distribution(dn, 'final');
        NayaChart.stack(sEl, { title: 'Ratings in ' + dn, xLabel: 'When', categories: ['Before moves', 'After moves'], series: P.RATINGS.map(function (x, i) { return { name: x[0] + ' ' + x[1].replace(' expectations', ''), values: [b0[i], b1[i]] }; }), format: function (v) { return plural(v, 'person', 'people'); }, padL: 96,
          summary: 'Stacked bars of ' + dn + ' ratings. Before: ' + b0.join(', ') + '. After: ' + b1.join(', ') + ', for ratings 1 to 5.' });
      }
      /* Naya nudge */
      var nEl = root.querySelector('[data-pf-nudge]'); if (nEl && window.NayaAgent) NayaAgent.nudge(nEl, nudgeCfg(api));
      /* review page */
      if (arg && arg.indexOf('review-') === 0) { reviewAfter(api, arg.slice(7), { base: 'performance-review-' }); return; }
      /* goals */
      var gEl = root.querySelector('[data-pf-goals]');
      if (gEl && window.NayaGoals) {
        var tree = treeData(api);
        NayaGoals(gEl, { label: 'Meridian India goals, Q4 2026', goals: tree,
          onSelect: function (node) { var g = P.goal(node.id); if (!g || g.level !== 'person') return; ms.goal = g.id; ms.gErr = ms.gVals = null; api.render(); api.refocus('[data-pf-slider] input'); } });
      }
      var sl = root.querySelector('[data-pf-slider]'); if (sl && NayaUI.slider) NayaUI.slider(sl);
      /* 1:1 checklists: the arrays belong to D.perf, so ticks, adds and moves survive a re-render */
      root.querySelectorAll('[data-pf-cl]').forEach(function (el) {
        var pr = pair(api), o = P.oneOnOne(pr.m, pr.r), which = el.getAttribute('data-pf-cl');
        NayaChecklist(el, { label: which === 'agenda' ? 'Agenda for ' + P.day(o.next) : 'Action items', today: D.today, me: D.me.name, people: [person(pr.m).name, person(pr.r).name], items: o[which] });
      });
      /* 9-box */
      var nb = root.querySelector('[data-pf-nb]');
      if (nb && window.NayaNineBox) {
        var dn2 = dept(api), people = P.inDept(dn2).filter(P.ready).map(function (r) { var b = P.boxOf(r), p = person(r.person); return { id: p.id, name: p.name, role: p.position, perf: b.perf, pot: b.pot }; });
        var closed = P.depts[dn2].closed;
        NayaNineBox(nb, { title: dn2 + ' calibration, H2 2026', label: dn2 + ' calibration', view: ms.nbView || undefined, onView: function (v) { ms.nbView = v; }, people: people, targets: { '3-3': 10, '1-1': 10 },
          note: plural(people.length, 'person', 'people') + '. Starting point: manager ratings and potential. ' + (closed ? 'Calibration is closed, so no one can move.' : 'Every move asks for a reason and goes into the log.'),
          onMove: function (p, from, to) {
            if (closed) return dn2 + ' calibration is closed. Reopen it to move people.';
            setTimeout(function () { ms.pending = { id: p.id, from: from.key, to: to.key }; ms.dVal = ''; openDialog(api, 'move', '[data-pf-nb] [data-person="' + p.id + '"], [data-pf-nb] [data-nb-move="' + p.id + '"]'); }, 0);
            return true;
          } });
      }
    },
    act: function (api, name, v, el) {
      var ms = api.ms, arg = api.st.route.split('-').slice(1).join('-'), rid = arg.indexOf('review-') === 0 ? arg.slice(7) : null;
      if (name === 'tab') { ms.tab = v; api.route('performance-' + v); api.rerender('[data-mact="tab"][data-v="' + v + '"]'); return; }
      if (name === 'view') { var pts = v.split(':'); ms.view = pts[1]; ms.viewMgr = pts[2] || null; ms.viewDept = pts[3] || null; goTab(api, 'reviews', '[data-mact="tab"][data-v="reviews"]'); return; }
      if (name === 'tab2' || name === 'cal') { if (name === 'cal') ms.dept = v; goTab(api, name === 'cal' ? 'calibration' : v, '[data-mact="tab"][data-v="' + (name === 'cal' ? 'calibration' : v) + '"]'); return; }
      if (rid && reviewAct(api, name, v, el, rid)) return;
      if (name === 'goalof') { ms.goal = v; ms.tab = 'goals'; api.go('performance-goals'); return; }
      if (name === 'dlg') { if (v === 'addgoal') ms.dVals = null; ms.dVal = ''; openDialog(api, v, '[data-mact="dlg"][data-v="' + v + '"]'); return; }
      if (name === 'gstatus') {
        var g = P.goal(ms.goal), was = g.status, rs = P.setGoalStatus(g.id, v, D.me.name);
        if (rs.error) { api.toast(rs.error); return; }
        api.rerender('[data-mact="gstatus"]');
        api.toast((v === 'risk' ? 'Marked at risk: ' : 'Marked on track: ') + g.title + '.', 'Undo', function () { var u = rs.undo(); if (u && u.error) { api.toast(why(u, 'The goal status changed since. Nothing undone.')); return; } api.render(); api.refocus('[data-mact="gstatus"]'); api.toast('Status is ' + goalTone(was)[0].toLowerCase() + ' again.'); });
      }
    },
    change: function (api, name, el) {
      var ms = api.ms;
      if (name === 'goal') { ms.goal = el.value; ms.gErr = ms.gVals = null; api.rerender('[data-mchange="goal"]'); return; }
      if (name === 'dept') { ms.dept = el.value; api.rerender('[data-mchange="dept"]'); return; }
      if (name === 'pair') {
        var pr = pair(api), wrap = el.closest('[data-mchange]'), m = wrap.querySelector('[name="m"]').value, r = wrap.querySelector('[name="r"]').value;
        if (m !== pr.m) { var reps = P.reportsOf(m); r = reps[0].id; }
        ms.pair = { m: m, r: r }; ms.oErr = null; ms.oDate = null; ms.oNote = null; api.rerender(el.name === 'm' ? '[name="m"]' : '[name="r"]'); return;
      }
      if (name === 'remindpick') { var n = el.closest('form').querySelectorAll('input[name="m"]:checked').length, b = el.closest('form').querySelector('[type="submit"]'); if (b) b.textContent = n ? 'Send ' + plural(n, 'reminder', 'reminders') : 'Choose a manager'; }
    },
    submit: function (api, name, f) {
      var ms = api.ms, arg = api.st.route.split('-').slice(1).join('-'), rid = arg.indexOf('review-') === 0 ? arg.slice(7) : null, val = function (n) { var x = f.elements[n]; return x ? x.value.trim() : ''; };
      if (rid && reviewSubmit(api, name, f, rid)) return;
      if (name === 'remind') {
        var ids = Array.prototype.map.call(f.querySelectorAll('input[name="m"]:checked'), function (x) { return x.value; });
        if (!ids.length) return bad(api, { m: 'Choose at least one manager.' });
        var r3 = P.remind(ids, D.me.name); if (r3.error) { api.toast(r3.error); return; }
        ms.dialog = null; ms.from = null; api.render(); api.refocus('.pf-cycle h2, .title');
        api.toast('Reminders to ' + plural(r3.managers, 'manager', 'managers') + ' are queued and go out in 10 minutes.', 'Undo', function () { var u = r3.undo(); if (u && u.error) { api.toast(why(u, 'The reminders changed since. Nothing undone.')); return; } api.render(); api.toast('Cancelled. No reminders were sent.'); });
        return;
      }
      if (name === 'move' && ms.pending) {
        var mv = ms.pending, to = mv.to.split('-'), r4 = P.move(mv.id, to[0], to[1], val('reason'), D.me.name);
        if (r4.errors) return bad(api, r4.errors, val('reason')); if (r4.error) { api.toast(r4.error); return; }
        var sel = '[data-pf-nb] [data-person="' + mv.id + '"], [data-pf-nb] [data-nb-move="' + mv.id + '"]';
        ms.dialog = null; ms.pending = null; ms.dVal = null; api.render(); api.refocus(sel);
        api.toast('Moved ' + person(mv.id).name + ' to ' + r4.entry.toName + '. Logged with your reason.', 'Undo', function () { var u = r4.undo(); if (u && u.error) { api.toast(why(u, 'This changed since. Nothing undone.')); return; } api.render(); api.refocus(sel); api.toast(person(mv.id).name + ' is back in ' + r4.entry.fromName + '.'); });
        return;
      }
      if (name === 'closecal') {
        var dn = dept(api), r5 = P.closeCal(dn, D.me.name); if (r5.error) return bad(api, { form: r5.error });
        ms.dialog = null; api.render(); api.refocus('[data-mact="dlg"][data-v="reopencal"]');
        api.toast(dn + ' calibration is closed. Ratings are final and shared on ' + P.day(P.cycle.shareOn) + '.', 'Undo', function () { var u = r5.undo(); if (u && u.error) { api.toast(why(u, 'This changed since. Nothing undone.')); return; } api.render(); api.refocus('[data-mact="dlg"][data-v="closecal"]'); api.toast(dn + ' calibration is open again.'); });
        return;
      }
      if (name === 'reopencal') {
        var dr = dept(api), r6 = P.reopenCal(dr, val('reason'), D.me.name); if (r6.errors) return bad(api, r6.errors, val('reason')); if (r6.error) { api.toast(r6.error); return; }
        ms.dialog = null; ms.dVal = null; api.render(); api.refocus('[data-mact="dlg"][data-v="closecal"]'); api.toast(dr + ' calibration is open again. Ratings can change.');
        return;
      }
      if (name === 'addgoal') {
        var gv = { title: val('title'), owner: val('owner'), parent: val('parent'), due: val('due') }, r7 = P.addGoal(gv, D.me.name);
        if (r7.errors) { ms.dVals = gv; return bad(api, r7.errors); }
        if (r7.error) { api.toast(r7.error); return; }
        ms.dialog = null; ms.dVals = null; ms.goal = r7.goal.id; api.render(); api.refocus('[data-mchange="goal"]');
        api.toast('Goal added for ' + person(gv.owner).name + '.', 'Undo', function () { var u = r7.undo(); if (u && u.error) { api.toast(why(u, 'This goal has check-ins now. Nothing undone.')); return; } ms.goal = null; api.render(); api.toast('Goal removed.'); });
        return;
      }
      if (name === 'checkin') {
        var g = P.goal(ms.goal), r8 = P.checkIn(g.id, f.elements.value.value, val('note'), D.me.name), parent = P.goal(g.parent);
        if (r8.error) { api.toast(r8.error); return; }
        if (r8.errors) { ms.gErr = r8.errors; ms.gVals = { value: f.elements.value.value, note: val('note') }; api.render(); api.refocus('form[data-mform="checkin"] [aria-invalid="true"]'); return; }
        ms.gErr = ms.gVals = null; api.render(); api.refocus('form[data-mform="checkin"] [type="submit"]');
        api.toast('Check-in saved: ' + r8.checkin.value + '%. ' + (parent ? parent.title + ' is now at ' + P.roll(parent.id) + '%.' : ''), 'Undo', function () { var u = r8.undo(); if (u && u.error) { api.toast(why(u, 'There is a newer check-in. Nothing undone.')); return; } api.render(); api.toast('Check-in removed.'); });
        return;
      }
      if (name === 'next') {
        var pr = pair(api), r9 = P.setNext(pr.m, pr.r, val('date'));
        if (r9.error) { api.toast(r9.error); return; }
        if (r9.errors) { ms.oErr = r9.errors; ms.oDate = val('date'); api.render(); api.refocus('form[data-mform="next"] [aria-invalid="true"]'); return; }
        ms.oErr = null; ms.oDate = null; api.render(); api.refocus('form[data-mform="next"] [type="submit"]');
        api.toast('Next 1:1 moved to ' + P.day(val('date')) + '. ' + person(pr.m).name + ' and ' + person(pr.r).name + ' get the new invite.', 'Undo', function () { var u = r9.undo(); if (u && u.error) { api.toast(why(u, 'The 1:1 date changed since. Nothing undone.')); return; } api.render(); api.toast('The 1:1 is back on its earlier date.'); });
        return;
      }
      if (name === 'note1') {
        var pr2 = pair(api), r10 = P.addNote(pr2.m, pr2.r, val('text'), D.me.name);
        if (r10.error) { api.toast(r10.error); return; }
        if (r10.errors) { ms.oErr = r10.errors; api.render(); api.refocus('form[data-mform="note1"] [aria-invalid="true"]'); return; }
        ms.oErr = null; ms.oNote = null; api.render(); api.refocus('form[data-mform="note1"] textarea');
        api.toast('Note added to the 1:1.', 'Undo', function () { var u = r10.undo(); if (u && u.error) { api.toast(why(u, 'The note is already gone. Nothing undone.')); return; } api.render(); api.toast('Note removed.'); });
      }
    },
    closed: function (api) { api.ms.pending = null; api.ms.dErr = null; api.ms.dVal = null; },
    palette: function () {
      return [
        { label: 'Remind managers about reviews', kind: 'Action', icon: 'bell', group: 'Actions', keywords: 'performance review reminder overdue', go: 'performance-overview' },
        { label: 'Performance reviews', kind: 'Page', icon: 'target', group: 'Pages', keywords: 'review appraisal h2', go: 'performance-reviews' },
        { label: 'Calibration', kind: 'Page', icon: 'grid', group: 'Pages', keywords: 'nine box 9-box ratings', go: 'performance-calibration' },
        { label: 'Goals, Q4 2026', kind: 'Page', icon: 'target', group: 'Pages', keywords: 'okr objectives check-in', go: 'performance-goals' },
        { label: '1:1s', kind: 'Page', icon: 'chat', group: 'Pages', keywords: 'one on one meeting agenda', go: 'performance-ones' }
      ];
    }
  });
})();
