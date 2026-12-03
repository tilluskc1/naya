/* Naya module screen: attendance. Registers with NayaApp.register; loads after app/screens.js.
   Tabs: Today, Timesheets, Regularisation, Shifts, Reports, Policy (#attendance-<tab>). Data and rules live in D.att (attendance.data.js). */
(function () {
  'use strict';
  var D = window.NayaData, A = D.att;
  var esc = function (v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var TABS = [['today', 'Today'], ['timesheets', 'Timesheets'], ['regularisation', 'Regularisation'], ['shifts', 'Shifts'], ['reports', 'Reports'], ['policy', 'Policy']];
  var TAB_IDS = TABS.map(function (t) { return t[0]; });
  var MONTH_FIRST = '2026-11-02';
  var person = function (id) { return D.person[id]; };
  var first = function (id) { var p = person(id); return p ? (p.first || p.name.split(' ')[0]) : id; };
  var fmt = A.fmtDay;
  var plural = function (n, one, many) { return n + ' ' + (n === 1 ? one : many || one + 's'); };
  var tone = function (t) { return t ? ' n-badge--' + t : ''; };
  var badge = function (text, t) { return '<span class="n-badge' + tone(t) + '">' + esc(text) + '</span>'; };
  var dateOf = function (at) { return String(at || '').split(',')[0]; };
  var timesText = function (d) { return d.in ? d.in + ' to ' + (d.out || (d.open ? 'now' : 'none')) : ''; };

  /* ---------- small view parts ---------- */
  function tile(label, value, sub) {
    return '<div class="n-kpi"><dt class="n-kpi__label">' + esc(label) + '</dt><dd class="n-kpi__value">' + esc(value) + '</dd>' + (sub ? '<dd class="n-kpi__delta">' + esc(sub) + '</dd>' : '') + '</div>';
  }
  function kpis(items) { return '<dl class="n-kpis">' + items.join('') + '</dl>'; }
  function plate(api, id, title, inner, extra) {
    return '<section class="n-plate psec" aria-labelledby="att-' + id + '-' + api.uid + '"><div class="psec__top"><h2 class="psec__h" id="att-' + id + '-' + api.uid + '">' + esc(title) + '</h2>' + (extra || '') + '</div>' + inner + '</section>';
  }
  function who(api, pid, sub, right) {
    var p = person(pid);
    return '<li><button type="button" class="n-entry" data-go="person-' + esc(pid) + '">' + api.avatar(p, 'n-avatar--sm') + '<span class="n-entry__t">' + esc(p.name) + (sub ? '<small class="n-entry__s">' + sub + '</small>' : '') + '</span>' + (right || '<span></span>') + '</button></li>';
  }
  function control(label, inner, id) { return '<div class="n-field">' + (id ? '<label class="n-label" for="' + id + '">' : '<span class="n-label">') + esc(label) + (id ? '</label>' : '</span>') + inner + '</div>'; }
  function select(api, name, id, opts, cur, mchange, label) {
    return '<span class="n-select"><select class="n-input" id="' + id + '" name="' + name + '"' + (mchange ? ' data-mchange="' + mchange + '"' : '') + (label ? ' aria-label="' + esc(label) + '"' : '') + '>' +
      opts.map(function (o) { return '<option value="' + esc(o[0]) + '"' + (String(o[0]) === String(cur) ? ' selected' : '') + '>' + esc(o[1]) + '</option>'; }).join('') + '</select>' + api.icon('down', 'ic--sm') + '</span>';
  }
  function locked(api) { return A.isLocked() ? '<div class="n-alert n-alert--warning" role="status">' + api.icon('lock', 'ic--sm') + '<div><b>November is read-only.</b> ' + esc(A.lockedReason) + '</div></div>' : ''; }
  function stepBtns(api, act, prevLabel, nextLabel, prevOff, nextOff) {
    return '<button type="button" class="n-btn n-btn--secondary n-btn--icon" data-mact="' + act + '" data-v="prev" aria-label="' + esc(prevLabel) + '"' + (prevOff ? ' disabled' : '') + '>' + api.icon('chev-l') + '</button>' +
      '<button type="button" class="n-btn n-btn--secondary n-btn--icon" data-mact="' + act + '" data-v="next" aria-label="' + esc(nextLabel) + '"' + (nextOff ? ' disabled' : '') + '>' + api.icon('chev-r') + '</button>';
  }
  function dlgBody(inner) { return '<div class="n-dialog__body">' + inner + '</div>'; }
  function cancelFoot(primary) { return '<div class="n-dialog__foot"><button type="button" class="n-btn n-btn--secondary" data-mact="dclose">Cancel</button>' + primary + '</div>'; }
  function openDialog(api, name, dlg, from) { var ms = api.ms; ms.dialog = name; ms.dlg = dlg || {}; ms.from = from || null; api.focusNext(); api.render(); }
  function closeDialog(api, sel) { var ms = api.ms; ms.dialog = null; ms.dlg = null; api.rerender(sel || ms.from); ms.from = null; }
  function isWorkingDay(k) { return !A.isNoWorkDay(k); }
  function stepDay(k, dir) { var x = k; for (var i = 0; i < 10; i++) { x = A.addDays(x, dir); if (x < '2026-11-01' || x > '2026-11-30') return k; if (D.isWorkday(x) && isWorkingDay(x)) return x; } return k; }

  /* ================= Today ================= */
  function dayBar(api) {
    var ms = api.ms, k = ms.day, lastMiss = A.missingCheckouts().map(function (m) { return m.date; }).sort()[0] || '2026-11-20';
    var presets = [['today', 'Today', D.today], ['miss', fmt(lastMiss), lastMiss], ['start', 'First working day', MONTH_FIRST]];
    return '<div class="att-bar">' +
      '<div class="att-bar__nav">' + '<button type="button" class="n-btn n-btn--secondary n-btn--icon" data-mact="day" data-v="prev" aria-label="Previous working day"' + (stepDay(k, -1) === k ? ' disabled' : '') + '>' + api.icon('chev-l') + '</button>' +
      '<h2 class="att-bar__t" aria-live="polite">' + esc(fmt(k)) + (k === D.today ? ' <span>Today</span>' : '') + '</h2>' +
      '<button type="button" class="n-btn n-btn--secondary n-btn--icon" data-mact="day" data-v="next" aria-label="Next working day"' + (stepDay(k, 1) === k ? ' disabled' : '') + '>' + api.icon('chev-r') + '</button></div>' +
      '<div class="n-presets" role="group" aria-label="Quick days">' + presets.map(function (x) { return '<button type="button" class="n-filter" data-mact="day" data-v="' + x[2] + '" aria-pressed="' + (k === x[2]) + '">' + esc(x[1]) + '</button>'; }).join('') + '</div>' +
      '<label class="att-bar__pick"><span class="sr">Pick a day in November</span><input type="date" class="n-input" value="' + esc(k) + '" min="2026-11-01" max="2026-11-30" data-mchange="dayinput"></label></div>';
  }
  function nudgeCard(api) {
    var ms = api.ms, open = A.missingCheckouts().filter(function (m) { return m.open; });
    if (!open.length) return '';
    var d = open[0].date, names = open.map(function (m) { return first(m.person); });
    var dec = open.map(function (m) { return m.decision; }).filter(Boolean);
    ms.nudgeCfg = { from: 'Naya noticed', title: plural(open.length, 'missing check-out') + ' on ' + fmt(d) + ' ' + (open.length === 1 ? 'blocks' : 'block') + ' the November run',
      facts: [['Who', names.join(' and ')]], due: (D.task[open[0].task] || {}).due || 'Tue 24 Nov, 12 pm', consequence: open.map(function (m) { var o = D.optionsOf(m.task).filter(function (x) { return x.id === 'present'; })[0]; return first(m.person) + ' is ' + (o && /leave/i.test(o.label) ? 'paid for the day as the leave already booked' : 'paid as present'); }).join('; ') + (dec.length ? '' : ', unless Neha says otherwise'),
      action: 'Open the tasks', laterText: 'Hidden until tomorrow, 9 am.', state: ms.nudgeLater ? 'later' : 'open' };
    return '<section class="att-nudge" data-att-nudge></section>';
  }
  function todayTab(api) {
    var ms = api.ms, k = ms.day, future = k > D.today, S = A.summary(k), none = A.isNoWorkDay(k), body = '';
    var bar = dayBar(api);
    if (none) return bar + api.nEmpty('Nobody is expected on ' + fmt(k), 'It is a weekend or a holiday for everyone. Pick a working day.') + nudgeCard(api);
    var tiles = future ? kpis([tile('Expected in', S.expected - S.leave, 'of ' + S.expected + ' people'), tile('On approved leave', S.leave, S.leave ? 'Time off is approved' : 'Nobody yet'), tile('Check-ins', 'None yet', 'They appear on the day')])
      : kpis([tile('Present', S.present, S.rate == null ? '' : S.rate + '% of those expected'), tile('Work from home', S.wfh + S.onsite, S.onsite ? S.onsite + ' at a client site' : 'Working remotely'), tile('On leave', S.leave, 'Approved time off'), tile('Late', S.late, 'After the ' + A.policy.grace + ' minute grace'),
        k === D.today ? tile('Not checked in yet', S.notYet, S.notYet ? 'No leave on file' : 'Everyone is accounted for') : tile('Missing check-out', S.missing, S.missing ? plural(S.open, 'open payroll task') : 'None')]);
    var out = A.outOn(k), remote = A.remoteOn(k), late = A.lateOn(k), offices = A.byOffice(k);
    var entries = function (list) { return '<ul class="n-entries">' + list.map(function (o) { return who(api, o.person, esc(o.office) + (o.note ? ' · ' + esc(o.note) : ''), badge(o.label, o.tone)); }).join('') + '</ul>'; };
    var nOf = function (st) { return out.filter(function (o) { return st.indexOf(o.status) > -1; }).length; };
    var outParts = [[nOf(['leave']), 'on leave'], [nOf(['holiday']), 'on a holiday at their office'], [nOf(['absent', 'nopunch']), 'absent']].filter(function (x) { return x[0]; }).map(function (x) { return x[0] + ' ' + x[1]; });
    var outList = out.length ? '<p class="psec__p muted">' + esc(outParts.join(' · ')) + '</p>' + entries(out) : api.nEmpty('Nobody is out', future ? 'No leave or office holiday on file for this day.' : 'Nobody is on leave, on an office holiday or absent.');
    var remoteList = remote.length ? entries(remote) : api.nEmpty('Nobody is working remotely', 'Everyone who checked in is at their office.');
    var notIn = k === D.today ? A.notInOn(k) : [], miss = k < D.today ? A.missingOn(k) : [];
    var notInPlate = k === D.today ? plate(api, 'notin', 'Not checked in yet', notIn.length ? entries(notIn) : api.nEmpty('Everyone is accounted for', 'Everyone expected has checked in or is on leave.')) : '';
    var missPlate = k < D.today && miss.length ? plate(api, 'missing', 'Missing check-out', entries(miss)) : '';
    var lateList = late.length ? '<ul class="n-entries">' + late.slice(0, 8).map(function (l) { return who(api, l.person, esc(l.office) + ' · in ' + esc(l.in) + ', starts ' + esc(l.sched), badge(l.late + ' min late', 'warning')); }).join('') + '</ul>' + (late.length > 8 ? '<p class="psec__sub">and ' + (late.length - 8) + ' more. Open Reports for the full month.</p>' : '') : api.nEmpty('No late arrivals', 'Everyone checked in within the grace period.');
    var off = '<dl class="n-dl">' + offices.map(function (o) { return '<div><dt>' + esc(o.office) + '</dt><dd>' + (future ? o.expected - o.leave + ' expected' : o.present + ' in, ' + o.wfh + ' remote' + (o.leave ? ', ' + o.leave + ' on leave' : '') + (o.notYet ? ', ' + o.notYet + (k === D.today ? ' not checked in' : ' absent') : '')) + '</dd></div>'; }).join('') + '</dl>';
    var c = A.counts();
    var queue = '<dl class="n-dl"><div><dt>Regularisation requests waiting for you</dt><dd>' + c.pending + '</dd></div><div><dt>Waiting on a payroll task</dt><dd>' + c.waitingOnTask + '</dd></div></dl><div class="n-agent-acts"><button type="button" class="n-btn n-btn--secondary" data-mact="tab" data-v="regularisation">Open requests</button></div>';
    body = tiles + nudgeCard(api) + '<div class="cols"><div class="col-main">' + (future ? '' : plate(api, 'late', 'Late arrivals', lateList)) + plate(api, 'out', future ? 'Out on ' + fmt(k) : 'Who is out', outList) + notInPlate + missPlate + (future ? '' : plate(api, 'remote', 'Work from home', remoteList)) + '</div>' +
      '<div class="col-side">' + plate(api, 'office', 'By office', off) + plate(api, 'queue', 'Needs a decision', queue) + '</div></div>';
    return bar + body;
  }

  /* ================= Timesheets ================= */
  function peopleOfScope(ms) {
    if (ms.tsScope === 'person') return person(ms.tsPerson) ? [ms.tsPerson] : [];
    return D.people.filter(function (p) { return ms.tsTeam === 'all' || p.department === ms.tsTeam; }).map(function (p) { return p.id; });
  }
  function dayCell(d) {
    var times = d.in ? esc(d.in) + ' to ' + esc(d.out || (d.open ? 'now' : '')) : '';
    if (d.status === 'weekend' || d.status === 'holiday' || d.status === 'notjoined' || d.status === 'scheduled') return '<span class="att-cell"><span class="att-cell__s">' + esc(d.status === 'holiday' ? 'Holiday' : d.label) + '</span></span>';
    var lbl = d.status === 'leave' ? d.leaveType : d.label;
    return '<span class="att-cell"><span class="n-badge' + tone(d.tone) + '">' + esc(lbl) + '</span>' + (times ? '<span class="att-cell__t">' + times + '</span>' : '') + (d.mins ? '<span class="att-cell__h">' + esc(A.hoursText(d.mins)) + (d.ot ? ' · +' + esc(A.hoursText(d.ot)) : '') + '</span>' : '') +
      (d.status === 'missing' && d.leaveType ? '<span class="att-cell__h">Leave day</span>' : '') + '</span>';
  }
  function csvDay(d) { return (d.status === 'leave' ? d.leaveType : d.label) + (d.in ? ' ' + d.in + '-' + (d.out || '') : ''); }
  function tsTable(api, ids, week) {
    var days = []; for (var i = 0; i < 7; i++) days.push(A.addDays(week, i));
    var rows = ids.map(function (pid) { var w = A.weekOf(pid, week); return { id: pid, person: pid, w: w }; });
    var canEdit = !A.isLocked();
    var cols = [{ k: 'name', label: 'Person', fixed: true, get: function (r) { return person(r.person).name; }, fmt: function (r) { return '<button type="button" class="n-tb__person" data-go="person-' + esc(r.person) + '">' + api.avatar(person(r.person), 'n-avatar--sm') + '<span>' + esc(person(r.person).name) + '</span></button>'; } }];
    days.forEach(function (k, i) {
      var editable = canEdit && rows.some(function (r) { return r.w.days[i].editable; });
      cols.push({ k: 'd' + i, label: fmt(k), get: function (r) { var d = r.w.days[i]; return d.in ? d.in + '-' + (d.out || '') : ''; }, csv: function (r) { return csvDay(r.w.days[i]); }, find: function (r) { return csvDay(r.w.days[i]); }, fmt: function (r) { return dayCell(r.w.days[i]); },
        edit: editable ? { type: 'text', can: function (r) { return r.w.days[i].editable; }, why: function (r) { return 'Nothing to correct: ' + whyFixed(r.w.days[i]) + ' for ' + first(r.person); } } : undefined });
    });
    cols.push({ k: 'hours', label: 'Hours', num: true, get: function (r) { return r.w.hours; }, fmt: function (r) { return esc(A.hoursText(r.w.mins)); }, csv: function (r) { return r.w.hours; } });
    cols.push({ k: 'ot', label: 'Overtime', num: true, get: function (r) { return r.w.overtime; }, fmt: function (r) { return r.w.otMins ? esc(A.hoursText(r.w.otMins)) : 'None'; }, csv: function (r) { return r.w.overtime; } });
    cols.push({ k: 'att', label: 'Days attended', num: true, hidden: true, get: function (r) { return r.w.attended; }, fmt: function (r) { return esc(r.w.attended + ' of ' + r.w.expected); }, csv: function (r) { return r.w.attended + ' of ' + r.w.expected; } });
    return api.table('attendance-ts', { label: 'Timesheets, ' + fmt(week) + ' week', rowHeader: true, size: 25, rows: rows, rowId: function (r) { return r.id; }, cols: cols, empty: 'No one matches. Pick a person or a team above.' });
  }
  function logList(api, ids, week) {
    var list = A.logFor(ids, week);
    if (!list.length) return api.nEmpty('No corrections this week', 'When you correct a check-in or check-out, it is logged here with the reason.');
    return '<ul class="n-list">' + list.map(function (e) {
      var p = person(e.person), line = e.kind === 'correction' ? 'Corrected by ' + e.by + ', ' + dateOf(e.at) + ': ' + e.reason : 'Fixed by request ' + e.req + ', approved by ' + e.by + ', ' + dateOf(e.at) + ': ' + e.reason;
      var chg = (e.from && (e.from.in || e.from.out) ? (e.from.in || 'none') + ' to ' + (e.from.out || 'none') + ' became ' : 'Now ') + (e.to.in || 'none') + ' to ' + (e.to.out || 'none');
      return '<li>' + api.avatar(p, 'n-avatar--sm') + '<span><b>' + esc(p.name) + ', ' + esc(fmt(e.date)) + '</b><small>' + esc(chg) + '</small><small>' + esc(line) + '</small></span>' +
        (A.canUndoCorrect(e.id) ? '<button type="button" class="n-btn n-btn--secondary n-btn--sm" data-mact="undolog" data-v="' + esc(e.id) + '">Undo</button>' : '<span></span>') + '</li>';
    }).join('') + '</ul>';
  }
  function heatFigure(api, pid) {
    var ms = api.ms, m = A.monthOf(pid), p = person(pid);
    var seg = '<div class="n-seg" data-view role="group" aria-label="Show month as"><button type="button" data-v="chart" aria-pressed="' + (ms.heat !== 'table') + '">Chart</button><button type="button" data-v="table" aria-pressed="' + (ms.heat === 'table') + '">Table</button></div>';
    return '<figure class="n-chart att-heat" id="att-heat" data-pid="' + esc(pid) + '"><div class="n-chart__head"><div><h3>' + esc(p.name) + ', November</h3><p>Share present each working day. Weekends, holidays and leave are greyed.</p></div>' + seg + '</div><div class="n-chart__plot"></div><div data-legend></div></figure>';
  }
  function heatValues(pid) {
    return A.days.map(function (k) { var d = A.dayOf(pid, k), s = d.status; if (s === 'weekend' || s === 'holiday' || s === 'notjoined' || s === 'scheduled' || s === 'leave') return null; if (s === 'half') return 0.5; if (s === 'absent' || s === 'nopunch' || s === 'notyet') return 0; return 1; });
  }
  function monthTable(pid) {
    var rows = A.monthOf(pid).days.map(function (d) { return '<tr><th scope="row">' + esc(fmt(d.date)) + '</th><td>' + esc(d.status === 'leave' ? d.leaveType : d.label) + '</td><td>' + esc(d.in || '') + '</td><td>' + esc(d.out || '') + '</td><td class="n-r">' + (d.mins ? esc(A.hoursText(d.mins)) : '') + '</td></tr>'; }).join('');
    return '<div class="n-table-wrap" tabindex="0" role="region" aria-label="' + esc(person(pid).name) + ', November, as a table"><table class="n-table"><thead><tr><th scope="col">Day</th><th scope="col">Status</th><th scope="col">In</th><th scope="col">Out</th><th scope="col" class="n-r">Hours</th></tr></thead><tbody>' + rows + '</tbody></table></div>';
  }
  function timesheetsTab(api) {
    var ms = api.ms, ids = peopleOfScope(ms), week = ms.tsWeek, wi = A.roster.weeks.indexOf(week);
    var weeks = []; for (var m = '2026-11-02'; m <= '2026-11-30'; m = A.addDays(m, 7)) weeks.push(m);
    var personOpts = D.people.slice().sort(function (a, b) { return a.name > b.name ? 1 : -1; }).map(function (p) { return [p.id, p.name]; });
    var teamOpts = [['all', 'Everyone']].concat(A.departments().map(function (d) { return [d, d]; }));
    var controls = '<div class="att-ctl">' +
      '<div class="n-field">' + api.seg('tsscope', [['person', 'One person'], ['team', 'A team']], ms.tsScope, 'Show timesheets for') + '</div>' +
      (ms.tsScope === 'person' ? control('Person', select(api, 'who', 'att-who-' + api.uid, personOpts, ms.tsPerson, 'tswho'), 'att-who-' + api.uid) : control('Team', select(api, 'who', 'att-who-' + api.uid, teamOpts, ms.tsTeam, 'tswho'), 'att-who-' + api.uid)) +
      control('Week', '<div class="att-bar__nav">' + stepBtns(api, 'tsnav', 'Previous week', 'Next week', week <= weeks[0], week >= weeks[weeks.length - 1]) + '<span class="att-bar__week">' + esc(fmt(week) + ' to ' + fmt(A.addDays(week, 6))) + '</span></div>') +
      (ms.tsScope === 'person' ? '<div class="n-field">' + api.seg('tsview', [['week', 'Week'], ['month', 'Month']], ms.tsView, 'Timesheet view') + '</div>' : '') + '</div>';
    var month = ms.tsScope === 'person' && ms.tsView === 'month';
    var sums = ids.map(function (id) { return A.weekOf(id, week); }), tot = { mins: 0, ot: 0, att: 0, exp: 0, miss: 0, late: 0 };
    sums.forEach(function (w) { tot.mins += w.mins; tot.ot += w.otMins; tot.att += w.attended; tot.exp += w.expected; tot.miss += w.missing; tot.late += w.late; });
    var tiles;
    if (month) { var mo = A.monthOf(ms.tsPerson); tiles = kpis([tile('Attended', mo.att + ' of ' + mo.exp, mo.rate == null ? '' : mo.rate + '% of working days'), tile('Hours worked', A.hoursText(mo.mins), 'November so far'), tile('Overtime', mo.ot ? A.hoursText(mo.ot) : 'None', 'After ' + A.policy.otAfter + ' hours a day'), tile('Late days', mo.late, mo.wfh + ' working from home'), tile('On leave', mo.leave, plural(mo.missing, 'missing check-out'))]); }
    else tiles = kpis([tile('Hours worked', A.hoursText(tot.mins), plural(ids.length, 'person', 'people')), tile('Overtime', tot.ot ? A.hoursText(tot.ot) : 'None', 'After ' + A.policy.otAfter + ' hours a day'), tile('Days attended', tot.att + ' of ' + tot.exp, tot.exp ? Math.round(1000 * tot.att / tot.exp) / 10 + '%' : ''), tile('Missing check-outs', tot.miss, tot.miss ? 'Decided on the payroll task' : 'None this week'), tile('Late', tot.late, 'This week')]);
    var main;
    if (month) main = '<section class="n-plate psec" aria-label="Month view">' + heatFigure(api, ms.tsPerson) + '</section>';
    else main = tsTable(api, ids, week) + '<p class="n-hint att-hint">' + (A.isLocked() ? '' : 'To correct a day, open a time with Enter, type check-in and check-out like 09:30-18:30, and press Enter. You give a reason next, and it is logged.') + '</p>';
    return locked(api) + controls + tiles + main + plate(api, 'log', 'Corrections', logList(api, ids, week), '<span class="att-sub">' + esc(fmt(week) + ' week') + '</span>');
  }
  function parseTimes(text) {
    var s = String(text || '').replace(/[–—]/g, '-').replace(/\s+/g, ''), m = /^(\d{1,2}:\d{2})?-?(\d{1,2}:\d{2})?$/.exec(s);
    if (!s || !m || (!m[1] && !m[2])) return null;
    if (m[1] && m[2] && s.indexOf('-') < 0) return null;
    var pad = function (t) { return t ? (t.length === 4 ? '0' + t : t) : t; };
    return { in: pad(m[1]), out: pad(m[2]) };
  }
  function whyFixed(day) { return day.status === 'leave' ? 'approved leave' : day.status === 'holiday' ? 'a holiday' : day.status === 'weekend' ? 'a weekend' : day.status === 'scheduled' ? 'still ahead' : 'not a working day'; }
  function onTableEdit(api, e) {
    var d = e.detail; if (d.key !== 'attendance-ts') return;
    var ms = api.ms, pid = d.rowId, k = A.addDays(ms.tsWeek, +String(d.col).slice(1)), day = A.dayOf(pid, k), pt = parseTimes(d.value);
    ms.from = '[data-tedit="attendance-ts"][data-id="' + pid + '"][data-c="' + d.col + '"]';
    if (!day.editable) { api.toast(fmt(k) + ' is ' + whyFixed(day) + ' for ' + first(pid) + '. There is nothing to correct.'); api.rerender(ms.from); return; }
    if (day.task) { openDialog(api, 'taskday', { person: pid, date: k, task: day.task }, ms.from); return; }
    if (!pt) { api.toast('Type the times like 09:30-18:30.'); api.rerender(ms.from); return; }
    var nin = pt.in || day.in, nout = pt.out || day.out;
    if (!day.in && !(pt.in && pt.out)) { api.toast('This day has no punches. Enter both, like 09:30-18:30.'); api.rerender(ms.from); return; }
    openDialog(api, 'correct', { person: pid, date: k, in: nin || '', out: nout || '', reason: '', err: {} }, ms.from);
  }
  function correctDialog(api) {
    var dl = api.ms.dlg, e = dl.err || {}, d = A.dayOf(dl.person, dl.date), p = person(dl.person);
    var msg = e.form ? '<div class="n-alert n-alert--danger" role="alert">' + api.icon('alert', 'ic--sm') + '<div>' + esc(e.form) + '</div></div>' : '';
    var body = dlgBody('<p class="dlg-p">' + esc(p.name) + ', ' + esc(fmt(dl.date)) + '. Recorded now: ' + esc(d.in ? d.in + ' to ' + (d.out || 'no check-out') : 'no punches') + '. Only HR can correct a day, and it is logged under your name.</p>' + msg +
      '<div class="n-form-grid">' + api.field('cin', 'Check-in', 'time', dl.in, { required: true, error: e.in }) + api.field('cout', 'Check-out', 'time', dl.out, { error: e.out }) + '</div>' +
      '<div class="n-field"><label class="n-label" for="att-reason-' + api.uid + '">Reason <span aria-hidden="true">*</span></label><textarea class="n-input n-textarea" id="att-reason-' + api.uid + '" name="reason" rows="3" aria-required="true"' + (e.reason ? ' aria-invalid="true" aria-describedby="att-reason-e-' + api.uid + '"' : '') + '>' + esc(dl.reason) + '</textarea>' +
      (e.reason ? '<p class="n-error" id="att-reason-e-' + api.uid + '">' + esc(e.reason) + '</p>' : '<p class="n-hint">Shown in the log with your name and the date. At least 5 characters.</p>') + '</div>');
    return api.dialog('Correct ' + fmt(dl.date), '<form data-mform="correct" novalidate>' + body + cancelFoot('<button type="submit" class="n-btn n-btn--primary">Save correction</button>') + '</form>');
  }
  function submitCorrect(api, form) {
    var ms = api.ms, dl = ms.dlg, el = form.elements;
    dl.in = el.cin.value; dl.out = el.cout.value; dl.reason = el.reason.value; dl.err = {};
    var r = A.correct(dl.person, dl.date, { in: dl.in, out: dl.out || '' }, dl.reason);
    if (r.error) {
      var msgs = { reason: ['reason', 'Add a reason. It goes in the log.'], time: [r.field === 'out' ? 'out' : 'in', 'Enter a time like 09:30.'], order: ['out', 'Check-out must be after check-in.'], nochange: ['form', 'That is the time already recorded. Change a time first.'], locked: ['form', A.lockedReason], future: ['form', 'A time cannot be later than now (' + A.now + ') or on a day that has not happened.'], day: ['form', 'This day cannot be corrected.'], task: ['form', 'This day is a payroll task.'] };
      var m = msgs[r.error] || ['form', r.message || 'Could not save the correction.'];
      /* the data layer's own sentence wins (loss of pay, a past day without a check-out, a time later than now), on the field it names */
      if (r.message) m = [r.error === 'time' ? (r.field === 'out' ? 'out' : 'in') : 'form', r.message];
      else if (r.error === 'future' && r.field === 'now') m = ['form', msgs.future[1]];
      dl.err[m[0]] = m[1];
      api.rerender(m[0] === 'reason' ? '[name="reason"]' : m[0] === 'out' ? '[name="cout"]' : m[0] === 'in' ? '[name="cin"]' : '.n-dialog h2'); return;
    }
    var entry = r.entry, name = first(dl.person), dayText = fmt(dl.date);
    closeDialog(api);
    var times = entry.to.in && entry.to.out ? entry.to.in + ' to ' + entry.to.out : entry.to.in ? 'in at ' + entry.to.in : entry.to.out ? 'out at ' + entry.to.out : 'no times';
    api.toast('Corrected ' + name + ', ' + dayText + ': ' + times + '. Logged.', 'Undo', function () { var u = A.undoCorrect(entry.id); if (u && u.error) { api.toast(undoCorrectMsg(u)); return; } api.render(); api.toast('Correction undone.'); });
  }
  function undoCorrectMsg(u) { return u.message || (u.error === 'locked' ? A.lockedReason : 'Could not undo. The day changed again.'); }
  function taskDayDialog(api) {
    var dl = api.ms.dlg, t = D.task[dl.task], dec = D.decisionOf(dl.task);
    var body = dlgBody('<p class="dlg-p">' + esc(person(dl.person).name) + ' has no check-out on ' + esc(fmt(dl.date)) + '. It is a payroll task: ' + esc(dec ? dec.status + ' (' + dec.by + ')' : 'waiting for a decision') + '. Pay for the day is decided on the task, so you cannot correct the time here.</p><div class="n-alert" role="note">' + api.icon('info', 'ic--sm') + '<div>' + esc(t ? t.risk : '') + '</div></div>');
    return api.dialog('This day is a payroll task', body + cancelFoot('<button type="button" class="n-btn n-btn--primary" data-go="task-' + esc(dl.task) + '">Open the task</button>'));
  }

  /* ================= Regularisation ================= */
  function reqRow(r) { var s = A.requestStatus(r), d = A.dayOf(r.person, r.date); return { id: r.id, r: r, s: s, d: d }; }
  function regTab(api) {
    var c = A.counts(), rows = A.requests.map(reqRow), approved = A.requests.filter(function (r) { return r.status === 'Approved'; }).length, back = A.requests.filter(function (r) { return r.status === 'Sent back'; }).length;
    var tiles = kpis([tile('Waiting for you', c.pending, c.pending ? 'Approve or send back' : c.closedByLock ? plural(c.closedByLock, 'request') + ' closed by the lock' : 'All caught up'), tile('Waiting on a payroll task', c.waitingOnTask, 'Decided on the task page'), tile('Approved this month', approved, 'Timesheets updated'), tile('Sent back', back, 'With a note')]);
    var table = api.table('attendance-rg', {
      label: 'Regularisation requests', rowHeader: true, sort: 'raised', dir: -1, rows: rows, rowId: function (x) { return x.id; },
      views: [['wait', 'Waiting for you', function (x) { return !x.r.task && x.r.status === 'Pending' && !x.s.closed; }], ['task', 'Waiting on the payroll task', function (x) { return !!x.r.task && x.s.open; }], ['approved', 'Approved', function (x) { return x.r.status === 'Approved'; }], ['back', 'Sent back', function (x) { return x.r.status === 'Sent back'; }]].concat(c.closedByLock ? [['closed', 'Closed by the lock', function (x) { return !!x.s.closed; }]] : []).concat([['all', 'All requests', function () { return true; }]]),
      cols: [
        { k: 'id', label: 'Request', fixed: true, fmt: function (x) { return '<button type="button" class="linkbtn" data-mact="rgopen" data-v="' + esc(x.id) + '">' + esc(x.id) + '</button>'; } },
        { k: 'name', label: 'Person', get: function (x) { return person(x.r.person).name; }, fmt: function (x) { return '<button type="button" class="n-tb__person" data-go="person-' + esc(x.r.person) + '">' + api.avatar(person(x.r.person), 'n-avatar--sm') + '<span>' + esc(person(x.r.person).name) + '</span></button>'; } },
        { k: 'date', label: 'Day', get: function (x) { return x.r.date; }, fmt: function (x) { return esc(fmt(x.r.date)); }, csv: function (x) { return fmt(x.r.date); } },
        { k: 'kind', label: 'Type', filter: true, get: function (x) { return A.kinds[x.r.kind]; } },
        { k: 'change', label: 'Requested change', get: function (x) { return A.changeText(x.r); } },
        { k: 'status', label: 'Status', filter: true, get: function (x) { return x.s.word; }, fmt: function (x) { return badge(x.s.word, x.s.tone); } },
        { k: 'raised', label: 'Raised', get: function (x) { return x.r.raised; }, fmt: function (x) { return esc(fmt(x.r.raised)); }, csv: function (x) { return fmt(x.r.raised); } },
        { k: 'act', label: 'Review', nosort: true, sr: true, fmt: function (x) { return '<button type="button" class="n-btn n-btn--secondary n-btn--sm" data-mact="rgopen" data-v="' + esc(x.id) + '">' + (x.r.task || x.s.closed ? 'View' : x.r.status === 'Pending' ? 'Review' : 'View') + '</button>'; } }
      ], empty: 'No requests in this view.'
    });
    var help = '<p class="n-hint att-hint">' + (c.closedByLock ? 'Requests for November days closed when the run was locked. They open again if the run is unlocked. ' : '') + 'Missing check-outs from the attendance import are payroll tasks. They show here as waiting on the task, because pay for the day is decided there.</p>';
    return locked(api) + tiles + table + help;
  }
  function rgDialog(api) {
    var dl = api.ms.dlg, r = A.requestById(dl.id), s = A.requestStatus(r), d = A.dayOf(r.person, r.date), p = person(r.person), e = dl.err || {};
    var after = { in: r.change.in !== undefined ? r.change.in : d.in, out: r.change.out !== undefined ? r.change.out : d.out };
    var rec = d.in ? 'In ' + d.in + ', ' + (d.out ? 'out ' + d.out : 'no check-out') + ' (' + (d.status === 'leave' ? d.leaveType : d.label) + ')' : d.label + ', no punches';
    var asked = (after.in ? 'In ' + after.in : '') + (after.in && after.out ? ', ' : '') + (after.out ? 'out ' + after.out : '') + (r.change.mode === 'onsite' ? ', client site' : '');
    var body = '<p class="dlg-p">' + esc(p.name) + ' · ' + esc(A.kinds[r.kind]) + ' · ' + esc(fmt(r.date)) + ' · raised ' + esc(fmt(r.raised)) + ' ' + badge(s.word, s.tone) + '</p>' +
      '<dl class="n-compare att-cmp"><div><dt>Recorded</dt><dd>' + esc(rec) + '</dd></div><div><dt>Requested</dt><dd>' + esc(asked) + '</dd></div></dl>' +
      '<div class="n-field"><span class="n-label">' + esc(p.first) + ' says</span><blockquote class="n-action__text">' + esc(r.reason) + '</blockquote></div>';
    var foot = cancelFoot('');
    if (r.task) {
      body += '<div class="n-alert" role="note">' + api.icon('info', 'ic--sm') + '<div><b>Pay for this day is a payroll task.</b> ' + esc(s.word === 'Waiting on the payroll task' ? 'Nobody has decided it yet.' : s.word + (s.by ? ', by ' + s.by : '') + '.') + ' This page does not decide pay. Open the task to choose Ask Neha or Pay as present.</div></div>';
      foot = cancelFoot('<button type="button" class="n-btn n-btn--primary" data-go="task-' + esc(r.task) + '">Open the task</button>');
    } else if (r.status === 'Pending') {
      if (s.closed) { body += '<div class="n-alert n-alert--warning" role="note">' + api.icon('lock', 'ic--sm') + '<div><b>Closed: this request can no longer be approved or sent back.</b> ' + esc(A.lockedReason) + ' ' + esc(p.first) + '’s day stays as recorded.</div></div>'; }
      else if (dl.back) {
        body += '<div class="n-field"><label class="n-label" for="att-note-' + api.uid + '">Note for ' + esc(p.first) + ' <span aria-hidden="true">*</span></label><textarea class="n-input n-textarea" id="att-note-' + api.uid + '" name="note" rows="3" aria-required="true"' + (e.note ? ' aria-invalid="true" aria-describedby="att-note-e-' + api.uid + '"' : '') + '>' + esc(dl.note || '') + '</textarea>' +
          (e.note ? '<p class="n-error" id="att-note-e-' + api.uid + '">' + esc(e.note) + '</p>' : '<p class="n-hint">' + esc(p.first) + ' gets this note and the day stays as recorded. Required.</p>') + '</div>';
        foot = '<div class="n-dialog__foot"><button type="button" class="n-btn n-btn--secondary" data-mact="rgback" data-v="off">Back</button><button type="submit" class="n-btn n-btn--primary">Send back to ' + esc(p.first) + '</button></div>';
      } else {
        body += '<div class="n-note">' + api.icon('info', 'ic--sm') + '<div><b>If you approve,</b> ' + esc(p.first) + '’s timesheet for ' + esc(fmt(r.date)) + ' becomes ' + esc(asked) + '. November attendance feeds the run until it is locked.</div></div>';
        foot = '<div class="n-dialog__foot"><button type="button" class="n-btn n-btn--secondary" data-mact="dclose">Cancel</button><button type="button" class="n-btn n-btn--secondary" data-mact="rgback" data-v="on">Send back with a note</button><button type="submit" class="n-btn n-btn--primary">Approve</button></div>';
      }
    } else {
      body += '<div class="n-alert' + (r.status === 'Approved' ? ' n-alert--success' : '') + '" role="note">' + api.icon(r.status === 'Approved' ? 'check' : 'info', 'ic--sm') + '<div><b>' + esc(r.status) + ' by ' + esc(r.decidedBy) + ', ' + esc(dateOf(r.decidedAt)) + '.</b> ' + esc(r.note || (r.status === 'Approved' ? 'The timesheet shows the new times.' : '')) + '</div></div>';
    }
    return api.dialog('Request ' + r.id, '<form data-mform="decide" novalidate>' + dlgBody(body) + foot + '</form>');
  }
  function submitDecide(api, form) {
    var ms = api.ms, dl = ms.dlg, r = A.requestById(dl.id), action = dl.back ? 'back' : 'approve', note = form.elements.note ? form.elements.note.value : '';
    dl.note = note; dl.err = {};
    var res = A.decide(dl.id, action, note);
    if (res.error) {
      if (res.error === 'note') { dl.err.note = 'Write what ' + first(r.person) + ' needs to change. A note is required to send a request back.'; api.rerender('[name="note"]'); return; }
      /* loss of pay, a day that can't change, a run that is locked: say why and keep the dialog, so sending it back stays one click away */
      api.toast(res.message || (res.error === 'locked' ? A.lockedReason : res.error === 'task' ? 'This request is a payroll task. Decide it there.' : res.error === 'decided' ? 'Someone already decided this request.' : res.error === 'day' ? 'This day can’t be changed, so the request can’t be approved. Send it back with a note.' : 'Could not save the decision.')); return;
    }
    var snap = res.snap, name = first(r.person), id = r.id;
    closeDialog(api, '[data-mact="rgopen"][data-v="' + id + '"]');
    api.toast(action === 'approve' ? 'Approved ' + id + '. ' + name + '’s timesheet for ' + fmt(r.date) + ' is updated.' : 'Sent ' + id + ' back to ' + name + ' with your note.', 'Undo', function () { var u = A.undoDecide(snap); if (u && u.error) { api.toast(u.message || (u.error === 'locked' ? A.lockedReason : 'Could not undo. The request changed again.')); return; } api.render(); api.toast('Undone. ' + id + ' is pending again.'); });
  }

  /* ================= Shifts ================= */
  function shiftCell(api, c, pid, editable) {
    if (c.kind === 'shift') {
      var s = A.shiftById[c.shift], txt = '<span class="att-cell"><span class="att-cell__t">' + esc(s.label) + '</span><span class="att-cell__h">' + esc(s.hours) + '</span></span>';
      return editable ? '<button type="button" class="n-btn n-btn--ghost n-btn--sm att-shiftbtn" data-mact="swapopen" data-v="' + esc(pid + '|' + c.iso) + '">' + txt + '<span class="sr">, change for ' + esc(first(pid)) + ' on ' + esc(fmt(c.iso)) + '</span></button>' : txt;
    }
    return '<span class="att-cell"><span class="n-badge' + tone(c.kind === 'leave' ? 'info' : '') + '">' + esc(c.label) + '</span>' + (c.leave ? '<span class="att-cell__h">' + esc(c.leave) + '</span>' : '') + '</span>';
  }
  function shiftsTab(api) {
    var ms = api.ms, wk = A.roster.week(ms.rosterWeek), wi = A.roster.weeks.indexOf(ms.rosterWeek), N = A.roster.N;
    var cols = [{ k: 'name', label: 'Support', fixed: true, get: function (r) { return person(r.person).name; }, fmt: function (r) { return '<button type="button" class="n-tb__person" data-go="person-' + esc(r.person) + '">' + api.avatar(person(r.person), 'n-avatar--sm') + '<span>' + esc(person(r.person).name) + '</span></button>'; } }];
    wk.days.forEach(function (k, i) { cols.push({ k: 'c' + i, label: fmt(k), get: function (r) { var c = r.cells[i]; return c.kind === 'shift' ? c.label : c.label; }, fmt: function (r) { return shiftCell(api, r.cells[i], r.person, A.roster.isEditable(k) && r.cells[i].kind === 'shift'); } }); });
    var DN = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    cols.push({ k: 'off', label: 'Weekly off', get: function (r) { return DN[r.off]; } });
    var roster = api.table('attendance-roster', { label: 'Support roster, ' + fmt(wk.monday) + ' week', rowHeader: true, rows: wk.rows.map(function (r) { r.id = r.person; return r; }), rowId: function (r) { return r.id; }, cols: cols, empty: 'Nobody is on this roster.' });
    var covCols = [{ k: 'shift', label: 'Shift', fixed: true, get: function (r) { return r.shift.label + ' ' + r.shift.hours; } }];
    wk.days.forEach(function (k, i) { covCols.push({ k: 'v' + i, label: fmt(k), num: true, get: function (r) { return wk.coverage[i].counts[r.shift.id]; }, fmt: function (r) { var n = wk.coverage[i].counts[r.shift.id]; return n < N ? '<span class="n-badge n-badge--danger">' + n + ' short</span>' : String(n); }, csv: function (r) { return wk.coverage[i].counts[r.shift.id]; } }); });
    var cover = api.table('attendance-cover', { label: 'Coverage per shift', rowHeader: true, rows: A.shifts.map(function (s) { return { id: s.id, shift: s }; }), rowId: function (r) { return r.id; }, cols: covCols });
    var short = wk.shortfalls.length;
    var status = wk.published ? badge('Published ' + wk.published, 'success') : badge('Draft, nobody is told yet', 'warning');
    var nav = '<div class="att-bar"><div class="att-bar__nav">' + stepBtns(api, 'rwnav', 'Previous week', 'Next week', wi <= 0, wi >= A.roster.weeks.length - 1) + '<h2 class="att-bar__t">' + esc(fmt(wk.monday) + ' to ' + fmt(wk.days[5])) + '</h2></div>' + status +
      '<div class="att-bar__end"><button type="button" class="n-btn ' + (wk.draft ? 'n-btn--secondary' : 'n-btn--primary') + '" data-mact="swapopen" data-v="">' + api.icon('refresh', 'ic--sm') + 'Swap a shift</button>' + (wk.draft ? '<button type="button" class="n-btn n-btn--primary" data-mact="pubopen">Publish roster</button>' : '') + '</div></div>';
    var rules = '<div class="n-note">' + api.icon('info', 'ic--sm') + '<div><b>Rules for every change.</b> One shift a person a day. At least ' + N + ' people on every shift. Weekly off stays. ' + A.roster.minRest + ' hours between shifts. Support works Monday to Saturday.' + (short ? ' <b>' + plural(short, 'day') + ' below the minimum this week.</b>' : '') + '</div></div>';
    return nav + rules + roster + plate(api, 'cov', 'Coverage', cover);
  }
  function swapDialog(api) {
    var ms = api.ms, dl = ms.dlg, wk = A.roster.week(ms.rosterWeek);
    var editDays = wk.days.filter(function (k) { return A.roster.isEditable(k); });
    if (!editDays.length) return api.dialog('Swap a shift', dlgBody('<p class="dlg-p">Every day in this week has started. Pick a later week.</p>') + cancelFoot(''));
    if (editDays.indexOf(dl.iso) < 0) dl.iso = editDays[0];
    if (!dl.person) dl.person = A.roster.members[0];
    if (!dl.shift) { var cur = A.roster.shiftOf(dl.person, dl.iso); var alt = A.shifts.filter(function (s) { return s.id !== cur; })[0]; dl.shift = alt.id; }
    var sameDayWho = A.roster.members.filter(function (m) { var c = wk.rows.filter(function (r) { return r.person === m; })[0].cells[wk.days.indexOf(dl.iso)]; return m !== dl.person && c.kind === 'shift' && c.shift === dl.shift; });
    if (dl.with && sameDayWho.indexOf(dl.with) < 0) dl.with = '';
    var chk = A.roster.check({ person: dl.person, iso: dl.iso, shift: dl.shift, with: dl.with });
    var id = function (n) { return 'att-sw-' + n + '-' + api.uid; };
    var personOpts = A.roster.members.map(function (m) { return [m, person(m).name]; });
    var dayOpts = editDays.map(function (k) { return [k, fmt(k)]; });
    var shiftOpts = A.shifts.map(function (s) { return [s.id, s.label + ', ' + s.hours]; });
    var withOpts = [['', 'Nobody, just move ' + first(dl.person)]].concat(sameDayWho.map(function (m) { return [m, person(m).name]; }));
    var msg;
    if (chk.error) msg = '<div class="n-alert n-alert--danger" role="status">' + api.icon('alert', 'ic--sm') + '<div>' + esc(chk.message) + '</div></div>';
    else { var pub = !!A.roster.published[chk.week]; msg = '<div class="n-alert n-alert--success" role="status">' + api.icon('check', 'ic--sm') + '<div><b>This works.</b> ' + esc(chk.moves.map(function (m) { return first(m.person) + ' moves from ' + A.shiftById[m.from].label + ' to ' + A.shiftById[m.to].label; }).join(', ') + ' on ' + fmt(dl.iso) + '. ' + (pub ? plural(chk.notify.length, 'person') + ' told now, because this week is published.' : 'Nobody is told until you publish the week.')) + '</div></div>'; }
    var body = dlgBody('<div class="n-form-grid">' + control('Person', select(api, 'person', id('p'), personOpts, dl.person, 'swapf'), id('p')) + control('Day', select(api, 'iso', id('d'), dayOpts, dl.iso, 'swapf'), id('d')) +
      control('New shift', select(api, 'shift', id('s'), shiftOpts, dl.shift, 'swapf'), id('s')) + control('Swap with', select(api, 'with', id('w'), withOpts, dl.with || '', 'swapf'), id('w')) + '</div>' + msg);
    return api.dialog('Swap a shift', '<form data-mform="swap" novalidate>' + body + cancelFoot('<button type="submit" class="n-btn n-btn--primary">' + (dl.with ? 'Swap shifts' : 'Move shift') + '</button>') + '</form>');
  }
  function submitSwap(api, form) {
    var ms = api.ms, dl = ms.dlg;
    var r = A.roster.swap({ person: dl.person, iso: dl.iso, shift: dl.shift, with: dl.with });
    if (r.error) { api.rerender('.n-dialog h2'); return; }
    var snap = r.snap, names = r.moves.map(function (m) { return first(m.person); });
    closeDialog(api);
    api.toast((r.moves.length > 1 ? names[0] + ' and ' + names[1] + ' swapped on ' : names[0] + ' moved on ') + fmt(dl.iso) + '. ' + (r.published ? plural(r.notify.length, 'person', 'people') + ' told.' : 'Nobody is told until you publish.'), 'Undo', function () {
      var u = A.roster.undoSwap(snap); if (u && u.error) { api.toast(u.message || 'The roster changed again since. Nothing was undone.'); return; }
      api.render();
      var told = (u.notify || []).map(function (pid) { return first(pid); });
      api.toast('Shift change undone.' + (told.length ? ' ' + (told.length > 2 ? told.slice(0, -1).join(', ') + ' and ' + told[told.length - 1] : told.join(' and ')) + (told.length === 1 ? ' is' : ' are') + ' told again.' : ''));
    });
  }
  function pubDialog(api) {
    var ms = api.ms, wk = A.roster.week(ms.rosterWeek), list = A.roster.notifyList(ms.rosterWeek), N = A.roster.N;
    var block = wk.shortfalls.length ? '<div class="n-alert n-alert--danger" role="alert">' + api.icon('alert', 'ic--sm') + '<div><b>The roster is not ready.</b> ' + esc(wk.shortfalls.map(function (s) { return fmt(s.iso) + ': ' + s.short.map(function (x) { return A.shiftById[x].label; }).join(', ') + ' under ' + N; }).join('; ')) + '. Swap a shift to fix it first.</div></div>' : '<div class="n-alert n-alert--success" role="status">' + api.icon('check', 'ic--sm') + '<div><b>Every shift has at least ' + N + ' people, every day.</b> Weekly offs are kept.</div></div>';
    var body = dlgBody('<p class="dlg-p">Publishing sends ' + esc(fmt(wk.monday) + ' to ' + fmt(wk.days[5])) + ' to ' + plural(list.length, 'person', 'people') + ' by email and in the Naya app. A message that has gone out cannot be taken back, but you can still swap shifts later and the people involved are told.</p>' + block +
      '<div class="n-field"><span class="n-label">Who is told</span><ul class="att-chips">' + list.map(function (m) { return '<li>' + api.avatar(person(m), 'n-avatar--sm') + '<span>' + esc(person(m).name) + '</span></li>'; }).join('') + '</ul></div>');
    return api.dialog('Publish the roster for ' + fmt(wk.monday), '<form data-mform="publish" novalidate>' + body + cancelFoot('<button type="submit" class="n-btn n-btn--primary"' + (wk.shortfalls.length ? ' disabled' : '') + '>Publish and tell ' + plural(list.length, 'person', 'people') + '</button>') + '</form>');
  }

  /* ================= Reports ================= */
  function figure(id, title, sub) { return '<figure class="n-chart" id="' + id + '" style="margin:0"><div class="n-chart__head"><div><h3>' + esc(title) + '</h3><p>' + esc(sub) + '</p></div><div class="n-seg" data-view role="group" aria-label="Show as"><button type="button" data-v="chart" aria-pressed="true">Chart</button><button type="button" data-v="table" aria-pressed="false">Table</button></div></div><div class="n-chart__plot"></div><div data-legend></div></figure>'; }
  function reportsTab(api) {
    var rows = A.report(), t = A.totals(), trend = A.dailyTrend();
    var tiles = kpis([tile('Attendance rate', t.rate == null ? 'No data' : t.rate + '%', 'November to date, leave excluded'), tile('Late arrivals', t.late, 'After the ' + A.policy.grace + ' minute grace'), tile('Average day', t.avgHours == null ? 'No data' : t.avgHours + ' h', 'Worked hours, breaks out'), tile('Overtime', t.overtime + ' h', 'After ' + A.policy.otAfter + ' hours a day')]);
    var charts = rows.length && trend.length ? '<div class="att-charts"><div class="n-plate att-charts__wide">' + figure('att-ch-dept', 'Attendance by department', api.WEB() ? 'Share of working days attended, and share of in-office days on time. November to date.' : 'Share of working days attended. November to date.') + '</div><div class="n-plate att-charts__wide">' + figure('att-ch-late', 'Late arrivals by day', 'Share of people in the office who checked in after the grace period, each working day') + '</div></div>' : api.nEmpty('No attendance yet', 'Charts appear once there are working days to report on.');
    var table = api.table('attendance-rep', {
      label: 'Attendance summary, November 2026', rowHeader: true, sort: 'department', rows: rows.map(function (r) { r.id = r.department; return r; }), rowId: function (r) { return r.id; },
      cols: [{ k: 'department', label: 'Department', fixed: true }, { k: 'people', label: 'People', num: true }, { k: 'rate', label: 'Attendance rate', num: true, fmt: function (r) { return r.rate == null ? '' : r.rate + '%'; }, csv: function (r) { return r.rate; } },
        { k: 'ontime', label: 'On time', num: true, fmt: function (r) { return r.ontime == null ? '' : r.ontime + '%'; }, csv: function (r) { return r.ontime; } }, { k: 'late', label: 'Late arrivals', num: true }, { k: 'wfh', label: 'Work from home days', num: true },
        { k: 'absent', label: 'Days without a punch', num: true, hidden: true }, { k: 'avgHours', label: 'Average hours', num: true, fmt: function (r) { return r.avgHours == null ? '' : r.avgHours + ' h'; }, csv: function (r) { return r.avgHours; } }, { k: 'overtime', label: 'Overtime hours', num: true }]
    });
    return tiles + charts + table + '<p class="n-hint att-hint">Export downloads the table as it is shown. ' + (A.isLocked() ? 'November is locked, so these numbers are final.' : 'November attendance closes when the run is locked.') + '</p>';
  }
  function mountReports(api) {
    if (!window.NayaChart) return;
    var rows = A.report(), trend = A.dailyTrend(), d = api.root.querySelector('#att-ch-dept'), l = api.root.querySelector('#att-ch-late'), pc = function (v) { return v + '%'; };
    var cats = rows.map(function (r) { return r.department; }), rate = { name: 'Attendance rate', values: rows.map(function (r) { return r.rate || 0; }) }, ont = { name: 'On time', values: rows.map(function (r) { return r.ontime || 0; }) };
    if (d && api.WEB()) NayaChart.bar(d, { title: 'Attendance by department', xLabel: 'Department', summary: 'Attendance and on-time share by department.', categories: cats, series: [rate, ont], format: pc, tick: pc });
    else if (d) NayaChart.hbar(d, { title: 'Attendance by department', xLabel: 'Department', summary: 'Attendance rate by department.', categories: cats, series: [rate], format: pc, padL: 100 });
    var p1 = function (v) { return String(Math.round(v * 10) / 10) + '%'; };
    if (l) NayaChart.line(l, { title: 'Late arrivals by day', xLabel: 'Day of November', summary: 'Share of people in the office who were late, each working day in November.', categories: trend.map(function (x) { return String(+x.date.slice(8)); }), series: [{ name: 'Late share', values: trend.map(function (x) { return x.inoffice ? Math.round(1000 * x.late / x.inoffice) / 10 : 0; }) }], format: p1, tick: p1 });
  }

  /* ================= Policy ================= */
  function policyTab(api) {
    var p = A.policy, rows = [
      ['Standard working hours', p.hours + ' hours a day'], ['Grace period', p.grace + ' minutes after start'], ['Half-day rule', 'Under ' + p.halfBelow + ' hours worked'], ['Overtime', 'After ' + p.otAfter + ' hours a day, in stretches of ' + p.otMin + ' minutes or more'],
      ['Late marks', p.lateMarks + ' in a month are reviewed'], ['Bengaluru office hours', '09:30 to 18:30'], ['Pune office hours', '09:00 to 18:00'], ['Support shifts', 'Morning 7 to 3, General 10 to 7, Evening 2 to 10'], ['Missing check-out', 'Paid as present until the manager confirms, decided on the payroll task']];
    var grid = '<dl class="n-dl n-dl--grid n-dl--wrap att-pol">' + rows.map(function (r) { return '<div><dt>' + esc(r[0]) + '</dt><dd>' + esc(r[1]) + '</dd></div>'; }).join('') + '</dl>';
    var edit = A.isLocked() ? '<p class="n-hint">' + esc(A.lockedReason) + '</p>' : '<p class="n-hint">Changes recalculate November right away, until the run is locked.</p>';
    return locked(api) + plate(api, 'pol', 'Attendance policy', grid + '<div class="n-agent-acts"><button type="button" class="n-btn n-btn--primary" data-mact="polopen"' + (A.isLocked() ? ' disabled' : '') + '>' + api.icon('edit', 'ic--sm') + 'Edit policy</button></div>' + edit);
  }
  function policyDialog(api) {
    var dl = api.ms.dlg, e = dl.err || {};
    var fields = A.policyFields.map(function (f) { return api.field(f.k, f.label + ' (' + f.unit + ')', 'number', dl.vals[f.k], { error: e[f.k], hint: f.hint, attrs: ' min="' + f.min + '" max="' + f.max + '" step="' + f.step + '" inputmode="decimal"' }); }).join('');
    return api.dialog('Edit attendance policy', '<form data-mform="policy" novalidate>' + dlgBody('<p class="dlg-p">Late, half-day and overtime marks for November are recalculated when you save. You can undo it from the message that follows.</p><div class="n-form-grid">' + fields + '</div>') + cancelFoot('<button type="submit" class="n-btn n-btn--primary">Save policy</button>') + '</form>');
  }
  function submitPolicy(api, form) {
    var dl = api.ms.dlg, vals = {}; A.policyFields.forEach(function (f) { vals[f.k] = form.elements[f.k].value; }); dl.vals = vals; dl.err = {};
    var r = A.setPolicy(vals);
    if (r.error === 'invalid') { dl.err = r.problems; var k = Object.keys(r.problems)[0]; api.rerender('[name="' + k + '"]'); return; }
    if (r.error) { api.toast(r.message || A.lockedReason); return; }
    var prev = r.prev; closeDialog(api);
    api.toast('Policy saved. November attendance is recalculated.', 'Undo', function () { var u = A.restorePolicy(prev); if (u && u.error) { api.toast(u.message || 'The policy was changed again since. Nothing was undone.'); return; } api.render(); api.toast('Policy is back as it was.'); });
  }

  /* ================= module ================= */
  function dialogFor(api) {
    var ms = api.ms; if (!ms.dialog || !ms.dlg) return '';
    var fn = { correct: correctDialog, taskday: taskDayDialog, decide: rgDialog, swap: swapDialog, publish: pubDialog, policy: policyDialog }[ms.dialog];
    return fn ? fn(api) : '';
  }

  window.NayaApp.register({
    id: 'attendance', label: 'Attendance', icon: 'clock',
    keywords: 'attendance check in check out timesheet hours late overtime shift roster regularisation missed punch work from home policy grace',
    state: function () { return { tab: 'today', day: D.today, tsScope: 'team', tsPerson: 'arjun', tsTeam: 'Operations', tsWeek: '2026-11-16', tsView: 'week', heat: 'chart', dialog: null, dlg: null, from: null, nudgeLater: false, rosterWeek: '2026-11-30' }; },
    title: function (api, arg) { var t = String(arg || '').split('-')[0], x = TABS.filter(function (y) { return y[0] === t; })[0]; return x && t !== 'today' ? 'Attendance · ' + x[1] : 'Attendance'; },
    render: function (api, arg) {
      var ms = api.ms, parts = String(arg || '').split('-');
      if (TAB_IDS.indexOf(parts[0]) > -1) ms.tab = parts[0]; else if (!parts[0]) ms.tab = 'today';
      if (ms.tab === 'regularisation' && parts[1] === 'RG' && parts[2] && !ms.dialog) { var rq = A.requestById('RG-' + parts[2]); if (rq) { ms.dialog = 'decide'; ms.dlg = { id: rq.id, back: false, note: '', err: {} }; ms.from = null; api.route('attendance-regularisation'); } }
      var sub = A.isLocked() ? 'November attendance is closed: the run is locked' : 'November 2026. November attendance closes when the run is locked';
      var panels = { today: todayTab, timesheets: timesheetsTab, regularisation: regTab, shifts: shiftsTab, reports: reportsTab, policy: policyTab };
      return '<section class="screen" aria-label="Attendance">' + api.head('Attendance', sub) + api.tabs('tab', TABS, ms.tab, 'Attendance sections') + api.tabpanel('tab', ms.tab, panels[ms.tab](api)) + '</section>';
    },
    overlay: function (api) { return dialogFor(api); },
    after: function (api) {
      var ms = api.ms, mod = api.root.querySelector('[data-mod="attendance"]');
      if (mod && !mod._attEdit) { mod._attEdit = true; mod.addEventListener('n-table-edit', function (e) { onTableEdit(api, e); }); }
      if (ms.tab === 'reports') mountReports(api);
      var nd = api.root.querySelector('[data-att-nudge]');
      if (nd && window.NayaAgent && ms.nudgeCfg) {
        var nc = ms.nudgeCfg; nc.onAction = function () { api.go('tasks'); }; nc.onChange = function (state) { ms.nudgeLater = state === 'later'; };
        NayaAgent.nudge(nd, nc);
      }
      if (ms.tab === 'timesheets' && ms.tsScope === 'person' && ms.tsView === 'month' && window.NayaChart) {
        var fig = api.root.querySelector('#att-heat'), pid = ms.tsPerson;
        if (fig) NayaChart.heat(fig, { values: heatValues(pid), firstWeekday: 6, month: 'Nov', title: person(pid).name + ', November', view: ms.heat, onView: function (v) { ms.heat = v; }, table: function () { return monthTable(pid); } });
      }
    },
    act: function (api, name, v, el) {
      var ms = api.ms, sel = '[data-mact="' + name + '"]' + (v != null ? '[data-v="' + v + '"]' : '');
      if (name === 'tab') { ms.tab = v; api.route('attendance-' + v); api.rerender('[data-mact="tab"][data-v="' + v + '"]'); return; }
      if (name === 'day') { ms.day = v === 'prev' ? stepDay(ms.day, -1) : v === 'next' ? stepDay(ms.day, 1) : v; api.rerender(v === 'prev' || v === 'next' ? sel : '[data-mact="day"][data-v="' + ms.day + '"]'); return; }
      if (name === 'tsscope') { ms.tsScope = v; if (v === 'team') ms.tsView = 'week'; api.rerender('[data-mact="tsscope"][data-v="' + v + '"]'); return; }
      if (name === 'tsview') { ms.tsView = v; api.rerender('[data-mact="tsview"][data-v="' + v + '"]'); return; }
      if (name === 'tsnav') { var nx = A.addDays(ms.tsWeek, v === 'prev' ? -7 : 7); if (nx >= '2026-11-02' && nx <= '2026-11-30') ms.tsWeek = nx; api.rerender(sel); return; }
      if (name === 'undolog') { var u = A.undoCorrect(v); api.toast(u && u.error ? undoCorrectMsg(u) : 'Correction undone.'); api.rerender('[data-mact="tab"][data-v="timesheets"]'); return; }
      if (name === 'rgopen') { openDialog(api, 'decide', { id: v, back: false, note: '', err: {} }, sel); return; }
      if (name === 'rgback') { ms.dlg.back = v === 'on'; api.rerender(v === 'on' ? '[name="note"]' : '[data-mact="rgback"]'); return; }
      if (name === 'rwnav') { var wi = A.roster.weeks.indexOf(ms.rosterWeek) + (v === 'prev' ? -1 : 1); if (wi >= 0 && wi < A.roster.weeks.length) ms.rosterWeek = A.roster.weeks[wi]; api.rerender(sel); return; }
      if (name === 'swapopen') { var pr = String(v || '').split('|'); openDialog(api, 'swap', { person: pr[0] || '', iso: pr[1] || '', shift: '', with: '' }, sel); return; }
      if (name === 'pubopen') { openDialog(api, 'publish', {}, sel); return; }
      if (name === 'polopen') { var vals = {}; A.policyFields.forEach(function (f) { vals[f.k] = A.policy[f.k]; }); openDialog(api, 'policy', { vals: vals, err: {} }, sel); return; }
    },
    submit: function (api, name, form) {
      if (name === 'correct') return submitCorrect(api, form);
      if (name === 'decide') return submitDecide(api, form);
      if (name === 'swap') return submitSwap(api, form);
      if (name === 'policy') return submitPolicy(api, form);
      if (name === 'publish') {
        var ms = api.ms, wk = ms.rosterWeek, r = A.roster.publish(wk);
        if (r.error) { api.toast(r.message || (r.error === 'coverage' ? 'Some shifts are under the minimum. Fix them before publishing.' : r.error === 'published' ? 'This roster is already published.' : r.error === 'past' ? 'This week has started. Only later weeks can be published.' : 'This week is not on the roster.')); return; }
        closeDialog(api, '[data-mact="pubopen"]'); api.toast('Roster published. ' + plural(r.notified.length, 'person', 'people') + ' told.');
      }
    },
    change: function (api, name, el) {
      var ms = api.ms;
      if (name === 'dayinput') { if (el.value >= '2026-11-01' && el.value <= '2026-11-30') ms.day = el.value; api.rerender('[data-mchange="dayinput"]'); return; }
      if (name === 'tswho') { if (ms.tsScope === 'person') ms.tsPerson = el.value; else ms.tsTeam = el.value; api.rerender('[name="who"]'); return; }
      if (name === 'swapf') { var f = el.name; ms.dlg[f] = el.value; if (f === 'person' || f === 'iso') { ms.dlg.shift = ''; ms.dlg.with = ''; } if (f === 'shift') ms.dlg.with = ''; api.rerender('[name="' + f + '"]'); }
    },
    closed: function (api) { api.ms.dlg = null; },
    palette: function () {
      return [{ label: 'Attendance, today', kind: 'Page', icon: 'clock', group: 'Pages', keywords: 'who is in late', go: 'attendance' },
        { label: 'Timesheets', kind: 'Attendance', icon: 'clock', group: 'Pages', keywords: 'hours correct check in check out week', go: 'attendance-timesheets' },
        { label: 'Regularisation requests', kind: 'Attendance', icon: 'clock', group: 'Pages', keywords: 'missed punch fix day approve', go: 'attendance-regularisation' },
        { label: 'Support shift roster', kind: 'Attendance', icon: 'clock', group: 'Pages', keywords: 'swap shift publish roster', go: 'attendance-shifts' },
        { label: 'Attendance reports', kind: 'Attendance', icon: 'report', group: 'Pages', keywords: 'late arrivals overtime export', go: 'attendance-reports' },
        { label: 'Attendance policy', kind: 'Attendance', icon: 'clock', group: 'Pages', keywords: 'grace period half day overtime', go: 'attendance-policy' }];
    }
  });
})();
