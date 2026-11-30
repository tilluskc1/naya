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
    '<symbol id="ni-leave" viewBox="0 0 24 24"><path d="M12 3a8 8 0 0 1 8 8H4a8 8 0 0 1 8-8zM12 11v9M9 20h6"/></symbol>' +
    '<symbol id="ni-pay" viewBox="0 0 24 24"><rect x="3" y="6" width="18" height="13.5" rx="3"/><path d="M3 10.5h18M7 15h3"/></symbol>' +
    '<symbol id="ni-edit" viewBox="0 0 24 24"><path d="M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4"/></symbol>' +
    '<symbol id="ni-phone" viewBox="0 0 24 24"><path d="M6.5 3.5h3l1.5 4-2 1.5a11 11 0 0 0 6 6l1.5-2 4 1.5v3a2 2 0 0 1-2 2A16 16 0 0 1 4.5 5.5a2 2 0 0 1 2-2z"/></symbol>' +
    '<symbol id="ni-mail" viewBox="0 0 24 24"><rect x="3.5" y="5.5" width="17" height="13" rx="2.5"/><path d="m4 7 8 6 8-6"/></symbol>' +
    '<symbol id="ni-filter" viewBox="0 0 24 24"><path d="M4 6h16M7 12h10M10 18h4"/></symbol>' +
    '<symbol id="ni-columns" viewBox="0 0 24 24"><rect x="4" y="4.5" width="16" height="15" rx="2.5"/><path d="M9.5 4.5v15M14.5 4.5v15"/></symbol>' +
    '<symbol id="ni-download" viewBox="0 0 24 24"><path d="M12 4v11M7 10.5l5 5 5-5M5 20h14"/></symbol>' +
    '<symbol id="ni-grid" viewBox="0 0 24 24"><rect x="4" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.5"/></symbol>' +
    '<symbol id="ni-list" viewBox="0 0 24 24"><path d="M9 6.5h11M9 12h11M9 17.5h11M4.5 6.5h.01M4.5 12h.01M4.5 17.5h.01"/></symbol>' +
    '<symbol id="ni-down" viewBox="0 0 24 24"><path d="m6 9.5 6 6 6-6"/></symbol>' +
    '<symbol id="ni-up" viewBox="0 0 24 24"><path d="m6 14.5 6-6 6 6"/></symbol>' +
    '</svg>';
  function ensureSprite() { if (!document.getElementById('naya-sprite')) document.body.insertAdjacentHTML('afterbegin', SPRITE); }

  var DOCK = [['today', 'Today', 'today'], ['tasks', 'Tasks', 'tasks'], ['calendar', 'Calendar', 'calendar'], ['timeoff', 'Time off', 'leave', 1], ['people', 'People', 'people'], ['payroll', 'Payroll', 'pay', 1], ['chat', 'Chat', 'chat']];
  var TAB_OF = { today: 'today', payroll: 'payroll', tasks: 'tasks', task: 'tasks', calendar: 'calendar', timeoff: 'timeoff', people: 'people', person: 'people', chat: 'chat' };
  var BLOCKERS = { kavya: ['kavya'], pooja: ['pooja'], checkouts: ['arjun', 'sneha'] };

  function mount(root, start, opts) {
    opts = opts || {};
    ensureSprite();
    var st = { route: start || 'today', back: [], resolved: {}, taskTab: 'todo', calView: 'week', calSel: '2026-11-24', filter: 'all', q: '', drawer: opts.drawer || null, why: false, ap: false,
      calTab: 'calendar', calQ: '', calOff: {}, calFilters: false, peopleView: null, dirBy: 'all', dirLayout: 'grid', dirMore: false,
      ptab: 'job', edit: null, inline: null, addSkill: false, pmenu: false, toTab: 'overview', payTab: 'run', dialog: null, dlgErr: null,
      threads: JSON.parse(JSON.stringify(D.chat.threads)), chatId: 't1', chatQ: '', chatTag: 'all' };
    if (opts.state) Object.keys(opts.state).forEach(function (k) { st[k] = opts.state[k]; });
    if (opts.chatEmpty) { st.threads.unshift({ id: 'tnew', title: 'New chat', when: 'Now', tag: 'payroll', msgs: [] }); st.chatId = 'tnew'; }
    st.chat = st.threads.filter(function (t) { return t.id === st.chatId; })[0].msgs;

    /* ---------- derived numbers (one source of truth) ---------- */
    function notReady() { var out = []; Object.keys(BLOCKERS).forEach(function (t) { if (!st.resolved[t]) out = out.concat(BLOCKERS[t]); }); return out; }
    function ready() { return D.company.people - notReady().length; }
    function todo() { return D.tasks.filter(function (t) { return t.state === 'todo' && !st.resolved[t.id]; }); }
    function statusOf(p) { return notReady().indexOf(p.id) > -1 ? 'decision' : 'ready'; }

    /* ---------- shared pieces ---------- */
    function head(title, sub, opt) {
      opt = opt || {};
      return '<header class="top' + (opt.back ? ' top--back' : '') + (opt.greet ? ' top--greet' : '') + '">' +
        (opt.back ? '<button type="button" class="iconbtn" data-act="back" aria-label="Back">' + icon('back') + '</button>' : '') +
        '<h1 class="title" tabindex="-1">' + esc(title) + (sub ? '<span>' + esc(sub) + '</span>' : '') + '</h1>' + (opt.end || '') + '</header>';
    }
    function greet() { var h = new Date().getHours(); return (h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening') + ', ' + D.me.name.split(' ')[0]; }
    function updates() { var n = todo().length; return n ? n + (n === 1 ? ' thing needs' : ' things need') + ' you before payday' : 'Nothing needs you. Payroll goes out ' + D.run.paydayShort; }
    function ring() {
      var r = 28, C = 2 * Math.PI * r, left = notReady().length / D.company.people;
      return '<svg class="ring" viewBox="0 0 64 64" role="img" aria-label="' + ready() + ' of ' + D.company.people + ' people ready, ' + notReady().length + ' left"><circle class="ring__ok" cx="32" cy="32" r="' + r + '"/>' +
        (left ? '<circle class="ring__left" cx="32" cy="32" r="' + r + '" stroke-dasharray="' + Math.max(C * left, 3).toFixed(1) + ' ' + C.toFixed(1) + '" transform="rotate(-90 32 32)"/>' : '') +
        '<text class="ring__s" x="32" y="33" text-anchor="middle">' + ready() + '/' + D.company.people + '</text><text class="ring__sub ring__s" x="32" y="44" text-anchor="middle">' + notReady().length + ' left</text><text class="ring__big" x="32" y="40" text-anchor="middle">' + ready() + '</text></svg>';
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
        return '<button type="button" class="dock__item' + (d[3] ? ' dock__item--web' : '') + '" data-go="' + d[0] + '"' + (on ? ' aria-current="page"' : '') + '>' + icon(d[2]) + '<span class="dock__lab">' + d[1] + '</span></button>';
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
        head(greet(), updates(), { greet: true, end: ring() + '<button type="button" class="me" data-act="appearance" aria-haspopup="dialog" aria-expanded="' + st.ap + '" aria-label="Appearance settings, signed in as ' + esc(D.me.name) + '">' + esc(D.me.initials) + '</button>' }) +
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
        '<div class="tw-head"><p class="tw-meta"><span>' + esc(D.todayLabel) + '</span><i aria-hidden="true">•</i><b>Payroll goes out ' + esc(D.run.paydayLabel) + '</b><i aria-hidden="true">•</i><span>Net payable ' + esc(D.run.netShort) + ', ' + esc(D.run.status) + '</span><i aria-hidden="true">•</i><span>Times in IST</span></p>' +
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
      if (WEB()) return '<section class="screen" aria-label="Tasks">' + head('Tasks', counts.todo + ' to do') + taskStats() + tasksTable() + '</section>';
      return '<section class="screen" aria-label="Tasks">' + head('Tasks', counts.todo + ' to do') + taskStats() +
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
    function thread() { return st.threads.filter(function (t) { return t.id === st.chatId; })[0]; }
    function chatList() {
      var q = st.chatQ.toLowerCase(), list = st.threads.filter(function (t) { var last = t.msgs[t.msgs.length - 1]; return (st.chatTag === 'all' || t.tag === st.chatTag) && (!q || (t.title + ' ' + (last ? last.text : '')).toLowerCase().indexOf(q) > -1); });
      return '<section class="chatlist" aria-label="Chats"><div class="chatlist__top"><label class="tb__q tb__q--glass">' + icon('search', 'ic--sm') + '<span class="sr">Search chats</span><input type="search" data-chatq value="' + esc(st.chatQ) + '" placeholder="Search chats" autocomplete="off"></label><button type="button" class="iconbtn" data-act="newchat" aria-label="New chat">' + icon('plus') + '</button></div>' +
        seg('chattag', [['all', 'All'], ['payroll', 'Payroll'], ['people', 'People']], st.chatTag, 'Filter chats') +
        (list.length ? '<ul class="chatlist__ul">' + list.map(function (t) { var last = t.msgs[t.msgs.length - 1]; return '<li><button type="button" class="chatitem" data-act="chatopen" data-v="' + t.id + '"' + (t.id === st.chatId && WEB() ? ' aria-current="true"' : '') + '><span class="chatitem__top"><b>' + esc(t.title) + '</b><small>' + esc(t.when) + '</small></span><span class="chatitem__p">' + esc(last ? (last.who === 'me' ? 'You: ' : 'Naya: ') + last.text : 'No messages yet') + '</span></button></li>'; }).join('') + '</ul>' : '<p class="empty">No chats match.</p>') + '</section>';
    }
    S.chat = function () {
      var web = WEB(), t = thread();
      if (!web && !t) return '<section class="screen screen--chat" aria-label="Chat">' + head('Chats') + chatList() + '</section>';
      var msgs = t ? t.msgs : [];
      var body = msgs.length ? '<ol class="thread" aria-live="polite">' + msgs.map(function (m) {
        if (m.who === 'me') return '<li class="bubble bubble--me"><p>' + esc(m.text) + '</p></li>';
        return '<li class="bubble bubble--naya"><span class="mark" aria-hidden="true">N</span><div><p>' + esc(m.text) + '</p>' +
          (m.source ? '<button type="button" class="source" data-go="' + m.source.go + '">' + icon('file', 'ic--sm') + esc(m.source.label) + '</button>' : '') +
          (m.actions ? '<div class="chips">' + m.actions.map(function (a) { return '<button type="button" class="chip chip--act" data-go="' + a.go + '">' + esc(a.label) + '</button>'; }).join('') + '</div>' : '') + '</div></li>';
      }).join('') + '</ol>'
        : '<div class="chat-empty"><span class="mark mark--lg" aria-hidden="true">N</span><h2>Ask about November payroll</h2><ul class="prompts">' + D.chat.prompts.map(function (p) { return '<li><button type="button" class="prompt" data-act="ask" data-q="' + esc(p) + '">' + esc(p) + '</button></li>'; }).join('') + '</ul></div>';
      var main = '<div class="chatmain">' + body + '<div class="composer-wrap"><p class="lockline">' + icon('lock', 'ic--sm') + 'Naya drafts. People approve.</p>' +
        '<form class="composer" data-act="askform"><label class="sr" for="ask-' + uid + '">Ask Naya</label><input id="ask-' + uid + '" name="q" placeholder="Ask Naya…" autocomplete="off">' +
        '<button type="button" class="iconbtn iconbtn--plain" data-act="mic" aria-label="Speak">' + icon('mic') + '</button><button type="submit" class="send" aria-label="Send">' + icon('send', 'ic--sm') + '</button></form></div></div>';
      return '<section class="screen screen--chat" aria-label="Chat">' + head(web ? 'Ask Naya' : (t && t.msgs.length ? t.title : 'Ask Naya'), null, { end: web ? '' : '<button type="button" class="iconbtn" data-act="chatlist" aria-label="All chats">' + icon('list') + '</button><button type="button" class="iconbtn" data-act="newchat" aria-label="New chat">' + icon('plus') + '</button>' }) +
        (web ? '<div class="chatgrid">' + chatList() + main + '</div>' : main) + '</section>';
    };
    S.payroll = function () {
      var n = notReady().length, ok = n === 0;
      var pt = st.payTab, tabs = seg('paytab', [['run', 'This run'], ['runs', 'Payroll runs'], ['payslips', 'Payslips'], ['salary', 'Salary structure'], ['deductions', 'Deductions']], pt, 'Payroll section');
      if (pt !== 'run') return '<section class="screen" aria-label="Payroll">' + head('Payroll', 'Meridian India · INR') + tabs + payrollTab(pt) + '</section>';
      return '<section class="screen" aria-label="Payroll">' + head(D.run.name, 'Provisional', { back: !WEB() }) + tabs +
        '<div class="cols"><div class="col-main">' + '<article class="hero hero--total" aria-label="Payroll total"><p class="eyebrow">Net pay · ' + D.company.people + ' people · ' + esc(D.run.paydayLabel) + '</p><p class="total">' + esc(D.run.netFull) + '</p></article>' +
        '<section class="card" aria-labelledby="t-appr-' + uid + '"><h2 id="t-appr-' + uid + '" class="card__h">' + D.run.approvalsDone + ' of ' + D.run.approvals.length + ' approved</h2><ol class="steps">' + D.run.approvals.map(function (a, i) {
          return '<li><span class="step" aria-hidden="true">' + (i + 1) + '</span><span class="row__t">' + esc(a.name) + (a.name === 'You' ? '' : ', ' + esc(a.role)) + '</span><span class="row__d">' + esc(i === 0 && !ok ? 'After fixes' : a.state) + '</span></li>';
        }).join('') + '</ol><p class="lockline lockline--card">' + icon('lock', 'ic--sm') + 'Naya never releases pay on its own.</p></section></div><div class="col-side">' +
        '<div class="actions"><button type="button" class="cta cta--wide" data-act="approve"' + (ok ? '' : ' disabled aria-describedby="why-approve"') + '>Approve run</button>' +
        (ok ? '' : '<p class="reason" id="why-approve">Resolve ' + n + ' open ' + (n === 1 ? 'item' : 'items') + ' first. <button type="button" class="linkbtn" data-go="tasks">See ' + (n === 1 ? 'it' : 'them') + '</button></p>') + '</div></div></div></section>';
    };

    /* =================== HRIS layer: tables, profile, calendar, time off =================== */
    var NOW = '2026-11-23T09:00';
    var WEB = function () { return (window.innerWidth || 0) >= 1024; };
    var fmtD = function (k) { if (!k) return ''; var d = toD(k.slice(0, 10)); return d.getDate() + ' ' + MON[d.getMonth()] + ' ' + d.getFullYear(); };
    var inr = function (n) { return '₹' + INR.format(n); };
    var person = function (id) { return D.person[id]; };
    function badge(text, tone) { return '<span class="n-badge' + (tone ? ' n-badge--' + tone : '') + '">' + esc(text) + '</span>'; }
    function seg(act, items, cur, label) {
      return '<div class="seg" role="group" aria-label="' + esc(label) + '">' + items.map(function (x) { return '<button type="button" data-act="' + act + '" data-v="' + x[0] + '" aria-pressed="' + (cur === x[0]) + '">' + x[1] + '</button>'; }).join('') + '</div>';
    }
    function btn(label, attrs, kind, ic) { return '<button type="button" class="tbtn' + (kind ? ' tbtn--' + kind : '') + '" ' + (attrs || '') + '>' + (ic ? icon(ic, 'ic--sm') : '') + label + '</button>'; }
    function payTone(s) { return s === 'Ready' ? 'success' : 'warning'; }

    /* ---------- generic data table: views, search, per-column filters, columns, export, paging ---------- */
    st.tb = {};
    function tb(key, cfg) { return st.tb[key] || (st.tb[key] = { q: '', sort: cfg.sort || null, dir: cfg.dir || 1, page: 0, hide: {}, f: {}, filters: false, cols: false, view: cfg.views ? cfg.views[0][0] : null }); }
    function table(key, cfg) {
      var t = tb(key, cfg), rows = cfg.rows.slice(), colOf = function (k) { return cfg.cols.filter(function (c) { return c.k === k; })[0]; };
      var val = function (c, r) { return c.get ? c.get(r) : r[c.k]; };
      if (cfg.views) { var vw = cfg.views.filter(function (x) { return x[0] === t.view; })[0] || cfg.views[0]; rows = rows.filter(vw[2]); }
      if (t.q) { var q = t.q.toLowerCase(); rows = rows.filter(function (r) { return cfg.cols.map(function (c) { return val(c, r); }).join(' ').toLowerCase().indexOf(q) > -1; }); }
      Object.keys(t.f).forEach(function (k) { var c = colOf(k); if (t.f[k] && c) rows = rows.filter(function (r) { return String(val(c, r)) === t.f[k]; }); });
      if (t.sort && colOf(t.sort)) { var sc = colOf(t.sort); rows.sort(function (a, b) { var x = val(sc, a), y = val(sc, b); return (x > y ? 1 : x < y ? -1 : 0) * t.dir; }); }
      var size = cfg.size || 50, pages = Math.max(1, Math.ceil(rows.length / size)); t.page = Math.min(t.page, pages - 1);
      var from = t.page * size, view = rows.slice(from, from + size);
      var vis = cfg.cols.filter(function (c) { return !(c.k in t.hide ? t.hide[c.k] : c.hidden); });
      var id = key + '-' + uid;
      var tools = '<div class="tb__tools">' +
        (cfg.views ? '<label class="tb__view"><span class="sr">Saved view</span><span class="n-select"><select class="n-input" data-tsel="' + key + '" data-tk="view">' + cfg.views.map(function (v) { return '<option value="' + v[0] + '"' + (v[0] === t.view ? ' selected' : '') + '>' + esc(v[1]) + '</option>'; }).join('') + '</select>' + icon('down', 'ic--sm') + '</span></label>' : '') +
        '<label class="tb__q">' + icon('search', 'ic--sm') + '<span class="sr">Search ' + esc(cfg.label) + '</span><input type="search" data-tq="' + key + '" value="' + esc(t.q) + '" placeholder="Search" autocomplete="off"></label>' +
        (cfg.cols.some(function (c) { return c.filter; }) ? btn('Filters', 'data-act="tfilters" data-v="' + key + '" aria-expanded="' + t.filters + '" aria-controls="' + id + '-f"', '', 'filter') : '') +
        '<span class="tb__wrap">' + btn('Columns', 'data-act="tcols" data-v="' + key + '" aria-expanded="' + t.cols + '" aria-controls="' + id + '-c"', '', 'columns') +
          (t.cols ? '<fieldset class="tb__menu" id="' + id + '-c"><legend class="sr">Show columns</legend>' + cfg.cols.filter(function (c) { return !c.fixed; }).map(function (c) { var on = !(c.k in t.hide ? t.hide[c.k] : c.hidden); return '<label class="tb__opt"><input type="checkbox" data-tcol="' + key + '" data-c="' + c.k + '"' + (on ? ' checked' : '') + '>' + esc(c.label) + '</label>'; }).join('') + '</fieldset>' : '') + '</span>' +
        btn('Export', 'data-act="texport" data-v="' + rows.length + '"', '', 'download') + (cfg.tools || '') + '</div>';
      var filters = t.filters ? '<div class="tb__filters" id="' + id + '-f">' + cfg.cols.filter(function (c) { return c.filter; }).map(function (c) {
        var opts = []; cfg.rows.forEach(function (r) { var v = String(val(c, r)); if (opts.indexOf(v) < 0) opts.push(v); }); opts.sort();
        return '<label class="n-field"><span class="tb__fl">' + esc(c.label) + '</span><span class="n-select"><select class="n-input" data-tsel="' + key + '" data-tk="f:' + c.k + '"><option value="">Any</option>' + opts.map(function (o) { return '<option' + (t.f[c.k] === o ? ' selected' : '') + '>' + esc(o) + '</option>'; }).join('') + '</select>' + icon('down', 'ic--sm') + '</span></label>';
      }).join('') + '</div>' : '';
      var head = '<tr>' + vis.map(function (c) { var s = t.sort === c.k ? (t.dir > 0 ? 'ascending' : 'descending') : 'none'; return '<th scope="col" aria-sort="' + s + '"' + (c.num ? ' class="n-r"' : '') + '>' + (c.nosort ? (c.sr ? '<span class="sr">' + esc(c.label) + '</span>' : esc(c.label)) : '<button type="button" data-act="tsort" data-v="' + key + '" data-c="' + c.k + '">' + esc(c.label) + icon(s === 'descending' ? 'up' : 'down', 'ic--sm tb__si') + '</button>') + '</th>'; }).join('') + '</tr>';
      var body = view.length ? view.map(function (r) { return '<tr>' + vis.map(function (c, i) { var html = c.fmt ? c.fmt(r) : esc(val(c, r)); return i === 0 && cfg.rowHeader ? '<th scope="row">' + html + '</th>' : '<td' + (c.num ? ' class="n-r"' : '') + '>' + html + '</td>'; }).join('') + '</tr>'; }).join('')
        : '<tr><td colspan="' + vis.length + '"><p class="tb__empty">' + esc(cfg.empty || 'Nothing matches. Clear the search or filters.') + '</p></td></tr>';
      var foot = '<div class="tb__foot"><p aria-live="polite">' + (rows.length ? (from + 1) + '–' + (from + view.length) + ' of ' + rows.length : '0 results') + '</p>' + (pages > 1 ? '<span class="tb__pager">' +
        '<button type="button" class="iconbtn iconbtn--plain" data-act="tpage" data-v="' + key + '" data-d="-1" aria-label="Previous page"' + (t.page === 0 ? ' disabled' : '') + '>' + icon('back') + '</button>' +
        '<button type="button" class="iconbtn iconbtn--plain" data-act="tpage" data-v="' + key + '" data-d="1" aria-label="Next page"' + (t.page >= pages - 1 ? ' disabled' : '') + '>' + icon('next') + '</button></span>' : '') + '</div>';
      return '<div class="plate tb">' + tools + filters +
        '<div class="tb__scroll" tabindex="0" role="region" aria-label="' + esc(cfg.label) + ' table, scrolls sideways"><table class="n-table"><caption class="sr">' + esc(cfg.label) + '</caption><thead>' + head + '</thead><tbody>' + body + '</tbody></table></div>' + foot + '</div>';
    }

    /* ---------- dialogs ---------- */
    function dialog(title, body, foot) {
      return '<div class="scrim" data-act="dclose"></div><section class="dlg" role="dialog" aria-modal="true" aria-labelledby="dlg-' + uid + '"><div class="sheet__head"><h2 id="dlg-' + uid + '" tabindex="-1">' + esc(title) + '</h2><button type="button" class="iconbtn" data-act="dclose" aria-label="Close">' + icon('x') + '</button></div>' + body + (foot || '') + '</section>';
    }
    function field(name, label, type, value, extra) {
      extra = extra || {};
      var fid = 'f-' + name + '-' + uid, req = extra.required ? ' required aria-required="true"' : '', err = extra.error ? ' aria-invalid="true" aria-describedby="' + fid + '-e"' : '';
      var input;
      if (type === 'select') input = '<span class="n-select"><select class="n-input" id="' + fid + '" name="' + name + '"' + req + '>' + extra.options.map(function (o) { var v = Array.isArray(o) ? o[0] : o, l = Array.isArray(o) ? o[1] : o; return '<option value="' + esc(v) + '"' + (String(v) === String(value) ? ' selected' : '') + '>' + esc(l) + '</option>'; }).join('') + '</select>' + icon('down', 'ic--sm') + '</span>';
      else if (type === 'textarea') input = '<textarea class="n-input n-textarea" id="' + fid + '" name="' + name + '" rows="3">' + esc(value) + '</textarea>';
      else if (type === 'switch') input = '<span class="n-switch"><input type="checkbox" role="switch" id="' + fid + '" name="' + name + '"' + (value ? ' checked' : '') + '></span>';
      else input = '<input class="n-input" id="' + fid + '" name="' + name + '" type="' + (type || 'text') + '" value="' + esc(value) + '"' + req + err + (extra.readonly ? ' readonly aria-describedby="' + fid + '-h"' : '') + '>';
      return '<div class="n-field' + (type === 'switch' ? ' n-field--row' : '') + '"><label class="n-label" for="' + fid + '">' + esc(label) + (extra.required ? ' <span aria-hidden="true">*</span>' : '') + '</label>' + input +
        (extra.readonly ? '<p class="n-hint" id="' + fid + '-h">' + esc(extra.readonly) + '</p>' : '') + (extra.error ? '<p class="n-error" id="' + fid + '-e">' + esc(extra.error) + '</p>' : '') + '</div>';
    }
    function formFoot(saveLabel) { return '<div class="dlg__foot"><button type="button" class="quiet" data-act="dclose">Cancel</button><button type="submit" class="cta">' + (saveLabel || 'Save') + '</button></div>'; }

    /* ---------- People: list, directory, org chart ---------- */
    var DEPTS = ['Engineering', 'Design', 'Support', 'Sales', 'Operations', 'Finance', 'People', 'Leadership'];
    var DIV = { Engineering: 'Product', Design: 'Product', Support: 'Customer', Sales: 'Business', Operations: 'Business', Finance: 'Corporate', People: 'Corporate', Leadership: 'Corporate' };
    function payStatus(p) { return D.payStatusOf(p, notReady()); }
    function avatar(p, cls) { return '<span class="n-avatar ' + (cls || '') + '" aria-hidden="true">' + esc(initials(p.name)) + '</span>'; }
    function peopleTable() {
      return table('people', {
        label: 'People', rowHeader: true, sort: 'first',
        views: [['all', 'All people', function () { return true; }], ['new', 'New joiners', function (p) { return p.start >= '2026-11-01'; }], ['attn', 'Payroll not ready', function (p) { return payStatus(p) !== 'Ready'; }], ['contract', 'Contractors', function (p) { return p.empType === 'Contract'; }], ['mgr', 'Managers', function (p) { return p.secRole === 'Manager'; }]],
        rows: D.people,
        cols: [
          { k: 'first', label: 'First name', fixed: true, fmt: function (p) { return '<button type="button" class="tb__person" data-go="person-' + p.id + '">' + avatar(p, 'n-avatar--sm') + '<span>' + esc(p.first) + '</span></button>'; } },
          { k: 'last', label: 'Last name' },
          { k: 'start', label: 'Start date', fmt: function (p) { return esc(fmtD(p.start)); } },
          { k: 'position', label: 'Position title', filter: true },
          { k: 'department', label: 'Department', filter: true },
          { k: 'division', label: 'Division', filter: true, hidden: true },
          { k: 'location', label: 'Location', filter: true },
          { k: 'empStatus', label: 'Employment status', filter: true, hidden: true, fmt: function (p) { return badge(p.empStatus, 'success'); } },
          { k: 'empType', label: 'Employment type', filter: true },
          { k: 'secRole', label: 'Security role', filter: true, hidden: true },
          { k: 'pay', label: 'Payroll status', filter: true, get: payStatus, fmt: function (p) { var s = payStatus(p); return badge(s, payTone(s)); } }
        ]
      });
    }
    function directory() {
      var q = st.q.trim().toLowerCase(), by = st.dirBy, f = st.filter;
      var list = D.people.filter(function (p) {
        var hay = by === 'all' ? p.name + ' ' + p.position + ' ' + p.location + ' ' + p.department : by === 'name' ? p.name : p[by];
        var tags = p.tags.slice(); if (statusOf(p) === 'decision') tags.push('attention');
        return (!q || hay.toLowerCase().indexOf(q) > -1) && (f === 'all' || tags.indexOf(f) > -1);
      });
      var shown = list.slice(0, st.dirMore ? list.length : 24);
      var card = function (p) { var s = payStatus(p); return '<li><button type="button" class="pcard" data-go="person-' + p.id + '">' + avatar(p, 'n-avatar--lg') + '<span class="pcard__t"><b>' + esc(p.name) + '</b><small>' + esc(p.position) + ' · ' + esc(p.department) + ' · ' + esc(p.location) + '</small></span>' + (s !== 'Ready' ? badge(s, 'warning') : p.tags.indexOf('new') > -1 ? badge('New', 'info') : p.tags.indexOf('leaving') > -1 ? badge('Leaving') : '') + '</button></li>'; };
      return '<div class="dir__tools"><label class="searchpill">' + icon('search', 'ic--sm') + '<span class="sr">Search the directory</span><input type="search" data-act="q" value="' + esc(st.q) + '" placeholder="Search people" autocomplete="off"></label>' +
        '<label class="dir__by"><span class="sr">Search by</span><span class="n-select"><select class="n-input" data-act="dirby">' + [['all', 'Everything'], ['name', 'Name'], ['location', 'Location'], ['position', 'Position'], ['department', 'Department']].map(function (o) { return '<option value="' + o[0] + '"' + (o[0] === by ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select>' + icon('down', 'ic--sm') + '</span></label>' +
        seg('dirlayout', [['grid', icon('grid', 'ic--sm') + '<span class="sr">Grid</span>'], ['list', icon('list', 'ic--sm') + '<span class="sr">List</span>']], st.dirLayout, 'Layout') + '</div>' +
        '<div class="chips" role="group" aria-label="Filter people">' + [['all', 'All'], ['new', 'New'], ['leaving', 'Leaving'], ['attention', 'Needs attention']].map(function (x) { return '<button type="button" class="chip" data-act="filter" data-v="' + x[0] + '" aria-pressed="' + (f === x[0]) + '">' + x[1] + '</button>'; }).join('') + '</div>' +
        (list.length ? '<ul class="cards' + (st.dirLayout === 'list' ? ' cards--list' : '') + '">' + shown.map(card).join('') + '</ul>' + (list.length > shown.length ? '<button type="button" class="quiet" data-act="dirmore">Show all ' + list.length + '</button>' : '')
          : '<p class="empty">No one matches. Try another name or filter.</p>');
    }
    function orgNode(p, level) {
      var kids = D.people.filter(function (x) { return x.managerId === p.id; });
      var me = '<button type="button" class="org__p" data-go="person-' + p.id + '">' + avatar(p, 'n-avatar--sm') + '<span><b>' + esc(p.name) + '</b><small>' + esc(p.position) + '</small></span></button>';
      if (!kids.length) return '<li>' + me + '</li>';
      return '<li>' + me + '<details' + (level < 1 ? ' open' : '') + '><summary>' + esc(p.first) + '’s team · ' + kids.length + '</summary><ul>' + kids.map(function (k) { return orgNode(k, level + 1); }).join('') + '</ul></details></li>';
    }
    function orgChart() {
      var root = D.people.filter(function (p) { return !p.managerId; })[0];
      return '<section class="plate org" aria-label="Org chart"><p class="org__hint">Reporting lines for ' + D.company.people + ' people. Choose a person to open their profile.</p><ul class="org__tree">' + orgNode(root, 0) + '</ul></section>';
    }
    S.people = function () {
      var v = st.peopleView || (WEB() ? 'list' : 'directory');
      return '<section class="screen" aria-label="People">' + head('People', D.company.people + ' people', { end: '<button type="button" class="tbtn tbtn--primary" data-act="dialog" data-v="addemp">' + icon('plus', 'ic--sm') + 'Add employee</button>' }) +
        (v === 'directory' ? '<dl class="stats"><div><dt>Ready</dt><dd>' + ready() + '</dd></div><div><dt>Needs decision</dt><dd>' + notReady().length + '</dd></div><div><dt>New joiners</dt><dd>' + D.company.newJoiners + '</dd></div></dl>' : '') +
        seg('peopleview', [['list', 'List'], ['directory', 'Directory'], ['org', 'Org chart']], v, 'People view') +
        (v === 'list' ? peopleTable() : v === 'org' ? orgChart() : directory()) + '</section>';
    };

    /* ---------- person profile: page on web, drawer on phone ---------- */
    var SECTIONS = {
      job: [['start', 'Start date', 'date'], ['empNo', 'Employee number'], ['position', 'Position'], ['location', 'Location', 'select', ['Bengaluru', 'Pune']], ['department', 'Department', 'select', DEPTS], ['managerId', 'Manager', 'select', 'MGR'], ['division', 'Division', 'select', ['Product', 'Customer', 'Business', 'Corporate']], ['empType', 'Employment type', 'select', ['Full-Time', 'Contract', 'Intern']], ['empStatus', 'Employment status', 'select', ['Active', 'On notice', 'Inactive']]],
      payroll: [['pan', 'PAN', 'masked'], ['uan', 'UAN', 'masked'], ['esic', 'ESIC number'], ['bank', 'Bank account', 'masked'], ['ifsc', 'IFSC'], ['payMode', 'Payment mode', 'select', ['Bank transfer', 'Cheque', 'Cash']], ['regime', 'Income tax regime', 'select', ['New', 'Old']], ['pf', 'PF applicability', 'select', ['Yes', 'No']], ['esi', 'ESI applicability', 'select', ['Yes', 'No']], ['pt', 'Professional tax applicable']],
      personal: [['first', 'First name'], ['middle', 'Middle name'], ['last', 'Last name'], ['nickname', 'Nickname'], ['email', 'Account email', 'email'], ['phone', 'Phone', 'tel'], ['gender', 'Gender', 'select', ['Female', 'Male', 'Non-binary', 'Prefer not to say']], ['dob', 'Date of birth', 'date'], ['education', 'Education level', 'select', ['Class 12', 'Diploma', 'Bachelor’s degree', 'Master’s degree', 'Doctorate']], ['addr1', 'Address 1'], ['addr2', 'Address 2'], ['city', 'City'], ['state', 'State'], ['pin', 'PIN code'], ['country', 'Country']],
      account: [['email', 'Account email', 'email'], ['secRole', 'Security role', 'select', ['Employee', 'Manager', 'HR User']], ['empStatus', 'Account status', 'select', ['Active', 'On notice', 'Inactive']]]
    };
    var INLINE = { start: 1, position: 1, empStatus: 1 };
    var PTABS = [['bio', 'Bio'], ['job', 'Job'], ['payroll', 'Payroll'], ['personal', 'Personal'], ['timeline', 'Timeline'], ['account', 'Account'], ['emergency', 'Emergency']];
    function shown(p, k, type) {
      var v = p[k]; if (type === 'date') return fmtD(v); if (k === 'managerId') return v ? person(v).name : 'No manager'; return v || '—';
    }
    function opts4(o) { return o === 'MGR' ? [['', 'No manager']].concat(D.people.filter(function (x) { return x.secRole === 'Manager'; }).map(function (x) { return [x.id, x.name]; })) : o; }
    function section(p, key, title) {
      var defs = SECTIONS[key];
      if (st.edit === key) return '<form class="psec" data-form="section" data-k="' + key + '" aria-label="Edit ' + esc(title) + '"><h2 class="psec__h">Edit ' + esc(title.toLowerCase()) + '</h2><div class="form-grid">' +
        defs.map(function (d) { return d[2] === 'masked' ? field(d[0], d[1], 'text', p[d[0]], { readonly: 'Masked. Changes need a verified document.' }) : field(d[0], d[1], d[2] === 'select' ? 'select' : d[2], p[d[0]], { options: opts4(d[3]), required: d[0] === 'first' || d[0] === 'last' || d[0] === 'email' }); }).join('') +
        '</div><div class="dlg__foot"><button type="button" class="quiet" data-act="editcancel">Cancel</button><button type="submit" class="cta">Save</button></div></form>';
      return '<section class="psec" aria-labelledby="ps-' + key + '-' + uid + '"><div class="psec__top"><h2 class="psec__h" id="ps-' + key + '-' + uid + '">' + esc(title) + '</h2><button type="button" class="iconbtn iconbtn--plain" data-act="edit" data-v="' + key + '" aria-label="Edit ' + esc(title.toLowerCase()) + '">' + icon('edit', 'ic--sm') + '</button></div><dl class="kv kv--grid">' +
        defs.map(function (d) {
          var k = d[0];
          if (key === 'job' && st.inline === k) return '<div class="kv__inline"><dt><label for="in-' + k + '-' + uid + '">' + esc(d[1]) + '</label></dt><dd><form data-form="inline" data-k="' + k + '" class="inline">' +
            (d[2] === 'select' ? '<span class="n-select"><select class="n-input" id="in-' + k + '-' + uid + '" name="' + k + '">' + opts4(d[3]).map(function (o) { return '<option' + (o === p[k] ? ' selected' : '') + '>' + esc(o) + '</option>'; }).join('') + '</select>' + icon('down', 'ic--sm') + '</span>' : '<input class="n-input" id="in-' + k + '-' + uid + '" name="' + k + '" type="' + (d[2] || 'text') + '" value="' + esc(p[k]) + '">') +
            '<button type="submit" class="tbtn tbtn--primary">Save</button><button type="button" class="tbtn" data-act="inlinecancel">Cancel</button></form></dd></div>';
          var val = k === 'managerId' && p[k] ? '<button type="button" class="linkbtn" data-go="person-' + p[k] + '">' + esc(person(p[k]).name) + '</button>' : esc(shown(p, k, d[2]));
          return '<div><dt>' + esc(d[1]) + '</dt><dd>' + val + (key === 'job' && INLINE[k] ? '<button type="button" class="iconbtn iconbtn--plain" data-act="inline" data-v="' + k + '" aria-label="Edit ' + esc(d[1].toLowerCase()) + '">' + icon('edit', 'ic--sm') + '</button>' : '') + '</dd></div>';
        }).join('') + '</dl></section>';
    }
    function bio(p) {
      var b = p.bio;
      if (st.edit === 'bio') return '<form class="psec" data-form="bio" aria-label="Edit bio"><h2 class="psec__h">Edit bio</h2>' + field('about', 'About me', 'textarea', b.about) + field('duties', 'Day-to-day responsibilities', 'textarea', b.duties) + field('link', 'Social link (URL)', 'url', b.links[0] ? b.links[0].url : '') +
        '<div class="dlg__foot"><button type="button" class="quiet" data-act="editcancel">Cancel</button><button type="submit" class="cta">Save</button></div></form>';
      return '<section class="psec" aria-labelledby="ps-bio-' + uid + '"><div class="psec__top"><h2 class="psec__h" id="ps-bio-' + uid + '">Bio</h2><button type="button" class="iconbtn iconbtn--plain" data-act="edit" data-v="bio" aria-label="Edit bio">' + icon('edit', 'ic--sm') + '</button></div>' +
        '<h3 class="psec__sub">Skills</h3><ul class="chips">' + b.skills.map(function (s) { return '<li class="chip">' + esc(s) + '</li>'; }).join('') + '</ul>' +
        (st.addSkill ? '<form class="inline" data-form="skill"><label class="sr" for="sk-' + uid + '">New skill</label><input class="n-input" id="sk-' + uid + '" name="skill" placeholder="Skill" required><button type="submit" class="tbtn tbtn--primary">Add</button><button type="button" class="tbtn" data-act="skillcancel">Cancel</button></form>' : btn('Add skill', 'data-act="addskill"', '', 'plus')) +
        '<h3 class="psec__sub">About me</h3><p class="psec__p">' + (b.about ? esc(b.about) : '<span class="muted">Not added yet</span>') + '</p>' +
        '<h3 class="psec__sub">Day-to-day responsibilities</h3><p class="psec__p">' + (b.duties ? esc(b.duties) : '<span class="muted">Not added yet</span>') + '</p>' +
        '<h3 class="psec__sub">Social links</h3>' + (b.links.length ? '<ul>' + b.links.map(function (l) { return '<li><a class="linkbtn" href="' + esc(l.url) + '" target="_blank" rel="noopener">' + esc(l.label) + '<span class="sr"> (opens in a new tab)</span></a></li>'; }).join('') + '</ul>' : '<p class="psec__p muted">No links</p>') + '</section>';
    }
    function emergency(p) {
      var list = p.emergency;
      return '<section class="psec" aria-labelledby="ps-em-' + uid + '"><div class="psec__top"><h2 class="psec__h" id="ps-em-' + uid + '">Emergency contacts</h2>' + btn('Add contact', 'data-act="dialog" data-v="contact"', '', 'plus') + '</div>' +
        (list.length ? '<ul class="rows">' + list.map(function (c, i) { return '<li class="row row--static"><span class="n-avatar n-avatar--sm" aria-hidden="true">' + esc(initials(c.name)) + '</span><span class="row__t">' + esc(c.name) + '<small class="row__s">' + esc(c.relation) + ' · ' + esc(c.phone) + '</small></span><button type="button" class="iconbtn iconbtn--plain" data-act="rmcontact" data-v="' + i + '" aria-label="Remove ' + esc(c.name) + '">' + icon('x', 'ic--sm') + '</button></li>'; }).join('') + '</ul>'
          : '<p class="empty empty--plate">No emergency contacts added</p>') + '</section>';
    }
    function timeline(p) {
      var items = p.history.slice();
      D.timeoff.requests.filter(function (r) { return r.person === p.id; }).forEach(function (r) { items.push({ date: r.start, who: p.name, what: typeName(r.type) + ' · ' + r.status }); });
      D.tasks.filter(function (t) { return t.person === p.id; }).forEach(function (t) { items.push({ date: (t.dueISO || NOW).slice(0, 10), who: t.owner, what: t.title + (st.resolved[t.id] ? ' · done' : '') }); });
      items.sort(function (a, b) { return a.date < b.date ? 1 : -1; });
      return '<section class="psec" aria-labelledby="ps-tl-' + uid + '"><h2 class="psec__h" id="ps-tl-' + uid + '">Timeline</h2><ol class="tl">' + items.map(function (h) { return '<li><span class="tl__d">' + esc(fmtD(h.date)) + '</span><span><b>' + esc(h.what) + '</b><small>' + esc(h.who) + '</small></span></li>'; }).join('') + '</ol></section>';
    }
    function rail(p) {
      var tasks = D.tasks.filter(function (t) { return t.person === p.id; }), open = tasks.filter(function (t) { return t.state !== 'done' && !st.resolved[t.id]; }), late = open.filter(function (t) { return t.dueISO && t.dueISO < NOW; });
      var reports = D.people.filter(function (x) { return x.managerId === p.id; });
      var item = function (label, value, attrs) { return '<li><button type="button" class="rail__i" ' + attrs + '><span>' + esc(label) + '</span><b>' + value + '</b>' + icon('next', 'ic--sm') + '</button></li>'; };
      var soon = function (what) { return 'data-act="soon" data-v="' + what + '"'; };
      return '<div class="prail"><ul class="plate rail__list">' +
        item('Tasks', late.length + ' overdue · ' + tasks.length + ' total', 'data-go="tasks"') +
        item('Recurring SmartFlows', p.counts.smartflows, soon('SmartFlows')) + item('Notes', p.counts.notes, soon('Notes')) + item('Documents', p.counts.documents, soon('Documents')) + item('Forms', p.counts.forms, soon('Forms')) + item('Reviews', p.counts.reviews, soon('Reviews')) +
        item('History log', p.history.length + ' changes', 'data-act="ptab" data-v="timeline"') + '</ul>' +
        '<section class="plate rail__box" aria-labelledby="mg-' + uid + '"><h2 class="psec__h" id="mg-' + uid + '">Manager</h2>' + (p.managerId ? '<button type="button" class="org__p" data-go="person-' + p.managerId + '">' + avatar(person(p.managerId), 'n-avatar--sm') + '<span><b>' + esc(person(p.managerId).name) + '</b><small>' + esc(person(p.managerId).position) + '</small></span></button>' : '<p class="psec__p muted">Reports to the board</p>') +
          '<button type="button" class="linkbtn" data-act="orgof">Open org chart</button></section>' +
        '<section class="plate rail__box" aria-labelledby="dr-' + uid + '"><h2 class="psec__h" id="dr-' + uid + '">Direct reports · ' + reports.length + '</h2>' + (reports.length ? '<ul>' + reports.slice(0, 6).map(function (r) { return '<li><button type="button" class="org__p" data-go="person-' + r.id + '">' + avatar(r, 'n-avatar--sm') + '<span><b>' + esc(r.name) + '</b><small>' + esc(r.position) + '</small></span></button></li>'; }).join('') + '</ul>' + (reports.length > 6 ? '<p class="psec__p muted">and ' + (reports.length - 6) + ' more in the org chart</p>' : '') : '<p class="psec__p muted">No direct reports</p>') + '</section></div>';
    }
    function profile(p, asPage) {
      var tab = st.ptab, s = payStatus(p);
      var body = tab === 'bio' ? bio(p) : tab === 'emergency' ? emergency(p) : tab === 'timeline' ? timeline(p) : section(p, tab, { job: 'Job', payroll: 'Payroll', personal: 'Personal', account: 'Account' }[tab]);
      if (tab === 'payroll' && st.edit !== 'payroll') body += '<section class="psec" aria-labelledby="ps-sal-' + uid + '"><h2 class="psec__h" id="ps-sal-' + uid + '">Monthly salary structure</h2><dl class="kv kv--grid"><div><dt>Basic</dt><dd>' + inr(p.salary.basic) + '</dd></div><div><dt>HRA</dt><dd>' + inr(p.salary.hra) + '</dd></div><div><dt>Special allowance</dt><dd>' + inr(p.salary.special) + '</dd></div><div><dt>Payroll status</dt><dd>' + badge(s, payTone(s)) + '</dd></div></dl></section>';
      var hd = '<header class="phead">' + avatar(p, 'n-avatar--xl') + '<div class="phead__t">' + badge(p.empStatus.toUpperCase(), 'success') +
        '<' + (asPage ? 'h1 class="phead__n" tabindex="-1"' : 'h2 class="phead__n" id="sh-' + uid + '" tabindex="-1"') + '>' + esc(p.name) + '</' + (asPage ? 'h1' : 'h2') + '><p>' + esc(p.position) + ' · ' + esc(p.location) + '</p><p class="muted">Started on ' + esc(fmtD(p.start)) + '</p></div>' +
        '<div class="phead__act"><a class="iconbtn" href="tel:' + esc(p.phone.replace(/\s/g, '')) + '" aria-label="Call ' + esc(p.first) + '">' + icon('phone', 'ic--sm') + '</a><button type="button" class="iconbtn" data-go="chat" aria-label="Chat with ' + esc(p.first) + '">' + icon('chat', 'ic--sm') + '</button><a class="iconbtn" href="mailto:' + esc(p.email) + '" aria-label="Email ' + esc(p.first) + '">' + icon('mail', 'ic--sm') + '</a>' +
          '<span class="tb__wrap"><button type="button" class="tbtn" data-act="pmenu" aria-expanded="' + !!st.pmenu + '" aria-controls="pm-' + uid + '">Actions' + icon('down', 'ic--sm') + '</button>' + (st.pmenu ? '<ul class="tb__menu" id="pm-' + uid + '">' + ['Edit profile', 'Change manager', 'Start offboarding', 'Reset password'].map(function (a) { return '<li><button type="button" class="tb__opt" data-act="paction" data-v="' + a + '">' + a + '</button></li>'; }).join('') + '</ul>' : '') + '</span>' +
          (asPage ? '' : '<button type="button" class="iconbtn" data-act="close" aria-label="Close">' + icon('x') + '</button>') + '</div></header>';
      var tabs = '<div class="ptabs" role="group" aria-label="Profile sections">' + PTABS.map(function (t) { return '<button type="button" data-act="ptab" data-v="' + t[0] + '" aria-pressed="' + (tab === t[0]) + '">' + t[1] + '</button>'; }).join('') + '</div>';
      return hd + tabs + '<div class="pbody"><div class="pmain plate">' + body + '</div>' + rail(p) + '</div>';
    }
    S.person = function (id) {
      var p = person(id); if (!p) return S.people();
      return '<section class="screen screen--person" aria-label="' + esc(p.name) + '"><div class="top top--back"><button type="button" class="iconbtn" data-act="back" aria-label="Back">' + icon('back') + '</button></div>' + profile(p, true) + '</section>';
    };
    function drawer(id) {
      var p = person(id); if (!p) return '';
      return '<div class="scrim" data-act="close"></div><section class="sheet sheet--profile" role="dialog" aria-modal="true" aria-labelledby="sh-' + uid + '">' + profile(p, false) + '</section>';
    }

    /* ---------- Calendar ---------- */
    var EVT = [['anniversary', 'Anniversaries'], ['birthday', 'Birthdays'], ['task', 'Tasks'], ['timeoff', 'Time off'], ['holiday', 'Holidays'], ['payroll', 'Payroll'], ['event', 'Events']];
    var EVNAME = {}; EVT.forEach(function (e) { EVNAME[e[0]] = e[1]; });
    function evOn(k) {
      var q = st.calQ.toLowerCase();
      return D.events.filter(function (e) { return k >= e.date && k <= (e.end || e.date) && !st.calOff[e.type] && (!q || (e.title + ' ' + e.note).toLowerCase().indexOf(q) > -1); });
    }
    function range() {
      var c = toD(st.calSel), days = [];
      if (st.calView === 'day') days = [c];
      else if (st.calView === 'week') { var m = new Date(c); m.setDate(c.getDate() - dow(c)); for (var i = 0; i < 7; i++) { var d = new Date(m); d.setDate(m.getDate() + i); days.push(d); } }
      else { var f = new Date(c.getFullYear(), c.getMonth(), 1), n = new Date(c.getFullYear(), c.getMonth() + 1, 0).getDate(); for (var j = 1; j <= n; j++) days.push(new Date(c.getFullYear(), c.getMonth(), j)); }
      return days;
    }
    function evChip(e) { return '<span class="ev ev--' + e.type + '"><span>' + esc(e.title) + '</span></span>'; }
    function dayBtn(d, cls, inner) {
      var k = iso(d), evs = evOn(k), isT = k === D.today, isP = k === D.run.payday;
      var lab = DAYS[dow(d)] + ' ' + d.getDate() + ' ' + MONTH[d.getMonth()] + (isT ? ', today' : '') + (isP ? ', payday' : '') + (evs.length ? ', ' + evs.map(function (e) { return e.title + ' (' + EVNAME[e.type] + ')'; }).join('; ') : '');
      return '<button type="button" class="' + cls + (isT ? ' is-today' : '') + (isP ? ' is-pay' : '') + '" data-day="' + k + '" aria-pressed="' + (k === st.calSel) + '" aria-label="' + esc(lab) + '"' + (isT ? ' aria-current="date"' : '') + '>' + inner(d, evs) + '</button>';
    }
    function calBody(days) {
      var web = WEB();
      if (st.calView === 'month') {
        var lead = dow(days[0]), cells = '';
        for (var i = 0; i < lead; i++) cells += '<li aria-hidden="true"></li>';
        days.forEach(function (d) { cells += '<li>' + dayBtn(d, 'mday', function (dd, evs) { return '<b aria-hidden="true">' + dd.getDate() + '</b>' + (web ? '<span class="mday__evs" aria-hidden="true">' + evs.slice(0, 2).map(evChip).join('') + (evs.length > 2 ? '<span class="more">+' + (evs.length - 2) + ' more</span>' : '') + '</span>' : (evs.length ? '<i aria-hidden="true"></i>' : '')); }) + '</li>'; });
        return '<div class="month' + (web ? ' month--web' : '') + '"><ol class="month__dow" aria-hidden="true">' + DAYS.map(function (x) { return '<li>' + (web ? x.slice(0, 3) : x[0]) + '</li>'; }).join('') + '</ol><ol class="month__grid" aria-label="' + MONTH[days[0].getMonth()] + ' ' + days[0].getFullYear() + '">' + cells + '</ol></div>';
      }
      if (st.calView === 'week') {
        if (!web) return '<ol class="strip" aria-label="Week">' + days.map(function (d) { return '<li>' + dayBtn(d, 'day', function (dd, evs) { return '<small aria-hidden="true">' + DAYS[dow(dd)][0] + '</small><b aria-hidden="true">' + dd.getDate() + '</b>' + (evs.length ? '<i aria-hidden="true"></i>' : ''); }) + '</li>'; }).join('') + '</ol>';
        return '<ol class="week" aria-label="Week">' + days.map(function (d) { return '<li>' + dayBtn(d, 'wday', function (dd, evs) { return '<span class="wday__h" aria-hidden="true">' + DAYS[dow(dd)].slice(0, 3) + ' <b>' + dd.getDate() + '</b></span><span class="wday__evs" aria-hidden="true">' + evs.map(evChip).join('') + '</span>'; }) + '</li>'; }).join('') + '</ol>';
      }
      return '';
    }
    function agendaFor(k) {
      var evs = evOn(k);
      return '<section class="agenda" aria-live="polite" aria-labelledby="ag-' + uid + '"><h2 class="group__h" id="ag-' + uid + '">' + esc(dayLabel(k)) + (k === D.run.payday ? ' · payday' : '') + '</h2>' +
        (evs.length ? '<ul class="rows">' + evs.map(function (e) {
          var inner = '<span class="ev ev--' + e.type + ' ev--tag"><span>' + esc(EVNAME[e.type]) + '</span></span><span class="row__t">' + esc(e.title) + '<small class="row__s">' + esc(e.note || '') + '</small></span>';
          return '<li>' + (e.go ? '<button type="button" class="row row--agenda" data-go="' + e.go + '">' + inner + '</button>' : e.person ? '<button type="button" class="row row--agenda" data-go="person-' + e.person + '">' + inner + '</button>' : '<div class="row row--agenda row--static">' + inner + '</div>') + '</li>';
        }).join('') + '</ul>' : '<p class="empty">Nothing planned.</p>') + '</section>';
    }
    S.calendar = function () {
      if (st.calTab === 'absence') return '<section class="screen" aria-label="Calendar">' + head('Calendar', 'Absence tracking') + seg('caltab', [['calendar', 'Calendar'], ['absence', 'Absence tracking']], 'absence', 'Calendar section') + requestsTable('absence') + '</section>';
      var days = range(), c = toD(st.calSel);
      var title = st.calView === 'month' ? MONTH[c.getMonth()] + ' ' + c.getFullYear() : st.calView === 'week' ? days[0].getDate() + ' ' + MON[days[0].getMonth()] + ' – ' + days[6].getDate() + ' ' + MON[days[6].getMonth()] : dayLabel(st.calSel);
      var counts = {}; days.forEach(function (d) { evOn(iso(d)).forEach(function (e) { counts[e.type] = (counts[e.type] || 0) + 1; }); });
      var legend = '<ul class="legend" aria-label="Event types in view">' + EVT.map(function (e) { return '<li><span class="ev ev--' + e[0] + ' ev--tag"><span>' + e[1] + '</span></span><span class="legend__n">' + (counts[e[0]] || 0) + '</span></li>'; }).join('') + '</ul>';
      return '<section class="screen" aria-label="Calendar">' + head('Calendar', title, { end: '<button type="button" class="tbtn tbtn--primary" data-act="dialog" data-v="event">' + icon('plus', 'ic--sm') + 'Add event</button>' }) +
        seg('caltab', [['calendar', 'Calendar'], ['absence', 'Absence tracking']], 'calendar', 'Calendar section') +
        '<div class="cal__bar">' + seg('calview', [['day', 'Day'], ['week', 'Week'], ['month', 'Month']], st.calView, 'Calendar view') +
          '<span class="cal__nav"><button type="button" class="iconbtn" data-act="calnav" data-v="-1" aria-label="Previous ' + st.calView + '">' + icon('back') + '</button><button type="button" class="tbtn" data-act="calnav" data-v="0">Today</button><button type="button" class="iconbtn" data-act="calnav" data-v="1" aria-label="Next ' + st.calView + '">' + icon('next') + '</button></span>' +
          '<label class="tb__q tb__q--glass">' + icon('search', 'ic--sm') + '<span class="sr">Search events</span><input type="search" data-calq value="' + esc(st.calQ) + '" placeholder="Search events" autocomplete="off"></label>' +
          btn('Advanced filters', 'data-act="calfilters" aria-expanded="' + st.calFilters + '" aria-controls="cf-' + uid + '"', 'glass', 'filter') + '</div>' +
        (st.calFilters ? '<fieldset class="plate cal__filters" id="cf-' + uid + '"><legend class="sr">Show event types</legend>' + EVT.map(function (e) { return '<label class="tb__opt"><input type="checkbox" data-caltype="' + e[0] + '"' + (st.calOff[e[0]] ? '' : ' checked') + '><span class="ev ev--' + e[0] + ' ev--tag"><span>' + e[1] + '</span></span></label>'; }).join('') + '</fieldset>' : '') +
        legend + '<div class="cols"><div class="col-main">' + calBody(days) + (st.calView === 'day' ? agendaFor(st.calSel) : '') + '</div><div class="col-side">' + (st.calView === 'day' ? '' : agendaFor(st.calSel)) + '</div></div></section>';
    };

    /* ---------- Time off ---------- */
    function typeName(id) { return (D.timeoff.types.filter(function (t) { return t.id === id; })[0] || {}).name || id; }
    function statusTone(s) { return { Approved: 'success', Pending: 'warning', Denied: 'danger', Canceled: '' }[s]; }
    function requestsTable(key) {
      var rows = D.timeoff.requests.filter(function (r) { return key !== 'absence' || r.status === 'Approved' || r.status === 'Pending'; });
      return table(key, {
        label: key === 'absence' ? 'Who is away' : 'Time off requests', rowHeader: true, sort: 'start', size: 50, rows: rows,
        cols: [
          { k: 'name', label: 'Full name', fixed: true, get: function (r) { return person(r.person).name; }, fmt: function (r) { return '<button type="button" class="tb__person" data-go="person-' + r.person + '">' + avatar(person(r.person), 'n-avatar--sm') + '<span>' + esc(person(r.person).name) + '</span></button>'; } },
          { k: 'emp', label: 'Employee number', get: function (r) { return person(r.person).empNo; } },
          { k: 'type', label: 'Time off name', filter: true, get: function (r) { return typeName(r.type); } },
          { k: 'start', label: 'Start', fmt: function (r) { return esc(fmtD(r.start)); } },
          { k: 'end', label: 'End', fmt: function (r) { return esc(fmtD(r.end)); } },
          { k: 'days', label: 'Duration', num: true, fmt: function (r) { return r.days + (r.days === 1 ? ' day' : ' days'); } },
          { k: 'note', label: 'Description', hidden: key === 'absence' },
          { k: 'status', label: 'Approval status', filter: true, fmt: function (r) { return badge(r.status, statusTone(r.status)); } },
          { k: 'act', label: 'Actions', nosort: true, sr: true, hidden: key === 'absence', fmt: function (r) { return r.status === 'Pending' ? '<span class="tb__acts">' + btn('Approve', 'data-act="toreq" data-v="' + r.id + '" data-s="Approved"', 'sm') + btn('Deny', 'data-act="toreq" data-v="' + r.id + '" data-s="Denied"', 'sm') + '</span>' : ''; } }
        ]
      });
    }
    function balanceOf(t) { var m = D.timeoff.mine[t.id] || { used: 0, pending: 0, future: 0, accrued: 0 }; var cur = m.accrued - m.used; return { accrued: m.accrued, used: m.used, pending: m.pending, future: m.future, current: cur, available: cur - m.future - m.pending }; }
    S.timeoff = function () {
      var tab = st.toTab, body;
      if (tab === 'requests') body = requestsTable('requests');
      else if (tab === 'balances') body = table('balances', { label: 'My balances', rowHeader: true, rows: D.timeoff.types.filter(function (t) { return t.unit === 'Days'; }), cols: [
        { k: 'name', label: 'Time off name', fixed: true }, { k: 'unit', label: 'Time unit' },
        { k: 'cur', label: 'Current balance', num: true, get: function (t) { return balanceOf(t).current; } }, { k: 'av', label: 'Available as of today', num: true, get: function (t) { return balanceOf(t).available; } },
        { k: 'acc', label: 'Accrued', num: true, get: function (t) { return balanceOf(t).accrued; } }, { k: 'used', label: 'Used', num: true, get: function (t) { return balanceOf(t).used; } },
        { k: 'fut', label: 'Approved for future', num: true, get: function (t) { return balanceOf(t).future; } }, { k: 'pen', label: 'Pending', num: true, get: function (t) { return balanceOf(t).pending; } }] });
      else if (tab === 'policies') body = table('policies', { label: 'Time off policies', rowHeader: true, rows: D.timeoff.types, cols: [
        { k: 'name', label: 'Time off name', fixed: true }, { k: 'policy', label: 'Policy' },
        { k: 'year', label: 'Accrual year start', get: function () { return '1 April'; } },
        { k: 'assign', label: 'Assignment type', filter: true, get: function (t) { return t.id === 'maternity' || t.id === 'paternity' ? 'Eligible employees' : 'All employees'; } },
        { k: 'by', label: 'Assigned by', get: function (t) { return t.id === 'lop' || t.id === 'compoff' ? 'System' : 'Aarav Rao'; } }] });
      else {
        var cards = D.timeoff.types.filter(function (t) { return t.unit === 'Days' && t.id !== 'lop'; }).map(function (t) { var b = balanceOf(t); return '<li class="plate tocard"><p class="tocard__t">' + esc(t.name) + '</p><p class="tocard__n">' + b.available + '<small> days available</small></p>' + btn('Request', 'data-act="dialog" data-v="request" data-t="' + t.id + '"', 'sm') + '</li>'; }).join('');
        var first = toD('2026-11-01'), lead = dow(first), cells = '';
        for (var i = 0; i < lead; i++) cells += '<li aria-hidden="true"></li>';
        for (var dd = 1; dd <= 30; dd++) {
          var k = '2026-11-' + String(dd).padStart(2, '0'), evs = D.events.filter(function (e) { return (e.type === 'timeoff' || e.type === 'holiday') && k >= e.date && k <= (e.end || e.date); });
          var cls = evs.some(function (e) { return e.type === 'holiday'; }) ? 'hol' : evs.some(function (e) { return /pending/.test(e.note); }) ? 'pen' : evs.length ? 'apr' : '';
          cells += '<li class="mini__d' + (cls ? ' mini__d--' + cls : '') + (k === D.today ? ' is-today' : '') + '">' + dd + (cls ? '<span class="sr">, ' + { hol: 'holiday', pen: 'pending time off', apr: 'approved time off' }[cls] + '</span>' : '') + '</li>';
        }
        var up = D.timeoff.requests.filter(function (r) { return r.end >= D.today && (r.status === 'Approved' || r.status === 'Pending'); }).sort(function (a, b) { return a.start > b.start ? 1 : -1; });
        body = '<ul class="tocards">' + cards + '</ul><div class="cols"><div class="col-main"><section class="plate mini" aria-labelledby="mini-' + uid + '"><h2 class="psec__h" id="mini-' + uid + '">November 2026</h2><ol class="mini__dow" aria-hidden="true">' + DAYS.map(function (x) { return '<li>' + x[0] + '</li>'; }).join('') + '</ol><ol class="mini__grid">' + cells + '</ol>' +
          '<ul class="legend legend--mini"><li><span class="mini__k mini__k--apr"></span>Approved</li><li><span class="mini__k mini__k--pen"></span>Pending</li><li><span class="mini__k mini__k--hol"></span>Holidays</li></ul></section></div>' +
          '<div class="col-side"><section class="plate" aria-labelledby="up-' + uid + '"><h2 class="psec__h" id="up-' + uid + '">Upcoming time off</h2><ul class="rows">' + up.map(function (r) { return '<li><button type="button" class="row" data-go="person-' + r.person + '">' + avatar(person(r.person), 'n-avatar--sm') + '<span class="row__t">' + esc(person(r.person).name) + '<small class="row__s">' + esc(typeName(r.type)) + ' · ' + esc(fmtD(r.start)) + (r.days > 1 ? ' – ' + esc(fmtD(r.end)) : '') + '</small></span>' + badge(r.status, statusTone(r.status)) + '</button></li>'; }).join('') + '</ul></section></div></div>';
      }
      return '<section class="screen" aria-label="Time off">' + head('Time off', 'Apr 2026 – Mar 2027', { end: '<button type="button" class="tbtn tbtn--primary" data-act="dialog" data-v="request">' + icon('plus', 'ic--sm') + 'Request time off</button>' }) +
        seg('totab', [['overview', 'Overview'], ['requests', 'Requests'], ['balances', 'Balances'], ['policies', 'Policies']], tab, 'Time off section') + body + '</section>';
    };

    /* ---------- Tasks ---------- */
    function taskState(t) { return st.resolved[t.id] ? 'done' : t.state; }
    function taskCounts() {
      var inc = D.tasks.filter(function (t) { return taskState(t) === 'todo'; });
      return { incomplete: inc.length, past: inc.filter(function (t) { return t.dueISO && t.dueISO < NOW; }).length, soon: inc.filter(function (t) { return t.dueISO && t.dueISO >= NOW && t.dueISO <= '2026-11-25T09:00'; }).length, approvals: D.tasks.filter(function (t) { return t.state === 'waiting'; }).length };
    }
    function taskStats() { var c = taskCounts(); return '<dl class="stats stats--4"><div><dt>Incomplete</dt><dd>' + c.incomplete + '</dd></div><div><dt>Past due</dt><dd>' + c.past + '</dd></div><div><dt>Due soon</dt><dd>' + c.soon + '</dd></div><div><dt>Approvals</dt><dd>' + c.approvals + '</dd></div></dl>'; }
    function tasksTable() {
      return table('tasks', { label: 'Tasks', sort: 'due', rows: D.tasks, views: [['open', 'Open tasks', function (t) { return taskState(t) !== 'done'; }], ['mine', 'Assigned to me', function (t) { return t.assignee === 'You'; }], ['all', 'All tasks', function () { return true; }]],
        cols: [
          { k: 'status', label: 'Status', filter: true, get: function (t) { var s = taskState(t); return s === 'todo' && t.dueISO && t.dueISO < NOW ? 'Past due' : { todo: 'To do', waiting: 'Waiting', done: 'Done' }[s]; }, fmt: function (t) { var s = taskState(t), late = s === 'todo' && t.dueISO && t.dueISO < NOW; return badge(late ? 'Past due' : { todo: 'To do', waiting: 'Waiting', done: 'Done' }[s], late ? 'danger' : s === 'done' ? 'success' : s === 'waiting' ? 'info' : ''); } },
          { k: 'title', label: 'Title', fixed: true, fmt: function (t) { return taskState(t) === 'todo' ? '<button type="button" class="linkbtn" data-go="task-' + t.id + '">' + esc(t.title) + '</button>' : esc(t.title); } },
          { k: 'app', label: 'App', filter: true }, { k: 'assignee', label: 'Assignee', filter: true }, { k: 'related', label: 'Related to' },
          { k: 'due', label: 'Due date', get: function (t) { return t.dueISO || '9999'; }, fmt: function (t) { return esc(t.due); } },
          { k: 'act', label: 'Actions', nosort: true, sr: true, fmt: function (t) { return taskState(t) === 'todo' && t.records ? btn('Mark done', 'data-act="resolve" data-id="' + t.id + '"', 'sm') : ''; } }
        ] });
    }

    /* ---------- Payroll tabs ---------- */
    function grossOf(p) { return p.salary.basic + p.salary.hra + p.salary.special; }
    function dedOf(p) { return D.deductionsOf(p).reduce(function (a, d) { return a + d.amt; }, 0); }
    function slipId(p) { return 'PS-NOV-' + p.empNo.slice(3); }
    function payrollTab(tab) {
      if (tab === 'runs') return table('runs', { label: 'Payroll runs', rowHeader: true, sort: 'runDate', dir: -1, rows: D.runs, cols: [{ k: 'id', label: 'Run ID', fixed: true }, { k: 'month', label: 'Pay month' }, { k: 'runDate', label: 'Run date', fmt: function (r) { return esc(fmtD(r.runDate)); } }, { k: 'status', label: 'Status', filter: true, fmt: function (r) { return badge(r.status, r.status === 'Paid' ? 'success' : r.status === 'Processed' ? 'info' : ''); } }] });
      if (tab === 'payslips') return table('slips', { label: 'Payslips, November 2026', rowHeader: true, rows: D.people, cols: [{ k: 'slip', label: 'Payslip ID', fixed: true, get: slipId }, { k: 'name', label: 'Full name', fmt: function (p) { return '<button type="button" class="linkbtn" data-go="person-' + p.id + '">' + esc(p.name) + '</button>'; } }, { k: 'run', label: 'Run ID', get: function () { return 'PAY-NOV-2026'; } }, { k: 'gross', label: 'Gross earnings', num: true, get: grossOf, fmt: function (p) { return inr(grossOf(p)); } }, { k: 'ded', label: 'Total deductions', num: true, get: dedOf, fmt: function (p) { return inr(dedOf(p)); } }, { k: 'status', label: 'Status', filter: true, get: function (p) { return payStatus(p) === 'Ready' ? 'Draft' : 'On hold'; }, fmt: function (p) { var s = payStatus(p) === 'Ready' ? 'Draft' : 'On hold'; return badge(s, s === 'Draft' ? '' : 'warning'); } }] });
      if (tab === 'salary') {
        var x = D.sample, gross = x.basic + x.hra + x.special, ded = x.epf + x.pt + x.tds;
        return '<section class="plate worked" aria-labelledby="wk-' + uid + '"><h2 class="psec__h" id="wk-' + uid + '">Worked example</h2><dl class="kv kv--grid"><div><dt>Basic</dt><dd>' + inr(x.basic) + '</dd></div><div><dt>HRA</dt><dd>' + inr(x.hra) + '</dd></div><div><dt>Special allowance</dt><dd>' + inr(x.special) + '</dd></div><div><dt>Gross</dt><dd>' + inr(gross) + '</dd></div><div><dt>EPF (12% of basic)</dt><dd>− ' + inr(x.epf) + '</dd></div><div><dt>Professional tax</dt><dd>− ' + inr(x.pt) + '</dd></div><div><dt>TDS</dt><dd>− ' + inr(x.tds) + '</dd></div><div><dt>Net pay</dt><dd><b>' + inr(gross - ded) + '</b></dd></div></dl><p class="psec__p muted">Illustrative. Check PF, ESI, PT and TDS against current rules before use.</p></section>' +
          table('salary', { label: 'Salary structure', rowHeader: true, rows: D.people, cols: [{ k: 'name', label: 'Full name', fixed: true }, { k: 'basic', label: 'Basic', num: true, get: function (p) { return p.salary.basic; }, fmt: function (p) { return inr(p.salary.basic); } }, { k: 'hra', label: 'HRA', num: true, get: function (p) { return p.salary.hra; }, fmt: function (p) { return inr(p.salary.hra); } }, { k: 'special', label: 'Special allowance', num: true, get: function (p) { return p.salary.special; }, fmt: function (p) { return inr(p.salary.special); } }] });
      }
      var rows = []; D.people.forEach(function (p) { D.deductionsOf(p).forEach(function (d) { rows.push({ p: p, c: d.c, amt: d.amt }); }); });
      return table('deductions', { label: 'Deductions, November 2026', rowHeader: true, rows: rows, cols: [{ k: 'name', label: 'Full name', fixed: true, get: function (r) { return r.p.name; } }, { k: 'slip', label: 'Payslip ID', get: function (r) { return slipId(r.p); } }, { k: 'c', label: 'Component', filter: true }, { k: 'amt', label: 'Amount', num: true, fmt: function (r) { return inr(r.amt); } }] });
    }
    function appearance() { return st.ap ? '<div class="pop pop--ap" role="dialog" aria-labelledby="ap-' + uid + '"><h2 id="ap-' + uid + '">Appearance</h2><div data-ap-panel></div></div>' : ''; }

    function curPerson() { return person(st.drawer || (st.route.indexOf('person-') === 0 ? st.route.slice(7) : '')); }
    function dlg() {
      var d = st.dialog, e = st.dlgErr || {}; if (!d) return '';
      if (d === 'event') return dialog('Add event', '<form data-form="event" novalidate><div class="form-grid">' + field('title', 'Title', 'text', '', { required: true, error: e.title }) +
        field('starts', 'Starts', 'datetime-local', st.calSel + 'T10:00') + field('ends', 'Ends', 'datetime-local', st.calSel + 'T11:00') + field('allday', 'All day', 'switch', false) +
        field('tz', 'Time zone', 'select', 'Asia/Kolkata', { options: [['Asia/Kolkata', 'India (IST, UTC+5:30)'], ['Asia/Dubai', 'Dubai (UTC+4)'], ['Europe/London', 'London'], ['America/New_York', 'New York']] }) +
        field('location', 'Location', 'text', '') + field('desc', 'Description', 'textarea', '') + '</div>' + formFoot('Add event') + '</form>');
      if (d === 'addemp') return dialog('Add employee', '<form data-form="addemp" novalidate><div class="form-grid">' + field('first', 'First name', 'text', '', { required: true, error: e.first }) + field('last', 'Last name', 'text', '', { required: true, error: e.last }) +
        field('position', 'Position title', 'text', '', { required: true, error: e.position }) + field('department', 'Department', 'select', 'Engineering', { options: DEPTS }) + field('location', 'Location', 'select', 'Bengaluru', { options: ['Bengaluru', 'Pune'] }) +
        field('start', 'Start date', 'date', '2026-12-01') + field('empType', 'Employment type', 'select', 'Full-Time', { options: ['Full-Time', 'Contract', 'Intern'] }) + field('managerId', 'Manager', 'select', '', { options: opts4('MGR') }) + '</div>' + formFoot('Add employee') + '</form>');
      if (d === 'request') return dialog('Request time off', '<form data-form="request" novalidate><div class="form-grid">' + field('type', 'Time off type', 'select', st.dialogT || 'casual', { options: D.timeoff.types.filter(function (t) { return t.unit === 'Days'; }).map(function (t) { return [t.id, t.name]; }) }) +
        field('start', 'Start', 'date', '2026-12-07', { error: e.start }) + field('end', 'End', 'date', '2026-12-07') + field('note', 'Description', 'textarea', '') + '</div>' + formFoot('Send request') + '</form>');
      if (d === 'contact') return dialog('Add emergency contact', '<form data-form="contact" novalidate><div class="form-grid">' + field('name', 'Full name', 'text', '', { required: true, error: e.name }) +
        field('relation', 'Relationship', 'select', 'Spouse', { options: ['Spouse', 'Parent', 'Sibling', 'Friend', 'Other'] }) + field('phone', 'Phone', 'tel', '', { required: true, error: e.phone }) + '</div>' + formFoot('Add contact') + '</form>');
      return '';
    }
    function syncPerson(p) { p.name = p.first + ' ' + p.last; p.role = p.position; p.office = p.location; p.manager = p.managerId ? person(p.managerId).name : ''; }
    function refocus(sel) { var el = root.querySelector(sel); if (el) { el.focus(); if (el.setSelectionRange && el.type !== 'checkbox' && el.tagName === 'INPUT' && el.type !== 'date' && el.type !== 'datetime-local') { try { var n = el.value.length; el.setSelectionRange(n, n); } catch (x) { /* some inputs */ } } } }
    function rerender(sel) { render(); if (sel) refocus(sel); }

    /* ---------- render + navigation ---------- */
    var uid = Math.random().toString(36).slice(2, 7), focusNext = false, lastFocus = null;
    function render() {
      var parts = st.route.split('-'), name = parts[0], arg = parts.slice(1).join('-');
      if (name === 'person' && !WEB() && !st.drawer) st.drawer = arg;
      if (st.drawer && WEB()) { st.route = name = 'person'; arg = st.drawer; st.drawer = null; }
      var body = name === 'task' ? S.task(arg) : name === 'person' ? (WEB() ? S.person(arg) : S.people()) : (S[name] || S.today)();
      root.innerHTML = '<div class="app' + (name === 'chat' ? ' app--chat' : '') + '">' + body + dock() + '</div>' + (st.drawer ? drawer(st.drawer) : '') + dlg() + appearance() + '<div class="toasts" role="status" aria-live="polite"></div>';
      var panel = root.querySelector('[data-ap-panel]'); if (panel && window.NayaAppearance) window.NayaAppearance.mount(panel);
      if (opts.inert) { root.querySelectorAll('button,input,a').forEach(function (b) { b.tabIndex = -1; }); return; }
      if (focusNext) { focusNext = false; var h = root.querySelector(st.dialog ? '.dlg h2' : st.drawer ? '.sheet h2' : '.phead__n, .title'); if (h) h.focus({ preventScroll: true }); }
    }
    function go(target, push) {
      if (!target) return;
      var name = target.split('-')[0];
      st.edit = null; st.inline = null; st.pmenu = false; st.addSkill = false; st.dialog = null;
      if (name === 'person' && !WEB()) { st.drawer = target.slice(7); if (st.route !== 'people') { if (push !== false) st.back.push(st.route); st.route = 'people'; } focusNext = true; render(); return; }
      if (push !== false && target !== st.route) st.back.push(st.route);
      if (name === 'person' && st.route.indexOf('person-') !== 0) st.ptab = 'job';
      st.route = target; st.drawer = null; st.why = false; st.ap = false; focusNext = true;
      if (opts.hash) { try { history.replaceState(null, '', '#' + target); } catch (e) { /* hash optional */ } }
      render(); window.scrollTo(0, 0);
    }
    function toast(msg) { var r = root.querySelector('.toasts'); if (!r) return; var t = document.createElement('p'); t.className = 'toast'; t.textContent = msg; r.appendChild(t); setTimeout(function () { t.remove(); }, 3600); }
    function answer(q) {
      var known = q === D.chat.thread[0].text ? D.chat.thread[1] : D.chat.answers[q];
      var th = thread(); if (th && th.title === 'New chat') th.title = q.length > 32 ? q.slice(0, 30) + '…' : q;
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
      else if (act === 'calview') { st.calView = v; rerender('[data-act="calview"][data-v="' + v + '"]'); }
      else if (act === 'filter') { st.filter = v; render(); root.querySelector('[data-act="filter"][data-v="' + v + '"]').focus(); }
      else if (act === 'person') { lastFocus = v; st.drawer = v; focusNext = true; render(); }
      else if (act === 'close') { st.drawer = null; render(); var b = root.querySelector('[data-act="person"][data-v="' + lastFocus + '"]'); if (b) b.focus(); }
      else if (act === 'why') { st.why = !st.why; render(); root.querySelector('[data-act="why"]').focus(); }
      else if (act === 'resolve') { var id = a.getAttribute('data-id'), tk = D.task[id]; st.resolved[id] = true; render(); toast(a.hasAttribute('data-alt') ? tk.alt + ': logged for Finance.' : tk.cta + ': done. Logged for Finance.'); refocus('.title'); }
      else if (act === 'approve') { toast('Run approved. Rohit Sen can approve next.'); }
      else if (act === 'newchat') { var nt = { id: 't' + Date.now(), title: 'New chat', when: 'Now', tag: 'payroll', msgs: [] }; st.threads.unshift(nt); st.chatId = nt.id; st.chat = nt.msgs; rerender('.composer input'); }
      else if (act === 'chatopen') { st.chatId = v; st.chat = thread().msgs; rerender(WEB() ? '[data-act="chatopen"][data-v="' + v + '"]' : '.title'); }
      else if (act === 'chatlist') { st.chatId = null; rerender('.title'); }
      else if (act === 'chattag') { st.chatTag = v; rerender('[data-act="chattag"][data-v="' + v + '"]'); }
      else if (act === 'tsort') { var ts = st.tb[v], c = a.getAttribute('data-c'); ts.dir = ts.sort === c ? -ts.dir : 1; ts.sort = c; rerender('[data-act="tsort"][data-v="' + v + '"][data-c="' + c + '"]'); }
      else if (act === 'tpage') { st.tb[v].page += +a.getAttribute('data-d'); rerender('[data-act="tpage"][data-v="' + v + '"][data-d="' + a.getAttribute('data-d') + '"]:not([disabled]), [data-tq="' + v + '"]'); }
      else if (act === 'tfilters') { st.tb[v].filters = !st.tb[v].filters; rerender('[data-act="tfilters"][data-v="' + v + '"]'); }
      else if (act === 'tcols') { st.tb[v].cols = !st.tb[v].cols; rerender('[data-act="tcols"][data-v="' + v + '"]'); }
      else if (act === 'texport') { toast('Exported ' + v + ' rows to CSV.'); }
      else if (act === 'dialog') { st.dlgFrom = v; st.dialog = v; st.dialogT = a.getAttribute('data-t'); st.dlgErr = null; focusNext = true; render(); }
      else if (act === 'dclose') { st.dialog = null; render(); refocus('[data-act="dialog"][data-v="' + st.dlgFrom + '"]'); }
      else if (act === 'peopleview') { st.peopleView = v; rerender('[data-act="peopleview"][data-v="' + v + '"]'); }
      else if (act === 'dirlayout') { st.dirLayout = v; rerender('[data-act="dirlayout"][data-v="' + v + '"]'); }
      else if (act === 'dirmore') { st.dirMore = true; rerender('.cards li:nth-child(25) button'); }
      else if (act === 'ptab') { st.ptab = v; st.edit = null; st.inline = null; rerender('[data-act="ptab"][data-v="' + v + '"]'); }
      else if (act === 'edit') { st.edit = v; st.inline = null; rerender('form[data-form] .n-input'); }
      else if (act === 'editcancel') { var ek = st.edit; st.edit = null; rerender('[data-act="edit"][data-v="' + ek + '"]'); }
      else if (act === 'inline') { st.inline = v; rerender('form[data-form="inline"] .n-input'); }
      else if (act === 'inlinecancel') { var ik = st.inline; st.inline = null; rerender('[data-act="inline"][data-v="' + ik + '"]'); }
      else if (act === 'addskill') { st.addSkill = true; rerender('form[data-form="skill"] input'); }
      else if (act === 'skillcancel') { st.addSkill = false; rerender('[data-act="addskill"]'); }
      else if (act === 'rmcontact') { var cp = curPerson(); var gone = cp.emergency.splice(+v, 1)[0]; render(); toast('Removed ' + gone.name + '.'); refocus('[data-act="dialog"][data-v="contact"]'); }
      else if (act === 'pmenu') { st.pmenu = !st.pmenu; rerender(st.pmenu ? '.tb__menu button' : '[data-act="pmenu"]'); }
      else if (act === 'paction') { st.pmenu = false; if (v === 'Edit profile') { st.ptab = 'personal'; st.edit = 'personal'; rerender('form[data-form] .n-input'); } else if (v === 'Change manager') { st.ptab = 'job'; st.edit = 'job'; rerender('select[name="managerId"]'); } else { rerender('[data-act="pmenu"]'); toast(v + ' isn’t built in this prototype.'); } }
      else if (act === 'orgof') { st.peopleView = 'org'; go('people'); }
      else if (act === 'soon') { toast(v + ' open in a later build.'); }
      else if (act === 'caltab') { st.calTab = v; rerender('[data-act="caltab"][data-v="' + v + '"]'); }
      else if (act === 'calfilters') { st.calFilters = !st.calFilters; rerender('[data-act="calfilters"]'); }
      else if (act === 'calnav') { var cd = toD(st.calSel), n = +v; if (!n) cd = toD(D.today); else if (st.calView === 'day') cd.setDate(cd.getDate() + n); else if (st.calView === 'week') cd.setDate(cd.getDate() + 7 * n); else cd = new Date(cd.getFullYear(), cd.getMonth() + n, 1); st.calSel = iso(cd); rerender('[data-act="calnav"][data-v="' + v + '"]'); }
      else if (act === 'totab') { st.toTab = v; rerender('[data-act="totab"][data-v="' + v + '"]'); }
      else if (act === 'toreq') { var rq = D.timeoff.requests.filter(function (r) { return r.id === v; })[0]; rq.status = a.getAttribute('data-s'); D.events.forEach(function (ev) { if (ev.type === 'timeoff' && ev.person === rq.person && ev.date === rq.start) ev.note = 'Time off, ' + rq.days * 8 + ' hrs'; }); if (rq.status === 'Denied') D.events = D.events.filter(function (ev) { return !(ev.type === 'timeoff' && ev.person === rq.person && ev.date === rq.start); }); render(); toast(rq.status + ': ' + person(rq.person).name + ', ' + typeName(rq.type) + '.'); refocus('[data-tq="requests"]'); }
      else if (act === 'paytab') { st.payTab = v; rerender('[data-act="paytab"][data-v="' + v + '"]'); }
      else if (act === 'ask') { answer(a.getAttribute('data-q')); }
      else if (act === 'mic') { toast('Voice isn’t available in this prototype.'); }
      else if (act === 'appearance') { st.ap = !st.ap; render(); var p = root.querySelector(st.ap ? '.pop--ap button' : '.me'); if (p) p.focus(); }
    });
    root.addEventListener('click', function (e) { var d = e.target.closest('[data-day]'); if (!d) return; var k = d.getAttribute('data-day'); if (st.route === 'calendar') { st.calSel = k; render(); var b = root.querySelector('[data-day="' + k + '"]'); if (b) b.focus(); } else { st.calSel = k; go('calendar'); } });
    root.addEventListener('submit', function (e) {
      e.preventDefault(); var f = e.target, kind = f.getAttribute('data-form'), val = function (n) { var el = f.elements[n]; return el ? (el.type === 'checkbox' ? el.checked : el.value.trim()) : ''; };
      if (!kind) { var q = val('q'); if (q) answer(q); return; }
      var p = curPerson(), err = {};
      var need = function (names) { names.forEach(function (n) { if (!val(n)) err[n] = 'Enter ' + (f.querySelector('label[for="f-' + n + '-' + uid + '"]') || { textContent: n }).textContent.replace(' *', '').toLowerCase() + '.'; }); return Object.keys(err).length === 0; };
      var bad = function () { st.dlgErr = err; render(); refocus('[aria-invalid="true"]'); };
      if (kind === 'section') { var k = f.getAttribute('data-k'); if (k === 'personal' && !need(['first', 'last', 'email'])) { toast('Fill in the required fields.'); return; } SECTIONS[k].forEach(function (d) { if (d[2] !== 'masked' && f.elements[d[0]]) p[d[0]] = val(d[0]); }); syncPerson(p); st.edit = null; render(); toast({ job: 'Job', payroll: 'Payroll', personal: 'Personal', account: 'Account' }[k] + ' details saved.'); refocus('[data-act="edit"][data-v="' + k + '"]'); }
      else if (kind === 'inline') { var ik = f.getAttribute('data-k'); p[ik] = val(ik); syncPerson(p); st.inline = null; render(); toast('Saved.'); refocus('[data-act="inline"][data-v="' + ik + '"]'); }
      else if (kind === 'bio') { p.bio.about = val('about'); p.bio.duties = val('duties'); p.bio.links = val('link') ? [{ label: val('link').replace(/^https?:\/\/(www\.)?/, '').split('/')[0], url: val('link') }] : []; st.edit = null; render(); toast('Bio saved.'); refocus('[data-act="edit"][data-v="bio"]'); }
      else if (kind === 'skill') { if (val('skill')) p.bio.skills.push(val('skill')); st.addSkill = false; render(); refocus('[data-act="addskill"]'); }
      else if (kind === 'contact') { if (!need(['name', 'phone'])) return bad(); p.emergency.push({ name: val('name'), relation: val('relation'), phone: val('phone') }); st.dialog = null; render(); toast('Contact added.'); refocus('[data-act="dialog"][data-v="contact"]'); }
      else if (kind === 'event') { if (!need(['title'])) return bad(); var sd = val('starts').slice(0, 10) || st.calSel, ed = val('ends').slice(0, 10); D.events.push({ type: 'event', date: sd, end: ed > sd ? ed : undefined, title: val('title'), note: (val('allday') ? 'All day' : val('starts').slice(11) + ' IST') + (val('location') ? ' · ' + val('location') : '') }); st.calSel = sd; st.dialog = null; render(); toast('Event added to ' + dayLabel(sd) + '.'); refocus('[data-act="dialog"][data-v="event"]'); }
      else if (kind === 'addemp') {
        if (!need(['first', 'last', 'position'])) return bad();
        var id = (val('first') + '-' + val('last')).toLowerCase().replace(/[^a-z-]/g, '') + '-' + D.people.length;
        var np = { id: id, first: val('first'), last: val('last'), middle: '', nickname: '', position: val('position'), department: val('department'), division: DIV[val('department')], location: val('location'), start: val('start'), empType: val('empType'), empStatus: 'Active', secRole: 'Employee', managerId: val('managerId') || null,
          status: 'ready', tags: ['new'], empNo: 'MI-' + String(D.people.length + 1).padStart(4, '0'), pay: 0, pan: 'Not added', bank: 'Not added', uan: 'Not added', esic: 'Not applicable', esicApplicable: false, ifsc: '', payMode: 'Bank transfer', regime: 'New', pf: 'Yes', esi: 'No', pt: 'Yes',
          email: (val('first') + '.' + val('last')).toLowerCase().replace(/\s/g, '') + '@meridian.example', phone: '', gender: 'Prefer not to say', dob: '', education: '', addr1: '', addr2: '', city: val('location'), state: val('location') === 'Pune' ? 'Maharashtra' : 'Karnataka', pin: '', country: 'India',
          emergency: [], bio: { skills: [], about: '', duties: '', links: [] }, counts: { smartflows: 1, notes: 0, documents: 0, forms: 4, reviews: 0 }, history: [{ date: D.today, who: D.me.name, what: 'Created profile' }], salary: { basic: 0, hra: 0, special: 0 } };
        syncPerson(np); D.people.push(np); D.person[id] = np; D.company.people += 1; st.dialog = null; toast(np.name + ' added. Payroll details are still needed.'); go('person-' + id);
      }
      else if (kind === 'request') {
        if (val('end') && val('end') < val('start')) { err.start = 'The start must be on or before the end.'; return bad(); }
        var s0 = val('start'), e0 = val('end') || s0, days = Math.round((toD(e0) - toD(s0)) / 864e5) + 1, rid = 'TO-' + (400 + D.timeoff.requests.length);
        D.timeoff.requests.push({ id: rid, person: 'aarav', type: val('type'), start: s0, end: e0, days: days, note: val('note'), status: 'Pending' });
        if (D.timeoff.mine[val('type')]) D.timeoff.mine[val('type')].pending += days;
        D.events.push({ type: 'timeoff', date: s0, end: e0 > s0 ? e0 : undefined, title: D.me.name, note: 'Time off, ' + days * 8 + ' hrs · pending', person: 'aarav' });
        st.dialog = null; render(); toast('Request sent to ' + person('aarav').manager + '.'); refocus('[data-act="dialog"][data-v="request"]');
      }
    });
    root.addEventListener('change', function (e) {
      var t = e.target, k;
      if ((k = t.getAttribute('data-tsel'))) { var tk = t.getAttribute('data-tk'), ts = st.tb[k]; if (tk === 'view') ts.view = t.value; else ts.f[tk.slice(2)] = t.value; ts.page = 0; rerender('[data-tsel="' + k + '"][data-tk="' + tk + '"]'); }
      else if ((k = t.getAttribute('data-tcol'))) { st.tb[k].hide[t.getAttribute('data-c')] = !t.checked; rerender('[data-tcol="' + k + '"][data-c="' + t.getAttribute('data-c') + '"]'); }
      else if ((k = t.getAttribute('data-caltype'))) { st.calOff[k] = !t.checked; rerender('[data-caltype="' + k + '"]'); }
      else if (t.getAttribute('data-act') === 'dirby') { st.dirBy = t.value; rerender('[data-act="dirby"]'); }
    });
    root.addEventListener('input', function (e) {
      var t = e.target, k;
      if ((k = t.getAttribute('data-tq'))) { st.tb[k].q = t.value; st.tb[k].page = 0; rerender('[data-tq="' + k + '"]'); return; }
      if (t.hasAttribute('data-calq')) { st.calQ = t.value; rerender('[data-calq]'); return; }
      if (t.hasAttribute('data-chatq')) { st.chatQ = t.value; rerender('[data-chatq]'); return; }
      if (e.target.getAttribute('data-act') === 'q') { st.q = e.target.value; var pos = e.target.selectionStart; render(); var i = root.querySelector('[data-act="q"]'); i.focus(); i.setSelectionRange(pos, pos); } });
    root.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && st.dialog) { st.dialog = null; render(); return; }
      if (e.key === 'Escape' && st.pmenu) { st.pmenu = false; rerender('[data-act="pmenu"]'); return; }
      if (e.key === 'Tab' && st.dialog) { var fd = Array.prototype.slice.call(root.querySelectorAll('.dlg button, .dlg input, .dlg select, .dlg textarea')); if (e.shiftKey && document.activeElement === fd[0]) { e.preventDefault(); fd[fd.length - 1].focus(); } else if (!e.shiftKey && document.activeElement === fd[fd.length - 1]) { e.preventDefault(); fd[0].focus(); } return; }
      if (e.key === 'Escape') { if (st.drawer) { st.drawer = null; render(); var b = root.querySelector('[data-act="person"][data-v="' + lastFocus + '"]'); if (b) b.focus(); } else if (st.ap) { st.ap = false; render(); root.querySelector('.me').focus(); } return; }
      if (e.key === 'Tab' && st.drawer) { var f = Array.prototype.slice.call(root.querySelectorAll('.sheet button, .sheet a, .sheet input, .sheet select, .sheet textarea')); var first = f[0], last = f[f.length - 1]; if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); } else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); } }
    });
    if (window.matchMedia) { var mq = window.matchMedia('(min-width:1024px)'); var onMq = function () { if (st.route.indexOf('person-') === 0 && !mq.matches) { st.drawer = st.route.slice(7); st.route = 'people'; } render(); }; if (mq.addEventListener) mq.addEventListener('change', onMq); }
    if (opts.hash) addEventListener('hashchange', function () { var h = location.hash.slice(1); if (h && h !== st.route) go(h, true); });
    render();
    return { go: go, state: st };
  }

  window.NayaApp = { mount: mount };
})();
