/* Naya module data: me (employee and manager self-service). Extends window.NayaData; loads after app/data.js and the other
   module data files. One namespace, D.self. It is thin: it reads the other namespaces (time off, payroll, D.att, D.perf, D.docs)
   for the signed-in person (D.viewer(), set by the "View as" persona in data.js) and writes through their functions, so HR sees
   every request, signature and check-in. Runs in Node with only { window } in scope. */
(function () {
  'use strict';
  var D = window.NayaData;
  if (!D || D.self) return;
  var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'], MONTH = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  var DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  var toD = function (k) { var p = String(k).slice(0, 10).split('-').map(Number); return new Date(p[0], p[1] - 1, p[2]); };
  var iso = function (d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  var addDays = function (k, n) { var d = toD(k); d.setDate(d.getDate() + n); return iso(d); };
  var day = function (k) { if (!k) return ''; var d = toD(k); return DOW[d.getDay()] + ' ' + d.getDate() + ' ' + MON[d.getMonth()]; };
  var plural = function (n, one, many) { return n + ' ' + (n === 1 ? one : (many || one + 's')); };
  var lc = function (t) { t = String(t || ''); return /^[A-Z][a-z]/.test(t) ? t.charAt(0).toLowerCase() + t.slice(1) : t; };
  var first = function (p) { return p.first || p.name.split(' ')[0]; };
  var person = function (id) { return D.person[id]; };
  var me = function (pid) { return person(pid) || D.viewer(); };
  var typeName = function (id) { var t = D.timeoff.types.filter(function (x) { return x.id === id; })[0]; return t ? t.name : id; };
  var live = function (r) { return r.status === 'Approved' || r.status === 'Pending'; };

  var S = D.self = {};
  S.day = day; S.lc = lc; S.addDays = addDays; S.monthName = function (ym) { return MONTH[+ym.slice(5, 7) - 1] + ' ' + ym.slice(0, 4); };
  S.TABS = [['home', 'Home'], ['pay', 'Pay'], ['timeoff', 'Time off'], ['attendance', 'Attendance'], ['growth', 'Growth'], ['documents', 'Documents'], ['profile', 'Profile'], ['team', 'Team']];
  S.tabs = function () { return S.TABS.filter(function (t) { return t[0] !== 'team' || D.can('me.team'); }); };
  S.mondayOf = function (k) { var w = (toD(k).getDay() + 6) % 7; return addDays(k, -w); };
  S.team = function (pid) { var v = me(pid); return D.people.filter(function (p) { return p.managerId === v.id; }); };

  /* ---------- pay ---------- */
  /* November shows only once the run's payslips are published (D.run.stage); until then the latest is October */
  S.novPublished = function () { return D.run.stage === 'published'; };
  S.payslips = function (pid) {
    var p = me(pid), months = ['2026-11', '2026-10', '2026-09', '2026-08'];
    return months.filter(function (ym) { return ym !== '2026-11' || S.novPublished(); }).map(function (ym) { var s = D.payOf(p, ym); return s && { ym: ym, label: S.monthName(ym), slip: s, paidOn: ym === '2026-11' ? D.run.payday : { '2026-10': '2026-10-28', '2026-09': '2026-09-28', '2026-08': '2026-08-27' }[ym] }; }).filter(Boolean);
  };
  /* tax year April 2026 to March 2027, payslips that are out */
  S.ytd = function (pid) {
    var p = me(pid), t = { gross: 0, ded: 0, net: 0, tds: 0, pf: 0, months: 0 }, last = S.novPublished() ? 11 : 10;
    for (var m = 4; m <= last; m++) { var s = D.payOf(p, '2026-' + String(m).padStart(2, '0')); if (!s) continue; t.months++; t.gross += s.gross; t.ded += s.ded; t.net += s.net; s.lines.forEach(function (l) { if (l.c === 'TDS') t.tds += l.amt; if (l.c === 'EPF') t.pf += l.amt; }); }
    return t;
  };
  S.declaration = function (pid) {
    var p = me(pid), d = (D.docs ? D.docs.ofPerson(p.id) : D.documentsOf(p)).filter(function (x) { return /Form 124/.test(x.title); })[0];
    return { regime: p.regime, form: 'Form 124 (earlier 12BB)', status: d ? d.status : 'Not submitted', date: d ? d.date : null };
  };
  S.maskIfsc = function (v) { v = String(v || ''); return v.length > 6 ? v.slice(0, 4) + '•••' + v.slice(-3) : v; };

  /* ---------- time off ---------- */
  S.balances = function (pid) { return D.balancesOf(me(pid)); };
  S.requests = function (pid) { var p = me(pid); return D.timeoff.requests.filter(function (r) { return r.person === p.id; }).sort(function (a, b) { return a.start < b.start ? 1 : -1; }); };
  S.nextTimeOff = function (pid) { var p = me(pid); return D.timeoff.requests.filter(function (r) { return r.person === p.id && live(r) && r.end >= D.today; }).sort(function (a, b) { return a.start > b.start ? 1 : -1; })[0] || null; };
  S.holidays = function (n) { return D.holidays.filter(function (h) { return h.date >= D.today; }).slice(0, n || 3); };
  /* the people whose time off matters to me: a manager's direct reports, everyone else's teammates under the same manager */
  S.circle = function (pid) { var v = me(pid), reps = S.team(v.id); return D.persona === 'manager' && reps.length ? reps : D.people.filter(function (p) { return p.managerId && p.managerId === v.managerId && p.id !== v.id; }); };
  S.offBetween = function (pid, start, end) {
    var ids = S.circle(pid).map(function (p) { return p.id; }); end = end || start;
    return D.timeoff.requests.filter(function (r) { return ids.indexOf(r.person) > -1 && live(r) && r.start <= end && r.end >= start; }).sort(function (a, b) { return a.start > b.start ? 1 : -1; });
  };
  /* a request from the signed-in person: the same checks as the Time off dialog (D.leaveCheck), written with D.addRequest */
  S.TYPES = ['casual', 'sick', 'earned', 'compoff', 'lop'];
  S.checkLeave = function (pid, v) { return D.leaveCheck({ person: me(pid).id, type: v.type, start: v.start, end: v.end || v.start, halfStart: !!v.halfStart, halfEnd: v.end && v.end !== v.start ? !!v.halfEnd : false }); };
  S.requestLeave = function (pid, v) {
    var p = me(pid), c = S.checkLeave(p.id, v);
    if (S.TYPES.indexOf(v.type) < 0) c.errors.type = 'Choose a time off type.';
    if (Object.keys(c.errors).length) return { errors: c.errors, check: c };
    var n = 400 + D.timeoff.requests.length, id = 'TO-' + n; while (D.timeoff.requests.some(function (r) { return r.id === id; })) id = 'TO-' + (++n);
    var one = !v.end || v.end === v.start;
    var r = D.addRequest({ id: id, person: p.id, type: v.type, start: v.start, end: v.end || v.start, days: c.days, halfStart: !!v.halfStart, halfEnd: one ? false : !!v.halfEnd, note: String(v.note || '').trim(), status: 'Pending', raised: D.today, by: D.me.name });
    return { ok: true, request: r, approver: c.approver };
  };
  S.cancelLeave = function (pid, id) {
    var p = me(pid), r = D.timeoff.requests.filter(function (x) { return x.id === id; })[0];
    if (!r || r.person !== p.id) return { error: 'This request is not yours.' };
    if (r.status !== 'Pending') return { error: 'Only a pending request can be cancelled. Ask ' + (p.manager || 'your manager') + ' to change an approved one.' };
    var undo = D.cancelRequest(id); return { ok: true, request: r, undo: undo };
  };
  /* a manager decides a direct report's request: Approved, or sent back (Denied) with a note the person sees */
  var evNote = function (r) { return 'Time off, ' + r.days + (r.days === 1 ? ' day' : ' days'); };
  S.decideLeave = function (id, action, note, by) {
    var r = D.timeoff.requests.filter(function (x) { return x.id === id; })[0], v = D.viewer(), q = r && person(r.person);
    if (!r) return { error: 'Request not found.' };
    if (D.persona !== 'hr' && (!q || q.managerId !== v.id)) return { error: 'Only ' + (q ? q.manager : 'their manager') + ' or HR can decide this request.' };
    if (r.status !== 'Pending') return { error: 'This request is already ' + r.status.toLowerCase() + '.' };
    if (action !== 'approve' && action !== 'back') return { error: 'Unknown action.' };
    note = String(note || '').trim();
    if (action === 'back' && note.length < 3) return { errors: { note: 'Say what ' + first(q) + ' should change. ' + first(q) + ' sees this note.' } };
    var prev = { status: r.status, decidedBy: r.decidedBy, decidedAt: r.decidedAt, decisionNote: r.decisionNote }, evs = D.events.slice();
    D.setRequestStatus(id, action === 'approve' ? 'Approved' : 'Denied');
    r.decidedBy = by || D.me.name; r.decidedAt = D.clock(); r.decisionNote = note;
    if (action === 'approve') D.events.forEach(function (ev) { if (ev.type === 'timeoff' && ev.person === r.person && ev.date === r.start) ev.note = evNote(r); });
    else D.events = D.events.filter(function (ev) { return !(ev.type === 'timeoff' && ev.person === r.person && ev.date === r.start); });
    var after = r.status;
    return { ok: true, request: r, undo: function () { if (r.status !== after) return { error: 'This request changed since. Nothing undone.' }; D.setRequestStatus(id, 'Pending'); r.decidedBy = prev.decidedBy; r.decidedAt = prev.decidedAt; r.decisionNote = prev.decisionNote; D.events = evs; return { ok: true }; } };
  };
  S.pendingForMe = function (pid) { var ids = S.team(pid).map(function (p) { return p.id; }); return D.timeoff.requests.filter(function (r) { return ids.indexOf(r.person) > -1 && r.status === 'Pending'; }).sort(function (a, b) { return a.start > b.start ? 1 : -1; }); };

  /* ---------- attendance ---------- */
  S.fixesForMe = function (pid) { var A = D.att, ids = S.team(pid).map(function (p) { return p.id; }); return A ? A.requests.filter(function (r) { return ids.indexOf(r.person) > -1 && r.status === 'Pending' && !r.task; }) : []; };
  /* once the run is locked, November is closed for payroll: a pending fix for a November day can't be decided by anyone here */
  S.LOCKED = 'November attendance is closed for payroll. Ask HR if something is wrong.';
  S.fixClosed = function (r) { var A = D.att; return !!(A && A.isLocked() && String(r.date).slice(0, 7) === A.month); };
  S.fixesToDecide = function (pid) { return S.fixesForMe(pid).filter(function (r) { return !S.fixClosed(r); }); };
  S.attClosed = function () { return !!(D.att && D.att.isLocked()); };

  /* ---------- hiring and onboarding: what a manager (or any panel member) owes ----------
     Thin wrappers over D.hiring and D.onboard. They act as the signed-in person, so HR's screens show that person's name,
     and they fix the "recorded by" wording those modules add when someone other than Aarav acts (they assumed HR records it). */
  var H = function () { return D.hiring; }, O = function () { return D.onboard; };
  S.offersForMe = function (pid) {
    var v = me(pid), h = H(); if (!h) return [];
    return h.candidates.filter(function (c) { var a = h.approver(c.id); return a && a.id === v.id; }).map(function (c) {
      var o = c.offer, j = h.jobOf(c.id), a = h.approver(c.id), i = o.chain.indexOf(a), nx = o.chain[i + 1];
      return { cid: c.id, name: c.name, job: j.title, designation: o.designation, joinDate: o.joinDate, role: a.role, madeBy: o.madeBy, made: o.made, inBand: o.ctc >= j.bandMin && o.ctc <= j.bandMax, next: nx ? person(nx.id) ? person(nx.id).name : nx.id : null };
    });
  };
  var fixRecorded = function (c, name) { var a = c && c.activity && c.activity[0]; if (a && a.who === name) a.what = String(a.what).replace(' (recorded by ' + name + ')', ''); };
  S.approveOffer = function (cid, pid) {
    var v = me(pid), h = H(), a = h && h.approver(cid);
    if (!a || a.id !== v.id) return { error: a ? 'This offer is waiting for ' + (person(a.id) ? person(a.id).name : a.id) + ', not you.' : 'This offer isn’t waiting for approval any more.' };
    var r = h.approveOffer(cid, v.id); if (r.error) return r;
    fixRecorded(h.cand[cid], v.name);
    return { ok: true, done: r.done, next: r.next, undo: function () { return h.undoApprove(cid, v.id); } };
  };
  S.sendBackOffer = function (cid, note, pid) {
    var v = me(pid), h = H(), a = h && h.approver(cid);
    if (!a || a.id !== v.id) return { error: 'This offer isn’t waiting for you any more.' };
    if (String(note || '').trim().length < 3) return { errors: { note: 'Say what should change. HR sees this note.' } };
    var r = h.sendBackOffer(cid, v.id, note); if (r.error) return r;
    return { ok: true, undo: function () { return h.undoSendBack(cid, v.id); } };
  };
  S.scorecardsOwed = function (pid) {
    var v = me(pid), h = H(); if (!h) return [];
    return h.owed().filter(function (o) { return o.by === v.id; }).map(function (o) { var c = h.cand[o.cid]; return { iv: o.iv.id, cid: o.cid, name: c.name, job: h.jobOf(o.cid).title, round: o.iv.round, date: o.iv.date, due: o.due, late: o.late, comps: h.jobOf(o.cid).comps }; });
  };
  S.submitScorecard = function (ivId, data, pid) {
    var v = me(pid), h = H(), x = h && h.iv(ivId);
    if (!x || x.panel.indexOf(v.id) < 0) return { error: 'You are not on this interview panel.' };
    var r = h.submitScorecard(ivId, v.id, data); if (r.error) return r;
    var s = h.scoreOf(ivId, v.id); if (s && s.enteredBy === v.name) s.enteredBy = null; /* written by the interviewer, not entered for them */
    return { ok: true, undo: function () { return h.withdrawScorecard(ivId, v.id); } };
  };
  var myJoiners = function (v) { var o = O(); return o ? o.joiners.filter(function (j) { return j.managerId === v.id; }) : []; };
  S.onboardTasks = function (pid) {
    var v = me(pid), out = [];
    myJoiners(v).forEach(function (j) { O().tasksOf(j).forEach(function (t) { if (t.owner === v.name && !t.done) out.push({ jid: j.id, joiner: j.name, start: j.start, task: t }); }); });
    return out.sort(function (a, b) { return a.task.due < b.task.due ? -1 : a.task.due > b.task.due ? 1 : 0; });
  };
  S.setOnboardTask = function (jid, taskId, done, pid) {
    var v = me(pid), o = O(), j = o && o.joinerById(jid);
    if (!j || j.managerId !== v.id) return { error: 'This joiner doesn’t report to you.' };
    var t = o.tasksOf(j).filter(function (x) { return x.id === taskId; })[0];
    if (!t) return { error: 'This task is no longer in the plan.' };
    if (t.owner !== v.name) return { error: 'This task belongs to ' + t.owner + '.' };
    if (!!t.done === !!done) return { error: done ? 'This task is already done.' : 'This task is already open.' };
    var r = o.setTask('join', jid, taskId, !!done, v.name); if (!r) return { error: 'This task is no longer in the plan.' };
    return { ok: true, task: r, joiner: j, undo: function () { if (!!t.done !== !!done) return { error: 'changed' }; return o.setTask('join', jid, taskId, !done, v.name) ? { ok: true } : { error: 'changed' }; } };
  };
  S.kitWaits = function (pid) { var v = me(pid); return myJoiners(v).filter(function (j) { return j.job && j.job.state === 'waiting' && j.job.waitOn === v.name; }).map(function (j) { return { jid: j.id, name: j.name, start: j.start }; }); };
  S.answerKit = function (jid, pid) {
    var v = me(pid), o = O(), j = o && o.joinerById(jid);
    if (!j || j.managerId !== v.id) return { error: 'This joiner doesn’t report to you.' };
    if (!j.job || j.job.state !== 'waiting' || j.job.waitOn !== v.name) return { error: 'Naya isn’t waiting on you for ' + (j.name || 'this joiner') + ' any more.' };
    var r = o.jobAnswer(jid, v.name); if (r.error) return r;
    if (j.log[0] && j.log[0].name === v.name) j.log[0].note = ''; /* answered by the manager, not recorded for them */
    return { ok: true, joiner: j };
  };

  /* ---------- growth ---------- */
  S.goals = function (pid) { return D.perf ? D.perf.goalsOf(me(pid).id).filter(function (g) { return g.level === 'person'; }) : []; };
  S.checkInDue = function (g) { var last = g.checkins[g.checkins.length - 1]; return g.status !== 'done' && (!last || last.date <= addDays(D.today, -7)); };
  S.review = function (pid) { return D.perf ? D.perf.reviewOf(me(pid).id) : null; };
  S.selfDue = function (pid) { var r = S.review(pid); return !!(r && r.state === 'in' && r.self.state !== 'submitted'); };
  /* the person's own self review: answers plus an overall score; once submitted it is read-only */
  S.submitSelf = function (pid, data) {
    var r = S.review(pid), P = D.perf; if (!r || r.state !== 'in') return { error: 'You are not in the H2 2026 review.' };
    if (r.self.state === 'submitted') return { error: 'Your self review is already submitted.' };
    var e = {}, a = data.answers || {};
    P.QUESTIONS.forEach(function (q) { if (q.required && !String(a[q.id] || '').trim()) e[q.id] = 'Write an answer to "' + q.q + '"'; });
    if (!(+data.overall >= 1 && +data.overall <= 5)) e.overall = 'Pick an overall score for your half.';
    if (Object.keys(e).length) return { errors: e };
    var before = JSON.parse(JSON.stringify(r.self)), wrap = function (t) { t = String(t || '').trim(); return t ? '<p>' + t.replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }) + '</p>' : ''; };
    r.self.answers = { q1: wrap(a.q1), q2: wrap(a.q2), q3: wrap(a.q3) }; r.self.overall = +data.overall; r.self.state = 'submitted'; r.self.at = D.today;
    P.log.unshift({ at: D.today, when: day(D.today), who: D.me.name, what: 'submitted the self review', person: r.person }); r.log.unshift(P.log[0]);
    return { ok: true, undo: function () { if (r.self.state !== 'submitted' || r.mgr.state === 'submitted') return { error: 'changed' }; r.self = before; P.log.shift(); r.log.shift(); return { ok: true }; } };
  };
  S.reviewsOwed = function (pid) { var P = D.perf; return P ? S.team(pid).map(function (p) { return P.reviewOf(p.id); }).filter(function (r) { return r && r.state === 'in' && r.mgr.state !== 'submitted'; }) : []; };
  S.nextOneOnOne = function (pid) { var p = me(pid); return D.perf && p.managerId ? D.perf.oneOnOne(p.managerId, p.id) : null; };

  /* ---------- documents ---------- */
  S.docs = function (pid) { return D.docs ? D.docs.ofPerson(me(pid).id) : []; };
  S.toSign = function (pid) { var p = me(pid); return S.docs(p.id).filter(function (d) { var w = d.status === 'Waiting for signature' && D.docs.waitingOn(d); return w && w.name === p.name; }); };
  S.asked = function (pid) { var p = me(pid); return D.docs ? D.docs.requests().filter(function (r) { return r.person === p.id; }) : []; };
  /* the text of a letter the person reads before signing: { fields: [[label, value]], paras: [text] }, or null when Naya
     has no text for it. Built the way the Documents screen builds it (documents.js docBody); D.docs has no body function yet. */
  var INR = function (n) { return '₹' + new Intl.NumberFormat('en-IN').format(Math.round(n || 0)); };
  S.letter = function (id, pid) {
    var p = me(pid), X = D.docs, d = X && X.byId(id); if (!d || d.person !== p.id) return null;
    if (d.kind === 'revision') { var s = p.salary; return { fields: [['Effective', '1 Nov 2026'], ['New monthly gross', INR(s.basic + s.hra + s.special)], ['Annual pay (CTC)', INR(D.ctcOf(p))]], paras: ['Dear ' + first(p) + ',', 'Your pay is revised from 1 Nov 2026 as shown. All other terms of your appointment stay the same.', 'Please sign to acknowledge the revision.'] }; }
    var t = d.kind === 'offer' || d.kind === 'appointment' ? d.kind : d.generated ? { 'Experience letter': 'experience', 'Salary certificate': 'salarycert', 'Address proof letter': 'addressproof' }[d.title] : null;
    var g = t ? X.generate(t, p.id) : null;
    return g && !g.error ? { fields: g.fields.slice(4).map(function (f) { return [f.label, f.value]; }), paras: g.paras.slice() } : null;
  };
  S.NO_TEXT = 'Naya has no text for this letter, so you can’t read it here and you can’t sign it. Ask HR to send it again.';
  S.sign = function (pid, id, attested) {
    var p = me(pid), d0 = D.docs.byId(id);
    if (!d0 || d0.person !== p.id) return { error: 'This letter is not yours to sign.' };
    if (!S.letter(id, p.id)) return { error: S.NO_TEXT };
    if (!attested) return { error: 'Tick the box to confirm you read the letter.' };
    var r = D.docs.sign(id, p.name, { attested: !!attested });
    /* documents.data.js words any signature by the signed-in person as "for the company" (it assumed HR); an employee signs as themselves */
    if (r.ok) r.doc.history.forEach(function (h) { if (h.who === p.name && h.iso === D.today && h.what === 'Signed for the company' && r.doc.signers.some(function (s) { return s.name === p.name && s.role === 'Employee'; })) h.what = 'Signed'; });
    return r;
  };
  /* demo only: there is no file picker in this prototype, so the upload is recorded and the document goes to HR to check */
  S.recordUpload = function (pid, reqId) {
    var p = me(pid), X = D.docs, r = X.requestById(reqId);
    if (!r || r.person !== p.id) return { error: 'This request is not yours.' };
    if (r.status !== 'Requested') return { error: 'This request is already ' + r.status.toLowerCase() + '.' };
    if (r.uploadedAt) return { error: 'You already uploaded it. HR is checking it.' };
    var d = X.byId(r.docId), prev = { base: d.base, date: d.date, file: d.file, note: d.note };
    d.base = 'Needs check'; d.date = D.today; d.note = 'Uploaded by ' + p.name + ', waiting for HR to check'; d.file = d.file || p.name.replace(/\s+/g, '_') + '_' + d.title.replace(/[^A-Za-z0-9]+/g, '_') + '.pdf';
    d.history.unshift({ when: day(D.today), iso: D.today, who: p.name, what: 'Uploaded (recorded in the demo)' }); r.uploadedAt = D.today; X.byId(d.id);
    return { ok: true, request: r, doc: d, undo: function () { if (r.status !== 'Requested' || d.base !== 'Needs check') return { error: 'HR already checked it. Nothing undone.' }; d.base = prev.base; d.date = prev.date; d.file = prev.file; d.note = prev.note; d.history.shift(); r.uploadedAt = null; X.byId(d.id); return { ok: true }; } };
  };
  /* policies the person still has to acknowledge; acknowledging moves them into the policy's acknowledged list that HR reads */
  S.acks = {};
  if (D.docs && D.docs.policies && !D.docs.policies._self) {
    var pol0 = D.docs.policies;
    D.docs.policies = function () {
      return pol0().map(function (x) { var mine = (S.acks[x.id] || []).filter(function (id) { return x.pending.indexOf(id) > -1; }); if (!mine.length) return x; x.pending = x.pending.filter(function (id) { return mine.indexOf(id) < 0; }); x.acknowledged = x.acknowledged.concat(mine); x.ack += mine.length; return x; });
    };
    D.docs.policies._self = true;
  }
  S.policies = function (pid) { var p = me(pid); return D.docs ? D.docs.policies().map(function (x) { return { id: x.id, name: x.name, version: x.version, effective: x.effective, summary: x.summary, pending: x.pending.indexOf(p.id) > -1 }; }) : []; };
  S.ackPolicy = function (pid, id) {
    var p = me(pid), x = S.policies(p.id).filter(function (y) { return y.id === id; })[0];
    if (!x) return { error: 'Policy not found.' };
    if (!x.pending) return { error: 'You already acknowledged the ' + lc(x.name) + '.' };
    (S.acks[id] = S.acks[id] || []).push(p.id);
    return { ok: true, policy: x, undo: function () { var a = S.acks[id] || [], i = a.indexOf(p.id); if (i < 0) return { error: 'changed' }; a.splice(i, 1); return { ok: true }; } };
  };

  /* ---------- profile: what a person can change about themselves ---------- */
  var EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/, PIN = /^\d{6}$/;
  S.contactOf = function (pid) { var p = me(pid), e = p.emergency[0] || { name: '', relation: 'Spouse', phone: '' }; return { phone: p.phone, personalEmail: p.personalEmail || '', addr1: p.addr1, addr2: p.addr2, city: p.city, state: p.state, pin: p.pin, emName: e.name, emRelation: e.relation, emPhone: e.phone }; };
  S.contactProblems = function (v) {
    var e = {}, t = function (k) { return String(v[k] == null ? '' : v[k]).trim(); };
    var ph = D.phoneProblem(t('phone')); if (ph) e.phone = ph;
    if (t('personalEmail') && !EMAIL.test(t('personalEmail'))) e.personalEmail = 'Enter an email such as name@example.com, or leave it empty.';
    if (/@meridian\.example$/i.test(t('personalEmail'))) e.personalEmail = 'Use a personal address. Your work email stays as it is.';
    if (!t('addr1')) e.addr1 = 'Enter the first line of your address.';
    if (!t('city')) e.city = 'Enter the city.';
    if (!t('state')) e.state = 'Enter the state.';
    if (!PIN.test(t('pin'))) e.pin = 'Enter the 6-digit PIN code.';
    if (t('emName') || t('emPhone')) {
      if (!t('emName')) e.emName = 'Enter the contact’s full name.';
      var ep = D.phoneProblem(t('emPhone')); if (ep) e.emPhone = ep;
    }
    return e;
  };
  var LABEL = { phone: 'Phone', personalEmail: 'Personal email', addr1: 'Address 1', addr2: 'Address 2', city: 'City', state: 'State', pin: 'PIN code', emergency: 'Emergency contact' };
  S.saveContact = function (pid, v) {
    var p = me(pid), e = S.contactProblems(v); if (Object.keys(e).length) return { errors: e };
    var t = function (k) { return String(v[k] == null ? '' : v[k]).trim(); }, before = { phone: p.phone, personalEmail: p.personalEmail || '', addr1: p.addr1, addr2: p.addr2, city: p.city, state: p.state, pin: p.pin, emergency: JSON.parse(JSON.stringify(p.emergency)) }, changed = [];
    ['phone', 'personalEmail', 'addr1', 'addr2', 'city', 'state', 'pin'].forEach(function (k) { if (t(k) !== String(before[k] || '')) { p[k] = t(k); changed.push(LABEL[k]); } });
    var em = t('emName') ? { name: t('emName'), relation: t('emRelation') || 'Other', phone: t('emPhone') } : null, e0 = p.emergency[0];
    if (em && (!e0 || e0.name !== em.name || e0.relation !== em.relation || e0.phone !== em.phone)) { if (e0) p.emergency[0] = em; else p.emergency.unshift(em); changed.push(LABEL.emergency); }
    if (!changed.length) return { ok: true, changed: [] };
    var h = { date: D.today, who: D.me.name, what: 'Updated ' + changed.join(', ').toLowerCase() + ' (self-service)' }; p.history.unshift(h);
    return { ok: true, changed: changed, undo: function () { if (p.history[0] !== h) return { error: 'changed' }; Object.keys(before).forEach(function (k) { p[k] = before[k]; }); p.history.shift(); return { ok: true }; } };
  };

  /* ---------- Home: what needs me today ---------- */
  S.todos = function (pid) {
    var p = me(pid), out = [], P = D.perf;
    S.toSign(p.id).forEach(function (d) { out.push({ kind: 'sign', title: 'Sign your ' + lc(d.title), sub: 'From HR · waiting for you', tone: 'warning', word: 'To sign', go: 'me-documents' }); });
    S.asked(p.id).filter(function (r) { return r.status === 'Requested' && !r.uploadedAt; }).forEach(function (r) { out.push({ kind: 'upload', title: 'Upload your ' + lc(r.typeLabel), sub: 'HR asked on ' + day(r.createdAt) + ' · due ' + day(r.due), tone: r.due < D.today ? 'danger' : 'warning', word: r.due < D.today ? 'Overdue' : 'To upload', go: 'me-documents' }); });
    if (S.selfDue(p.id)) { var cy = P.cycle; out.push({ kind: 'review', title: 'Write your self review', sub: 'H2 2026 review · due ' + day(cy.selfDue), tone: D.today > cy.selfDue ? 'danger' : 'warning', word: D.today > cy.selfDue ? 'Overdue' : 'Due', go: 'me-growth' }); }
    S.goals(p.id).filter(S.checkInDue).forEach(function (g) { var last = g.checkins[g.checkins.length - 1]; out.push({ kind: 'goal', title: 'Check in on “' + g.title + '”', sub: 'Last check-in ' + (last ? day(last.date) + ', ' + last.value + '%' : 'none yet'), tone: 'info', word: 'Due', go: 'me-growth' }); });
    if (D.att) D.att.requestsFor(p.id).filter(function (r) { return r.status === 'Sent back'; }).forEach(function (r) { out.push({ kind: 'fix', title: 'Your fix for ' + day(r.date) + ' was sent back', sub: r.decidedBy + ': ' + (r.note || 'no note'), tone: 'danger', word: 'Sent back', go: 'me-attendance' }); });
    S.policies(p.id).filter(function (x) { return x.pending; }).forEach(function (x) { out.push({ kind: 'policy', title: 'Read and acknowledge the ' + lc(x.name), sub: x.version + ' · in effect from ' + day(x.effective), tone: 'info', word: 'To read', go: 'me-documents' }); });
    D.timeoff.requests.filter(function (r) { return r.person === p.id && (r.status === 'Pending' || (r.decidedAt && r.end >= D.today)); }).forEach(function (r) {
      out.push({ kind: 'leave', title: typeName(r.type) + ', ' + day(r.start) + (r.end > r.start ? ' to ' + day(r.end) : ''), sub: r.status === 'Pending' ? 'Waiting for ' + (p.manager || 'your manager') : r.status + ' by ' + r.decidedBy + (r.decisionNote ? ': ' + r.decisionNote : ''), tone: r.status === 'Pending' ? 'warning' : r.status === 'Approved' ? 'success' : 'danger', word: r.status === 'Denied' ? 'Sent back' : r.status, go: 'me-timeoff' });
    });
    if (D.persona === 'manager') {
      var n = S.pendingForMe(p.id).length + S.fixesToDecide(p.id).length, rv = S.reviewsOwed(p.id).length, of = S.offersForMe(p.id).length, ob = S.onboardTasks(p.id), kit = S.kitWaits(p.id);
      if (n) out.unshift({ kind: 'approve', title: plural(n, 'request', 'requests') + ' from your team to decide', sub: 'Time off and attendance fixes', tone: 'warning', word: 'To decide', go: 'me-team' });
      if (of) out.push({ kind: 'offer', title: plural(of, 'offer', 'offers') + ' waiting for your approval', sub: 'Hiring · approve or send back', tone: 'warning', word: 'To approve', go: 'me-team' });
      kit.forEach(function (k) { out.push({ kind: 'kit', title: 'Confirm the tools for ' + k.name, sub: 'Naya is waiting on you to finish the welcome kit', tone: 'warning', word: 'Waiting', go: 'me-team' }); });
      if (ob.length) out.push({ kind: 'onboard', title: plural(ob.length, 'onboarding task', 'onboarding tasks') + ' for your new joiners', sub: 'Next: ' + ob[0].task.text + ', due ' + day(ob[0].task.due), tone: ob[0].task.due < D.today ? 'danger' : 'info', word: ob[0].task.due < D.today ? 'Overdue' : 'Open', go: 'me-team' });
      if (rv) out.push({ kind: 'mgrreview', title: plural(rv, 'manager review', 'manager reviews') + ' to write', sub: 'Due ' + day(P.cycle.managerDue), tone: 'warning', word: 'Due', go: 'me-team' });
    }
    if (D.persona !== 'hr') {
      var sc = S.scorecardsOwed(p.id), late = sc.filter(function (s) { return s.late > 0; }).length;
      if (sc.length) out.push({ kind: 'scorecard', title: plural(sc.length, 'interview scorecard', 'interview scorecards') + ' to submit', sub: sc.map(function (s) { return s.name + ', ' + s.round.toLowerCase(); }).join('; '), tone: late ? 'danger' : 'warning', word: late ? 'Late' : 'Due', go: D.persona === 'manager' ? 'me-team' : 'me-home' });
    }
    return out;
  };

  /* seeded once, as HR, at load: HR asked Pooja for an address proof (her address changed in July) */
  if (D.docs && D.docs.request && D.person.pooja && D.persona === 'hr') {
    var has = D.docs.requests().some(function (r) { return r.person === 'pooja' && r.type === 'address'; });
    if (!has) D.docs.request({ people: ['pooja'], type: 'address', due: '2026-11-27', message: D.docs.draftMessage('address', ['pooja'], '2026-11-27') }, 'Aarav Rao');
  }
  /* a page can start in a persona without a URL: window.NAYA_PERSONA = 'employee' before the scripts load */
  if (typeof window.NAYA_PERSONA === 'string' && D.setPersona) D.setPersona(window.NAYA_PERSONA);
})();
