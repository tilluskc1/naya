/* Naya module data: performance. Extends window.NayaData under D.perf; loads after app/data.js.
   The H2 2026 review cycle for Meridian India: reviews for all 72 people, goals for Q4 2026, 1:1s and calibration.
   Everything is derived from person fields with a fixed hash (no Math.random), so every load is the same.
   Every change goes through a function here; changes that can be reversed return { ok, undo }, and an undo
   refuses with { error } when the record changed since. Runs in Node with only { window } in scope. */
(function () {
  'use strict';
  var D = window.NayaData;
  if (!D || D.perf) return;

  /* ---------- helpers ---------- */
  var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  var DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  var toD = function (k) { var p = String(k).slice(0, 10).split('-').map(Number); return new Date(p[0], p[1] - 1, p[2]); };
  var iso = function (d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  /* "Mon 23 Nov" */
  var day = function (k) { if (!k) return ''; var d = toD(k); return DOW[d.getDay()] + ' ' + d.getDate() + ' ' + MON[d.getMonth()]; };
  var addDays = function (k, n) { var d = toD(k); d.setDate(d.getDate() + n); return iso(d); };
  /* fixed hash of a string, 0..9999 */
  var h = function (s, salt) { var x = 7 + (salt || 0) * 131; s = String(s); for (var i = 0; i < s.length; i++) x = (x * 31 + s.charCodeAt(i)) % 100003; return x % 10000; };
  var first = function (p) { return p.name.split(' ')[0]; };
  var clamp = function (v, a, b) { return Math.max(a, Math.min(b, v)); };
  var copy = function (o) { return JSON.parse(JSON.stringify(o)); };
  var pick = function (arr, id, salt) { return arr[h(id, salt) % arr.length]; };
  var person = function (id) { return D.person[id]; };
  var plural = function (n, one, many) { return n + ' ' + (n === 1 ? one : many); };

  /* ---------- the cycle ---------- */
  var cycle = {
    id: 'h2-2026', name: 'H2 2026 review', period: 'July to December 2026',
    selfOpen: '2026-11-02', selfDue: '2026-11-13', managerDue: '2026-11-27', calStart: '2026-12-01', calEnd: '2026-12-04', shareOn: '2026-12-08',
    stages: [
      { id: 'self', name: 'Self reviews', from: '2026-11-02', to: '2026-11-13' },
      { id: 'manager', name: 'Manager reviews', from: '2026-11-02', to: '2026-11-27' },
      { id: 'calibration', name: 'Calibration', from: '2026-12-01', to: '2026-12-04' },
      { id: 'shared', name: 'Results shared', from: '2026-12-08', to: '2026-12-08' }
    ],
    joinCutoff: '2026-10-01' /* people who started after this are too new to review */
  };
  cycle.stage = function () { var t = D.today; return t <= '2026-11-13' ? 'self' : t <= '2026-11-27' ? 'manager' : t <= '2026-12-04' ? 'calibration' : 'shared'; };

  var RATINGS = [[1, 'Well below expectations'], [2, 'Below expectations'], [3, 'Meets expectations'], [4, 'Exceeds expectations'], [5, 'Well above expectations']];
  var COMPETENCIES = [
    { id: 'delivery', name: 'Delivery', behaviours: ['Ships what was agreed, on time', 'Says early when a date is at risk', 'Breaks big work into steps others can follow'] },
    { id: 'quality', name: 'Quality of work', behaviours: ['Gets it right the first time', 'Checks numbers and facts before sharing', 'Leaves things easier for the next person'] },
    { id: 'collab', name: 'Collaboration', behaviours: ['Shares context without being asked', 'Gives and takes feedback openly', 'Helps other teams hit their dates'] },
    { id: 'ownership', name: 'Ownership', behaviours: ['Follows through without reminders', 'Fixes the cause, not only the symptom', 'Owns mistakes and what comes next'] },
    { id: 'leading', name: 'Leading others', behaviours: ['Sets clear goals for the team', 'Coaches people to grow', 'Makes hard calls and explains them'] }
  ];
  var QUESTIONS = [
    { id: 'q1', q: 'What did you deliver this half?', required: true },
    { id: 'q2', q: 'What will you work on next half?', required: true },
    { id: 'q3', q: 'Anything else your manager should know?' }
  ];
  /* calibration guideline, share of people per rating 1..5 */
  var GUIDE = [5, 15, 50, 22, 8];

  /* ---------- written answers, by department (invented) ---------- */
  var WORK = {
    Engineering: [['moved the attendance import to the new pipeline', 'Pune check-outs stopped going missing'], ['cut payslip PDF build time from 40 to 9 seconds', 'payslips went out an hour earlier on payday'], ['shipped the leave balance API', 'the phone app shows balances without a refresh'], ['wrote the runbook for the payroll export', 'on-call questions dropped from 11 to 2 a month']],
    Design: [['redesigned the payslip view on phones', 'payslip questions to HR fell by a third'], ['ran six usability sessions with shift leads', 'we cut two steps from the check-out flow'], ['built the icon set for the self-service app', 'every screen now uses the same 64 icons'], ['wrote the copy guide for error messages', 'support tickets quoting an error fell from 30 to 12']],
    Support: [['cleared the September backlog of 140 tickets', 'first replies came back under 4 hours'], ['wrote 22 help articles on payslips and tax', 'repeat questions fell by a quarter'], ['trained four new joiners on the queue', 'they took live tickets in their second week'], ['set up the weekend rota', 'Saturday tickets no longer wait until Monday']],
    Sales: [['closed 9 new accounts in Pune and Nashik', 'the quarter ended at 112% of target'], ['rebuilt the demo for manufacturing firms', 'demo to trial conversion went from 18% to 27%'], ['renewed the three largest accounts early', 'no revenue was at risk at year end'], ['kept the CRM clean every Friday', 'forecast calls take 20 minutes instead of an hour']],
    Operations: [['moved shift rosters into Naya', 'shift leads stopped keeping paper copies'], ['fixed missing check-outs at the Pune gate', 'attendance exceptions fell from 60 to 14 a month'], ['ran the vendor audit for the canteen and transport', 'we saved ₹3.2 lakh a year'], ['wrote the night shift handover checklist', 'no handover issue was reported since August']],
    Finance: [['reconciled PF challans every month without a miss', 'EPFO filings went in two days early'], ['closed the books in 5 working days', 'leadership got numbers a week sooner'], ['set up the expense approval rules', 'claims are paid in the next payroll'], ['moved TDS working papers into one sheet', 'the auditor finished fieldwork in 3 days']],
    People: [['ran onboarding for 11 joiners', 'every joiner was paid in their first month'], ['rewrote the leave policy for India', 'leave questions to HR fell by half'], ['set up the H2 review cycle in Naya', 'managers write reviews in one place'], ['cleaned up 70 employee records before the audit', 'no record was flagged by the auditor']],
    Leadership: [['opened the Pune office', 'operations moved closer to the plant'], ['hired a head of finance', 'month-end close went from 9 to 5 days'], ['set the 2027 plan with the board', 'every team has a budget by December'], ['ran quarterly town halls', 'people know the plan and the numbers']]
  };
  var NEXT = {
    Engineering: ['the offline mode for the phone app', 'test coverage on the pay calculation', 'mentoring the two new engineers', 'the move to the new database'],
    Design: ['the design system for reports', 'research with Pune shift workers', 'accessibility fixes in the phone app', 'the onboarding flow for new joiners'],
    Support: ['the help centre search', 'a Hindi and Marathi reply library', 'quality reviews for the weekend rota', 'handover notes between shifts'],
    Sales: ['the Gujarat expansion', 'partner deals with payroll consultants', 'a pricing page for smaller firms', 'coaching the two new associates'],
    Operations: ['the canteen vendor tender', 'biometric gates at the second plant', 'a safety drill every quarter', 'rostering for the festival season'],
    Finance: ['GST input credit checks', 'the 2027 budget model', 'a faster month-end close', 'the treasury policy'],
    People: ['the 2027 learning budget', 'exit interviews in Naya', 'a buddy programme for joiners', 'policy training for managers'],
    Leadership: ['the 2027 plan', 'the second Pune plant', 'succession plans for every manager', 'the Series B story']
  };
  var MORE = ['I would like to sit a certification in January.', 'I am taking 10 days of earned leave in late December.', 'I would like more time for mentoring next half.', 'Nothing more for now.', '', ''];
  var TONE = { 5: 'Consistently raised the bar for the whole team.', 4: 'Delivered beyond what we planned for the half.', 3: 'Delivered what we agreed, on time.', 2: 'Some commitments slipped; we agreed a plan in October.', 1: 'Several commitments slipped and we are on a support plan.' };
  var COMMENT = { 5: 'A model for the team here.', 4: 'Clearly above the bar this half.', 3: 'Solid and dependable.', 2: 'Needs more consistency.', 1: 'We need to work on this together.' };

  /* ---------- reviews: one per person ---------- */
  var MANAGER_OPEN = { /* the 6 manager reviews still open on Mon 23 Nov, across 4 managers */
    'riya-bhat': 'draft', 'irfan-das': 'notstarted', 'yash-patil': 'draft', 'nikhil-qureshi': 'notstarted', 'lakshmi-qureshi': 'notstarted', 'gaurav-shah': 'draft' };
  var SELF_LATE = { 'irfan-das': 'draft', 'nikhil-qureshi': 'notstarted', 'lakshmi-qureshi': 'notstarted' }; /* self reviews were due Fri 13 Nov */
  function overallOf(id) { var x = h(id, 3) % 100; return x < 4 ? 1 : x < 17 ? 2 : x < 62 ? 3 : x < 88 ? 4 : 5; }
  function potentialOf(id) { var x = h(id, 5) % 100; return x < 22 ? 1 : x < 75 ? 2 : 3; }
  function isManager(id) { return D.people.some(function (q) { return q.managerId === id; }); }
  function compRatings(id, overall, salt) {
    var r = {}, na = {};
    COMPETENCIES.forEach(function (c, i) {
      if (c.id === 'leading' && !isManager(id)) { na[c.id] = true; return; }
      r[c.id] = clamp(overall + [-1, 0, 0, 1, 0][(h(id, salt + i) % 5)], 1, 5);
    });
    return { ratings: r, na: na };
  }
  function selfText(p) {
    var w = WORK[p.department] || WORK.People, a = pick(w, p.id, 11), b = w[(w.indexOf(a) + 1) % w.length];
    return { q1: '<p>I ' + a[0] + ', so ' + a[1] + '. I also ' + b[0] + '.</p>', q2: '<p>Next half I want to own ' + pick(NEXT[p.department] || NEXT.People, p.id, 12) + '.</p>', q3: pick(MORE, p.id, 13) ? '<p>' + pick(MORE, p.id, 13) + '</p>' : '' };
  }
  function mgrText(p, overall) {
    var w = WORK[p.department] || WORK.People, a = pick(w, p.id, 11), n = NEXT[p.department] || NEXT.People, nx = pick(n, p.id, 12), st = n[(n.indexOf(nx) + 1) % n.length];
    return { q1: '<p>' + first(p) + ' ' + a[0] + ' and ' + a[1] + '. ' + TONE[overall] + '</p>', q2: '<p>Agree on ' + nx + '. I would also like ' + first(p) + ' to help with ' + st + '.</p>', q3: '' };
  }
  function build(p) {
    var r = { id: p.id, person: p.id, managerId: p.managerId || null, state: 'in', comments: [], log: [], reminded: null };
    if (p.start >= cycle.joinCutoff) { r.state = 'excluded'; r.reason = 'Too new to review'; r.note = 'Started ' + day(p.start) + '. People who join after 1 Oct are reviewed next cycle.'; return r; }
    if (!p.managerId) { r.state = 'excluded'; r.reason = 'Reviewed by the board'; r.note = 'The chief executive is reviewed by the board, outside Naya.'; return r; }
    var ov = overallOf(p.id), so = clamp(ov + [0, 0, 1, 1, -1, 0][h(p.id, 7) % 6], 1, 5);
    var sc = compRatings(p.id, so, 20), mc = compRatings(p.id, ov, 30);
    var selfState = SELF_LATE[p.id] || 'submitted', mgrState = MANAGER_OPEN[p.id] || 'submitted';
    var selfAt = addDays('2026-11-03', h(p.id, 8) % 10);
    r.self = { state: selfState, at: selfState === 'submitted' ? selfAt : null, ratings: selfState === 'notstarted' ? {} : sc.ratings, na: selfState === 'notstarted' ? {} : sc.na, answers: selfState === 'notstarted' ? { q1: '', q2: '', q3: '' } : selfText(p), overall: selfState === 'submitted' ? so : null };
    if (selfState === 'draft') { r.self.answers.q2 = ''; r.self.answers.q3 = ''; }
    var mAt = addDays(selfAt, 2 + h(p.id, 9) % 7); if (mAt > '2026-11-22') mAt = '2026-11-22';
    r.mgr = { state: mgrState, at: mgrState === 'submitted' ? mAt : null, by: mgrState === 'submitted' ? person(p.managerId).name : null, ratings: {}, na: {}, comments: {}, answers: { q1: '', q2: '', q3: '' }, overall: null, summary: '', history: [] };
    if (mgrState === 'submitted') {
      r.mgr.ratings = mc.ratings; r.mgr.na = mc.na; r.mgr.answers = mgrText(p, ov); r.mgr.overall = ov;
      COMPETENCIES.forEach(function (c, i) { if (r.mgr.ratings[c.id] != null && h(p.id, 40 + i) % 4 === 0) r.mgr.comments[c.id] = COMMENT[r.mgr.ratings[c.id]]; });
      r.mgr.history.push({ what: 'Submitted', by: r.mgr.by, at: day(mAt) });
    } else if (mgrState === 'draft') {
      var part = {}; ['delivery', 'quality'].forEach(function (k) { part[k] = mc.ratings[k]; }); r.mgr.ratings = part; r.mgr.na = mc.na;
      r.mgr.answers.q1 = mgrText(p, ov).q1; r.mgr.history.push({ what: 'Draft saved', by: person(p.managerId).name, at: day('2026-11-20') });
    }
    r.potential = potentialOf(p.id);
    r.box = null; /* calibrated 9-box place { perf, pot } once someone moves the person */
    r.calLog = [];
    return r;
  }
  var reviews = {};
  D.people.forEach(function (p) { reviews[p.id] = build(p); });

  /* Pooja Nair: the story used across the library (self 4, manager 3) */
  (function () {
    var r = reviews.pooja; if (!r || r.state !== 'in') return;
    r.self.overall = 4; r.self.ratings = { delivery: 4, quality: 4, collab: 4, ownership: 3 };
    r.self.answers = { q1: '<p>I led the payslip PDF rewrite and moved 72 payslips to the new template two weeks early. I also paired with Dev on the attendance import so Pune check-outs stop going missing.</p>', q2: '<p>Writing design notes before I start, so reviews take one round instead of three.</p>', q3: '<p>I would like to sit the AWS certification in January.</p>' };
    r.mgr.overall = 3; r.mgr.ratings = { delivery: 4, quality: 3, collab: 3, ownership: 3 };
    r.mgr.answers = { q1: '<p>The payslip rewrite shipped on time and support tickets about payslips fell from 14 to 3. The attendance import is still flaky in Pune; I would like to see it closed before calling the half exceeded.</p>', q2: '<p>Agree. Short design notes first, and take on interviewing for REQ-014.</p>', q3: '' };
    r.mgr.comments = { quality: 'The Pune import still needs a fix.' };
    r.self.at = '2026-11-12'; r.mgr.at = '2026-11-20'; r.mgr.history = [{ what: 'Submitted', by: 'Rahul Iyer', at: day('2026-11-20') }];
    r.comments = [
      { author: 'Rahul Iyer', time: 'Fri 20 Nov, 11:05 am', text: 'Pooja rated herself 4. I have her at 3 until the Pune import is closed. @Aarav Rao can we discuss at calibration?' },
      { author: 'Aarav Rao', time: 'Fri 20 Nov, 2:40 pm', text: 'Yes, added to the Engineering session on Tue 1 Dec.', mine: true }
    ];
  })();

  /* ---------- status words (word + tone) ---------- */
  var inCycle = function (r) { return r && r.state === 'in'; };
  function selfStatus(r) {
    if (!inCycle(r)) return { word: r.reason, tone: 'plain' };
    var s = r.self.state;
    if (s === 'submitted') return { word: 'Submitted', tone: 'success' };
    if (D.today > cycle.selfDue) return { word: 'Overdue', tone: 'danger' };
    return s === 'draft' ? { word: 'In progress', tone: 'info' } : { word: 'Not started', tone: 'plain' };
  }
  function mgrStatus(r) {
    if (!inCycle(r)) return { word: r.reason, tone: 'plain' };
    var s = r.mgr.state;
    if (s === 'submitted') return { word: 'Submitted', tone: 'success' };
    if (s === 'sentback') return { word: 'Sent back', tone: 'warning' };
    if (D.today > cycle.managerDue) return { word: 'Overdue', tone: 'danger' };
    return s === 'draft' ? { word: 'In progress', tone: 'info' } : { word: 'Not started', tone: 'plain' };
  }
  var ready = function (r) { return inCycle(r) && r.mgr.state === 'submitted'; };
  var overdue = function (r) { return inCycle(r) && ((r.self.state !== 'submitted' && D.today > cycle.selfDue) || (r.mgr.state !== 'submitted' && D.today > cycle.managerDue)); };
  /* the date a review is next due: the self review while it is open and late, else the manager review */
  function dueOf(r) { if (!inCycle(r)) return null; if (r.self.state !== 'submitted' && D.today > cycle.selfDue) return cycle.selfDue; if (r.mgr.state !== 'submitted') return cycle.managerDue; return null; }

  /* ---------- calibration: 9-box and ratings ---------- */
  var perfOf = function (rating) { return rating <= 2 ? 1 : rating === 3 ? 2 : 3; };
  function boxOf(r) { if (!ready(r)) return null; return r.box ? { perf: r.box.perf, pot: r.box.pot } : { perf: perfOf(r.mgr.overall), pot: r.potential }; }
  /* the rating after calibration: the manager's rating while the person stays in the same performance column, else the column's rating */
  function finalRating(r) {
    if (!ready(r)) return null; var b = boxOf(r), m = r.mgr.overall;
    if (perfOf(m) === b.perf) return m;
    return b.perf === 1 ? 2 : b.perf === 2 ? 3 : 4;
  }
  var depts = {};
  D.people.forEach(function (p) { if (!depts[p.department]) depts[p.department] = { name: p.department, closed: false, closedBy: null, closedAt: null, history: [] }; });
  var deptOf = function (r) { return person(r.person).department; };
  var calClosed = function (r) { var d = depts[deptOf(r)]; return !!(d && d.closed); };

  /* ---------- activity ---------- */
  var log = [];
  function note(r, what, by, extra) { var e = { at: D.today, when: day(D.today), who: by || D.me.name, what: what, person: r ? r.person : null }; if (extra) Object.keys(extra).forEach(function (k) { e[k] = extra[k]; }); log.unshift(e); if (r) r.log.unshift(e); return e; }
  var stamp = function (o) { return copy(o); };
  /* remove exactly this entry from the activity log and the review's log */
  var unnote = function (r, e) { var i = log.indexOf(e); if (i > -1) log.splice(i, 1); if (r) { i = r.log.indexOf(e); if (i > -1) r.log.splice(i, 1); } };

  /* ---------- review actions ---------- */
  function errorsOf(data) {
    var e = {};
    COMPETENCIES.forEach(function (c) { if (!(data.na && data.na[c.id]) && !(data.ratings && data.ratings[c.id])) e[c.id] = 'Pick a score for ' + c.name.toLowerCase() + ', or mark it Not applicable.'; });
    QUESTIONS.forEach(function (q) { if (q.required && !String((data.answers || {})[q.id] || '').replace(/<[^>]*>/g, '').trim()) e[q.id] = 'Write an answer to "' + q.q + '"'; });
    if (!data.overall) e.overall = 'Pick an overall rating.';
    return e;
  }
  function apply(r, data) {
    ['ratings', 'na', 'comments', 'answers'].forEach(function (k) { if (data[k]) r.mgr[k] = copy(data[k]); });
    if (data.overall !== undefined) r.mgr.overall = data.overall ? +data.overall : null;
    if (data.summary !== undefined) r.mgr.summary = data.summary;
  }
  var guard = function (r) { if (!inCycle(r)) return 'This person is not in the H2 2026 review.'; if (calClosed(r)) return deptOf(r) + ' calibration is closed. Reopen it to change this review.'; return null; };
  function saveDraft(id, data, by) {
    var r = reviews[id], g = guard(r) || writeGuard(r); if (g) return { error: g };
    if (r.mgr.state === 'submitted') return { error: 'This review is submitted. Reopen it to change it.' };
    var before = stamp(r.mgr); apply(r, data); if (r.mgr.state === 'notstarted' || r.mgr.state === 'sentback') r.mgr.state = 'draft';
    var hx = { what: 'Draft saved', by: by || D.me.name, at: day(D.today) }; r.mgr.history.push(hx);
    return { ok: true, undo: function () {
      if (calClosed(r)) return { error: deptOf(r) + ' calibration is closed. The draft can’t be undone.' };
      if (r.mgr.state !== 'draft' || r.mgr.history[r.mgr.history.length - 1] !== hx) return { error: 'The review changed after this draft was saved. Nothing was undone.' };
      r.mgr = before; return { ok: true };
    } };
  }
  function submit(id, data, by) {
    var r = reviews[id], g = guard(r) || writeGuard(r); if (g) return { error: g };
    if (r.mgr.state === 'submitted') return { error: 'This review is already submitted.' };
    var merged = copy(r.mgr); ['ratings', 'na', 'answers'].forEach(function (k) { if (data && data[k]) merged[k] = data[k]; }); if (data && data.overall !== undefined) merged.overall = data.overall;
    var errs = errorsOf(merged); if (Object.keys(errs).length) return { errors: errs };
    var before = stamp(r.mgr), mgr = person(r.managerId), who = by || D.me.name;
    apply(r, data || {}); r.mgr.state = 'submitted'; r.mgr.at = D.today; r.mgr.by = who === (mgr && mgr.name) ? who : who + ' for ' + mgr.name;
    r.mgr.history.push({ what: 'Submitted', by: r.mgr.by, at: day(D.today) });
    var e = note(r, 'submitted the manager review for ' + person(id).name, who);
    return { ok: true, undo: function () { if (r.mgr.state !== 'submitted' || calClosed(r)) return { error: 'changed' }; r.mgr = before; unnote(r, e); return { ok: true }; } };
  }
  function reopen(id, reason, by) {
    var r = reviews[id], g = guard(r) || hrGuard('reopen a submitted review'); if (g) return { error: g };
    if (r.mgr.state !== 'submitted') return { error: 'Only a submitted review can be reopened.' };
    if (!String(reason || '').trim()) return { errors: { reason: 'Say why you are reopening it. The manager sees this reason.' } };
    var before = stamp(r.mgr), hx = { what: 'Reopened', by: by || D.me.name, at: day(D.today), note: reason.trim() }; r.mgr.state = 'draft'; r.mgr.history.push(hx);
    var e = note(r, 'reopened the manager review for ' + person(id).name, by, { reason: reason.trim() });
    return { ok: true, undo: function () { if (r.mgr.state !== 'draft' || r.mgr.history[r.mgr.history.length - 1] !== hx || calClosed(r)) return { error: 'changed' }; r.mgr = before; unnote(r, e); return { ok: true }; } };
  }
  function sendBack(id, noteText, by) {
    var r = reviews[id], g = guard(r) || hrGuard('send a review back'); if (g) return { error: g };
    if (r.mgr.state !== 'submitted') return { error: 'Only a submitted review can be sent back.' };
    if (!String(noteText || '').trim()) return { errors: { note: 'Write what ' + person(r.managerId).name.split(' ')[0] + ' needs to change. A note is required.' } };
    var before = stamp(r.mgr); r.mgr.state = 'sentback'; r.mgr.backNote = noteText.trim(); r.mgr.history.push({ what: 'Sent back', by: by || D.me.name, at: day(D.today), note: noteText.trim() });
    var e = note(r, 'sent back the manager review for ' + person(id).name, by, { reason: noteText.trim() });
    return { ok: true, undo: function () { if (r.mgr.state !== 'sentback' || calClosed(r)) return { error: 'changed' }; r.mgr = before; unnote(r, e); return { ok: true }; } };
  }

  /* ---------- the self review as someone else may read it ----------
     An unsubmitted self review belongs to its author: anyone else (HR, the manager) gets its status and due date, never
     its draft answers or scores. Every screen and Naya read the self review through this, not through r.self. */
  function selfView(id, viewerId) {
    var r = reviews[id]; if (!inCycle(r)) return null;
    var s = r.self, mine = viewerId != null && viewerId === r.person;
    if (s.state === 'submitted' || mine) return { state: s.state, at: s.at, due: cycle.selfDue, visible: true, ratings: copy(s.ratings || {}), na: copy(s.na || {}), answers: copy(s.answers || {}), overall: s.overall || null };
    return { state: s.state, at: null, due: cycle.selfDue, visible: false, ratings: {}, na: {}, answers: { q1: '', q2: '', q3: '' }, overall: null };
  }

  /* ---------- who may write: the review's own manager, or HR (as a stand-in) ---------- */
  var isHr = function () { return !D.persona || D.persona === 'hr'; };
  var viewerId = function () { return D.viewer ? D.viewer().id : (D.me && D.me.id); };
  function writeGuard(r) { if (isHr() || (r && r.managerId === viewerId())) return null; return 'Only ' + (r && person(r.managerId) ? person(r.managerId).name : 'the manager') + ' or HR can change this review.'; }
  var hrGuard = function (what) { return isHr() ? null : 'Only HR can ' + what + '.'; };
  /* can the signed-in person open this review page? HR: anyone. A manager: their own direct reports in the cycle. */
  function canOpen(id) {
    var r = reviews[id], p = person(id);
    if (!r || !p) return { error: 'There is no review for this person.' };
    if (isHr()) return { ok: true };
    if (r.managerId !== viewerId()) return { error: 'You can open reviews only for people who report to you.' };
    if (!inCycle(r)) return { error: p.name + ' is not in the ' + cycle.name + ': ' + lcFirst(r.reason) + '.' };
    return { ok: true };
  }
  var lcFirst = function (t) { return t.charAt(0).toLowerCase() + t.slice(1); };

  /* ---------- Naya's draft summary: read from the written answers, never a rating ---------- */
  var strip = function (s) { return String(s || '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim(); };
  function draftSummary(id) {
    var r = reviews[id]; if (!inCycle(r)) return null;
    var sv = selfView(id, null); /* the summary goes into the manager review: only a submitted self review may be quoted */
    var p = person(id), s1 = strip(sv.answers.q1), m1 = strip(r.mgr.answers.q1), m2 = strip(r.mgr.answers.q2) || strip(sv.answers.q2);
    if (!s1 && !m1) return null;
    var lead = (m1 || s1).replace(/^I /, first(p) + ' '), sentence = lead.split('. ')[0].replace(/\.$/, '') + '.';
    var nx = m2.replace(/^Agree on /i, '').replace(/^Agree\.\s*/i, '').replace(/^Next half I want to own /i, '');
    var text = 'Delivered: ' + sentence + (nx ? ' Focus for next half: ' + nx.charAt(0).toLowerCase() + nx.slice(1) : '') + (s1 && m1 ? ' The self review and the manager review agree on what was delivered.' : '');
    var src = [];
    if (s1) src.push({ label: 'Self review, ' + day(r.self.at) });
    if (m1) src.push({ label: 'Manager review, ' + (r.mgr.state === 'submitted' ? day(r.mgr.at) : 'draft') });
    return { text: text.replace(/\s+/g, ' ').trim(), sources: src };
  }
  function setSummary(id, text, by) {
    var r = reviews[id], g = guard(r) || writeGuard(r); if (g) return { error: g };
    if (r.mgr.state === 'submitted') return { error: 'This review is submitted. Reopen it to change the summary.' };
    var was = r.mgr.summary, wasState = r.mgr.state; r.mgr.summary = text; if (r.mgr.state === 'notstarted') r.mgr.state = 'draft';
    var e = note(r, 'added Naya’s draft summary to the review for ' + person(id).name, by, { naya: true });
    return { ok: true, undo: function () { if (r.mgr.summary !== text || r.mgr.state === 'submitted' || calClosed(r)) return { error: 'changed' }; r.mgr.summary = was; if (wasState === 'notstarted' && r.mgr.state === 'draft') r.mgr.state = wasState; unnote(r, e); return { ok: true }; } };
  }

  /* ---------- reminders ---------- */
  function toRemind() {
    var by = {};
    D.people.forEach(function (p) { var r = reviews[p.id]; if (!inCycle(r) || r.mgr.state === 'submitted') return; (by[r.managerId] = by[r.managerId] || []).push(r); });
    return Object.keys(by).map(function (m) { return { manager: person(m), reviews: by[m], reminded: by[m].every(function (r) { return !!r.reminded; }) }; }).sort(function (a, b) { return b.reviews.length - a.reviews.length || (a.manager.name < b.manager.name ? -1 : 1); });
  }
  function remind(managerIds, by) {
    var hit = [];
    toRemind().forEach(function (g) { if (managerIds.indexOf(g.manager.id) < 0) return; g.reviews.forEach(function (r) { hit.push({ r: r, was: r.reminded }); r.reminded = { at: D.today, by: by || D.me.name }; }); });
    if (!hit.length) return { error: 'No open manager reviews for these managers.' };
    var e = note(null, 'reminded ' + plural(managerIds.length, 'manager', 'managers') + ' about ' + plural(hit.length, 'manager review', 'manager reviews'), by);
    return { ok: true, count: hit.length, managers: managerIds.length, undo: function () { hit.forEach(function (x) { x.r.reminded = x.was; }); var i = log.indexOf(e); if (i > -1) log.splice(i, 1); return { ok: true }; } };
  }
  function remindSelf(by) {
    var hit = [];
    D.people.forEach(function (p) { var r = reviews[p.id]; if (inCycle(r) && r.self.state !== 'submitted' && D.today > cycle.selfDue) { hit.push({ r: r, was: r.selfReminded }); r.selfReminded = { at: D.today, by: by || D.me.name }; } });
    if (!hit.length) return { error: 'Every self review is in.' };
    var e = note(null, 'reminded ' + plural(hit.length, 'person', 'people') + ' about a late self review', by);
    return { ok: true, count: hit.length, undo: function () { hit.forEach(function (x) { x.r.selfReminded = x.was; }); var i = log.indexOf(e); if (i > -1) log.splice(i, 1); return { ok: true }; } };
  }

  /* ---------- calibration actions ---------- */
  var BOX = { '1-1': 'Needs support', '2-1': 'Steady contributor', '3-1': 'Trusted expert', '1-2': 'Inconsistent', '2-2': 'Core contributor', '3-2': 'High performer', '1-3': 'Untapped potential', '2-3': 'Growing', '3-3': 'Future leader' };
  function move(id, perf, pot, reason, by) {
    var r = reviews[id], hg = hrGuard('move people in calibration'); if (hg) return { error: hg };
    if (!inCycle(r)) return { error: 'This person is not in the H2 2026 review.' };
    if (!ready(r)) return { error: person(id).name + '’s manager review is not in yet, so they are not in calibration.' };
    if (calClosed(r)) return { error: deptOf(r) + ' calibration is closed. Reopen it to move people.' };
    perf = +perf; pot = +pot; if (!(perf >= 1 && perf <= 3 && pot >= 1 && pot <= 3)) return { error: 'Pick a box in the grid.' };
    var from = boxOf(r); if (from.perf === perf && from.pot === pot) return { error: person(id).name + ' is already in ' + BOX[perf + '-' + pot] + '.' };
    if (!String(reason || '').trim()) return { errors: { reason: 'Write one line on why. It goes into the calibration log.' } };
    var was = r.box, rating0 = finalRating(r);
    r.box = { perf: perf, pot: pot };
    var entry = { person: id, from: from.perf + '-' + from.pot, to: perf + '-' + pot, fromName: BOX[from.perf + '-' + from.pot], toName: BOX[perf + '-' + pot], reason: reason.trim(), by: by || D.me.name, at: day(D.today), ratingFrom: rating0, ratingTo: finalRating(r) };
    r.calLog.unshift(entry); depts[deptOf(r)].history.unshift(entry);
    return { ok: true, entry: entry, undo: function () { if (!r.box || r.box.perf !== perf || r.box.pot !== pot || r.calLog[0] !== entry || calClosed(r)) return { error: 'changed' }; r.box = was; r.calLog.shift(); var hs = depts[deptOf(r)].history, i = hs.indexOf(entry); if (i > -1) hs.splice(i, 1); return { ok: true }; } };
  }
  function inDept(dept) { return D.people.filter(function (p) { return p.department === dept; }).map(function (p) { return reviews[p.id]; }).filter(inCycle); }
  function canClose(dept) {
    var d = depts[dept]; if (!d) return { ok: false, reason: 'No such department.' };
    if (d.closed) return { ok: false, reason: dept + ' calibration is already closed.' };
    var list = inDept(dept), missing = list.filter(function (r) { return !ready(r); });
    if (!list.length) return { ok: false, reason: 'No one in ' + dept + ' is in this cycle.' };
    if (missing.length) return { ok: false, missing: missing.map(function (r) { return r.person; }), reason: plural(missing.length, 'manager review is', 'manager reviews are') + ' missing in ' + dept + ': ' + missing.map(function (r) { return person(r.person).name; }).join(', ') + '. Close calibration once ' + (missing.length === 1 ? 'it is' : 'they are') + ' in.' };
    return { ok: true, count: list.length };
  }
  function closeCal(dept, by) {
    var hg = hrGuard('close calibration'); if (hg) return { error: hg };
    var c = canClose(dept); if (!c.ok) return { error: c.reason };
    var d = depts[dept], prev = { closedBy: d.closedBy, closedAt: d.closedAt }; d.closed = true; d.closedBy = by || D.me.name; d.closedAt = day(D.today);
    var hx = { closed: true, by: d.closedBy, at: d.closedAt }; d.history.unshift(hx);
    var e = note(null, 'closed ' + dept + ' calibration. Ratings are final and shared on ' + day(cycle.shareOn), by);
    return { ok: true, count: c.count, undo: function () {
      if (!d.closed || d.history[0] !== hx) return { error: 'changed' };
      if (D.today >= cycle.shareOn) return { error: 'Results were shared on ' + day(cycle.shareOn) + '. Calibration can’t reopen.' };
      d.closed = false; d.closedBy = prev.closedBy; d.closedAt = prev.closedAt; d.history.shift(); unnote(null, e); return { ok: true };
    } };
  }
  function reopenCal(dept, reason, by) {
    var hg = hrGuard('reopen calibration'); if (hg) return { error: hg };
    var d = depts[dept]; if (!d || !d.closed) return { error: dept + ' calibration is open.' };
    if (D.today >= cycle.shareOn) return { error: 'Results were shared on ' + day(cycle.shareOn) + '. Calibration can’t reopen.' };
    if (!String(reason || '').trim()) return { errors: { reason: 'Say why you are reopening it.' } };
    d.closed = false; d.history.unshift({ reopened: true, by: by || D.me.name, at: day(D.today), reason: reason.trim() });
    note(null, 'reopened ' + dept + ' calibration', by, { reason: reason.trim() });
    return { ok: true };
  }
  /* ratings 1..5 per department (or everyone): 'manager' = as submitted, 'final' = after calibration moves */
  function distribution(dept, which) {
    var out = [0, 0, 0, 0, 0];
    D.people.forEach(function (p) { var r = reviews[p.id]; if (!ready(r) || (dept && p.department !== dept)) return; var v = which === 'final' ? finalRating(r) : r.mgr.overall; out[v - 1]++; });
    return out;
  }
  function guide(n) { /* guideline people per rating for n people, rounded so it adds up to n */
    var raw = GUIDE.map(function (s) { return s * n / 100; }), f = raw.map(Math.floor), left = n - f.reduce(function (a, b) { return a + b; }, 0);
    raw.map(function (v, i) { return [v - f[i], i]; }).sort(function (a, b) { return b[0] - a[0]; }).slice(0, left).forEach(function (x) { f[x[1]]++; });
    return f;
  }

  /* ---------- goals, Q4 2026 ---------- */
  var goals = [];
  var GID = 0;
  function addG(g) { g.id = g.id || 'g' + (++GID); g.checkins = g.checkins || []; goals.push(g); return g; }
  var COMPANY = [
    { id: 'c-pay', title: 'Pay everyone right and on time, every month', depts: ['Finance', 'People', 'Operations'] },
    { id: 'c-grow', title: 'Grow annual revenue to ₹48 crore', depts: ['Sales', 'Support', 'Leadership'] },
    { id: 'c-app', title: 'Ship the self-service app to every employee', depts: ['Engineering', 'Design'] }
  ];
  var DEPT_GOAL = {
    Finance: ['Close every payroll by the 25th with no corrections', 'rohit'], People: ['Run the H2 review cycle on time', 'aarav'], Operations: ['No missing check-outs in Pune by December', 'neha'],
    Sales: ['Close ₹6 crore of new business in Q4', 'aman'], Support: ['Answer 90% of tickets within 4 working hours', 'divya'], Leadership: ['Agree the 2027 plan with the board', 'leela'],
    Engineering: ['Release the self-service app 1.0 by 15 Dec', 'rahul'], Design: ['Finish the design system for the app', 'rahul']
  };
  var PERSONAL = {
    Engineering: ['Ship the leave balance screen', 'Bring pay calculation test coverage to 90%', 'Fix the Pune check-out sync', 'Cut app start time under 2 seconds'],
    Design: ['Finish the payslip screens', 'Run 5 sessions with shift leads', 'Publish the icon set', 'Write the error message guide'],
    Support: ['Keep first replies under 4 hours', 'Write 10 help articles on tax', 'Train 2 new joiners on the queue', 'Close the weekend backlog every Monday'],
    Sales: ['Close ₹80 lakh of new business', 'Book 12 demos with manufacturers', 'Renew 5 accounts before December', 'Keep the forecast updated weekly'],
    Operations: ['Move all rosters into Naya', 'Cut attendance exceptions under 20 a month', 'Finish the canteen vendor audit', 'Run the Q4 safety drill'],
    Finance: ['File PF challans 2 days early', 'Close November books in 5 days', 'Clear the expense claim backlog', 'Reconcile TDS for Q3'],
    People: ['Onboard every joiner in 5 days', 'Publish the 2027 leave calendar', 'Get every self review in by 13 Nov', 'Clean up records before the audit'],
    Leadership: ['Agree the 2027 budget', 'Hire a head of sales operations', 'Open the second Pune plant', 'Run the Q4 town hall']
  };
  COMPANY.forEach(function (c) { addG({ id: c.id, title: c.title, owner: 'leela', level: 'company', parent: null, status: 'on', due: '2026-12-31' }); });
  Object.keys(DEPT_GOAL).forEach(function (dep) {
    var parent = COMPANY.filter(function (c) { return c.depts.indexOf(dep) > -1; })[0];
    addG({ id: 'd-' + dep.toLowerCase(), title: DEPT_GOAL[dep][0], owner: DEPT_GOAL[dep][1], level: 'dept', dept: dep, parent: parent.id, status: 'on', progress: 60, due: '2026-12-31' });
  });
  D.people.forEach(function (p) {
    if (!p.managerId) return;
    var r = reviews[p.id], isNew = r.state === 'excluded';
    var title = isNew ? 'Finish onboarding and first project by 31 Dec' : pick(PERSONAL[p.department] || PERSONAL.People, p.id, 50);
    var prog = isNew ? 20 + (h(p.id, 51) % 3) * 10 : 5 * (4 + h(p.id, 52) % 17), st = prog >= 100 ? 'done' : 'on';
    var x = h(p.id, 53) % 100; if (st === 'on' && x < 10) st = 'risk'; else if (st === 'on' && x < 13) st = 'off';
    if (p.id === 'pooja') { title = 'Fix the Pune check-out sync'; prog = 30; st = 'risk'; }
    var g = addG({ title: title, owner: p.id, level: 'person', dept: p.department, parent: 'd-' + p.department.toLowerCase(), status: st, progress: prog, due: '2026-12-31' });
    var last = addDays('2026-11-02', h(p.id, 54) % 18), was = clamp(prog - 5 * (1 + h(p.id, 55) % 3), 0, 100);
    g.checkins.push({ date: addDays(last, -14), value: clamp(was - 10, 0, 100), note: 'Started.', by: p.name });
    g.checkins.push({ date: last, value: prog, note: st === 'risk' ? 'Blocked on another team. Flagged it in my 1:1.' : st === 'off' ? 'Behind plan. Need help to get back on track.' : 'On plan.', by: p.name });
  });
  var goalById = function (id) { return goals.filter(function (g) { return g.id === id; })[0] || null; };
  var kids = function (id) { return goals.filter(function (g) { return g.parent === id; }); };
  function roll(id) { var g = goalById(id), k = kids(id); if (!g) return 0; return k.length ? Math.round(k.reduce(function (a, c) { return a + roll(c.id); }, 0) / k.length) : (g.progress || 0); }
  function goalTree() {
    var node = function (g) { var k = kids(g.id); return { id: g.id, title: g.title, owner: person(g.owner) ? person(g.owner).name : g.owner, kind: g.level === 'company' ? 'Company goal' : g.level === 'dept' ? g.dept : null, status: g.status, progress: g.progress, children: k.length ? k.map(node) : undefined }; };
    return goals.filter(function (g) { return !g.parent; }).map(node);
  }
  var goalsOf = function (pid) { return goals.filter(function (g) { return g.owner === pid; }); };
  function checkIn(id, value, noteText, by, date) {
    var g = goalById(id); if (!g) return { error: 'No such goal.' };
    if (kids(id).length) return { error: 'This goal rolls up from ' + plural(kids(id).length, 'goal', 'goals') + '. Check in on those instead.' };
    value = +value; if (!(value >= 0 && value <= 100)) return { errors: { value: 'Progress is 0 to 100%.' } };
    if (!String(noteText || '').trim()) return { errors: { note: 'Write a short note on what changed.' } };
    var before = { progress: g.progress, status: g.status }, c = { date: date || D.today, value: value, note: noteText.trim(), by: by || D.me.name };
    g.checkins.push(c); g.progress = value; if (value >= 100) g.status = 'done'; else if (g.status === 'done') g.status = 'on';
    return { ok: true, checkin: c, undo: function () { if (g.checkins[g.checkins.length - 1] !== c) return { error: 'changed' }; g.checkins.pop(); g.progress = before.progress; g.status = before.status; return { ok: true }; } };
  }
  function setGoalStatus(id, status, by) {
    var g = goalById(id); if (!g) return { error: 'No such goal.' };
    if (['on', 'risk', 'off', 'done', 'not'].indexOf(status) < 0) return { error: 'Unknown status.' };
    var was = g.status, wasBy = g.statusBy, wasAt = g.statusAt; g.status = status; g.statusBy = by || D.me.name; g.statusAt = D.today;
    return { ok: true, undo: function () { if (g.status !== status) return { error: 'changed' }; g.status = was; g.statusBy = wasBy; g.statusAt = wasAt; return { ok: true }; } };
  }
  function addGoal(v, by) {
    var e = {}, title = String(v.title || '').trim();
    if (!title) e.title = 'Write the goal.'; else if (title.length < 8) e.title = 'Make it specific: at least 8 characters.'; else if (title.length > 90) e.title = 'Keep it under 90 characters.';
    if (!v.owner || !person(v.owner)) e.owner = 'Choose who owns this goal.';
    var par = goalById(v.parent); if (!par || par.level === 'person') e.parent = 'Choose the goal this supports.';
    if (!v.due) e.due = 'Choose a due date.'; else if (v.due < D.today) e.due = 'The due date can’t be in the past.'; else if (v.due > '2027-03-31') e.due = 'Q4 goals are due by 31 Mar 2027 at the latest.';
    if (Object.keys(e).length) return { errors: e };
    var g = addG({ title: title, owner: v.owner, level: 'person', dept: person(v.owner).department, parent: v.parent, status: 'not', progress: 0, due: v.due });
    g.checkins.push({ date: D.today, value: 0, note: 'Goal added.', by: by || D.me.name });
    return { ok: true, goal: g, undo: function () { var i = goals.indexOf(g); if (i < 0 || g.checkins.length > 1) return { error: 'changed' }; goals.splice(i, 1); return { ok: true }; } };
  }

  /* ---------- 1:1s ---------- */
  var ones = {};
  var TOPICS = ['Goal check-in: {goal}', 'Feedback on the H2 review', 'Workload for December', 'Leave plans over the holidays', 'Training budget for 2027', 'What is blocking you this week'];
  var ACTS = ['Send a short status note on the Q4 goal', 'Book the training picked for January', 'Draft the Q1 goals', 'Set up a session with the new joiner', 'Share the December leave plan', 'Read the new leave policy'];
  function nextWeekday(k, salt) { var d = addDays(k, 1 + salt % 4), w = toD(d).getDay(); return w === 6 ? addDays(d, 2) : w === 0 ? addDays(d, 1) : d; }
  function oneOnOne(mgrId, repId) {
    var key = mgrId + ':' + repId; if (ones[key]) return ones[key];
    var m = person(mgrId), p = person(repId); if (!m || !p || p.managerId !== mgrId) return null;
    var g = goalsOf(repId).filter(function (x) { return x.level === 'person'; })[0], s = h(key, 60);
    var topic = function (i) { return TOPICS[(s + i) % TOPICS.length].replace('{goal}', g ? g.title : 'Q4 goal'); };
    var o = {
      key: key, manager: mgrId, report: repId, next: nextWeekday(D.today, s), cadence: 'Every two weeks',
      agenda: [0, 1, 2].map(function (i) { return { text: topic(i), owner: i === 1 ? m.name : p.name, due: '' }; }),
      actions: [
        { text: ACTS[s % ACTS.length], owner: p.name, due: addDays(D.today, -3) },
        { text: ACTS[(s + 2) % ACTS.length], owner: m.name, due: D.today },
        { text: ACTS[(s + 4) % ACTS.length], owner: p.name, due: addDays(D.today, 10) },
        { text: 'Agree the H2 rating before calibration', owner: m.name, due: addDays(D.today, -10), done: true }
      ],
      notes: [
        { date: addDays(D.today, -14), text: 'Talked through the self review. ' + first(p) + ' wants more ownership of ' + pick(NEXT[p.department] || NEXT.People, repId, 12) + '.' },
        { date: addDays(D.today, -28), text: 'Goal check-in: ' + (g ? g.title + ' at ' + clamp((g.progress || 0) - 20, 0, 100) + '%.' : 'no goal set yet.') + ' Agreed to meet every two weeks.' }
      ]
    };
    if (p.start > addDays(D.today, -28)) o.notes = [];
    ones[key] = o; return o;
  }
  function setNext(mgrId, repId, date) {
    var o = oneOnOne(mgrId, repId); if (!o) return { error: 'No such 1:1.' };
    if (!date) return { errors: { date: 'Choose a date.' } };
    if (date < D.today) return { errors: { date: 'Choose today or a later date.' } };
    var w = toD(date).getDay(); if (w === 0 || w === 6) return { errors: { date: day(date) + ' is a weekend. Choose a working day.' } };
    var was = o.next; o.next = date;
    return { ok: true, undo: function () { if (o.next !== date) return { error: 'changed' }; o.next = was; return { ok: true }; } };
  }
  function addNote(mgrId, repId, text, by) {
    var o = oneOnOne(mgrId, repId); if (!o) return { error: 'No such 1:1.' };
    if (!String(text || '').trim()) return { errors: { text: 'Write the note first.' } };
    var n = { date: D.today, text: text.trim(), by: by || D.me.name }; o.notes.unshift(n);
    return { ok: true, undo: function () { var i = o.notes.indexOf(n); if (i < 0) return { error: 'changed' }; o.notes.splice(i, 1); return { ok: true }; } };
  }
  var managers = function () { return D.people.filter(function (p) { return isManager(p.id); }); };
  var reportsOf = function (id) { return D.people.filter(function (p) { return p.managerId === id; }); };

  /* ---------- numbers for every screen ---------- */
  function counts() {
    var all = D.people.map(function (p) { return reviews[p.id]; }), inC = all.filter(inCycle);
    var open = inC.filter(function (r) { return r.mgr.state !== 'submitted'; }), rem = toRemind();
    var dclosed = Object.keys(depts).filter(function (k) { return depts[k].closed; });
    return {
      people: all.length, inCycle: inC.length, tooNew: all.filter(function (r) { return r.reason === 'Too new to review'; }).length, excluded: all.length - inC.length,
      selfDone: inC.filter(function (r) { return r.self.state === 'submitted'; }).length,
      selfLate: inC.filter(function (r) { return r.self.state !== 'submitted' && D.today > cycle.selfDue; }).length,
      managerDone: inC.filter(ready).length, managerOpen: open.length, managersOpen: rem.length,
      sentBack: inC.filter(function (r) { return r.mgr.state === 'sentback'; }).length,
      overdue: inC.filter(overdue).length, ready: inC.filter(ready).length,
      goalsAtRisk: goals.filter(function (g) { return g.status === 'risk' || g.status === 'off'; }).length,
      calClosed: dclosed.length, departments: Object.keys(depts).length,
      dueLabel: day(cycle.managerDue), shareLabel: day(cycle.shareOn)
    };
  }

  D.perf = {
    cycle: cycle, RATINGS: RATINGS, COMPETENCIES: COMPETENCIES, QUESTIONS: QUESTIONS, GUIDE: GUIDE, BOX: BOX,
    reviews: reviews, goals: goals, ones: ones, depts: depts, log: log,
    day: day, addDays: addDays,
    reviewOf: function (id) { return reviews[id] || null; },
    list: function () { return D.people.map(function (p) { return reviews[p.id]; }); },
    inCycle: inCycle, ready: ready, overdue: overdue, dueOf: dueOf, selfStatus: selfStatus, mgrStatus: mgrStatus, errorsOf: errorsOf,
    selfView: selfView, canOpen: canOpen, canWrite: function (id) { return !writeGuard(reviews[id]); },
    /* has this department's calibration session started? (closing early is allowed once every review is in) */
    calStarted: function () { return D.today >= cycle.calStart; },
    saveDraft: saveDraft, submit: submit, reopen: reopen, sendBack: sendBack, draftSummary: draftSummary, setSummary: setSummary,
    toRemind: toRemind, remind: remind, remindSelf: remindSelf,
    perfOf: perfOf, boxOf: boxOf, finalRating: finalRating, move: move, inDept: inDept, calDepts: function () { return Object.keys(depts).filter(function (d) { return inDept(d).length; }).sort(); }, canClose: canClose, closeCal: closeCal, reopenCal: reopenCal, calClosed: calClosed,
    distribution: distribution, guide: guide,
    goal: goalById, goalKids: kids, roll: roll, goalTree: goalTree, goalsOf: goalsOf, checkIn: checkIn, setGoalStatus: setGoalStatus, addGoal: addGoal,
    oneOnOne: oneOnOne, setNext: setNext, addNote: addNote, managers: managers, reportsOf: reportsOf,
    counts: counts,
    /* the person's own final rating stays hidden from them until results are shared */
    ratingVisibleTo: function (id, viewerId) { if (id !== viewerId) return true; var r = reviews[id]; return D.today >= cycle.shareOn && ready(r) && calClosed(r); }
  };
  /* saved across reloads (data.js, D.persist); after a restore, new goal ids continue after the highest one */
  if (D.persist) D.persist.register('perf', { set: function () { goals.forEach(function (g) { var n = /^g(\d+)$/.exec(g.id); if (n && +n[1] > GID) GID = +n[1]; }); } });
})();
