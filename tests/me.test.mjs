import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

/* "My space" (D.self): each test acts as the employee or the manager, then reads the shared data back as HR */
const FILES = ['data.js', 'modules/performance.data.js', 'modules/hiring.data.js', 'modules/onboarding.data.js', 'modules/documents.data.js', 'modules/attendance.data.js', 'modules/me.data.js'];
const load = (pre) => {
  const ctx = vm.createContext({ window: pre || {} });
  for (const f of FILES) vm.runInContext(readFileSync(new URL('../app/' + f, import.meta.url), 'utf8'), ctx);
  return ctx.window.NayaData;
};
const keys = o => Object.keys(o).sort().join();

test('tabs: the Team tab is for managers only', () => {
  const D = load();
  D.setPersona('employee');
  assert.equal(D.self.tabs().map(t => t[0]).join(), 'home,pay,timeoff,attendance,growth,documents,profile');
  D.setPersona('manager');
  assert.equal(D.self.tabs().map(t => t[0]).pop(), 'team');
});

test('pay: never an unpublished November payslip; YTD counts only payslips that are out', () => {
  const D = load();
  D.setPersona('employee');
  assert.notEqual(D.run.stage, 'published');
  const slips = D.self.payslips();
  assert.equal(slips[0].ym, '2026-10');
  assert.ok(slips.every(s => s.ym !== '2026-11'));
  assert.equal(slips[0].slip.net, 90880);
  assert.equal(D.self.ytd().months, 7);
  assert.equal(D.self.declaration().regime, 'New');
  D.run.stage = 'published';
  assert.equal(D.self.payslips()[0].ym, '2026-11');
  assert.equal(D.self.ytd().months, 8);
});

test('time off: Pooja requests, Rahul approves, Aarav sees it approved and can undo nothing he did not do', () => {
  const D = load();
  D.setPersona('employee');
  const r = D.self.requestLeave(null, { type: 'casual', start: '2026-12-01', end: '2026-12-02', note: 'Family wedding' });
  assert.ok(r.ok, JSON.stringify(r.errors));
  assert.equal(r.approver, 'Rahul Iyer');
  assert.equal(r.request.person, 'pooja');
  assert.equal(r.request.days, 2);
  assert.equal(r.request.by, 'Pooja Nair');
  assert.equal(D.self.decideLeave(r.request.id, 'approve').error.indexOf('Only'), 0, 'Pooja cannot approve her own request');
  D.setPersona('manager');
  assert.ok(D.self.pendingForMe().some(x => x.id === r.request.id));
  assert.equal(keys(D.self.decideLeave(r.request.id, 'back', '').errors), 'note', 'sending back needs a note');
  const d = D.self.decideLeave(r.request.id, 'approve', '');
  assert.ok(d.ok);
  D.setPersona('hr');
  const seen = D.timeoff.requests.find(x => x.id === r.request.id);
  assert.equal(seen.status, 'Approved');
  assert.equal(seen.decidedBy, 'Rahul Iyer');
  assert.ok(d.undo().ok);
  assert.equal(seen.status, 'Pending');
});

test('time off: a send back carries the note Pooja sees; she can cancel a pending request and undo it', () => {
  const D = load();
  D.setPersona('employee');
  const r = D.self.requestLeave(null, { type: 'sick', start: '2026-11-30', end: '2026-11-30', halfStart: true });
  assert.equal(r.request.days, 0.5);
  const c = D.self.cancelLeave(null, r.request.id);
  assert.ok(c.ok);
  assert.ok(D.timeoff.requests.find(x => x.id === r.request.id).status !== 'Pending');
  c.undo();
  assert.equal(D.timeoff.requests.find(x => x.id === r.request.id).status, 'Pending');
  D.setPersona('manager');
  D.self.decideLeave(r.request.id, 'back', 'Please pick Tuesday, we ship on Monday');
  D.setPersona('employee');
  const todo = D.self.todos().find(t => t.kind === 'leave');
  assert.equal(todo.word, 'Sent back');
  assert.match(todo.sub, /Rahul Iyer: Please pick Tuesday/);
  assert.match(D.self.cancelLeave(null, r.request.id).error, /Only a pending request/);
});

test('time off: the same checks as HR (overlap, balance, dates)', () => {
  const D = load();
  D.setPersona('employee');
  const e1 = D.self.requestLeave(null, { type: 'casual', start: '2026-11-10', end: '2026-11-10' });
  assert.ok(e1.errors, 'overlaps her approved leave on 10 Nov');
  const e2 = D.self.requestLeave(null, { type: 'casual', start: '2026-12-07', end: '2026-12-31' });
  assert.ok(e2.errors, 'more casual leave than she has');
  const e3 = D.self.requestLeave(null, { type: 'casual', start: '2026-12-08', end: '2026-12-07' });
  assert.ok(e3.errors, 'end before start');
});

test('documents: Pooja signs her letter and Aarav sees it signed', () => {
  const D = load();
  D.setPersona('employee');
  assert.deepEqual(Array.from(D.self.toSign(), d => d.id), ['d30']);
  assert.ok(D.self.sign(null, 'd30', false).error, 'she must confirm she read it');
  const s = D.self.sign(null, 'd30', true);
  assert.ok(s.ok, s.error);
  D.setPersona('hr');
  const d = D.docs.byId('d30');
  assert.equal(d.status, 'Signed');
  assert.equal(d.signers[1].via, 'self');
  assert.ok(d.history.some(h => h.who === 'Pooja Nair' && h.what === 'Signed'));
});

test('documents: HR asked for an address proof; the demo upload goes to HR to check, with undo', () => {
  const D = load();
  D.setPersona('employee');
  const req = D.self.asked().find(r => r.type === 'address');
  assert.ok(req, 'seeded as HR at load');
  assert.equal(req.by, 'Aarav Rao');
  const u = D.self.recordUpload(null, req.id);
  assert.ok(u.ok);
  assert.match(D.self.recordUpload(null, req.id).error, /already uploaded/);
  D.setPersona('hr');
  assert.equal(D.docs.byId(req.docId).status, 'Needs check');
  assert.ok(u.undo().ok);
  assert.notEqual(D.docs.byId(req.docId).status, 'Needs check');
});

test('documents: acknowledging a policy shows in HR’s policy list, with undo', () => {
  const D = load();
  D.setPersona('employee');
  const before = D.docs.policies().find(p => p.id === 'itsec');
  assert.ok(before.pending.includes('pooja'));
  const a = D.self.ackPolicy(null, 'itsec');
  assert.ok(a.ok);
  assert.ok(D.self.ackPolicy(null, 'itsec').error);
  D.setPersona('hr');
  const after = D.docs.policies().find(p => p.id === 'itsec');
  assert.ok(!after.pending.includes('pooja'));
  assert.ok(after.acknowledged.includes('pooja'));
  assert.equal(after.ack, before.ack + 1);
  a.undo();
  assert.ok(D.docs.policies().find(p => p.id === 'itsec').pending.includes('pooja'));
});

test('profile: contact details validate, save into the person record HR reads, and undo', () => {
  const D = load();
  D.setPersona('employee');
  const v = D.self.contactOf();
  const bad = D.self.saveContact(null, Object.assign({}, v, { phone: '123', pin: '56', personalEmail: 'pooja@meridian.example' }));
  assert.equal(keys(bad.errors), 'personalEmail,phone,pin');
  const ok = D.self.saveContact(null, Object.assign({}, v, { personalEmail: 'pooja.nair@example.com', addr1: '22, Baner Road', emPhone: '+91 90000 20004' }));
  assert.deepEqual(Array.from(ok.changed), ['Personal email', 'Address 1', 'Emergency contact']);
  D.setPersona('hr');
  const p = D.person.pooja;
  assert.equal(p.addr1, '22, Baner Road');
  assert.equal(p.emergency[0].phone, '+91 90000 20004');
  assert.equal(p.history[0].who, 'Pooja Nair');
  ok.undo();
  assert.equal(p.addr1, v.addr1);
});

test('attendance: no double check-in; check-out once; a fix request goes to Rahul and HR sees his decision', () => {
  const D = load();
  D.setPersona('employee');
  assert.match(D.att.clockIn('pooja').error, /checked in at 09:19/);
  assert.ok(D.att.clockOut('pooja').ok);
  assert.ok(D.att.clockOut('pooja').error);
  const f = D.att.requestFix('pooja', '2026-11-16', { out: '19:30' }, 'Stayed late for the release');
  assert.ok(f.ok);
  D.setPersona('manager');
  assert.ok(D.self.fixesForMe().some(r => r.id === f.request.id));
  const d = D.att.decide(f.request.id, 'approve', '', D.me.name);
  assert.ok(d.ok);
  D.setPersona('hr');
  assert.equal(D.att.requestById(f.request.id).status, 'Approved');
  assert.equal(D.att.dayOf('pooja', '2026-11-16').out, '19:30');
});

test('growth: self review needs answers and a score; the final rating stays hidden until Tue 8 Dec', () => {
  const D = load();
  D.setPersona('employee');
  assert.match(D.self.submitSelf(null, {}).error, /already submitted/);
  assert.equal(D.perf.ratingVisibleTo('pooja', 'pooja'), false);
  const e = D.self.submitSelf('nikhil-qureshi', { answers: { q1: ' ' }, overall: 0 });
  assert.equal(keys(e.errors), 'overall,q1,q2');
  const s = D.self.submitSelf('nikhil-qureshi', { answers: { q1: 'Shipped <b>it</b>', q2: 'Tests' }, overall: 4 });
  assert.ok(s.ok);
  const r = D.perf.reviewOf('nikhil-qureshi');
  assert.equal(r.self.state, 'submitted');
  assert.equal(r.self.answers.q1, '<p>Shipped &lt;b&gt;it&lt;/b&gt;</p>', 'answers are escaped');
  assert.ok(s.undo().ok);
  assert.equal(D.perf.reviewOf('nikhil-qureshi').self.state, 'notstarted');
});

test('growth: a goal check-in by the employee shows in HR’s goal record', () => {
  const D = load();
  D.setPersona('employee');
  const g = D.self.goals()[0];
  assert.equal(g.id, 'g4');
  assert.ok(D.self.checkInDue(g));
  D.perf.checkIn(g.id, 45, 'Retries ship Wednesday', D.me.name);
  D.setPersona('hr');
  assert.equal(D.perf.goal('g4').progress, 45);
});

test('home: what needs Pooja, and what needs Rahul', () => {
  const D = load();
  D.setPersona('employee');
  assert.deepEqual(Array.from(D.self.todos(), t => t.kind), ['sign', 'upload', 'goal', 'policy', 'scorecard'], 'Pooja owes a scorecard for Meghna Iyer’s technical round');
  D.setPersona('manager');
  const t = D.self.todos();
  assert.equal(t[0].kind, 'approve');
  assert.match(t[0].title, /^4 requests/);
  assert.ok(t.some(x => x.kind === 'mgrreview' && /^2 manager reviews/.test(x.title)));
  assert.deepEqual(Array.from(D.self.reviewsOwed(), r => r.person).sort(), ['irfan-das', 'riya-bhat']);
});

test('documents: Pooja reads her letter before signing; a letter with no text can’t be signed (F24)', () => {
  const D = load();
  D.setPersona('employee');
  const L = D.self.letter('d30');
  assert.ok(L && L.paras.some(p => /revised from 1 Nov 2026/.test(p)), 'the revision letter has text');
  assert.ok(L.fields.some(f => f[0] === 'Annual pay (CTC)'));
  assert.match(D.self.sign(null, 'd30', false).error, /Tick the box/);
  const other = D.docs.ofPerson('pooja').find(d => !D.self.letter(d.id));
  assert.ok(other, 'Pooja has a document with no text');
  assert.equal(D.self.sign(null, other.id, true).error, D.self.NO_TEXT);
  assert.equal(D.self.letter('d1'), null, 'someone else’s document has no text for Pooja');
  assert.match(D.self.sign(null, 'd1', true).error, /not yours/);
  assert.ok(D.self.sign(null, 'd30', true).ok);
  D.setPersona('hr');
  assert.equal(D.docs.byId('d30').status, 'Signed');
});

test('manager: offers, scorecards, onboarding tasks and the welcome kit; HR sees Rahul’s name (F34)', () => {
  const D = load(), H = D.hiring, O = D.onboard;
  D.setPersona('manager');
  assert.equal(D.self.offersForMe().length, 0, 'at seed no offer waits on Rahul');
  H.undoApprove('neel-joshi', 'rahul');
  const offers = D.self.offersForMe();
  assert.equal(offers.length, 1);
  assert.equal(offers[0].cid, 'neel-joshi');
  assert.equal(offers[0].inBand, true);
  assert.equal(offers[0].next, 'Rohit Sen');
  assert.ok(!('ctc' in offers[0]), 'the list carries no amount');
  assert.equal(D.self.todos().find(t => t.kind === 'offer').title, '1 offer waiting for your approval');
  assert.match(D.self.sendBackOffer('neel-joshi', ' ').errors.note, /Say what should change/);
  const a = D.self.approveOffer('neel-joshi');
  assert.ok(a.ok);
  assert.equal(H.cand['neel-joshi'].activity[0].who, 'Rahul Iyer');
  assert.doesNotMatch(H.cand['neel-joshi'].activity[0].what, /recorded by/);
  assert.match(D.self.approveOffer('neel-joshi').error, /waiting for Rohit Sen/);
  assert.ok(a.undo().ok);
  assert.equal(H.approver('neel-joshi').id, 'rahul');

  assert.equal(D.self.scorecardsOwed().length, 0);
  H.iv('iv03').panel.push('rahul');
  const sc = D.self.scorecardsOwed();
  assert.equal(sc.length, 1);
  assert.equal(sc[0].name, 'Meghna Iyer');
  assert.ok(D.self.submitScorecard('iv03', {}).errors, 'an empty scorecard is refused with field errors');
  assert.match(D.self.submitScorecard('iv17', {}).error, /not on this interview panel/);
  const ratings = Object.fromEntries(sc[0].comps.map(k => [k[0], 3]));
  const s = D.self.submitScorecard('iv03', { ratings, rec: 'yes', note: 'Solid' });
  assert.ok(s.ok);
  assert.equal(H.scoreOf('iv03', 'rahul').enteredBy, null, 'Rahul wrote it himself');
  assert.equal(D.self.scorecardsOwed().length, 0);
  assert.ok(s.undo().ok);

  const tasks = D.self.onboardTasks();
  assert.equal(D.self.todos().find(t => t.kind === 'onboard').title, tasks.length + ' onboarding tasks for your new joiners');
  assert.ok(tasks.every(t => t.task.owner === 'Rahul Iyer' && !t.task.done));
  const t0 = tasks[0], done = D.self.setOnboardTask(t0.jid, t0.task.id, true);
  assert.ok(done.ok);
  assert.equal(D.self.setOnboardTask(t0.jid, t0.task.id, true).error, 'This task is already done.');
  assert.equal(D.self.onboardTasks().length, tasks.length - 1);
  const hrTask = O.tasksOf(O.joinerById(t0.jid)).find(x => x.id === t0.task.id);
  assert.equal(hrTask.doneBy, 'Rahul Iyer');
  assert.ok(done.undo().ok);
  assert.equal(hrTask.done, false);
  const notMine = O.joiners.find(j => j.managerId !== 'rahul');
  assert.match(D.self.setOnboardTask(notMine.id, O.tasksOf(notMine)[0].id, true).error, /doesn’t report to you/);

  assert.deepEqual(Array.from(D.self.kitWaits(), k => k.jid), ['ananya-kulkarni']);
  const k = D.self.answerKit('ananya-kulkarni');
  assert.ok(k.ok);
  assert.equal(O.joinerById('ananya-kulkarni').log[0].name, 'Rahul Iyer');
  assert.equal(O.joinerById('ananya-kulkarni').log[0].note, '');
  assert.match(D.self.answerKit('ananya-kulkarni').error, /isn’t waiting on you/);
  assert.equal(D.self.kitWaits().length, 0);
});

test('locked run: November fixes are closed for payroll, for Pooja and for Rahul (F35)', () => {
  const D = load();
  D.setPersona('manager');
  const before = D.self.fixesToDecide().length;
  assert.equal(before, D.self.fixesForMe().length, 'before the lock every pending fix can be decided');
  D.run.stage = 'locked';
  assert.ok(D.self.attClosed());
  assert.equal(D.self.fixesToDecide().length, 0);
  assert.ok(D.self.fixesForMe().every(D.self.fixClosed));
  assert.equal(D.att.decide(D.self.fixesForMe()[0].id, 'approve', '', D.me.name).error, 'locked');
  assert.match(D.self.todos()[0].title, new RegExp('^' + D.self.pendingForMe().length + ' requests?'), 'the count leaves closed fixes out');
  assert.equal(D.self.LOCKED, 'November attendance is closed for payroll. Ask HR if something is wrong.');
});
