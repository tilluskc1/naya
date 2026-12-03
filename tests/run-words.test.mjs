import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

/* F1: every sentence Today says about the run comes from D.runWords(), for every stage of the run */
const load = () => { const window = {}; vm.runInNewContext(readFileSync(new URL('../app/data.js', import.meta.url), 'utf8'), { window }); return window.NayaData; };
const at = 'Mon 23 Nov, 6:32 pm';
const clearBlockers = (D) => {
  D.decide('kavya', 'pay', { at }); D.decide('pooja', 'defer', { at });
  D.decide('checkouts', 'present', { at }); D.decide('checkouts-sneha', 'present', { at });
};
const approve = { title: 'Approve the run', go: 'payroll' }, out = { title: 'Payroll goes out', go: 'payroll' }, slips = { title: 'Payslips go out', go: 'payroll' };

test('inputs: the header counts the people who block payday, then says to lock', () => {
  const D = load(); let w = D.runWords();
  assert.equal(w.phase, 'inputs');
  assert.equal(w.head, '4 people need a decision before payday');
  assert.equal(w.who, 'You approve, then Rohit Sen, Finance');
  assert.equal(D.run.status, 'provisional');
  assert.equal(w.agenda(approve), 'Approve the run');
  clearBlockers(D); w = D.runWords();
  assert.equal(w.head, 'Nothing blocks the run. Lock it next');
  assert.equal(w.next, 'Every decision is made. Lock the run next.');
});

test('locked, approved by HR, approved by Finance, released, paid, published: each says where the run is', () => {
  const D = load(); clearBlockers(D); D.lockRun({ at });
  let w = D.runWords();
  assert.equal(w.phase, 'locked'); assert.equal(w.head, 'Run locked. Sign it off next'); assert.equal(D.run.status, 'locked');
  D.signOff({ attest: [true, true], at }); w = D.runWords();
  assert.equal(w.phase, 'hr');
  assert.equal(w.head, 'Waiting on Rohit Sen to approve');
  assert.equal(w.who, 'You approved. Waiting on Rohit Sen, Finance');
  assert.equal(w.agenda(approve), 'Rohit Sen approves the run', 'the week strip no longer asks you to approve');
  assert.equal(D.run.status, 'approved by you');
  /* Finance approves (no screen does this yet: set it as Finance would) */
  D.run.approvals[1].done = true; D.syncRun(); w = D.runWords();
  assert.equal(w.phase, 'approved'); assert.match(w.head, /^Approved by you and Rohit Sen/); assert.equal(w.agenda(approve), 'Run approved');
  assert.match(D.chat.answers['Who still needs to approve?'].text, /^Nobody/);
  D.run.stage = 'released'; D.syncRun(); w = D.runWords();
  assert.equal(w.phase, 'released'); assert.match(w.head, /released/); assert.equal(w.agenda(out), 'Pay released, reaches accounts'); assert.equal(w.payline, 'Payroll goes out Wed 25 Nov');
  D.run.stage = 'paid'; D.syncRun(); w = D.runWords();
  assert.equal(w.phase, 'paid'); assert.equal(w.head, 'Everyone is paid. Payslips go out next'); assert.equal(w.payline, 'Paid on Wed 25 Nov'); assert.equal(w.agenda(slips), 'Payslips go out');
  D.run.stage = 'published'; D.syncRun(); w = D.runWords();
  assert.equal(w.phase, 'published'); assert.equal(w.agenda(slips), 'Payslips sent'); assert.equal(D.run.status, 'published');
  for (const k of ['head', 'title', 'next', 'who', 'status']) assert.ok(w[k], k + ' is set');
});

test('F2: focus order puts pay blockers first, overdue next, and December inputs last; overdue says Overdue', () => {
  const D = load(), open = D.byFocus(D.tasks.filter((t) => t.state === 'todo' && D.isOpen(t.id))).map((t) => t.id);
  assert.equal(open[0], 'kavya');
  assert.equal(open[open.length - 1], 'december', 'December inputs cannot be opened before 1 Dec');
  assert.ok(open.indexOf('form12bb') < open.indexOf('tanvi-fnf'));
  assert.deepEqual([D.taskStatus(D.task.form12bb).word, D.taskStatus(D.task.form12bb).tone], ['Overdue', 'danger']);
  assert.equal(D.taskStatus(D.task.december).word, 'Opens Tue 1 Dec');
  for (const t of D.tasks) if (t.dueISO) assert.equal(t.due, D.dueLabel(t.dueISO), t.id + ' uses the one due format');
  assert.equal(D.task.kavya.due, 'Tue 24 Nov, 6 pm');
});

test('withdrawing the approval goes back to locked wording', () => {
  const D = load(); clearBlockers(D); D.lockRun({ at }); D.signOff({ attest: [true, true], at }); D.withdrawApproval({ at });
  assert.equal(D.runWords().phase, 'locked');
  assert.equal(D.runWords().head, 'Run locked. Sign it off next');
});
