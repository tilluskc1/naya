/* Naya module screen: me ("My space" for HR, "Home" for a manager or an employee). Registers with NayaApp.register; loads after
   app/screens.js. Tabs (#me-<tab>): Home, Pay, Time off, Attendance, Growth, Documents, Profile and, for managers, Team.
   Everything is the signed-in person's own (D.viewer(), the "View as" persona); data and rules live in D.self (me.data.js),
   which writes through the shared namespaces, so HR sees each request, signature and check-in. */
(function () {
  'use strict';
  var D = window.NayaData, S = D.self, A = D.att, P = D.perf, X = D.docs;
  if (!S || !window.NayaApp) return;
  var esc = function (v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var INR = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 }), inr = function (n) { return '₹' + INR.format(Math.round(n || 0)); };
  var day = S.day, lc = S.lc, plural = function (n, one, many) { return n + ' ' + (n === 1 ? one : many || one + 's'); };
  var person = function (id) { return D.person[id]; };
  var typeName = function (id) { var t = D.timeoff.types.filter(function (x) { return x.id === id; })[0]; return t ? t.name : id; };
  var TONE = { Approved: 'success', Pending: 'warning', Denied: 'danger', Canceled: 'plain', Cancelled: 'plain' };
  var word = function (s) { return s === 'Denied' ? 'Sent back' : s; };
  var strip = function (h) { return String(h || '').replace(/<\/p>\s*<p>/g, '\n').replace(/<[^>]*>/g, '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").trim(); };
  var DED = { EPF: 'PF (employee)', PT: 'Professional tax', TDS: 'TDS (income tax)', ESI: 'ESI (employee)', LWF: 'Labour welfare fund' };
  var FIX_ERR = { locked: S.LOCKED, future: 'Pick a day up to today.', day: 'This day can’t be changed: it is a weekend, a holiday or leave.', time: 'Enter a time such as 09:30.', empty: 'Enter the check-in or check-out time to fix.', order: 'Check-out must be after check-in.', duplicate: 'You already have an open request for this day.', reason: 'Say why in a few words, at least 5 characters.' };
  var viewer = function () { return D.viewer(); };
  var mgrName = function () { var v = viewer(); return v.manager || 'your manager'; };

  /* ---------- small parts ---------- */
  function plate(api, id, title, inner, extra, cls) {
    return '<section class="n-plate psec me-plate' + (cls ? ' ' + cls : '') + '" aria-labelledby="me-' + id + '-' + api.uid + '"><div class="psec__top"><h2 class="psec__h" id="me-' + id + '-' + api.uid + '">' + esc(title) + '</h2>' + (extra || '') + '</div>' + inner + '</section>';
  }
  function kpis(items) { return '<dl class="n-kpis">' + items.map(function (k) { return '<div class="n-kpi"><dt class="n-kpi__label">' + esc(k[0]) + '</dt><dd class="n-kpi__value">' + esc(k[1]) + '</dd>' + (k[2] ? '<dd class="n-kpi__delta">' + esc(k[2]) + '</dd>' : '') + '</div>'; }).join('') + '</dl>'; }
  function row(t, sub, end) { return '<li class="n-entry n-entry--static n-entry--2"><span class="n-entry__t">' + t + (sub ? '<small class="n-entry__s">' + sub + '</small>' : '') + '</span>' + (end || '<span></span>') + '</li>'; }
  function who(api, pid, sub, end) { var p = person(pid); return '<li><button type="button" class="n-entry" data-go="person-' + esc(pid) + '">' + api.avatar(p, 'n-avatar--sm') + '<span class="n-entry__t">' + esc(p.name) + (sub ? '<small class="n-entry__s">' + sub + '</small>' : '') + '</span>' + (end || '<span></span>') + '</button></li>'; }
  function list(items, empty) { return items.length ? '<ul class="n-entries">' + items.join('') + '</ul>' : empty; }
  function kv(pairs) { return '<dl class="n-dl n-dl--grid">' + pairs.map(function (x) { return '<div><dt>' + esc(x[0]) + '</dt><dd>' + x[1] + '</dd></div>'; }).join('') + '</dl>'; }
  function sbtn(label, attrs, kind) { return '<button type="button" class="n-btn ' + (kind || 'n-btn--secondary') + ' n-btn--sm" ' + attrs + '>' + label + '</button>'; }
  function alert(tone, html, ic, api) { return '<div class="n-alert' + (tone ? ' n-alert--' + tone : '') + '" role="status">' + (ic ? api.icon(ic, 'ic--sm') : '') + '<div>' + html + '</div></div>'; }
  function errText(e) { return e ? '<p class="n-error" role="alert">' + esc(e) + '</p>' : ''; }
  function askHr(api, q, label) { return '<button type="button" class="n-btn n-btn--secondary n-btn--sm" data-mact="askhr" data-v="' + esc(q) + '">' + api.icon('chat', 'ic--sm') + esc(label || 'Ask HR') + '</button>'; }
  function vals(f) { var o = {}; Array.prototype.forEach.call(f.elements, function (el) { if (!el.name) return; o[el.name] = el.type === 'checkbox' ? el.checked : el.value; }); return o; }
  var isTeamTab = function (t) { return t === 'team'; };

  /* ---------- Home ---------- */
  function clockPlate(api) {
    var v = viewer(), d = A ? A.dayOf(v.id, D.today) : null, body, action = '';
    if (!d) return '';
    if (S.attClosed() && d.editable) body = '<p class="me-big">' + esc(d.in ? 'In since ' + d.in : 'Not checked in') + '</p><p class="psec__p muted">' + esc(S.LOCKED) + '</p>', action = askHr(api, 'My attendance for ' + day(D.today) + ' needs a change, but November is closed for payroll. Can you fix it?', 'Ask HR');
    else if (!d.editable) body = '<p class="me-big">' + esc(d.label) + '</p><p class="psec__p muted">' + esc(d.status === 'leave' ? 'You are on ' + (d.leaveType || 'leave') + ' today.' : 'No check-in needed today.') + '</p>';
    else if (!d.in) { body = '<p class="me-big">Not checked in</p><p class="psec__p muted">Your shift is ' + esc((d.schedStart || '09:30') + ' to ' + (d.schedEnd || '18:30')) + '.</p>'; action = '<button type="button" class="n-btn n-btn--primary" data-mact="clock" data-v="in">' + api.icon('clock', 'ic--sm') + 'Check in</button>'; }
    else if (!d.out) { body = '<p class="me-big">In since ' + esc(d.in) + '</p><p class="psec__p muted">' + esc(A.hoursText(d.mins)) + ' so far today · ' + esc(d.mode === 'wfh' ? 'Working from home' : 'Office') + '</p>'; action = '<button type="button" class="n-btn n-btn--secondary" data-mact="clock" data-v="out">' + api.icon('clock', 'ic--sm') + 'Check out</button>'; }
    else body = '<p class="me-big">' + esc(d.in + ' to ' + d.out) + '</p><p class="psec__p muted">' + esc(A.hoursText(d.mins)) + ' today. Something wrong? Request a fix in Attendance.</p>';
    return plate(api, 'clock', 'Today, ' + day(D.today), body + (action ? '<div class="me-actions">' + action + '</div>' : ''));
  }
  function homeTab(api) {
    var v = viewer(), todos = S.todos(), next = S.nextTimeOff(), slips = S.payslips(), last = slips[0], pd = S.addDays(D.run.payday, 1);
    var needs = plate(api, 'needs', 'Needs you', list(todos.map(function (t) {
      return '<li><button type="button" class="n-entry n-entry--2" data-mact="tab" data-v="' + esc(t.go.slice(3)) + '"><span class="n-entry__t">' + esc(t.title) + '<small class="n-entry__s">' + esc(t.sub) + '</small></span>' + api.badge(t.word, t.tone) + '</button></li>';
    }), api.nEmpty('Nothing needs you', 'Requests, documents and reviews that need you show here.')), todos.length ? api.badge(String(todos.length), 'plain') : '');
    var pay = plate(api, 'payline', 'Pay', (S.novPublished() ? '<p class="psec__p">Your November payslip is ready.</p>' : '<p class="me-big">Your November payslip arrives ' + esc(day(pd)) + '</p>') +
      (last ? '<p class="psec__p muted">Latest: ' + esc(last.label) + ', net ' + esc(inr(last.slip.net)) + '</p>' : '') + '<div class="me-actions">' + sbtn('Open payslips', 'data-mact="tab" data-v="pay"') + '</div>');
    var off = plate(api, 'next', 'Next time off', next ? '<p class="me-big">' + esc(typeName(next.type)) + ', ' + esc(day(next.start)) + (next.end > next.start ? ' to ' + esc(day(next.end)) : '') + '</p><p class="psec__p">' + api.badge(word(next.status), TONE[next.status]) + ' <span class="muted">' + esc(plural(next.days, 'day')) + '</span></p>'
      : '<p class="psec__p muted">No time off booked.</p>', sbtn('Request time off', 'data-mact="tab" data-v="timeoff"'));
    var hol = plate(api, 'hol', 'Coming holidays', list(S.holidays(3).map(function (h) { return row(esc(h.title), esc(day(h.date)) + (h.note ? ' · ' + esc(h.note) : '')); }), '<p class="psec__p muted">No more holidays this year.</p>'));
    var team = '';
    if (D.persona === 'manager') {
      var reps = S.team(), offNow = S.offBetween(v.id, D.today), inNow = reps.filter(function (p) { var d = A.dayOf(p.id, D.today); return d.in; });
      team = plate(api, 'teamnow', 'My team today', '<p class="psec__p">' + esc(inNow.length + ' of ' + reps.length + ' checked in · ' + (offNow.length ? plural(offNow.length, 'person', 'people') + ' off' : 'no one off')) + '</p>' +
        list(offNow.map(function (r) { return who(api, r.person, esc(typeName(r.type)) + ' · ' + esc(day(r.start)) + (r.end > r.start ? ' to ' + esc(day(r.end)) : ''), api.badge(word(r.status), TONE[r.status])); }), '') + '<div class="me-actions">' + sbtn('Open team', 'data-mact="tab" data-v="team"') + '</div>');
    }
    var cards = D.persona === 'employee' ? hiringPlates(api, false) : '';
    return '<div class="cols"><div class="col-main me-stack">' + needs + cards + clockPlate(api) + '</div><div class="col-side me-stack">' + team + pay + off + hol + '</div></div>';
  }

  /* ---------- Pay ---------- */
  function slipDoc(api, s) {
    var v = viewer(), x = s.slip, earn = [['Basic', x.basic], ['HRA', x.hra], ['Special allowance', x.special]].concat(x.bonus ? [['Bonus', x.bonus]] : []);
    var dl = function (rows, total, tl) { return '<dl class="n-dl">' + rows.map(function (r) { return '<div><dt>' + esc(r[0]) + '</dt><dd>' + esc(inr(r[1])) + '</dd></div>'; }).join('') + '<div class="n-total"><dt>' + esc(tl) + '</dt><dd>' + esc(inr(total)) + '</dd></div></dl>'; };
    return '<article class="n-doc me-slip" aria-labelledby="me-slip-' + api.uid + '"><header class="n-doc__head"><div><h3 id="me-slip-' + api.uid + '">Payslip · ' + esc(s.label) + '</h3><p class="n-muted">' + esc(D.company.name) + ' · ' + esc(v.location) + '</p></div><div class="me-slip__who"><b>' + esc(v.name) + '</b><p class="n-muted n-mono">' + esc(v.empNo) + ' · PAN ' + esc(v.pan) + '</p></div></header>' +
      '<div class="n-doc__cols"><div><h4>Earnings</h4>' + dl(earn, x.gross, 'Gross (' + x.paidDays + ' of ' + x.days + ' days)') + '</div><div><h4>Deductions</h4>' + dl(x.lines.map(function (l) { return [DED[l.c] || l.c, l.amt]; }), x.ded, 'Total') + '</div></div>' +
      '<div class="n-net"><span class="n-muted">Net pay, credited ' + esc(day(s.paidOn)) + '</span><b>' + esc(inr(x.net)) + '</b></div><p class="n-doc__foot">Amounts are fictional and use simplified statutory rules.</p></article>';
  }
  function payTab(api) {
    var ms = api.ms, v = viewer(), slips = S.payslips(), cur = slips.filter(function (s) { return s.ym === ms.slip; })[0] || slips[0], y = S.ytd(), dec = S.declaration();
    var note = S.novPublished() ? '' : alert('', '<b>Your November payslip arrives ' + esc(day(S.addDays(D.run.payday, 1))) + '.</b> It shows here once HR publishes the November run.', 'pay', api);
    var pick = plate(api, 'slips', 'Payslips', '<ul class="n-entries">' + slips.map(function (s) { var on = s === cur; return '<li><button type="button" class="n-entry n-entry--2" data-mact="slip" data-v="' + s.ym + '" aria-pressed="' + on + '"><span class="n-entry__t">' + esc(s.label) + '<small class="n-entry__s">Net ' + esc(inr(s.slip.net)) + ' · paid ' + esc(day(s.paidOn)) + '</small></span>' + (on ? api.badge('Showing', 'info') : '<span></span>') + '</button></li>'; }).join('') + '</ul>');
    var span = 'April to ' + (S.novPublished() ? 'November' : 'October') + ', ' + plural(y.months, 'payslip');
    var ytd = kpis([['Gross this tax year', inr(y.gross), span], ['Net this tax year', inr(y.net), span], ['TDS this tax year', inr(y.tds), 'Income tax taken at source'], ['PF this tax year', inr(y.pf), 'Your share, simplified']]);
    var tax = plate(api, 'tax', 'Tax and bank', kv([['Income tax regime', esc(dec.regime) + ' regime'], [dec.form, api.badge(dec.status, dec.status === 'Verified' || dec.status === 'Signed' ? 'success' : 'warning') + (dec.date ? ' <span class="muted">' + esc(day(dec.date)) + '</span>' : '')], ['Bank account', '<span class="n-mono">' + esc(v.bank) + '</span>'], ['IFSC', '<span class="n-mono">' + esc(S.maskIfsc(v.ifsc)) + '</span>']]) + '<p class="psec__p muted">Bank and tax details change only with a verified document.</p>');
    var ask = plate(api, 'askhr', 'Something wrong?', '<p class="psec__p">Ask HR about your pay. Naya opens a chat with your question ready to send.</p><div class="me-actions">' + askHr(api, 'Something is wrong with my pay for ' + (cur ? cur.label : 'this month') + '. Can HR check it?', 'Ask HR') + '</div>');
    return note + ytd + '<div class="cols"><div class="col-main me-stack">' + (cur ? '<div class="n-plate me-slipwrap">' + slipDoc(api, cur) + '</div>' : api.nEmpty('No payslips yet', 'Your first payslip shows here after your first payday.')) + '</div><div class="col-side me-stack">' + pick + tax + ask + '</div></div>';
  }

  /* ---------- Time off ---------- */
  function leaveSummary(api) {
    var v = viewer(), lv = api.ms.lv, c = S.checkLeave(v.id, lv), n = function (x) { return plural(x, 'day'); }, end = lv.end || lv.start;
    var also = lv.start ? S.offBetween(v.id, lv.start, end) : [];
    var errs = api.ms.lvErr ? Object.keys(c.errors).map(function (k) { return '<p class="n-error">' + esc(c.errors[k]) + '</p>'; }).join('') : '';
    return '<dl class="reqsum__kv"><div><dt>Balance now</dt><dd>' + esc(c.capped ? n(c.available) : 'No limit') + '</dd></div><div><dt>Days requested</dt><dd>' + esc(n(c.days)) + '</dd></div><div><dt>Balance after</dt><dd>' + esc(!c.capped ? 'No limit' : c.after < 0 ? 'Short by ' + n(-c.after) : n(c.after)) + '</dd></div><div><dt>Approver</dt><dd>' + esc(c.approver) + '</dd></div></dl>' + errs +
      '<p class="reqsum__t">' + (also.length ? 'Also off in your team: ' + also.map(function (r) { return esc(person(r.person).name) + ' (' + esc(day(r.start)) + (r.end > r.start ? ' to ' + esc(day(r.end)) : '') + ', ' + esc(word(r.status).toLowerCase()) + ')'; }).join(', ') + '.' : 'No one else in your team is off on these dates.') + '</p>';
  }
  function timeoffTab(api) {
    var ms = api.ms, v = viewer(), b = S.balances(), lv = ms.lv, one = !lv.end || lv.end === lv.start, e = ms.lvErr || {};
    var cards = '<ul class="tocards">' + ['casual', 'sick', 'earned', 'compoff'].map(function (t) { var x = b[t]; return '<li class="tocard"><p class="tocard__t">' + esc(typeName(t)) + '</p><p class="tocard__n">' + x.available + '<small> ' + (x.available === 1 ? 'day' : 'days') + ' left</small></p><p class="n-entry__s">Used ' + x.used + ' · Pending ' + x.pending + '</p></li>'; }).join('') + '</ul>';
    var form = plate(api, 'req', 'Request time off', '<form data-mform="leave" data-minput="leave" data-mchange="leave" novalidate><div class="n-form-grid">' +
      api.field('type', 'Time off type', 'select', lv.type, { options: S.TYPES.map(function (t) { return [t, typeName(t)]; }), error: e.type }) +
      api.field('start', 'Start', 'date', lv.start, { required: true, error: e.start }) + api.field('end', 'End', 'date', lv.end, { required: true, error: e.end }) +
      api.field('halfStart', one ? 'Half day' : 'First day is a half day', 'switch', lv.halfStart) + '<div data-me-halfend' + (one ? ' hidden' : '') + '>' + api.field('halfEnd', 'Last day is a half day', 'switch', lv.halfEnd) + '</div>' +
      '<div class="reqsum" data-me-sum role="status" aria-live="polite">' + leaveSummary(api) + '</div>' + api.field('note', 'Note for ' + mgrName(), 'textarea', lv.note, { rows: 2 }) +
      '</div><div class="n-form-foot"><button type="submit" class="n-btn n-btn--primary">Send request</button></div></form>');
    var mine = S.requests();
    var reqs = plate(api, 'reqs', 'My requests', list(mine.map(function (r) {
      var sub = esc(day(r.start)) + (r.end > r.start ? ' to ' + esc(day(r.end)) : '') + ' · ' + esc(plural(r.days, 'day')) + (r.decisionNote ? '<br>' + esc(r.decidedBy) + ': ' + esc(r.decisionNote) : r.status === 'Pending' ? '<br>Waiting for ' + esc(mgrName()) : '');
      return row(esc(typeName(r.type)), sub, '<span class="me-end">' + api.badge(word(r.status), TONE[r.status]) + (r.status === 'Pending' ? sbtn('Cancel<span class="sr"> ' + esc(typeName(r.type)) + ' from ' + esc(day(r.start)) + '</span>', 'data-mact="cancelleave" data-v="' + esc(r.id) + '"', 'n-btn--ghost') : '') + '</span>');
    }), api.nEmpty('No requests yet', 'Requests you send show here with their status.')));
    var mon = S.mondayOf(D.today), wk = S.offBetween(v.id, mon, S.addDays(mon, 6)), next = S.offBetween(v.id, S.addDays(mon, 7), S.addDays(mon, 13));
    var ppl = function (rs) { var ids = []; rs.forEach(function (r) { if (ids.indexOf(r.person) < 0) ids.push(r.person); }); return ids.length; };
    var circle = D.persona === 'manager' ? 'your team' : 'your team';
    var cal = plate(api, 'teamcal', 'Team calendar', '<p class="me-big">' + esc(ppl(wk) ? ppl(wk) + ' of ' + circle + (ppl(wk) === 1 ? ' is' : ' are') + ' off this week' : 'No one in ' + circle + ' is off this week') + '</p>' +
      list(wk.concat(next).map(function (r) { return who(api, r.person, esc(typeName(r.type)) + ' · ' + esc(day(r.start)) + (r.end > r.start ? ' to ' + esc(day(r.end)) : ''), api.badge(word(r.status), TONE[r.status])); }), '<p class="psec__p muted">No one is off in the next two weeks.</p>') +
      '<p class="psec__p muted">This week and next, ' + esc(S.circle().length) + ' people.</p>');
    return cards + '<div class="cols"><div class="col-main me-stack">' + form + reqs + '</div><div class="col-side me-stack">' + cal + '</div></div>';
  }

  /* ---------- Attendance ---------- */
  function fixDays(pid) { return A.days.filter(function (k) { if (k > D.today) return false; var d = A.dayOf(pid, k); return d.editable && !A.requests.some(function (r) { return r.person === pid && r.date === k && A.requestStatus(r).open; }); }).reverse(); }
  function heatValues(pid) { return A.days.map(function (k) { var s = A.dayOf(pid, k).status; if (/^(weekend|holiday|notjoined|scheduled|leave)$/.test(s)) return null; if (s === 'half') return 0.5; if (/^(absent|nopunch|notyet)$/.test(s)) return 0; return 1; }); }
  function attendanceTab(api) {
    var ms = api.ms, v = viewer(), w = A.weekOf(v.id, A.mondayOf(D.today)), fx = ms.fx, e = ms.fxErr || {}, days = fixDays(v.id);
    var week = plate(api, 'week', 'This week', kpis([['Hours', A.hoursText(w.mins)], ['Days in', w.attended + ' of ' + w.expected], ['Late', String(w.late)]]) +
      api.table('me-week-' + v.id, { label: 'This week, day by day', rowHeader: true, rows: w.days.map(function (d) { return { day: A.fmtDay(d.date), status: d.status === 'leave' ? d.leaveType || 'Leave' : d.label, inT: d.in || '', outT: d.out || (d.open ? 'Still in' : ''), hours: d.mins ? A.hoursText(d.mins) : '' }; }),
        cols: [{ k: 'day', label: 'Day', fixed: true }, { k: 'status', label: 'Status' }, { k: 'inT', label: 'In' }, { k: 'outT', label: 'Out' }, { k: 'hours', label: 'Hours', num: true }] }));
    var heat = plate(api, 'month', 'November', '<figure class="n-chart me-heat" id="me-heat-' + api.uid + '"><div class="n-chart__head"><div><h3>Your November</h3><p>Share present each working day. Weekends, holidays and leave are greyed.</p></div></div><div class="n-chart__plot"></div><div data-legend></div></figure>');
    var opt = days.map(function (k) { var d = A.dayOf(v.id, k); return [k, A.fmtDay(k) + ' · ' + d.label + (d.in ? ', ' + d.in + ' to ' + (d.out || 'none') : '')]; });
    var form = plate(api, 'fix', 'Request a fix', A.isLocked() ? alert('warning', esc(S.LOCKED), 'lock', api) + '<div class="me-actions">' + askHr(api, 'Something is wrong with my November attendance. Can HR check it?', 'Ask HR') + '</div>' : '<form data-mform="fix" novalidate><div class="n-form-grid">' +
      api.field('date', 'Day', 'select', fx.date || (opt[0] && opt[0][0]), { options: opt, error: e.date }) + api.field('fin', 'Check-in', 'time', fx.fin, { error: e.fin, hint: 'Leave empty to keep it as it is.' }) + api.field('fout', 'Check-out', 'time', fx.fout, { error: e.fout }) +
      api.field('reason', 'Reason', 'textarea', fx.reason, { required: true, error: e.reason, rows: 2, hint: mgrName() + ' sees this when deciding.' }) + '</div>' + errText(e._) + '<div class="n-form-foot"><button type="submit" class="n-btn n-btn--primary">Send to ' + esc(mgrName()) + '</button></div></form>');
    var reqs = plate(api, 'fixes', 'My fix requests', list(A.requestsFor(v.id).map(function (r) { var s = A.requestStatus(r); return row(esc(A.fmtDay(r.date)) + ' · ' + esc(A.changeText(r)), esc(r.reason) + (r.decidedBy ? '<br>' + esc(r.decidedBy) + (r.note ? ': ' + esc(r.note) : '') : ''), api.badge(s.word, s.tone)); }), api.nEmpty('No fix requests', 'A missed check-out or a wrong time? Request a fix and ' + mgrName() + ' decides.')));
    return '<div class="cols"><div class="col-main me-stack">' + week + heat + '</div><div class="col-side me-stack">' + form + reqs + '</div></div>';
  }

  /* ---------- Growth ---------- */
  function growthTab(api) {
    var ms = api.ms, v = viewer(), goals = S.goals(), r = S.review(), cy = P.cycle, e = ms.srErr || {}, sv = ms.sr;
    var gl = plate(api, 'goals', 'My goals', list(goals.map(function (g) {
      var last = g.checkins[g.checkins.length - 1], t = g.status === 'risk' ? ['At risk', 'danger'] : g.status === 'done' ? ['Done', 'success'] : ['On track', 'success'];
      return '<li class="n-entry n-entry--static me-goal"><div class="n-progress"><div class="n-progress__top"><span>' + esc(g.title) + '</span><b>' + g.progress + '%</b></div><div class="n-bar n-bar--' + (g.status === 'risk' ? 'danger' : 'success') + '"><i style="width:' + Math.max(0, Math.min(100, g.progress)) + '%"></i></div><small class="n-entry__s">' + esc(t[0]) + ' · due ' + esc(day(g.due)) + ' · last check-in ' + (last ? esc(day(last.date)) : 'none yet') + '</small></div>' +
        (g.status !== 'done' ? sbtn('Check in<span class="sr"> on ' + esc(g.title) + '</span>', 'data-mact="goal" data-v="' + esc(g.id) + '"') : '') + '</li>';
    }), api.nEmpty('No goals yet', mgrName() + ' sets goals with you at the start of each half.')));
    var rev;
    if (!r || r.state !== 'in') rev = '<p class="psec__p muted">You are not part of the H2 2026 review.</p>';
    else if (r.self.state === 'submitted') rev = '<p class="psec__p">' + api.badge('Submitted', 'success') + ' <span class="muted">on ' + esc(day(r.self.at)) + '</span></p>' + P.QUESTIONS.map(function (q) { var a = strip(r.self.answers && r.self.answers[q.id]); return '<h3 class="psec__sub">' + esc(q.q) + '</h3><p class="psec__p">' + (a ? esc(a) : '<span class="muted">No answer</span>') + '</p>'; }).join('') + (r.self.overall ? '<p class="psec__p muted">You scored your half ' + esc(r.self.overall) + ', ' + esc(P.RATINGS[r.self.overall - 1][1].toLowerCase()) + '.</p>' : '');
    else rev = '<form data-mform="self" novalidate><p class="psec__p">Due ' + esc(day(cy.selfDue)) + (D.today > cy.selfDue ? ', ' + api.badge('Overdue', 'danger') : '') + '. ' + esc(mgrName()) + ' reads it before writing your review.</p><div class="n-form-grid">' +
      P.QUESTIONS.map(function (q) { return api.field(q.id, q.q, 'textarea', sv[q.id] || '', { required: !!q.required, error: e[q.id], rows: 3 }); }).join('') +
      api.field('overall', 'Overall, how did your half go?', 'select', sv.overall || '', { options: [['', 'Choose a score']].concat(P.RATINGS.map(function (x) { return [x[0], x[0] + ' · ' + x[1]]; })), error: e.overall }) +
      '</div><div class="n-form-foot"><button type="submit" class="n-btn n-btn--primary">Submit self review</button></div></form>';
    var rating = r && r.state === 'in' ? (P.ratingVisibleTo(v.id, v.id) ? '<p class="psec__p">Your final rating: <b>' + esc(P.finalRating(r) || 'not set') + '</b></p>' : '<p class="me-big">Your final rating is shared on ' + esc(day(cy.shareOn)) + '</p><p class="psec__p muted">After calibration (' + esc(day(cy.calStart)) + ' to ' + esc(day(cy.calEnd)) + '). Until then no one shows it to you here.</p>') : '';
    var one = S.nextOneOnOne(), oo = one ? plate(api, 'one', 'Next 1:1', '<p class="me-big">' + esc(day(one.next)) + ' with ' + esc(person(one.manager).name) + '</p><p class="psec__p muted">' + esc(one.cadence) + '</p><h3 class="psec__sub">Agenda</h3>' +
      list(one.agenda.map(function (a) { return row(esc(a.text), esc(a.owner)); }), '<p class="psec__p muted">Nothing on the agenda yet.</p>') + '<h3 class="psec__sub">Your actions</h3>' +
      list(one.actions.filter(function (a) { return a.owner === v.name && !a.done; }).map(function (a) { return row(esc(a.text), a.due ? 'Due ' + esc(day(a.due)) : ''); }), '<p class="psec__p muted">No open actions.</p>')) : '';
    return '<div class="cols"><div class="col-main me-stack">' + gl + plate(api, 'self', 'Self review, ' + cy.name, rev) + '</div><div class="col-side me-stack">' + (rating ? plate(api, 'rating', 'Rating', rating) : '') + oo + '</div></div>';
  }

  /* ---------- Documents ---------- */
  function docsTab(api) {
    var v = viewer(), sign = S.toSign(), asked = S.asked(), pol = S.policies();
    var a = plate(api, 'tosign', 'To sign', list(sign.map(function (d) {
      return '<li><button type="button" class="n-entry n-entry--2" data-go="me-documents-doc-' + esc(d.id) + '"><span class="n-entry__t">' + esc(d.title) + '<small class="n-entry__s">' + esc(d.category) + ' · from HR, ' + esc(day(d.date)) + ' · read it, then sign</small></span>' + api.badge('Waiting for you', 'warning') + '</button></li>';
    }), api.nEmpty('Nothing to sign', 'Letters HR sends for your signature show here.')));
    var up = plate(api, 'asked', 'HR asked for', list(asked.map(function (r) {
      var done = r.status !== 'Requested', sub = 'Asked ' + esc(day(r.createdAt)) + ' · due ' + esc(day(r.due)) + (r.uploadedAt && !done ? '<br>Uploaded ' + esc(day(r.uploadedAt)) + ', HR is checking it' : '');
      return row(esc(r.typeLabel), sub, done ? api.badge(r.status, r.status === 'Received' || r.status === 'Verified' ? 'success' : 'plain') : r.uploadedAt ? api.badge('With HR', 'info') : sbtn(api.icon('upload', 'ic--sm') + 'Record upload<span class="sr"> of your ' + esc(lc(r.typeLabel)) + '</span>', 'data-mact="upload" data-v="' + esc(r.id) + '"'));
    }), '<p class="psec__p muted">HR has not asked you for anything.</p>') + (asked.some(function (r) { return r.status === 'Requested' && !r.uploadedAt; }) ? '<p class="psec__p muted">Demo: this prototype has no file picker, so Record upload marks the file as sent and HR checks it.</p>' : ''));
    var po = plate(api, 'pol', 'Policies', list(pol.map(function (x) { return row(esc(x.name) + ' <span class="muted">' + esc(x.version) + '</span>', esc(x.summary), x.pending ? sbtn('Acknowledge<span class="sr"> the ' + esc(lc(x.name)) + '</span>', 'data-mact="ack" data-v="' + esc(x.id) + '"') : api.badge('Read', 'success')); }), ''));
    var mine = plate(api, 'mydocs', 'My documents', list(S.docs().map(function (d) { return row(esc(d.title), esc(d.category) + (d.date ? ' · ' + esc(day(d.date)) : ''), api.badge(d.status, /Signed|Verified|Valid/.test(d.status) ? 'success' : /Waiting|Needs|Requested/.test(d.status) ? 'warning' : /Expired|Missing|Rejected/.test(d.status) ? 'danger' : 'plain')); }), api.nEmpty('No documents', 'Your documents show here.')) + '<p class="psec__p muted">Files can’t be opened in this prototype.</p>');
    return '<div class="cols"><div class="col-main me-stack">' + a + mine + '</div><div class="col-side me-stack">' + up + po + '</div></div>';
  }

  /* a letter to read and sign, #me-documents-doc-<id>: the letter in the file viewer, then the read tick and Sign */
  function viewerFig(api, file, sub, pages) {
    var id = 'me-vw-' + api.uid;
    return '<figure class="n-viewer" data-file="' + esc(file) + '" data-state="ready" aria-labelledby="' + id + '"><div class="n-viewer__bar"><div class="n-viewer__file"><span class="n-file" aria-hidden="true">PDF</span><span><b id="' + id + '">' + esc(file) + '</b><small>' + esc(sub) + ' · ' + plural(pages.length, 'page') + '</small></span></div><div class="n-viewer__tools">' +
      '<span class="n-viewer__pages" role="group" aria-label="Pages"><button type="button" class="n-btn n-btn--ghost n-btn--icon" data-vw="prev" aria-label="Previous page">' + api.icon('chev-l', 'ic--sm') + '</button><span data-vw-page>Page 1 of ' + pages.length + '</span><button type="button" class="n-btn n-btn--ghost n-btn--icon" data-vw="next" aria-label="Next page">' + api.icon('chev-r', 'ic--sm') + '</button></span>' +
      '<span class="n-viewer__zoom" role="group" aria-label="Zoom"><button type="button" class="n-btn n-btn--ghost n-btn--icon" data-vw="out" aria-label="Zoom out">' + api.icon('minus', 'ic--sm') + '</button><span data-vw-zoom>100%</span><button type="button" class="n-btn n-btn--ghost n-btn--icon" data-vw="in" aria-label="Zoom in">' + api.icon('plus', 'ic--sm') + '</button></span></div></div>' +
      '<div class="n-viewer__stage" tabindex="0" role="region" aria-label="' + esc(file) + ', pages">' + pages.map(function (p) { return '<div class="n-viewer__sheet">' + p + '</div>'; }).join('') + '</div><p class="sr" aria-live="polite" data-vw-live></p></figure>';
  }
  function docPage(api, id) {
    var v = viewer(), d = X.byId(id), mine = d && d.person === v.id, e = api.ms.signErr || {};
    if (!mine) return '<section class="screen me" aria-label="Document">' + api.head('Document', null, { back: true }) + plate(api, 'nodoc', 'You can’t open this document', alert('danger', esc(d ? 'This document belongs to someone else.' : 'This letter is no longer here. HR may have withdrawn it.'), 'alert', api) + '<div class="me-actions">' + sbtn('Open your documents', 'data-go="me-documents"') + '</div>') + '</section>';
    var L = S.letter(id), w = X.waitingOn(d), toMe = d.status === 'Waiting for signature' && w && w.name === v.name, signed = d.signers.filter(function (s) { return s.name === v.name && s.status === 'signed'; })[0];
    var signs = d.signers.map(function (s, i) {
      var sid = 'me-sg-' + api.uid + '-' + i;
      if (s.status === 'signed') return NayaUI.esignBlock({ id: sid, name: s.name, role: s.role, state: 'signed', badge: ['Signed ' + day(s.at), 'success'] });
      return NayaUI.esignBlock({ id: sid, name: s.name, role: s.role, badge: [s === w && s.name === v.name ? 'Waiting for you' : 'Waiting', s === w ? 'warning' : 'plain'], html: s === w && s.name === v.name ? '<span class="n-hint">Sign below, after you read the letter.</span>' : s !== w ? '<span class="n-hint">Signs after ' + esc(w ? w.name : 'the earlier signer') + '.</span>' : '' });
    }).join('');
    var body;
    if (!L) body = plate(api, 'letter', d.title, alert('warning', '<b>Naya has no text for this letter.</b> ' + esc(S.NO_TEXT.replace(/^Naya has no text for this letter, so /, 'So ').replace(/^So you/, 'You')), 'alert', api) + '<div class="me-actions">' + askHr(api, 'I can’t read my ' + lc(d.title) + ' in Naya, so I can’t sign it. Can you send it again?', 'Ask HR') + '</div>');
    else {
      var p1 = window.NayaDocPage ? window.NayaDocPage(api, d) : '<article class="n-doc" aria-label="Page 1"><header class="n-doc__head"><div><h3>' + esc(d.title) + '</h3><p class="n-muted">' + esc(D.company.name) + ' · ' + esc(v.location) + '</p></div><div><b>' + esc(v.name) + '</b><p class="n-muted">' + esc(v.position) + '</p></div></header>' +
        (L.fields.length ? '<dl class="n-dl">' + L.fields.map(function (r) { return '<div><dt>' + esc(r[0]) + '</dt><dd>' + esc(r[1]) + '</dd></div>'; }).join('') + '</dl>' : '') + L.paras.map(function (t) { return '<p>' + esc(t) + '</p>'; }).join('') + '</article>';
      var p2 = '<article class="n-doc" aria-label="Page 2"><div><h4>Signatures</h4><p class="n-muted">Signers sign in order: ' + d.signers.map(function (s) { return esc(s.name); }).join(', then ') + '.</p></div><div class="n-doc__signs">' + signs + '</div><p class="n-doc__foot">Fictional document. Amounts use simplified rules.</p></article>';
      var form = signed ? alert('success', '<b>You signed this letter on ' + esc(day(signed.at)) + '.</b> HR has the signed copy. A signature can’t be undone; ask HR if something is wrong.', 'check', api)
        : !toMe ? alert('', esc(w ? 'This letter waits for ' + w.name + ' first. You can sign once they have.' : 'This letter is not waiting for a signature.'), 'clock', api)
        : '<form data-mform="sign" novalidate><p class="psec__p">Signing records your name, today’s date and that you read the letter. HR sees it straight away. A signature can’t be undone; ask HR if something is wrong.</p>' +
          '<label class="n-check"><input type="checkbox" name="attest"' + (api.ms.signTick ? ' checked' : '') + (e.attest ? ' aria-invalid="true" aria-describedby="me-at-e-' + api.uid + '"' : '') + '><span>I have read the ' + esc(lc(d.title)) + '<small>Signed as ' + esc(v.name) + '</small></span></label>' + (e.attest ? '<p class="n-error" id="me-at-e-' + api.uid + '">' + esc(e.attest) + '</p>' : '') + errText(e._) +
          '<div class="n-form-foot"><button type="submit" class="n-btn n-btn--primary">Sign the ' + esc(lc(d.title)) + '</button></div></form>';
      body = viewerFig(api, d.file || (v.name.replace(/\s+/g, '_') + '_' + d.title.replace(/[^A-Za-z0-9]+/g, '_') + '.pdf'), d.category + ' · from HR, ' + day(d.date), [p1, p2]) + plate(api, 'signit', signed ? 'Signed' : 'Sign', form);
    }
    return '<section class="screen me" aria-label="' + esc(d.title) + '">' + api.head(d.title, d.category + ' · from HR, ' + day(d.date), { back: true }) + '<div class="me-stack me-docpage">' + body + '</div></section>';
  }
  function docId(api, arg) { var a = arg != null ? String(arg) : api.st.route.split('-').slice(1).join('-'); return a.indexOf('documents-doc-') === 0 ? a.slice(14) : null; }

  /* ---------- Profile ---------- */
  function profileTab(api) {
    var ms = api.ms, v = viewer(), c = ms.ct || S.contactOf(), e = ms.ctErr || {}, mgr = v.managerId ? person(v.managerId) : null;
    var form = plate(api, 'contact', 'Contact details', '<form data-mform="contact" novalidate><div class="n-form-grid">' +
      api.field('phone', 'Phone', 'tel', c.phone, { required: true, error: e.phone, hint: 'Example: +91 98765 43210.', attrs: ' autocomplete="tel" inputmode="tel"' }) + api.field('personalEmail', 'Personal email', 'email', c.personalEmail, { error: e.personalEmail, attrs: ' autocomplete="email"' }) +
      api.field('addr1', 'Address 1', 'text', c.addr1, { required: true, error: e.addr1, attrs: ' autocomplete="address-line1"' }) + api.field('addr2', 'Address 2', 'text', c.addr2, { attrs: ' autocomplete="address-line2"' }) +
      api.field('city', 'City', 'text', c.city, { required: true, error: e.city }) + api.field('state', 'State', 'text', c.state, { required: true, error: e.state }) + api.field('pin', 'PIN code', 'text', c.pin, { required: true, error: e.pin, attrs: ' inputmode="numeric" autocomplete="postal-code"' }) +
      '</div><h3 class="psec__sub">Emergency contact</h3><div class="n-form-grid">' + api.field('emName', 'Full name', 'text', c.emName, { error: e.emName }) +
      api.field('emRelation', 'Relationship', 'select', c.emRelation, { options: ['Spouse', 'Parent', 'Sibling', 'Friend', 'Other'] }) + api.field('emPhone', 'Phone', 'tel', c.emPhone, { error: e.emPhone, attrs: ' inputmode="tel"' }) +
      '</div><div class="n-form-foot"><button type="submit" class="n-btn n-btn--primary">Save changes</button></div></form>');
    var job = plate(api, 'job', 'Job', kv([['Position', esc(v.position)], ['Department', esc(v.department)], ['Manager', mgr ? '<button type="button" class="linkbtn" data-go="person-' + esc(mgr.id) + '">' + esc(mgr.name) + '</button>' : 'No manager'], ['Location', esc(v.location)], ['Started on', esc(day(v.start))], ['Employee number', '<span class="n-mono">' + esc(v.empNo) + '</span>'], ['Work email', esc(v.email)]]) + '<div class="me-actions">' + askHr(api, 'I would like to change my job details: ', 'Ask HR to change this') + '</div>');
    var pay = plate(api, 'paydet', 'Pay details', kv([['PAN', '<span class="n-mono">' + esc(v.pan) + '</span>'], ['UAN', '<span class="n-mono">' + esc(v.uan) + '</span>'], ['Bank account', '<span class="n-mono">' + esc(v.bank) + '</span>'], ['Tax regime', esc(v.regime)]]) + '<p class="psec__p muted">Read only. Changes need a verified document.</p><div class="me-actions">' + askHr(api, 'I need to update my bank or tax details. What do you need from me?', 'Ask HR to change this') + '</div>');
    return '<div class="cols"><div class="col-main me-stack">' + form + '</div><div class="col-side me-stack">' + job + pay + '</div></div>';
  }

  /* ---------- Team (manager) ---------- */
  function teamTab(api) {
    var v = viewer(), reps = S.team(), leave = S.pendingForMe(), fixes = S.fixesForMe(), owed = S.reviewsOwed(), mon = S.mondayOf(D.today), wk = S.offBetween(v.id, mon, S.addDays(mon, 6));
    var inNow = reps.filter(function (p) { return A.dayOf(p.id, D.today).in; }).length;
    var top = kpis([['Direct reports', String(reps.length)], ['In today', String(inNow)], ['Off this week', String(wk.length)], ['To decide', String(leave.length + S.fixesToDecide().length)]]);
    var ap = plate(api, 'approve', 'Requests to decide', list(leave.map(function (r) {
      var c = D.leaveCheck({ person: r.person, type: r.type, start: r.start, end: r.end, halfStart: r.halfStart, halfEnd: r.halfEnd }), b = D.balancesOf(person(r.person))[r.type];
      return '<li class="n-entry n-entry--static me-dec">' + api.avatar(person(r.person), 'n-avatar--sm') + '<span class="n-entry__t">' + esc(person(r.person).name) + ' · ' + esc(typeName(r.type)) + '<small class="n-entry__s">' + esc(day(r.start)) + (r.end > r.start ? ' to ' + esc(day(r.end)) : '') + ' · ' + esc(plural(r.days, 'day')) + (b ? ' · ' + esc(plural(b.available, 'day')) + ' left after' : '') + (r.note ? '<br>“' + esc(r.note) + '”' : '') + '</small></span><span class="me-end">' +
        sbtn('Send back<span class="sr"> ' + esc(person(r.person).name) + '’s request</span>', 'data-mact="decide" data-v="leave|' + esc(r.id) + '|back"') + sbtn('Approve<span class="sr"> ' + esc(person(r.person).name) + '’s request</span>', 'data-mact="decide" data-v="leave|' + esc(r.id) + '|approve"') + '</span></li>';
    }).concat(fixes.map(function (r) {
      if (S.fixClosed(r)) return '<li class="n-entry n-entry--static me-dec">' + api.avatar(person(r.person), 'n-avatar--sm') + '<span class="n-entry__t">' + esc(person(r.person).name) + ' · attendance fix<small class="n-entry__s">' + esc(A.fmtDay(r.date)) + ' · ' + esc(A.changeText(r)) + '<br>November is closed for payroll, so this fix can’t be decided here. HR handles it.</small></span><span class="me-end">' + api.badge('Closed for payroll', 'plain') + '</span></li>';
      return '<li class="n-entry n-entry--static me-dec">' + api.avatar(person(r.person), 'n-avatar--sm') + '<span class="n-entry__t">' + esc(person(r.person).name) + ' · attendance fix<small class="n-entry__s">' + esc(A.fmtDay(r.date)) + ' · ' + esc(A.changeText(r)) + '<br>“' + esc(r.reason) + '”</small></span><span class="me-end">' +
        sbtn('Send back<span class="sr"> ' + esc(person(r.person).name) + '’s fix</span>', 'data-mact="decide" data-v="fix|' + esc(r.id) + '|back"') + sbtn('Approve<span class="sr"> ' + esc(person(r.person).name) + '’s fix</span>', 'data-mact="decide" data-v="fix|' + esc(r.id) + '|approve"') + '</span></li>';
    })), api.nEmpty('Nothing to decide', 'Time off and attendance fixes from your team show here.')));
    var rv = plate(api, 'owed', 'Reviews you owe', list(owed.map(function (r) { var p = person(r.person); return row(esc(p.name), (r.mgr.state === 'draft' ? 'Draft saved' : r.mgr.state === 'sentback' ? 'Sent back by HR' : 'Not started') + ' · due ' + esc(day(P.cycle.managerDue)), sbtn((r.mgr.state === 'draft' || r.mgr.state === 'sentback' ? 'Continue' : 'Write review') + '<span class="sr"> for ' + esc(p.name) + '</span>', 'data-go="me-review-' + esc(r.person) + '"')); }), '<p class="psec__p muted">All your reviews are in.</p>'));
    var hire = hiringPlates(api, true);
    var off = plate(api, 'offwk', 'Off this week', list(wk.map(function (r) { return who(api, r.person, esc(typeName(r.type)) + ' · ' + esc(day(r.start)) + (r.end > r.start ? ' to ' + esc(day(r.end)) : ''), api.badge(word(r.status), TONE[r.status])); }), '<p class="psec__p muted">Everyone is in this week.</p>'));
    var dir = plate(api, 'reps', 'Direct reports', list(reps.map(function (p) { var d = A.dayOf(p.id, D.today); return who(api, p.id, esc(p.position), api.badge(d.label, d.tone === 'success' ? 'success' : d.tone === 'danger' ? 'danger' : d.tone === 'warning' ? 'warning' : 'plain')); }), ''));
    return top + '<div class="cols"><div class="col-main me-stack">' + ap + hire + rv + '</div><div class="col-side me-stack">' + off + dir + '</div></div>';
  }

  /* offers waiting for the manager, interview scorecards owed, onboarding tasks the manager owns and Naya's welcome-kit question */
  function hiringPlates(api, team) {
    var offers = team ? S.offersForMe() : [], sc = S.scorecardsOwed(), tasks = team ? S.onboardTasks() : [], kit = team ? S.kitWaits() : [], out = '';
    if (team) out += plate(api, 'offers', 'Offers to approve', list(offers.map(function (o) {
      return '<li class="n-entry n-entry--static me-dec me-dec--plain"><span class="n-entry__t">' + esc(o.name) + ' · ' + esc(o.designation) + '<small class="n-entry__s">Joins ' + esc(day(o.joinDate)) + ' · CTC ' + (o.inBand ? 'inside' : 'outside') + ' the job’s approved band · made by ' + esc(o.madeBy) + '<br>You approve as ' + esc(lc(o.role)) + (o.next ? '; then ' + esc(o.next) : '; then HR sends the letter') + '</small></span><span class="me-end">' +
        sbtn('Send back<span class="sr"> ' + esc(o.name) + '’s offer</span>', 'data-mact="offer" data-v="' + esc(o.cid) + '|back"') + sbtn('Approve<span class="sr"> ' + esc(o.name) + '’s offer</span>', 'data-mact="offer" data-v="' + esc(o.cid) + '|approve"') + '</span></li>';
    }), '<p class="psec__p muted">No offers wait for you.</p>'), offers.length ? api.badge(String(offers.length), 'plain') : '');
    if (team || sc.length) out += plate(api, 'cards', 'Interview scorecards', list(sc.map(function (x) {
      return row(esc(x.name) + ' · ' + esc(x.round), esc(x.job) + ' · interviewed ' + esc(day(x.date)) + ' · ' + (x.late ? esc(plural(x.late, 'working day')) + ' late' : 'due ' + esc(day(x.due))), '<span class="me-end">' + (x.late ? api.badge('Late', 'danger') : '') + sbtn('Write scorecard<span class="sr"> for ' + esc(x.name) + '</span>', 'data-mact="score" data-v="' + esc(x.iv) + '"') + '</span>');
    }), '<p class="psec__p muted">You owe no scorecards.</p>'), sc.length ? api.badge(String(sc.length), 'plain') : '');
    if (team) out += plate(api, 'onb', 'New joiners', list(kit.map(function (k) {
      return row('Naya is waiting on you for ' + esc(k.name), 'Confirm the tools ' + esc(k.name.split(' ')[0]) + ' needs, so Naya can draft the accounts request. Starts ' + esc(day(k.start)) + '.', sbtn('Confirm tools<span class="sr"> for ' + esc(k.name) + '</span>', 'data-mact="kit" data-v="' + esc(k.jid) + '"'));
    }).concat(tasks.map(function (t) {
      var late = t.task.due < D.today;
      return row(esc(t.task.text), esc(t.joiner) + ' · starts ' + esc(day(t.start)) + ' · due ' + esc(day(t.task.due)), '<span class="me-end">' + (late ? api.badge('Overdue', 'danger') : '') + sbtn('Mark done<span class="sr">: ' + esc(t.task.text) + ' for ' + esc(t.joiner) + '</span>', 'data-mact="obtask" data-v="' + esc(t.jid) + '|' + esc(t.task.id) + '"') + '</span>');
    })), '<p class="psec__p muted">No onboarding tasks for you.</p>'), (tasks.length + kit.length) ? api.badge(String(tasks.length + kit.length), 'plain') : '');
    return out;
  }

  /* ---------- dialogs ---------- */
  function dialogFor(api) {
    var ms = api.ms, d = ms.dlg || {}, e = d.err || {};
    if (ms.dialog === 'goal') { var g = P.goal(d.id), last = g.checkins[g.checkins.length - 1], val = d.value != null ? d.value : g.progress;
      return api.dialog('Check in', '<form data-mform="goal" novalidate><div class="n-dialog__body"><p><b>' + esc(g.title) + '</b></p><div class="n-form-grid"><div class="n-slider" data-me-slider><label class="n-label" for="me-sl-' + api.uid + '">Progress</label><div class="n-slider__track"><span class="n-slider__bubble" aria-hidden="true"></span><input type="range" id="me-sl-' + api.uid + '" name="value" min="0" max="100" step="5" value="' + (+val) + '" aria-describedby="me-sl-h-' + api.uid + '"></div><div class="n-slider__ends" aria-hidden="true"><span>0%</span><span>100%</span></div><span class="n-hint" id="me-sl-h-' + api.uid + '">Last check-in ' + (last ? last.value + '% on ' + esc(day(last.date)) : 'none yet') + '. Steps of 5%.</span></div>' +
        api.field('note', 'What changed', 'textarea', d.note || '', { required: true, error: e.note, rows: 3 }) + '</div>' + errText(e._) + '</div>' + api.formFoot('Save check-in') + '</form>'); }
    if (ms.dialog === 'offer') { var o = S.offersForMe().filter(function (x) { return x.cid === d.cid; })[0]; if (!o) return gone(api, 'This offer isn’t waiting for you any more.'); var bk = d.action === 'back';
      return api.dialog((bk ? 'Send back ' : 'Approve ') + o.name.split(' ')[0] + '’s offer?', '<form data-mform="offer" novalidate><div class="n-dialog__body">' + kv([['Candidate', esc(o.name)], ['Role', esc(o.designation)], ['Joins', esc(day(o.joinDate))], ['Annual pay (CTC)', '<span class="n-mono">₹ •• •••••</span> <span class="muted">' + (o.inBand ? 'Inside' : 'Outside') + ' the job’s approved band. HR and Finance see the amount.</span>']]) +
        '<p>' + esc(bk ? 'The offer goes back to ' + o.madeBy + ' as a draft with your note. Nothing reaches ' + o.name + '.' : o.next ? 'You approve as ' + lc(o.role) + '. The offer goes to ' + o.next + ' next. Nothing reaches ' + o.name + ' yet.' : 'You approve as ' + lc(o.role) + '. The offer is fully approved and HR can send the letter.') + ' You can undo it right after.</p>' +
        (bk ? api.field('note', 'Note for ' + o.madeBy, 'textarea', d.note || '', { required: true, error: e.note, rows: 3 }) : '') + errText(e._) + '</div>' + api.formFoot(bk ? 'Send back' : 'Approve offer') + '</form>'); }
    if (ms.dialog === 'score') { var x = S.scorecardsOwed().filter(function (y) { return y.iv === d.id; })[0]; if (!x) return gone(api, 'This scorecard is no longer owed.'); var sv = d.vals || {};
      var opts = [['', 'Choose a score']].concat(D.hiring.scale.map(function (k) { return [String(k[0]), k[0] + ' · ' + k[1]]; }), [['na', 'Not applicable']]);
      return api.dialog('Scorecard for ' + x.name, '<form data-mform="score" novalidate><div class="n-dialog__body"><p>' + esc(x.round) + ' interview, ' + esc(day(x.date)) + ' · ' + esc(x.job) + '. HR and the hiring team see it as yours.</p><div class="n-form-grid">' +
        x.comps.map(function (k) { return api.field('c_' + k[0], k[1], 'select', sv['c_' + k[0]] || '', { options: opts, error: e[k[0]] }); }).join('') +
        api.field('rec', 'Recommendation', 'select', sv.rec || '', { options: [['', 'Choose']].concat(D.hiring.recs.map(function (r) { return [r[0], r[1]]; })), error: e.rec }) +
        api.field('note', 'Notes (optional)', 'textarea', sv.note || '', { rows: 3 }) + '</div>' + errText(e._) + '</div>' + api.formFoot('Submit scorecard') + '</form>', '', 'n-dialog--wide'); }
    if (ms.dialog === 'kit') { var k = S.kitWaits().filter(function (y) { return y.jid === d.id; })[0]; if (!k) return gone(api, 'Naya isn’t waiting on you for this any more.');
      return api.dialog('Confirm the tools for ' + k.name + '?', '<form data-mform="kit" novalidate><div class="n-dialog__body"><p>Naya drafts the accounts request for the IT desk with the standard tools for the role. ' + esc(k.name.split(' ')[0]) + ' starts ' + esc(day(k.start)) + '. Nothing is sent until HR reviews the drafts.</p>' + errText(e._) + '</div>' + api.formFoot('Confirm tools') + '</form>'); }
    if (ms.dialog === 'decide') { var isLeave = d.kind === 'leave', r = isLeave ? D.timeoff.requests.filter(function (x) { return x.id === d.id; })[0] : A.requestById(d.id); if (!r) return gone(api, 'This request is no longer here.'); var p = person(r.person), back = d.action === 'back';
      var what = isLeave ? typeName(r.type) + ', ' + day(r.start) + (r.end > r.start ? ' to ' + day(r.end) : '') + ', ' + plural(r.days, 'day') : 'Attendance fix for ' + A.fmtDay(r.date) + ': ' + A.changeText(r);
      var cons = back ? p.first + ' sees your note and can send a new request.' : isLeave ? 'The days come off ' + p.first + '’s balance and show on the team calendar.' : p.first + '’s ' + A.fmtDay(r.date) + ' changes in the timesheet HR uses for payroll.';
      return api.dialog((back ? 'Send back ' : 'Approve ') + p.first + '’s ' + (isLeave ? 'time off' : 'fix'), '<form data-mform="decide" novalidate><div class="n-dialog__body"><p><b>' + esc(p.name) + '</b><br>' + esc(what) + '</p><p>' + esc(cons) + ' You can undo it right after.</p>' +
        api.field('note', back ? 'Note for ' + p.first : 'Note (optional)', 'textarea', d.note || '', { required: back, error: e.note, rows: 2 }) + errText(e._) + '</div>' + api.formFoot(back ? 'Send back' : 'Approve') + '</form>'); }
    return '';
  }
  function gone(api, msg) { var ms = api.ms; ms.dialog = null; ms.dlg = null; setTimeout(function () { api.rerender(ms.from || '.title'); api.toast(msg); }, 0); return ''; }

  /* ---------- a direct report's review: the same page HR uses (window.NayaPerfReview), written as the manager ---------- */
  var REV = { base: 'me-review-' };
  function revId(api, arg) { var a = arg != null ? String(arg) : api.st.route.split('-').slice(1).join('-'); return a.indexOf('review-') === 0 ? a.slice(7) : null; }
  function reviewScreen(api, id) {
    var ok = P.canOpen(id), R = window.NayaPerfReview;
    if (ok.error || !R) return '<section class="screen me" aria-label="Review">' + api.head('Review', null, { back: true }) + plate(api, 'norev', 'You can’t open this review', alert('danger', esc(ok.error || 'Reviews are not available.'), 'alert', api) +
      '<div class="me-actions">' + (D.can('me.team') ? sbtn('Open your team', 'data-go="me-team"') : sbtn('Back to Home', 'data-go="me-home"')) + '</div>') + '</section>';
    return R.page(api, id, REV);
  }

  /* ---------- module ---------- */
  var PANELS = { home: homeTab, pay: payTab, timeoff: timeoffTab, attendance: attendanceTab, growth: growthTab, documents: docsTab, profile: profileTab, team: teamTab };
  var fresh = function () { return { type: 'casual', start: '2026-12-07', end: '2026-12-07', halfStart: false, halfEnd: false, note: '' }; };
  /* a refusal as a sentence: the data layer's message, else its error when that is a sentence, else a plain line for the code */
  var CODE_MSG = { locked: S.LOCKED, changed: 'It changed since, so nothing was undone.', task: 'HR handles this one in payroll.', decided: 'Someone already decided this.', unknown: 'This is no longer here.' };
  function why(r, fb) { if (!r) return fb || ''; if (r.error === 'locked') return S.LOCKED; if (r.message) return r.message; var e = r.error; return typeof e === 'string' && / /.test(e) ? e : CODE_MSG[e] || fb || 'That didn’t work. Nothing was changed.'; }
  function undoToast(api, msg, undo, after, sel) {
    api.toast(msg, 'Undo', function () { var u = undo(); if (u && u.error) { api.toast(why(u, CODE_MSG.changed)); return; } if (after) after(); api.rerender(sel); api.toast('Undone.'); });
  }
  window.NayaApp.register({
    id: 'me', label: 'My space', icon: 'home',
    keywords: 'me my self service home payslip pay balance leave time off attendance check in check out goals review documents sign profile address team approvals',
    state: function () { return { tab: 'home', slip: null, lv: fresh(), lvErr: null, fx: { date: '', fin: '', fout: '', reason: '' }, fxErr: null, ct: null, ctErr: null, sr: {}, srErr: null, dialog: null, dlg: null, from: null }; },
    title: function (api, arg) { var rid = revId(api, arg || ''); if (rid) { var rp = person(rid); return rp ? rp.name + ', review' : 'Review'; } var did = docId(api, arg || ''), dd = did && X.byId(did); if (did) return dd ? dd.title : 'Document'; var t = String(arg || '').split('-')[0], x = S.tabs().filter(function (y) { return y[0] === t; })[0], base = D.persona === 'hr' ? 'My space' : 'Home'; return x && t !== 'home' ? x[1] : base; },
    palette: function () { return S.tabs().filter(function (t) { return t[0] !== 'home'; }).map(function (t) { return { label: (D.persona === 'hr' ? 'My ' : 'My ') + t[1].toLowerCase(), kind: 'Page', icon: { pay: 'pay', timeoff: 'leave', attendance: 'clock', growth: 'target', documents: 'file', profile: 'user', team: 'people' }[t[0]] || 'home', group: 'My space', keywords: 'me my self ' + t[1], go: 'me-' + t[0] }; }); },
    render: function (api, arg) {
      var rid = revId(api, arg || ''); if (rid) return reviewScreen(api, rid);
      var did = docId(api, arg || ''); if (did) { api.ms.tab = 'documents'; if (api.ms.signFor !== did) { api.ms.signFor = did; api.ms.signErr = null; api.ms.signTick = false; } return docPage(api, did); }
      var ms = api.ms, t = String(arg || '').split('-')[0], tabs = S.tabs(), ids = tabs.map(function (x) { return x[0]; });
      if (ids.indexOf(t) > -1) { ms.tab = t; if (String(arg) !== t) api.route('me-' + t); }
      else { ms.tab = 'home'; if (t) api.route('me'); } /* an unknown sub-route (#me-xyz) shows Home, and the address says so */
      var v = viewer(), hr = D.persona === 'hr';
      var title = ms.tab === 'home' ? (hr ? 'My space' : 'Hi, ' + (v.first || v.name.split(' ')[0])) : tabs.filter(function (x) { return x[0] === ms.tab; })[0][1];
      var sub = ms.tab === 'home' ? v.position + ' · ' + v.department + ' · ' + day(D.today) : v.name + ' · ' + v.position;
      return '<section class="screen me" aria-label="' + esc(hr ? 'My space' : 'Home') + '">' + api.head(title, sub) + api.tabs('tab', tabs, ms.tab, (hr ? 'My space' : 'Home') + ' sections', 'me-tabs') + api.tabpanel('tab', ms.tab, PANELS[ms.tab](api)) + '</section>';
    },
    overlay: function (api) { var rid = revId(api); if (rid && window.NayaPerfReview && P.canOpen(rid).ok) { var o = NayaPerfReview.overlay(api, rid); if (o) return o; } return dialogFor(api); },
    closed: function (api) { if (window.NayaPerfReview) NayaPerfReview.closed(api); },
    after: function (api) {
      var ms = api.ms, v = viewer(), rid = revId(api);
      if (rid) { if (window.NayaPerfReview && P.canOpen(rid).ok) NayaPerfReview.after(api, rid, REV); return; }
      if (window.NayaViewer) api.root.querySelectorAll('.n-viewer').forEach(function (el) { NayaViewer(el); });
      if (ms.tab === 'attendance' && window.NayaChart) { var fig = api.root.querySelector('.me-heat'); if (fig) NayaChart.heat(fig, { values: heatValues(v.id), firstWeekday: 6 }); }
      var sl = api.root.querySelector('[data-me-slider]');
      if (sl) { var inp = sl.querySelector('input'), bub = sl.querySelector('.n-slider__bubble'), up = function () { bub.textContent = inp.value + '%'; sl.style.setProperty('--v', inp.value + '%'); }; up(); inp.addEventListener('input', up); }
    },
    act: function (api, name, v, el) {
      var ms = api.ms, me = viewer(), rid = revId(api);
      if (rid && window.NayaPerfReview && P.canOpen(rid).ok && NayaPerfReview.act(api, name, v, el, rid)) return;
      if (name === 'tab') { ms.tab = v; api.route('me-' + v); api.focusNext(); api.rerender('[data-mact="tab"][role="tab"][data-v="' + v + '"]'); return; }
      if (name === 'slip') { ms.slip = v; api.rerender('[data-mact="slip"][data-v="' + v + '"]'); return; }
      if (name === 'askhr') { api.st.chatDraft = v; api.go('chat'); var i = api.root.querySelector('.n-composer input'); if (i) { i.value = v; i.focus(); } return; }
      if (name === 'clock') {
        var r = v === 'in' ? A.clockIn(me.id) : A.clockOut(me.id);
        if (r.error) { api.toast(why(r)); return; }
        api.rerender('[data-mact="tab"][data-v="attendance"]'); api.toast(v === 'in' ? 'Checked in at ' + r.at + '.' : 'Checked out at ' + r.at + '. ' + A.hoursText(r.day.mins) + ' today.'); return;
      }
      if (name === 'cancelleave') {
        var c = S.cancelLeave(me.id, v); if (c.error) { api.toast(why(c)); return; }
        api.rerender('[data-me-sum]'); undoToast(api, 'Cancelled your ' + typeName(c.request.type).toLowerCase() + ' request.', c.undo, null, '[data-mact="cancelleave"][data-v="' + v + '"]'); return;
      }
      if (name === 'offer') { var op = v.split('|'); ms.dialog = 'offer'; ms.dlg = { cid: op[0], action: op[1], note: '', err: {} }; ms.from = '[data-mact="offer"][data-v="' + v + '"]'; api.focusNext(); api.render(); return; }
      if (name === 'score') { ms.dialog = 'score'; ms.dlg = { id: v, err: {} }; ms.from = '[data-mact="score"][data-v="' + v + '"]'; api.focusNext(); api.render(); return; }
      if (name === 'kit') { ms.dialog = 'kit'; ms.dlg = { id: v, err: {} }; ms.from = '[data-mact="kit"][data-v="' + v + '"]'; api.focusNext(); api.render(); return; }
      if (name === 'obtask') {
        var tp = v.split('|'), tk = S.setOnboardTask(tp[0], tp[1], true); if (tk.error) { api.toast(why(tk)); return; }
        api.rerender('[aria-labelledby^="me-onb"] h2, [data-mact="tab"][data-v="team"]'); undoToast(api, 'Done: ' + tk.task.text + ' for ' + tk.joiner.name + '. HR sees it ticked.', tk.undo, null, '[data-mact="obtask"][data-v="' + v + '"]'); return;
      }
      if (name === 'goal') { ms.dialog = 'goal'; ms.dlg = { id: v, err: {} }; ms.from = '[data-mact="goal"][data-v="' + v + '"]'; api.focusNext(); api.render(); return; }
      if (name === 'decide') { var p = v.split('|'); ms.dialog = 'decide'; ms.dlg = { kind: p[0], id: p[1], action: p[2], note: '', err: {} }; ms.from = '[data-mact="tab"][data-v="team"]'; api.focusNext(); api.render(); return; }
      if (name === 'upload') {
        var u = S.recordUpload(me.id, v); if (u.error) { api.toast(why(u)); return; }
        api.rerender('[data-mact="tab"][data-v="documents"]'); undoToast(api, 'Recorded your ' + lc(u.request.typeLabel) + '. HR checks it next.', u.undo, null, '[data-mact="upload"][data-v="' + v + '"]'); return;
      }
      if (name === 'ack') {
        var k = S.ackPolicy(me.id, v); if (k.error) { api.toast(why(k)); return; }
        api.rerender('[data-mact="tab"][data-v="documents"]'); undoToast(api, 'Acknowledged the ' + lc(k.policy.name) + '.', k.undo, null, '[data-mact="ack"][data-v="' + v + '"]'); return;
      }
    },
    submit: function (api, name, f) {
      var ms = api.ms, me = viewer(), o = vals(f), rid = revId(api);
      if (rid && window.NayaPerfReview && P.canOpen(rid).ok && NayaPerfReview.submit(api, name, f, rid)) return;
      if (name === 'leave') {
        ms.lv = { type: o.type, start: o.start, end: o.end, halfStart: !!o.halfStart, halfEnd: o.end && o.end !== o.start ? !!o.halfEnd : false, note: o.note || '' };
        var r = S.requestLeave(me.id, ms.lv);
        if (r.error && !r.errors) { api.toast(why(r)); return; }
        if (r.errors) { ms.lvErr = r.errors; api.rerender('[data-mform="leave"] [aria-invalid="true"], [data-mform="leave"] [type="submit"]'); api.toast('Fix the highlighted fields.'); return; }
        ms.lvErr = null; ms.lv = fresh(); api.rerender('[data-mact="cancelleave"][data-v="' + r.request.id + '"]');
        api.toast('Request sent to ' + r.approver + '. It is pending until they decide.'); return;
      }
      if (name === 'fix') {
        ms.fx = { date: o.date, fin: o.fin, fout: o.fout, reason: o.reason }; var ch = {}; if (o.fin) ch['in'] = o.fin; if (o.fout) ch.out = o.fout;
        var x = A.requestFix(me.id, o.date, ch, o.reason);
        if (x.error) { var e = {}, key = x.error === 'reason' ? 'reason' : x.error === 'time' ? (x.field === 'out' ? 'fout' : 'fin') : x.error === 'order' ? 'fout' : x.error === 'empty' ? 'fin' : x.error === 'duplicate' || x.error === 'day' || x.error === 'future' ? 'date' : '_'; e[key] = x.message || FIX_ERR[x.error] || why(x); ms.fxErr = e; api.rerender(key === '_' ? '[data-mform="fix"] [type="submit"]' : '[aria-invalid="true"]'); return; }
        ms.fxErr = null; ms.fx = { date: '', fin: '', fout: '', reason: '' }; api.rerender('[data-mact="tab"][data-v="attendance"]');
        api.toast('Fix for ' + A.fmtDay(x.request.date) + ' sent to ' + mgrName() + '.'); return;
      }
      if (name === 'self') {
        ms.sr = { q1: o.q1, q2: o.q2, q3: o.q3, overall: o.overall };
        var s = S.submitSelf(me.id, { answers: { q1: o.q1, q2: o.q2, q3: o.q3 }, overall: o.overall });
        if (s.errors) { ms.srErr = s.errors; api.rerender('[aria-invalid="true"]'); return; }
        if (s.error) { api.toast(why(s)); return; }
        ms.srErr = null; ms.sr = {}; api.rerender('[data-mact="tab"][data-v="growth"]');
        undoToast(api, 'Self review sent to ' + mgrName() + '.', s.undo, function () { ms.sr = { q1: o.q1, q2: o.q2, q3: o.q3, overall: o.overall }; }, '[data-mform="self"] textarea'); return;
      }
      if (name === 'contact') {
        var cv = { phone: o.phone, personalEmail: o.personalEmail, addr1: o.addr1, addr2: o.addr2, city: o.city, state: o.state, pin: o.pin, emName: o.emName, emRelation: o.emRelation, emPhone: o.emPhone };
        var c = S.saveContact(me.id, cv);
        if (c.error && !c.errors) { api.toast(why(c)); return; }
        if (c.errors) { ms.ct = cv; ms.ctErr = c.errors; api.rerender('[aria-invalid="true"]'); api.toast('Fix the highlighted fields.'); return; }
        ms.ct = null; ms.ctErr = null; api.rerender('[data-mform="contact"] [type="submit"]');
        if (!c.changed.length) { api.toast('No changes to save.'); return; }
        undoToast(api, 'Saved: ' + c.changed.join(', ').toLowerCase() + '. HR sees the change.', c.undo, null, '[data-mform="contact"] [type="submit"]'); return;
      }
      if (name === 'sign') {
        var sid = docId(api); ms.signTick = !!o.attest;
        if (!o.attest) { ms.signErr = { attest: 'Tick the box to confirm you read the letter.' }; api.rerender('[name="attest"]'); return; }
        var g = S.sign(me.id, sid, true); if (g.error) { ms.signErr = { _: why(g) }; api.rerender('[data-mform="sign"] [type="submit"]'); return; }
        ms.signErr = null; ms.signTick = false; api.rerender('.title'); api.toast('Signed. HR sees the signed ' + lc(g.doc.title) + ' now.'); return;
      }
      if (name === 'goal') {
        var gd = ms.dlg, k = P.checkIn(gd.id, o.value, o.note, me.name);
        if (k.errors || k.error) { gd.value = o.value; gd.note = o.note; gd.err = k.errors || { _: why(k) }; api.rerender('[aria-invalid="true"], .n-dialog h2'); return; }
        var from = ms.from; ms.dialog = null; ms.dlg = null; api.rerender(from); undoToast(api, 'Check-in saved at ' + o.value + '%.', k.undo, null, from); return;
      }
      if (name === 'offer') {
        var od = ms.dlg, oname = (D.hiring.cand[od.cid] || {}).name, ores = od.action === 'back' ? S.sendBackOffer(od.cid, o.note) : S.approveOffer(od.cid);
        if (ores.errors || ores.error) { od.note = o.note; od.err = ores.errors || { _: why(ores) }; api.rerender('[aria-invalid="true"], .n-dialog .n-error, .n-dialog h2'); return; }
        ms.dialog = null; ms.dlg = null; api.rerender('[aria-labelledby^="me-offers"] h2');
        undoToast(api, od.action === 'back' ? 'Sent ' + oname + '’s offer back with your note.' : ores.done ? 'Approved ' + oname + '’s offer. HR can send the letter.' : 'Approved ' + oname + '’s offer. It goes to the next approver.', ores.undo, null, '[aria-labelledby^="me-offers"] h2'); return;
      }
      if (name === 'score') {
        var sd = ms.dlg, sx = S.scorecardsOwed().filter(function (y) { return y.iv === sd.id; })[0]; if (!sx) { ms.dialog = null; api.rerender('.title'); api.toast('This scorecard is no longer owed.'); return; }
        var rt = {}; sx.comps.forEach(function (k) { var val = o['c_' + k[0]]; if (val === 'na') rt[k[0]] = null; else if (val) rt[k[0]] = +val; });
        var sres = S.submitScorecard(sd.id, { ratings: rt, rec: o.rec, note: o.note });
        if (sres.error) { sd.vals = o; sd.err = sres.errors ? Object.assign({ _: sres.error }, sres.errors) : { _: why(sres) }; api.rerender('[aria-invalid="true"], .n-dialog .n-error, .n-dialog h2'); return; }
        ms.dialog = null; ms.dlg = null; api.rerender('[aria-labelledby^="me-cards"] h2');
        undoToast(api, 'Scorecard for ' + sx.name + ' submitted. The hiring team sees it now.', sres.undo, null, '[aria-labelledby^="me-cards"] h2'); return;
      }
      if (name === 'kit') {
        var kd = ms.dlg, kres = S.answerKit(kd.id);
        if (kres.error) { kd.err = { _: why(kres) }; api.rerender('.n-dialog .n-error, .n-dialog h2'); return; }
        ms.dialog = null; ms.dlg = null; api.rerender('[aria-labelledby^="me-onb"] h2'); api.toast('Confirmed. Naya goes on with ' + kres.joiner.name.split(' ')[0] + '’s welcome kit; HR reviews the drafts.'); return;
      }
      if (name === 'decide') {
        var dd = ms.dlg, res = dd.kind === 'leave' ? S.decideLeave(dd.id, dd.action, o.note, me.name) : A.decide(dd.id, dd.action, o.note, me.name);
        if (res.errors || res.error) { dd.note = o.note; dd.err = res.errors || (res.error === 'note' ? { note: 'Say what should change. They see this note.' } : { _: why(res, res.error === 'day' ? 'This day can’t be changed, so the fix can’t be approved. Send it back with a note.' : '') }); api.rerender('[aria-invalid="true"], .n-dialog h2'); return; }
        var pn2 = person(res.request.person).first; ms.dialog = null; ms.dlg = null; api.rerender('[data-mact="tab"][data-v="team"]');
        var un = dd.kind === 'leave' ? res.undo : function () { return A.undoDecide(res.snap); };
        undoToast(api, (dd.action === 'approve' ? 'Approved ' : 'Sent back ') + pn2 + '’s ' + (dd.kind === 'leave' ? 'time off.' : 'attendance fix.'), un, null, '[data-mact="tab"][data-v="team"]'); return;
      }
    },
    change: function (api, name, el) { if (name === 'leave') live(api, el.closest ? el.closest('form') || el : el); },
    input: function (api, name, el) { if (name === 'leave') live(api, el.closest ? el.closest('form') || el : el); }
  });
  function live(api, f) {
    if (!f || !f.elements) return;
    var o = vals(f), one = !o.end || o.end === o.start; api.ms.lv = { type: o.type, start: o.start, end: o.end, halfStart: !!o.halfStart, halfEnd: one ? false : !!o.halfEnd, note: o.note || '' };
    var box = f.querySelector('[data-me-sum]'), he = f.querySelector('[data-me-halfend]'), hl = f.elements.halfStart && f.querySelector('label[for="' + f.elements.halfStart.id + '"]');
    if (he) he.hidden = one; if (hl) hl.textContent = one ? 'Half day' : 'First day is a half day'; if (box) box.innerHTML = leaveSummary(api);
  }
})();
