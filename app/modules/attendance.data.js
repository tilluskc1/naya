/* Naya module data: attendance. Extends window.NayaData; loads after app/data.js.
   One namespace, D.att. Everything is derived from person fields (no Math.random), so a day looks the same on every load.
   Records store only raw punches (in, out, mode); the status word (Present, Late, Half day ...) is worked out from the policy,
   so changing the grace period recalculates November until the run is locked.
   Time off, holidays and the two payroll check-out tasks come from the data that already exists; this file never decides pay. */
(function () {
  'use strict';
  var D = window.NayaData; if (!D) return;
  var A = D.att = {};

  /* ---------- small helpers ---------- */
  var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'], DOW = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  var pad2 = function (n) { return (n < 10 ? '0' : '') + n; };
  var toD = function (k) { var p = String(k).split('-'); return new Date(+p[0], +p[1] - 1, +p[2]); };
  var isoOf = function (d) { return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()); };
  var addDays = function (k, n) { var d = toD(k); d.setDate(d.getDate() + n); return isoOf(d); };
  var dowOf = function (k) { return (toD(k).getDay() + 6) % 7; }; /* Monday = 0 */
  var mondayOf = function (k) { return addDays(k, -dowOf(k)); };
  var m2t = function (m) { return pad2(Math.floor(m / 60)) + ':' + pad2(m % 60); };
  var t2m = function (t) { var x = /^(\d{1,2}):(\d{2})$/.exec(String(t == null ? '' : t).trim()); if (!x) return null; var h = +x[1], m = +x[2]; return h > 23 || m > 59 ? null : h * 60 + m; };
  var hash = function (s) { var h = 2166136261; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
  var rnd = function (s) { return hash(s) / 4294967296; };
  var label = function (k) { var d = toD(k); return DOW[dowOf(k)] + ' ' + d.getDate() + ' ' + MON[d.getMonth()]; };
  var round1 = function (n) { return Math.round(n * 10) / 10; };

  A.month = '2026-11';
  A.days = []; for (var di = 1; di <= 30; di++) A.days.push('2026-11-' + pad2(di));
  A.now = '18:30'; /* the test clock: Mon 23 Nov, around 6:30 pm */
  A.nowLabel = function () { var m = t2m(A.now); return label(D.today) + ', ' + ((Math.floor(m / 60) % 12) || 12) + ':' + pad2(m % 60) + (m >= 720 ? ' pm' : ' am'); };
  A.setNow = function (t) { if (t2m(t) != null) A.now = t; };
  A.fmtDay = label; A.addDays = addDays; A.mondayOf = mondayOf; A.dowOf = dowOf; A.t2m = t2m; A.m2t = m2t;
  A.lockedReason = 'November attendance is closed because the run is locked. Unlock the run on the Payroll page to change it.';
  A.isLocked = function () { return D.run && D.run.stage !== 'inputs'; };
  A.logSeq = 0;

  /* ---------- policy ---------- */
  A.policy = { hours: 8, grace: 15, halfBelow: 5, otAfter: 8.5, otMin: 30, lateMarks: 3 };
  A.policyFields = [
    { k: 'hours', label: 'Standard working hours', unit: 'hours a day', min: 6, max: 10, step: 0.5, hint: 'Worked time, after the unpaid break. 6 to 10.' },
    { k: 'grace', label: 'Grace period', unit: 'minutes after start', min: 0, max: 30, step: 1, hint: 'Check in within this window and you are on time. 0 to 30.' },
    { k: 'halfBelow', label: 'Half-day rule', unit: 'hours worked, below this', min: 2, max: 6, step: 0.5, hint: 'Less than this is a half day. 2 up to the standard hours.' },
    { k: 'otAfter', label: 'Overtime starts after', unit: 'hours worked a day', min: 6, max: 12, step: 0.5, hint: 'Not before the standard hours. Up to 12.' },
    { k: 'otMin', label: 'Smallest overtime counted', unit: 'minutes', min: 0, max: 120, step: 5, hint: 'Shorter stretches are not counted. 0 to 120.' },
    { k: 'lateMarks', label: 'Late marks before a half day is cut', unit: 'late marks a month', min: 1, max: 10, step: 1, hint: 'Third late mark in a month is reviewed. 1 to 10.' }
  ];
  A.policyProblems = function (v) {
    var out = {}, n = {};
    A.policyFields.forEach(function (f) {
      var raw = v[f.k]; if (raw === '' || raw == null || isNaN(+raw)) { out[f.k] = 'Enter a number.'; return; }
      n[f.k] = +raw;
      if (n[f.k] < f.min || n[f.k] > f.max) out[f.k] = f.label + ' must be between ' + f.min + ' and ' + f.max + '.';
      else if (f.step >= 1 && n[f.k] % 1 !== 0) out[f.k] = 'Use a whole number.';
    });
    if (!out.halfBelow && !out.hours && n.halfBelow >= n.hours) out.halfBelow = 'The half-day limit must be below the standard hours (' + n.hours + ').';
    if (!out.otAfter && !out.hours && n.otAfter < n.hours) out.otAfter = 'Overtime cannot start before the standard hours (' + n.hours + ').';
    return out;
  };
  var lastPolicy = null; /* the latest setPolicy: { prev, next }, so its undo restores only that change */
  A.setPolicy = function (v, by) {
    if (A.isLocked()) return { error: 'locked', message: A.lockedReason };
    var p = A.policyProblems(v); if (Object.keys(p).length) return { error: 'invalid', problems: p };
    var prev = {}, next = {}, k; for (k in A.policy) prev[k] = A.policy[k];
    A.policyFields.forEach(function (f) { A.policy[f.k] = +v[f.k]; });
    for (k in A.policy) next[k] = A.policy[k];
    lastPolicy = { prev: prev, next: next }; Object.defineProperty(prev, '__set', { value: true }); /* not enumerable: prev stays a plain copy */
    return { ok: true, prev: prev, by: by || D.me.name };
  };
  A.restorePolicy = function (prev) {
    if (A.isLocked()) return { error: 'locked', message: A.lockedReason };
    if (!prev || typeof prev !== 'object') return { error: 'changed', message: 'There is no earlier policy to go back to.' };
    var mine = lastPolicy && lastPolicy.prev === prev, changed = !!prev.__set && !mine;
    if (mine) for (var c in lastPolicy.next) if (A.policy[c] !== lastPolicy.next[c]) changed = true;
    if (changed) return { error: 'changed', message: 'The policy was changed again since. Nothing was undone.' };
    for (var k in prev) if (Object.prototype.hasOwnProperty.call(A.policy, k)) A.policy[k] = prev[k];
    if (mine) lastPolicy = null;
    return { ok: true };
  };

  /* ---------- who works where, and when ---------- */
  var OFFICE = { Bengaluru: ['09:30', '18:30'], Pune: ['09:00', '18:00'] };
  A.offices = ['Bengaluru', 'Pune'];
  A.shifts = [
    { id: 'morning', label: 'Morning', hours: '7 to 3', start: '07:00', end: '15:00' },
    { id: 'general', label: 'General', hours: '10 to 7', start: '10:00', end: '19:00' },
    { id: 'evening', label: 'Evening', hours: '2 to 10', start: '14:00', end: '22:00' }
  ];
  var shiftById = {}; A.shifts.forEach(function (s) { shiftById[s.id] = s; });
  A.shiftById = shiftById;

  /* Support desk roster: three groups that rotate one shift a week, each person with one weekly off (Mon 0 to Sat 5); Sunday is off for all */
  var ROSTER = [
    [['meera-ghosh', 2], ['divya', 0], ['kavya', 5], ['shreya-joshi', 1]],
    [['aditi-das', 0], ['gaurav-shah', 2], ['zoya-bhat', 4]],
    [['mohit-menon', 1], ['priya-reddy', 3], ['manish-kumar', 5]]
  ];
  var rosterOf = {}; ROSTER.forEach(function (g, gi) { g.forEach(function (m) { if (D.person[m[0]]) rosterOf[m[0]] = { group: gi, off: m[1] }; }); });
  var R = A.roster = { N: 2, edits: {}, published: {}, minRest: 11 };
  R.members = Object.keys(rosterOf).sort(function (a, b) { return rosterOf[a].group - rosterOf[b].group || rosterOf[a].off - rosterOf[b].off; });
  R.has = function (pid) { return !!rosterOf[pid]; };
  R.offDay = function (pid) { return rosterOf[pid] ? rosterOf[pid].off : null; };
  var weekIdx = function (k) { return Math.round((toD(mondayOf(k)) - toD('2026-11-02')) / (7 * 864e5)); };
  R.baseShift = function (pid, k) {
    var m = rosterOf[pid]; if (!m) return null; var dw = dowOf(k);
    if (dw === 6) return 'sun'; if (dw === m.off) return 'off';
    return A.shifts[(((m.group + weekIdx(k)) % 3) + 3) % 3].id;
  };
  R.shiftOf = function (pid, k) { var e = R.edits[k + '|' + pid]; return e || R.baseShift(pid, k); };
  R.published['2026-11-16'] = 'Fri 13 Nov'; R.published['2026-11-23'] = 'Fri 20 Nov'; /* Mon 30 Nov onwards is still a draft */
  R.weeks = ['2026-11-16', '2026-11-23', '2026-11-30', '2026-12-07'];
  R.isEditable = function (k) { return k > D.today; };

  var holidayOn = function (k, p) {
    var hs = D.holidays || [];
    for (var i = 0; i < hs.length; i++) {
      var h = hs[i]; if (h.date !== k || /^Optional/.test(h.note || '')) continue;
      var m = /^(\w+) office closed/.exec(h.note || ''); if (m && m[1] !== p.location) continue;
      return h;
    }
    return null;
  };
  var optionalOn = function (k) { var hs = D.holidays || []; for (var i = 0; i < hs.length; i++) if (hs[i].date === k && /^Optional/.test(hs[i].note || '')) return hs[i]; return null; };
  var leaveOn = function (pid, k) {
    var rs = D.timeoff.requests;
    for (var i = 0; i < rs.length; i++) {
      var r = rs[i]; if (r.person === pid && r.status === 'Approved' && r.start <= k && r.end >= k) {
        var t = D.timeoff.types.filter(function (x) { return x.id === r.type; })[0]; return { id: r.id, type: t ? t.name : r.type };
      }
    }
    return null;
  };
  /* a day that feeds loss of pay in the payroll run: an unpaid absence in a month where D.payOf shows loss of pay */
  var lopDay = function (pid, k) {
    var s = SCRIPT[pid + '|' + k], p = D.person[pid]; if (!s || s.none !== 'absent' || !p || !D.payOf) return false;
    var pay = D.payOf(p, String(k).slice(0, 7));
    return !!(pay && (pay.reasons || []).some(function (x) { return /^Loss of pay/.test(x); }));
  };
  var lopMessage = function (pid, k) { var p = D.person[pid]; return (p ? p.name + '’s ' : '') + label(k) + ' counts as loss of pay in the November run. Change it through the payroll task, not here.'; };
  A.isLopDay = function (pid, k) { return lopDay(pid, k); };
  var expected = function (p, k) {
    var dw = dowOf(k), sh = null;
    if (rosterOf[p.id]) { sh = R.shiftOf(p.id, k); if (sh === 'sun' || sh === 'off') return { kind: 'weekend', label: dw === 6 ? 'Weekend' : 'Weekly off' }; }
    else if (dw > 4) return { kind: 'weekend', label: 'Weekend' };
    var h = holidayOn(k, p); if (h) return { kind: 'holiday', label: h.title };
    var s = sh ? shiftById[sh] : null, o = OFFICE[p.location] || OFFICE.Bengaluru;
    return { kind: 'work', start: t2m(s ? s.start : o[0]), end: t2m(s ? s.end : o[1]), shift: sh };
  };

  /* ---------- scripted days (they agree with Time off and the payroll tasks) ---------- */
  var TASK_OF = { 'arjun|2026-11-20': 'checkouts', 'sneha|2026-11-20': 'checkouts-sneha' };
  var SCRIPT = {
    'arjun|2026-11-20': { in: '09:12', out: null, force: true },
    'sneha|2026-11-20': { in: '09:40', out: null, force: true }, /* came in on an approved leave day to hand over a file, then forgot to check out */
    'tanvi|2026-11-12': { none: 'absent' }, 'tanvi|2026-11-13': { none: 'absent' }, /* the 2 loss-of-pay days in the November run */
    'nandini-chopra|2026-11-19': { none: 'nopunch' }, 'karthik-hegde|2026-11-18': { none: 'nopunch' },
    'varun-chopra|2026-11-23': { none: 'notyet' }, 'tara-desai|2026-11-23': { none: 'notyet' }, 'abhishek-pillai|2026-11-23': { none: 'notyet' },
    'pallavi-patil|2026-11-17': { in: '10:41', out: '19:44' }, 'zoya-menon|2026-11-16': { in: '10:02', out: '18:35' }, 'dev-kumar|2026-11-09': { in: '10:12', out: '18:50' },
    'irfan-das|2026-11-19': { in: '09:05', out: '13:40' },
    'riya-bhat|2026-11-05': { in: '09:36', out: '18:44' }, 'omkar-desai|2026-11-12': { in: '10:05', out: '17:40', mode: 'onsite' }, 'aditi-shah|2026-11-10': { in: '09:28', out: '18:20' }
  };
  A.over = {}; /* corrections and approved fixes: person|date -> { in, out, mode } */

  var gen = function (p, k, ex) {
    var key = p.id + '|' + k, dept = p.department;
    var wfhP = dept === 'Engineering' || dept === 'Design' || dept === 'People' ? 0.1 : dept === 'Operations' || dept === 'Support' ? 0.02 : 0.05;
    var r1 = rnd(key + 'a'), r2 = rnd(key + 'b'), r3 = rnd(key + 'c'), r4 = rnd(key + 'd');
    var mode = r1 < wfhP ? 'wfh' : (dept === 'Sales' && r1 > 0.975 ? 'onsite' : 'office');
    var habit = rnd(p.id + 'habit') < 0.16 ? 0.26 : 0.07; /* a few people are often a little late */
    var late = mode === 'office' && r2 < habit;
    var inM = ex.start + (late ? 16 + Math.floor(r3 * 44) : Math.floor(r3 * 30) - 18);
    if (mode !== 'office') inM = ex.start + Math.floor(r3 * 40) - 15;
    var outM = ex.end + Math.floor(r4 * 45) - 8 + (rnd(key + 'e') < 0.07 ? 60 + Math.floor(rnd(key + 'f') * 90) : 0) + (late ? Math.floor((inM - ex.start) / 2) : 0);
    if (mode === 'office' && rnd(key + 'g') < 0.02) outM = inM + 270; /* a half day */
    if (outM < inM + 120) outM = inM + 480;
    return { in: m2t(inM), out: m2t(outM), mode: mode };
  };
  var recOf = function (p, k, ex) {
    var key = p.id + '|' + k, s = SCRIPT[key], r = null;
    if (s && s.none) r = { none: s.none };
    else if (s) r = { in: s.in, out: s.out, mode: s.mode || 'office', force: !!s.force };
    else if (k <= D.today && ex.kind === 'work') r = gen(p, k, ex);
    var o = A.over[key];
    if (o) { r = { in: o.in !== undefined ? o.in : (r && r.in) || null, out: o.out !== undefined ? o.out : (r && r.out) || null, mode: o.mode || (r && r.mode) || 'office', force: !!(r && r.force) }; if (k === D.today && !r.out) r.today = true; }
    if (r && k === D.today && !r.none && !o) {
      var nowM = t2m(A.now);
      if (t2m(r.in) > nowM) r = { none: 'notyet' };
      else if (r.out && t2m(r.out) > nowM) r = { in: r.in, out: null, mode: r.mode, today: true };
    }
    return r;
  };

  var TONE = { present: 'success', late: 'warning', wfh: 'info', onsite: 'info', half: 'warning', leave: 'info', holiday: '', weekend: '', missing: 'danger', nopunch: 'warning', absent: 'danger', notyet: 'warning', scheduled: '', notjoined: '' };
  var WORD = { present: 'Present', late: 'Late', wfh: 'Work from home', onsite: 'Client site', half: 'Half day', leave: 'On leave', holiday: 'Holiday', weekend: 'Weekend', missing: 'Missing check-out', nopunch: 'No punch', absent: 'Absent', notyet: 'Not checked in', scheduled: 'Scheduled', notjoined: 'Not joined' };
  A.words = WORD; A.tones = TONE;
  var worked = function (inM, outM) { var span = outM - inM, brk = span >= 540 ? 60 : span >= 360 ? 30 : 0; return Math.max(0, span - brk); };

  /* the day record: A.dayOf(personId, 'YYYY-MM-DD') */
  A.dayOf = function (pid, k) {
    var p = D.person[pid]; if (!p) return null;
    var d = { person: pid, date: k, status: '', label: '', tone: '', in: null, out: null, mins: 0, ot: 0, late: 0, mode: '', leaveType: '', note: '', task: '', open: false, att: 0, exp: 0, editable: false, requestId: '' };
    var set = function (st, note) { d.status = st; d.label = WORD[st]; d.tone = TONE[st]; if (note) d.note = note; return d; };
    if (p.start > k) return set('notjoined', 'Joined ' + label(p.start));
    var ex = expected(p, k), lv = ex.kind === 'work' ? leaveOn(pid, k) : null, opt = optionalOn(k);
    if (opt && ex.kind === 'work') d.note = 'Optional holiday: ' + opt.title;
    if (ex.kind !== 'work') { set(ex.kind, ex.label); d.label = ex.kind === 'holiday' ? 'Holiday' : ex.label; return d; }
    d.shift = ex.shift; d.schedStart = m2t(ex.start); d.schedEnd = m2t(ex.end);
    var rec = recOf(p, k, ex), hasIn = rec && rec.in;
    if (lv && !(rec && rec.force)) { d.leaveType = lv.type; return set('leave', lv.type); }
    if (k > D.today) return set('scheduled');
    d.editable = true;
    if (!hasIn) return (d.exp = 1, set(rec && rec.none ? rec.none : (k === D.today ? 'notyet' : 'nopunch'), rec && rec.none === 'absent' ? 'Unpaid. Counted in November loss of pay.' : ''));
    d.in = rec.in; d.out = rec.out || null; d.mode = rec.mode || 'office';
    var inM = t2m(d.in), outM = d.out ? t2m(d.out) : null, pol = A.policy;
    d.late = Math.max(0, inM - ex.start);
    if (!d.out) {
      if (rec.today) { d.open = true; d.mins = worked(inM, t2m(A.now)); d.exp = 1; d.att = 1; return set(d.mode === 'wfh' ? 'wfh' : d.mode === 'onsite' ? 'onsite' : d.late > pol.grace ? 'late' : 'present', 'Still working at ' + A.now); }
      var tk = TASK_OF[pid + '|' + k]; d.task = tk || '';
      if (lv) { d.leaveType = lv.type; d.note = 'Approved ' + lv.type.toLowerCase() + ' on this day. Came in, no check-out.'; d.exp = 0; d.att = 0; }
      else { d.exp = 1; d.att = 1; d.note = 'Checked in ' + d.in + ', no check-out.'; }
      return set('missing', d.note);
    }
    d.mins = worked(inM, outM); d.exp = 1; d.att = 1;
    var extra = d.mins - pol.otAfter * 60; d.ot = d.mode !== 'onsite' && extra >= pol.otMin ? extra : 0;
    if (d.mode === 'wfh') return set('wfh');
    if (d.mode === 'onsite') return set('onsite');
    if (d.mins < pol.halfBelow * 60) { d.att = 0.5; return set('half'); }
    if (d.late > pol.grace) return set('late', d.late + ' min after ' + d.schedStart);
    return set('present');
  };
  A.hoursText = function (mins) { if (!mins) return '0h'; var h = Math.floor(mins / 60), m = mins % 60; return h + 'h' + (m ? ' ' + pad2(m) + 'm' : ''); };

  A.weekOf = function (pid, monday) {
    var days = [], hours = 0, ot = 0, att = 0, exp = 0, leave = 0, missing = 0, late = 0;
    for (var i = 0; i < 7; i++) {
      var d = A.dayOf(pid, addDays(monday, i)); days.push(d);
      hours += d.mins; ot += d.ot; att += d.att; exp += d.exp; if (d.status === 'leave') leave++; if (d.status === 'missing') missing++; if (d.status === 'late') late++;
    }
    return { person: pid, monday: monday, days: days, mins: hours, hours: round1(hours / 60), otMins: ot, overtime: round1(ot / 60), attended: att, expected: exp, leave: leave, missing: missing, late: late };
  };
  A.monthOf = function (pid) {
    var days = A.days.map(function (k) { return A.dayOf(pid, k); }), s = { person: pid, days: days, mins: 0, ot: 0, att: 0, exp: 0, late: 0, leave: 0, wfh: 0, half: 0, absent: 0, missing: 0 };
    days.forEach(function (d) { s.mins += d.mins; s.ot += d.ot; s.att += d.att; s.exp += d.exp; if (d.status === 'late') s.late++; if (d.status === 'leave') s.leave++; if (d.status === 'wfh') s.wfh++; if (d.status === 'half') s.half++; if (d.status === 'absent' || d.status === 'nopunch') s.absent++; if (d.status === 'missing') s.missing++; });
    s.hours = round1(s.mins / 60); s.overtime = round1(s.ot / 60); s.rate = s.exp ? Math.round(1000 * s.att / s.exp) / 10 : null;
    return s;
  };

  /* ---------- the day, for everyone ---------- */
  A.people = function () { return D.people.slice(); };
  A.workingOn = function (k) { return D.people.filter(function (p) { var s = A.dayOf(p.id, k).status; return s !== 'weekend' && s !== 'holiday' && s !== 'notjoined'; }); };
  A.isNoWorkDay = function (k) { return A.workingOn(k).length === 0; };
  A.summary = function (k) {
    k = k || D.today;
    var c = { date: k, expected: 0, present: 0, wfh: 0, onsite: 0, leave: 0, late: 0, half: 0, notYet: 0, absent: 0, missing: 0, open: 0, officeHoliday: 0 }, list = [], someoneWorks = !A.isNoWorkDay(k);
    D.people.forEach(function (p) {
      var d = A.dayOf(p.id, k), s = d.status; if (s === 'weekend' || s === 'holiday' || s === 'notjoined' || s === 'scheduled') { if (s === 'scheduled') c.expected++; if (s === 'holiday' && someoneWorks) c.officeHoliday++; return; }
      c.expected++;
      if (s === 'present' || s === 'late' || s === 'half') c.present++; if (s === 'late') c.late++; if (s === 'half') c.half++;
      if (s === 'wfh') c.wfh++; if (s === 'onsite') c.onsite++; if (s === 'leave') c.leave++;
      if (s === 'notyet') c.notYet++; if (s === 'nopunch' || s === 'absent') c.absent++;
      if (s === 'missing') { c.missing++; if (d.task && D.isOpen(d.task)) c.open++; }
    });
    c.rate = c.expected - c.leave > 0 ? Math.round(1000 * (c.present + c.wfh + c.onsite) / (c.expected - c.leave)) / 10 : null;
    return c;
  };
  A.lateOn = function (k) {
    var out = []; D.people.forEach(function (p) { var d = A.dayOf(p.id, k); if (d.status === 'late') out.push({ person: p.id, in: d.in, late: d.late, office: p.location, sched: d.schedStart }); });
    return out.sort(function (a, b) { return b.late - a.late || (a.person > b.person ? 1 : -1); });
  };
  /* who is out: on leave, on a holiday at their own office while others work, or absent (no punch on a past day).
     Working from home or at a client site is working, so it is not here (A.remoteOn); not checked in yet today is A.notInOn. */
  var listOf = function (k, keep, order) {
    var out = []; D.people.forEach(function (p) { var d = A.dayOf(p.id, k), s = d.status; if (keep.indexOf(s) > -1) out.push({ person: p.id, status: s, label: d.label, tone: d.tone, note: d.note, office: p.location }); });
    return out.sort(function (a, b) { return (order[a.status] || 0) - (order[b.status] || 0) || (a.person > b.person ? 1 : -1); });
  };
  A.outOn = function (k) { return listOf(k, A.isNoWorkDay(k) ? ['leave', 'absent', 'nopunch'] : ['leave', 'holiday', 'absent', 'nopunch'], { leave: 0, holiday: 1, absent: 2, nopunch: 2 }); };
  A.remoteOn = function (k) { return listOf(k, ['wfh', 'onsite'], { wfh: 0, onsite: 1 }); };
  A.notInOn = function (k) { return listOf(k, ['notyet'], {}); };
  A.missingOn = function (k) { return listOf(k, ['missing'], {}); };
  A.byOffice = function (k) {
    return A.offices.map(function (o) {
      var c = { office: o, expected: 0, present: 0, wfh: 0, leave: 0, late: 0, notYet: 0 };
      D.people.forEach(function (p) {
        if (p.location !== o) return; var s = A.dayOf(p.id, k).status; if (s === 'weekend' || s === 'holiday' || s === 'notjoined' || s === 'scheduled') return; c.expected++;
        if (s === 'present' || s === 'late' || s === 'half') c.present++; if (s === 'late') c.late++; if (s === 'wfh' || s === 'onsite') c.wfh++; if (s === 'leave') c.leave++; if (s === 'notyet' || s === 'nopunch' || s === 'absent') c.notYet++;
      });
      return c;
    });
  };
  /* every check-out still missing on a past day in November, with the payroll task that decides pay */
  A.missingCheckouts = function () {
    var out = []; D.people.forEach(function (p) { A.days.forEach(function (k) { if (k >= D.today) return; var d = A.dayOf(p.id, k); if (d.status === 'missing') out.push({ person: p.id, date: k, task: d.task, open: d.task ? D.isOpen(d.task) : true, decision: d.task ? D.decisionOf(d.task) : null }); }); });
    return out;
  };
  A.counts = function () {
    var s = A.summary(D.today), miss = A.missingCheckouts(), rq = A.requests;
    return {
      date: D.today, people: D.people.length, present: s.present, wfh: s.wfh, onsite: s.onsite, leave: s.leave, late: s.late, half: s.half, notYet: s.notYet, absent: s.absent, rate: s.rate,
      missingCheckouts: miss.length, missingOpen: miss.filter(function (m) { return m.open; }).length,
      pending: rq.filter(function (r) { return !r.task && r.status === 'Pending' && !A.requestStatus(r).closed; }).length,
      closedByLock: rq.filter(function (r) { return !r.task && A.requestStatus(r).closed; }).length,
      waitingOnTask: rq.filter(function (r) { return r.task && A.requestStatus(r).open; }).length
    };
  };

  /* ---------- the log of corrections ---------- */
  A.log = [];
  var logAdd = function (e) { A.logSeq++; e.id = 'LG-' + (200 + A.logSeq); A.log.unshift(e); return e; };
  /* actions are stamped with the wall clock on D.today, as D.clock() stamps payroll, onboarding and hiring; A.now stays the rules clock */
  var stampOf = function () { return D.clock ? D.clock() : A.nowLabel(); };

  /* HR corrects a check-in or check-out. change: { in?, out? } as 'HH:MM'. */
  A.correct = function (pid, k, change, reason, by) {
    var p = D.person[pid]; change = change || {};
    if (!p) return { error: 'unknown' };
    if (A.isLocked() && k.slice(0, 7) === A.month) return { error: 'locked' };
    if (k > D.today || A.days.indexOf(k) < 0) return { error: 'future' };
    var d = A.dayOf(pid, k);
    if (!d.editable) return { error: 'day', day: d };
    if (d.task) return { error: 'task', task: d.task };
    if (lopDay(pid, k)) return { error: 'lop', message: lopMessage(pid, k) };
    var nin = change.in !== undefined ? change.in : d.in, nout = change.out !== undefined ? change.out : d.out;
    if (change.in !== undefined && t2m(change.in) == null) return { error: 'time', field: 'in' };
    if (change.out !== undefined && change.out !== '' && change.out !== null && t2m(change.out) == null) return { error: 'time', field: 'out' };
    if (nout === '') nout = null;
    if (!nin) return { error: 'time', field: 'in' };
    /* a past day needs a check-out: clearing one, or leaving none, makes a missing check-out that no payroll task tracks */
    if (k < D.today && !nout) return { error: 'time', field: 'out', message: d.out ? 'A past day keeps its check-out. Enter the right time instead of clearing it.' : 'Add the check-out time. A past day needs both times.' };
    if (nout && t2m(nout) <= t2m(nin)) return { error: 'order' };
    if (k === D.today && ((nout && t2m(nout) > t2m(A.now)) || t2m(nin) > t2m(A.now))) return { error: 'future', field: 'now' };
    if (nin === d.in && (nout || null) === (d.out || null)) return { error: 'nochange' };
    if (String(reason || '').trim().length < 5) return { error: 'reason' };
    var key = pid + '|' + k, prevOver = A.over[key] || null;
    A.over[key] = { in: nin, out: nout, mode: d.mode || 'office' };
    var e = logAdd({ kind: 'correction', person: pid, date: k, from: { in: d.in, out: d.out }, to: { in: nin, out: nout }, reason: String(reason).trim(), by: by || D.me.name, at: stampOf(), prevOver: prevOver });
    return { ok: true, entry: e, day: A.dayOf(pid, k) };
  };
  A.canUndoCorrect = function (id) {
    if (A.isLocked()) return false;
    var e = A.log.filter(function (x) { return x.id === id; })[0]; if (!e || e.kind !== 'correction' || e.undone) return false;
    var o = A.over[e.person + '|' + e.date]; if (!o || o.in !== e.to.in || (o.out || null) !== (e.to.out || null)) return false;
    return !A.log.some(function (x) { return x !== e && x.person === e.person && x.date === e.date && !x.undone && A.log.indexOf(x) < A.log.indexOf(e); });
  };
  A.undoCorrect = function (id) {
    if (A.isLocked()) return { error: 'locked' };
    if (!A.canUndoCorrect(id)) return { error: 'changed' };
    var e = A.log.filter(function (x) { return x.id === id; })[0], key = e.person + '|' + e.date;
    if (e.prevOver) A.over[key] = e.prevOver; else delete A.over[key];
    A.log.splice(A.log.indexOf(e), 1); return { ok: true };
  };
  A.logFor = function (pids, monday) {
    var end = addDays(monday, 6); return A.log.filter(function (e) { return pids.indexOf(e.person) > -1 && e.date >= monday && e.date <= end; });
  };

  /* ---------- regularisation requests ---------- */
  A.kinds = { punch: 'Missed punch', checkout: 'Forgot to check out', site: 'Client site', time: 'Wrong time' };
  A.requests = [
    { id: 'RG-122', person: 'pallavi-patil', date: '2026-11-17', kind: 'time', change: { in: '09:28' }, reason: 'The door reader at the Whitefield gate was down until 10:45. I was at my desk by 9:30 and my first commit is from 9:41.', raised: '2026-11-18', status: 'Pending' },
    { id: 'RG-121', person: 'karthik-hegde', date: '2026-11-18', kind: 'punch', change: { in: '09:40', out: '18:50' }, reason: 'I forgot to punch in and out. The design review and the stand-up notes show I was in the office all day.', raised: '2026-11-19', status: 'Pending' },
    { id: 'RG-120', person: 'nandini-chopra', date: '2026-11-19', kind: 'site', change: { in: '10:00', out: '17:30', mode: 'onsite' }, reason: 'Customer visit at Aster Retail, Koramangala. The visit is logged in the account notes.', raised: '2026-11-20', status: 'Pending' },
    { id: 'RG-119', person: 'irfan-das', date: '2026-11-19', kind: 'time', change: { out: '18:10' }, reason: 'I left at 1:40 pm for a doctor visit and worked from home until 6:10 pm. My VPN session shows it.', raised: '2026-11-20', status: 'Pending' },
    { id: 'RG-118', person: 'arjun', date: '2026-11-20', kind: 'checkout', change: { out: '18:40' }, reason: 'I left at about 6:40 pm and forgot to check out on the way.', raised: '2026-11-21', status: 'Pending', task: 'checkouts' },
    { id: 'RG-117', person: 'sneha', date: '2026-11-20', kind: 'checkout', change: { out: '11:50' }, reason: 'I was on casual leave but came in for two hours to hand over a file. I left at 11:50 and forgot to check out.', raised: '2026-11-21', status: 'Pending', task: 'checkouts-sneha' },
    { id: 'RG-114', person: 'aditi-shah', date: '2026-11-10', kind: 'checkout', change: { out: '18:20' }, reason: 'Forgot to check out after the quarter-end close call.', raised: '2026-11-11', status: 'Approved', decidedBy: 'Aarav Rao', decidedAt: 'Wed 11 Nov, 10:05 am', note: '' },
    { id: 'RG-113', person: 'omkar-desai', date: '2026-11-12', kind: 'site', change: { in: '10:05', out: '17:40', mode: 'onsite' }, reason: 'Statutory audit at the Hosur plant. Auditor visit letter attached.', raised: '2026-11-13', status: 'Approved', decidedBy: 'Aarav Rao', decidedAt: 'Fri 13 Nov, 11:30 am', note: '' },
    { id: 'RG-112', person: 'riya-bhat', date: '2026-11-05', kind: 'punch', change: { in: '09:36', out: '18:44' }, reason: 'Phone battery died, so I could not use the app to punch. I was in the office.', raised: '2026-11-06', status: 'Approved', decidedBy: 'Aarav Rao', decidedAt: 'Fri 6 Nov, 3:15 pm', note: '' },
    { id: 'RG-116', person: 'dev-kumar', date: '2026-11-09', kind: 'time', change: { in: '09:30' }, reason: 'The app showed a late mark but I was on time.', raised: '2026-11-10', status: 'Sent back', decidedBy: 'Aarav Rao', decidedAt: 'Tue 10 Nov, 5:40 pm', note: 'No evidence is attached. Add a screenshot of the door log or a message from that morning and raise it again.' },
    { id: 'RG-115', person: 'zoya-menon', date: '2026-11-16', kind: 'time', change: { in: '09:00' }, reason: 'Heavy traffic on the Pune ring road.', raised: '2026-11-17', status: 'Sent back', decidedBy: 'Aarav Rao', decidedAt: 'Tue 17 Nov, 2:20 pm', note: 'Traffic does not change a punch time. If it happens often, talk to your manager about flexible start.' }
  ];
  var SEEDFROM = { 'RG-114': { in: '09:28', out: null }, 'RG-113': { in: null, out: null }, 'RG-112': { in: null, out: null } };
  /* what the approved ones did to the day, so the timesheet and the log show it from the start */
  A.requests.filter(function (r) { return r.status === 'Approved'; }).forEach(function (r) {
    var d0 = A.dayOf(r.person, r.date);
    logAdd({ kind: 'request', person: r.person, date: r.date, from: SEEDFROM[r.id], to: { in: r.change.in || d0.in, out: r.change.out || d0.out }, reason: r.reason, by: r.decidedBy, at: r.decidedAt, req: r.id });
  });

  A.requestById = function (id) { return A.requests.filter(function (r) { return r.id === id; })[0] || null; };
  /* the status the person sees: payroll tasks own their pay decision, so the word follows the task */
  A.requestStatus = function (r) {
    if (r.task) {
      var dec = D.decisionOf(r.task), open = D.isOpen(r.task);
      if (!dec) return { word: 'Waiting on the payroll task', tone: 'warning', open: true, task: r.task };
      return { word: dec.status, tone: dec.tone || 'info', open: open, task: r.task, by: dec.by };
    }
    /* once the run is locked, a pending request for a November day can no longer be decided: it shows closed, with the reason */
    if (r.status === 'Pending' && A.isLocked() && r.date.slice(0, 7) === A.month) return { word: 'Closed: run locked', tone: '', open: false, closed: true, task: '', reason: A.lockedReason };
    return { word: r.status, tone: r.status === 'Approved' ? 'success' : r.status === 'Sent back' ? 'danger' : 'warning', open: r.status === 'Pending', task: '' };
  };
  A.changeText = function (r) {
    var c = r.change, bits = [];
    if (c.in) bits.push('In ' + c.in); if (c.out) bits.push('Out ' + c.out); if (c.mode === 'onsite') bits.push('Client site');
    return bits.join(', ');
  };
  A.requestsFor = function (pid) { return A.requests.filter(function (r) { return r.person === pid; }); };
  var nextReq = function () { return 'RG-' + (Math.max.apply(null, A.requests.map(function (r) { return +r.id.slice(3); }).concat([122])) + 1); };

  /* self-service: an employee asks to fix a day. change: { in?, out?, mode? } */
  A.requestFix = function (pid, k, change, reason) {
    var p = D.person[pid]; change = change || {};
    if (!p) return { error: 'unknown' };
    if (A.isLocked() && String(k).slice(0, 7) === A.month) return { error: 'locked' };
    if (A.days.indexOf(k) < 0 || k > D.today) return { error: 'future' };
    var d = A.dayOf(pid, k);
    if (!d.editable) return { error: 'day' };
    if (change.in !== undefined && t2m(change.in) == null) return { error: 'time', field: 'in' };
    if (change.out !== undefined && t2m(change.out) == null) return { error: 'time', field: 'out' };
    if (change.in === undefined && change.out === undefined) return { error: 'empty' };
    if (lopDay(pid, k)) return { error: 'lop', message: lopMessage(pid, k) };
    var nin = change.in !== undefined ? change.in : d.in, nout = change.out !== undefined ? change.out : d.out;
    if (nin && nout && t2m(nout) <= t2m(nin)) return { error: 'order' };
    if (k < D.today && !TASK_OF[pid + '|' + k] && !nout) return { error: 'time', field: 'out', message: 'Add the check-out time. A past day needs both times.' };
    if (A.requests.some(function (r) { return r.person === pid && r.date === k && A.requestStatus(r).open; })) return { error: 'duplicate' };
    if (String(reason || '').trim().length < 5) return { error: 'reason' };
    var kind = change.mode === 'onsite' ? 'site' : change.in !== undefined && change.out !== undefined ? 'punch' : change.out !== undefined && !d.out ? 'checkout' : 'time';
    var r = { id: nextReq(), person: pid, date: k, kind: kind, change: {}, reason: String(reason).trim(), raised: D.today, status: 'Pending' };
    if (change.in !== undefined) r.change.in = change.in; if (change.out !== undefined) r.change.out = change.out; if (change.mode) r.change.mode = change.mode;
    if (TASK_OF[pid + '|' + k] && d.status === 'missing') r.task = TASK_OF[pid + '|' + k];
    A.requests.unshift(r); return { ok: true, request: r };
  };
  /* HR approves or sends back. Pay decisions stay on the task page: requests tied to a task are refused here. */
  A.decide = function (id, action, note, by) {
    var r = A.requestById(id); if (!r) return { error: 'unknown' };
    if (r.task) return { error: 'task', task: r.task };
    if (r.status !== 'Pending') return { error: 'decided' };
    if (A.isLocked() && r.date.slice(0, 7) === A.month) return { error: 'locked' };
    if (action !== 'approve' && action !== 'back') return { error: 'action' };
    note = String(note || '').trim(); if (action === 'back' && note.length < 3) return { error: 'note' };
    var snap = { id: id, prev: { status: r.status, decidedBy: r.decidedBy, decidedAt: r.decidedAt, note: r.note }, key: r.person + '|' + r.date, prevOver: A.over[r.person + '|' + r.date] || null, logLen: A.log.length, action: action };
    if (action === 'approve') {
      var d = A.dayOf(r.person, r.date);
      if (!d.editable) return { error: 'day' };
      if (lopDay(r.person, r.date)) return { error: 'lop', message: lopMessage(r.person, r.date) };
      var nIn = r.change.in !== undefined ? r.change.in : d.in, nOut = r.change.out !== undefined ? r.change.out : d.out;
      if (!nIn || (r.date < D.today && !nOut)) return { error: 'day', message: 'Approving this would leave ' + label(r.date) + ' without a ' + (nIn ? 'check-out' : 'check-in') + '. Send it back and ask for both times.' };
      A.over[snap.key] = { in: nIn, out: nOut, mode: r.change.mode || d.mode || 'office' };
      snap.set = A.over[snap.key];
      snap.logged = logAdd({ kind: 'request', person: r.person, date: r.date, from: { in: d.in, out: d.out }, to: { in: A.over[snap.key].in, out: A.over[snap.key].out }, reason: r.reason, by: by || D.me.name, at: stampOf(), req: id });
    }
    r.status = action === 'approve' ? 'Approved' : 'Sent back'; r.decidedBy = by || D.me.name; r.decidedAt = stampOf(); r.note = note;
    snap.after = r.status;
    return { ok: true, snap: snap, request: r };
  };
  A.undoDecide = function (snap) {
    var r = A.requestById(snap.id); if (!r) return { error: 'unknown' };
    if (A.isLocked()) return { error: 'locked' };
    if (r.status !== snap.after) return { error: 'changed' };
    if (snap.action === 'approve') {
      var later = A.log.indexOf(snap.logged) < 0 || A.log.some(function (x) { return x !== snap.logged && x.person === r.person && x.date === r.date && !x.undone && A.log.indexOf(x) < A.log.indexOf(snap.logged); });
      if (A.over[snap.key] !== snap.set || later) return { error: 'changed', message: 'The day was changed after the approval. Undo that change first.' };
    }
    r.status = snap.prev.status; r.decidedBy = snap.prev.decidedBy; r.decidedAt = snap.prev.decidedAt; r.note = snap.prev.note || '';
    if (snap.action === 'approve') { if (snap.prevOver) A.over[snap.key] = snap.prevOver; else delete A.over[snap.key]; var i = A.log.indexOf(snap.logged); if (i > -1) A.log.splice(i, 1); }
    return { ok: true };
  };

  /* self-service clock: today only */
  A.clockIn = function (pid) {
    var p = D.person[pid]; if (!p) return { error: 'unknown' };
    var d = A.dayOf(pid, D.today);
    if (!d.editable) return { error: d.status === 'leave' ? 'You are on approved leave today.' : d.status === 'holiday' || d.status === 'weekend' ? 'Today is not a working day for you.' : 'You cannot check in today.' };
    if (d.in) return { error: 'You checked in at ' + d.in + '.' };
    if (A.isLocked()) return { error: 'locked' };
    A.over[pid + '|' + D.today] = { in: A.now, out: null, mode: 'office' }; return { ok: true, at: A.now, day: A.dayOf(pid, D.today) };
  };
  A.clockOut = function (pid) {
    var p = D.person[pid]; if (!p) return { error: 'unknown' };
    var d = A.dayOf(pid, D.today);
    if (!d.in) return { error: 'You have not checked in today.' };
    if (!d.open && d.out) return { error: 'You checked out at ' + d.out + '.' };
    if (A.isLocked()) return { error: 'locked' };
    if (t2m(A.now) <= t2m(d.in)) return { error: 'You checked in at ' + d.in + '. Check out later.' };
    A.over[pid + '|' + D.today] = { in: d.in, out: A.now, mode: d.mode || 'office' }; return { ok: true, at: A.now, day: A.dayOf(pid, D.today) };
  };

  /* ---------- reports ---------- */
  A.departments = function () { var o = []; D.people.forEach(function (p) { if (o.indexOf(p.department) < 0) o.push(p.department); }); return o.sort(); };
  A.report = function () {
    var rows = {}, upTo = D.today;
    A.departments().forEach(function (dep) { rows[dep] = { department: dep, people: 0, att: 0, exp: 0, late: 0, mins: 0, daysWorked: 0, ot: 0, wfh: 0, absent: 0, inoff: 0 }; });
    D.people.forEach(function (p) {
      var r = rows[p.department]; r.people++;
      A.days.forEach(function (k) {
        if (k > upTo) return; var d = A.dayOf(p.id, k); r.att += d.att; r.exp += d.exp; if (d.status === 'late') r.late++; if (d.status === 'late' || d.status === 'present') r.inoff++; if (d.status === 'wfh') r.wfh++; if (d.status === 'absent' || d.status === 'nopunch') r.absent++;
        if (d.mins && !d.open) { r.mins += d.mins; r.daysWorked++; } r.ot += d.ot;
      });
    });
    return A.departments().map(function (dep) {
      var r = rows[dep];
      return { department: dep, people: r.people, rate: r.exp ? Math.round(1000 * r.att / r.exp) / 10 : null, ontime: r.inoff ? Math.round(1000 * (r.inoff - r.late) / r.inoff) / 10 : null, late: r.late, wfh: r.wfh, absent: r.absent, avgHours: r.daysWorked ? round1(r.mins / r.daysWorked / 60) : null, overtime: round1(r.ot / 60) };
    });
  };
  A.dailyTrend = function () {
    return A.days.filter(function (k) { return k <= D.today && !A.isNoWorkDay(k); }).map(function (k) { var s = A.summary(k); return { date: k, late: s.late, rate: s.rate, present: s.present, wfh: s.wfh, inoffice: s.present }; });
  };
  A.totals = function () {
    var rows = A.report(), n = 0, att = 0, exp = 0, late = 0, mins = 0, days = 0, ot = 0;
    D.people.forEach(function (p) { A.days.forEach(function (k) { if (k > D.today) return; var d = A.dayOf(p.id, k); att += d.att; exp += d.exp; if (d.status === 'late') late++; if (d.mins && !d.open) { mins += d.mins; days++; } ot += d.ot; }); n++; });
    return { rate: exp ? Math.round(1000 * att / exp) / 10 : null, late: late, avgHours: days ? round1(mins / days / 60) : null, overtime: round1(ot / 60), departments: rows.length };
  };

  /* ---------- Support roster: view, swap, publish ---------- */
  var cellOf = function (pid, k) {
    var p = D.person[pid], sh = R.shiftOf(pid, k);
    if (p.start > k) return { iso: k, kind: 'notjoined', label: 'Not joined' };
    if (sh === 'sun' || sh === 'off') return { iso: k, kind: 'off', label: sh === 'sun' ? 'Off' : 'Weekly off' };
    var h = holidayOn(k, p); if (h) return { iso: k, kind: 'holiday', label: 'Holiday' };
    var lv = leaveOn(pid, k); if (lv) return { iso: k, kind: 'leave', label: 'Leave', leave: lv.type };
    return { iso: k, kind: 'shift', shift: sh, label: shiftById[sh].label };
  };
  R.week = function (monday) {
    var days = []; for (var i = 0; i < 6; i++) days.push(addDays(monday, i));
    var rows = R.members.map(function (pid) { return { person: pid, off: R.offDay(pid), cells: days.map(function (k) { return cellOf(pid, k); }) }; });
    var coverage = days.map(function (k) {
      var counts = { morning: 0, general: 0, evening: 0 }; rows.forEach(function (r) { var c = r.cells[days.indexOf(k)]; if (c.kind === 'shift') counts[c.shift]++; });
      var short = A.shifts.filter(function (s) { return counts[s.id] < R.N; }).map(function (s) { return s.id; });
      return { iso: k, counts: counts, short: short };
    });
    return { monday: monday, days: days, rows: rows, coverage: coverage, published: R.published[monday] || null, draft: !R.published[monday], shortfalls: coverage.filter(function (c) { return c.short.length; }) };
  };
  R.notifyList = function (monday) {
    var wk = R.week(monday);
    return wk.rows.filter(function (r) { return r.cells.some(function (c) { return c.kind === 'shift'; }); }).map(function (r) { return r.person; });
  };
  var restOk = function (pid, k, shift) {
    var prev = R.shiftOf(pid, addDays(k, -1)), next = R.shiftOf(pid, addDays(k, 1));
    if (shift === 'morning' && prev === 'evening') return 'Evening the day before ends at 10 pm, and Morning starts at 7 am. That is 9 hours of rest, and the minimum is ' + R.minRest + '.';
    if (shift === 'evening' && next === 'morning') return 'Morning follows the next day at 7 am, only 9 hours after an Evening ends. The minimum is ' + R.minRest + '.';
    return '';
  };
  /* check a swap or move without applying it: { error, message } or { ok, moves: [{ person, from, to }] } */
  R.check = function (o) {
    var pid = o.person, k = o.iso, to = o.shift, wid = o.with || '';
    var fail = function (error, message) { return { error: error, message: message }; };
    if (!pid || !D.person[pid] || !R.has(pid)) return fail('person', 'Choose someone on the Support roster.');
    if (!k || R.weeks.indexOf(mondayOf(k)) < 0 || dowOf(k) > 5) return fail('day', 'Choose a day from Monday to Saturday.');
    if (!R.isEditable(k)) return fail('past', label(k) + ' has started or is over. Only days after today can change.');
    var name = D.person[pid].first || D.person[pid].name, c = cellOf(pid, k);
    if (c.kind === 'off') return fail('off', name + ' has a weekly off on ' + label(k) + '. A weekly off cannot be given up.');
    if (c.kind === 'leave') return fail('leave', name + ' is on approved ' + c.leave.toLowerCase() + ' on ' + label(k) + '.');
    if (c.kind === 'holiday' || c.kind === 'notjoined') return fail('day', name + ' is not rostered on ' + label(k) + '.');
    if (!shiftById[to]) return fail('shift', 'Choose a shift.');
    var from = c.shift;
    if (from === to) return fail('same', name + ' is already on ' + shiftById[to].label + ' on ' + label(k) + '. A person works one shift a day, so there is nothing to change.');
    var rest = restOk(pid, k, to); if (rest) return fail('rest', name + ': ' + rest);
    var moves = [{ person: pid, from: from, to: to }];
    if (wid) {
      if (wid === pid || !R.has(wid)) return fail('partner', 'Choose someone else on the roster to swap with.');
      var wc = cellOf(wid, k), wn = D.person[wid].first || D.person[wid].name;
      if (wc.kind !== 'shift') return fail('partner', wn + ' is not working on ' + label(k) + ', so there is nothing to swap.');
      if (wc.shift !== to) return fail('partner', wn + ' is on ' + shiftById[wc.shift].label + ', not ' + shiftById[to].label + '.');
      var wrest = restOk(wid, k, from); if (wrest) return fail('rest', wn + ': ' + wrest);
      moves.push({ person: wid, from: wc.shift, to: from });
    } else {
      var wk = R.week(mondayOf(k)), cov = wk.coverage[dowOf(k)];
      if (cov.counts[from] - 1 < R.N) return fail('coverage', shiftById[from].label + ' on ' + label(k) + ' would drop to ' + (cov.counts[from] - 1) + ' ' + (cov.counts[from] - 1 === 1 ? 'person' : 'people') + '. At least ' + R.N + ' are needed on every shift. Swap with someone instead.');
    }
    return { ok: true, moves: moves, notify: moves.map(function (m) { return m.person; }), week: mondayOf(k) };
  };
  R.swap = function (o) {
    var c = R.check(o); if (!c.ok) return c;
    var snap = { moves: [], week: c.week, iso: o.iso, published: R.published[c.week] || null };
    c.moves.forEach(function (m) { var key = o.iso + '|' + m.person; snap.moves.push({ key: key, prev: R.edits[key] === undefined ? null : R.edits[key], to: m.to }); R.edits[key] = m.to; });
    return { ok: true, snap: snap, moves: c.moves, notify: c.notify, published: !!R.published[c.week] };
  };
  R.undoSwap = function (snap) {
    if (!snap || !snap.moves) return { error: 'changed', message: 'Nothing to undo.' };
    /* published after the swap: people already have this roster, so a silent undo would change it behind their backs */
    if (R.published[snap.week] && !snap.published) return { error: 'published', message: 'The week of ' + label(snap.week) + ' was published after this change. Make a new swap instead, so people are told.' };
    if (snap.iso && !R.isEditable(snap.iso)) return { error: 'past', message: label(snap.iso) + ' has started or is over. Only days after today can change.' };
    if (snap.moves.some(function (m) { return m.to !== undefined && R.edits[m.key] !== m.to; })) return { error: 'changed', message: 'The roster changed again since. Nothing was undone.' };
    snap.moves.forEach(function (m) { if (m.prev == null) delete R.edits[m.key]; else R.edits[m.key] = m.prev; });
    return { ok: true, notify: snap.published ? snap.moves.map(function (m) { return m.key.split('|')[1]; }) : [] };
  };
  R.publish = function (monday) {
    if (R.weeks.indexOf(monday) < 0) return { error: 'week' };
    if (R.published[monday]) return { error: 'published' };
    if (monday <= mondayOf(D.today)) return { error: 'past' };
    var wk = R.week(monday); if (wk.shortfalls.length) return { error: 'coverage', shortfalls: wk.shortfalls };
    var who = R.notifyList(monday); R.published[monday] = label(D.today);
    return { ok: true, notified: who, week: monday };
  };
  if (D.persist) D.persist.register('att'); /* saved across reloads (data.js, D.persist) */
})();
