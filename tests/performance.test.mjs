import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

/* Performance (D.perf): the H2 2026 review cycle, goals, 1:1s and calibration. Loads in Node with only { window }. */
const load = () => {
  const window = {}, ctx = { window };
  vm.runInNewContext(readFileSync(new URL('../app/data.js', import.meta.url), 'utf8'), ctx);
  vm.runInNewContext(readFileSync(new URL('../app/modules/performance.data.js', import.meta.url), 'utf8'), ctx);
  return window.NayaData;
};
/* objects come from another vm realm: compare plain copies */
const plain = (x) => JSON.parse(JSON.stringify(x));
const same = (a, b, m) => assert.deepEqual(plain(a), plain(b), m);
const full = (P) => ({
  ratings: { delivery: 4, quality: 3, collab: 4, ownership: 3 }, na: { leading: true },
  answers: { q1: '<p>Shipped the work.</p>', q2: '<p>Own the next thing.</p>', q3: '' }, overall: 3, summary: 'Solid half.'
});

test('cycle, counts and exclusions', () => {
  const D = load(), P = D.perf, c = P.counts();
  assert.equal(P.cycle.name, 'H2 2026 review');
  assert.equal(P.cycle.stage(), 'manager');
  assert.equal(c.people, 72);
  assert.equal(c.inCycle, 68);
  assert.equal(c.tooNew, 3);
  assert.equal(c.managerOpen, 6);
  assert.equal(c.managersOpen, 4);
  assert.equal(c.overdue, 3);
  assert.equal(c.dueLabel, 'Fri 27 Nov');
  assert.equal(c.shareLabel, 'Tue 8 Dec');
  assert.equal(c.selfDone + c.selfLate, c.inCycle);
  assert.equal(c.managerDone + c.managerOpen, c.inCycle);
  ['kavya', 'ishita', 'harsh'].forEach((id) => { const r = P.reviewOf(id); assert.equal(P.inCycle(r), false); assert.equal(r.reason, 'Too new to review'); });
  assert.equal(P.list().length, 72);
});

test('data is the same on every load (no randomness)', () => {
  const a = load().perf, b = load().perf;
  same(a.counts(), b.counts());
  same(a.distribution(null, 'manager'), b.distribution(null, 'manager'));
  assert.equal(JSON.stringify(a.goalTree()), JSON.stringify(b.goalTree()));
  assert.equal(JSON.stringify(a.reviewOf('pooja')), JSON.stringify(b.reviewOf('pooja')));
});

test('statuses are a word plus a tone', () => {
  const P = load().perf;
  const s = P.selfStatus(P.reviewOf('nikhil-qureshi')), m = P.mgrStatus(P.reviewOf('riya-bhat'));
  assert.equal(s.word, 'Overdue'); assert.equal(s.tone, 'danger');
  assert.ok(m.word && m.tone);
  assert.equal(P.mgrStatus(P.reviewOf('pooja')).word, 'Submitted');
});

test('final rating stays hidden from the person until results are shared', () => {
  const D = load(), P = D.perf;
  assert.equal(P.ratingVisibleTo('pooja', 'pooja'), false);
  assert.equal(P.ratingVisibleTo('pooja', 'aarav'), true);
  assert.equal(P.ratingVisibleTo('aarav', 'aarav'), false);
  D.today = '2026-12-08';
  assert.equal(P.ratingVisibleTo('pooja', 'pooja'), false, 'Engineering calibration is not closed, so the rating is not final');
  const fp = P.inDept('Finance')[0].person;
  assert.equal(P.ratingVisibleTo(fp, fp), false);
  assert.ok(P.closeCal('Finance').ok);
  assert.equal(P.ratingVisibleTo(fp, fp), true, 'shared and closed');
});

test('finding 14: closing early needs every manager review in the department, and ratings stay hidden until results are shared', () => {
  const D = load(), P = D.perf;
  assert.equal(P.cycle.stage(), 'manager');
  const fin = P.canClose('Finance');
  assert.equal(fin.ok, true, 'all Finance manager reviews are in, so HR may close early');
  assert.equal(fin.count, P.inDept('Finance').length);
  const fp = P.inDept('Finance')[0].person;
  assert.ok(P.reopen(fp, 'Second look').ok);
  const blocked = P.canClose('Finance');
  assert.equal(blocked.ok, false);
  assert.deepEqual(plain(blocked.missing), [fp]);
  assert.match(blocked.reason, new RegExp(D.person[fp].name));
  assert.ok(P.closeCal('Finance').error);
  P.submit(fp, full(P));
  assert.ok(P.closeCal('Finance').ok);
  assert.equal(P.ratingVisibleTo(fp, fp), false, 'closed before Tue 8 Dec: still hidden from the person');
  assert.equal(P.ratingVisibleTo(fp, 'aarav'), true);
});

test('finding 11: submit undo removes its own log entry, not the newest one', () => {
  const P = load().perf;
  const a = P.submit('riya-bhat', full(P), 'Aarav Rao'), b = P.submit('yash-patil', full(P), 'Aarav Rao');
  assert.ok(a.ok && b.ok);
  assert.ok(a.undo().ok);
  assert.ok(P.log.some((e) => e.person === 'yash-patil' && /submitted/.test(e.what)), 'Yash’s entry stays');
  assert.ok(!P.log.some((e) => e.person === 'riya-bhat' && /submitted/.test(e.what)), 'Riya’s entry is gone');
  assert.equal(P.reviewOf('riya-bhat').log.length, 0);
});

test('finding 12: save-draft undo refuses once the review moved on', () => {
  const D = load(), P = D.perf, id = 'irfan-das';
  const d = P.saveDraft(id, full(P));
  assert.ok(P.submit(id, full(P)).ok);
  const u = d.undo();
  assert.ok(u.error, 'refused after submit');
  assert.equal(P.reviewOf(id).mgr.state, 'submitted');
  assert.ok(P.log[0].person === id && /submitted/.test(P.log[0].what));
  const D2 = load(), P2 = D2.perf, fp = P2.inDept('Finance')[0].person;
  assert.ok(P2.reopen(fp, 'Second look').ok);
  const d2 = P2.saveDraft(fp, { summary: 'x' });
  assert.ok(d2.ok);
  P2.submit(fp, full(P2)); P2.closeCal('Finance');
  assert.ok(d2.undo().error, 'refused once calibration is closed');
  const D3 = load(), P3 = D3.perf, d3 = P3.saveDraft('irfan-das', { ratings: { delivery: 2 } });
  assert.equal(d3.undo().ok, true, 'a draft that is still the latest undoes');
});

test('finding 15: reopen, send back and close undo each remove their own note', () => {
  const D = load(), P = D.perf, n = P.log.length;
  const r1 = P.reopen('pooja', 'Second look', 'Aarav Rao'); assert.equal(P.log.length, n + 1);
  assert.ok(r1.undo().ok); assert.equal(P.log.length, n); assert.equal(P.reviewOf('pooja').log.length, 0);
  const r2 = P.sendBack('pooja', 'Add examples', 'Aarav Rao'); assert.ok(r2.undo().ok); assert.equal(P.log.length, n);
  const c = P.closeCal('Finance', 'Aarav Rao'); assert.equal(P.log.length, n + 1);
  assert.ok(c.undo().ok); assert.equal(P.log.length, n); assert.equal(P.depts.Finance.history.length, 0);
  const c1 = P.closeCal('Finance'); P.reopenCal('Finance', 'New evidence'); P.closeCal('Finance');
  assert.ok(c1.undo().error, 'an old close cannot undo a newer one');
  assert.equal(P.depts.Finance.closed, true);
});

test('set summary undo removes its note and the draft state it started', () => {
  const P = load().perf, id = 'irfan-das', n = P.log.length;
  const s = P.setSummary(id, 'Draft from Naya', 'Aarav Rao');
  assert.equal(P.reviewOf(id).mgr.state, 'draft');
  assert.ok(s.undo().ok);
  assert.equal(P.reviewOf(id).mgr.state, 'notstarted');
  assert.equal(P.log.length, n);
});

test('submit validates, locks, logs who submitted and can be undone', () => {
  const D = load(), P = D.perf, id = 'riya-bhat';
  const bad = P.submit(id, { ratings: {}, na: {}, answers: {}, overall: null }, 'Aarav Rao');
  assert.ok(bad.errors.delivery && bad.errors.q1 && bad.errors.overall);
  assert.equal(P.reviewOf(id).mgr.state === 'submitted', false);
  const before = P.counts();
  const res = P.submit(id, full(P), 'Aarav Rao');
  assert.ok(res.ok);
  const r = P.reviewOf(id);
  assert.equal(r.mgr.state, 'submitted');
  assert.equal(r.mgr.by, 'Aarav Rao for Rahul Iyer');
  assert.equal(P.counts().managerDone, before.managerDone + 1);
  assert.equal(P.ready(r), true);
  assert.ok(P.submit(id, full(P)).error, 'second submit refused');
  assert.ok(P.saveDraft(id, full(P)).error, 'draft refused once submitted');
  assert.ok(res.undo().ok);
  assert.notEqual(P.reviewOf(id).mgr.state, 'submitted');
  same(P.counts(), before);
});

test('save draft keeps values and undo restores the previous draft', () => {
  const P = load().perf, id = 'irfan-das';
  assert.equal(P.reviewOf(id).mgr.state, 'notstarted');
  const res = P.saveDraft(id, { ratings: { delivery: 2 }, na: {}, answers: { q1: 'x' }, overall: 2 });
  assert.ok(res.ok);
  assert.equal(P.reviewOf(id).mgr.state, 'draft');
  assert.equal(P.reviewOf(id).mgr.ratings.delivery, 2);
  res.undo();
  assert.equal(P.reviewOf(id).mgr.state, 'notstarted');
});

test('reopen and send back need a reason and a submitted review', () => {
  const P = load().perf;
  assert.ok(P.reopen('riya-bhat', 'why').error, 'cannot reopen an open review');
  assert.ok(P.reopen('pooja', '  ').errors.reason);
  const r1 = P.reopen('pooja', 'Rating needs a second look', 'Aarav Rao');
  assert.ok(r1.ok); assert.equal(P.reviewOf('pooja').mgr.state, 'draft');
  assert.equal(P.ready(P.reviewOf('pooja')), false, 'leaves calibration');
  assert.ok(r1.undo().ok); assert.equal(P.reviewOf('pooja').mgr.state, 'submitted');
  assert.ok(P.sendBack('pooja', '').errors.note);
  const r2 = P.sendBack('pooja', 'Add examples for collaboration', 'Aarav Rao');
  assert.ok(r2.ok);
  assert.equal(P.reviewOf('pooja').mgr.state, 'sentback');
  assert.equal(P.reviewOf('pooja').mgr.backNote, 'Add examples for collaboration');
  r2.undo(); assert.equal(P.reviewOf('pooja').mgr.state, 'submitted');
});

test('excluded people cannot be reviewed', () => {
  const P = load().perf;
  assert.ok(P.saveDraft('kavya', full(P)).error);
  assert.ok(P.submit('kavya', full(P)).error);
  assert.equal(P.draftSummary('kavya'), null);
});

test('Naya drafts a summary with sources; setting it is undoable and never touches the rating', () => {
  const P = load().perf, id = 'riya-bhat', r = P.reviewOf(id), overall = r.mgr.overall, state = r.mgr.state;
  const d = P.draftSummary(id);
  assert.ok(d.text.length > 20);
  assert.ok(d.sources.length >= 1);
  const res = P.setSummary(id, d.text, 'Aarav Rao');
  assert.ok(res.ok);
  assert.equal(r.mgr.summary, d.text);
  assert.equal(r.mgr.overall, overall);
  assert.equal(r.mgr.state, state);
  res.undo(); assert.notEqual(r.mgr.summary, d.text);
});

test('remind managers marks their open reviews and undo clears it', () => {
  const P = load().perf, groups = P.toRemind();
  assert.equal(groups.length, 4);
  assert.equal(groups.reduce((a, g) => a + g.reviews.length, 0), 6);
  const res = P.remind(groups.map((g) => g.manager.id), 'Aarav Rao');
  assert.equal(res.managers, 4);
  assert.ok(P.toRemind().every((g) => g.reminded));
  assert.equal(P.log[0].who, 'Aarav Rao');
  res.undo();
  assert.ok(P.toRemind().every((g) => !g.reminded));
});

test('calibration: moves need a reason, are logged and undoable; close is blocked while reviews are missing', () => {
  const D = load(), P = D.perf;
  const r = P.reviewOf('pooja'), from = P.boxOf(r), to = { perf: from.perf === 3 ? 2 : 3, pot: from.pot };
  assert.ok(P.move('pooja', to.perf, to.pot, '').errors.reason);
  assert.ok(P.move('pooja', from.perf, from.pot, 'x').error, 'same box refused');
  assert.ok(P.move('riya-bhat', 3, 3, 'x').error, 'not in calibration yet');
  const m = P.move('pooja', to.perf, to.pot, 'Led the Pune fix end to end', 'Aarav Rao');
  assert.ok(m.ok);
  assert.equal(m.entry.by, 'Aarav Rao'); assert.equal(m.entry.at, 'Mon 23 Nov');
  assert.equal(P.depts.Engineering.history[0], m.entry);
  same(P.boxOf(r), to);
  m.undo();
  same(P.boxOf(r), from);
  assert.equal(P.depts.Engineering.history.length, 0);

  const eng = P.canClose('Engineering');
  assert.equal(eng.ok, false); assert.match(eng.reason, /Riya Bhat/);
  assert.ok(P.closeCal('Engineering').error);

  const fin = P.canClose('Finance');
  assert.equal(fin.ok, true);
  const c = P.closeCal('Finance', 'Aarav Rao');
  assert.ok(c.ok); assert.equal(P.depts.Finance.closed, true);
  const fp = P.inDept('Finance')[0];
  assert.ok(P.move(fp.person, 3, 3, 'x').error, 'frozen once closed');
  assert.ok(P.reopen(fp.person, 'x').error, 'review locked once closed');
  c.undo(); assert.equal(P.depts.Finance.closed, false);

  P.closeCal('Finance', 'Aarav Rao');
  assert.ok(P.reopenCal('Finance', '').errors.reason);
  assert.ok(P.reopenCal('Finance', 'New evidence on one rating', 'Aarav Rao').ok);
  assert.equal(P.depts.Finance.closed, false);
  D.today = '2026-12-08'; P.closeCal('Finance');
  assert.ok(P.reopenCal('Finance', 'late').error, 'no reopening after results are shared');
});

test('distribution and guideline add up', () => {
  const P = load().perf, d = P.distribution(null, 'manager'), n = d.reduce((a, b) => a + b, 0);
  assert.equal(n, P.counts().ready);
  assert.equal(P.guide(n).reduce((a, b) => a + b, 0), n);
  same(P.distribution('Engineering', 'final'), P.distribution('Engineering', 'manager'));
});

test('goals: check-ins roll up, need a note, and undo', () => {
  const P = load().perf, g = P.goalsOf('pooja')[0], parent = P.goal(g.parent), roll0 = P.roll(parent.id);
  assert.ok(P.checkIn(g.id, 60, '').errors.note);
  assert.ok(P.checkIn(parent.id, 50, 'x').error, 'parent goals roll up');
  const res = P.checkIn(g.id, 100, 'Sync fixed', 'Aarav Rao');
  assert.ok(res.ok);
  assert.equal(g.progress, 100); assert.equal(g.status, 'done');
  assert.ok(P.roll(parent.id) > roll0);
  res.undo();
  assert.equal(P.roll(parent.id), roll0); assert.equal(g.status, 'risk');
  const s = P.setGoalStatus(g.id, 'on');
  assert.equal(g.status, 'on'); s.undo(); assert.equal(g.status, 'risk');
});

test('goals: add goal validates and can be undone', () => {
  const P = load().perf, n = P.goals.length;
  const bad = P.addGoal({ title: 'Do', owner: '', parent: 'pooja-x', due: '2026-01-01' });
  assert.ok(bad.errors.title && bad.errors.owner && bad.errors.parent && bad.errors.due);
  assert.ok(P.addGoal({ title: 'Close the Pune audit', owner: 'pooja', parent: 'd-engineering', due: '2027-06-01' }).errors.due);
  const res = P.addGoal({ title: 'Close the Pune audit', owner: 'pooja', parent: 'd-engineering', due: '2026-12-31' }, 'Aarav Rao');
  assert.ok(res.ok); assert.equal(P.goals.length, n + 1);
  assert.ok(P.goalsOf('pooja').includes(res.goal));
  res.undo(); assert.equal(P.goals.length, n);
});

test('1:1s: default pair exists, next date guards weekends and the past, notes undo', () => {
  const P = load().perf, o = P.oneOnOne('rohit', 'aarav');
  assert.ok(o && o.agenda.length && o.actions.length && o.notes.length);
  assert.equal(P.oneOnOne('rohit', 'pooja'), null, 'not their report');
  assert.ok(P.setNext('rohit', 'aarav', '2026-11-20').errors.date);
  assert.ok(P.setNext('rohit', 'aarav', '2026-11-28').errors.date, 'Saturday');
  const was = o.next, res = P.setNext('rohit', 'aarav', '2026-12-02');
  assert.ok(res.ok); assert.equal(o.next, '2026-12-02'); res.undo(); assert.equal(o.next, was);
  assert.ok(P.addNote('rohit', 'aarav', ' ').errors.text);
  const nres = P.addNote('rohit', 'aarav', 'Agreed the Q1 goals', 'Aarav Rao');
  assert.equal(o.notes[0].text, 'Agreed the Q1 goals'); nres.undo(); assert.notEqual(o.notes[0].text, 'Agreed the Q1 goals');
  assert.ok(P.managers().some((m) => m.id === 'rohit'));
  assert.ok(P.reportsOf('rohit').some((p) => p.id === 'aarav'));
});

test('an unsubmitted self review is readable only by its author (F23)', () => {
  const D = load(), P = D.perf, r = P.reviewOf('irfan-das');
  assert.equal(r.self.state, 'draft');
  assert.ok(/[a-z]/.test(r.self.answers.q1.replace(/<[^>]*>/g, '')), 'Irfan has draft answers in the data');
  const hr = P.selfView('irfan-das', 'aarav'), mgr = P.selfView('irfan-das', 'rahul');
  for (const v of [hr, mgr]) {
    assert.equal(v.visible, false);
    assert.equal(v.state, 'draft');
    assert.equal(v.due, '2026-11-13');
    same(v.answers, { q1: '', q2: '', q3: '' });
    same(v.ratings, {});
    assert.equal(v.overall, null);
  }
  const own = P.selfView('irfan-das', 'irfan-das');
  assert.equal(own.visible, true);
  assert.equal(own.answers.q1, r.self.answers.q1, 'the author reads their own draft');
  const riya = P.selfView('riya-bhat', 'aarav');
  assert.equal(riya.visible, true, 'a submitted self review is readable by HR and the manager');
  assert.ok(riya.overall >= 1);
  /* Naya's summary never quotes the unsubmitted self review */
  const self1 = r.self.answers.q1.replace(/<[^>]*>/g, '').replace(/^I /, '').slice(0, 20);
  assert.equal(P.draftSummary('irfan-das'), null, 'nothing to summarise: no manager answer, no submitted self review');
  assert.ok(P.saveDraft('irfan-das', { answers: { q1: '<p>Irfan rebuilt the onboarding flow.</p>', q2: '', q3: '' } }).ok);
  const sum = P.draftSummary('irfan-das');
  assert.ok(sum && !sum.text.includes(self1), 'the summary does not quote the draft self review');
  assert.ok(sum.sources.every((s) => !/^Self review/.test(s.label)), 'and does not cite it');
});

test('who may open and write a review: HR, or the review’s own manager (F22)', () => {
  const D = load(), P = D.perf;
  assert.ok(P.canOpen('irfan-das').ok, 'HR opens any review');
  D.setPersona('manager');
  assert.equal(D.viewer().id, 'rahul');
  assert.equal(P.reviewOf('irfan-das').managerId, 'rahul');
  assert.ok(P.canOpen('irfan-das').ok, 'Rahul opens a direct report’s review');
  assert.match(P.canOpen('gaurav-shah').error, /report to you/, 'not someone else’s report');
  assert.match(P.canOpen('nobody').error, /no review/);
  assert.ok(P.canWrite('irfan-das'));
  assert.ok(!P.canWrite('gaurav-shah'));
  assert.match(P.saveDraft('gaurav-shah', {}, 'Rahul Iyer').error, /Only .* or HR/);
  assert.match(P.sendBack('pooja', 'x', 'Rahul Iyer').error, /Only HR/);
  assert.match(P.closeCal('Engineering', 'Rahul Iyer').error, /Only HR/);
  /* Rahul writes and submits as himself: logged under his own name, not as a stand-in */
  const res = P.submit('irfan-das', full(P), 'Rahul Iyer');
  assert.ok(res.ok, JSON.stringify(res));
  const r = P.reviewOf('irfan-das');
  assert.equal(r.mgr.by, 'Rahul Iyer');
  assert.equal(r.mgr.history[r.mgr.history.length - 1].by, 'Rahul Iyer');
  assert.equal(P.log[0].who, 'Rahul Iyer');
  D.setPersona('employee');
  assert.match(P.canOpen('irfan-das').error, /report to you/, 'an employee opens no one’s review');
});
