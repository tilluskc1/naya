import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

/* a fresh NayaData for every test: the run and decisions are module state */
const load = () => { const window = {}; vm.runInNewContext(readFileSync(new URL('../app/data.js', import.meta.url), 'utf8'), { window }); return window.NayaData; };
const plain = (o) => JSON.parse(JSON.stringify(o));
const at = 'Mon 23 Nov, 6:32 pm';
const clearBlockers = (D) => {
  D.decide('kavya', 'pay', { at }); D.decide('pooja', 'defer', { at });
  D.decide('checkouts', 'present', { at }); D.decide('checkouts-sneha', 'present', { at });
};

test('counts: one vocabulary for Today, Payroll and Tasks', () => {
  const D = load(), c = D.counts();
  assert.deepEqual(plain(c), { people: 72, notReady: 4, ready: 68, todo: 7, blocking: 4 });
  assert.equal(D.blockingTasks().length, c.notReady, 'one blocking task per person');
  assert.deepEqual(plain(D.notReadyIds().sort()), ['arjun', 'kavya', 'pooja', 'sneha']);
  D.decide('kavya', 'pay', { at });
  assert.deepEqual(plain(D.counts()), { people: 72, notReady: 3, ready: 69, todo: 6, blocking: 3 });
});

test('cannot lock with open blockers; cannot approve before lock', () => {
  const D = load();
  assert.equal(D.signOff({ attest: [true, true] }).error, 'not-locked');
  assert.equal(D.lockRun().error, 'blocked');
  assert.equal(D.run.stage, 'inputs');
  D.decide('kavya', 'ask', { at }); /* a request waits on Kavya and still blocks */
  clearBlockers(D); D.decide('kavya', 'ask', { at });
  assert.equal(D.lockRun().error, 'blocked');
  D.decide('kavya', 'pay', { at });
  assert.deepEqual(plain(D.lockRun({ at })), {});
  assert.equal(D.run.stage, 'locked');
  assert.equal(D.run.approvals[0].state, 'Waiting on you');
});

test('sign-off needs every attestation, then shows 1 of 2 and waits on Rohit', () => {
  const D = load(); clearBlockers(D); D.lockRun({ at });
  assert.equal(D.signOff({ attest: [true, false] }).error, 'attest');
  assert.equal(D.signOff({}).error, 'attest');
  assert.deepEqual(plain(D.signOff({ attest: [true, true], at })), {});
  assert.equal(D.run.approvalsDone, 1);
  assert.equal(D.run.approvals[0].state, 'Approved 6:32 pm');
  assert.equal(D.run.approvals[1].state, 'Waiting on Rohit');
  assert.equal(D.run.stage, 'locked', 'Finance has not approved, so the stage stays locked');
  assert.equal(D.unlockRun().error, 'approved', 'withdraw before unlocking');
  assert.equal(D.canApproveAs('Finance'), false);
});

test('withdraw returns to locked and waiting on you', () => {
  const D = load(); clearBlockers(D); D.lockRun({ at }); D.signOff({ attest: [true, true], at });
  assert.deepEqual(plain(D.withdrawApproval({ at })), {});
  assert.equal(D.run.approvalsDone, 0);
  assert.equal(D.run.stage, 'locked');
  assert.equal(D.run.approvals[0].state, 'Waiting on you');
  assert.equal(D.withdrawApproval().error, 'stage');
});

test('send back needs a note and returns the run to inputs as v2', () => {
  const D = load(); clearBlockers(D); D.lockRun({ at });
  assert.equal(D.sendBack('   ').error, 'note');
  assert.equal(D.run.stage, 'locked');
  assert.deepEqual(plain(D.sendBack('Recheck Pooja’s claim', { at })), {});
  assert.equal(D.run.stage, 'inputs');
  assert.equal(D.run.version, 2);
  assert.equal(D.run.log.at(-1).note, 'Recheck Pooja’s claim');
});

test('decisions: hold needs a reason, status words follow, undo restores', () => {
  const D = load(), kavya = D.person.kavya;
  assert.equal(D.decide('kavya', 'hold', { note: ' ' }).error, 'reason');
  assert.equal(D.decisionOf('kavya'), null);
  const r = D.decide('kavya', 'hold', { note: 'Bank letter not received', at });
  assert.equal(D.taskStatus(D.task.kavya).word, 'On hold');
  assert.equal(D.payStatusOf(kavya, D.notReadyIds()), 'On hold');
  assert.equal(D.resolved.kavya, true);
  D.undoDecision('kavya', r.prev);
  assert.equal(D.decisionOf('kavya'), null);
  assert.equal(D.taskStatus(D.task.kavya).word, 'To do');
  assert.equal(D.payStatusOf(kavya, D.notReadyIds()), 'Bank name mismatch');
  assert.equal(D.counts().blocking, 4);
  /* change a decision, then undo back to the earlier one */
  D.decide('kavya', 'ask', { at });
  assert.equal(D.payStatusOf(kavya, D.notReadyIds()), 'Waiting on Kavya');
  const r2 = D.decide('kavya', 'pay', { at });
  assert.equal(D.taskStatus(D.task.kavya).word, 'Paying as usual');
  D.undoDecision('kavya', r2.prev);
  assert.equal(D.taskStatus(D.task.kavya).word, 'Waiting on Kavya');
});

test('decisions on blocking tasks are frozen while the run is locked', () => {
  const D = load(); clearBlockers(D); D.lockRun({ at });
  assert.equal(D.decide('kavya', 'hold', { note: 'x' }).error, 'locked');
  assert.equal(D.undoDecision('kavya', null).error, 'locked');
  assert.equal(D.decide('december', 'done').prev, null, 'simple tasks still close');
});

test('pay on hold comes off what goes to the bank, and undo puts it back', () => {
  const D = load(), kavya = D.payOf(D.person.kavya, '2026-11').net;
  assert.deepEqual(plain(D.runPayable()).held, []);
  assert.equal(D.runPayable().payable, D.run.net);
  const r = D.decide('kavya', 'hold', { at, note: 'Bank name mismatch' });
  const y = D.runPayable();
  assert.equal(y.heldAmt, kavya);
  assert.equal(y.payable, D.run.net - kavya);
  assert.equal(y.paid, D.run.people - 1);
  assert.equal(y.held[0].person.name, 'Kavya Menon');
  D.undoDecision('kavya', r.prev);
  assert.equal(D.runPayable().payable, D.run.net);
});
