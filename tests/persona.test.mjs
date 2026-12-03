import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

/* "View as" personas: D.persona, D.setPersona, D.viewer, D.can, and what D.me means in each place */
const FILES = ['data.js', 'modules/performance.data.js', 'modules/hiring.data.js', 'modules/onboarding.data.js', 'modules/documents.data.js', 'modules/attendance.data.js', 'modules/me.data.js'];
const load = (pre) => {
  const ctx = vm.createContext({ window: pre || {} });
  for (const f of FILES) vm.runInContext(readFileSync(new URL('../app/' + f, import.meta.url), 'utf8'), ctx);
  return ctx.window.NayaData;
};

test('the default persona is HR: Aarav Rao, the payroll admin, as before', () => {
  const D = load();
  assert.equal(D.persona, 'hr');
  assert.equal(D.viewer().id, 'aarav');
  assert.equal(D.me.name, 'Aarav Rao');
  assert.equal(D.me.role, 'Payroll admin');
  assert.equal(D.personaLabel(), 'Aarav Rao · HR admin');
  assert.deepEqual(Array.from(D.personas, p => D.personaLabel(p.id)), ['Aarav Rao · HR admin', 'Rahul Iyer · Manager', 'Pooja Nair · Employee']);
});

test('setPersona moves the signed-in person (D.me) and back again', () => {
  const D = load();
  D.setPersona('employee');
  assert.equal(D.viewer().id, 'pooja');
  assert.equal(D.me.name, 'Pooja Nair'); assert.equal(D.me.id, 'pooja'); assert.equal(D.me.role, 'Engineer'); assert.equal(D.me.initials, 'PN');
  D.setPersona('manager');
  assert.equal(D.me.name, 'Rahul Iyer'); assert.equal(D.me.role, 'Engineering manager');
  D.setPersona('hr');
  assert.equal(D.me.name, 'Aarav Rao'); assert.equal(D.me.role, 'Payroll admin');
  assert.equal(D.setPersona('ceo').error, 'unknown');
  assert.equal(D.persona, 'hr');
});

test('a page can start in a persona without a URL: window.NAYA_PERSONA', () => {
  const D = load({ NAYA_PERSONA: 'manager' });
  assert.equal(D.persona, 'manager');
  assert.equal(D.me.name, 'Rahul Iyer');
});

test('access matrix: managers and employees lose every admin area', () => {
  const D = load();
  const AREAS = ['today', 'payroll', 'people', 'reports', 'tasks', 'calendar', 'timeoff', 'performance', 'hiring', 'onboarding', 'documents', 'attendance', 'me', 'chat', 'person', 'settings', 'me.team', 'settings.appearance', 'settings.company', 'settings.payroll'];
  const row = () => AREAS.filter(a => D.can(a));
  assert.deepEqual(row(), AREAS.filter(a => a !== 'me.team'), 'HR opens everything except the manager-only team tab');
  D.setPersona('manager');
  assert.deepEqual(row(), ['me', 'chat', 'person', 'settings', 'me.team', 'settings.appearance']);
  D.setPersona('employee');
  assert.deepEqual(row(), ['me', 'chat', 'person', 'settings', 'settings.appearance']);
  assert.equal(D.can('some-future-module'), false, 'areas added later are HR only until someone opens them up');
});

test('profile gating: directory facts for others, job and time off for self and direct reports, never pay or bank', () => {
  const D = load();
  const tabs = id => ['about', 'job', 'timeoff', 'payroll', 'comp', 'documents', 'personal', 'account', 'emergency', 'timeline'].filter(t => D.can('profile.' + t, id));
  assert.equal(tabs('harsh').length, 10);
  D.setPersona('employee');
  assert.equal(D.profileView('harsh'), 'directory');
  assert.deepEqual(tabs('harsh'), ['about']);
  assert.deepEqual(tabs('pooja'), ['about', 'job', 'timeoff']);
  D.setPersona('manager');
  assert.equal(D.profileView('pooja'), 'report');
  assert.deepEqual(tabs('pooja'), ['about', 'job', 'timeoff']);
  assert.equal(D.profileView('aarav'), 'directory', 'Aarav does not report to Rahul');
  assert.deepEqual(tabs('aarav'), ['about']);
});

test('payroll actions refuse outside HR, whatever calls them', () => {
  const D = load();
  D.setPersona('employee');
  const stage = D.run.stage;
  assert.equal(D.lockRun().error, 'access');
  assert.equal(D.decide('kavya', 'hold').error, 'access');
  assert.equal(D.signOff().error, 'access');
  assert.equal(D.canApproveAs('HR'), false);
  assert.equal(D.run.stage, stage);
  D.setPersona('hr');
  assert.notEqual(D.lockRun().error, 'access');
});

/* every use of D.me, sorted: seeded history stays with HR; actions follow the persona */
test('D.me: history seeded at load stays Aarav Rao after a switch', () => {
  const D = load();
  D.setPersona('employee');
  assert.equal(D.run.approvals[0].who, 'Aarav Rao', 'the run sign-off was seeded as HR');
  const d30 = D.docs.byId('d30');
  assert.equal(d30.signers[0].name, 'Aarav Rao', 'documents seed as HR even when first used after a switch');
  assert.ok(d30.history.every(h => h.who !== 'Pooja Nair'));
});

test('D.me: the lazy documents store is built as HR even when the page starts as the employee', () => {
  const D = load({ NAYA_PERSONA: 'employee' });
  assert.equal(D.me.name, 'Pooja Nair');
  const d30 = D.docs.byId('d30');
  assert.equal(d30.signers[0].name, 'Aarav Rao');
  assert.equal(d30.signers[1].name, 'Pooja Nair');
  assert.equal(D.docs.waitingOn(d30).name, 'Pooja Nair');
});

test('D.me: actions are logged under the persona that took them', () => {
  const D = load();
  D.setPersona('employee');
  const g = D.perf.goalsOf('pooja')[0];
  D.perf.checkIn(g.id, 40, 'Sync retries added');
  assert.equal(g.checkins[g.checkins.length - 1].by, 'Pooja Nair');
  D.setPersona('manager');
  const r = D.att.decide('RG-122', 'approve', '');
  assert.equal(r.request.decidedBy, 'Rahul Iyer');
});

test('D.me: time off checks and new requests are for the signed-in person', () => {
  const D = load();
  D.setPersona('employee');
  const c = D.leaveCheck({ type: 'casual', start: '2026-12-07', end: '2026-12-07' });
  assert.equal(c.approver, 'Rahul Iyer');
  assert.equal(c.available, D.balancesOf(D.person.pooja).casual.available);
  D.setPersona('hr');
  assert.notEqual(D.leaveCheck({ type: 'casual', start: '2026-12-07', end: '2026-12-07' }).approver, 'Rahul Iyer');
});

test('Naya refuses other people’s pay outside HR and says who to ask', () => {
  const D = load();
  D.setPersona('employee');
  const a = D.chat.reply('What is Harsh Iyer salary?');
  assert.equal(a.intent, 'denied');
  assert.match(a.text, /can’t show Harsh Iyer’s pay/);
  assert.match(a.text, /HR/);
  assert.doesNotMatch(a.text, /₹/);
  const mine = D.chat.reply('Show my payslip');
  assert.equal(mine.intent, 'mypay');
  assert.match(mine.text, /₹90,880/);
  assert.doesNotMatch(mine.text, /November payslip: net/, 'never an unpublished November slip');
  D.setPersona('manager');
  assert.equal(D.chat.reply('What is Pooja salary?').intent, 'denied', 'a manager does not see a report’s pay either');
  assert.equal(D.chat.reply('What is Pooja Nair leave balance?').intent, 'balance', 'but does see a report’s leave');
  assert.ok(D.chat.starters('me').prompts.every(s => !/run|lock|approve|salar/i.test(s)));
});

test('reviews by persona: Rahul opens and writes only his reports’ reviews, as himself; Pooja opens none (F22)', () => {
  const D = load(), P = D.perf;
  D.setPersona('manager');
  assert.ok(P.canOpen('irfan-das').ok);
  assert.match(P.canOpen('ishita').error, /only for people who report to you/);
  const r = P.reviewOf('irfan-das'), d = { ratings: r.mgr.ratings, na: r.mgr.na, answers: { q1: '<p>Kept exports on time</p>' }, overall: null };
  assert.ok(P.saveDraft('irfan-das', d, D.me.name).ok);
  assert.equal(r.mgr.history[r.mgr.history.length - 1].by, 'Rahul Iyer');
  assert.ok(P.saveDraft('ishita', d, D.me.name).error, 'another manager’s report is refused in data');
  assert.equal(P.selfView('irfan-das', 'rahul').visible, false, 'Irfan’s unsubmitted self review stays hidden from Rahul');
  D.setPersona('employee');
  assert.ok(P.canOpen('riya-bhat').error);
  D.setPersona('hr');
  assert.ok(P.canOpen('ishita').ok);
});
