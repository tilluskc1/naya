import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const load = () => {
  const ctx = vm.createContext({ window: {} });
  for (const f of ['../app/data.js', '../app/modules/attendance.data.js']) vm.runInContext(readFileSync(new URL(f, import.meta.url), 'utf8'), ctx);
  return ctx.window.NayaData;
};

test('exactly two missing check-outs, Arjun and Sneha on Fri 20 Nov', () => {
  const D = load(), m = D.att.missingCheckouts();
  assert.equal(m.length, 2);
  assert.equal(m.map(x => x.person).sort().join(), 'arjun,sneha');
  assert.ok(m.every(x => x.date === '2026-11-20'));
  assert.equal(m.map(x => x.task).sort().join(), 'checkouts,checkouts-sneha');
});

test('nobody counts as present on an approved leave day', () => {
  const D = load(); let checked = 0;
  for (const t of D.timeoff.requests.filter(t => t.status === 'Approved')) {
    for (const k of D.att.days) {
      if (k < t.start || k > t.end || k >= D.today) continue;
      const d = D.att.dayOf(t.person, k);
      if (['weekend', 'holiday', 'notjoined'].includes(d.status)) continue;
      checked++;
      if (t.person === 'sneha' && k === '2026-11-20') { assert.equal(d.status, 'missing', 'the one scripted leave conflict'); continue; }
      assert.ok(!['present', 'late', 'wfh', 'onsite'].includes(d.status), t.person + ' ' + k + ' is ' + d.status);
    }
  }
  assert.ok(checked > 0);
});

test('records are deterministic across loads', () => {
  const a = load(), b = load();
  for (const p of a.people.slice(0, 20)) assert.equal(JSON.stringify(a.att.weekOf(p.id, '2026-11-16')), JSON.stringify(b.att.weekOf(p.id, '2026-11-16')));
});

test('counts', () => {
  const c = load().att.counts();
  assert.equal(c.missingCheckouts, 2);
  assert.equal(c.pending, 4);
  assert.equal(c.waitingOnTask, 2);
});

test('correct: reason, time, order, nochange, task and future guards', () => {
  const D = load(), A = D.att, n = A.log.length;
  assert.equal(A.correct('aditi-shah', '2026-11-16', { in: '09:00' }, '').error, 'reason');
  assert.equal(A.correct('aditi-shah', '2026-11-16', { in: '9am' }, 'because').error, 'time');
  assert.equal(A.correct('aditi-shah', '2026-11-16', { in: '18:00', out: '09:00' }, 'because').error, 'order');
  assert.equal(A.correct('arjun', '2026-11-20', { out: '18:40' }, 'forgot to check out').error, 'task');
  assert.equal(A.correct('aditi-shah', '2026-11-24', { in: '09:00' }, 'because').error, 'future');
  const d = A.dayOf('aditi-shah', '2026-11-16');
  assert.equal(A.correct('aditi-shah', '2026-11-16', { in: d.in, out: d.out }, 'because').error, 'nochange');
  assert.equal(A.log.length, n, 'failed corrections log nothing');
});

test('correct then undo restores the day and the log', () => {
  const D = load(), A = D.att, before = A.dayOf('aditi-shah', '2026-11-16'), n = A.log.length;
  const r = A.correct('aditi-shah', '2026-11-16', { in: '09:05', out: '18:15' }, 'Door log shows these times.');
  assert.ok(r.ok);
  assert.equal(A.dayOf('aditi-shah', '2026-11-16').in, '09:05');
  assert.equal(A.log.length, n + 1);
  assert.equal(r.entry.by, D.me.name);
  assert.ok(A.canUndoCorrect(r.entry.id));
  assert.ok(A.undoCorrect(r.entry.id).ok);
  assert.equal(JSON.stringify(A.dayOf('aditi-shah', '2026-11-16')), JSON.stringify(before));
  assert.equal(A.log.length, n);
});

test('November edits are refused once the run is locked', () => {
  const D = load(), A = D.att;
  D.run.stage = 'locked';
  assert.equal(A.correct('aditi-shah', '2026-11-16', { in: '09:05' }, 'Door log shows it.').error, 'locked');
  assert.equal(A.setPolicy({ hours: 8, grace: 10, halfBelow: 5, otAfter: 8.5, otMin: 30, lateMarks: 3 }).error, 'locked');
  assert.equal(A.decide('RG-122', 'approve', '').error, 'locked');
  assert.equal(A.requestFix('aditi-shah', '2026-11-16', { in: '09:00' }, 'because').error, 'locked');
});

test('decide: approve changes the day, send back needs a note, undo reverses', () => {
  const D = load(), A = D.att;
  assert.equal(A.decide('RG-122', 'back', '').error, 'note');
  assert.equal(A.requestById('RG-122').status, 'Pending');
  const a = A.decide('RG-122', 'approve', '');
  assert.ok(a.ok);
  assert.equal(A.requestById('RG-122').status, 'Approved');
  assert.equal(A.dayOf('pallavi-patil', '2026-11-17').in, '09:28');
  assert.equal(A.decide('RG-122', 'approve', '').error, 'decided');
  assert.ok(A.undoDecide(a.snap).ok);
  assert.equal(A.requestById('RG-122').status, 'Pending');
  assert.notEqual(A.dayOf('pallavi-patil', '2026-11-17').in, '09:28');
  const b = A.decide('RG-121', 'back', 'Please add the stand-up notes.');
  assert.ok(b.ok);
  assert.equal(A.requestById('RG-121').status, 'Sent back');
  assert.ok(A.undoDecide(b.snap).ok);
  assert.equal(A.requestById('RG-121').status, 'Pending');
});

test('payroll-task requests are never decided here and never call D.decide', () => {
  const D = load(), A = D.att; let called = 0; const orig = D.decide; D.decide = function () { called++; return orig.apply(this, arguments); };
  assert.equal(A.decide('RG-118', 'approve', '').error, 'task');
  assert.equal(A.decide('RG-117', 'back', 'no').error, 'task');
  assert.equal(called, 0);
  assert.equal(A.requestStatus(A.requestById('RG-118')).word, 'Waiting on the payroll task');
});

test('requestFix validates and blocks duplicates', () => {
  const D = load(), A = D.att;
  assert.equal(A.requestFix('nobody', '2026-11-16', { in: '09:00' }, 'because').error, 'unknown');
  assert.equal(A.requestFix('aditi-shah', '2026-11-16', {}, 'because').error, 'empty');
  assert.equal(A.requestFix('aditi-shah', '2026-11-16', { in: 'x' }, 'because').error, 'time');
  assert.equal(A.requestFix('aditi-shah', '2026-11-16', { in: '09:00' }, 'no').error, 'reason');
  assert.equal(A.requestFix('aditi-shah', '2026-11-24', { in: '09:00' }, 'because').error, 'future');
  const r = A.requestFix('aditi-shah', '2026-11-16', { in: '09:00' }, 'Reader was down.');
  assert.ok(r.ok);
  assert.equal(r.request.status, 'Pending');
  assert.equal(A.requestFix('aditi-shah', '2026-11-16', { in: '09:10' }, 'Reader was down.').error, 'duplicate');
});

test('clockIn and clockOut work on today only and guard repeats', () => {
  const D = load(), A = D.att;
  assert.ok(A.clockOut('varun-chopra').error, 'cannot check out before checking in');
  const i = A.clockIn('varun-chopra');
  assert.ok(i.ok);
  assert.equal(i.at, A.now);
  assert.ok(A.clockIn('varun-chopra').error, 'second check-in refused');
  A.setNow('19:00');
  assert.ok(A.clockOut('varun-chopra').ok);
  assert.ok(A.clockOut('varun-chopra').error);
});

test('roster: refusals, a valid swap applies and undoes', () => {
  const D = load(), R = D.att.roster, wk = R.week('2026-11-30');
  const row = wk.rows[0], offIdx = wk.days.findIndex((k, i) => row.cells[i].kind === 'off');
  if (offIdx > -1) assert.equal(R.check({ person: row.person, iso: wk.days[offIdx], shift: 'general' }).error, 'off');
  const ci = wk.rows[1].cells.findIndex(c => c.kind === 'shift'), c1 = wk.rows[1].cells[ci];
  assert.equal(R.check({ person: wk.rows[1].person, iso: wk.days[ci], shift: c1.shift }).error, 'same');
  let found = null;
  for (let d = 0; d < 6 && !found; d++) for (const a of wk.rows) for (const b of wk.rows) {
    const ca = a.cells[d], cb = b.cells[d];
    if (found || a === b || ca.kind !== 'shift' || cb.kind !== 'shift' || ca.shift === cb.shift) continue;
    const o = { person: a.person, iso: wk.days[d], shift: cb.shift, with: b.person };
    if (R.check(o).ok) found = o;
  }
  assert.ok(found, 'a valid swap exists');
  const before = R.shiftOf(found.person, found.iso), s = R.swap(found);
  assert.ok(s.ok);
  assert.equal(s.notify.length, 2);
  assert.equal(R.shiftOf(found.person, found.iso), found.shift);
  R.undoSwap(s.snap);
  assert.equal(R.shiftOf(found.person, found.iso), before);
  assert.equal(R.check({ person: found.person, iso: '2026-11-23', shift: 'general', with: found.with }).error, 'past');
});

test('roster publish: published week refused, draft week lists who is notified', () => {
  const D = load(), R = D.att.roster;
  assert.equal(R.publish('2026-11-16').error, 'published');
  const p = R.publish('2026-11-30');
  if (p.error) { assert.equal(p.error, 'coverage'); return; }
  assert.ok(p.notified.length > 0);
  assert.equal(R.publish('2026-11-30').error, 'published');
});

test('policy validation and edit', () => {
  const D = load(), A = D.att, ok = { hours: 8, grace: 10, halfBelow: 5, otAfter: 8.5, otMin: 30, lateMarks: 3 };
  assert.ok(A.policyProblems(Object.assign({}, ok, { grace: 45 })).grace);
  assert.ok(A.policyProblems(Object.assign({}, ok, { grace: '' })).grace);
  assert.ok(A.policyProblems(Object.assign({}, ok, { halfBelow: 9 })).halfBelow);
  assert.ok(A.policyProblems(Object.assign({}, ok, { otAfter: 7 })).otAfter);
  assert.equal(Object.keys(A.policyProblems(ok)).length, 0);
  assert.equal(A.setPolicy(Object.assign({}, ok, { grace: 45 })).error, 'invalid');
  assert.equal(A.policy.grace, 15);
  const r = A.setPolicy(ok);
  assert.ok(r.ok);
  assert.equal(A.policy.grace, 10);
  A.restorePolicy(r.prev);
  assert.equal(A.policy.grace, 15);
});

test('finding 16: undoing an approval is refused once the day was corrected after it', () => {
  const D = load(), A = D.att;
  const a = A.decide('RG-122', 'approve', '');
  assert.ok(a.ok);
  const c = A.correct('pallavi-patil', '2026-11-17', { out: '19:00' }, 'Door log says 7 pm');
  assert.ok(c.ok);
  const u = A.undoDecide(a.snap);
  assert.equal(u.error, 'changed'); assert.ok(u.message);
  const d = A.dayOf('pallavi-patil', '2026-11-17');
  assert.equal(d.in, '09:28'); assert.equal(d.out, '19:00');
  assert.equal(A.requestById('RG-122').status, 'Approved');
  assert.ok(A.undoCorrect(c.entry.id).ok);
  assert.ok(A.undoDecide(a.snap).ok, 'after the correction is undone, the approval undoes');
  assert.equal(A.dayOf('pallavi-patil', '2026-11-17').in, '10:41');
});

test('finding 17: loss-of-pay days cannot be corrected or approved here', () => {
  const D = load(), A = D.att, n = A.log.length;
  assert.equal(A.dayOf('tanvi', '2026-11-12').status, 'absent');
  assert.ok(A.isLopDay('tanvi', '2026-11-12') && A.isLopDay('tanvi', '2026-11-13'));
  assert.ok(!A.isLopDay('nandini-chopra', '2026-11-19'));
  const r = A.correct('tanvi', '2026-11-12', { in: '09:00', out: '18:00' }, 'She was in the office');
  assert.equal(r.error, 'lop'); assert.match(r.message, /loss of pay in the November run/); assert.match(r.message, /payroll task/);
  assert.equal(A.dayOf('tanvi', '2026-11-12').status, 'absent');
  assert.equal(A.log.length, n);
  assert.equal(A.requestFix('tanvi', '2026-11-13', { in: '09:00', out: '18:00' }, 'I was in').error, 'lop');
  assert.ok(D.payOf(D.person.tanvi).reasons.includes('Loss of pay, 2 days'));
});

test('finding 18: a past check-out cannot be cleared, and a past day cannot be left without one', () => {
  const D = load(), A = D.att, before = A.missingCheckouts().length;
  const r = A.correct('aditi-shah', '2026-11-16', { out: '' }, 'Clear the check-out');
  assert.equal(r.error, 'time'); assert.equal(r.field, 'out'); assert.ok(r.message);
  assert.equal(A.correct('aditi-shah', '2026-11-16', { out: null }, 'Clear the check-out').error, 'time');
  assert.equal(A.correct('nandini-chopra', '2026-11-19', { in: '10:00' }, 'Was at a client').error, 'time', 'no punch: both times needed');
  assert.equal(A.missingCheckouts().length, before);
  assert.ok(A.correct('nandini-chopra', '2026-11-19', { in: '10:00', out: '17:30' }, 'Was at a client').ok);
  assert.equal(A.missingCheckouts().length, before);
});

test('nobody on approved leave shows as absent, late or missing, except Sneha on Fri 20 Nov (her payroll task)', () => {
  const D = load(), A = D.att;
  for (const t of D.timeoff.requests.filter(t => t.status === 'Approved')) {
    for (const k of A.days) {
      if (k < t.start || k > t.end || k > D.today) continue;
      const d = A.dayOf(t.person, k);
      if (['weekend', 'holiday', 'notjoined'].includes(d.status)) continue;
      if (t.person === 'sneha' && k === '2026-11-20') { assert.equal(d.status, 'missing'); assert.equal(d.task, 'checkouts-sneha'); assert.equal(d.exp, 0); continue; }
      assert.equal(d.status, 'leave', t.person + ' ' + k);
    }
  }
  assert.equal(A.dayOf('arjun', '2026-11-20').task, 'checkouts');
  assert.equal(D.task.checkouts.person, 'arjun'); assert.equal(D.task['checkouts-sneha'].person, 'sneha');
});

test('finding 19: a swap cannot be undone after its week is published', () => {
  const D = load(), R = D.att.roster, wk = R.week('2026-11-30');
  let found = null;
  for (let d = 0; d < 6 && !found; d++) for (const a of wk.rows) for (const b of wk.rows) {
    const ca = a.cells[d], cb = b.cells[d];
    if (found || a === b || ca.kind !== 'shift' || cb.kind !== 'shift' || ca.shift === cb.shift) continue;
    const o = { person: a.person, iso: wk.days[d], shift: cb.shift, with: b.person };
    if (R.check(o).ok) found = o;
  }
  assert.ok(found);
  const s = R.swap(found);
  assert.ok(s.ok); assert.equal(s.published, false);
  R.published['2026-11-30'] = 'Mon 23 Nov';
  const u = R.undoSwap(s.snap);
  assert.equal(u.error, 'published'); assert.ok(u.message);
  assert.equal(R.shiftOf(found.person, found.iso), found.shift, 'the published roster stays');
  delete R.published['2026-11-30'];
  const s2 = R.swap({ person: found.with, iso: found.iso, shift: R.shiftOf(found.person, found.iso), with: found.person });
  if (s2.ok) assert.equal(R.undoSwap(s.snap).error, 'changed', 'a newer swap on the same cells blocks the old undo');
});

test('findings 20 and 21: every policy function returns an error once the run is locked', () => {
  const D = load(), A = D.att, ok = { hours: 8, grace: 10, halfBelow: 5, otAfter: 8.5, otMin: 30, lateMarks: 3 };
  const r = A.setPolicy(ok);
  assert.ok(r.ok);
  D.run.stage = 'locked';
  const s = A.setPolicy(ok); assert.equal(s.error, 'locked'); assert.equal(s.message, A.lockedReason);
  const u = A.restorePolicy(r.prev); assert.equal(u.error, 'locked'); assert.equal(u.message, A.lockedReason);
  assert.equal(A.policy.grace, 10, 'nothing changed');
  D.run.stage = 'inputs';
  const r2 = A.setPolicy(Object.assign({}, ok, { grace: 5 }));
  assert.equal(A.restorePolicy(r.prev).error, 'changed', 'an older undo does not overwrite a newer policy');
  assert.ok(A.restorePolicy(r2.prev).ok); assert.equal(A.policy.grace, 10);
});

test('Who is out lists leave, office holidays and absence, never work from home; every Today KPI matches its list', () => {
  const D = load(), A = D.att;
  A.days.filter(k => !A.isNoWorkDay(k)).forEach(k => {
    const S = A.summary(k), out = A.outOn(k);
    assert.ok(!out.some(o => o.status === 'wfh' || o.status === 'onsite'), k + ': nobody working from home is out');
    assert.equal(out.filter(o => o.status === 'leave').length, S.leave, k + ' On leave');
    assert.equal(out.filter(o => o.status === 'holiday').length, S.officeHoliday, k + ' office holiday');
    assert.equal(out.filter(o => o.status === 'absent' || o.status === 'nopunch').length, S.absent, k + ' absent');
    assert.equal(A.remoteOn(k).length, S.wfh + S.onsite, k + ' Work from home');
    assert.equal(A.lateOn(k).length, S.late, k + ' Late');
    assert.equal(A.notInOn(k).length, S.notYet, k + ' Not checked in yet');
    assert.equal(A.missingOn(k).length, S.missing, k + ' Missing check-out');
  });
  const t = A.summary(D.today);
  assert.ok(t.wfh > 0 && A.outOn(D.today).length === 0, 'today: three people at home, nobody out');
});

test('after HR locks the run, pending November requests show closed with the reason and open again on unlock', () => {
  const D = load(), A = D.att;
  const pend = A.requests.filter(r => !r.task && r.status === 'Pending');
  assert.ok(pend.length > 0); assert.equal(A.counts().pending, pend.length);
  D.decide('kavya', 'pay'); D.decide('pooja', 'defer'); D.decide('checkouts', 'present'); D.decide('checkouts-sneha', 'present');
  assert.deepEqual(JSON.parse(JSON.stringify(D.lockRun())), {});
  pend.forEach(r => { const s = A.requestStatus(r); assert.ok(s.closed && !s.open, r.id); assert.equal(s.word, 'Closed: run locked'); assert.equal(s.reason, A.lockedReason); });
  assert.equal(A.counts().pending, 0); assert.equal(A.counts().closedByLock, pend.length);
  assert.equal(A.decide(pend[0].id, 'approve').error, 'locked', 'the data layer still refuses');
  assert.deepEqual(JSON.parse(JSON.stringify(D.unlockRun())), {});
  assert.equal(A.counts().pending, pend.length, 'unlocking opens them again');
  assert.ok(!A.requestStatus(pend[0]).closed);
});
