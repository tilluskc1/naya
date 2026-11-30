/* =====================================================================
   NAYA APP SCREENS · mobile first, one column
   NayaApp.mount(el, start, opts) renders the app shell with the bottom dock
   and one of: today, tasks, task-<id>, calendar, chat, people, person-<id>,
   payroll. All numbers come from window.NayaData plus this mount's state, so
   resolving a task updates Today, Tasks, People and Payroll together.
   opts: { hash: true } keeps the screen in location.hash (#tasks, #task-kavya)
         { inert: true } renders a non-interactive frame (flow map)
         { chatEmpty: true } starts Chat on its empty state
   ===================================================================== */
(function () {
  'use strict';
  var D = window.NayaData;
  var esc = function (v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var icon = function (n, cls) { return '<svg class="ic ' + (cls || '') + '" aria-hidden="true" focusable="false"><use href="#ni-' + n + '"/></svg>'; };
  var initials = function (name) { return name.split(' ').map(function (p) { return p[0]; }).join('').slice(0, 2); };
  var INR = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 });
  var MON = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  var MONTH = ['January','February','March','April','May','June','July','August','September','October','November','December'];
  var DAYS = ['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'];
  var toD = function (iso) { var p = iso.split('-').map(Number); return new Date(p[0], p[1] - 1, p[2]); };
  var iso = function (d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  var dow = function (d) { return (d.getDay() + 6) % 7; };
  var dayLabel = function (k) { var d = toD(k); return DAYS[dow(d)].slice(0, 3) + ' ' + d.getDate() + ' ' + MON[d.getMonth()]; };

  /* icons used by every screen */
  var SPRITE = '<svg xmlns="http://www.w3.org/2000/svg" id="naya-sprite" width="0" height="0" style="position:absolute" aria-hidden="true">' +
    '<symbol id="ni-today" viewBox="0 0 24 24"><path d="M3.5 11 12 4l8.5 7v8.5a1.5 1.5 0 0 1-1.5 1.5h-4.5v-6h-5v6H5a1.5 1.5 0 0 1-1.5-1.5z"/></symbol>' +
    '<symbol id="ni-tasks" viewBox="0 0 24 24"><rect x="4" y="4" width="16" height="16" rx="4"/><path d="m8.5 12.3 2.4 2.4 4.6-4.8"/></symbol>' +
    '<symbol id="ni-calendar" viewBox="0 0 24 24"><rect x="3.5" y="5" width="17" height="15.5" rx="3"/><path d="M3.5 10h17M8 3v4M16 3v4"/></symbol>' +
    '<symbol id="ni-people" viewBox="0 0 24 24"><circle cx="9" cy="8.5" r="3.5"/><path d="M2.5 20c.8-3.4 3.4-5.5 6.5-5.5s5.7 2.1 6.5 5.5M16 5a3.5 3.5 0 0 1 0 7M18 15c1.8.8 3 2.4 3.5 5"/></symbol>' +
    '<symbol id="ni-chat" viewBox="0 0 24 24"><path d="M4.5 6.5A2.5 2.5 0 0 1 7 4h10a2.5 2.5 0 0 1 2.5 2.5v7A2.5 2.5 0 0 1 17 16h-6l-4.5 3.5V16H7a2.5 2.5 0 0 1-2.5-2.5z"/></symbol>' +
    '<symbol id="ni-back" viewBox="0 0 24 24"><path d="m14.5 6-6 6 6 6"/></symbol>' +
    '<symbol id="ni-next" viewBox="0 0 24 24"><path d="m9.5 6 6 6-6 6"/></symbol>' +
    '<symbol id="ni-mic" viewBox="0 0 24 24"><rect x="9" y="3.5" width="6" height="11" rx="3"/><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3"/></symbol>' +
    '<symbol id="ni-send" viewBox="0 0 24 24"><path d="M12 19V5M6 11l6-6 6 6"/></symbol>' +
    '<symbol id="ni-lock" viewBox="0 0 24 24"><rect x="5" y="10.5" width="14" height="10" rx="2.5"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5"/></symbol>' +
    '<symbol id="ni-search" viewBox="0 0 24 24"><circle cx="11" cy="11" r="6.5"/><path d="m20 20-4.2-4.2"/></symbol>' +
    '<symbol id="ni-x" viewBox="0 0 24 24"><path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/></symbol>' +
    '<symbol id="ni-plus" viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></symbol>' +
    '<symbol id="ni-file" viewBox="0 0 24 24"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/></symbol>' +
    '</svg>';
  function ensureSprite() { if (!document.getElementById('naya-sprite')) document.body.insertAdjacentHTML('afterbegin', SPRITE); }

  var DOCK = [['today', 'Today', 'today'], ['tasks', 'Tasks', 'tasks'], ['calendar', 'Calendar', 'calendar'], ['people', 'People', 'people'], ['chat', 'Chat', 'chat']];
  var TAB_OF = { today: 'today', payroll: 'today', tasks: 'tasks', task: 'tasks', calendar: 'calendar', people: 'people', person: 'people', chat: 'chat' };
  var BLOCKERS = { kavya: ['kavya'], pooja: ['pooja'], checkouts: ['arjun', 'sneha'] };

  function mount(root, start, opts) {
    opts = opts || {};
    ensureSprite();
    var st = { route: start || 'today', back: [], resolved: {}, taskTab: 'todo', calView: 'week', calSel: '2026-11-24', chat: opts.chatEmpty ? [] : D.chat.thread.slice(), filter: 'all', q: '', drawer: opts.drawer || null, why: false, ap: false };

    /* ---------- derived numbers (one source of truth) ---------- */
    function notReady() { var out = []; Object.keys(BLOCKERS).forEach(function (t) { if (!st.resolved[t]) out = out.concat(BLOCKERS[t]); }); return out; }
    function ready() { return D.company.people - notReady().length; }
    function todo() { return D.tasks.filter(function (t) { return t.state === 'todo' && !st.resolved[t.id]; }); }
    function statusOf(p) { return notReady().indexOf(p.id) > -1 ? 'decision' : 'ready'; }

    /* ---------- shared pieces ---------- */
    function head(title, sub, opt) {
      opt = opt || {};
      return '<header class="top' + (opt.back ? ' top--back' : '') + '">' +
        (opt.back ? '<button type="button" class="iconbtn" data-act="back" aria-label="Back">' + icon('back') + '</button>' : '') +
        '<h1 class="title" tabindex="-1">' + esc(title) + (sub ? '<span>' + esc(sub) + '</span>' : '') + '</h1>' + (opt.end || '') + '</header>';
    }
    function ring() {
      var r = 28, C = 2 * Math.PI * r, left = notReady().length / D.company.people;
      return '<svg class="ring" viewBox="0 0 64 64" role="img" aria-label="' + ready() + ' of ' + D.company.people + ' people ready, ' + notReady().length + ' left"><circle class="ring__ok" cx="32" cy="32" r="' + r + '"/>' +
        (left ? '<circle class="ring__left" cx="32" cy="32" r="' + r + '" stroke-dasharray="' + Math.max(C * left, 3).toFixed(1) + ' ' + C.toFixed(1) + '" transform="rotate(-90 32 32)"/>' : '') +
        '<text x="32" y="33" text-anchor="middle">' + ready() + '/' + D.company.people + '</text><text class="ring__sub" x="32" y="44" text-anchor="middle">' + notReady().length + ' left</text></svg>';
    }
    function strip(sel, mode) {
      var start = toD('2026-11-23'), html = '';
      for (var i = 0; i < 7; i++) {
        var d = new Date(start); d.setDate(start.getDate() + i); var k = iso(d), isToday = k === D.today, isPay = k === D.run.payday;
        var lab = DAYS[i] + ' ' + d.getDate() + ' ' + MONTH[d.getMonth()] + (isToday ? ', today' : '') + (isPay ? ', payday' : '') + ((D.agenda[k] || []).length ? ', ' + D.agenda[k].length + ' on the agenda' : '');
        html += '<li><button type="button" class="day' + (isToday ? ' is-today' : '') + (isPay ? ' is-pay' : '') + '" data-day="' + k + '" aria-label="' + esc(lab) + '"' + (mode === 'select' ? ' aria-pressed="' + (k === sel) + '"' : '') + (isToday ? ' aria-current="date"' : '') + '><small aria-hidden="true">' + DAYS[i][0] + '</small><b aria-hidden="true">' + d.getDate() + '</b>' + (isToday ? '<em aria-hidden="true">Today</em>' : isPay ? '<em aria-hidden="true">Payday</em>' : '') + '</button></li>';
      }
      return '<ol class="strip" aria-label="This week">' + html + '</ol>';
    }
    function dock() {
      var tab = TAB_OF[st.route.split('-')[0]] || 'today';
      return '<nav class="dock" aria-label="Main"><p class="dock__brand"><span class="mark" aria-hidden="true">N</span><span>Naya<small>' + esc(D.company.name) + '</small></span></p>' + DOCK.map(function (d) {
        var on = d[0] === tab;
        return '<button type="button" class="dock__item" data-go="' + d[0] + '"' + (on ? ' aria-current="page"' : '') + '>' + icon(d[2]) + '<span class="dock__lab">' + d[1] + '</span></button>';
      }).join('') + '</nav>';
    }
    function cta(label, go, extra) { return '<button type="button" class="cta"' + (go ? ' data-go="' + go + '"' : '') + (extra || '') + '>' + label + '</button>'; }

    /* ---------- screens ---------- */
    var S = {};
    S.today = function () {
      var list = todo(), t = list[0], next = list[1];
      var hero = t ? '<article class="hero" aria-labelledby="t-hero-' + uid + '"><p class="eyebrow">Today’s focus · 1 of ' + list.length + '</p><h2 id="t-hero-' + uid + '">' + esc(t.hero || t.title) + '</h2>' + cta(esc(t.cta) + ' <span>· ' + t.mins + ' min</span>', 'task-' + t.id) + '</article>'
        : '<article class="hero" aria-labelledby="t-hero-' + uid + '"><p class="eyebrow">Today’s focus</p><h2 id="t-hero-' + uid + '">Nothing blocks the run</h2><p class="lede">Every decision is made. Approve the run next.</p>' + cta('Review the run', 'payroll') + '</article>';
      return '<section class="screen screen--today" aria-label="Today">' +
        head('Today', D.todayLabel, { end: ring() + '<button type="button" class="me" data-act="appearance" aria-haspopup="dialog" aria-expanded="' + st.ap + '" aria-label="Appearance settings, signed in as ' + esc(D.me.name) + '">' + esc(D.me.initials) + '</button>' }) +
        '<div class="cols tp"><div class="col-main"><div class="stack">' +
          '<button type="button" class="back-card" data-go="payroll"><span>' + esc(D.run.name) + ' · ' + D.run.approvalsDone + ' of ' + D.run.approvals.length + ' approved</span>' + icon('next', 'ic--sm') + '</button>' +
          hero +
          (next ? '<button type="button" class="peek" data-go="task-' + next.id + '"><span>Next up · ' + esc(next.title) + '</span></button>' : '<p class="peek peek--quiet">No other items today</p>') +
        '</div></div><div class="col-side">' + strip(null, 'go') + '</div></div>' +
        webToday(list) +
      '</section>';
    };
    /* web Today (1024px and wider): the owner's Glass desktop mockup, data driven */
    function webToday(list) {
      var t = list[0], rest = list.slice(1, 3), left = notReady(), names = left.map(function (id) { return D.person[id].name.split(' ')[0]; });
      var start = toD('2026-11-23'), days = '', ev = '';
      for (var i = 0; i < 7; i++) {
        var d = new Date(start); d.setDate(start.getDate() + i); var k = iso(d), isT = k === D.today, isP = k === D.run.payday;
        days += '<li class="' + (isT ? 'is-today' : '') + (isP ? ' is-pay' : '') + '"' + (isT ? ' aria-current="date"' : '') + '><small aria-hidden="true">' + DAYS[i][0] + '</small><b><span class="sr">' + DAYS[i] + ' </span>' + d.getDate() + '</b>' + (isT ? '<em>Today</em>' : isP ? '<em>Payday</em>' : '') + '</li>';
        if (i > 0 && i < 4 && (D.agenda[k] || []).length) { var a = D.agenda[k][D.agenda[k].length - 1]; ev += '<li><span>' + esc(dayLabel(k).split(' ').slice(0, 2).join(' ')) + '</span>' + (a.go ? '<button type="button" class="tw-evb" data-go="' + a.go + '">' + esc(a.title) + ' · ' + esc(a.time) + '</button>' : '<b>' + esc(a.title) + '</b>') + '</li>'; }
      }
      var focus = t ? '<article class="tw-focus" aria-labelledby="tw-f-' + uid + '"><div class="tw-focus__top"><span>Today’s focus · 1 of ' + list.length + '</span>' + (t.person ? '<span class="tw-avatar" aria-hidden="true">' + esc(initials(D.person[t.person].name)) + '</span>' : '') + '</div>' +
          '<h3 id="tw-f-' + uid + '">' + esc(t.hero || t.title) + '</h3><p>' + esc(t.why) + ' Fix it by ' + esc(t.due) + ' to keep it in the ' + esc(D.run.paydayLabel.split(' ')[0]) + ' run.</p>' +
          '<dl class="tw-fields">' + t.records.map(function (r) { return '<div><dt>' + esc(r.label) + '</dt><dd>' + r.parts.map(function (p) { return p[1] ? '<mark>' + esc(p[0]) + '</mark>' : esc(p[0]); }).join('') + '</dd></div>'; }).join('') + '</dl>' +
          '<div class="tw-act"><button type="button" class="tw-fix" data-go="task-' + t.id + '">' + esc(t.cta) + ' <span>· ' + t.mins + ' min</span></button><span class="tw-due">Due ' + esc(t.due) + '</span></div></article>'
        : '<article class="tw-focus" aria-labelledby="tw-f-' + uid + '"><div class="tw-focus__top"><span>Today’s focus</span></div><h3 id="tw-f-' + uid + '">Nothing blocks the run</h3><p>Every decision is made. Approve the run next.</p><div class="tw-act"><button type="button" class="tw-fix" data-go="payroll">Review the run</button></div></article>';
      return '<div class="tw">' +
        '<div class="tw-head"><p class="tw-meta"><b>Payroll goes out ' + esc(D.run.paydayLabel) + '</b><i aria-hidden="true">•</i><span>Net payable ' + esc(D.run.netShort) + ', ' + esc(D.run.status) + '</span><i aria-hidden="true">•</i><span>Times in IST</span></p>' +
          '<div class="tw-ready"><b>' + ready() + ' of ' + D.company.people + ' ready</b><small>' + (left.length ? '<span class="tw-dot" aria-hidden="true"></span>' + left.length + ' left · ' + esc(names.join(', ')) : 'Everyone is ready') + '</small></div></div>' +
        '<div class="tw-cols"><div class="tw-l">' +
          '<section class="tw-panel tw-run" aria-labelledby="tw-r-' + uid + '"><div class="tw-run__head"><span class="tw-spin" aria-hidden="true"></span><h2 id="tw-r-' + uid + '"><b>' + esc(D.run.name) + '</b><span>' + esc(D.run.netShort) + ' ' + esc(D.run.status) + '</span></h2><span class="tw-run__who">You approve, then ' + esc(D.run.approvals[1].name) + ', ' + esc(D.run.approvals[1].role) + '</span></div>' +
            focus +
            (rest.length ? '<div class="tw-rows">' + rest.map(function (x, i) { return '<button type="button" class="tw-row" data-go="task-' + x.id + '"><span class="tw-row__l">' + (i ? 'Still to do' : 'Next up') + '</span><span class="tw-row__t">' + esc(x.title) + '</span><span class="tw-row__d">by ' + esc(x.due) + '</span></button>'; }).join('') + '</div>' : '') +
          '</section>' +
          '<button type="button" class="tw-ask" data-go="chat"><span class="tw-ask__n" aria-hidden="true">N</span><span class="tw-ask__p">Ask Naya...</span>' + icon('mic', 'tw-ask__mic') + '<span class="tw-ask__go" aria-hidden="true">' + icon('send', 'ic--sm') + '</span></button>' +
        '</div><div class="tw-side">' +
          '<section class="tw-panel tw-week" aria-labelledby="tw-w-' + uid + '"><div class="tw-sh"><h2 id="tw-w-' + uid + '">This week</h2><span>23–29 Nov</span></div><ol class="tw-days">' + days + '</ol><ul class="tw-ev">' + ev + '</ul></section>' +
          '<section class="tw-appr" aria-labelledby="tw-a-' + uid + '"><div class="tw-sh"><h2 id="tw-a-' + uid + '">Approvals</h2>' + icon('lock', 'ic--sm') + '</div>' +
            '<p class="tw-appr__n"><b>' + D.run.approvalsDone + ' of ' + D.run.approvals.length + '</b>before pay is released</p><ol class="tw-steps">' + D.run.approvals.map(function (a, i) {
              return '<li><span class="tw-step" aria-hidden="true"><span>' + (i + 1) + '</span></span><div><b>' + esc(a.name) + '</b><small>' + esc(a.role) + '</small></div><div class="tw-r"><b>' + esc(i === 0 && left.length ? 'After fixes' : a.state) + '</b><small>Due ' + esc(a.due) + '</small></div></li>';
            }).join('') + '</ol>' +
            '<button type="button" class="tw-open" data-go="payroll">Open the run' + icon('next', 'ic--sm') + '</button>' +
            '<p class="tw-note">' + icon('lock', 'ic--sm') + '<span><b>Naya never releases pay on its own.</b> It drafts, checks and reminds. People approve.</span></p></section>' +
        '</div></div></div>';
    }
    S.tasks = function () {
      var tab = st.taskTab, rows = D.tasks.filter(function (t) { return tab === 'done' ? (t.state === 'done' || st.resolved[t.id]) : tab === 'todo' ? (t.state === 'todo' && !st.resolved[t.id]) : t.state === tab; });
      var hero = tab === 'todo' ? rows[0] : null; if (hero) rows = rows.slice(1);
      var groups = [['today', 'Today'], ['week', 'This week'], ['later', 'Later']], shown = 0;
      var counts = { todo: todo().length, waiting: D.tasks.filter(function (t) { return t.state === 'waiting'; }).length, done: D.tasks.filter(function (t) { return t.state === 'done' || st.resolved[t.id]; }).length };
      var list = groups.map(function (g) {
        var gr = rows.filter(function (t) { return t.group === g[0]; }).slice(0, Math.max(0, 6 - shown)); shown += gr.length;
        if (!gr.length) return '';
        return '<section class="group" aria-label="' + g[1] + '"><h2 class="group__h">' + g[1] + '</h2><ul class="rows">' + gr.map(function (t) {
          var state = st.resolved[t.id] ? 'done' : t.state, sr = { todo: 'To do', waiting: 'Waiting', done: 'Done' }[state];
          var inner = '<span class="dot dot--' + state + '" aria-hidden="true"></span><span class="row__t">' + esc(t.title) + '</span><span class="row__d">' + esc(t.due) + '</span><span class="sr">, ' + sr + '</span>';
          return '<li>' + (t.state === 'todo' && !st.resolved[t.id] ? '<button type="button" class="row" data-go="task-' + t.id + '">' + inner + '</button>' : '<div class="row row--static">' + inner + '</div>') + '</li>';
        }).join('') + '</ul></section>';
      }).join('');
      return '<section class="screen" aria-label="Tasks">' + head('Tasks', counts.todo + ' to do') +
        '<div class="cols"><div class="col-main">' + '<div class="seg" role="group" aria-label="Show tasks">' + [['todo', 'To do'], ['waiting', 'Waiting'], ['done', 'Done']].map(function (x) { return '<button type="button" data-act="tasktab" data-v="' + x[0] + '" aria-pressed="' + (tab === x[0]) + '">' + x[1] + '</button>'; }).join('') + '</div>' +
        (hero ? '<article class="hero hero--compact" aria-labelledby="t-now-' + uid + '"><p class="eyebrow">Do now</p><h2 id="t-now-' + uid + '">' + esc(hero.hero || hero.title) + '</h2>' + cta(esc(hero.cta), 'task-' + hero.id) + '</article>' : '') +
        '</div><div class="col-side">' + (list ? '<div class="listcard">' + list + '</div>' : '<p class="empty">Nothing here yet.</p>') + '</div></div></section>';
    };
    S.task = function (id) {
      var t = D.task[id]; if (!t) return S.tasks();
      var done = !!st.resolved[id];
      var recs = '<div class="pair" role="group" aria-label="Records compared">' + t.records.map(function (r) {
        var plain = r.parts.map(function (p) { return p[0]; }).join('');
        return '<div class="tile"><p class="tile__l">' + esc(r.label) + '</p><p class="tile__v" aria-label="' + esc(plain) + '">' + r.parts.map(function (p) { return p[1] ? '<mark>' + esc(p[0]) + '</mark>' : esc(p[0]); }).join('') + '</p></div>';
      }).join('') + '</div>';
      return '<section class="screen" aria-label="Task">' + head(t.title, null, { back: true }) +
        '<div class="cols"><div class="col-main">' + '<article class="hero" aria-labelledby="t-issue-' + uid + '"><p class="eyebrow">' + (done ? 'Done' : 'Due ' + esc(t.due)) + '</p><h2 id="t-issue-' + uid + '">' + esc(t.why) + '</h2>' + recs +
          '<button type="button" class="linkbtn" data-act="why" aria-expanded="' + st.why + '" aria-controls="why-' + id + '">Why is ' + (t.person && D.person[t.person] ? 'she' : 'this') + ' flagged?</button>' +
          '<div class="why" id="why-' + id + '"' + (st.why ? '' : ' hidden') + '><p>' + esc(t.reason) + '</p><button type="button" class="source" data-go="' + (t.person ? 'person-' + t.person : 'payroll') + '">' + icon('file', 'ic--sm') + esc(t.source) + '</button></div>' +
        '</article></div><div class="col-side">' +
        '<div class="actions">' + (done ? '<p class="note">' + icon('lock', 'ic--sm') + 'Decision logged. Finance sees it on the run.</p>' : cta(esc(t.cta), null, ' data-act="resolve" data-id="' + id + '"') + '<button type="button" class="quiet" data-act="resolve" data-id="' + id + '" data-alt="1">' + esc(t.alt) + '</button>') + '</div></div></div></section>';
    };
    S.calendar = function () {
      var sel = st.calSel, body;
      if (st.calView === 'month') {
        var first = toD('2026-11-01'), lead = dow(first), cells = '';
        for (var i = 0; i < lead; i++) cells += '<li aria-hidden="true"></li>';
        for (var dd = 1; dd <= 30; dd++) {
          var k = '2026-11-' + String(dd).padStart(2, '0'), d = toD(k), has = (D.agenda[k] || []).length, isPay = k === D.run.payday, isToday = k === D.today;
          cells += '<li><button type="button" class="mday' + (isToday ? ' is-today' : '') + (isPay ? ' is-pay' : '') + '" data-day="' + k + '" aria-pressed="' + (k === sel) + '" aria-label="' + DAYS[dow(d)] + ' ' + dd + ' November' + (isToday ? ', today' : '') + (isPay ? ', payday' : '') + (has ? ', ' + has + ' on the agenda' : '') + '"' + (isToday ? ' aria-current="date"' : '') + '><b aria-hidden="true">' + dd + '</b>' + (has ? '<i aria-hidden="true"></i>' : '') + '</button></li>';
        }
        body = '<div class="month"><ol class="month__dow" aria-hidden="true">' + DAYS.map(function (x) { return '<li>' + x[0] + '</li>'; }).join('') + '</ol><ol class="month__grid" aria-label="November 2026">' + cells + '</ol></div>';
      } else body = strip(sel, 'select');
      var ag = D.agenda[sel] || [];
      return '<section class="screen" aria-label="Calendar">' + head('Calendar', 'November 2026') +
        '<div class="cols"><div class="col-main">' + '<div class="seg" role="group" aria-label="Calendar view"><button type="button" data-act="calview" data-v="week" aria-pressed="' + (st.calView === 'week') + '">Week</button><button type="button" data-act="calview" data-v="month" aria-pressed="' + (st.calView === 'month') + '">Month</button></div>' + body +
        '</div><div class="col-side">' + '<section class="agenda" aria-live="polite" aria-label="Agenda for ' + esc(dayLabel(sel)) + '"><h2 class="group__h">' + esc(dayLabel(sel)) + (sel === D.run.payday ? ' · payday' : '') + '</h2>' +
        (ag.length ? '<ul class="rows">' + ag.map(function (a) {
          var inner = '<span class="row__time">' + esc(a.time) + '</span><span class="row__t">' + esc(a.title) + '</span><span class="chip">' + esc(a.chip) + '</span>';
          return '<li>' + (a.go ? '<button type="button" class="row row--agenda" data-go="' + a.go + '">' + inner + '</button>' : '<div class="row row--agenda row--static">' + inner + '</div>') + '</li>';
        }).join('') + '</ul>' : '<p class="empty">Nothing planned.</p>') + '</section></div></div></section>';
    };
    S.chat = function () {
      var thread = st.chat.length ? '<ol class="thread" aria-live="polite">' + st.chat.map(function (m) {
        if (m.who === 'me') return '<li class="bubble bubble--me"><p>' + esc(m.text) + '</p></li>';
        return '<li class="bubble bubble--naya"><span class="mark" aria-hidden="true">N</span><div><p>' + esc(m.text) + '</p>' +
          (m.source ? '<button type="button" class="source" data-go="' + m.source.go + '">' + icon('file', 'ic--sm') + esc(m.source.label) + '</button>' : '') +
          (m.actions ? '<div class="chips">' + m.actions.map(function (a) { return '<button type="button" class="chip chip--act" data-go="' + a.go + '">' + esc(a.label) + '</button>'; }).join('') + '</div>' : '') + '</div></li>';
      }).join('') + '</ol>'
        : '<div class="chat-empty"><span class="mark mark--lg" aria-hidden="true">N</span><h2>Ask about November payroll</h2><ul class="prompts">' + D.chat.prompts.map(function (p) { return '<li><button type="button" class="prompt" data-act="ask" data-q="' + esc(p) + '">' + esc(p) + '</button></li>'; }).join('') + '</ul></div>';
      return '<section class="screen screen--chat" aria-label="Chat">' + head('Ask Naya', null, { end: '<button type="button" class="iconbtn" data-act="newchat" aria-label="New chat">' + icon('plus') + '</button>' }) + thread +
        '<div class="composer-wrap"><p class="lockline">' + icon('lock', 'ic--sm') + 'Naya drafts. People approve.</p>' +
        '<form class="composer" data-act="askform"><label class="sr" for="ask-' + uid + '">Ask Naya</label><input id="ask-' + uid + '" name="q" placeholder="Ask Naya…" autocomplete="off">' +
        '<button type="button" class="iconbtn iconbtn--plain" data-act="mic" aria-label="Speak">' + icon('mic') + '</button><button type="submit" class="send" aria-label="Send">' + icon('send', 'ic--sm') + '</button></form></div></section>';
    };
    S.people = function () {
      var q = st.q.trim().toLowerCase(), f = st.filter;
      var list = D.people.filter(function (p) {
        var tags = p.tags.slice(); if (statusOf(p) === 'decision') tags.push('attention');
        return (f === 'all' || tags.indexOf(f) > -1) && (!q || (p.name + ' ' + p.role + ' ' + p.office).toLowerCase().indexOf(q) > -1);
      });
      var badge = function (p) { var s = statusOf(p); return s === 'decision' ? '<span class="n-badge n-badge--warning">Needs decision</span>' : p.tags.indexOf('leaving') > -1 ? '<span class="n-badge">Leaving</span>' : p.tags.indexOf('new') > -1 ? '<span class="n-badge n-badge--info">New</span>' : '<span class="n-badge n-badge--success">Ready</span>'; };
      return '<section class="screen" aria-label="People">' + head('People', D.company.people + ' people') +
        '<dl class="stats"><div><dt>Ready</dt><dd>' + ready() + '</dd></div><div><dt>Needs decision</dt><dd>' + notReady().length + '</dd></div><div><dt>New joiners</dt><dd>' + D.company.newJoiners + '</dd></div></dl>' +
        '<label class="searchpill">' + icon('search', 'ic--sm') + '<span class="sr">Search people</span><input type="search" data-act="q" value="' + esc(st.q) + '" placeholder="Search people" autocomplete="off"></label>' +
        '<div class="chips" role="group" aria-label="Filter people">' + [['all', 'All'], ['new', 'New'], ['leaving', 'Leaving'], ['attention', 'Needs attention']].map(function (x) { return '<button type="button" class="chip" data-act="filter" data-v="' + x[0] + '" aria-pressed="' + (f === x[0]) + '">' + x[1] + '</button>'; }).join('') + '</div>' +
        (list.length ? '<ul class="cards">' + list.map(function (p) { return '<li><button type="button" class="pcard" data-act="person" data-v="' + p.id + '"><span class="n-avatar n-avatar--lg" aria-hidden="true">' + esc(initials(p.name)) + '</span><span class="pcard__t"><b>' + esc(p.name) + '</b><small>' + esc(p.role) + ' · ' + esc(p.office) + '</small></span>' + badge(p) + '</button></li>'; }).join('') + '</ul>'
          : '<p class="empty">No one matches. Try another name or filter.</p>') + '</section>';
    };
    S.payroll = function () {
      var n = notReady().length, ok = n === 0;
      return '<section class="screen" aria-label="Payroll">' + head(D.run.name, 'Provisional', { back: true }) +
        '<div class="cols"><div class="col-main">' + '<article class="hero hero--total" aria-label="Payroll total"><p class="eyebrow">Net pay · ' + D.company.people + ' people · ' + esc(D.run.paydayLabel) + '</p><p class="total">' + esc(D.run.netFull) + '</p></article>' +
        '<section class="card" aria-labelledby="t-appr-' + uid + '"><h2 id="t-appr-' + uid + '" class="card__h">' + D.run.approvalsDone + ' of ' + D.run.approvals.length + ' approved</h2><ol class="steps">' + D.run.approvals.map(function (a, i) {
          return '<li><span class="step" aria-hidden="true">' + (i + 1) + '</span><span class="row__t">' + esc(a.name) + (a.name === 'You' ? '' : ', ' + esc(a.role)) + '</span><span class="row__d">' + esc(i === 0 && !ok ? 'After fixes' : a.state) + '</span></li>';
        }).join('') + '</ol><p class="lockline lockline--card">' + icon('lock', 'ic--sm') + 'Naya never releases pay on its own.</p></section></div><div class="col-side">' +
        '<div class="actions"><button type="button" class="cta cta--wide" data-act="approve"' + (ok ? '' : ' disabled aria-describedby="why-approve"') + '>Approve run</button>' +
        (ok ? '' : '<p class="reason" id="why-approve">Resolve ' + n + ' open ' + (n === 1 ? 'item' : 'items') + ' first. <button type="button" class="linkbtn" data-go="tasks">See ' + (n === 1 ? 'it' : 'them') + '</button></p>') + '</div></div></div></section>';
    };

    function drawer(id) {
      var p = D.person[id]; if (!p) return '';
      return '<div class="scrim" data-act="close"></div><section class="sheet" role="dialog" aria-modal="true" aria-labelledby="sh-' + uid + '">' +
        '<div class="sheet__head"><span class="n-avatar n-avatar--lg" aria-hidden="true">' + esc(initials(p.name)) + '</span><h2 id="sh-' + uid + '" tabindex="-1">' + esc(p.name) + '</h2><button type="button" class="iconbtn" data-act="close" aria-label="Close">' + icon('x') + '</button></div>' +
        '<dl class="kv"><div><dt>Job</dt><dd>' + esc(p.role) + ' · ' + esc(p.office) + '</dd></div><div><dt>Pay this run</dt><dd>₹' + INR.format(p.pay) + '</dd></div><div><dt>PAN</dt><dd>' + esc(p.pan) + '</dd></div><div><dt>Bank</dt><dd>' + esc(p.bank) + '</dd></div></dl>' +
        cta('Open pay', 'payroll', ' data-close="1"') + '</section>';
    }
    function appearance() { return st.ap ? '<div class="pop pop--ap" role="dialog" aria-labelledby="ap-' + uid + '"><h2 id="ap-' + uid + '">Appearance</h2><div data-ap-panel></div></div>' : ''; }

    /* ---------- render + navigation ---------- */
    var uid = Math.random().toString(36).slice(2, 7), focusNext = false, lastFocus = null;
    function render() {
      var parts = st.route.split('-'), name = parts[0], arg = parts.slice(1).join('-');
      var body = name === 'task' ? S.task(arg) : name === 'person' ? S.people() : (S[name] || S.today)();
      if (name === 'person' && !st.drawer) st.drawer = arg;
      root.innerHTML = '<div class="app' + (name === 'chat' ? ' app--chat' : '') + '">' + body + dock() + '</div>' + (st.drawer ? drawer(st.drawer) : '') + appearance() + '<div class="toasts" role="status" aria-live="polite"></div>';
      var panel = root.querySelector('[data-ap-panel]'); if (panel && window.NayaAppearance) window.NayaAppearance.mount(panel);
      if (opts.inert) { root.querySelectorAll('button,input,a').forEach(function (b) { b.tabIndex = -1; }); return; }
      if (focusNext) { focusNext = false; var h = root.querySelector(st.drawer ? '.sheet h2' : '.title'); if (h) h.focus({ preventScroll: true }); }
    }
    function go(target, push) {
      if (!target) return;
      var name = target.split('-')[0];
      if (name === 'person') { st.drawer = target.slice(7); if (st.route !== 'people') { if (push !== false) st.back.push(st.route); st.route = 'people'; } focusNext = true; render(); return; }
      if (push !== false && target !== st.route) st.back.push(st.route);
      st.route = target; st.drawer = null; st.why = false; st.ap = false; focusNext = true;
      if (opts.hash) { try { history.replaceState(null, '', '#' + target); } catch (e) { /* hash optional */ } }
      render(); window.scrollTo(0, 0);
    }
    function toast(msg) { var r = root.querySelector('.toasts'); if (!r) return; var t = document.createElement('p'); t.className = 'toast'; t.textContent = msg; r.appendChild(t); setTimeout(function () { t.remove(); }, 3600); }
    function answer(q) {
      var known = q === D.chat.thread[0].text ? D.chat.thread[1] : D.chat.answers[q];
      st.chat.push({ who: 'me', text: q });
      st.chat.push(known ? { who: 'naya', text: known.text, source: known.source, actions: known.actions } : { who: 'naya', text: 'In this prototype I can answer questions about November payroll, the 4 open items and approvals.' });
      render(); var i = root.querySelector('.composer input'); if (i) i.focus();
    }

    if (opts.inert) { render(); return { go: go }; }
    root.addEventListener('click', function (e) {
      var t = e.target;
      var g = t.closest('[data-go]'); if (g) { e.preventDefault(); if (g.hasAttribute('data-close')) st.drawer = null; go(g.getAttribute('data-go')); return; }
      var a = t.closest('[data-act]'); if (!a) return;
      var act = a.getAttribute('data-act'), v = a.getAttribute('data-v');
      if (act === 'back') { var prev = st.back.pop() || 'today'; go(prev, false); }
      else if (act === 'tasktab') { st.taskTab = v; render(); root.querySelector('[data-v="' + v + '"]').focus(); }
      else if (act === 'calview') { st.calView = v; render(); root.querySelector('[data-act="calview"][data-v="' + v + '"]').focus(); }
      else if (act === 'filter') { st.filter = v; render(); root.querySelector('[data-act="filter"][data-v="' + v + '"]').focus(); }
      else if (act === 'person') { lastFocus = v; st.drawer = v; focusNext = true; render(); }
      else if (act === 'close') { st.drawer = null; render(); var b = root.querySelector('[data-act="person"][data-v="' + lastFocus + '"]'); if (b) b.focus(); }
      else if (act === 'why') { st.why = !st.why; render(); root.querySelector('[data-act="why"]').focus(); }
      else if (act === 'resolve') { var id = a.getAttribute('data-id'), tk = D.task[id]; st.resolved[id] = true; render(); toast(a.hasAttribute('data-alt') ? tk.alt + ': logged for Finance.' : tk.cta + ': done. Logged for Finance.'); root.querySelector('.title').focus(); }
      else if (act === 'approve') { toast('Run approved. Rohit Sen can approve next.'); }
      else if (act === 'newchat') { st.chat = []; render(); }
      else if (act === 'ask') { answer(a.getAttribute('data-q')); }
      else if (act === 'mic') { toast('Voice isn’t available in this prototype.'); }
      else if (act === 'appearance') { st.ap = !st.ap; render(); var p = root.querySelector(st.ap ? '.pop--ap button' : '.me'); if (p) p.focus(); }
    });
    root.addEventListener('click', function (e) { var d = e.target.closest('[data-day]'); if (!d) return; var k = d.getAttribute('data-day'); if (st.route === 'calendar') { st.calSel = k; render(); var b = root.querySelector('[data-day="' + k + '"]'); if (b) b.focus(); } else { st.calSel = k; go('calendar'); } });
    root.addEventListener('submit', function (e) { e.preventDefault(); var i = e.target.querySelector('input'); var q = i.value.trim(); if (q) answer(q); });
    root.addEventListener('input', function (e) { if (e.target.getAttribute('data-act') === 'q') { st.q = e.target.value; var pos = e.target.selectionStart; render(); var i = root.querySelector('[data-act="q"]'); i.focus(); i.setSelectionRange(pos, pos); } });
    root.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') { if (st.drawer) { st.drawer = null; render(); var b = root.querySelector('[data-act="person"][data-v="' + lastFocus + '"]'); if (b) b.focus(); } else if (st.ap) { st.ap = false; render(); root.querySelector('.me').focus(); } return; }
      if (e.key === 'Tab' && st.drawer) { var f = Array.prototype.slice.call(root.querySelectorAll('.sheet button')); var first = f[0], last = f[f.length - 1]; if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); } else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); } }
    });
    if (opts.hash) addEventListener('hashchange', function () { var h = location.hash.slice(1); if (h && h !== st.route) go(h, true); });
    render();
    return { go: go, state: st };
  }

  window.NayaApp = { mount: mount };
})();
