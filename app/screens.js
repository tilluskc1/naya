/* =====================================================================
   NAYA APP SCREENS · mobile first, one column
   NayaApp.mount(el, start, opts) renders the app shell with the bottom dock
   and one of: today, tasks, task-<id>, calendar, chat, people, person-<id>,
   payroll. All numbers come from window.NayaData plus this mount's state, so
   resolving a task updates Today, Tasks, People and Payroll together.
   opts: { hash: true } keeps the screen in location.hash (#tasks, #task-kavya)
         { inert: true } renders a non-interactive frame (flow map)
         { chatEmpty: true } starts Chat on its empty state
   Other HR areas (Performance, Hiring, Onboarding, Documents, Attendance, My space) live in app/modules/<id>.js.
   Each one calls NayaApp.register({ id, label, icon, state, render, after, overlay, act, submit, change, input, key,
   title, palette }) before mount and gets the shell's helpers as its first argument (see modApi below).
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
  /* one date format: "Mon 23 Nov" this year, "Sun 3 Mar 2024" in any other year */
  var dayLabel = function (k) { var d = toD(k); return DAYS[dow(d)].slice(0, 3) + ' ' + d.getDate() + ' ' + MON[d.getMonth()] + (String(k).slice(0, 4) !== String(D.today).slice(0, 4) ? ' ' + d.getFullYear() : ''); };

  function ensureSprite() { if (window.NayaIcons) window.NayaIcons.mount(); }

  var DOCK = [['today', 'Today', 'today'], ['tasks', 'Tasks', 'tasks'], ['calendar', 'Calendar', 'calendar'], ['timeoff', 'Time off', 'leave', 1], ['people', 'People', 'people'], ['payroll', 'Payroll', 'pay', 1], ['chat', 'Chat', 'chat']];
  /* web-only areas, grouped apart after Chat in the sidebar and listed in the phone's All areas sheet */
  var MORE = [['reports', 'Reports', 'report'], ['settings', 'Settings', 'settings']];
  var AREAS = [['payroll', 'Payroll', 'pay'], ['timeoff', 'Time off', 'leave']].concat(MORE);
  /* modules registered before mount: [{ id, label, icon, ... }] in sidebar order */
  var MODS = [];
  function modOf(name) { for (var i = 0; i < MODS.length; i++) if (MODS[i].id === name) return MODS[i]; return null; }
  var TAB_OF = { today: 'today', payroll: 'payroll', tasks: 'tasks', task: 'tasks', calendar: 'calendar', timeoff: 'timeoff', people: 'people', person: 'people', chat: 'chat', reports: 'reports', settings: 'settings' };

  function mount(root, start, opts) {
    opts = opts || {};
    ensureSprite();
    var st = { route: start || 'today', back: [], resolved: {}, taskTab: 'todo', calView: 'week', calSel: D.today, filter: 'all', q: '', drawer: opts.drawer || null, why: false, ap: false,
      calTab: 'calendar', calQ: '', calOff: {}, calFilters: false, peopleView: null, dirBy: 'all', dirLayout: 'grid', dirMore: false,
      ptab: 'job', repTab: 'overview', report: null, edit: null, addSkill: false, pmenu: false, toTab: 'overview', payTab: 'overview', dialog: null, dlgErr: null,
      threads: JSON.parse(JSON.stringify(D.chat.threads)), chatId: 't1', chatQ: '', chatTag: 'all', chatDraft: '', naya: !!opts.naya, nayaHist: false };
    if (opts.state) Object.keys(opts.state).forEach(function (k) { st[k] = opts.state[k]; });
    /* the app page keeps the persona it has (saved state, or window.NAYA_PERSONA before the scripts load); an embedded mount (a story) says which one it wants and gets HR otherwise */
    var wantP = opts.persona || (opts.hash ? D.persona : 'hr'); if (wantP !== D.persona) D.setPersona(wantP);
    if (D.persona !== 'hr') { st.threads = [{ id: 'tself', title: 'New chat', when: 'Now', tag: 'people', ctx: 'me', msgs: [] }]; st.chatId = 'tself'; }
    /* the app (hash routes) keeps its changes across reloads: chat threads join NayaData's saved state, then everything restores before the first render */
    if (opts.hash && D.persist) {
      D.persist.register('shell', { get: function () { return { threads: st.threads, chatId: st.chatId, threadsBy: st.threadsBy || {} }; }, set: function (v) {
        if (!v || !Array.isArray(v.threads) || !v.threads.length) return;
        v.threads.forEach(function (t) { (t.msgs || []).forEach(function (m) { if (m.state === 'streaming') m.state = 'done'; }); }); /* an answer cut off by the reload shows in full */
        st.threads = v.threads; st.chatId = v.threads.some(function (t) { return t.id === v.chatId; }) ? v.chatId : v.threads[0].id; if (v.threadsBy) st.threadsBy = v.threadsBy; /* each persona's chats */ } });
      D.persist.start();
    }
    if (opts.chatEmpty) { st.threads.unshift({ id: 'tnew', title: 'New chat', when: 'Now', tag: 'payroll', ctx: 'today', msgs: [] }); st.chatId = 'tnew'; }
    st.chat = st.threads.filter(function (t) { return t.id === st.chatId; })[0].msgs;
    st.mod = st.mod || {}; MODS.forEach(function (m) { var init = st.mod[m.id], ms = st.mod[m.id] = m.state ? m.state(D) : {}; if (init) Object.keys(init).forEach(function (k) { ms[k] = init[k]; }); });
    st.resolved = D.resolved; st.attest = [false, false]; /* task decisions and the run live in NayaData (data.js), so every route agrees */

    /* ---------- derived numbers (one source of truth) ---------- */
    function notReady() { return D.notReadyIds(); }
    function ready() { return D.company.people - notReady().length; }
    function todo() { return D.myWork(); } /* my payroll tasks and what every area says needs me, in focus order; work waiting on others is in the Tasks table */
    function goOf(t) { return t.go || 'task-' + t.id; }
    /* nothing blocks pay and the run waits on you (lock it, sign it off): that step is Today's focus, ahead of other areas' items */
    function runStep() { return !D.blockingTasks().length && ['inputs', 'locked'].indexOf(D.runPhase()) > -1; }
    function lateTag(t) { return D.isLate(t) || t.late ? '<b class="late">Overdue</b> · ' : ''; } /* a word in the danger ink, not a pill: it sits inside a sentence */
    function statusOf(p) { return notReady().indexOf(p.id) > -1 ? 'decision' : 'ready'; }

    /* ---------- shared pieces ---------- */
    function head(title, sub, opt) {
      opt = opt || {};
      return '<header class="top' + (opt.back ? ' top--back' : '') + (opt.greet ? ' top--greet' : '') + '">' +
        (opt.back ? '<button type="button" class="n-btn n-btn--icon n-btn--glass" data-act="back" aria-label="Back">' + icon('back') + '</button>' : '') +
        '<h1 class="title" tabindex="-1">' + esc(title) + (sub ? '<span>' + esc(sub) + '</span>' : '') + '</h1>' + (opt.end || '') + '<button type="button" class="n-btn n-btn--icon n-btn--glass naya-open" data-act="naya" aria-haspopup="dialog" aria-label="Ask Naya"><span class="n-mark n-mark--sm" aria-hidden="true">N</span></button><button type="button" class="n-btn n-btn--icon n-btn--glass areas-open" data-act="dialog" data-v="areas" aria-haspopup="dialog" aria-label="All areas">' + icon('grid') + '</button></header>';
    }
    function greet() { var h = new Date().getHours(); return (h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening') + ', ' + D.me.name.split(' ')[0]; }
    function updates() { return D.runWords().head; }
    function ring() {
      var r = 28, C = 2 * Math.PI * r, left = notReady().length / D.company.people;
      return '<svg class="ring" viewBox="0 0 64 64" role="img" aria-label="' + ready() + ' of ' + D.company.people + ' people ready, ' + notReady().length + ' left"><circle class="ring__ok" cx="32" cy="32" r="' + r + '"/>' +
        (left ? '<circle class="ring__left" cx="32" cy="32" r="' + r + '" stroke-dasharray="' + Math.max(C * left, 3).toFixed(1) + ' ' + C.toFixed(1) + '" transform="rotate(-90 32 32)"/>' : '') +
        '<text class="ring__s ring__n" x="32" y="33" text-anchor="middle">' + notReady().length + '</text><text class="ring__sub ring__s" x="32" y="46" text-anchor="middle">left</text><text class="ring__big" x="32" y="40" text-anchor="middle">' + ready() + '</text></svg>';
    }
    function strip(sel, mode) {
      var start = toD('2026-11-23'), html = '';
      for (var i = 0; i < 7; i++) {
        var d = new Date(start); d.setDate(start.getDate() + i); var k = iso(d), isToday = k === D.today, isPay = k === D.run.payday;
        var lab = (isToday ? ', today' : '') + (isPay ? ', payday' : '') + ((D.agenda[k] || []).length ? ', ' + D.agenda[k].length + ' on the agenda' : '');
        html += '<li><button type="button" class="day' + (isToday ? ' is-today' : '') + (isPay ? ' is-pay' : '') + '" data-day="' + k + '"' + (mode === 'select' ? ' aria-pressed="' + (k === sel) + '"' : '') + (isToday ? ' aria-current="date"' : '') + '><small aria-hidden="true">' + DAYS[i][0] + '</small><span class="sr">' + DAYS[i] + ' </span><b>' + d.getDate() + '</b><span class="sr"> ' + MONTH[d.getMonth()] + esc(lab) + '</span>' + (isToday ? '<em aria-hidden="true">Today</em>' : isPay ? '<em aria-hidden="true">Payday</em>' : '') + '</button></li>';
      }
      return '<ol class="strip" aria-label="This week">' + html + '</ol>';
    }
    /* "View as" (demo personas, D.persona): HR keeps the shell above; a manager or an employee gets their own Home (module me) */
    function isHR() { return D.persona === 'hr'; }
    function selfNav() {
      /* web: the sidebar is the page's tabs, in the same order (Home, Pay, Time off, Attendance, Growth, Documents, Profile, Team), then Chat.
         Phone: the dock keeps its five, Home, Time off, Pay, Team, Chat */
      if (WEB()) return [['me', 'Home', 'home'], ['me-pay', 'Pay', 'pay'], ['me-timeoff', 'Time off', 'leave'], ['me-attendance', 'Attendance', 'clock', 1], ['me-growth', 'Growth', 'target', 1], ['me-documents', 'Documents', 'file', 1], ['me-profile', 'Profile', 'user', 1]]
        .concat(D.can('me.team') ? [['me-team', 'Team', 'people']] : [], [['chat', 'Chat', 'chat']]);
      return [['me', 'Home', 'home'], ['me-timeoff', 'Time off', 'leave'], ['me-pay', 'Pay', 'pay'], ['me-attendance', 'Attendance', 'clock', 1], ['me-growth', 'Growth', 'target', 1], ['me-documents', 'Documents', 'file', 1], ['me-profile', 'Profile', 'user', 1]]
        .concat(D.can('me.team') ? [['me-team', 'Team', 'people']] : [], [['chat', 'Chat', 'chat']]);
    }
    function selfTab() { var p = st.route.split('-'); return p[0] !== 'me' ? p[0] : !p[1] || p[1] === 'home' ? 'me' : 'me-' + p[1]; }
    function personaPick(cls, key) {
      var id = 'pv-' + key + '-' + uid;
      return '<div class="persona ' + cls + '"><label class="n-label" for="' + id + '">View as (demo)</label><span class="n-select"><select class="n-input" id="' + id + '" data-act="persona" aria-describedby="' + id + '-h">' + D.personas.map(function (x) { return '<option value="' + x.id + '"' + (x.id === D.persona ? ' selected' : '') + '>' + esc(D.personaLabel(x.id)) + '</option>'; }).join('') + '</select>' + icon('down', 'ic--sm') + '</span><small id="' + id + '-h">Demo switch, not a sign-in.</small></div>';
    }
    function allowed(name) { return isHR() || D.can(name === 'task' ? 'tasks' : name); }
    /* the area's own name, never a person's (pageName follows an open profile) */
    function areaName(name) {
      if (name === 'task' || name === 'tasks') return 'Tasks';
      var M = modOf(name); if (M) return M.label;
      var d = DOCK.concat(MORE).filter(function (x) { return x[0] === name; })[0];
      return d ? d[1] : 'This area';
    }
    function noAccess(name) {
      return '<section class="screen" aria-label="No access">' + head(areaName(name)) + '<div class="noaccess" role="status"><h2>You do not have access to this area</h2><p>' + esc(areaName(name)) + ' is for HR. You are viewing Naya as ' + esc(D.personaLabel()) + '.</p>' +
        '<button type="button" class="n-btn n-btn--primary" data-go="me">' + icon('home', 'ic--sm') + 'Go to Home</button></div></section>';
    }
    function dock() {
      var rn = st.route.split('-')[0], tab = !isHR() ? selfTab() : TAB_OF[rn] || (modOf(rn) && modShown(modOf(rn)) ? rn : 'today');
      /* web sidebar: brand and search stay at the top, Reports, Settings and "View as" at the bottom; only the list of areas scrolls */
      var items = isHR() ? DOCK.slice(0, -1).concat(modNav(), DOCK.slice(-1)) : selfNav(), foot = isHR() ? MORE.map(function (d) { return d.concat(1); }) : [['settings', 'Settings', 'settings', 1]];
      var item = function (d) {
        var on = d[0] === tab;
        var un = d[0] === 'chat' && D.talk ? D.talk.unread() : 0; /* messages from people you have not read yet */
        return '<button type="button" class="dock__item' + (d[3] ? ' dock__item--web' : '') + '" data-go="' + d[0] + '"' + (on ? ' aria-current="page"' : '') + '>' + icon(d[2]) + '<span class="dock__lab">' + d[1] + '</span>' + (un ? '<span class="n-unread">' + un + '<span class="sr"> unread</span></span>' : '') + '</button>';
      };
      return '<nav class="dock" aria-label="Main"><p class="dock__brand"><span class="n-mark" aria-hidden="true">N</span><span>Naya<small>' + esc(D.company.name) + '</small></span></p>' +
        (window.NayaUI ? '<button type="button" class="dock__search" data-palette aria-keyshortcuts="Control+K Meta+K">' + icon('search', 'ic--sm') + '<span>Search</span><kbd class="n-kbd">' + (typeof navigator !== 'undefined' && /Mac|iP/.test(navigator.platform || '') ? '⌘' : 'Ctrl') + ' K</kbd></button>' : '') +
        '<button type="button" class="dock__search dock__ask" data-act="naya" aria-expanded="' + !!st.naya + '" aria-keyshortcuts="Control+J Meta+J"><span class="n-mark n-mark--sm" aria-hidden="true">N</span><span>Ask Naya</span><kbd class="n-kbd">' + nayaKbd() + '</kbd></button>' +
        '<div class="dock__list">' + items.map(item).join('') + '</div><div class="dock__foot">' + foot.map(item).join('') + personaPick('dock__persona', 'dock') + '</div></nav>';
    }
    function cta(label, go, extra) { return '<button type="button" class="n-btn n-btn--primary n-btn--lg"' + (go ? ' data-go="' + go + '"' : '') + (extra || '') + '>' + label + '</button>'; }

    /* ---------- screens ---------- */
    var S = {};
    S.today = function () {
      var list = todo(), step = runStep(), t = step ? null : list[0], next = step ? list[0] : list[1];
      var hd = t && D.decisionOf(t.id);
      var hero = t ? '<article class="hero" aria-labelledby="t-hero-' + uid + '"><p class="eyebrow">Today’s focus · 1 of ' + list.length + (hd ? ' · ' + esc(hd.status) : '') + '</p>' + (D.isLate(t) ? '<p>' + lateTag(t) + '<span>Was due ' + esc(t.due) + '</span></p>' : '') + '<h2 id="t-hero-' + uid + '">' + esc(t.hero || t.title) + '</h2>' + (t.why ? '<p class="lede">' + esc(t.why) + '</p>' : '') + (t.risk ? '<p class="hero__risk">' + icon('alert', 'ic--sm') + '<span>' + esc(t.risk) + '</span></p>' : '') + cta(esc(t.cta) + (t.mins ? ' <span class="n-btn__meta">· ' + t.mins + ' min</span>' : ''), goOf(t)) + '</article>'
        : '<article class="hero" aria-labelledby="t-hero-' + uid + '"><p class="eyebrow">Today’s focus</p><h2 id="t-hero-' + uid + '">' + esc(D.runWords().title) + '</h2><p class="lede">' + esc(runNext()) + '</p>' + cta('Open the run', 'payroll') + '</article>';
      return '<section class="screen screen--today" aria-label="Today">' +
        head(greet(), updates(), { greet: true, end: ring() + '<button type="button" class="n-btn n-btn--icon n-btn--glass me" data-act="appearance" aria-haspopup="dialog" aria-expanded="' + st.ap + '" aria-label="Preferences" title="Preferences">' + icon('settings') + '</button>' }) +
        '<div class="cols tp"><div class="col-main"><div class="stack">' +
          '<button type="button" class="back-card" data-go="payroll"><span>' + esc(D.run.name) + ' · ' + D.run.approvalsDone + ' of ' + D.run.approvals.length + ' approved</span>' + icon('next', 'ic--sm') + '</button>' +
          hero +
          (next ? '<button type="button" class="peek" data-go="' + goOf(next) + '"><span>Next up · ' + esc(next.title) + (D.isLate(next) ? ' · Overdue' : '') + '</span></button>' : '<p class="peek peek--quiet">No other items today</p>') +
        '</div><button type="button" class="n-btn n-btn--secondary n-btn--lg ask-phone" data-act="asknaya" data-v="today"><span class="n-mark" aria-hidden="true">N</span>Ask Naya</button></div><div class="col-side">' + strip(null, 'go') + '</div></div>' +
        webToday(list) +
      '</section>';
    };
    /* web Today (1024px and wider): the owner's Glass desktop mockup, data driven */
    function webToday(list) {
      var step = runStep(), t = step ? null : list[0], rest = step ? list.slice(0, 2) : list.slice(1, 3), left = notReady(), names = left.map(function (id) { return D.person[id].name.split(' ')[0]; });
      var start = toD('2026-11-23'), days = '', ev = '';
      for (var i = 0; i < 7; i++) {
        var d = new Date(start); d.setDate(start.getDate() + i); var k = iso(d), isT = k === D.today, isP = k === D.run.payday;
        days += '<li class="' + (isT ? 'is-today' : '') + (isP ? ' is-pay' : '') + '"' + (isT ? ' aria-current="date"' : '') + '><small aria-hidden="true">' + DAYS[i][0] + '</small><b><span class="sr">' + DAYS[i] + ' </span>' + d.getDate() + '</b>' + (isT || isP ? '<span class="sr">, ' + (isT ? 'today' : '') + (isT && isP ? ', ' : '') + (isP ? 'payday' : '') + '</span>' : '') + '</li>';
        if (i > 0 && i < 4 && (D.agenda[k] || []).length) { var a = D.agenda[k][D.agenda[k].length - 1]; ev += '<li><span>' + esc(dayLabel(k).split(' ').slice(0, 2).join(' ')) + '</span>' + (a.go ? '<button type="button" class="tw-evb" data-go="' + a.go + '"><b>' + esc(D.runWords().agenda(a)) + '</b><small>' + esc(a.time) + '</small></button>' : '<b>' + esc(D.runWords().agenda(a)) + '</b>') + '</li>'; }
      }
      var focus = t ? '<article class="n-evidence" aria-labelledby="tw-f-' + uid + '"><div class="n-evidence__top"><span>Today’s focus · 1 of ' + list.length + '</span>' + (t.person ? avatar(D.person[t.person], 'tw-avatar') : '') + '</div>' +
          '<h3 id="tw-f-' + uid + '">' + esc(t.hero || t.title) + '</h3><p>' + esc(t.why) + (t.risk ? ' ' + esc(t.risk) : '') + '</p>' +
          (t.records ? '<dl class="n-compare">' + t.records.map(function (r) { return '<div><dt>' + esc(r.label) + '</dt><dd>' + r.parts.map(function (p) { return p[1] ? '<mark>' + esc(p[0]) + '</mark>' : esc(p[0]); }).join('') + '</dd></div>'; }).join('') + '</dl>' : '') +
          '<div class="n-evidence__act"><button type="button" class="n-btn n-btn--primary n-btn--lg" data-go="' + goOf(t) + '">' + esc(t.cta) + (t.mins ? ' <span class="n-btn__meta">· ' + t.mins + ' min</span>' : '') + '</button><span class="n-muted">' + lateTag(t) + (D.isLate(t) ? 'Was due ' : 'Due ') + esc(t.due) + '</span></div></article>'
        : '<article class="n-evidence" aria-labelledby="tw-f-' + uid + '"><div class="n-evidence__top"><span>Today’s focus</span></div><h3 id="tw-f-' + uid + '">' + esc(D.runWords().title) + '</h3><p>' + esc(runNext()) + '</p><div class="n-evidence__act"><button type="button" class="n-btn n-btn--primary n-btn--lg" data-go="payroll">Open the run</button></div></article>';
      return '<div class="tw">' +
        '<div class="tw-head"><p class="tw-meta"><span>' + esc(D.todayLabel) + '</span><i aria-hidden="true">•</i><b>' + esc(D.runWords().payline) + '</b><i aria-hidden="true">•</i><span>Net payable ' + esc(payShort()) + ', ' + esc(D.run.status) + '</span><i aria-hidden="true">•</i><span>Times in IST</span></p>' +
          '<div class="tw-ready"><b>' + ready() + ' of ' + D.company.people + ' ready</b><small>' + (left.length ? '<span class="tw-dot" aria-hidden="true"></span>' + left.length + ' left · ' + esc(names.join(', ')) : 'Everyone is ready') + '</small></div></div>' +
        '<div class="tw-cols"><div class="tw-l">' +
          '<section class="tw-panel tw-run" aria-labelledby="tw-r-' + uid + '"><div class="tw-run__head"><span class="tw-spin" aria-hidden="true"></span><h2 id="tw-r-' + uid + '"><b>' + esc(D.run.name) + '</b><span>Net payable ' + esc(payShort()) + ', ' + esc(D.run.status) + '</span></h2><span class="tw-run__who">' + esc(D.runWords().who) + '</span></div>' +
            focus +
            (rest.length ? '<div class="tw-rows">' + rest.map(function (x, i) { return '<button type="button" class="tw-row" data-go="' + goOf(x) + '"><span class="tw-row__l">' + (i ? 'Still to do' : 'Next up') + '</span><span class="tw-row__t">' + esc(x.title) + '</span><span class="tw-row__d">' + lateTag(x) + (D.isLate(x) ? 'was due ' : 'by ') + esc(x.due) + '</span></button>'; }).join('') + '</div>' : '') +
          '</section>' +
          '<button type="button" class="tw-ask" data-act="asknaya" data-v="today"><span class="n-mark" aria-hidden="true">N</span><span class="tw-ask__p">Ask Naya about November payroll</span><span class="tw-ask__go" aria-hidden="true">' + icon('send', 'ic--sm') + '</span></button>' +
        '</div><div class="tw-side">' +
          '<section class="tw-panel tw-week" aria-labelledby="tw-w-' + uid + '"><div class="tw-sh"><h2 id="tw-w-' + uid + '">This week</h2><span>23–29 Nov</span></div><ol class="tw-days">' + days + '</ol><p class="tw-key" aria-hidden="true"><i></i>Payday</p><ul class="tw-ev">' + ev + '</ul></section>' +
          '<section class="tw-appr" aria-labelledby="tw-a-' + uid + '"><div class="tw-sh"><h2 id="tw-a-' + uid + '">Approvals</h2>' + icon('lock', 'ic--sm') + '</div>' +
            '<p class="tw-appr__n"><b>' + D.run.approvalsDone + ' of ' + D.run.approvals.length + '</b>before pay is released</p><ol class="n-timeline">' + D.run.approvals.map(function (a, i) {
              return '<li' + (a.done ? ' class="is-done"' : i === D.run.approvalsDone && D.run.stage === 'locked' ? ' class="is-current" aria-current="step"' : '') + '><span class="n-tl-dot" aria-hidden="true">' + (a.done ? icon('check', 'ic--sm') : i + 1) + '</span><div><b>' + esc(a.name) + '</b><small>' + esc(a.role) + '</small></div><div class="n-r"><b>' + esc(a.state) + '</b><small>Due ' + esc(a.due) + '</small></div></li>';
            }).join('') + '</ol>' +
            '<button type="button" class="tw-open" data-go="payroll">Open the run' + icon('next', 'ic--sm') + '</button>' +
            '<p class="n-note">' + icon('lock', 'ic--sm') + '<span><b>Naya never releases pay on its own.</b> It drafts, checks and reminds. People approve.</span></p></section>' +
        '</div></div></div>';
    }
    S.tasks = function () {
      var tab = st.taskTab, blk = D.blockingTasks(), rows = tab === 'todo' ? todo() : D.byFocus(D.tasks).filter(function (t) { return tab === 'done' ? (t.state === 'done' || st.resolved[t.id]) : tab === 'blocking' ? blk.indexOf(t) > -1 : t.state === tab; });
      var hero = tab === 'todo' ? rows[0] : null; if (hero) rows = rows.slice(1);
      var groups = [['blocks', 'Blocks the run'], ['late', 'Overdue'], ['today', 'Today'], ['week', 'This week'], ['later', 'Later']], shown = 0;
      var groupOf = function (t) { var r = D.focusRank(t); return r === 0 ? 'blocks' : r === 1 ? 'late' : r === 5 ? 'later' : t.group; }; /* the phone list follows the focus order */
      var counts = { todo: todo().length, waiting: D.tasks.filter(function (t) { return t.state === 'waiting'; }).length, done: D.tasks.filter(function (t) { return t.state === 'done' || st.resolved[t.id]; }).length };
      var list = groups.map(function (g) {
        var gr = rows.filter(function (t) { return groupOf(t) === g[0]; }).slice(0, st.taskAll ? Infinity : Math.max(0, 6 - shown)); shown += gr.length;
        if (!gr.length) return '';
        return '<section class="group" aria-label="' + g[1] + '"><h2 class="group__h">' + g[1] + '</h2><ul class="n-entries">' + gr.map(function (t) {
          var state = st.resolved[t.id] ? 'done' : t.state, sr = D.taskStatus(t).word + (t.blocks && D.isOpen(t.id) && t.state === 'todo' ? ', blocks the run' : '');
          /* two lines on a phone: the whole title, then when it is due (and its state outside To do); Overdue is a badge */
          var late = D.isLate(t), inner = '<span class="n-entry__t">' + esc(t.title) + '<small class="n-entry__s">' + (late ? 'Was due ' : '') + esc(t.due) + (state !== 'todo' || /blocks/.test(sr) ? ' · ' + esc(sr) : '') + '</small></span>' + (late ? badge('Overdue', 'danger') : '');
          return '<li>' + (t.records || t.go ? '<button type="button" class="n-entry n-entry--2" data-go="' + goOf(t) + '">' + inner + '</button>' : '<div class="n-entry n-entry--static n-entry--2">' + inner + '</div>') + '</li>';
        }).join('') + '</ul></section>';
      }).join('');
      var others = D.openWork().length - counts.todo, tsub = counts.todo + ' for you' + (others ? ', ' + others + ' with others' : '') + ', ' + blk.length + (blk.length === 1 ? ' blocks' : ' block') + ' the run';
      if (WEB()) return '<section class="screen" aria-label="Tasks">' + head('Tasks', tsub) + taskStats() + tasksTable() + '</section>';
      return '<section class="screen" aria-label="Tasks">' + head('Tasks', tsub) + taskStats() +
        '<div class="cols"><div class="col-main">' + '<div class="n-seg" role="group" aria-label="Show tasks">' + [['todo', 'To do'], ['blocking', 'Blocking'], ['waiting', 'Waiting'], ['done', 'Done']].map(function (x) { return '<button type="button" data-act="tasktab" data-v="' + x[0] + '" aria-pressed="' + (tab === x[0]) + '">' + x[1] + '</button>'; }).join('') + '</div>' +
        (hero ? '<article class="hero hero--compact" aria-labelledby="t-now-' + uid + '"><p class="eyebrow">Do now</p><h2 id="t-now-' + uid + '">' + esc(hero.hero || hero.title) + '</h2>' + cta(esc(hero.cta), goOf(hero)) + '</article>' : '') +
        '</div><div class="col-side">' + (list ? '<div class="listcard">' + list + '</div>' + (rows.length > shown ? '<button type="button" class="quiet" data-act="taskall">Show all ' + (rows.length + (hero ? 1 : 0)) + '</button>' : '') : '<p class="n-empty">Nothing here yet.</p>') + '</div></div></section>';
    };
    S.task = function (id) {
      var t = D.task[id]; if (!t || !t.records) return S.tasks();
      var dec = D.decisionOf(id), open = D.isOpen(id), stt = D.taskStatus(t), locked = D.run.stage !== 'inputs', p = t.person && D.person[t.person];
      var lockNote = '<p class="evi__note">' + icon('lock', 'ic--sm') + ' The run is locked. Unlock it on Payroll to change this.</p>';
      var choosing = t.state === 'todo' && !locked && (open || st.rechoose === id), opts = D.optionsOf(id).filter(function (o) { return !dec || o.id !== dec.choice || !open; });
      var recs = '<dl class="n-compare" aria-label="Records compared">' + t.records.map(function (r) {
        var plain = r.parts.map(function (p) { return p[0]; }).join('');
        return '<div><dt>' + esc(r.label) + '</dt><dd aria-label="' + esc(plain) + '">' + r.parts.map(function (p) { return p[1] ? '<mark>' + esc(p[0]) + '</mark>' : esc(p[0]); }).join('') + '</dd></div>';
      }).join('') + '</dl>';
      var srcs = '<div class="n-sources evi__src" role="group" aria-label="Sources"><button type="button" class="n-btn n-btn--sm n-btn--soft" data-go="' + (p ? 'person-' + p.id : 'payroll') + '">' + icon('file', 'ic--sm') + esc(t.source) + '</button>' +
        (id === 'kavya' ? '<button type="button" class="n-btn n-btn--sm n-btn--soft" data-go="person-kavya">' + icon('file', 'ic--sm') + 'PAN card, 16 Nov</button>' : '') + '</div>';
      var done = dec ? '<div class="evi__done"><p>' + badge(dec.status, dec.tone) + ' <span>Decided by ' + esc(dec.by) + ', ' + esc(dec.at) + '</span></p>' + (dec.note ? '<p class="evi__note">' + esc(dec.note) + '</p>' : '') +
        ((dec.earlier || []).map(function (x) { return '<p class="evi__note">Earlier: ' + esc(x.status) + ', by ' + esc(x.by) + ', ' + esc(x.at) + (x.note ? '. ' + esc(x.note) : '') + '</p>'; }).join('')) +
        (open && t.blocks ? '<p class="evi__note">Still blocks the run until you choose.</p>' : '') +
        (locked && t.state === 'todo' ? lockNote : !open && st.rechoose !== id ? '<button type="button" class="n-btn n-btn--secondary" data-act="rechoose" data-id="' + id + '">Change decision</button>' : '') + '</div>'
        : locked && t.state === 'todo' ? '<div class="evi__done">' + lockNote + '</div>' : '';
      var choose = choosing ? '<div class="n-evidence__act evi__act">' + opts.map(function (o, i) {
          var cls = 'n-btn n-btn--lg ' + (i ? 'n-btn--secondary' : 'n-btn--primary');
          return o.pay || o.reason || D.liftOf(id, o.id) ? '<button type="button" class="' + cls + '" data-act="dialog" data-v="decide-' + o.id + '" data-t="' + id + '" aria-haspopup="dialog">' + esc(o.label) + '</button>'
            : '<button type="button" class="' + cls + '" data-act="decide" data-id="' + id + '" data-o="' + o.id + '">' + esc(o.label) + '</button>';
        }).join('') + (st.rechoose === id ? '<button type="button" class="n-btn n-btn--ghost n-btn--lg" data-act="rechoose" data-id="">Keep ' + esc(dec.status.toLowerCase()) + '</button>' : '') + '</div>' : '';
      return '<section class="screen" aria-label="Task">' + head(t.title, null, { back: true }) +
        '<div class="cols"><div class="col-main"><article class="n-evidence evi" aria-labelledby="t-issue-' + uid + '"><div class="n-evidence__top"><span>' + (t.blocks && open ? 'Blocks the run · Due ' + esc(t.due) : t.blocks ? 'Decided · no longer blocks the run' : 'Due ' + esc(t.due)) + '</span>' + badge(stt.word, stt.tone) + '</div>' +
          '<h2 id="t-issue-' + uid + '">' + esc(t.why) + '</h2>' + (t.risk && open ? '<p>' + esc(t.risk) + '</p>' : '') + recs + srcs +
          '<button type="button" class="linkbtn" data-act="why" aria-expanded="' + st.why + '" aria-controls="why-' + id + '">Why is this flagged?</button>' +
          '<div class="why" id="why-' + id + '"' + (st.why ? '' : ' hidden') + '><p>' + esc(t.reason) + '</p></div>' + done + choose +
        '</article></div><div class="col-side"><p class="n-note">' + icon('lock', 'ic--sm') + '<span><b>Naya never changes pay on its own.</b> Your decision is logged with your name for Finance on run v' + D.run.version + '. Anything that changes or holds pay asks you to confirm first.</span></p><button type="button" class="n-btn n-btn--secondary ask-task" data-act="asknaya" data-v="task-' + id + '"><span class="n-mark n-mark--sm" aria-hidden="true">N</span>Ask Naya about this</button></div></div></section>';
    };
    /* ---------- decisions, the run and its sign-off (state and rules in data.js) ---------- */
    function runNext() { return D.runWords().next; }
    function first(sel) { sel.split(', ').some(function (s) { var el = root.querySelector(s); if (el) el.focus(); return !!el; }); } /* the first selector that matches, in the order given */
    function undoToast(msg, fn) { if (window.NayaUI && window.NayaUI.toast && typeof document !== 'undefined' && document.body) window.NayaUI.toast(msg, 'Undo', fn, { scope: 'run' }); } /* a run decision: its Undo applies anywhere until the run is locked */
    /* an undo toast only undoes the decision it was made for */
    function undoRefused(u) { return u.error === 'changed' ? 'This was changed since. Nothing undone.' : 'The run is locked. Unlock it to change this.'; }
    function decided(id, r, msg) {
      st.rechoose = null; st.dialog = null; render(); first('.evi__done [data-act="rechoose"], .evi__act button, .title');
      undoToast(msg, function () { var u = D.undoDecision(id, r.prev, r.decision); if (u.error) { toast(undoRefused(u)); return; } render(); first(st.route === 'tasks' ? '[data-act="markdone"][data-id="' + id + '"], .title' : '.evi__act button, .title'); toast('Undone. ' + D.task[id].title + ' is open again.'); });
    }
    function runClick(a, act, v) {
      var id = a.getAttribute('data-id'), r, o;
      if (act === 'decide' || act === 'markdone') {
        o = act === 'markdone' ? 'done' : a.getAttribute('data-o'); r = D.decide(id, o);
        if (r.error) { toast(r.error === 'locked' ? 'The run is locked. Unlock it to change this.' : 'That choice isn’t available.'); return true; }
        if (act === 'markdone') { render(); first('.title'); undoToast(D.saidOf(id, 'done'), function () { var u = D.undoDecision(id, r.prev, r.decision); if (u.error) { toast(undoRefused(u)); return; } render(); first('[data-act="markdone"][data-id="' + id + '"], .title'); toast('Undone.'); }); return true; }
        decided(id, r, D.saidOf(id, o)); return true;
      }
      if (act === 'rechoose') { var was = st.rechoose; st.rechoose = id || null; rerender(id ? '.evi__act button' : '[data-act="rechoose"][data-id="' + was + '"]'); return true; }
      if (act === 'toblocking') { st.taskTab = 'blocking'; st.taskView = 'blocking'; go('tasks'); return true; }
      if (act === 'signoff') {
        r = D.signOff({ attest: st.attest });
        if (r.error) { toast(r.error === 'attest' ? 'Tick both checks to approve.' : 'Lock the run before you sign off.'); return true; }
        st.attest = [false, false]; render(); first('[data-act="dialog"][data-v="withdraw"], .title'); toast('You approved run v' + D.run.version + '. Rohit Sen in Finance is told and approves next.', { kind: 'run' }); return true; /* a run step replaces the last one */
      }
      return false;
    }
    function runSubmit(f, kind, val) {
      var e = {};
      if (kind === 'decide') {
        var id = f.getAttribute('data-id'), o = f.getAttribute('data-o'), op = D.optionOf(id, o), r = D.decide(id, o, { note: val('note') });
        if (r.error === 'reason') { st.dlgErr = { note: 'Enter a reason. Finance sees it with the decision.' }; render(); refocus('[aria-invalid="true"]'); return; }
        if (r.error) { st.dialog = null; render(); toast(r.error === 'locked' ? 'The run is locked. Unlock it to change this.' : 'That choice isn’t available.'); return; }
        decided(id, r, D.saidOf(id, o)); return;
      }
      var k = f.getAttribute('data-k'), R = D.run, res, msg, to;
      if (k === 'sendback') { res = D.sendBack(val('note')); if (res.error === 'note') { st.dlgErr = { note: 'Write what needs to change.' }; render(); refocus('[aria-invalid="true"]'); return; } msg = 'Sent back with your note. Run v' + R.version + ' takes changes.'; to = '[data-act="dialog"][data-v="lock"], .title'; }
      else if (k === 'lock') { res = D.lockRun(); msg = 'Run v' + R.version + ' locked. Sign it off next.'; to = '.signoff h2'; }
      else if (k === 'unlock') { res = D.unlockRun(); msg = 'Run unlocked. Changes go into run v' + R.version + '.'; to = '[data-act="dialog"][data-v="lock"], .title'; }
      else if (k === 'withdraw') { res = D.withdrawApproval(); msg = 'Approval withdrawn. Run v' + R.version + ' is locked and waits on you.'; to = '.signoff h2'; }
      st.dialog = null; st.dlgErr = null; st.attest = [false, false]; render();
      if (res && res.error) { toast(res.error === 'blocked' ? 'Resolve the items that block the run first.' : 'That isn’t possible at this stage.'); return; }
      first(to); toast(msg, { kind: 'run' }); return e;
    }
    /* pay on hold stays out of the bank file: say so wherever the run's total is stated */
    function money(n) { return '₹' + INR.format(n); }
    function payShort() { return '₹' + (D.runPayable().payable / 1e5).toFixed(1) + ' L'; }
    function heldLine(cls) {
      var y = D.runPayable(); if (!y.held.length) return '';
      return '<p class="' + cls + '">' + esc(money(y.heldAmt)) + ' is on hold for ' + esc(y.held.map(function (x) { return x.person.name; }).join(', ')) + '. ' + esc(money(y.payable)) + ' goes to the bank for ' + y.paid + ' people on ' + esc(D.run.paydayLabel) + '.</p>';
    }
    function runDialog(d, e) {
      var R = D.run, v = 'run v' + R.version, note = function (label, hint) { var fid = 'f-note-' + uid;
        return '<div class="n-field"><label class="n-label" for="' + fid + '">' + esc(label) + ' <span aria-hidden="true">*</span></label><textarea class="n-input n-textarea" id="' + fid + '" name="note" rows="3" required aria-required="true"' + (e.note ? ' aria-invalid="true" aria-describedby="' + fid + '-e ' + fid + '-h"' : ' aria-describedby="' + fid + '-h"') + '></textarea>' +
          '<p class="n-hint" id="' + fid + '-h">' + esc(hint) + '</p>' + (e.note ? '<p class="n-error" id="' + fid + '-e">' + esc(e.note) + '</p>' : '') + '</div>'; };
      var foot = function (label) { return '<div class="n-dialog__foot"><button type="button" class="n-btn n-btn--secondary" data-act="dclose">Cancel</button><button type="submit" class="n-btn n-btn--primary">' + esc(label) + '</button></div>'; };
      if (d.indexOf('decide-') === 0) {
        var t = D.task[st.dialogT], op = t && D.optionOf(t.id, d.slice(7)); if (!op) return '';
        var lift = D.liftOf(t.id, op.id), verb = op.verb || op.label, what = [lift && lift.text, op.effect].filter(Boolean).join(' ') || op.note || '';
        return dialog(verb + '?', '<form data-form="decide" data-id="' + t.id + '" data-o="' + op.id + '" novalidate><div class="n-dialog__body"><div class="n-alert n-alert--warning">' + icon('alert', 'ic--sm') + '<div><b>' + esc(what) + '</b></div></div>' +
          (op.reason || (lift && lift.hold) ? note('Reason', 'Finance sees this with the decision. The earlier decision and its reason stay in the task’s history. You can undo it until the run is locked.') : '<p class="dlg-p">This is logged with your name for Finance' + (lift ? ', and the earlier decision stays in the task’s history' : '') + '. You can undo it or change the decision until the run is locked.</p>') + '</div>' + foot(verb) + '</form>');
      }
      if (d === 'lock') return dialog('Lock ' + v + '?', '<form data-form="runact" data-k="lock" novalidate><div class="n-dialog__body"><p class="dlg-p">Locking freezes pay for ' + R.people + ' people at ' + esc(R.netFull) + ' and opens your sign-off. Decisions on tasks can’t change while the run is locked.</p>' + heldLine('dlg-p') +
        '<p class="dlg-p">When you approve, Rohit Sen in Finance is told and approves next. You can unlock the run until you approve; changes then go into run v' + (R.version + 1) + '.</p></div>' + foot('Lock ' + v) + '</form>');
      if (d === 'unlock') return dialog('Unlock ' + v + '?', '<form data-form="runact" data-k="unlock" novalidate><div class="n-dialog__body"><p class="dlg-p">The run goes back to inputs as run v' + (R.version + 1) + '. Decisions can change again, and you lock and sign off again before Tue 6 pm.</p></div>' + foot('Unlock run') + '</form>');
      if (d === 'withdraw') return dialog('Withdraw your approval?', '<form data-form="runact" data-k="withdraw" novalidate><div class="n-dialog__body"><p class="dlg-p">Run v' + R.version + ' stays locked and waits on you again. Rohit Sen is told and can’t approve until you sign off again.</p></div>' + foot('Withdraw approval') + '</form>');
      if (d === 'sendback') return dialog('Send back ' + v, '<form data-form="runact" data-k="sendback" novalidate><div class="n-dialog__body">' + note('What needs to change', 'The run goes back to inputs as run v' + (R.version + 1) + ' with your note.') + '</div>' + foot('Send back') + '</form>');
      return '';
    }
    /* ---------- Ask Naya (chat) ----------
       Messages live in st.threads; decisions live in NayaData (D.chat.commit -> D.decide), so an action taken here shows on
       the task, Tasks and Payroll and survives re-renders. Answers stream through NayaAgent; a stream in progress keeps its
       element in chatLive and is moved into the new DOM on re-render, so it never restarts or duplicates. */
    var chatLive = {}, chatSeq = 0;
    function thread() { return st.threads.filter(function (t) { return t.id === st.chatId; })[0]; }
    function chatBusy() { return (st.chat || []).some(function (m) { return m.state === 'streaming'; }); }
    function nowShort() { return D.clock().split(', ').pop(); }
    function lastLine(m) {
      if (!m) return 'No messages yet';
      if (m.who === 'me') return 'You: ' + m.text;
      var c = m.card;
      if (c && c.type === 'action' && c.state === 'done') return 'Naya: ' + c.doneVerb + ' by ' + D.me.name.split(' ')[0] + ', drafted by Naya. ' + c.title;
      if (m.state === 'streaming') return 'Naya is answering…';
      return 'Naya: ' + String(m.text || '').split('\n')[0];
    }
    function chatList() {
      var q = st.chatQ.toLowerCase(), list = st.threads.filter(function (t) { var last = t.msgs[t.msgs.length - 1]; return (st.chatTag === 'all' || t.tag === st.chatTag) && (!q || (t.title + ' ' + lastLine(last)).toLowerCase().indexOf(q) > -1); });
      return '<section class="chatlist" aria-label="Chats"><div class="chatlist__top"><label class="n-tb__q n-tb__q--glass">' + icon('search', 'ic--sm') + '<span class="sr">Search chats</span><input type="search" data-chatq value="' + esc(st.chatQ) + '" placeholder="Search chats" autocomplete="off"></label><button type="button" class="n-btn n-btn--icon n-btn--glass" data-act="newchat" aria-label="New chat">' + icon('plus') + '</button></div>' +
        seg('chattag', [['all', 'All'], ['payroll', 'Payroll'], ['people', 'People']], st.chatTag, 'Filter chats') +
        (list.length ? '<ul class="chatlist__ul">' + list.map(function (t) { return '<li><button type="button" class="chatitem" data-act="chatopen" data-v="' + t.id + '"' + (t.id === st.chatId && WEB() ? ' aria-current="true"' : '') + '><span class="chatitem__top"><b>' + esc(t.title) + '</b><small>' + esc(t.when) + '</small></span><span class="chatitem__p" data-last="' + t.id + '">' + esc(lastLine(t.msgs[t.msgs.length - 1])) + '</span></button></li>'; }).join('') + '</ul>' : '<p class="n-empty">No chats match.</p>') + '</section>';
    }
    function followHTML(m, last) {
      if (!last || m.state !== 'done' || !m.follow || !m.follow.length) return '';
      return '<div class="chat-follow" role="group" aria-label="' + (m.intent === 'unknown' ? 'Closest questions Naya can answer' : 'Ask next') + '">' + m.follow.map(function (q) { return '<button type="button" class="n-btn n-btn--secondary n-btn--sm" data-act="ask" data-q="' + esc(q) + '">' + esc(q) + '</button>'; }).join('') + '</div>';
    }
    function msgHTML(m, i, all) {
      if (m.who === 'me') return '<li class="n-msg n-msg--me"><p>' + esc(m.text) + '</p></li>';
      var lastNaya = !all.slice(i + 1).some(function (x) { return x.who === 'naya'; });
      return '<li class="n-msg n-msg--naya" data-mid="' + esc(m.id) + '"><span class="n-mark" aria-hidden="true">N</span><div class="chat-a"><div class="n-bubble"><div data-ans="' + esc(m.id) + '"></div><div data-follow="' + esc(m.id) + '">' + followHTML(m, lastNaya) + '</div></div>' +
        (m.card ? '<div class="chat-card" data-card="' + esc(m.id) + '"></div>' : '') + '</div></li>';
    }
    function sendBtn() {
      return chatBusy() ? '<button type="button" class="n-btn n-btn--icon n-btn--secondary" data-act="chatstop" aria-label="Stop the answer" aria-keyshortcuts="Escape">' + icon('stop', 'ic--sm') + '</button>'
        : '<button type="submit" class="n-btn n-btn--icon n-btn--primary" aria-label="Send">' + icon('send', 'ic--sm') + '</button>';
    }
    /* Naya is a side panel, not a page: docked on the right on wide screens, over the page on narrower ones, a full sheet on phones.
       It stays open while you move between pages; an empty chat takes its suggested questions from the page you are on. */
    function nayaCtx() { return /^task-/.test(st.route) ? st.route : st.drawer ? 'person-' + st.drawer : st.route.split('-')[0]; }
    function nayaPanel() {
      var web = WEB(), t = thread(), hist = st.nayaHist || !t, msgs = t ? t.msgs : [], s0 = D.chat.starters(t && (msgs.length || t.ctx === 'me') ? t.ctx : nayaCtx());
      var body = hist ? chatList()
        : msgs.length ? '<ol class="n-thread chat-thread" aria-label="Messages">' + msgs.map(msgHTML).join('') + '</ol>'
        : '<div class="chat-empty"><h3>' + esc(s0.title) + '</h3><p class="chat-empty__sub">' + esc(s0.sub) + '</p><ul class="prompts" aria-label="Suggested questions">' + s0.prompts.map(function (p) { return '<li><button type="button" class="prompt" data-act="ask" data-q="' + esc(p) + '">' + esc(p) + '</button></li>'; }).join('') + '</ul></div>';
      var foot = hist ? '' : '<p class="sr" role="status" aria-live="polite" data-chatlive></p><div class="composer-wrap"><form class="n-composer" data-act="askform"><label class="sr" for="ask-' + uid + '">Ask Naya</label><input id="ask-' + uid + '" name="q" placeholder="Ask Naya…" autocomplete="off" enterkeyhint="send" value="' + esc(st.chatDraft || '') + '">' +
        '<span data-sendbtn>' + sendBtn() + '</span></form><p class="lockline">' + icon('lock', 'ic--sm') + 'Naya drafts. People approve.</p></div>';
      return '<aside class="naya' + (web ? '' : ' naya--sheet') + '" id="naya-' + uid + '"' + (web ? '' : ' role="dialog" aria-modal="true"') + ' aria-label="Naya, the assistant">' +
        '<header class="naya__head"><span class="n-mark" aria-hidden="true">N</span><h2 class="naya__t" tabindex="-1">Naya<small>' + esc(hist ? 'Earlier chats' : t.title) + '</small></h2>' +
        '<button type="button" class="n-btn n-btn--icon n-btn--ghost" data-act="nayahist" aria-pressed="' + !!hist + '" aria-label="Earlier chats">' + icon('list') + '</button>' +
        '<button type="button" class="n-btn n-btn--icon n-btn--ghost" data-act="newchat" aria-label="New chat">' + icon('plus') + '</button>' +
        '<button type="button" class="n-btn n-btn--icon n-btn--ghost" data-act="nayaclose" aria-label="Close Naya" aria-keyshortcuts="Escape">' + icon('x') + '</button></header>' +
        '<div class="naya__body">' + body + '</div>' + foot + '</aside>';
    }
    function nayaKbd() { return (typeof navigator !== 'undefined' && /Mac|iP/.test(navigator.platform || '') ? '⌘' : 'Ctrl') + ' J'; }
    function openNaya(ctx) {
      var want = ctx || nayaCtx(), t = thread();
      if (!t || (ctx && t.msgs.length)) { /* asked from a page: an empty chat about that page, not the last conversation */
        t = st.threads.filter(function (x) { return !x.msgs.length; })[0];
        if (!t) { chatSeq += 1; t = { id: 'tn' + uid + chatSeq, title: 'New chat', when: 'Now', tag: isHR() ? 'payroll' : 'people', ctx: isHR() ? want : 'me', msgs: [] }; st.threads.unshift(t); }
        st.chatId = t.id; st.chat = t.msgs;
      }
      if (!t.msgs.length && isHR()) t.ctx = want;
      var from = typeof document !== 'undefined' && document.activeElement;
      st.naya = true; st.nayaHist = false; st.nayaFrom = from && from.getAttribute && from.getAttribute('data-act') === 'asknaya' ? '[data-act="asknaya"]' : '[data-act="naya"]';
      render(); var i = chatComposer(); if (i) i.focus({ preventScroll: true });
    }
    function closeNaya() {
      if (!st.naya) return; var sel = st.nayaFrom || '[data-act="naya"]'; st.naya = false; st.nayaHist = false; render();
      var b = Array.prototype.filter.call(root.querySelectorAll(sel + ', [data-act="naya"]'), function (x) { return x.offsetParent; })[0] || root.querySelector('.title'); if (b) b.focus();
    }
    /* after render: mount answers and cards from st, and move a live stream back into place */
    function chatSrc(list) { return (list || []).map(function (s) { return { label: s.label, href: '#' + s.go, state: s.state }; }); }
    function chatSay(msg) { var r = root.querySelector('[data-chatlive]'); if (!r) return; r.textContent = ''; setTimeout(function () { r.textContent = msg; }, 80); }
    function chatComposer() { return root.querySelector('.n-composer input'); }
    function mountChat() {
      var t = thread(); if (!t || !window.NayaAgent) return;
      t.msgs.forEach(function (m) {
        if (m.who !== 'naya') return;
        var slot = root.querySelector('[data-ans="' + m.id + '"]'); if (!slot) return;
        if (chatLive[m.id]) { slot.parentNode.replaceChild(chatLive[m.id], slot); return; }
        if (m.state === 'streaming') chatStream(m, slot);
        else NayaAgent.answer(slot, { state: m.state, shown: m.shown, text: m.text, reading: m.reading, sources: chatSrc(m.sources) });
        chatCard(m);
      });
    }
    function chatStream(m, el) {
      var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      chatLive[m.id] = el;
      NayaAgent.stream(el, { text: m.text, reading: m.reading, sources: chatSrc(m.sources), think: reduce ? 0 : 900, speed: reduce ? 0 : 35, onDone: function (state) {
        delete chatLive[m.id];
        m.state = state;
        if (state === 'stopped') { var b = el.querySelector('[data-body]'); m.shown = m.text ? Math.min(1, (b ? b.textContent.length : 0) / m.text.length) : 0; }
        chatSettled(m, el);
      } });
    }
    function chatSettled(m, el) {
      if (!root.contains(el)) return; /* answered while another screen was open: the next render mounts it from st */
      var a = document.activeElement, wasIn = !a || a === document.body || el.contains(a) || a === el || (a.closest && a.closest('[data-sendbtn]'));
      var sb = root.querySelector('[data-sendbtn]'); if (sb && !chatBusy()) sb.innerHTML = sendBtn();
      var li = el.closest('li'), msgs = st.chat, last = msgs.filter(function (x) { return x.who === 'naya'; }).pop() === m;
      var fl = root.querySelector('[data-follow="' + m.id + '"]'); if (fl) fl.innerHTML = followHTML(m, last);
      var lp = root.querySelector('[data-last="' + st.chatId + '"]'); if (lp) lp.textContent = lastLine(m);
      if (m.state === 'done' && m.card) { chatCard(m); chatSay(m.card.type === 'action' ? 'Naya drafted this for you to check: ' + m.card.title + '. Nothing happens until you confirm.' : m.card.type === 'run' ? 'Naya started a job: ' + m.card.title + '.' : m.card.title + '.'); }
      if (wasIn) { var i = chatComposer(); if (i) i.focus({ preventScroll: true }); }
      if (li && li.scrollIntoView) li.scrollIntoView({ block: 'nearest' });
    }
    /* cards: built from the message's card state each time, so re-renders and coming back show what was done */
    function chatCard(m) {
      var slot = root.querySelector('[data-card="' + m.id + '"]'), c = m.card;
      if (!slot || !c || m.state !== 'done' || slot._mounted) return;
      slot._mounted = true;
      var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      var href = function (o) { return o ? { label: o.label, href: '#' + o.go } : null; };
      if (c.type === 'action') {
        var d = D.decisionOf(c.task);
        if (c.state === 'done' && !(d && d.choice === c.option)) { c.state = 'draft'; c.prev = null; } /* undone on the task page */
        var cfg = { pay: c.pay, need: c.need, title: c.title, affects: c.affects && c.affects.replace('{run}', 'run v' + D.run.version), before: c.before, after: c.after, draftLabel: c.draftLabel, draft: c.text != null ? c.text : c.draft,
          sources: chatSrc(c.sources), consequence: c.consequence, reasonLabel: c.reasonLabel, reasonHint: c.reasonHint, confirm: c.confirm, busy: c.busy, doneVerb: c.doneVerb, undoText: c.undoText,
          state: c.state || 'draft', when: c.when, me: D.me.name, undoFor: 24 * 3600 * 1000,
          onConfirm: function (data, finish) {
            var r = D.chat.commit(c, data);
            if (r.error) { cfg.deniedText = r.error === 'locked' ? 'The run is locked, so this can’t change. Unlock it on Payroll first.' : r.error === 'reason' ? 'Type a reason first.' : 'That choice isn’t available any more.'; api.set('denied'); return; }
            c.text = data.text; c.reason = data.reason;
            setTimeout(finish, reduce ? 0 : 500);
          },
          onDone: function () {
            c.state = 'done'; c.when = nowShort();
            var lp = root.querySelector('[data-last="' + st.chatId + '"]'); if (lp) lp.textContent = lastLine(m);
            if (window.NayaUI && NayaUI.toast) NayaUI.toast(c.toast, 'Undo', function () { chatUndo(m, false); }, { scope: 'run' });
          },
          onUndo: function () { chatUndo(m, true); },
          onDismiss: function () { c.state = 'dismissed'; } };
        var api = NayaAgent.action(slot, cfg);
        if (cfg.state === 'done' && D.run.stage !== 'inputs') { /* locked: no way back from here, so no Undo (and no false "Undone") */
          var ub = slot.querySelector('[data-na="undo"]'), dp = slot.querySelector('.n-agent-done p'); if (ub) ub.remove(); if (dp) dp.textContent += ' · Locked with run v' + D.run.version;
        }
        slot.addEventListener('click', function (e) { /* keep st in step with the card's own controls */
          var b = e.target.closest('[data-na]'); if (!b) return; var k = b.getAttribute('data-na');
          if (k === 'restore') c.state = 'draft';
          else if (k === 'save') { var tx = slot.querySelector('.n-action__text'); if (tx) c.text = tx.textContent; }
        });
      } else if (c.type === 'fail') {
        NayaAgent.fail(slot, { kind: c.kind, badge: c.badge, title: c.title, what: c.what, notDone: c.notDone, handTo: c.handTo, context: c.context, open: href(c.open), retryLabel: c.retryLabel,
          state: c.done ? (c.kind === 'retry' ? 'fixed' : 'handed') : null, result: c.result,
          onRetry: function (end) { setTimeout(function () { c.done = true; c.result = c.retryDone; end(true, c.result); }, reduce ? 0 : 900); },
          onHand: function (res) { c.done = true; c.result = res; },
          onUndo: function () { c.done = false; c.result = ''; } });
      } else if (c.type === 'run') chatRun(m, slot);
    }
    function chatUndo(m, fromCard) {
      var c = m.card, d = D.decisionOf(c.task);
      if (!fromCard && c.state !== 'done') return; /* already undone on the card */
      var r = d && d.choice === c.option ? D.chat.undo(c) : { error: 'changed' };
      if (r.error === 'changed') { c.state = 'draft'; c.prev = null; toast('This was changed since. Nothing undone.'); if (st.naya) render(); return; } /* changed elsewhere: never undo someone else's decision */
      if (r.error) { c.state = 'done'; toast('The run is locked. Unlock it on Payroll to change this.'); if (st.naya) { render(); refocus('[data-card="' + m.id + '"] [data-na-focus], .n-composer input'); } return; }
      c.state = 'draft'; c.when = null;
      if (!fromCard) { if (st.naya) { render(); refocus('[data-card="' + m.id + '"] .n-agent-title, .n-composer input'); } toast(c.undoText); }
    }
    /* the payroll draft job: steps advance on a timer held here; each step's status is kept on the card in st */
    var runTimers = {};
    function chatRun(m, slot) {
      var c = m.card;
      c.steps.forEach(function (s) { if (!s.status) s.status = 'todo'; });
      var w = c.steps[c.block];
      if (w && w.status === 'waiting' && !D.blockingTasks().length) w.status = 'running'; /* decided elsewhere: carry on */
      var wt = c.wait;
      if (w && w.status === 'waiting' && wt) { var b = D.blockingTasks(), t0 = b[0], p0 = D.person[t0.person]; /* point at the first blocker as it is now */
        wt.text = p0.name + (b.length > 1 ? ' and ' + (b.length - 1) + (b.length === 2 ? ' other person need' : ' other people need') : ' needs') + ' a decision before pay can be computed. ' + t0.why + ' Naya carries on once ' + (b.length > 1 ? 'they are' : 'it is') + ' decided.'; wt.label = 'Open task: ' + t0.title; wt.go = 'task-' + t0.id; wt.note = p0.name + ' needs a decision'; w.note = wt.note; }
      var api = NayaAgent.run(slot, { title: c.title, meta: c.meta, state: c.cancelled ? 'cancelled' : null, doneText: c.doneText, open: { label: c.open.label, href: '#' + c.open.go },
        steps: c.steps.map(function (s, i) { return { label: s.label, note: s.note, status: s.status, wait: i === c.block && wt ? { text: wt.text, label: wt.label, href: '#' + wt.go } : null }; }),
        onDecide: function () { chatRef(wt.go); },
        onCancel: function () { clearTimeout(runTimers[m.id]); c.cancelled = true; c.steps.forEach(function (s) { if (s.status !== 'done') s.status = 'skipped'; }); } });
      slot._run = api;
      slot.addEventListener('click', function (e) {
        var b = e.target.closest('[data-na]'); if (!b) return; var k = b.getAttribute('data-na'), i = c.steps.map(function (s) { return s.status; }).indexOf(k === 'pause' ? 'running' : 'paused');
        if (k === 'pause' && i > -1) { clearTimeout(runTimers[m.id]); c.steps[i].status = 'paused'; }
        else if (k === 'resume' && i > -1) { c.steps[i].status = 'running'; chatRunNext(m); }
      });
      if (!c.cancelled && !c.steps.some(function (s) { return s.status === 'waiting' || s.status === 'paused'; })) chatRunNext(m);
    }
    function chatRunNext(m) {
      var c = m.card, reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      clearTimeout(runTimers[m.id]);
      var i = c.steps.map(function (s) { return s.status; }).indexOf('running'); if (i < 0) i = c.steps.map(function (s) { return s.status; }).indexOf('todo');
      if (i < 0 || c.cancelled) return;
      var step = function (k, status, note) { c.steps[k].status = status; if (note != null) c.steps[k].note = note; var el = root.querySelector('[data-card="' + m.id + '"]'); if (el && el._run) el._run.step(k, status, note); };
      if (c.steps[i].status !== 'running') step(i, 'running');
      runTimers[m.id] = setTimeout(function () {
        if (c.cancelled || c.steps[i].status !== 'running') return;
        if (i === c.block && c.wait && D.blockingTasks().length) { step(i, 'waiting', c.wait.note); return; }
        step(i, 'done', c.steps[i].doneNote || c.steps[i].note); chatRunNext(m);
      }, reduce ? 0 : 1100);
    }
    /* a source chip or link inside chat: an app route, optionally with a tab ('payroll/runs', 'reports/salary', 'timeoff/balances') */
    function chatRef(ref) {
      var p = String(ref || '').split('/'), r = p[0];
      if (r === 'payroll') st.payTab = p[1] || 'overview';
      else if (r === 'reports') { st.report = p[1] || null; st.repTab = p[1] ? 'all' : 'overview'; }
      else if (r === 'timeoff') st.toTab = p[1] || 'overview';
      else if (r === 'people' && p[1]) st.peopleView = p[1];
      else if (r === 'settings' && p[1]) st.setTab = p[1];
      if (r.indexOf('person-') === 0) { lastFocus = r.slice(7); st.ptab = 'job'; st.edit = null; }
      if (!WEB()) { st.naya = false; st.nayaHist = false; } /* on a phone the sheet covers the page: a source link leaves it */
      go(r);
    }
    function chatStop() { Object.keys(chatLive).forEach(function (k) { var el = chatLive[k]; if (el && el._na) el._na.stop(); }); }
    /* entry points: Today and a task open a thread that starts from where you were, not a blank one */
    function askNaya(ctx) {
      var t = st.threads.filter(function (x) { return !x.msgs.length && (x.ctx || 'today') === ctx; })[0];
      if (!t) { chatSeq += 1; t = { id: 'tn' + uid + chatSeq, title: 'New chat', when: 'Now', tag: 'payroll', ctx: ctx, msgs: [] }; st.threads.unshift(t); }
      st.chatId = t.id; st.chat = t.msgs; st.chatDraft = ''; openNaya(ctx);
    }
    S.payroll = function () {
      var n = notReady().length, ok = n === 0;
      var pt = st.payTab, ptabsHtml = tabs('paytab', [['overview', 'Overview'], ['runs', 'Payroll runs'], ['payslips', 'Payslips'], ['salary', 'Salary structure'], ['deductions', 'Deductions']], pt, 'Payroll section');
      if (pt !== 'overview') return '<section class="screen" aria-label="Payroll">' + head('Payroll', D.company.name + ' · INR') + ptabsHtml + tabpanel('paytab', pt, payrollTab(pt)) + '</section>';
      var R = D.run, change = R.net - R.prevNet, pct = R.prevNet ? Math.round(Math.abs(change) / R.prevNet * 1000) / 10 : 0;
      var by = R.approveBy, hr = +by.slice(11, 13), mm = by.slice(14, 16), left = Math.round((toD(by.slice(0, 10)) - toD(D.today)) / 864e5);
      var due = 'Approval due ' + dayLabel(by.slice(0, 10)) + ', ' + (hr % 12 || 12) + (mm === '00' ? '' : ':' + mm) + (hr < 12 ? ' am' : ' pm') + ' · ' + (left > 1 ? left + ' days left' : left === 1 ? '1 day left' : left === 0 ? 'today' : 'past due');
      var STAGES = ['Inputs', 'Locked', 'Approved', 'Released', 'Paid', 'Published'], cur = R.stages.indexOf(R.stage), a0 = R.approvals[0], ver = 'run v' + R.version;
      var pl = function (k, one, many) { return k + ' ' + (k === 1 ? one : many); };
      var hero = '<article class="hero hero--total" aria-label="Payroll total"><p class="eyebrow">Net pay · ' + pl(R.people, 'person', 'people') + ' · ' + esc(R.paydayLabel) + '</p><p class="total">' + esc(R.netFull) + '</p>' + heldLine('runline runline--held') +
        '<p class="runline">' + (change ? (change > 0 ? 'Up ' : 'Down ') + inr(Math.abs(change)) + ' (' + pct + '%) from October' : 'Same as October') + '</p>' +
        '<p class="runline">Gross ' + inr(R.gross) + '</p><p class="runline runline--due">' + esc(due) + '</p>' +
        '<ol class="n-stepper runsteps" style="--n:6" aria-label="Run stages">' + STAGES.map(function (x, i) { return '<li' + (i < cur ? ' class="is-done"' : i === cur ? ' class="is-current" aria-current="step"' : '') + '><b>' + x + '</b>' + (i < cur ? 'Done' : i === cur ? 'Now' : '') + '</li>'; }).join('') + '</ol>' +
        '<ul class="runfacts"><li>' + (n ? '<button type="button" class="linkbtn" data-act="toblocking">' + pl(n, 'person needs a decision', 'people need a decision') + '</button>' : 'No one needs a decision') + '</li><li>' + pl(R.joiners, 'joiner on payroll', 'joiners on payroll') + '</li><li>' + R.leaving + ' leaving soon</li><li>' + pl(R.people, 'person', 'people') + ' in this run' + (R.notInRun ? ' · ' + R.notInRun + ' not in this run' : '') + '</li></ul></article>';
      var appr = '<section class="n-plate" aria-labelledby="t-appr-' + uid + '"><h2 id="t-appr-' + uid + '" class="n-section-title">' + R.approvalsDone + ' of ' + R.approvals.length + ' approved</h2><ol class="n-timeline">' + R.approvals.map(function (a, i) {
          return '<li' + (a.done ? ' class="is-done"' : i === R.approvalsDone && R.stage === 'locked' ? ' class="is-current" aria-current="step"' : '') + '><span class="n-tl-dot" aria-hidden="true">' + (a.done ? icon('check', 'ic--sm') : i + 1) + '</span><span><b>' + esc(a.name) + '</b><small>' + esc(a.name === 'You' ? 'Payroll admin' : a.role) + '</small></span><span class="n-r">' + esc(a.state) + '</span></li>';
        }).join('') + '</ol><p class="lockline lockline--card">' + icon('lock', 'ic--sm') + 'Naya never releases pay on its own. Rohit Sen in Finance approves second and releases pay.</p></section>' +
        (R.stage === 'inputs' ? '<div class="actions"><button type="button" class="n-btn n-btn--primary n-btn--lg n-btn--block" data-act="dialog" data-v="lock" aria-haspopup="dialog"' + (ok ? '' : ' disabled aria-describedby="why-approve"') + '>Lock ' + ver + '</button>' +
          (ok ? '<p class="reason">Locking freezes pay and opens your sign-off.</p>' : '<p class="reason" id="why-approve">Resolve ' + n + ' ' + (n === 1 ? 'item that blocks' : 'items that block') + ' the run. <button type="button" class="linkbtn" data-act="toblocking">See ' + (n === 1 ? 'it' : 'them') + '</button></p>') + '</div>'
        : !a0.done ? '<section class="n-plate signoff" aria-labelledby="so-' + uid + '"><h2 class="n-section-title" id="so-' + uid + '" tabindex="-1">Sign off ' + ver + '</h2><div class="n-sign"><dl class="n-dl"><div><dt>Run</dt><dd>PAY-NOV-2026 · v' + R.version + '</dd></div><div><dt>People</dt><dd>' + R.people + '</dd></div>' + (function () { var y = D.runPayable(); return y.held.length ? '<div><dt>Net pay</dt><dd>' + esc(R.netFull) + '</dd></div><div><dt>On hold, ' + esc(y.held.map(function (x) { return x.person.name; }).join(', ')) + '</dt><dd>' + esc(money(y.heldAmt)) + '</dd></div>' : ''; })() + '<div class="n-total"><dt>Net payable on ' + esc(R.paydayLabel) + '</dt><dd>' + esc(money(D.runPayable().payable)) + '</dd></div></dl>' +
          '<p class="n-sign__who">' + icon('user', 'ic--sm') + '<span>Signing as <b>' + esc(D.me.name) + '</b>, payroll admin. Naya prepared this run; you didn’t.</span></p>' +
          [['I’ve reviewed the decisions on ' + Object.keys(D.decisions).length + ' items and the change from October.', 'If the run changes after you approve, you approve again.'], ['I’ve checked joiners, leavers and pay on hold.', '']].map(function (x, i) { return '<label class="n-check"><input type="checkbox" data-attest="' + i + '"' + (st.attest[i] ? ' checked' : '') + '><span>' + esc(x[0]) + (x[1] ? '<small>' + esc(x[1]) + '</small>' : '') + '</span></label>'; }).join('') +
          '<div class="n-btn-group"><button type="button" class="n-btn n-btn--primary" data-act="signoff"' + (st.attest[0] && st.attest[1] ? '' : ' disabled') + ' aria-describedby="so-why-' + uid + '">Approve ' + ver + '</button><button type="button" class="n-btn n-btn--secondary" data-act="dialog" data-v="sendback" aria-haspopup="dialog">Send back with a note</button><button type="button" class="n-btn n-btn--ghost" data-act="dialog" data-v="unlock" aria-haspopup="dialog">Unlock run</button></div>' +
          '<p class="n-hint" id="so-why-' + uid + '">Tick both checks to approve. You approve as payroll admin only; you can’t approve as Finance or release pay.</p></div></section>'
        : '<div class="actions"><p class="reason"><b>You approved ' + ver + ', ' + esc(a0.at) + '.</b> Waiting on Rohit Sen, Finance.</p><button type="button" class="n-btn n-btn--secondary n-btn--lg n-btn--block" data-act="dialog" data-v="withdraw" aria-haspopup="dialog">Withdraw my approval</button></div>');
      var diffs = D.payDiffs('2026-10', '2026-11');
      var changes = '<section class="n-plate psec" aria-labelledby="pc-' + uid + '"><h2 class="psec__h" id="pc-' + uid + '">Biggest changes since October</h2>' +
        (diffs.length ? '<ul class="paychg">' + diffs.slice(0, 5).map(function (d) {
          return '<li><button type="button" class="linkbtn" data-go="person-' + d.p.id + '">' + esc(d.p.name) + '</button><span class="paychg__amt">' + inr(d.from) + ' to ' + inr(d.to) + ' <b>' + (d.diff > 0 ? 'up ' : 'down ') + Math.abs(d.pct) + '%</b></span><small>' + esc(d.reason) + '</small></li>';
        }).join('') + '</ul>' : '<p class="psec__p">No pay changes from October.</p>') +
        (R.joiners ? '<p class="psec__p muted">' + (R.joiners === 1 ? '1 new joiner is' : R.joiners + ' new joiners are') + ' not listed.</p>' : '') + '</section>';
      var dates = '<section class="n-plate psec" aria-labelledby="dd-' + uid + '"><h2 class="psec__h" id="dd-' + uid + '">Due dates</h2><ul class="n-dates">' + D.dueDates.map(function (x) {
          var d = toD(x.date);
          return '<li class="n-date"><time class="n-date__tile" datetime="' + x.date + '"><span class="n-date__day">' + d.getDate() + '</span><span class="n-date__mon">' + MON[d.getMonth()] + '</span></time><span class="n-date__body"><b>' + esc(x.title) + '</b><small>' + esc(x.note) + '</small>' + (x.confirmed ? '' : badge('Date not confirmed', 'warning')) + '</span></li>';
        }).join('') + '</ul><p class="psec__p muted">Statutory dates are illustrative. Verify before use.</p></section>';
      var last = '<section class="n-plate psec" aria-labelledby="lr-' + uid + '"><h2 class="psec__h" id="lr-' + uid + '">October run</h2><ol class="n-timeline">' + D.lastRun.map(function (x) {
          return '<li class="is-done"><span class="n-tl-dot">' + icon('check', 'ic--sm') + '</span><div><b>' + esc(x.title) + '</b><small>Done</small></div><span class="n-r">' + esc(dayLabel(x.date)) + '</span></li>';
        }).join('') + '</ol></section>';
      return '<section class="screen" aria-label="Payroll">' + head(R.name, R.stage === 'inputs' ? 'Provisional, taking inputs' : 'Locked, ' + ver, { back: !WEB() }) + ptabsHtml +
        tabpanel('paytab', pt, '<div class="cols"><div class="col-main">' + hero + appr + changes + '</div><div class="col-side">' + dates + last + '</div></div>') + '</section>';
    };

    /* =================== HRIS layer: tables, profile, calendar, time off =================== */
    var NOW = '2026-11-23T09:00';
    var WEB = function () { return (window.innerWidth || 0) >= 1024; };
    var fmtD = function (k) { if (!k) return ''; return dayLabel(String(k).slice(0, 10)); };
    /* a short range for lists: "24–27 Nov", "30 Nov – 2 Dec"; the year only when it is not this year */
    var fmtRange = function (a, b) { var x = toD(a.slice(0, 10)), y = toD((b || a).slice(0, 10)), yr = toD(D.today).getFullYear();
      var one = function (d, m) { return d.getDate() + (m ? ' ' + MON[d.getMonth()] : '') + (m && d.getFullYear() !== yr ? ' ' + d.getFullYear() : ''); };
      if (+x === +y) return one(x, true);
      if (x.getMonth() === y.getMonth() && x.getFullYear() === y.getFullYear()) return x.getDate() + '–' + one(y, true);
      return one(x, true) + ' – ' + one(y, true); };
    var inr = function (n) { return '₹' + INR.format(n); };
    var person = function (id) { return D.person[id]; };
    function badge(text, tone) { return '<span class="n-badge' + (tone ? ' n-badge--' + tone : '') + '">' + esc(text) + '</span>'; }
    function seg(act, items, cur, label) {
      return '<div class="n-seg" role="group" aria-label="' + esc(label) + '">' + items.map(function (x) { return '<button type="button" data-act="' + act + '" data-v="' + x[0] + '" aria-pressed="' + (cur === x[0]) + '">' + x[1] + '</button>'; }).join('') + '</div>';
    }
    /* page sections: the library's n-tabs (tablist/tab/tabpanel). seg() stays for view switches (Day/Week/Month, List/Directory). */
    function tabs(act, items, cur, label, cls) {
      return '<div class="n-tabs' + (cls ? ' ' + cls : '') + '" role="tablist" aria-label="' + esc(label) + '">' + items.map(function (x) { var on = cur === x[0];
        return '<button type="button" role="tab" id="' + act + '-' + x[0] + '-' + uid + '" data-act="' + act + '" data-v="' + x[0] + '" aria-selected="' + on + '"' + (on ? ' aria-controls="' + act + '-panel-' + uid + '"' : ' tabindex="-1"') + '>' + x[1] + '</button>'; }).join('') + '</div>';
    }
    function panelAttrs(act, cur) { return 'role="tabpanel" id="' + act + '-panel-' + uid + '" aria-labelledby="' + act + '-' + cur + '-' + uid + '"'; }
    function tabpanel(act, cur, html) { return '<div class="tabpanel" ' + panelAttrs(act, cur) + '>' + html + '</div>'; }
    function btn(label, attrs, kind, ic) { return '<button type="button" class="n-btn ' + (kind === 'glass' ? 'n-btn--glass' : 'n-btn--secondary') + (kind === 'sm' ? ' n-btn--sm' : '') + '" ' + (attrs || '') + '>' + (ic ? icon(ic, 'ic--sm') : '') + label + '</button>'; }
    function payTone(s) { return s === 'Ready' ? 'success' : 'warning'; }

    /* ---------- data tables: NayaTable from the library; state lives in st.tb ---------- */
    st.tb = {}; st.tbStatus = st.tbStatus || {};
    /* QA switch: ?tables=loading or ?tables=error puts every table in that state; Try again clears it per table */
    var QA_TABLES = (typeof location !== 'undefined' && /[?&]tables=(loading|error)\b/.exec(location.search || '') || [])[1] || null;
    function table(key, cfg) { if (!st.tb[key]) st.tb[key] = NayaTable.state(cfg); cfg.status = (key in st.tbStatus ? st.tbStatus[key] : QA_TABLES) || null; return NayaTable.render(key, cfg, st.tb[key], uid); }
    function tableEvent(e) { var r = NayaTable.handle(e, st.tb); if (!r) return false; if (r.retry) st.tbStatus[r.retry] = null; if (r.toast) toast(r.toast); if (!r.stay) rerender(r.focus); return true; }

    /* ---------- dialogs ---------- */
    function dialog(title, body, foot, cls) {
      return '<div class="n-scrim" data-act="dclose"></div><section class="n-dialog' + (cls ? ' ' + cls : '') + '" role="dialog" aria-modal="true" aria-labelledby="dlg-' + uid + '"><div class="n-dialog__head"><h2 id="dlg-' + uid + '" tabindex="-1">' + esc(title) + '</h2><button type="button" class="n-btn n-btn--ghost n-btn--icon" data-act="dclose" aria-label="Close">' + icon('x') + '</button></div>' + body + (foot || '') + '</section>';
    }
    function field(name, label, type, value, extra) {
      extra = extra || {};
      var fid = 'f-' + name + '-' + uid, req = extra.required ? ' required aria-required="true"' : '', hint = extra.readonly || extra.hint, err = extra.error ? ' aria-invalid="true" aria-describedby="' + fid + '-e' + (hint ? ' ' + fid + '-h' : '') + '"' : '';
      var input;
      if (type === 'select') input = '<span class="n-select"><select class="n-input" id="' + fid + '" name="' + name + '"' + req + err + '>' + extra.options.map(function (o) { var v = Array.isArray(o) ? o[0] : o, l = Array.isArray(o) ? o[1] : o; return '<option value="' + esc(v) + '"' + (String(v) === String(value) ? ' selected' : '') + '>' + esc(l) + '</option>'; }).join('') + '</select>' + icon('down', 'ic--sm') + '</span>';
      else if (type === 'textarea') input = '<textarea class="n-input n-textarea" id="' + fid + '" name="' + name + '" rows="' + (extra.rows || 3) + '"' + req + err + (hint && !extra.error ? ' aria-describedby="' + fid + '-h"' : '') + (extra.attrs || '') + '>' + esc(value) + '</textarea>';
      else if (type === 'switch') input = '<span class="n-switch n-switch--lg"><input type="checkbox" role="switch" id="' + fid + '" name="' + name + '"' + (value ? ' checked' : '') + '></span>';
      else input = '<input class="n-input" id="' + fid + '" name="' + name + '" type="' + (type || 'text') + '" value="' + esc(value) + '"' + req + err + (extra.readonly ? ' readonly' : '') + (hint && !extra.error ? ' aria-describedby="' + fid + '-h"' : '') + (extra.attrs || '') + '>';
      return '<div class="n-field' + (type === 'switch' ? ' n-field--row' : '') + '"><label class="n-label" for="' + fid + '">' + esc(label) + (extra.required ? ' <span aria-hidden="true">*</span>' : '') + '</label>' + input +
        (hint ? '<p class="n-hint" id="' + fid + '-h">' + esc(hint) + '</p>' : '') + (extra.error ? '<p class="n-error" id="' + fid + '-e">' + esc(extra.error) + '</p>' : '') + '</div>';
    }
    function statField(label, value, hint) { var hid = 'sf-' + label.replace(/\W/g, '') + '-' + uid; return '<div class="n-field"><span class="n-label">' + esc(label) + '</span><p class="n-static" aria-describedby="' + hid + '">' + esc(value) + '</p><p class="n-hint" id="' + hid + '">' + esc(hint) + '</p></div>'; }
    function formFoot(saveLabel) { return '<div class="n-dialog__foot"><button type="button" class="n-btn n-btn--secondary" data-act="dclose">Cancel</button><button type="submit" class="n-btn n-btn--primary">' + (saveLabel || 'Save') + '</button></div>'; }

    /* ---------- People: list, directory, org chart ---------- */
    var DEPTS = ['Engineering', 'Design', 'Support', 'Sales', 'Operations', 'Finance', 'People', 'Leadership'];
    var DIV = { Engineering: 'Product', Design: 'Product', Support: 'Customer', Sales: 'Business', Operations: 'Business', Finance: 'Corporate', People: 'Corporate', Leadership: 'Corporate' };
    function payStatus(p) { return D.payStatusOf(p, notReady()); }
    /* library n-avatar: initials underneath, the photo on top when there is one (it removes itself if it fails to load) */
    function avatar(p, cls) { return '<span class="n-avatar ' + (cls || '') + '" aria-hidden="true">' + esc(initials(p.name)) + (p.photo ? '<img src="' + esc(p.photo) + '" alt="" loading="lazy" decoding="async" onerror="this.remove()">' : '') + '</span>'; }
    function peopleTable() {
      return table('people', {
        label: 'People', rowHeader: true, sort: 'first',
        views: [['all', 'All people', function () { return true; }], ['new', 'New joiners', function (p) { return p.start >= '2026-11-01'; }], ['attn', 'Payroll not ready', function (p) { return payStatus(p) !== 'Ready'; }], ['contract', 'Contractors', function (p) { return p.empType === 'Contract'; }], ['mgr', 'Managers', function (p) { return p.secRole === 'Manager'; }]],
        rows: D.people,
        cols: [
          { k: 'first', label: 'First name', fixed: true, fmt: function (p) { return '<button type="button" class="n-tb__person" data-go="person-' + p.id + '">' + avatar(p, 'n-avatar--sm') + '<span>' + esc(p.first) + '</span></button>'; } },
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
        '<div class="chips" role="group" aria-label="Filter people">' + [['all', 'All'], ['new', 'New'], ['leaving', 'Leaving'], ['attention', 'Needs attention']].map(function (x) { return '<button type="button" class="n-filter" data-act="filter" data-v="' + x[0] + '" aria-pressed="' + (f === x[0]) + '">' + x[1] + '</button>'; }).join('') + '</div>' +
        (list.length ? '<ul class="cards' + (st.dirLayout === 'list' ? ' cards--list' : '') + '">' + shown.map(card).join('') + '</ul>' + (list.length > shown.length ? '<button type="button" class="quiet" data-act="dirmore">Show all ' + list.length + '</button>' : '')
          : '<p class="n-empty">No one matches. Try another name or filter.</p>');
    }
    /* org chart: the library's NayaOrg (an ARIA tree), mounted after render through CHARTS.org; a person opens their profile */
    function orgTree(p) { return { id: p.id, name: p.name, title: p.position, photo: p.photo, reports: D.people.filter(function (x) { return x.managerId === p.id; }).map(orgTree) }; }
    function orgRoot() { return D.people.filter(function (p) { return !p.managerId; })[0]; }
    function orgChart() {
      return '<section class="n-orgwrap" id="org-' + uid + '" aria-labelledby="org-h-' + uid + '" data-chart="org"><div class="n-orgwrap__head"><h2 id="org-h-' + uid + '">Reporting lines</h2>' + badge(D.company.people + ' people', 'plain') +
        '<label class="n-affix n-affix--icon">' + icon('search', 'ic--sm') + '<span class="sr">Find a person in the org chart</span><input class="n-input" type="search" placeholder="Find a person" autocomplete="off" data-org-find value="' + esc(st.orgQ || '') + '"></label></div>' +
        '<p class="n-org-hint" data-org-result aria-live="polite"></p><div class="n-org"></div><p class="n-org-hint">Choose a person to open their profile. Arrow keys move through the chart; right opens a team, left closes it, Space folds it.</p></section>';
    }
    function mountOrg(el) {
      var root = orgRoot(), find = el.querySelector('[data-org-find]');
      if (find) find.addEventListener('input', function () { st.orgQ = find.value; });
      NayaOrg(el, { label: 'Reporting lines for ' + D.company.people + ' people', root: orgTree(root), open: st.orgOpen || [root.id], focus: st.orgFocus,
        onToggle: function (ids) { st.orgOpen = ids; },
        onOpen: function (p, li) { st.orgFocus = p.id; st.ptab = 'job'; st.edit = null; go('person-' + p.id); st.drawerOpener = '.n-org [data-id="' + p.id + '"]'; } });
    }
    S.people = function () {
      var v = st.peopleView || (WEB() ? 'list' : 'directory');
      return '<section class="screen" aria-label="People">' + head('People', D.company.people + ' people', { end: '<button type="button" class="n-btn n-btn--primary" data-act="dialog" data-v="addemp">' + icon('plus', 'ic--sm') + 'Add employee</button>' }) +
        (v === 'directory' ? '<dl class="n-kpis"><div class="n-kpi"><dt class="n-kpi__label">Ready</dt><dd class="n-kpi__value">' + ready() + '</dd></div><div class="n-kpi"><dt class="n-kpi__label">Needs decision</dt><dd class="n-kpi__value">' + notReady().length + '</dd></div><div class="n-kpi"><dt class="n-kpi__label">New joiners</dt><dd class="n-kpi__value">' + D.company.newJoiners + '</dd></div></dl>' : '') +
        seg('peopleview', [['list', 'List'], ['directory', 'Directory'], ['org', 'Org chart']], v, 'People view') +
        (v === 'list' ? peopleTable() : v === 'org' ? orgChart() : directory()) + '</section>';
    };

    /* ---------- person profile: page on web, drawer on phone ---------- */
    var SECTIONS = {
      job: [['start', 'Start date', 'date'], ['empNo', 'Employee number'], ['position', 'Position'], ['location', 'Location', 'select', ['Bengaluru', 'Pune']], ['department', 'Department', 'select', DEPTS], ['managerId', 'Manager', 'select', 'MGR'], ['division', 'Division', 'select', ['Product', 'Customer', 'Business', 'Corporate']], ['empType', 'Employment type', 'select', ['Full-Time', 'Contract', 'Intern']], ['empStatus', 'Employment status', 'select', ['Active', 'On notice', 'Inactive']], ['grade', 'Grade', 'derived'], ['costCentre', 'Cost centre', 'derived'], ['probationEnd', 'Probation ends', 'derived'], ['noticePeriod', 'Notice period', 'derived']],
      payroll: [['pan', 'PAN', 'masked'], ['uan', 'UAN', 'masked'], ['esic', 'ESIC number'], ['bank', 'Bank account', 'masked'], ['ifsc', 'IFSC'], ['payMode', 'Payment mode', 'select', ['Bank transfer', 'Cheque', 'Cash']], ['regime', 'Income tax regime', 'select', ['New', 'Old']], ['pf', 'PF applicability', 'select', ['Yes', 'No']], ['esi', 'ESI applicability', 'select', ['Yes', 'No']], ['pt', 'Professional tax applicable'], ['pfNumber', 'PF number', 'masked'], ['ptState', 'Professional tax state', 'derived']],
      personal: [['first', 'First name'], ['middle', 'Middle name'], ['last', 'Last name'], ['nickname', 'Nickname'], ['email', 'Account email', 'email'], ['phone', 'Phone', 'tel'], ['gender', 'Gender', 'select', ['Female', 'Male', 'Non-binary', 'Prefer not to say']], ['dob', 'Date of birth', 'date'], ['education', 'Education level', 'select', ['Class 12', 'Diploma', 'Bachelor’s degree', 'Master’s degree', 'Doctorate']], ['addr1', 'Address 1'], ['addr2', 'Address 2'], ['city', 'City'], ['state', 'State'], ['pin', 'PIN code'], ['country', 'Country'], ['aadhaar', 'Aadhaar', 'masked'], ['maritalStatus', 'Marital status', 'select', ['Single', 'Married', 'Prefer not to say']], ['bloodGroup', 'Blood group', 'select', ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-', 'Not known']]],
      account: [['email', 'Account email', 'email'], ['secRole', 'Security role', 'select', ['Employee', 'Manager', 'HR User']], ['empStatus', 'Account status', 'select', ['Active', 'On notice', 'Inactive']]]
    };
    var PTABS = [['bio', 'Bio'], ['job', 'Job'], ['payroll', 'Payroll'], ['comp', 'Compensation'], ['timeoff', 'Time off'], ['documents', 'Documents'], ['personal', 'Personal'], ['timeline', 'Timeline'], ['account', 'Account'], ['emergency', 'Emergency']];
    function shown(p, k, type) {
      var v = p[k]; if (type === 'date' || k === 'probationEnd') return fmtD(v); if (k === 'managerId') return v ? person(v).name : 'No manager'; return v || '—';
    }
    function opts4(o) { return o === 'MGR' ? [['', 'No manager']].concat(D.people.filter(function (x) { return x.secRole === 'Manager'; }).map(function (x) { return [x.id, x.name]; })) : o; }
    function section(p, key, title) {
      var defs = SECTIONS[key];
      var ev = st.editErr && st.editErr._k === key ? st.editVals : null, er = ev ? st.editErr : {}, JREQ = { start: 1, position: 1, department: 1, location: 1, empType: 1, empStatus: 1 };
      if (st.edit === key) return '<form class="psec" data-form="section" data-k="' + key + '" novalidate aria-label="Edit ' + esc(title) + '"><h2 class="psec__h">Edit ' + esc(title.toLowerCase()) + '</h2><div class="n-form-grid">' +
        defs.map(function (d) { return d[2] === 'masked' ? statField(d[1], p[d[0]], 'Masked. Changes need a verified document.') : d[2] === 'derived' ? statField(d[1], shown(p, d[0], d[2]), 'Worked out from salary, department, office or start date.') : key === 'job' && d[0] === 'empNo' ? statField(d[1], p.empNo, 'Set when the person is added. It can’t be changed.') : field(d[0], d[1], d[2] === 'select' ? 'select' : d[2], ev && ev[d[0]] != null ? ev[d[0]] : p[d[0]], { options: opts4(d[3]), required: key === 'job' ? !!JREQ[d[0]] : d[0] === 'first' || d[0] === 'last' || d[0] === 'email', error: er[d[0]] }); }).join('') +
        (key === 'job' ? field('effective', 'Effective from', 'date', ev ? ev.effective : D.today, { required: true, error: er.effective, hint: 'Today or earlier changes the profile now. A later date is kept as a scheduled change and the profile keeps today’s values until then.' }) : '') +
        '</div><div class="n-form-foot"><button type="button" class="n-btn n-btn--secondary" data-act="editcancel">Cancel</button><button type="submit" class="n-btn n-btn--primary">Save</button></div></form>';
      return '<section class="psec" aria-labelledby="ps-' + key + '-' + uid + '"><div class="psec__top"><h2 class="psec__h" id="ps-' + key + '-' + uid + '">' + esc(title) + '</h2><button type="button" class="n-btn n-btn--secondary n-btn--sm" data-act="edit" data-v="' + key + '">' + icon('edit', 'ic--sm') + 'Edit<span class="sr"> ' + esc(title.toLowerCase()) + '</span></button></div><dl class="n-dl n-dl--grid">' +
        defs.map(function (d) {
          var k = d[0];
          var val = k === 'managerId' && p[k] ? '<button type="button" class="linkbtn" data-go="person-' + p[k] + '">' + esc(person(p[k]).name) + '</button>' : esc(shown(p, k, d[2]));
          return '<div><dt>' + esc(d[1]) + '</dt><dd>' + val + '</dd></div>';
        }).join('') + '</dl>' + (key === 'job' && p.scheduled ? p.scheduled.map(function (sc) { return '<p class="psec__p">Takes effect on ' + esc(fmtD(sc.date)) + ': ' + sc.changes.map(function (c) { return esc(c.field) + ' becomes ' + esc(c.to); }).join(', ') + '.</p>'; }).join('') : '') + '</section>';
    }
    function bio(p) {
      var b = p.bio;
      if (st.edit === 'bio') return '<form class="psec" data-form="bio" aria-label="Edit bio"><h2 class="psec__h">Edit bio</h2>' + field('about', 'About me', 'textarea', b.about) + field('duties', 'Day-to-day responsibilities', 'textarea', b.duties) + field('link', 'Social link (URL)', 'url', b.links[0] ? b.links[0].url : '') +
        '<div class="n-form-foot"><button type="button" class="n-btn n-btn--secondary" data-act="editcancel">Cancel</button><button type="submit" class="n-btn n-btn--primary">Save</button></div></form>';
      return '<section class="psec" aria-labelledby="ps-bio-' + uid + '"><div class="psec__top"><h2 class="psec__h" id="ps-bio-' + uid + '">Bio</h2><button type="button" class="n-btn n-btn--icon n-btn--soft" data-act="edit" data-v="bio" aria-label="Edit bio">' + icon('edit', 'ic--sm') + '</button></div>' +
        '<h3 class="psec__sub">Skills</h3><ul class="chips">' + b.skills.map(function (s) { return '<li class="chip">' + esc(s) + '</li>'; }).join('') + '</ul>' +
        (st.addSkill ? '<form class="inline" data-form="skill"><label class="sr" for="sk-' + uid + '">New skill</label><input class="n-input" id="sk-' + uid + '" name="skill" placeholder="Skill" required><button type="submit" class="n-btn n-btn--primary">Add</button><button type="button" class="n-btn n-btn--secondary" data-act="skillcancel">Cancel</button></form>' : btn('Add skill', 'data-act="addskill"', '', 'plus')) +
        '<h3 class="psec__sub">About me</h3><p class="psec__p">' + (b.about ? esc(b.about) : '<span class="muted">Not added yet</span>') + '</p>' +
        '<h3 class="psec__sub">Day-to-day responsibilities</h3><p class="psec__p">' + (b.duties ? esc(b.duties) : '<span class="muted">Not added yet</span>') + '</p>' +
        '<h3 class="psec__sub">Social links</h3>' + (b.links.length ? '<ul>' + b.links.map(function (l) { return '<li><a class="linkbtn" href="' + esc(l.url) + '" target="_blank" rel="noopener">' + esc(l.label) + '<span class="sr"> (opens in a new tab)</span></a></li>'; }).join('') + '</ul>' : '<p class="psec__p muted">No links</p>') + '</section>';
    }
    function emergency(p) {
      var list = p.emergency;
      return '<section class="psec" aria-labelledby="ps-em-' + uid + '"><div class="psec__top"><h2 class="psec__h" id="ps-em-' + uid + '">Emergency contacts</h2>' + btn('Add contact', 'data-act="dialog" data-v="contact"', '', 'plus') + '</div>' +
        (list.length ? '<ul class="n-entries">' + list.map(function (c, i) { return '<li class="n-entry n-entry--static"><span class="n-avatar n-avatar--sm" aria-hidden="true">' + esc(initials(c.name)) + '</span><span class="n-entry__t">' + esc(c.name) + '<small class="n-entry__s">' + esc(c.relation) + ' · ' + esc(c.phone) + '</small></span><button type="button" class="n-btn n-btn--icon n-btn--soft" data-act="rmcontact" data-v="' + i + '" aria-label="Remove ' + esc(c.name) + '">' + icon('x', 'ic--sm') + '</button></li>'; }).join('') + '</ul>'
          : '<p class="n-empty n-empty--plate">No emergency contacts added</p>') + '</section>';
    }
    function timeline(p) {
      var items = p.history.slice();
      D.timeoff.requests.filter(function (r) { return r.person === p.id; }).forEach(function (r) { items.push({ date: r.start, who: p.name, what: typeName(r.type) + ' · ' + r.status }); });
      D.tasks.filter(function (t) { return t.person === p.id; }).forEach(function (t) { items.push({ date: (t.dueISO || NOW).slice(0, 10), who: t.owner, what: t.title + (st.resolved[t.id] ? ' · done' : '') }); });
      items.sort(function (a, b) { return a.date < b.date ? 1 : -1; });
      return '<section class="psec" aria-labelledby="ps-tl-' + uid + '"><h2 class="psec__h" id="ps-tl-' + uid + '">Timeline</h2><ol class="n-timeline">' + items.map(function (h) { return '<li><span class="n-tl-dot" aria-hidden="true"></span><span><b>' + esc(h.what) + '</b><small>' + esc(h.who) + '</small></span><span class="n-r">' + esc(fmtD(h.date)) + '</span></li>'; }).join('') + '</ol></section>';
    }
    function nEmpty(h, t) { return '<div class="n-empty"><h3>' + esc(h) + '</h3><p>' + esc(t) + '</p></div>'; }
    function psec(id, title, inner) { return '<section class="psec" aria-labelledby="ps-' + id + '-' + uid + '"><h2 class="psec__h" id="ps-' + id + '-' + uid + '">' + esc(title) + '</h2>' + inner + '</section>'; }
    function line(t, sub, end) { return '<li class="n-entry n-entry--static n-entry--2"><span class="n-entry__t">' + t + '<small class="n-entry__s">' + sub + '</small></span>' + (end || '') + '</li>'; }
    var DOC_TONE = { Signed: 'success', Verified: 'success', 'Waiting for signature': 'warning', 'Expiring soon': 'warning', Expired: 'danger', 'Needs check': 'warning', 'Not submitted': 'danger' };
    function notes(p) {
      var list = D.notesOf(p);
      return psec('nt', 'Notes', list.length ? '<ol class="n-timeline">' + list.map(function (x) { return '<li><span class="n-tl-dot" aria-hidden="true"></span><span><b>' + esc(x.text) + '</b><small>' + esc(x.who) + '</small></span><span class="n-r">' + esc(fmtD(x.date)) + '</span></li>'; }).join('') + '</ol>' : nEmpty('No notes yet', 'HR notes about ' + p.first + ' show here.'));
    }
    function payslips(p) {
      var rows = ['2026-11', '2026-10', '2026-09', '2026-08'].map(function (ym) { var x = D.payOf(p, ym); return x && { ym: ym, x: x, st: slipStatus(p, ym) }; }).filter(Boolean);
      return psec('slip', 'Payslips', rows.length ? '<ul class="n-entries">' + rows.map(function (r) {
        return line(MONTH[+r.ym.slice(5) - 1] + ' 2026', 'Gross ' + inr(r.x.gross) + ' · Deductions ' + inr(r.x.ded) + ' · Net ' + inr(r.x.net), badge(r.st, r.st === 'Paid' ? 'success' : r.st === 'On hold' ? 'warning' : ''));
      }).join('') + '</ul>' : nEmpty('No payslips yet', p.first + ' was not paid from August to November.'));
    }
    function comp(p) {
      var s = p.salary, g = s.basic + s.hra + s.special;
      if (!g) return psec('cmp', 'Compensation', nEmpty('Salary not added yet', 'Add a salary before ' + p.first + ' joins a payroll run.'));
      var kv = function (l, v) { return '<div><dt>' + esc(l) + '</dt><dd>' + v + '</dd></div>'; };
      return psec('cmp', 'Compensation', '<dl class="n-dl n-dl--grid">' + kv('Annual CTC (gross + employer PF), simplified', '<b>' + inr(D.ctcOf(p)) + '</b>') + kv('Monthly gross', inr(g)) + kv('Employer PF (12% of basic)', inr(Math.round(s.basic * 0.12))) +
          kv('Basic', inr(s.basic)) + kv('HRA', inr(s.hra)) + kv('Special allowance', inr(s.special)) + '</dl><p class="psec__p muted">Simplified. Verify before use.</p>') +
        psec('cmh', 'Change history', '<ol class="tl">' + D.salaryHistory(p).reverse().map(function (h) {
          return '<li><span class="tl__d">' + esc(fmtD(h.date)) + '</span><span><b>' + inr(h.gross) + ' a month' + (h.pct == null ? '' : ', ' + (h.pct < 0 ? 'down ' : 'up ') + Math.abs(h.pct) + '%') + '</b><small>' + esc(h.reason) + '</small></span></li>';
        }).join('') + '</ol>');
    }
    function personTimeoff(p) {
      var b = D.balancesOf(p), reqs = D.timeoff.requests.filter(function (r) { return r.person === p.id; }).sort(function (x, y) { return x.start < y.start ? 1 : -1; });
      var d = function (n) { return n + (n === 1 ? ' day' : ' days'); };
      return psec('tob', 'Balances', '<ul class="tocards">' + ['casual', 'sick', 'earned', 'compoff'].map(function (t) { var x = b[t];
          return '<li class="tocard pbal"><p class="tocard__t">' + esc(typeName(t)) + '</p><p class="tocard__n">' + x.available + '<small> ' + (x.available === 1 ? 'day' : 'days') + ' available</small></p><p class="n-entry__s">Yearly ' + x.yearly + ' · Accrued ' + x.accrued + ' · Used ' + x.used + ' · Pending ' + x.pending + (x.future > 0 ? ' · Approved for future ' + x.future : '') + '</p></li>';
        }).join('') + '</ul><p class="psec__p muted">Accrual is prorated by months worked in 2026. Used includes leave taken before these records. Simplified.</p>') +
        psec('tor', 'Requests', reqs.length ? '<ul class="n-entries">' + reqs.map(function (r) { return line(esc(typeName(r.type)), esc(fmtD(r.start)) + (r.days > 1 ? ' to ' + esc(fmtD(r.end)) : '') + ' · ' + d(r.days), badge(r.status, statusTone(r.status))); }).join('') + '</ul>' : nEmpty('No time off requests', 'No requests for ' + p.first + ' are recorded here.'));
    }
    function documents(p) {
      return psec('doc', 'Documents', '<p class="psec__p muted">Read only. Files can’t be opened or downloaded in this prototype.</p><ul class="n-entries">' + D.documentsOf(p).map(function (x) {
        return line(esc(x.title), esc(x.category) + (x.date ? ' · ' + esc(fmtD(x.date)) : '') + (x.note ? '<br>' + esc(x.note) : ''), badge(x.status, DOC_TONE[x.status]));
      }).join('') + '</ul>');
    }
    function rail(p) {
      var tasks = D.tasks.filter(function (t) { return t.person === p.id; }), open = tasks.filter(function (t) { return t.state !== 'done' && !st.resolved[t.id]; }), late = open.filter(function (t) { return t.dueISO && t.dueISO < NOW; });
      var reports = D.people.filter(function (x) { return x.managerId === p.id; });
      var item = function (label, value, attrs) { return '<li><button type="button" class="rail__i" ' + attrs + '><span>' + esc(label) + '</span><b>' + value + '</b>' + icon('next', 'ic--sm') + '</button></li>'; };
      var soon = function (what) { return 'data-act="soon" data-v="' + what + '"'; };
      return '<div class="prail"><ul class="n-plate rail__list">' +
        item('Tasks', late.length + ' overdue · ' + tasks.length + ' total', 'data-go="tasks"') +
        item('Recurring tasks', p.counts.smartflows, soon('SmartFlows')) + item('Notes', D.notesOf(p).length, 'data-act="ptab" data-v="timeline"') + item('Documents', D.documentsOf(p).length, 'data-act="ptab" data-v="documents"') + item('Forms', p.counts.forms, soon('Forms')) + item('Reviews', p.counts.reviews, soon('Reviews')) +
        item('History log', p.history.length + (p.history.length === 1 ? ' change' : ' changes'), 'data-act="ptab" data-v="timeline"') + '</ul>' +
        '<section class="n-plate rail__box" aria-labelledby="mg-' + uid + '"><h2 class="psec__h" id="mg-' + uid + '">Manager</h2>' + (p.managerId ? '<button type="button" class="org__p" data-go="person-' + p.managerId + '">' + avatar(person(p.managerId), 'n-avatar--sm') + '<span><b>' + esc(person(p.managerId).name) + '</b><small>' + esc(person(p.managerId).position) + '</small></span></button>' : '<p class="psec__p muted">Reports to the board</p>') +
          '<button type="button" class="linkbtn" data-act="orgof">Open org chart</button></section>' +
        '<section class="n-plate rail__box" aria-labelledby="dr-' + uid + '"><h2 class="psec__h" id="dr-' + uid + '">Direct reports · ' + reports.length + '</h2>' + (reports.length ? '<ul>' + reports.slice(0, 6).map(function (r) { return '<li><button type="button" class="org__p" data-go="person-' + r.id + '">' + avatar(r, 'n-avatar--sm') + '<span><b>' + esc(r.name) + '</b><small>' + esc(r.position) + '</small></span></button></li>'; }).join('') + '</ul>' + (reports.length > 6 ? '<p class="psec__p muted">and ' + (reports.length - 6) + ' more in the org chart</p>' : '') : '<p class="psec__p muted">No direct reports</p>') + '</section></div>';
    }
    /* outside HR the profile is read only: an employee sees directory facts about others; the person themselves and their
       manager also see job and time off. Pay, bank, documents and history stay with HR (D.can('profile.<tab>', id)). */
    function limitedProfile(p, asPage, view) {
      var LT = [['about', 'About'], ['job', 'Job'], ['timeoff', 'Time off']].filter(function (t) { return D.can('profile.' + t[0], p.id); }), tab = LT.some(function (t) { return t[0] === st.ptab; }) ? st.ptab : 'about';
      var mg = p.managerId ? person(p.managerId) : null, kv = function (l, v) { return '<div><dt>' + esc(l) + '</dt><dd>' + v + '</dd></div>'; };
      var mgBtn = mg ? '<button type="button" class="linkbtn" data-go="person-' + mg.id + '">' + esc(mg.name) + '</button>' : 'No manager';
      var body = tab === 'timeoff' ? personTimeoff(p) : tab === 'job' ? psec('ljob', 'Job', '<dl class="n-dl n-dl--grid">' + kv('Position', esc(p.position)) + kv('Department', esc(p.department)) + kv('Division', esc(p.division || '—')) + kv('Location', esc(p.location)) + kv('Manager', mgBtn) + kv('Employment type', esc(p.empType)) + kv('Status', esc(p.empStatus)) + kv('Start date', esc(fmtD(p.start))) + kv('Employee number', esc(p.empNo)) + '</dl>' +
          '<p class="psec__p muted">' + (view === 'self' ? 'Read only. Ask HR to change your job details.' : 'Read only. Pay, bank and documents stay with HR.') + '</p>')
        : psec('labt', 'About', '<dl class="n-dl n-dl--grid">' + kv('Position', esc(p.position)) + kv('Department', esc(p.department)) + kv('Location', esc(p.location)) + kv('Manager', mgBtn) + kv('Work email', esc(p.email)) + kv('Started on', esc(fmtD(p.start))) + '</dl>') +
          (p.bio && (p.bio.skills.length || p.bio.about) ? psec('lbio', 'Bio', (p.bio.skills.length ? '<ul class="chips">' + p.bio.skills.map(function (s) { return '<li class="chip">' + esc(s) + '</li>'; }).join('') + '</ul>' : '') + (p.bio.about ? '<p class="psec__p">' + esc(p.bio.about) + '</p>' : '')) : '');
      var reports = D.people.filter(function (x) { return x.managerId === p.id; });
      var side = '<div class="prail"><section class="n-plate rail__box" aria-labelledby="mg-' + uid + '"><h2 class="psec__h" id="mg-' + uid + '">Manager</h2>' + (mg ? '<button type="button" class="org__p" data-go="person-' + mg.id + '">' + avatar(mg, 'n-avatar--sm') + '<span><b>' + esc(mg.name) + '</b><small>' + esc(mg.position) + '</small></span></button>' : '<p class="psec__p muted">Reports to the board</p>') + '</section>' +
        '<section class="n-plate rail__box" aria-labelledby="dr-' + uid + '"><h2 class="psec__h" id="dr-' + uid + '">Direct reports · ' + reports.length + '</h2>' + (reports.length ? '<ul>' + reports.slice(0, 6).map(function (r) { return '<li><button type="button" class="org__p" data-go="person-' + r.id + '">' + avatar(r, 'n-avatar--sm') + '<span><b>' + esc(r.name) + '</b><small>' + esc(r.position) + '</small></span></button></li>'; }).join('') + '</ul>' + (reports.length > 6 ? '<p class="psec__p muted">and ' + (reports.length - 6) + ' more</p>' : '') : '<p class="psec__p muted">No direct reports</p>') + '</section></div>';
      var hd = '<header class="phead">' + avatar(p, 'n-avatar--xl') + '<div class="phead__t">' + badge(p.empStatus, p.empStatus === 'Active' ? 'success' : 'plain') +
        '<' + (asPage ? 'h1 class="phead__n" tabindex="-1"' : 'h2 class="phead__n" id="sh-' + uid + '" tabindex="-1"') + '>' + esc(p.name) + '</' + (asPage ? 'h1' : 'h2') + '><p>' + esc(p.position) + ' · ' + esc(p.location) + '</p><p class="muted">' + esc(view === 'self' ? 'This is you' : view === 'report' ? 'Reports to you' : p.department) + '</p></div>' +
        '<div class="phead__act">' + (view !== 'self' ? '<button type="button" class="n-btn n-btn--icon n-btn--soft" data-go="chat-with-' + esc(p.id) + '" data-close aria-label="Chat with ' + esc(p.first) + '">' + icon('chat', 'ic--sm') + '</button><a class="n-btn n-btn--icon n-btn--soft" href="mailto:' + esc(p.email) + '" aria-label="Email ' + esc(p.first) + '">' + icon('mail', 'ic--sm') + '</a>' : '<button type="button" class="n-btn n-btn--secondary" data-go="me-profile" data-close>Edit my details</button>') + '</div>' +
        (asPage ? '' : '<button type="button" class="n-btn n-btn--icon n-btn--soft phead__close" data-act="close" aria-label="Close">' + icon('x') + '</button>') + '</header>';
      return hd + tabs('ptab', LT, tab, 'Profile sections', 'ptabs') + '<div class="pbody" ' + panelAttrs('ptab', tab) + '><div class="pmain n-plate">' + body + '</div>' + side + '</div>';
    }
    function profile(p, asPage) {
      var view = D.profileView(p.id); if (view !== 'full') return limitedProfile(p, asPage, view);
      var tab = st.ptab, s = payStatus(p);
      var body = tab === 'bio' ? bio(p) : tab === 'emergency' ? emergency(p) : tab === 'timeline' ? timeline(p) + notes(p) : tab === 'comp' ? comp(p) : tab === 'timeoff' ? personTimeoff(p) : tab === 'documents' ? documents(p) : section(p, tab, { job: 'Job', payroll: 'Payroll', personal: 'Personal', account: 'Account' }[tab]);
      if (tab === 'payroll' && st.edit !== 'payroll') body += '<section class="psec" aria-labelledby="ps-sal-' + uid + '"><h2 class="psec__h" id="ps-sal-' + uid + '">Monthly salary structure</h2><dl class="n-dl n-dl--grid"><div><dt>Basic</dt><dd>' + inr(p.salary.basic) + '</dd></div><div><dt>HRA</dt><dd>' + inr(p.salary.hra) + '</dd></div><div><dt>Special allowance</dt><dd>' + inr(p.salary.special) + '</dd></div><div><dt>Payroll status</dt><dd>' + badge(s, payTone(s)) + '</dd></div></dl></section>' + payslips(p);
      var hd = '<header class="phead">' + avatar(p, 'n-avatar--xl') + '<div class="phead__t">' + badge(p.empStatus, p.empStatus === 'Active' ? 'success' : 'plain') +
        '<' + (asPage ? 'h1 class="phead__n" tabindex="-1"' : 'h2 class="phead__n" id="sh-' + uid + '" tabindex="-1"') + '>' + esc(p.name) + '</' + (asPage ? 'h1' : 'h2') + '><p>' + esc(p.position) + ' · ' + esc(p.location) + '</p><p class="muted">Started on ' + esc(fmtD(p.start)) + '</p></div>' +
        '<div class="phead__act"><a class="n-btn n-btn--icon n-btn--soft" href="tel:' + esc(p.phone.replace(/\s/g, '')) + '" aria-label="Call ' + esc(p.first) + '">' + icon('phone', 'ic--sm') + '</a><button type="button" class="n-btn n-btn--icon n-btn--soft" data-go="chat-with-' + esc(p.id) + '" data-close aria-label="Chat with ' + esc(p.first) + '">' + icon('chat', 'ic--sm') + '</button><a class="n-btn n-btn--icon n-btn--soft" href="mailto:' + esc(p.email) + '" aria-label="Email ' + esc(p.first) + '">' + icon('mail', 'ic--sm') + '</a>' +
          '<span class="n-tb__wrap"><button type="button" class="n-btn n-btn--secondary" data-act="pmenu" aria-expanded="' + !!st.pmenu + '" aria-controls="pm-' + uid + '">Actions' + icon('down', 'ic--sm') + '</button>' + (st.pmenu ? '<ul class="n-tb__menu" id="pm-' + uid + '">' + ['Edit profile', 'Change manager', 'Start offboarding', 'Reset password'].map(function (a) { return '<li><button type="button" class="n-tb__opt" data-act="paction" data-v="' + a + '">' + a + '</button></li>'; }).join('') + '</ul>' : '') + '</span>' +
          '</div>' + (asPage ? '' : '<button type="button" class="n-btn n-btn--icon n-btn--soft phead__close" data-act="close" aria-label="Close">' + icon('x') + '</button>') + '</header>';
      return hd + tabs('ptab', PTABS, tab, 'Profile sections', 'ptabs') + '<div class="pbody" ' + panelAttrs('ptab', tab) + '><div class="pmain n-plate">' + body + '</div>' + rail(p) + '</div>';
    }
    function drawer(id) {
      var p = person(id); if (!p) return '';
      return '<div class="n-scrim" data-act="close"></div><section class="n-drawer n-drawer--wide n-drawer--tinted profile-drawer" role="dialog" aria-modal="true" aria-labelledby="sh-' + uid + '">' + profile(p, false) + '</section>';
    }

    /* ---------- Calendar: the library's NayaCalendar (day, week, month), mounted after render through CHARTS.calendar ---------- */
    var EVT = [['anniversary', 'Anniversaries'], ['birthday', 'Birthdays'], ['task', 'Tasks'], ['timeoff', 'Time off'], ['holiday', 'Holidays'], ['payroll', 'Payroll'], ['event', 'Events']];
    var CALTYPES = {}; EVT.forEach(function (e) { CALTYPES[e[0]] = { label: e[1] }; });
    var calAt = function () { return st.calAt || st.calSel; }; /* the day that sets the period on screen; the selected day is st.calSel */
    /* time off carries its decision: pending or approved (dashed or solid edge, and a badge in the day's list); tasks, payroll dates
       and added events get their time from the due date or the note, so they sit in time order after the all-day row */
    function calEvent(e) {
      var off = e.type === 'timeoff', pend = off && /pending/.test(e.note || '');
      return { date: e.date, end: e.end, type: e.type, title: e.title, note: e.note, src: e,
        time: e.time || (e.type === 'task' || e.type === 'payroll' || e.type === 'event' ? NayaCalendar.time(e.note) : null),
        state: off ? (pend ? 'pending' : 'approved') : null, badge: off ? (pend ? ['Pending', 'warning'] : ['Approved', 'success']) : null,
        go: e.go || (e.person ? 'person-' + e.person : null) };
    }
    /* a new period or view changes the page title, so the page renders again with focus kept on the control that moved it */
    function calRefresh() {
      var a = document.activeElement, k = a && a.getAttribute && a.getAttribute('data-cal-day'), c = a && a.getAttribute && a.getAttribute('data-cal');
      rerender(k ? '.n-cal [data-cal-day="' + k + '"]' : c ? '.n-cal [data-cal="' + c + '"]' : null);
    }
    function mountCal(el) {
      var mk = {}; mk[D.run.payday] = 'Payday';
      var evs = D.events.map(calEvent);
      NayaCalendar(el, { label: 'Calendar', level: 2, heading: false, today: D.today, now: NOW, date: st.calSel, focus: calAt(), view: st.calView, views: ['day', 'week', 'month'],
        types: CALTYPES, events: evs, marks: mk, search: true, query: st.calQ, filter: true, hidden: st.calOff, filtersOpen: st.calFilters, compact: !WEB(),
        canOpen: function (e) { return !!e.go; },
        onOpen: function (e) {
          var back = '.n-cal [data-cal-ev="' + evs.indexOf(e) + '"]';
          if (e.go.indexOf('person-') === 0) { st.ptab = 'job'; st.edit = null; go(e.go); st.drawerOpener = back; } else go(e.go);
        },
        onSelect: function (k) { st.calSel = st.calAt = k; },
        onView: function (v) { st.calView = v; st.calAt = st.calSel; calRefresh(); },
        onNavigate: function (k) { st.calAt = k; calRefresh(); },
        onSearch: function (q) { st.calQ = q; },
        onFilter: function (hidden, open) { st.calOff = hidden; st.calFilters = open; } });
    }
    S.calendar = function () {
      var tabsH = function (cur) { return tabs('caltab', [['calendar', 'Calendar'], ['absence', 'Absence tracking']], cur, 'Calendar section'); };
      if (st.calTab === 'absence') return '<section class="screen" aria-label="Calendar">' + head('Calendar', 'Absence tracking') + tabsH('absence') + tabpanel('caltab', 'absence', requestsTable('absence')) + '</section>';
      return '<section class="screen screen--cal" aria-label="Calendar">' + head('Calendar', NayaCalendar.title(st.calView, calAt()), { end: '<button type="button" class="n-btn n-btn--primary" data-act="dialog" data-v="event">' + icon('plus', 'ic--sm') + 'Add event</button>' }) +
        tabsH('calendar') + tabpanel('caltab', 'calendar', '<div class="calhost" id="cal-' + uid + '" data-chart="calendar"></div>') + '</section>';
    };

    /* ---------- Time off ---------- */
    function typeName(id) { return (D.timeoff.types.filter(function (t) { return t.id === id; })[0] || {}).name || id; }
    function statusTone(s) { return { Approved: 'success', Pending: 'warning', Denied: 'danger', Canceled: '' }[s]; }
    function requestsTable(key) {
      var rows = D.timeoff.requests.filter(function (r) { return key !== 'absence' || r.status === 'Approved' || r.status === 'Pending'; });
      if (key === 'requests' && st.newReq) rows = rows.filter(function (r) { return r.id === st.newReq; }).concat(rows.filter(function (r) { return r.id !== st.newReq; })); /* a request just sent shows first */
      return table(key, {
        label: key === 'absence' ? 'Who is away' : 'Time off requests', rowHeader: true, sort: key === 'requests' && st.newReq ? null : 'start', size: 50, rows: rows,
        cols: [
          { k: 'name', label: 'Full name', fixed: true, get: function (r) { return person(r.person).name; }, fmt: function (r) { return '<button type="button" class="n-tb__person" data-go="person-' + r.person + '">' + avatar(person(r.person), 'n-avatar--sm') + '<span>' + esc(person(r.person).name) + '</span></button>' + (r.id === st.newReq ? ' <span class="n-badge n-badge--info">Just sent</span>' : ''); } },
          { k: 'emp', label: 'Employee number', get: function (r) { return person(r.person).empNo; } },
          { k: 'type', label: 'Time off name', filter: true, get: function (r) { return typeName(r.type); } },
          { k: 'start', label: 'Start', fmt: function (r) { return esc(fmtD(r.start)); } },
          { k: 'end', label: 'End', fmt: function (r) { return esc(fmtD(r.end)); } },
          { k: 'days', label: 'Duration', num: true, fmt: function (r) { return r.days + (r.days === 1 ? ' day' : ' days'); } },
          { k: 'note', label: 'Description', hidden: key === 'absence' },
          { k: 'status', label: 'Approval status', filter: true, fmt: function (r) { return badge(r.status, statusTone(r.status)); } },
          { k: 'act', label: 'Actions', nosort: true, sr: true, hidden: key === 'absence', fmt: function (r) { return r.status === 'Pending' && r.person === 'aarav' ? btn('Cancel request', 'data-act="tocancel" data-v="' + r.id + '"', 'sm') : r.status === 'Pending' ? '<span class="n-tb__acts">' + btn('Approve', 'data-act="toreq" data-v="' + r.id + '" data-s="Approved"', 'sm') + btn('Deny', 'data-act="toreq" data-v="' + r.id + '" data-s="Denied"', 'sm') + '</span>' : ''; } }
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
        var cards = D.timeoff.types.filter(function (t) { return t.unit === 'Days' && t.id !== 'lop'; }).map(function (t) { var b = balanceOf(t); return '<li class="n-plate tocard"><p class="tocard__t">' + esc(t.name) + '</p><p class="tocard__n">' + b.available + '<small> ' + (b.available === 1 ? 'day' : 'days') + ' available</small></p></li>'; }).join('');
        var first = toD('2026-11-01'), lead = dow(first), cells = '';
        for (var i = 0; i < lead; i++) cells += '<li aria-hidden="true"></li>';
        for (var dd = 1; dd <= 30; dd++) {
          var k = '2026-11-' + String(dd).padStart(2, '0'), evs = D.events.filter(function (e) { return (e.type === 'timeoff' || e.type === 'holiday') && k >= e.date && k <= (e.end || e.date); });
          var cls = evs.some(function (e) { return e.type === 'holiday'; }) ? 'hol' : evs.some(function (e) { return /pending/.test(e.note); }) ? 'pen' : evs.length ? 'apr' : '';
          cells += '<li class="mini__d' + (cls ? ' mini__d--' + cls : '') + (k === D.today ? ' is-today' : '') + '">' + dd + (cls ? '<span class="sr">, ' + { hol: 'holiday', pen: 'pending time off', apr: 'approved time off' }[cls] + '</span>' : '') + '</li>';
        }
        var up = D.timeoff.requests.filter(function (r) { return r.end >= D.today && (r.status === 'Approved' || r.status === 'Pending'); }).sort(function (a, b) { return a.start > b.start ? 1 : -1; });
        body = '<ul class="tocards">' + cards + '</ul><div class="cols"><div class="col-main"><section class="n-plate mini" aria-labelledby="mini-' + uid + '"><h2 class="psec__h" id="mini-' + uid + '">November 2026</h2><ol class="mini__dow" aria-hidden="true">' + DAYS.map(function (x) { return '<li>' + x[0] + '</li>'; }).join('') + '</ol><ol class="mini__grid">' + cells + '</ol>' +
          '<ul class="legend legend--mini"><li><span class="mini__k mini__k--apr"></span>Approved</li><li><span class="mini__k mini__k--pen"></span>Pending</li><li><span class="mini__k mini__k--hol"></span>Holidays</li></ul></section></div>' +
          '<div class="col-side"><section class="n-plate" aria-labelledby="up-' + uid + '"><h2 class="psec__h" id="up-' + uid + '">Upcoming time off</h2><ul class="n-entries">' + up.map(function (r) { return '<li><button type="button" class="n-entry" data-go="person-' + r.person + '">' + avatar(person(r.person), 'n-avatar--sm') + '<span class="n-entry__t">' + esc(person(r.person).name) + '<small class="n-entry__s">' + esc(typeName(r.type)) + ' · ' + esc(fmtRange(r.start, r.end)) + '</small></span>' + badge(r.status, statusTone(r.status)) + '</button></li>'; }).join('') + '</ul></section></div></div>';
      }
      return '<section class="screen" aria-label="Time off">' + head('Time off', 'Apr 2026 – Mar 2027', { end: '<button type="button" class="n-btn n-btn--primary" data-act="dialog" data-v="request">' + icon('plus', 'ic--sm') + 'Request time off</button>' }) +
        tabs('totab', [['overview', 'Overview'], ['requests', 'Requests'], ['balances', 'Balances'], ['policies', 'Policies']], tab, 'Time off section') + tabpanel('totab', tab, body) + '</section>';
    };

    /* ---------- Tasks ---------- */
    function taskState(t) { return st.resolved[t.id] ? 'done' : t.state; }
    function taskCounts() {
      var inc = D.tasks.concat(D.work()).filter(function (t) { return taskState(t) === 'todo' && D.isOpen(t.id); });
      return { incomplete: inc.length, past: inc.filter(function (t) { return D.isLate(t); }).length, soon: inc.filter(function (t) { return t.dueISO && t.dueISO >= NOW && t.dueISO <= '2026-11-25T09:00'; }).length, approvals: D.tasks.filter(function (t) { return t.state === 'waiting'; }).length };
    }
    function taskStats() { var c = taskCounts(); return '<dl class="n-kpis"><div class="n-kpi"><dt class="n-kpi__label">Incomplete</dt><dd class="n-kpi__value">' + c.incomplete + '</dd></div><div class="n-kpi"><dt class="n-kpi__label">Overdue</dt><dd class="n-kpi__value">' + c.past + '</dd></div><div class="n-kpi"><dt class="n-kpi__label">Due soon</dt><dd class="n-kpi__value">' + c.soon + '</dd></div><div class="n-kpi"><dt class="n-kpi__label">Approvals</dt><dd class="n-kpi__value">' + c.approvals + '</dd></div></dl>'; }
    function tasksTable() {
      var cfg = { label: 'Tasks', sort: 'due', rows: D.tasks.concat(D.work()), views: [['open', 'Open tasks', function (t) { return taskState(t) !== 'done'; }], ['blocking', 'Blocking the run', function (t) { return D.blockingTasks().indexOf(t) > -1; }], ['mine', 'Assigned to me', function (t) { return t.assignee === 'You'; }], ['all', 'All tasks', function () { return true; }]],
        cols: [
          { k: 'status', label: 'Status', filter: true, get: function (t) { return D.taskStatus(t).word; }, fmt: function (t) { var s = D.taskStatus(t); return badge(s.word, s.tone); } },
          { k: 'title', label: 'Title', fixed: true, fmt: function (t) { return (t.records || t.go ? '<button type="button" class="linkbtn" data-go="' + goOf(t) + '">' + esc(t.title) + '</button>' : esc(t.title)) + (t.blocks && D.isOpen(t.id) && t.state === 'todo' ? ' ' + badge('Blocks the run', 'warning') : ''); } },
          { k: 'app', label: 'Source', filter: true }, { k: 'assignee', label: 'Assignee', filter: true }, { k: 'related', label: 'Related to', hidden: true },
          { k: 'due', label: 'Due date', get: function (t) { return t.dueISO || 'No set date'; } /* sorts after every ISO date */, csv: function (t) { return t.dueISO || t.due; }, find: function (t) { return (t.dueISO ? t.dueISO + ' ' : '') + t.due; }, fmt: function (t) { return esc(t.due); } }, /* Overdue shows in Status */
          { k: 'act', label: 'Actions', nosort: true, sr: true, fmt: function (t) { if (t.kind === 'module') return btn('Open', 'data-go="' + goOf(t) + '"', 'sm'); var o = D.optionsOf(t.id); if (!t.records || taskState(t) !== 'todo') return ''; /* anything that blocks the run or can change pay opens for review; simple tasks keep Mark done with Undo */
            return t.blocks || o.length !== 1 || o[0].pay ? btn('Review', 'data-go="task-' + t.id + '"', 'sm') : btn('Mark done', 'data-act="markdone" data-id="' + t.id + '"', 'sm'); } }
        ] };
      if (st.taskView) { if (!st.tb.tasks) st.tb.tasks = NayaTable.state(cfg); st.tb.tasks.view = st.taskView; st.tb.tasks.page = 0; st.taskView = null; }
      return table('tasks', cfg);
    }

    /* ---------- Payroll tabs ---------- */
    function grossOf(p) { return D.payOf(p).gross; }
    function dedOf(p) { return D.payOf(p).ded; }
    function runNet(r) { var t = D.payTotals(r.runDate.slice(0, 7)); return t.people ? t.net : null; }
    /* the one payslip status rule: earlier months are paid, November waits on the run */
    function slipStatus(p, ym) { return ym && ym < '2026-11' ? 'Paid' : payStatus(p) === 'Ready' ? 'Draft' : 'On hold'; }
    function slipId(p) { return 'PS-NOV-' + p.empNo.slice(3); }
    function payrollTab(tab) {
      if (tab === 'runs') return table('runs', { label: 'Payroll runs', rowHeader: true, sort: 'runDate', dir: -1, rows: D.runs, cols: [{ k: 'id', label: 'Run ID', fixed: true }, { k: 'month', label: 'Pay month' }, { k: 'runDate', label: 'Run date', fmt: function (r) { return esc(fmtD(r.runDate)); }, csv: function (r) { return fmtD(r.runDate); } }, { k: 'net', label: 'Net pay', num: true, get: runNet, fmt: function (r) { var v = runNet(r); return v == null ? '' : inr(v); } }, { k: 'status', label: 'Status', filter: true, fmt: function (r) { return badge(r.status, r.status === 'Paid' ? 'success' : r.status === 'Processed' ? 'info' : ''); } }] });
      if (tab === 'payslips') return table('slips', { label: 'Payslips, November 2026', rowHeader: true, rows: D.people.filter(function (p) { return D.payOf(p); }), cols: [{ k: 'slip', label: 'Payslip ID', fixed: true, get: slipId }, { k: 'name', label: 'Full name', fmt: function (p) { return '<button type="button" class="linkbtn" data-go="person-' + p.id + '">' + esc(p.name) + '</button>'; } }, { k: 'run', label: 'Run ID', get: function () { return 'PAY-NOV-2026'; } }, { k: 'gross', label: 'Gross earnings', num: true, get: grossOf, fmt: function (p) { return inr(grossOf(p)); } }, { k: 'ded', label: 'Total deductions', num: true, get: dedOf, fmt: function (p) { return inr(dedOf(p)); } }, { k: 'status', label: 'Status', filter: true, get: function (p) { return slipStatus(p); }, fmt: function (p) { var s = slipStatus(p); return badge(s, s === 'Draft' ? '' : 'warning'); } }] });
      if (tab === 'salary') {
        var x = D.sample, gross = x.basic + x.hra + x.special, ded = x.epf + x.pt + x.tds;
        return '<section class="n-plate worked" aria-labelledby="wk-' + uid + '"><h2 class="psec__h" id="wk-' + uid + '">Worked example</h2><dl class="n-dl n-dl--grid"><div><dt>Basic</dt><dd>' + inr(x.basic) + '</dd></div><div><dt>HRA</dt><dd>' + inr(x.hra) + '</dd></div><div><dt>Special allowance</dt><dd>' + inr(x.special) + '</dd></div><div><dt>Gross</dt><dd>' + inr(gross) + '</dd></div><div><dt>EPF (12% of basic)</dt><dd>− ' + inr(x.epf) + '</dd></div><div><dt>Professional tax</dt><dd>− ' + inr(x.pt) + '</dd></div><div><dt>TDS</dt><dd>− ' + inr(x.tds) + '</dd></div><div><dt>Net pay</dt><dd><b>' + inr(gross - ded) + '</b></dd></div></dl><p class="psec__p muted">Illustrative. Check PF, ESI, PT and TDS against current rules before use.</p></section>' +
          table('salary', { label: 'Salary structure', rowHeader: true, rows: D.people, cols: [{ k: 'name', label: 'Full name', fixed: true }, { k: 'basic', label: 'Basic', num: true, get: function (p) { return p.salary.basic; }, fmt: function (p) { return inr(p.salary.basic); } }, { k: 'hra', label: 'HRA', num: true, get: function (p) { return p.salary.hra; }, fmt: function (p) { return inr(p.salary.hra); } }, { k: 'special', label: 'Special allowance', num: true, get: function (p) { return p.salary.special; }, fmt: function (p) { return inr(p.salary.special); } }] });
      }
      var rows = []; D.people.forEach(function (p) { D.deductionsOf(p).forEach(function (d) { rows.push({ p: p, c: d.c, amt: d.amt }); }); });
      return table('deductions', { label: 'Deductions, November 2026', rowHeader: true, rows: rows, cols: [{ k: 'name', label: 'Full name', fixed: true, get: function (r) { return r.p.name; } }, { k: 'slip', label: 'Payslip ID', get: function (r) { return slipId(r.p); } }, { k: 'c', label: 'Component', filter: true }, { k: 'amt', label: 'Amount', num: true, fmt: function (r) { return inr(r.amt); } }] });
    }
    /* ---------- Reports: overview and nine reports, all from NayaData. Simplified figures: verify before use. ---------- */
    var REPORTS = [
      ['salary', 'Salary register', 'Earnings, deductions and net pay for each person paid in November.'],
      ['pf', 'Provident fund (PF)', 'PF wages with the employee and employer shares.'],
      ['esi', 'ESI', 'State insurance for people earning ₹21,000 a month or less.'],
      ['pt', 'Professional tax', 'Professional tax taken from each person, by state.'],
      ['tds', 'TDS', 'Income tax taken from pay this month, with each person’s tax regime.'],
      ['bank', 'Bank payment advice', 'Net pay to send to each bank account, and who is on hold.'],
      ['headcount', 'Headcount', 'Everyone on the books, by department, office and type.'],
      ['moves', 'Joiners and leavers', 'Who joined in November, who starts later and who is leaving.'],
      ['leave', 'Leave balances', 'Days each person can still take, by leave type.']
    ];
    var STAT = ['pf', 'esi', 'pt', 'tds'];
    var lakhs = function (n) { return '₹' + (n / 1e5).toFixed(1) + ' L'; };
    function pendingLeave() { return D.timeoff.requests.filter(function (r) { return r.status === 'Pending'; }).length; }
    function chartFig(key, title, sub) {
      return '<figure class="n-chart" data-chart="' + key + '"><div class="n-chart__head"><div><h3>' + esc(title) + '</h3><p>' + esc(sub) + '</p></div><div class="n-seg" data-view role="group" aria-label="Show ' + esc(title.toLowerCase()) + ' as"><button type="button" data-v="chart" aria-pressed="true">Chart</button><button type="button" data-v="table" aria-pressed="false">Table</button></div></div><div class="n-chart__plot"></div><div data-legend></div></figure>';
    }
    /* the period drives every figure and chart on the overview: month and last day of it */
    var REPM = [['2026-08', 'August 2026'], ['2026-09', 'September 2026'], ['2026-10', 'October 2026'], ['2026-11', 'November 2026']];
    var repMonth = function () { return st.repMonth || '2026-11'; };
    var repName = function (m) { return REPM.filter(function (x) { return x[0] === m; })[0][1]; };
    var monthEnd = function (m) { return m + '-' + String(new Date(+m.slice(0, 4), +m.slice(5, 7), 0).getDate()).padStart(2, '0'); };
    var prevM = function (m) { var i = REPM.map(function (x) { return x[0]; }).indexOf(m); return i > 0 ? REPM[i - 1][0] : null; };
    function repFigures(m) {
      var t = D.payTotals(m), pm = prevM(m), pt = pm ? D.payTotals(pm) : null, end = monthEnd(m);
      return { t: t, pt: pt, pm: pm,
        joiners: D.people.filter(function (p) { return p.start && p.start.slice(0, 7) === m; }).length,
        leaving: D.people.filter(function (p) { return p.lastDay && isoOf(p.lastDay).slice(0, 7) === m; }).length,
        pending: D.timeoff.requests.filter(function (r) { return r.status === 'Pending' && r.start <= end && r.end >= m + '-01'; }).length,
        onBooks: D.people.filter(function (p) { return p.start && p.start <= end; }) };
    }
    var chgText = function (now, was, unit) { if (was == null) return 'First month shown'; var d = now - was; return d ? (d > 0 ? 'Up ' : 'Down ') + unit(Math.abs(d)) + ' (' + (Math.round(Math.abs(d) / was * 1000) / 10) + '%) from ' + repName(prevM(repMonth())).split(' ')[0] : 'Same as ' + repName(prevM(repMonth())).split(' ')[0]; };
    var CHARTS = {
      dept: function (el) {
        var by = {}; repFigures(repMonth()).onBooks.forEach(function (p) { by[p.department] = (by[p.department] || 0) + 1; });
        var cats = Object.keys(by).sort(function (a, b) { return by[b] - by[a] || (a > b ? 1 : -1); });
        NayaChart.hbar(el, { title: 'Headcount by department', xLabel: 'Department', categories: cats, series: [{ name: 'People', values: cats.map(function (c) { return by[c]; }) }], padL: 96, format: function (v) { return v + (v === 1 ? ' person' : ' people'); }, summary: 'Bar chart. ' + (cats.length ? cats[0] + ' is the largest department with ' + by[cats[0]] + ' people.' : 'No one on the books.') });
      },
      net: function (el) {
        var ms = REPM.map(function (x) { return x[0]; }), v = ms.map(function (m) { return D.payTotals(m).net; });
        NayaChart.bar(el, { title: 'Net pay by month', xLabel: 'Month', categories: ms.map(function (m, i) { return MON[+m.slice(5) - 1] + ' ' + lakhs(v[i]).replace('₹', '').replace(' L', ''); }), series: [{ name: 'Net pay', values: v }], format: lakhs, tick: function (x) { return String(Math.round(x / 1e4) / 10); }, padL: 40, summary: 'Bar chart, in lakh. Net pay was ' + lakhs(v[0]) + ' in August and ' + lakhs(v[3]) + ' in November.' });
      },
      leave: function (el) {
        var m = repMonth(), end = monthEnd(m), by = {}; D.timeoff.requests.forEach(function (r) { if ((r.status === 'Approved' || r.status === 'Pending') && r.start <= end && r.end >= m + '-01') by[typeName(r.type)] = (by[typeName(r.type)] || 0) + r.days; });
        var cats = Object.keys(by).sort(function (a, b) { return by[b] - by[a] || (a > b ? 1 : -1); });
        if (!cats.length) { var pl = el.querySelector('.n-chart__plot'), sg = el.querySelector('[data-view]'); if (sg) sg.hidden = true; pl.innerHTML = '<p class="n-empty n-empty--plate">No leave booked in ' + esc(repName(m)) + '.</p>'; return; }
        NayaChart.hbar(el, { title: 'Leave days by type', xLabel: 'Leave type', categories: cats, series: [{ name: 'Days', values: cats.map(function (c) { return by[c]; }) }], padL: 104, format: function (v) { return v + (v === 1 ? ' day' : ' days'); }, summary: 'Bar chart of approved and pending leave days. ' + (cats.length ? cats[0] + ' has the most, ' + by[cats[0]] + ' days.' : 'No leave booked.') });
      }
    };
    CHARTS.calendar = mountCal; CHARTS.org = mountOrg; /* library widgets mounted after render, like the charts: the calendar and the org chart */
    function repRows() {
      var m = repMonth(), f = repFigures(m), n = repName(m);
      return [['People paid, ' + n, f.t.people], ['Gross pay, ' + n, f.t.gross], ['Net pay, ' + n, f.t.net], ['New joiners, ' + n, f.joiners], ['Leaving, ' + n, f.leaving], ['Leave requests pending, ' + n, f.pending]];
    }
    function repExport() {
      var rows = repRows().concat(REPM.map(function (x) { return ['Net pay by month, ' + x[1], D.payTotals(x[0]).net]; })).map(function (r) { return { k: r[0], v: r[1] }; });
      var cfg = { label: 'Reports overview ' + repMonth(), rows: rows, cols: [{ k: 'k', label: 'Figure' }, { k: 'v', label: 'Value', num: true }] };
      var out = NayaTable.csv(cfg, NayaTable.state(cfg));
      var a = document.createElement('a'), url = URL.createObjectURL(new Blob([out.text], { type: 'text/csv;charset=utf-8' }));
      a.href = url; a.download = out.name; a.hidden = true; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
      toast('Exported ' + out.rows + ' figures for ' + repName(repMonth()) + '.');
    }
    function reportOverview() {
      var m = repMonth(), n = repName(m), f = repFigures(m), k = function (label, value, note) { return '<div class="n-kpi"><span class="n-kpi__label">' + esc(label) + '</span><span class="n-kpi__value">' + esc(value) + '</span><span class="n-kpi__delta">' + esc(note) + '</span></div>'; };
      var open = function (id, label) { return '<button type="button" class="linkbtn rep-open" data-act="report" data-v="' + id + '">Open report: ' + label + icon('next', 'ic--sm') + '</button>'; };
      var nm = f.t.net, was = f.pt ? f.pt.net : null;
      return '<div class="rep-bar"><label class="rep-period"><span>Period</span><span class="n-select"><select class="n-input" data-act="repmonth">' + REPM.map(function (x) { return '<option value="' + x[0] + '"' + (x[0] === m ? ' selected' : '') + '>' + x[1] + '</option>'; }).join('') + '</select>' + icon('down', 'ic--sm') + '</span></label>' +
        btn('Export overview', 'data-act="repexport"', 'glass', 'download') + '</div>' +
        '<h2 class="sr">' + esc(n) + ' at a glance</h2><div class="n-kpis">' + k('People paid', f.t.people, 'Paid in ' + n.split(' ')[0]) + k('Gross pay', lakhs(f.t.gross), chgText(f.t.gross, f.pt && f.pt.gross, lakhs)) + k('Net pay', lakhs(nm), chgText(nm, was, lakhs)) +
        k('New joiners', f.joiners, 'Start date in ' + n.split(' ')[0]) + k('Leaving', f.leaving, 'Last day in ' + n.split(' ')[0]) + k('Leave requests pending', f.pending, 'Waiting for a decision') + '</div>' +
        '<div class="rep-charts"><div class="rep-chart">' + chartFig('dept', 'Headcount by department', 'People on the books at the end of ' + n.split(' ')[0]) + open('headcount', 'Headcount') + '</div>' +
        '<div class="rep-chart">' + chartFig('net', 'Net pay by month', 'August to November, ₹ lakh. ' + chgText(nm, was, lakhs).replace('First month shown', 'No earlier month to compare')) + open('salary', 'Salary register') + '</div>' +
        '<div class="rep-chart">' + chartFig('leave', 'Leave days by type', 'Approved and pending requests in ' + n.split(' ')[0]) + open('leave', 'Leave balances') + '</div></div>';
    }
    function reportList() {
      return '<section class="n-plate replist" aria-label="All reports"><ul>' + REPORTS.map(function (r) {
        return '<li><button type="button" class="replist__go" data-act="report" data-v="' + r[0] + '"><span><b>' + esc(r[1]) + '</b><small>' + esc(r[2]) + '</small></span>' + icon('next', 'ic--sm') + '</button></li>';
      }).join('') + '</ul></section>';
    }
    function isoOf(label) { var x = label.split(' '); return x[2] + '-' + String(MON.indexOf(x[1]) + 1).padStart(2, '0') + '-' + String(+x[0]).padStart(2, '0'); }
    function reportTable(id, label) {
      var paid = D.people.map(function (p) { return { id: p.id, p: p, s: D.payOf(p) }; }).filter(function (r) { return r.s; });
      var line = function (r, c) { return (r.s.lines.filter(function (l) { return l.c === c; })[0] || { amt: 0 }).amt; };
      var money = function (k, lab, get, hidden) { return { k: k, label: lab, money: true, total: true, get: get, hidden: hidden }; };
      var name = { k: 'name', label: 'Full name', fixed: true, get: function (r) { return r.p.name; }, fmt: function (r) { return '<button type="button" class="linkbtn" data-go="person-' + r.p.id + '">' + esc(r.p.name) + '</button>'; } };
      var emp = { k: 'emp', label: 'Employee number', get: function (r) { return r.p.empNo; } };
      var dept = { k: 'dept', label: 'Department', filter: true, get: function (r) { return r.p.department; } };
      var office = { k: 'office', label: 'Office', filter: true, get: function (r) { return r.p.location; } };
      var cfg = { label: label, rowHeader: true, rows: paid };
      if (id === 'salary') cfg.cols = [name, emp, dept, office, { k: 'days', label: 'Paid days', num: true, get: function (r) { return r.s.paidDays; } },
        money('basic', 'Basic', function (r) { return r.s.basic; }), money('hra', 'HRA', function (r) { return r.s.hra; }), money('special', 'Special allowance', function (r) { return r.s.special; }), money('bonus', 'Bonus', function (r) { return r.s.bonus; }, true),
        money('gross', 'Gross earnings', function (r) { return r.s.gross; }), money('epf', 'EPF', function (r) { return line(r, 'EPF'); }), money('esi', 'ESI', function (r) { return line(r, 'ESI'); }), money('pt', 'Professional tax', function (r) { return line(r, 'PT'); }), money('tds', 'TDS', function (r) { return line(r, 'TDS'); }),
        money('ded', 'Total deductions', function (r) { return r.s.ded; }), money('net', 'Net pay', function (r) { return r.s.net; })];
      if (id === 'pf') cfg.cols = [name, { k: 'uan', label: 'UAN', get: function (r) { return r.p.uan; } }, money('wages', 'PF wages (earned basic)', function (r) { return r.s.basic; }), money('ee', 'Employee 12%', function (r) { return line(r, 'EPF'); }), money('er', 'Employer 12%', function (r) { return r.s.er.epf; })];
      if (id === 'esi') { cfg.rows = paid.filter(function (r) { return r.s.er.esi; }); cfg.empty = 'No one is covered by ESI in November.'; cfg.cols = [name, { k: 'esic', label: 'ESIC number', get: function (r) { return r.p.esic; } }, money('wages', 'ESI wages', function (r) { return r.s.gross; }), money('ee', 'Employee 0.75%', function (r) { return line(r, 'ESI'); }), money('er', 'Employer 3.25%', function (r) { return r.s.er.esi; })]; }
      if (id === 'pt') { cfg.views = [['all', 'All states', function () { return true; }], ['ka', 'Karnataka', function (r) { return r.p.ptState === 'Karnataka'; }], ['mh', 'Maharashtra', function (r) { return r.p.ptState === 'Maharashtra'; }]];
        cfg.cols = [name, office, { k: 'state', label: 'State', filter: true, get: function (r) { return r.p.ptState; } }, money('gross', 'Gross earnings', function (r) { return r.s.gross; }), money('pt', 'Professional tax', function (r) { return line(r, 'PT'); })]; }
      if (id === 'tds') cfg.cols = [name, { k: 'pan', label: 'PAN', get: function (r) { return r.p.pan; } }, { k: 'regime', label: 'Tax regime', filter: true, get: function (r) { return r.p.regime; } }, money('gross', 'Gross earnings', function (r) { return r.s.gross; }), money('tds', 'TDS', function (r) { return line(r, 'TDS'); })];
      if (id === 'bank') { var bs = function (r) { return payStatus(r.p) === 'Ready' ? 'Ready' : 'On hold'; };
        cfg.views = [['all', 'Everyone', function () { return true; }], ['ready', 'Ready', function (r) { return bs(r) === 'Ready'; }], ['hold', 'On hold', function (r) { return bs(r) === 'On hold'; }]];
        cfg.cols = [name, { k: 'acct', label: 'Bank account', get: function (r) { return r.p.bank; } }, { k: 'ifsc', label: 'IFSC', get: function (r) { return r.p.ifsc || 'Not added'; } }, money('net', 'Net pay', function (r) { return r.s.net; }), { k: 'status', label: 'Status', filter: true, get: bs, fmt: function (r) { var v = bs(r); return badge(v, v === 'Ready' ? 'success' : 'warning'); } }]; }
      if (id === 'headcount') { cfg.rows = D.people.map(function (p) { return { id: p.id, p: p }; });
        cfg.cols = [name, emp, dept, office, { k: 'type', label: 'Employment type', filter: true, get: function (r) { return r.p.empType; } }, { k: 'start', label: 'Start date', get: function (r) { return r.p.start; }, fmt: function (r) { return esc(fmtD(r.p.start)); }, csv: function (r) { return fmtD(r.p.start); } }]; }
      if (id === 'moves') { var mv = [];
        D.people.forEach(function (p) { if (p.start && p.start >= '2026-11-01') mv.push({ id: p.id + '-in', p: p, ev: p.start <= D.today ? 'Joined in November' : 'Joining later', date: p.start }); if (p.lastDay) mv.push({ id: p.id + '-out', p: p, ev: 'Leaving', date: isoOf(p.lastDay) }); });
        cfg.rows = mv; cfg.sort = 'date'; cfg.empty = 'No joiners or leavers.';
        cfg.views = [['all', 'Joiners and leavers', function () { return true; }], ['in', 'Joiners', function (r) { return r.ev !== 'Leaving'; }], ['out', 'Leavers', function (r) { return r.ev === 'Leaving'; }]];
        cfg.cols = [name, dept, { k: 'ev', label: 'Change', filter: true, get: function (r) { return r.ev; } }, { k: 'date', label: 'Date', get: function (r) { return r.date; }, fmt: function (r) { return esc(fmtD(r.date)); }, csv: function (r) { return fmtD(r.date); } }]; }
      if (id === 'leave') { cfg.rows = D.people.map(function (p) { return { id: p.id, p: p, b: D.balancesOf(p) }; });
        var bal = function (t, lab) { return { k: t, label: lab, num: true, get: function (r) { return r.b[t].available; } }; };
        cfg.cols = [name, dept, bal('casual', 'Casual leave'), bal('sick', 'Sick leave'), bal('earned', 'Earned leave'), bal('compoff', 'Comp-off')]; }
      return table('rep-' + id, cfg);
    }
    function reportView(id) {
      var r = REPORTS.filter(function (x) { return x[0] === id; })[0];
      var notes = (STAT.indexOf(id) > -1 ? '<p class="psec__p muted">Simplified figures. Verify before use.</p>' : '') +
        (id === 'pf' ? '<p class="psec__p muted">The employer 12% is shown as one figure, without the split into pension (EPS) and provident fund.</p>' : '') +
        (id === 'bank' ? '<p class="psec__p">' + icon('lock', 'ic--sm') + ' Preview only. Naya never releases pay.</p>' : '') +
        (id === 'leave' ? '<p class="psec__p muted">Available days as of ' + esc(fmtD(D.today)) + '.</p>' : '');
      return '<div class="rep-head"><button type="button" class="n-btn n-btn--secondary rep-back" data-act="report" data-v="">' + icon('back', 'ic--sm') + 'All reports</button>' +
        '<div class="n-plate psec"><h2 class="psec__h">' + esc(r[1]) + ', November 2026</h2><p class="psec__p">' + esc(r[2]) + '</p>' + notes + '</div></div>' + reportTable(id, r[1]);
    }
    S.reports = function () {
      var open = REPORTS.some(function (x) { return x[0] === st.report; }), tab = open ? 'all' : st.repTab;
      return '<section class="screen" aria-label="Reports">' + head('Reports', D.company.name + ' · ' + (tab === 'overview' ? repName(repMonth()) : 'November 2026')) +
        tabs('reptab', [['overview', 'Overview'], ['all', 'All reports']], tab, 'Reports section') +
        tabpanel('reptab', tab, open ? reportView(st.report) : tab === 'all' ? reportList() : reportOverview()) + '</section>';
    };
    /* ---------- Settings ---------- */
    var ROLE_CAN = { 'HR User': 'Edits people and pay inputs, locks the payroll run', Manager: 'Sees their team and approves their time off', Employee: 'Sees their own profile, payslips and time off' };
    var NOTIFS = [['deadlines', 'Payroll deadlines'], ['approvals', 'Approval requests'], ['leave', 'Leave requests'], ['joinerDocs', 'New joiner documents']];
    function setSec(id, title, inner, end) { return '<section class="n-plate psec" aria-labelledby="ss-' + id + '-' + uid + '"><div class="psec__top"><h2 class="psec__h" id="ss-' + id + '-' + uid + '">' + esc(title) + '</h2>' + (end || '') + '</div>' + inner + '</section>'; }
    function kvs(rows, cls) { return '<dl class="n-dl' + (cls ? ' ' + cls : '') + '">' + rows.map(function (r) { return '<div><dt>' + esc(r[0]) + '</dt><dd>' + r[1] + '</dd></div>'; }).join('') + '</dl>'; }
    function ent(t) { return t.yearly + ' ' + t.unit.toLowerCase(); } /* sorts by days (weeks x 7), shows the policy unit */
    function settingsTab(tab) {
      var c = D.settings.company, P = D.settings.payroll, e = st.setErr || {}, v = st.setVals || P;
      if (tab === 'payroll') return '<div class="setgrid">' + setSec('pay', 'Pay schedule', '<form data-form="paysettings" class="psec" novalidate>' + kvs([['Pay cycle', 'Monthly']]) +
          field('payday', 'Payday', 'select', v.payday, { options: D.settings.paydays, error: e.payday }) + field('cutoff', 'Input cut-off day', 'text', v.cutoff, { error: e.cutoff }) +
          '<p class="psec__p">Changes apply from December. The November run is not affected.</p><div><button type="submit" class="n-btn n-btn--primary">Save pay schedule</button></div></form>') +
        setSec('stat', 'Statutory applicability', kvs([['Provident fund (PF)'], ['Employees’ State Insurance (ESI)'], ['Professional tax (PT)'], ['Tax deducted at source (TDS)']].map(function (r) { return [r[0], badge('On', 'success')]; })) + '<p class="psec__p">Changes need Finance approval.</p>') + '</div>' +
        setSec('forms', 'Tax form names', '<p class="psec__p">Confirm against the official notification. Verify before use.</p>' + table('taxforms', { label: 'Tax form names', rowHeader: true, rows: [{ f: 'Form 124 (earlier 12BB)', u: 'Employee declaration' }, { f: 'Form 130 (earlier 16)', u: 'Salary TDS certificate' }], cols: [{ k: 'f', label: 'Form', fixed: true }, { k: 'u', label: 'Used for' }] }));
      if (tab === 'leave') return setSec('types', 'Leave types', table('settypes', { label: 'Leave types', rowHeader: true, rows: D.timeoff.types, cols: [{ k: 'name', label: 'Leave type', fixed: true }, { k: 'yearly', label: 'Yearly entitlement', get: function (t) { return t.yearly * (t.unit === 'Weeks' ? 7 : 1); }, fmt: ent, csv: ent }, { k: 'policy', label: 'Policy' }] }), btn('Time off policies', 'data-act="topolicies"', 'sm')) +
        setSec('hol', 'Holidays', '<p class="psec__p">Verify before use.</p>' + table('sethol', { label: 'Holidays', rowHeader: true, rows: D.holidays, cols: [{ k: 'title', label: 'Holiday', fixed: true }, { k: 'date', label: 'Date', fmt: function (h) { return fmtD(h.date); }, csv: function (h) { return fmtD(h.date); } }, { k: 'note', label: 'Note' }] }));
      if (tab === 'roles') { var roles = []; D.people.forEach(function (p) { if (roles.indexOf(p.secRole) < 0) roles.push(p.secRole); });
        return setSec('roles', 'Roles', '<p class="psec__p">HR locks the run, Finance approves it.</p>' + table('roles', { label: 'Roles', rowHeader: true, rows: roles.map(function (r) { return { role: r, can: ROLE_CAN[r] || '', n: D.people.filter(function (p) { return p.secRole === r; }).length }; }), cols: [{ k: 'role', label: 'Role', fixed: true }, { k: 'can', label: 'What it can do' }, { k: 'n', label: 'Members', num: true }] })); }
      if (tab === 'appearance') return setSec('ap', 'Appearance', '<div data-ap-panel></div><p class="psec__p">Saved in this browser only.</p>');
      if (tab === 'notifications') return setSec('nt', 'Notifications', '<div class="psec" data-notifs>' + NOTIFS.map(function (n) { return field(n[0], n[1], 'switch', D.settings.notifications[n[0]]); }).join('') + '</div><p class="psec__p">Prototype: no messages are sent.</p>');
      return '<div class="setgrid">' + setSec('co', 'Company', kvs([['Display name', esc(c.displayName)], ['Legal name', esc(c.legalName)]].concat(c.offices.map(function (o) { return [o.city + ' office', esc(o.address)]; })), 'n-dl--wrap'), btn('Edit', 'data-act="dialog" data-v="company"', 'sm', 'edit')) +
        setSec('ids', 'Registrations', kvs(c.ids.map(function (x) { return [x[0], '<span class="mono">' + esc(x[1]) + '</span>']; })) + '<p class="psec__p">Invented and masked. Changes need a verified document.</p>') +
        setSec('demo', 'Demo data', '<p class="psec__p">This demo saves your changes in this browser only. Nothing is sent anywhere.</p><div>' + btn('Reset demo data', 'data-act="dialog" data-v="resetdemo"', 'sm') + '</div>') + '</div>';
    }
    S.settings = function () {
      var all = [['company', 'Company'], ['payroll', 'Payroll'], ['leave', 'Leave and holidays'], ['roles', 'Roles'], ['appearance', 'Appearance'], ['notifications', 'Notifications']];
      var list = all.filter(function (t) { return D.can('settings.' + t[0]); }), tab = st.setTab || list[0][0]; if (!D.can('settings.' + tab)) tab = 'appearance';
      var who = setSec('va', 'View as', personaPick('set-persona', 'set') + '<p class="psec__p">Demo only: switch between HR admin, manager and employee to see what each one sees. Everything stays in this browser tab.</p>');
      return '<section class="screen" aria-label="Settings">' + head('Settings', isHR() ? D.company.name : D.me.name) +
        tabs('settab', list, tab, 'Settings section') + tabpanel('settab', tab, (tab === 'appearance' ? '<div class="setgrid">' + settingsTab(tab) + who + '</div>' : settingsTab(tab))) + '</section>';
    };
    function appearance() { return st.ap ? '<div class="pop pop--ap" role="dialog" aria-labelledby="ap-' + uid + '"><h2 id="ap-' + uid + '">Preferences</h2><p class="pop__who">' + esc(D.me.name) + ' · ' + esc(D.me.role) + '</p><div data-ap-panel></div><button type="button" class="n-btn n-btn--secondary pop__all" data-go="settings" data-close>' + icon('settings', 'ic--sm') + 'All settings</button></div>' : ''; }

    function curPerson() { return person(st.drawer || (st.route.indexOf('person-') === 0 ? st.route.slice(7) : '')); }
    function dlg() {
      var d = st.dialog, e = st.dlgErr || {}; if (!d) return '';
      if (/^(decide-|lock$|unlock$|withdraw$|sendback$)/.test(d)) return runDialog(d, e);
      if (d === 'areas') return dialog('All areas', '<div class="n-dialog__body">' + personaPick('areas-persona', 'areas') + '<ul class="areas">' + (isHR() ? AREAS.slice(0, 2).concat(modNav(), MORE) : selfNav().concat([['settings', 'Settings', 'settings']])).map(function (x) { return '<li><button type="button" class="areas__go" data-go="' + x[0] + '"' + (x[0] === (isHR() ? TAB_OF[st.route.split('-')[0]] : selfTab()) ? ' aria-current="page"' : '') + '>' + icon(x[2]) + '<span>' + x[1] + '</span>' + icon('next', 'ic--sm') + '</button></li>'; }).join('') + '</ul></div>', '', 'areas-sheet');
      if (d === 'company') { var cv = st.dlgVals || { displayName: D.settings.company.displayName, legalName: D.settings.company.legalName }, co = D.settings.company.offices;
        return dialog('Edit company', '<form data-form="company" novalidate><div class="n-dialog__body"><div class="n-form-grid">' + field('displayName', 'Display name', 'text', cv.displayName, { required: true, error: e.displayName }) + field('legalName', 'Legal name', 'text', cv.legalName, { required: true, error: e.legalName }) +
          co.map(function (o) { return field(o.key, o.city + ' office address', 'text', st.dlgVals ? cv[o.key] : o.address, { required: true, error: e[o.key] }); }).join('') + '</div></div>' + formFoot() + '</form>'); }
      if (d === 'resetdemo') return dialog('Reset demo data?', '<div class="n-dialog__body"><p class="dlg-p">Every change made in this browser is lost: decisions on tasks, held pay, the run’s lock and sign-off, time off requests, profile edits, reviews and goals, joiners, signed documents, attendance corrections, settings and chat threads.</p>' +
        '<p class="dlg-p">The app reloads with the original demo data. This can’t be undone. Your appearance settings stay.</p></div>',
        '<div class="n-dialog__foot"><button type="button" class="n-btn n-btn--secondary" data-act="dclose">Cancel</button><button type="button" class="n-btn n-btn--danger" data-act="resetdemo">Reset demo data</button></div>');
      if (d === 'event') return dialog('Add event', '<form data-form="event" novalidate><div class="n-dialog__body"><div class="n-form-grid">' + field('title', 'Title', 'text', '', { required: true, error: e.title }) +
        field('starts', 'Starts', 'datetime-local', st.calSel + 'T10:00') + field('ends', 'Ends', 'datetime-local', st.calSel + 'T11:00') + field('allday', 'All day', 'switch', false) +
        field('tz', 'Time zone', 'select', 'Asia/Kolkata', { options: [['Asia/Kolkata', 'India (IST, UTC+5:30)'], ['Asia/Dubai', 'Dubai (UTC+4)'], ['Europe/London', 'London'], ['America/New_York', 'New York']] }) +
        field('location', 'Location', 'text', '') + field('desc', 'Description', 'textarea', '') + '</div></div>' + formFoot('Add event') + '</form>');
      if (d === 'addemp') return dialog('Add employee', '<form data-form="addemp" novalidate><div class="n-dialog__body"><div class="n-form-grid">' + field('first', 'First name', 'text', '', { required: true, error: e.first }) + field('last', 'Last name', 'text', '', { required: true, error: e.last }) +
        field('position', 'Position title', 'text', '', { required: true, error: e.position }) + field('department', 'Department', 'select', 'Engineering', { options: DEPTS }) + field('location', 'Location', 'select', 'Bengaluru', { options: ['Bengaluru', 'Pune'] }) +
        field('start', 'Start date', 'date', '2026-12-01') + field('empType', 'Employment type', 'select', 'Full-Time', { options: ['Full-Time', 'Contract', 'Intern'] }) + field('managerId', 'Manager', 'select', '', { options: opts4('MGR') }) + '</div></div>' + formFoot('Add employee') + '</form>');
      if (d === 'request') { var rv = st.dlgVals || { type: st.dialogT || 'casual', start: '2026-12-07', end: '2026-12-07', halfStart: false, halfEnd: false, note: '' };
        return dialog('Request time off', '<form data-form="request" novalidate><div class="n-dialog__body"><div class="n-form-grid">' + field('type', 'Time off type', 'select', rv.type, { options: D.timeoff.types.filter(function (t) { return t.unit === 'Days'; }).map(function (t) { return [t.id, t.name]; }), error: e.type }) +
          field('start', 'Start', 'date', rv.start, { required: true, error: e.start }) + field('end', 'End', 'date', rv.end, { required: true, error: e.end }) + field('halfStart', reqOneDay(rv) ? 'Half day' : 'First day is a half day', 'switch', rv.halfStart) + '<div class="reqhalf" data-halfend' + (reqOneDay(rv) ? ' hidden' : '') + '>' + field('halfEnd', 'Last day is a half day', 'switch', rv.halfEnd) + '</div>' +
          '<div class="reqsum" data-reqsum role="status" aria-live="polite">' + reqSummary(rv) + '</div>' + field('note', 'Description', 'textarea', rv.note) + '</div></div>' + formFoot('Send request') + '</form>'); }
      if (d === 'contact') { var cv2 = st.dlgVals || { name: '', relation: 'Spouse', phone: '' };
        return dialog('Add emergency contact', '<form data-form="contact" novalidate><div class="n-dialog__body"><div class="n-form-grid">' + field('name', 'Full name', 'text', cv2.name, { required: true, error: e.name, attrs: ' autocomplete="name"' }) +
          field('relation', 'Relationship', 'select', cv2.relation, { options: ['Spouse', 'Parent', 'Sibling', 'Friend', 'Other'] }) + field('phone', 'Phone', 'tel', cv2.phone, { required: true, error: e.phone, hint: 'Example: +91 98765 43210. International numbers start with + and have 8 to 15 digits.', attrs: ' autocomplete="tel" inputmode="tel"' }) + '</div></div>' + formFoot('Add contact') + '</form>'); }
      return '';
    }
    function syncPerson(p) { p.name = p.first + ' ' + p.last; p.role = p.position; p.office = p.location; p.manager = p.managerId ? person(p.managerId).name : ''; D.recompute();
      st.threads.forEach(function (t) { if (t.id === 't2' && t.msgs[1]) t.msgs[1].text = D.chat.answers['What changes from October?'].text; }); }
    function refocus(sel) { var el = root.querySelector(sel); if (el) { el.focus(); if (el.setSelectionRange && el.type !== 'checkbox' && el.tagName === 'INPUT' && el.type !== 'date' && el.type !== 'datetime-local') { try { var n = el.value.length; el.setSelectionRange(n, n); } catch (x) { /* some inputs */ } } } }
    function rerender(sel) { render(); if (sel) refocus(sel); }
    /* ---------- unsaved changes, leaving edit mode, closing the profile ---------- */
    function editForm() { return root.querySelector('.pmain form[data-form]'); }
    function formDirty(f) { return Array.prototype.some.call(f.elements, function (el) { if (!el.name || el.readOnly) return false; if (el.tagName === 'SELECT') return Array.prototype.some.call(el.options, function (o) { return o.selected !== o.defaultSelected; }); if (el.type === 'checkbox') return el.checked !== el.defaultChecked; return el.value !== el.defaultValue; }); }
    function leaveEdit() { st.edit = null; st.addSkill = false; st.editErr = st.editVals = null; }
    function askDiscard(then) {
      st.dscThen = then; st.dscPrev = document.activeElement;
      root.insertAdjacentHTML('beforeend', '<div class="n-scrim" data-dsc="keep"></div><section class="n-dialog" role="alertdialog" aria-modal="true" aria-labelledby="dsc-h-' + uid + '" aria-describedby="dsc-p-' + uid + '" data-discard><div class="n-dialog__head"><h2 id="dsc-h-' + uid + '" tabindex="-1">Discard changes?</h2></div><div class="n-dialog__body"><p id="dsc-p-' + uid + '">You have changes that are not saved. If you discard them, the profile keeps what was saved before.</p></div>' +
        '<div class="n-dialog__foot"><button type="button" class="n-btn n-btn--secondary" data-dsc="go">Discard changes</button><button type="button" class="n-btn n-btn--primary" data-dsc="keep">Keep editing</button></div></section>');
      root.querySelector('[data-discard] [data-dsc="keep"]').focus();
    }
    function dropDiscard() { Array.prototype.forEach.call(root.querySelectorAll('[data-discard], .n-scrim[data-dsc]'), function (x) { x.remove(); }); }
    function guard(then) { var f = editForm(); if (f && (formDirty(f) || st.editErr)) askDiscard(then); else then(); }
    function closeDrawer() {
      var sel = st.drawerOpener; st.drawer = null; leaveEdit(); render();
      var b = (sel && root.querySelector(sel)) || root.querySelector('.title, h1'); if (b) { if (!/^(BUTTON|A)$/.test(b.tagName)) b.setAttribute('tabindex', '-1'); b.focus(); }
    }
    /* a one-day request has one half-day switch ("Half day"); the last-day switch is hidden and ignored */
    function reqOneDay(rv) { return !rv.end || rv.end === rv.start; }
    function reqVals(f) { var v = { type: f.elements.type.value, start: f.elements.start.value, end: f.elements.end.value, halfStart: f.elements.halfStart.checked, halfEnd: f.elements.halfEnd.checked, note: f.elements.note.value.trim() }; if (reqOneDay(v)) v.halfEnd = false; return v; }
    function reqSummary(rv) {
      var c = D.leaveCheck(rv), n = function (x) { return x + (x === 1 ? ' day' : ' days'); }, end = rv.end || rv.start, errs = Object.keys(c.errors).map(function (k) { return '<p class="n-error">' + esc(c.errors[k]) + '</p>'; }).join('');
      var team = D.teamOff(rv.start, end), row = function (a, b) { return '<div><dt>' + a + '</dt><dd>' + b + '</dd></div>'; };
      return '<dl class="reqsum__kv">' + row('Balance now', c.capped ? n(c.available) : 'No limit') + row('Days requested', n(c.days)) + row('Balance after', !c.capped ? 'No limit' : c.after < 0 ? 'Short by ' + n(-c.after) : n(c.after)) + row('Approver', esc(c.approver)) + '</dl>' + errs +
        '<p class="reqsum__t">' + (team.length ? 'Also off in your team: ' + team.map(function (r) { return esc(person(r.person).name) + ' (' + esc(fmtD(r.start)) + (r.end > r.start ? ' to ' + esc(fmtD(r.end)) : '') + ', ' + r.status.toLowerCase() + ')'; }).join(', ') + '.' : 'No one else in your team is off on these dates.') + '</p>';
    }

    /* ---------- render + navigation ---------- */
    var uid = Math.random().toString(36).slice(2, 7), focusNext = false, lastFocus = null;
    function pageName(name, arg) {
      if (st.drawer && D.person[st.drawer]) return person(st.drawer).name;
      if (name === 'task') return D.task[arg] ? D.task[arg].title : 'Tasks';
      var M = modOf(name); if (M) return (M.title && M.title(modApi(M), arg)) || M.label;
      var d = DOCK.concat(MORE).filter(function (x) { return x[0] === name; })[0];
      return d ? d[1] : 'Today';
    }
    function render() {
      rendering = true; try { renderNow(); } finally { rendering = false; }
    }
    function renderNow() {
      if (opts.hash && D.persist) D.persist.schedule(); /* every change ends in a render: save once things settle */
      var parts = st.route.split('-'), name = parts[0], arg = parts.slice(1).join('-');
      if (name === 'person') { if (!st.drawer) st.drawer = arg; st.route = name = isHR() ? 'people' : 'me'; arg = ''; }
      if (name === 'today' && !isHR()) { st.route = name = 'me'; arg = ''; } /* a manager's or an employee's Today is their Home */
      if (st.drawer && !allowed(name)) { st.route = name = 'me'; arg = ''; } /* a profile opened from an area this persona can't see opens over their Home */
      var denied = !allowed(name), M = denied ? null : modOf(name), mapi = M && modApi(M);
      var body = denied ? noAccess(name) : M ?'<div class="mod mod--' + M.id + '" data-mod="' + M.id + '">' + M.render(mapi, arg) + '</div>' : name === 'task' ? S.task(arg) : (S[name] || S.today)();
      var nav = dock();
      if (!opts.inert) toastSweep();
      var dl = root.querySelector('.dock__list'), dlTop = dl ? dl.scrollTop : -1; /* the sidebar list keeps its scroll position across renders */
      root.innerHTML = '<button type="button" class="skip" data-act="skip">Skip to content</button><div class="app' + (name === 'chat' ? ' app--chat' : '') + (st.naya && WEB() ? ' app--naya' : '') + '">' + (WEB() ? nav + body + (st.naya ? nayaPanel() : '') : body + nav) + '</div>' + (st.naya && !WEB() ? nayaPanel() : '') + (M && M.overlay && !st.drawer && !st.dialog ? M.overlay(mapi, arg) || '' : '') + (st.drawer ? drawer(st.drawer) : '') + dlg() + appearance() ;
      /* a modal dialog, sheet or drawer makes the page behind it inert: nothing under the scrim takes focus, clicks or a screen reader's cursor */
      if (!opts.inert) { var modal = root.querySelector('[aria-modal="true"]'); if (modal && modal.parentNode === root) Array.prototype.forEach.call(root.children, function (c) { if (c.classList.contains('app') || c.classList.contains('skip')) c.inert = true; }); }
      dl = root.querySelector('.dock__list'); if (dl) { if (dlTop > 0) dl.scrollTop = dlTop; var dc = dl.querySelector('[aria-current="page"]'); if (dc && dl.scrollHeight > dl.clientHeight) { var a = dc.offsetTop - dl.offsetTop; if (a < dl.scrollTop) dl.scrollTop = a; else if (a + dc.offsetHeight > dl.scrollTop + dl.clientHeight) dl.scrollTop = a + dc.offsetHeight - dl.clientHeight; }
        var cue = function () { var up = dl.scrollTop > 2, down = dl.scrollTop + dl.clientHeight < dl.scrollHeight - 2; dl.setAttribute('data-more', (up ? 'up ' : '') + (down ? 'down' : '')); }; dl.onscroll = cue; cue(); } /* the list fades where more areas are hidden */
      if (window.NayaChart) root.querySelectorAll('[data-chart]').forEach(function (el) { CHARTS[el.getAttribute('data-chart')](el); });
      if (st.naya) mountChat();
      if (M && M.after && !opts.inert) {
        /* library parts look up their own ids in the document, so a root that is not in the page yet (a story mounts first, attaches after) waits one frame */
        if (root.isConnected || !window.requestAnimationFrame) M.after(mapi, arg);
        else { var seq = st.afterSeq = (st.afterSeq || 0) + 1; window.requestAnimationFrame(function () { if (seq === st.afterSeq && root.isConnected) M.after(mapi, arg); }); }
      }
      var pt = root.querySelector('.ptabs'), pa = pt && pt.querySelector('[aria-selected="true"]'); if (pt && pa && pt.scrollWidth > pt.clientWidth) pt.scrollLeft = pa.offsetLeft - (pt.clientWidth - pa.offsetWidth) / 2;
      if (window.NayaUI && NayaUI.tabsCue) root.querySelectorAll('.ptabs').forEach(function (el) { NayaUI.tabsCue(el); });
      var panel = root.querySelector('[data-ap-panel]'); if (panel && window.NayaAppearance) window.NayaAppearance.mount(panel);
      if (opts.inert) { root.querySelectorAll('button,input,a').forEach(function (b) { b.tabIndex = -1; }); return; }
      if (opts.hash) document.title = 'Naya · ' + pageName(name, arg);
      var pt = root.querySelector('.ptabs'), pa = pt && pt.querySelector('[aria-selected="true"]'); /* keep the active profile tab in view inside its strip */
      if (pa) { var r1 = pt.getBoundingClientRect(), r2 = pa.getBoundingClientRect(); pt.scrollLeft += r2.left - r1.left - (r1.width - r2.width) / 2; }
      if (focusNext) { focusNext = false; var mo = M && (mapi.ms.dialog || mapi.ms.drawer); var h = root.querySelector(st.dialog || (mo && mapi.ms.dialog) ? '.n-dialog h2' : st.drawer || mo ? '.n-drawer h2' : '.phead__n, .title'); if (h) h.focus({ preventScroll: true }); }
    }
    /* the address follows the screen. A move inside the app adds a browser history entry, so Back and Forward step through pages,
       tabs and detail pages; when the browser itself moved (Back, Forward, a typed address) the entry already exists. */
    var fromHistory = false, rendering = false;
    function setHash(r, keep) {
      if (!opts.hash) return;
      try { if (location.hash.slice(1) === r) return; if (keep) history.replaceState(null, '', '#' + r); else history.pushState(null, '', '#' + r); } catch (e) { /* hash optional */ }
    }
    function go(target, push) {
      if (!target) return;
      var name = target.split('-')[0];
      st.edit = null; st.pmenu = false; st.addSkill = false; st.dialog = null; st.setErr = st.setVals = null;
      if (name !== 'person') MODS.forEach(function (m) { st.mod[m.id].dialog = null; st.mod[m.id].drawer = null; });
      if (name === 'person') { st.drawer = target.slice(7); st.ptab = st.ptab || 'job'; if (st.route.indexOf('person-') === 0) st.route = 'people'; focusNext = true; render(); return; }
      if (push !== false && target !== st.route) st.back.push(st.route);
      var Mg = modOf(name); if (Mg && target === name && Mg.state && st.mod[name]) st.mod[name].tab = Mg.state(D).tab; /* an area's own address opens its first tab */
      st.route = target; st.drawer = null; st.why = false; st.ap = false; focusNext = true;
      setHash(target, fromHistory);
      render(); window.scrollTo(0, 0);
    }
    function toast(msg, opts) { if (window.NayaUI && window.NayaUI.toast && typeof document !== 'undefined' && document.body) window.NayaUI.toast(msg, null, null, opts); } /* library n-toasts: lives in <body>, so it survives re-renders */
    /* toasts follow the area: an Undo made in one area is dropped when you move to another, and run decisions' Undo once the run is locked */
    var toastArea = null;
    function areaOf(r) { var n = String(r || '').split('-')[0]; return n === 'task' ? 'tasks' : n; }
    function toastSweep() {
      var T = typeof window !== 'undefined' && window.NayaUI && window.NayaUI.toast; if (!T || !T.clear || typeof document === 'undefined' || !document.body) return;
      var a = areaOf(st.route);
      if (a !== toastArea) { toastArea = a; T.scope(a); T.clear(function (i) { return i.undo && i.scope !== 'run' && i.scope !== a; }); }
      if (D.run.stage !== 'inputs') T.clear(function (i) { return i.undo && i.scope === 'run'; });
    }
    /* ---------- modules (app/modules/<id>.js) ----------
       A module owns one sidebar area. It renders HTML strings like the screens above and uses its own attributes, so nothing
       collides with the shell: data-mact + data-v (click), form[data-mform] (submit), [data-mchange], [data-minput].
       Its state is ms (st.mod[id]); ms.dialog and ms.drawer are reserved for its open dialog and drawer: the shell closes them
       on Esc, on the scrim and on a route change, and keeps Tab inside. render(api, arg) returns the page, overlay(api, arg) the
       open dialog or drawer, after(api, arg) mounts library widgets once the HTML is in the page. */
    function modShown(m) { return D.can(m.id) && (!m.shown || m.shown(D, st)); } /* other builders' modules are gated here, by persona */
    function modNav() { return MODS.filter(modShown).filter(function (m) { return m.nav !== false; }).map(function (m) { return [m.id, m.label, m.icon || 'grid', 1]; }); }
    var m2 = function (html) { return html.replace(/ data-act="/g, ' data-mact="'); };
    var MAPI = null;
    function modApi(M) {
      if (!MAPI) MAPI = { D: D, st: st, root: root, uid: uid, esc: esc, icon: icon, initials: initials, toD: toD, iso: iso, dayLabel: dayLabel, money: money, WEB: WEB,
        head: head, badge: badge, avatar: avatar, nEmpty: nEmpty, field: field, statField: statField, table: table, panelAttrs: panelAttrs,
        btn: function (label, attrs, kind, ic) { return btn(label, attrs, kind, ic); },
        seg: function (act, items, cur, label) { return m2(seg(act, items, cur, label)); },
        tabs: function (act, items, cur, label, cls) { return m2(tabs(act, items, cur, label, cls)); },
        tabpanel: tabpanel,
        dialog: function (title, body, foot, cls) { return m2(dialog(title, body, foot, cls)); },
        formFoot: function (saveLabel) { return m2(formFoot(saveLabel)); },
        go: go, render: render, rerender: rerender, refocus: refocus,
        route: function (r) { st.route = r; setHash(r, rendering); }, /* name the current tab in the address without moving focus; a tab click adds a history entry, a correction made while rendering does not */
        toast: function (msg, actionLabel, fn, o) { if (actionLabel && window.NayaUI && NayaUI.toast) NayaUI.toast(msg, actionLabel, fn, o); else toast(msg, o); }, /* o: { kind, scope } ('run' keeps an Undo until the run is locked) */
        focusNext: function () { focusNext = true; },
        ask: function (q) { openNaya(); st.chatDraft = q || ''; var i = chatComposer(); if (i) { i.value = st.chatDraft; i.focus(); } } }; /* opens the Naya panel with a question ready to send */
      var api = Object.create(MAPI); api.ms = st.mod[M.id]; api.mod = M; return api;
    }
    function curMod() { return st.drawer || st.dialog ? null : modOf(st.route.split('-')[0]); }
    function modClose(api, from) { var sel = from || api.ms.from; api.ms.dialog = null; api.ms.drawer = null; api.ms.from = null; if (api.mod.closed) api.mod.closed(api); rerender(sel); }
    function modEvent(kind, el, e) {
      var M = modOf(st.route.split('-')[0]); if (!M) return;
      var api = modApi(M), name = el.getAttribute(kind === 'act' ? 'data-mact' : kind === 'submit' ? 'data-mform' : kind === 'change' ? 'data-mchange' : 'data-minput'), v = el.getAttribute('data-v');
      if (kind === 'act' && name === 'dclose') { modClose(api); return; }
      if (M[kind]) M[kind](api, name, kind === 'act' ? v : el, kind === 'act' ? el : e, e);
    }
    function modKey(e) {
      var M = curMod(); if (!M) return false;
      var api = modApi(M), ms = api.ms;
      if (M.key && M.key(api, e)) return true;
      if (e.key === 'Escape' && (ms.dialog || ms.drawer)) { e.preventDefault(); modClose(api); return true; }
      if (e.key === 'Tab' && (ms.dialog || (ms.drawer && !root.querySelector('.n-drawer--docked')))) {
        trap(e, Array.prototype.slice.call(root.querySelectorAll((ms.dialog ? '.n-dialog' : '.n-drawer') + ' :is(button, a[href], input, select, textarea, [tabindex="0"]):not([disabled]):not([hidden])'))); return true;
      }
      return false;
    }
    function answer(q) {
      q = String(q || '').trim(); if (!q) return;
      var th = thread();
      if (!th) { chatSeq += 1; th = { id: 'tn' + uid + chatSeq, title: 'New chat', when: 'Now', tag: 'payroll', ctx: 'today', msgs: [] }; st.threads.unshift(th); st.chatId = th.id; st.chat = th.msgs; }
      chatStop(); /* one answer at a time: a new question stops the one still streaming */
      var a = D.chat.reply(q);
      if (!th.msgs.length || th.title === 'New chat') th.title = q.charAt(0).toUpperCase() + (q.length > 40 ? q.slice(1, 38).replace(/\s+\S*$/, '') + '…' : q.slice(1));
      th.when = nowShort(); if (a.tag) th.tag = a.tag;
      st.threads.splice(st.threads.indexOf(th), 1); st.threads.unshift(th);
      chatSeq += 1;
      var m = { who: 'naya', id: 'm' + uid + chatSeq, q: q, intent: a.intent, reading: a.reading, text: a.text, sources: a.sources, follow: a.follow, card: a.card ? JSON.parse(JSON.stringify(a.card)) : null, state: 'streaming' };
      st.chat.push({ who: 'me', text: q }, m); st.chatDraft = '';
      st.naya = true; st.nayaHist = false; render();
      var i = chatComposer(); if (i) i.focus({ preventScroll: true });
      var li = root.querySelector('[data-mid="' + m.id + '"]'); if (li && li.scrollIntoView) li.scrollIntoView({ block: 'nearest' });
    }

    if (opts.inert) { render(); return { go: go }; }
    root.addEventListener('click', function (e) {
      var t = e.target;
      var g = t.closest('[data-go]'); if (g) { e.preventDefault(); if (g.hasAttribute('data-close')) st.drawer = null; var tg = g.getAttribute('data-go'); if (tg.indexOf('person-') === 0) { lastFocus = tg.slice(7); st.ptab = (st.drawer === lastFocus) ? st.ptab : 'job'; st.edit = null; st.inline = null; } go(tg); return; }
      var ma = t.closest('[data-mact]'); if (ma) { modEvent('act', ma, e); return; }
      if (tableEvent(e)) return;
      var a = t.closest('[data-act]'); if (!a) return;
      var act = a.getAttribute('data-act'), v = a.getAttribute('data-v');
      if (!isHR() && (/^(edit|paction|pmenu|rmcontact|addskill|toreq|tocancel)$/.test(act) || (act === 'dialog' && /^(addemp|company|event|contact)$/.test(v)))) { toast('Only HR can change this. You are viewing as ' + D.personaLabel() + '.'); return; }
      if (act === 'skip') { var h1 = root.querySelector('.title'); if (h1) h1.focus(); }
      else if (act === 'back') { var prev = st.back.pop() || 'today'; go(prev, false); }
      else if (act === 'taskall') { st.taskAll = true; var nth = root.querySelectorAll('.listcard .n-entry').length; render(); var es = root.querySelectorAll('.listcard .n-entry'); if (es[nth]) es[nth].focus(); }
      else if (act === 'tasktab') { st.taskTab = v; st.taskAll = false; render(); root.querySelector('[data-v="' + v + '"]').focus(); }
      else if (act === 'filter') { st.filter = v; render(); root.querySelector('[data-act="filter"][data-v="' + v + '"]').focus(); }
      else if (act === 'person') { lastFocus = v; st.drawer = v; focusNext = true; render(); }
      else if (act === 'close') { guard(closeDrawer); }
      else if (act === 'why') { st.why = !st.why; render(); root.querySelector('[data-act="why"]').focus(); }
      else if (runClick(a, act, v)) { /* decisions, run lock and sign-off */ }
      else if (act === 'newchat') { chatSeq += 1; var nt = { id: 'tn' + uid + chatSeq, title: 'New chat', when: 'Now', tag: 'payroll', ctx: isHR() ? nayaCtx() : 'me', msgs: [] }; if (!isHR()) nt.tag = 'people'; st.threads.unshift(nt); st.chatId = nt.id; st.chat = nt.msgs; st.chatDraft = ''; st.naya = true; st.nayaHist = false; rerender('.n-composer input'); }
      else if (act === 'chatopen') { st.chatId = v; st.chat = thread().msgs; st.chatDraft = ''; st.nayaHist = false; rerender('.n-composer input'); }
      else if (act === 'naya') { if (st.naya) closeNaya(); else openNaya(); }
      else if (act === 'nayaclose') { closeNaya(); }
      else if (act === 'nayahist') { st.nayaHist = !st.nayaHist; rerender('[data-act="nayahist"]'); }
      else if (act === 'chattag') { st.chatTag = v; rerender('[data-act="chattag"][data-v="' + v + '"]'); }
      else if (act === 'dialog') { st.dlgFrom = v; st.dialog = v; st.dialogT = a.getAttribute('data-t'); st.dlgErr = null; st.dlgVals = null; focusNext = true; render(); }
      else if (act === 'dclose') { st.dialog = null; render(); refocus('[data-act="dialog"][data-v="' + st.dlgFrom + '"]'); }
      else if (act === 'resetdemo') { if (D.persist) D.persist.reset(); try { location.reload(); } catch (x) { /* no page to reload */ } }
      else if (act === 'peopleview') { st.peopleView = v; rerender('[data-act="peopleview"][data-v="' + v + '"]'); }
      else if (act === 'dirlayout') { st.dirLayout = v; rerender('[data-act="dirlayout"][data-v="' + v + '"]'); }
      else if (act === 'dirmore') { st.dirMore = true; rerender('.cards li:nth-child(25) button'); }
      else if (act === 'ptab') { guard(function () { st.ptab = v; leaveEdit(); rerender('[data-act="ptab"][data-v="' + v + '"]'); }); }
      else if (act === 'edit') { st.edit = v; st.editErr = st.editVals = null; rerender('form[data-form] .n-input'); }
      else if (act === 'editcancel') { var ek = st.edit; guard(function () { leaveEdit(); rerender('[data-act="edit"][data-v="' + ek + '"]'); }); }
      else if (act === 'addskill') { st.addSkill = true; rerender('form[data-form="skill"] input'); }
      else if (act === 'skillcancel') { st.addSkill = false; rerender('[data-act="addskill"]'); }
      else if (act === 'rmcontact') {
        var cp = curPerson(), ri = +v, gone = cp.emergency.splice(ri, 1)[0]; render();
        refocus(cp.emergency.length ? '[data-act="rmcontact"][data-v="' + Math.min(ri, cp.emergency.length - 1) + '"]' : '[data-act="dialog"][data-v="contact"]');
        NayaUI.toast('Removed ' + gone.name + '.', 'Undo', function () { cp.emergency.splice(ri, 0, gone); render(); refocus('[data-act="rmcontact"][data-v="' + ri + '"]'); toast('Restored ' + gone.name + '.'); });
      }
      else if (act === 'pmenu') { st.pmenu = !st.pmenu; rerender(st.pmenu ? '.n-tb__menu button' : '[data-act="pmenu"]'); }
      else if (act === 'paction') { st.pmenu = false; if (v === 'Edit profile') { st.ptab = 'personal'; st.edit = 'personal'; rerender('form[data-form] .n-input'); } else if (v === 'Change manager') { st.ptab = 'job'; st.edit = 'job'; rerender('select[name="managerId"]'); } else { rerender('[data-act="pmenu"]'); toast(v + ' isn’t built in this prototype.'); } }
      else if (act === 'orgof') { st.peopleView = 'org'; go('people'); }
      else if (act === 'soon') { toast(v + ' open in a later build.'); }
      else if (act === 'caltab') { st.calTab = v; rerender('[data-act="caltab"][data-v="' + v + '"]'); }
      else if (act === 'totab') { st.toTab = v; rerender('[data-act="totab"][data-v="' + v + '"]'); }
      else if (act === 'tocancel') {
        var crq = D.timeoff.requests.filter(function (x) { return x.id === v; })[0], undo = D.cancelRequest(v); if (st.newReq === v) st.newReq = null; render(); refocus('[data-act="totab"][data-v="requests"]');
        NayaUI.toast('Canceled your ' + typeName(crq.type).toLowerCase() + ' request for ' + crq.days + (crq.days === 1 ? ' day.' : ' days.'), 'Undo', function () { var u = undo(); if (u.error) { toast(u.error); return; } render(); refocus('[data-act="tocancel"][data-v="' + v + '"]'); toast('Your request is pending again.'); });
      }
      else if (act === 'toreq') { var rq = D.setRequestStatus(v, a.getAttribute('data-s')); D.events.forEach(function (ev) { if (ev.type === 'timeoff' && ev.person === rq.person && ev.date === rq.start) ev.note = 'Time off, ' + rq.days + (rq.days === 1 ? ' day' : ' days'); }); if (rq.status === 'Denied') D.events = D.events.filter(function (ev) { return !(ev.type === 'timeoff' && ev.person === rq.person && ev.date === rq.start); }); render(); toast(rq.status + ': ' + person(rq.person).name + ', ' + typeName(rq.type) + '.'); refocus('[data-tq="requests"]'); }
      else if (act === 'repexport') { repExport(); }
      else if (act === 'reptab') { st.repTab = v; st.report = null; rerender('[data-act="reptab"][data-v="' + v + '"]'); }
      else if (act === 'report') { var was = st.report; st.report = v || null; st.repTab = 'all'; rerender(v ? '.rep-back' : '[data-act="report"][data-v="' + was + '"]'); }
      else if (act === 'settab') { st.setTab = v; st.setErr = st.setVals = null; rerender('[data-act="settab"][data-v="' + v + '"]'); }
      else if (act === 'topolicies') { st.toTab = 'policies'; go('timeoff'); }
      else if (act === 'paytab') { st.payTab = v; rerender('[data-act="paytab"][data-v="' + v + '"]'); }
      else if (act === 'ask') { answer(a.getAttribute('data-q')); }
      else if (act === 'chatstop') { chatStop(); }
      else if (act === 'asknaya') { askNaya(v); }
      else if (act === 'appearance') { st.ap = !st.ap; render(); var p = root.querySelector(st.ap ? '.pop--ap button' : '[data-act="appearance"]'); if (p) p.focus(); }
    });
    root.addEventListener('click', function (e) { var d = e.target.closest('[data-day]'); if (!d) return; st.calSel = st.calAt = d.getAttribute('data-day'); go('calendar'); }); /* a day in Today's strip opens it in the calendar */
    root.addEventListener('submit', function (e) {
      e.preventDefault(); if (e.target.hasAttribute('data-mform')) { modEvent('submit', e.target, e); return; }
      var f = e.target, kind = f.getAttribute('data-form'), val = function (n) { var el = f.elements[n]; return el ? (el.type === 'checkbox' ? el.checked : el.value.trim()) : ''; };
      if (!kind) { var q = val('q'); if (q) answer(q); return; }
      if (!isHR() && kind !== 'request') { toast('Only HR can change this.'); return; }
      var p = curPerson(), err = {};
      var need = function (names) { names.forEach(function (n) { if (!val(n)) err[n] = 'Enter ' + (f.querySelector('label[for="f-' + n + '-' + uid + '"]') || { textContent: n }).textContent.replace(' *', '').toLowerCase() + '.'; }); return Object.keys(err).length === 0; };
      var bad = function () { st.dlgErr = err; render(); refocus('[aria-invalid="true"]'); };
      if (kind === 'decide' || kind === 'runact') { runSubmit(f, kind, val); return; }
      if (kind === 'section' && f.getAttribute('data-k') === 'job') {
        var jv = { effective: val('effective') }; SECTIONS.job.forEach(function (d) { if (d[2] !== 'derived' && d[0] !== 'empNo' && f.elements[d[0]]) jv[d[0]] = val(d[0]); });
        err = D.jobProblems(jv);
        if (Object.keys(err).length) { err._k = 'job'; st.editErr = err; st.editVals = jv; render(); refocus('[aria-invalid="true"]'); toast('Fix the highlighted fields.'); return; }
        var pe = D.payEditProblems(p, jv);
        if (Object.keys(pe).length) { /* the run is locked: other fields save, pay fields stay as they were and say why */
          var keep = {}; Object.keys(jv).forEach(function (x) { keep[x] = pe[x] ? p[x] : jv[x]; });
          var r0 = D.applyJob(p, keep, D.me.name); if (r0.changes.length && !r0.later) syncPerson(p);
          pe._k = 'job'; st.editErr = pe; st.editVals = jv; render(); refocus('[aria-invalid="true"]');
          toast((r0.changes.length ? 'Saved ' + r0.changes.length + (r0.changes.length === 1 ? ' other change. ' : ' other changes. ') : '') + 'Run v' + D.run.version + ' is locked, so pay fields didn’t change.'); return;
        }
        var res = D.applyJob(p, jv, D.me.name); if (!res.later) syncPerson(p); leaveEdit(); render();
        toast(!res.changes.length ? 'No changes to save.' : res.later ? 'Job changes scheduled for ' + fmtD(jv.effective) + '. The profile keeps today’s values until then.' : 'Job details saved. ' + res.changes.length + (res.changes.length === 1 ? ' change' : ' changes') + ' added to the history log.'); refocus('[data-act="edit"][data-v="job"]');
      }
      else if (kind === 'section') { var k = f.getAttribute('data-k'); if (k === 'personal' && !need(['first', 'last', 'email'])) { toast('Fill in the required fields.'); return; }
        var sv = {}; SECTIONS[k].forEach(function (d) { if (d[2] !== 'masked' && d[2] !== 'derived' && f.elements[d[0]]) sv[d[0]] = val(d[0]); });
        var spe = D.payEditProblems(p, sv); Object.keys(sv).forEach(function (x) { if (!spe[x]) p[x] = sv[x]; }); syncPerson(p);
        if (Object.keys(spe).length) { spe._k = k; st.editErr = spe; st.editVals = sv; render(); refocus('[aria-invalid="true"]'); toast('Other fields saved. Run v' + D.run.version + ' is locked, so pay fields didn’t change.'); return; } st.edit = null; render(); toast({ job: 'Job', payroll: 'Payroll', personal: 'Personal', account: 'Account' }[k] + ' details saved.'); refocus('[data-act="edit"][data-v="' + k + '"]'); }
      else if (kind === 'bio') { p.bio.about = val('about'); p.bio.duties = val('duties'); p.bio.links = val('link') ? [{ label: val('link').replace(/^https?:\/\/(www\.)?/, '').split('/')[0], url: val('link') }] : []; st.edit = null; render(); toast('Bio saved.'); refocus('[data-act="edit"][data-v="bio"]'); }
      else if (kind === 'skill') { if (val('skill')) p.bio.skills.push(val('skill')); st.addSkill = false; render(); refocus('[data-act="addskill"]'); }
      else if (kind === 'contact') { need(['name', 'phone']); if (!err.phone) { var pp = D.phoneProblem(val('phone')); if (pp) err.phone = pp; } if (Object.keys(err).length) { st.dlgVals = { name: val('name'), relation: val('relation'), phone: val('phone') }; return bad(); } p.emergency.push({ name: val('name'), relation: val('relation'), phone: val('phone') }); st.dialog = null; render(); toast('Contact added.'); refocus('[data-act="dialog"][data-v="contact"]'); }
      else if (kind === 'event') { if (!need(['title'])) return bad(); var sd = val('starts').slice(0, 10) || st.calSel, ed = val('ends').slice(0, 10); D.events.push({ type: 'event', date: sd, end: ed > sd ? ed : undefined, time: val('allday') || ed > sd ? undefined : val('starts').slice(11, 16) || undefined, title: val('title'), note: (val('allday') ? 'All day' : 'IST') + (val('location') ? ' · ' + val('location') : '') }); st.calSel = st.calAt = sd; st.dialog = null; render(); toast('Event added to ' + dayLabel(sd) + '.'); refocus('[data-act="dialog"][data-v="event"]'); }
      else if (kind === 'addemp') {
        if (!need(['first', 'last', 'position'])) return bad();
        var id = (val('first') + '-' + val('last')).toLowerCase().replace(/[^a-z-]/g, '') + '-' + D.people.length;
        var np = { id: id, first: val('first'), last: val('last'), middle: '', nickname: '', position: val('position'), department: val('department'), division: DIV[val('department')], location: val('location'), start: val('start'), empType: val('empType'), empStatus: 'Active', secRole: 'Employee', managerId: val('managerId') || null,
          status: 'ready', tags: ['new'], empNo: 'MI-' + String(D.people.length + 1).padStart(4, '0'), pay: 0, pan: 'Not added', bank: 'Not added', uan: 'Not added', esic: 'Not applicable', esicApplicable: false, ifsc: '', payMode: 'Bank transfer', regime: 'New', pf: 'Yes', esi: 'No', pt: 'Yes',
          email: (val('first') + '.' + val('last')).toLowerCase().replace(/\s/g, '') + '@meridian.example', phone: '', gender: 'Prefer not to say', dob: '', education: '', addr1: '', addr2: '', city: val('location'), state: val('location') === 'Pune' ? 'Maharashtra' : 'Karnataka', pin: '', country: 'India',
          pfNumber: 'Not added', aadhaar: 'Not added', maritalStatus: 'Prefer not to say', bloodGroup: 'Not known', notes: [], emergency: [], bio: { skills: [], about: '', duties: '', links: [] }, counts: { smartflows: 1, notes: 0, documents: 0, forms: 4, reviews: 0 }, history: [{ date: D.today, who: D.me.name, what: 'Created profile' }], salary: { basic: 0, hra: 0, special: 0 } };
        D.people.push(np); D.person[id] = np; syncPerson(np); st.dialog = null; toast(np.name + ' added. Payroll details are still needed.'); go('person-' + id);
      }
      else if (kind === 'company') {
        var cv = { displayName: val('displayName'), legalName: val('legalName') }; D.settings.company.offices.forEach(function (o) { cv[o.key] = val(o.key); });
        err = D.saveCompany(cv);
        if (Object.keys(err).length) { st.dlgVals = cv; return bad(); }
        st.dialog = null; render(); toast('Company details saved.'); refocus('[data-act="dialog"][data-v="company"]');
      }
      else if (kind === 'paysettings') {
        var pv = { payday: val('payday'), cutoff: val('cutoff') }, pe = D.savePayroll(pv);
        if (Object.keys(pe).length) { st.setErr = pe; st.setVals = pv; return rerender('[aria-invalid="true"]'); }
        st.setErr = st.setVals = null; render(); toast('Pay schedule saved. It applies from December.'); refocus('form[data-form="paysettings"] [type="submit"]');
      }
      else if (kind === 'request') {
        var rv = reqVals(f), chk = D.leaveCheck(rv);
        if (Object.keys(chk.errors).length) { err = chk.errors; st.dlgVals = rv; return bad(); }
        var rid = 'TO-' + (400 + D.timeoff.requests.length);
        D.addRequest({ id: rid, person: D.viewer().id, type: rv.type, start: rv.start, end: rv.end || rv.start, days: chk.days, halfStart: rv.halfStart, halfEnd: rv.halfEnd, note: rv.note, status: 'Pending' });
        st.toTab = 'requests'; st.newReq = rid; delete st.tb.requests; st.dialog = null; if (!isHR()) { go('me-timeoff'); toast('Request sent to ' + chk.approver + '. It is pending until they decide.'); return; } if (st.route !== 'timeoff') go('timeoff'); else render();
        toast('Request sent to ' + chk.approver + '. It is pending until they decide.'); refocus('[data-act="tocancel"][data-v="' + rid + '"]');
      }
    });
    root.addEventListener('change', function (e) {
      var t = e.target, k;
      if (t.getAttribute('data-act') === 'persona') { switchPersona(t.value, t.closest('.persona').className.split(' ')[1]); return; }
      if (t.closest('[data-mchange]')) { modEvent('change', t.closest('[data-mchange]'), e); return; }
      if (t.closest('form[data-form="request"]')) { reqLive(t.closest('form')); return; }
      if (tableEvent(e)) return;
      if (paydraft(t)) return;
      if (t.hasAttribute('data-attest')) { st.attest[+t.getAttribute('data-attest')] = t.checked; var sb = root.querySelector('[data-act="signoff"]'); if (sb) sb.disabled = !(st.attest[0] && st.attest[1]); return; }
      if (t.closest('[data-notifs]')) { D.settings.notifications[t.name] = t.checked; toast((t.checked ? 'On: ' : 'Off: ') + t.closest('.n-field').querySelector('label').textContent + '.'); }
      else if (t.getAttribute('data-act') === 'repmonth') { st.repMonth = t.value; rerender('[data-act="repmonth"]'); }
      else if (t.getAttribute('data-act') === 'dirby') { st.dirBy = t.value; rerender('[data-act="dirby"]'); }
    });
    function reqLive(f) {
      var rv = reqVals(f), one = reqOneDay(rv), box = f.querySelector('[data-reqsum]'), he = f.querySelector('[data-halfend]'), hl = f.querySelector('label[for="' + f.elements.halfStart.id + '"]');
      if (he) he.hidden = one; if (hl) hl.textContent = one ? 'Half day' : 'First day is a half day';
      if (box) box.innerHTML = reqSummary(rv);
    }
    root.addEventListener('input', function (e) {
      var t = e.target, k;
      if (t.closest('[data-minput]')) { modEvent('input', t.closest('[data-minput]'), e); return; }
      if (t.closest('form[data-form="request"]')) { reqLive(t.closest('form')); return; }
      if (tableEvent(e)) return;
      if (paydraft(t)) return;
      if (t.hasAttribute('data-chatq')) { st.chatQ = t.value; rerender('[data-chatq]'); return; }
      if (e.target.getAttribute('data-act') === 'q') { st.q = e.target.value; var pos = e.target.selectionStart; render(); var i = root.querySelector('[data-act="q"]'); i.focus(); i.setSelectionRange(pos, pos); } });
    function paydraft(t) { var f = t.closest('form[data-form="paysettings"]'); if (!f) return false; st.setVals = { payday: f.elements.payday.value, cutoff: f.elements.cutoff.value }; return true; }
    /* keep Tab inside a dialog or sheet; focus that starts outside the list (the heading) wraps too */
    function trap(e, f) {
      var i = f.indexOf(document.activeElement); if (!f.length) return;
      if (e.shiftKey && i <= 0) { e.preventDefault(); f[f.length - 1].focus(); } else if (!e.shiftKey && (i < 0 || i === f.length - 1)) { e.preventDefault(); f[0].focus(); }
    }
    root.addEventListener('click', function (e) {
      var o = e.target.closest('[data-act="person"], [data-go^="person-"]'); if (!st.drawer) st.drawerOpener = o ? (o.hasAttribute('data-act') ? '[data-act="person"][data-v="' + o.getAttribute('data-v') + '"]' : '[data-go="' + o.getAttribute('data-go') + '"]') : null;
      var d = e.target.closest('[data-dsc]'); if (!d) return;
      var go2 = d.getAttribute('data-dsc') === 'go', then = st.dscThen, prev = st.dscPrev; dropDiscard(); st.dscThen = null;
      if (go2 && then) then(); else if (prev && root.contains(prev)) prev.focus(); else { var fi = root.querySelector('.pmain form .n-input'); if (fi) fi.focus(); }
    }, true);
    root.addEventListener('keydown', function (e) {
      if (root.querySelector('[data-discard]')) {
        if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); var kb = root.querySelector('[data-discard] [data-dsc="keep"]'); kb.click(); return; }
        if (e.key === 'Tab') { trap(e, Array.prototype.slice.call(root.querySelectorAll('[data-discard] button'))); return; }
        return;
      }
      if (modKey(e)) return;
      var tb = e.target.closest && e.target.closest('[role="tab"][data-act], [role="tab"][data-mact]');
      if (tb && /^(ArrowLeft|ArrowRight|Home|End)$/.test(e.key)) { /* tabs: arrows move and select, like the library's n-tabs */
        var all = Array.prototype.slice.call(tb.parentNode.querySelectorAll('[role="tab"]')), i = all.indexOf(tb);
        var n = e.key === 'Home' ? 0 : e.key === 'End' ? all.length - 1 : (i + (e.key === 'ArrowRight' ? 1 : -1) + all.length) % all.length;
        e.preventDefault(); e.stopPropagation(); all[n].click(); return;
      }
      if (e.key === 'Escape' && st.dialog) { st.dialog = null; rerender('[data-act="dialog"][data-v="' + st.dlgFrom + '"]'); return; }
      if (e.key === 'Escape' && st.pmenu) { st.pmenu = false; rerender('[data-act="pmenu"]'); return; }
      if (e.key === 'Tab' && st.dialog) { var fd = Array.prototype.slice.call(root.querySelectorAll('.n-dialog button, .n-dialog input, .n-dialog select, .n-dialog textarea')); trap(e, fd); return; }
      if (e.key === 'Escape' && (st.edit || st.addSkill)) { e.preventDefault(); var ek2 = st.edit; guard(function () { leaveEdit(); rerender(ek2 ? '[data-act="edit"][data-v="' + ek2 + '"]' : '.phead__n'); }); return; }
      if (e.key === 'Tab' && st.naya && !WEB() && !st.drawer) { trap(e, Array.prototype.slice.call(root.querySelectorAll('.naya :is(button, a[href], input, select, textarea):not([disabled])')).filter(function (x) { return x.offsetParent; })); return; }
      if (e.key === 'Escape' && st.naya && !st.drawer && e.target.closest && e.target.closest('.naya')) { if (chatBusy()) return; /* the first Esc stops the answer */ e.preventDefault(); closeNaya(); return; }
      if (e.key === 'Escape') { if (st.drawer) { closeDrawer(); } else if (st.ap) { st.ap = false; render(); root.querySelector('[data-act="appearance"]').focus(); } return; }
      if (e.key === 'Tab' && st.drawer) { var f = Array.prototype.slice.call(root.querySelectorAll('.n-drawer button, .n-drawer a, .n-drawer input, .n-drawer select, .n-drawer textarea')); trap(e, f); }
    });
    /* chat: Esc stops a streaming answer, links inside answers and cards open app routes, the composer keeps its text across re-renders */
    root.addEventListener('keydown', function (e) { if (e.key === 'Escape' && chatBusy() && e.target.closest && e.target.closest('.naya')) { e.preventDefault(); chatStop(); } });
    root.addEventListener('click', function (e) { if (e.defaultPrevented) return; var a = e.target.closest && e.target.closest('.naya a[href^="#"]'); if (!a) return; e.preventDefault(); chatRef(a.getAttribute('href').slice(1)); });
    root.addEventListener('input', function (e) { if (e.target.matches && e.target.matches('.n-composer input')) st.chatDraft = e.target.value; });
    /* Ctrl/Cmd+J opens and closes Naya from anywhere in the app */
    if (typeof document !== 'undefined') document.addEventListener('keydown', function (e) { if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && (e.key === 'j' || e.key === 'J') && root.isConnected && !st.dialog && !st.drawer) { e.preventDefault(); if (st.naya) closeNaya(); else openNaya(); } });
    if (window.visualViewport && !mount.kbWired) { /* keyboard-safe composer: --kb is the height the on-screen keyboard covers */
      mount.kbWired = true;
      var vv = window.visualViewport, kb = function () { var h = Math.max(0, window.innerHeight - vv.height - vv.offsetTop), de = document.documentElement; if (h > 80) { de.style.setProperty('--kb', h + 'px'); de.setAttribute('data-kb', 'open'); } else { de.style.removeProperty('--kb'); de.removeAttribute('data-kb'); } };
      vv.addEventListener('resize', kb); vv.addEventListener('scroll', kb);
    }
    if (opts.hash && D.persist) ['change', 'click'].forEach(function (ev) { root.addEventListener(ev, function () { D.persist.schedule(); }); }); /* changes that skip a render (a notification switch) */
    if (window.matchMedia) { var mq = window.matchMedia('(min-width:1024px)'); var onMq = function () { render(); }; if (mq.addEventListener) mq.addEventListener('change', onMq); }
    if (opts.hash) addEventListener('hashchange', function () { var h = location.hash.slice(1); if (h && h !== st.route) { fromHistory = true; try { go(h, true); } finally { fromHistory = false; } } });
    /* command palette (library n-palette): pages and people, Ctrl/Cmd+K or the sidebar Search button */
    if (window.NayaUI && window.NayaUI.init && typeof document !== 'undefined' && document.body && document.createElement && !document.getElementById('n-palette')) {
      var host = document.createElement('div');
      host.innerHTML = '<div class="n-palette" id="n-palette" role="dialog" aria-modal="true" aria-label="Search" hidden><label class="sr" for="pal-in">Search pages and people</label>' +
        '<input class="n-input" id="pal-in" role="combobox" aria-expanded="true" aria-controls="pal-list" aria-autocomplete="list" placeholder="Search pages and people" autocomplete="off"><ul role="listbox" id="pal-list" aria-label="Results"></ul></div>';
      document.body.appendChild(host);
      window.NayaUI.init(host);
      var pal = document.getElementById('n-palette');
      var dlgOpen = function (v) { st.dlgFrom = v; st.dialog = v; st.dialogT = null; st.dlgErr = null; st.dlgVals = null; focusNext = true; render(); };
      if (pal._setItems) pal._setItems(palItems());
      pal.addEventListener('n-palette-pick', function (ev) {
        ev.preventDefault(); var d = ev.detail;
        if (d.act === 'resetdemo') { st.setTab = 'company'; go('settings'); dlgOpen('resetdemo'); } /* the dialog opens over the page that holds the button */
        else if (d.act === 'naya') openNaya(); else if (d.act) dlgOpen(d.act); else if (/\//.test(d.go)) chatRef(d.go); else go(d.go); /* 'payroll/payslips': a page and its tab */
      });
    }
    function setPal() { var pal = typeof document !== 'undefined' && document.getElementById && document.getElementById('n-palette'); if (pal && pal._setItems) pal._setItems(palItems()); }
    /* the palette lists what the persona may open: HR gets every page; a manager or an employee their Home tabs, Chat and the directory */
    /* the built-in tabs the palette can open: [group, route/tab, label, icon, keywords] */
    function subpages() { return [['Payroll', 'payroll/runs', 'Payroll runs', 'pay', 'runs history past months'], ['Payroll', 'payroll/payslips', 'Payslips', 'pay', 'payslip salary slip'],
      ['Payroll', 'payroll/salary', 'Salary structure', 'pay', 'ctc components basic hra'], ['Payroll', 'payroll/deductions', 'Deductions', 'pay', 'pf esi esic pt tds tax'],
      ['Time off', 'timeoff/requests', 'Time off requests', 'leave', 'leave requests approve'], ['Time off', 'timeoff/balances', 'Leave balances', 'leave', 'balances leave left'],
      ['Time off', 'timeoff/policies', 'Leave policies', 'leave', 'policies rules'], ['People', 'people/directory', 'Directory', 'people', 'directory cards'],
      ['People', 'people/org', 'Org chart', 'people', 'org chart reporting tree manager'], ['Settings', 'settings/appearance', 'Appearance', 'settings', 'appearance theme dark mode text size look'],
      ['Settings', 'settings/company', 'Company settings', 'settings', 'company branding'], ['Settings', 'settings/payroll', 'Payroll settings', 'settings', 'pay cycle payday'],
      ['Settings', 'settings/leave', 'Leave and holidays', 'settings', 'holidays leave'], ['Settings', 'settings/roles', 'Roles', 'settings', 'roles permissions access'],
      ['Settings', 'settings/notifications', 'Notifications', 'settings', 'notifications email alerts']]; }
    function palItems() {
      if (!isHR()) return [{ label: 'Request time off', kind: 'Action', icon: 'leave', group: 'Actions', keywords: 'leave vacation holiday absence apply', go: 'me-timeoff' }, { label: 'Ask Naya', kind: 'Action', icon: 'chat', group: 'Actions', keywords: 'assistant help question ai agent hr', act: 'naya' }]
        .concat(selfNav().concat([['settings', 'Settings', 'settings']]).map(function (d) { return { label: d[1], kind: 'Page', icon: d[2], group: 'Pages', keywords: 'my ' + d[1], go: d[0] }; }))
        .concat(D.people.map(function (p) { return { label: p.name, kind: p.position || 'Person', icon: 'user', group: 'People', keywords: [p.department, p.position].join(' '), go: 'person-' + p.id }; }));
      return [
        { label: 'Request time off', kind: 'Action', icon: 'leave', group: 'Actions', keywords: 'leave vacation holiday absence apply', act: 'request' },
        { label: 'Add employee', kind: 'Action', icon: 'plus', group: 'Actions', keywords: 'new hire joiner person people create', act: 'addemp' },
        { label: 'Open the November run', kind: 'Action', icon: 'pay', group: 'Actions', keywords: 'payroll pay approve salary', go: 'payroll' },
        { label: 'Ask Naya', kind: 'Action', icon: 'chat', group: 'Actions', keywords: 'assistant help question ai agent', act: 'naya' },
        { label: 'Add event', kind: 'Action', icon: 'plus', group: 'Actions', keywords: 'calendar meeting schedule', act: 'event' }]
        .concat([{ label: 'Reset demo data', kind: 'Action', icon: 'settings', group: 'Actions', keywords: 'reset clear restart seed demo start over', act: 'resetdemo' }])
        .concat(DOCK.concat(modNav(), MORE).map(function (d) { return { label: d[1], kind: 'Page', icon: d[2], group: 'Pages', keywords: (modOf(d[0]) || {}).keywords || '', go: d[0] }; }))
        .concat(subpages().map(function (x) { return { label: x[2], kind: 'Page', icon: x[3], group: x[0], keywords: x[4] || '', go: x[1] }; }))
        /* one kind scheme: a page is kind 'Page' and sits in its area's group */
        .concat(MODS.reduce(function (a, m) { return m.palette && modShown(m) ? a.concat((m.palette(modApi(m)) || []).map(function (it) { if (!it.group || it.group === 'Pages') { it.group = m.label; if (it.kind !== 'Action') it.kind = 'Page'; } return it; })) : a; }, []))
        .concat(D.tasks.concat(D.work()).filter(function (t) { return t.state !== 'done'; }).map(function (t) { return { label: t.title, kind: 'Task · ' + t.due, icon: 'tasks', group: 'Tasks', keywords: (t.app || '') + ' ' + (t.assignee || '') + ' ' + (t.related || ''), go: t.go || (t.records ? 'task-' + t.id : 'tasks') }; })) /* tasks without records have no detail page */
        .concat(D.people.map(function (p) { return { label: p.name, kind: p.position || 'Person', icon: 'user', group: 'People', keywords: [p.department, p.position, p.empNo].join(' '), go: 'person-' + p.id }; }));
    }
    function switchPersona(id, from) {
      if (id === D.persona || !D.personas.some(function (x) { return x.id === id; })) return;
      st.threadsBy = st.threadsBy || {}; st.threadsBy[D.persona] = { threads: st.threads, chatId: st.chatId }; /* each persona keeps its own chats */
      chatStop(); D.setPersona(id);
      var saved = st.threadsBy[id];
      if (saved) { st.threads = saved.threads; st.chatId = saved.chatId; }
      else if (id === 'hr') { st.threads = JSON.parse(JSON.stringify(D.chat.threads)); st.chatId = 't1'; }
      else { chatSeq += 1; st.threads = [{ id: 'tn' + uid + chatSeq, title: 'New chat', when: 'Now', tag: 'people', ctx: 'me', msgs: [] }]; st.chatId = st.threads[0].id; }
      st.chat = (thread() || st.threads[0]).msgs; st.chatDraft = '';
      st.drawer = null; st.dialog = null; st.pmenu = false; st.ap = false; st.back = []; st.ptab = 'job'; leaveEdit();
      MODS.forEach(function (m) { st.mod[m.id] = m.state ? m.state(D) : {}; });
      var stay = from === 'set-persona';
      st.route = stay ? 'settings' : id === 'hr' ? 'today' : 'me'; if (stay && id !== 'hr') st.setTab = 'appearance';
      if (opts.hash) { try { history.replaceState(null, '', '#' + st.route); } catch (e) { /* hash optional */ } }
      setPal(); render(); window.scrollTo(0, 0);
      var back = root.querySelector('.persona.' + (from || 'dock__persona') + ' select'); if (!back || !back.offsetParent) back = root.querySelector('.title'); if (back) back.focus();
      toast('Viewing as ' + D.personaLabel() + '. Demo only.', { kind: 'persona' });
    }
    render();
    return { go: go, state: st };
  }

  window.NayaApp = { mount: mount, register: function (m) { if (m && m.id && !modOf(m.id)) MODS.push(m); }, modules: function () { return MODS.slice(); } };
})();
