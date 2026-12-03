import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const load = () => {
  const w = {};
  for (const f of ['app/data.js', 'app/modules/onboarding.data.js', 'app/modules/documents.data.js']) vm.runInNewContext(readFileSync(new URL('../' + f, import.meta.url), 'utf8'), { window: w });
  return w.NayaData;
};
const GOOD = { name: 'Tara Menon', email: 'tara.menon@example.com', position: 'Designer', department: 'Design', location: 'Pune', managerId: 'rahul', start: '2026-12-08' };

test('joiners: the November hires plus future starts, stage follows the start date', () => {
  const D = load(), O = D.onboard;
  assert.ok(O.joiners.length >= 6);
  ['kavya', 'ishita', 'harsh'].forEach(id => assert.ok(O.joinerById(id).personId, id));
  assert.equal(O.stageOf(O.joinerById('farhan-qadri')), 'Pre-boarding');
  const c = O.counts();
  assert.equal(c.joiners, O.joiners.length);
  assert.ok(c.overdue >= 1, 'one joiner has overdue tasks');
  assert.ok(O.blockedOn(O.joinerById('ananya-kulkarni')), 'the late joiner is blocked on someone');
});

test('plan: due dates run from the start date; ticking records who and when; a repeat does not log twice', () => {
  const D = load(), O = D.onboard, j = O.joinerById('rohit-bansal');
  const t = O.tasksOf(j).find(x => x.off === 0 && x.owner === 'IT desk');
  assert.equal(t.due, j.start);
  assert.equal(O.tasksOf(j).length, 17);
  O.setTask('joiner', j.id, t.id, true, 'Aarav Rao');
  assert.equal(t.doneBy, 'Aarav Rao'); assert.equal(t.doneAt, D.today);
  const n = j.log.length;
  O.setTask('joiner', j.id, t.id, true, 'Aarav Rao');
  assert.equal(j.log.length, n);
  O.setTask('joiner', j.id, t.id, false);
  assert.equal(t.done, false); assert.equal(t.doneBy, '');
  assert.equal(O.setTask('joiner', j.id, 'nope', true), null);
});

test('add joiner validates every field, builds the standard plan, and undo removes it', () => {
  const D = load(), O = D.onboard;
  const bad = O.addJoiner({ name: 'Tara', email: 'nope', position: '', department: 'X', location: 'Mars', managerId: '', start: '2020-01-01' });
  ['name', 'email', 'position', 'department', 'location', 'managerId', 'start'].forEach(k => assert.ok(bad.error[k], k));
  assert.match(O.validate(Object.assign({}, GOOD, { email: D.people[0].email })).email, /already/);
  const r = O.addJoiner(GOOD);
  assert.deepEqual(JSON.parse(JSON.stringify(r.joiner.plan.map(g => g.grp))), ['HR', 'IT', 'Manager', 'New hire']);
  assert.equal(O.stageOf(r.joiner), 'Pre-boarding');
  assert.equal(O.tasksOf(r.joiner).length, 17);
  assert.ok(O.addJoiner(GOOD).error.email, 'the same email is refused the second time');
  assert.equal(D.docs.ofPerson(r.joiner.id).length >= 5, true, 'documents are created for the joiner');
  assert.ok(O.undoAdd(r.joiner.id).ok);
  assert.equal(O.joinerById(r.joiner.id), null);
  assert.ok(D.docs.all().every(d => d.person !== r.joiner.id));
  assert.ok(O.undoAdd('kavya').error, 'a real person is not removed here');
});

test('startFromCandidate adds a joiner, fixes a past date, survives an email clash', () => {
  const D = load(), O = D.onboard, n = O.joiners.length;
  const j = O.startFromCandidate({ name: 'Zoya Khan', position: 'Designer', department: 'Design', location: 'Pune', managerId: 'rahul', joinDate: '2027-01-04', email: 'zoya.khan@example.com' });
  assert.equal(O.joiners.length, n + 1); assert.equal(j.start, '2027-01-04'); assert.ok(j.fromCandidate);
  const k = O.startFromCandidate({ name: 'Zoya Khan', email: 'zoya.khan@example.com', joinDate: '2020-01-01' });
  assert.ok(k, 'a clash does not lose the hire'); assert.ok(k.start >= D.today); assert.notEqual(k.id, j.id);
  assert.ok(k.log.some(l => /moved the start date/.test(l.verb)));
});

test('welcome kit job: runs, waits on the manager, pauses, nothing is sent without a confirm', () => {
  const D = load(), O = D.onboard, id = 'rohit-bansal', j = O.joinerById(id);
  assert.equal(j.job.state, 'ready');
  assert.ok(O.jobStart(id).job); assert.ok(O.jobStart(id).error, 'no second start');
  O.jobTick(id); O.jobTick(id);
  assert.equal(O.draftsOf(j).length, 2);
  assert.ok(O.jobPause(id).ok); assert.equal(O.jobTick(id).length, 0, 'paused does not move');
  assert.ok(O.jobResume(id).ok);
  const ch = O.jobTick(id); assert.equal(ch[0].status, 'waiting'); assert.equal(j.job.state, 'waiting');
  assert.ok(O.sendDraft(id, 'accounts').error, 'unfinished draft cannot be sent');
  assert.ok(O.jobAnswer(id).ok); O.jobTick(id); O.jobTick(id);
  assert.equal(j.job.state, 'done'); assert.equal(O.draftsOf(j).length, 4);
  assert.equal(Object.keys(j.job.sent).length, 0, 'Naya sent nothing');
  assert.ok(O.sendDraft(id, 'welcome', '  ').error, 'empty text is refused');
  const s = O.sendDraft(id, 'welcome', 'Hi Rohit, see you Tuesday.');
  assert.ok(s.ok); assert.equal(s.undo, null, 'an email cannot be unsent');
  assert.ok(O.sendDraft(id, 'welcome').error, 'no double send');
  assert.ok(O.editDraft(id, 'welcome', 'x').error, 'a sent draft is not edited');
  const l = O.sendDraft(id, 'laptop'); assert.ok(l.undo().ok); assert.ok(!O.draftOf(j, 'laptop').sent);
});

test('job cancel keeps finished drafts and can start again', () => {
  const D = load(), O = D.onboard, id = 'meenal-joshi', j = O.joinerById(id);
  assert.ok(O.jobCancel(id).error);
  O.jobStart(id); O.jobTick(id);
  assert.ok(O.jobCancel(id).ok); assert.equal(j.job.state, 'cancelled');
  assert.deepEqual(JSON.parse(JSON.stringify(j.job.steps.map(s => s.status))), ['done', 'skipped', 'skipped', 'skipped']);
  assert.equal(O.draftsOf(j).length, 1);
  assert.ok(O.jobReset(id).ok); assert.equal(j.job.state, 'ready'); assert.equal(j.job.steps[0].status, 'done');
});

test('exits: confirm last working day has guards and undo; payroll is untouched', () => {
  const D = load(), O = D.onboard;
  assert.equal(O.exits.length, 3);
  O.exits.forEach(e => { assert.ok(D.person[e.id]); assert.equal(e.lwd, O.addDays(e.resigned, e.notice)); assert.equal(O.tasksOf(e).length, 14); });
  const e = O.exits.find(x => x.lwdStatus === 'Proposed');
  const pay = JSON.stringify(D.payrollRuns || D.runs || null);
  const r = O.confirmLwd(e.id); assert.ok(r.ok); assert.equal(e.lwdStatus, 'Confirmed');
  assert.ok(O.confirmLwd(e.id).error, 'already confirmed');
  assert.ok(r.undo().ok); assert.equal(e.lwdStatus, 'Proposed');
  assert.equal(JSON.stringify(D.payrollRuns || D.runs || null), pay);
  assert.ok(O.confirmLwd('nobody').error);
});

test('exit interview needs every answer; saving works once complete', () => {
  const D = load(), O = D.onboard, e = O.exits[0];
  const bad = O.saveInterview(e.id, { role: 4 }, ''); assert.ok(bad.error); assert.equal(bad.missing.length, 4);
  assert.ok(O.saveInterview(e.id, { role: 9, manager: 1, growth: 1, pay: 1, recommend: 1 }).error, 'out of range');
  assert.ok(!e.interview.done);
  assert.ok(O.saveInterview(e.id, { role: 4, manager: 'na', growth: 1, pay: 5, recommend: 3 }, 'Left for a bigger team.').ok);
  assert.ok(e.interview.done);
});

test('exit plan has five groups and ticking logs on the exit', () => {
  const D = load(), O = D.onboard, e = O.exits[0];
  assert.deepEqual(JSON.parse(JSON.stringify(e.plan.map(g => g.grp))), ['Assets to return', 'Access to remove', 'Knowledge handover', 'Exit interview', 'Full and final settlement']);
  const t = O.tasksOf(e)[0];
  O.setTask('exit', e.id, t.id, true, 'Aarav Rao');
  assert.ok(t.done); assert.equal(e.log[0].verb.indexOf('ticked'), 0);
});
