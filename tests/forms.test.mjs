import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const load = () => { const w = {}; vm.runInNewContext(readFileSync(new URL('../app/data.js', import.meta.url), 'utf8'), { window: w }); return w.NayaData; };

test('working days skip weekends and holidays', () => {
  const D = load();
  assert.equal(D.workingDays('2026-12-07', '2026-12-07'), 1);
  assert.equal(D.workingDays('2026-12-07', '2026-12-11'), 5);
  assert.equal(D.workingDays('2026-12-04', '2026-12-07'), 2, 'Fri to Mon skips the weekend');
  assert.equal(D.workingDays('2026-12-05', '2026-12-06'), 0, 'a weekend alone is zero');
  assert.equal(D.workingDays('2026-12-24', '2026-12-28'), 2, 'Christmas (Fri 25 Dec) and the weekend are skipped');
  assert.equal(D.workingDays('2026-11-06', '2026-11-10'), 3, 'Diwali on Sun 8 Nov is a weekend anyway');
  assert.equal(D.workingDays('2026-11-23', '2026-11-24'), 2, 'an optional holiday stays a working day');
  assert.equal(D.workingDays('2026-12-10', '2026-12-09'), 0, 'end before start');
});

test('half days count 0.5 on the first and last working day', () => {
  const D = load();
  assert.equal(D.workingDays('2026-12-07', '2026-12-07', true, false), 0.5);
  assert.equal(D.workingDays('2026-12-07', '2026-12-09', true, true), 2);
  assert.equal(D.workingDays('2026-12-04', '2026-12-07', true, true), 1);
  assert.equal(D.workingDays('2026-12-05', '2026-12-07', true, false), 1, 'a half day on a Saturday changes nothing');
  assert.equal(D.workingDays('2026-12-07', '2026-12-07', false, true), 0.5, 'finding 6: on a single day either switch is the one half day');
  assert.equal(D.workingDays('2026-12-07', '2026-12-07', true, true), 0.5, 'and it counts once');
  assert.equal(D.leaveCheck({ type: 'casual', start: '2026-12-07', end: '2026-12-07', halfEnd: true }).days, 0.5);
});

test('year end is counted across 31 Dec and 1 Jan', () => {
  const D = load();
  assert.equal(D.workingDays('2026-12-30', '2027-01-04'), 4, 'Wed, Thu, Fri, Mon');
  assert.equal(D.workingDays('2026-12-31', '2027-01-01'), 2);
});

test('leave balance rules', () => {
  const D = load();
  const ok = D.leaveCheck({ type: 'casual', start: '2026-12-07', end: '2026-12-08' });
  assert.equal(Object.keys(ok.errors).length, 0); assert.equal(ok.days, 2); assert.equal(ok.available, 8); assert.equal(ok.after, 6);
  const long = D.leaveCheck({ type: 'casual', start: '2026-12-01', end: '2027-03-31' });
  assert.match(long.errors.type, /Casual leave has 8 days available\. You asked for \d+ days\./);
  assert.ok(long.days > 60);
  const lop = D.leaveCheck({ type: 'lop', start: '2026-12-01', end: '2027-03-31' });
  assert.equal(lop.errors.type, undefined, 'loss of pay is uncapped');
  assert.equal(lop.capped, false);
  assert.ok(D.leaveCheck({ type: 'casual', start: '2026-12-09', end: '2026-12-08' }).errors.end);
  assert.ok(D.leaveCheck({ type: 'casual', start: '2026-11-20', end: '2026-11-20' }).errors.start, 'start in the past');
  assert.ok(D.leaveCheck({ type: 'casual', start: '2026-12-05', end: '2026-12-06' }).errors.end, 'only weekend days');
});

test('overlap with my own request, then cancel and undo', () => {
  const D = load();
  D.addRequest({ id: 'TO-900', person: 'aarav', type: 'casual', start: '2026-12-14', end: '2026-12-15', days: 2, note: '', status: 'Pending' });
  assert.equal(D.timeoff.mine.casual.pending, 2);
  assert.match(D.leaveCheck({ type: 'sick', start: '2026-12-15', end: '2026-12-16' }).errors.start, /already have casual leave/);
  assert.equal(D.leaveCheck({ type: 'sick', start: '2026-12-16', end: '2026-12-16' }).errors.start, undefined);
  const undo = D.cancelRequest('TO-900');
  assert.equal(D.timeoff.requests.find((r) => r.id === 'TO-900').status, 'Canceled');
  assert.equal(D.timeoff.mine.casual.pending, 0);
  undo();
  assert.equal(D.timeoff.requests.find((r) => r.id === 'TO-900').status, 'Pending');
  assert.equal(D.timeoff.mine.casual.pending, 2);
});

test('finding 10: undo of a cancel refuses when a newer request now clashes', () => {
  const D = load();
  D.addRequest({ id: 'TO-900', person: 'aarav', type: 'casual', start: '2026-12-14', end: '2026-12-14', days: 1, note: '', status: 'Pending' });
  const undo = D.cancelRequest('TO-900');
  D.addRequest({ id: 'TO-901', person: 'aarav', type: 'casual', start: '2026-12-14', end: '2026-12-14', days: 1, note: '', status: 'Pending' });
  const r = undo();
  assert.match(r.error, /^Can’t restore it\. You already have casual leave/);
  assert.equal(D.timeoff.requests.find((x) => x.id === 'TO-900').status, 'Canceled');
  assert.equal(D.timeoff.mine.casual.pending, 1);
});

test('seed data uses days, never hours, and real contact names', () => {
  const D = load();
  D.events.filter((e) => e.type === 'timeoff').forEach((e) => assert.doesNotMatch(e.note, /hrs?\b/));
  D.people.forEach((p) => p.emergency.forEach((c) => { assert.notEqual(c.name, 'Family contact'); assert.equal(D.phoneProblem(c.phone), '', c.phone); }));
  assert.ok(D.teamOff('2026-12-07', '2026-12-07').length > 0, 'a teammate is off on 7 Dec');
});

test('phone validation', () => {
  const D = load();
  ['+91 98765 43210', '98765 43210', '+919876543210', '09876543210', '+44 20 7946 0958', '+1 (415) 555-0132'].forEach((n) => assert.equal(D.phoneProblem(n), '', n));
  ['abc', '', '12345', '+91 12345 43210', '+12 34', '98765 4321', '+1234567890123456'].forEach((n) => assert.notEqual(D.phoneProblem(n), '', n));
});

test('job validation and change log', () => {
  const D = load();
  const good = { start: '2024-01-01', position: 'Engineer', department: 'Engineering', location: 'Pune', empType: 'Full-Time', empStatus: 'Active', effective: '2026-11-23' };
  assert.equal(Object.keys(D.jobProblems(good)).length, 0);
  const e = D.jobProblems({ ...good, start: '', position: '  ' });
  assert.deepEqual(Object.keys(e).sort(), ['position', 'start']);
  assert.ok(D.jobProblems({ ...good, effective: '' }).effective);

  const p = D.person.pooja, before = p.position, n = p.history.length;
  const r = D.applyJob(p, { ...good, start: p.start, position: 'Senior engineer', department: p.department, location: p.location, empType: p.empType, empStatus: p.empStatus, managerId: p.managerId, division: p.division }, 'Aarav Rao');
  assert.equal(r.changes.length, 1); assert.equal(p.position, 'Senior engineer');
  assert.equal(p.history.length, n + 1);
  assert.equal(p.history[0].what, 'Position: ' + before + ' → Senior engineer'); assert.equal(p.history[0].who, 'Aarav Rao'); assert.equal(p.history[0].date, D.today);

  const later = D.applyJob(p, { start: p.start, position: 'Lead engineer', department: p.department, location: p.location, empType: p.empType, empStatus: p.empStatus, effective: '2027-01-01' }, 'Aarav Rao');
  assert.equal(later.later, true); assert.equal(p.position, 'Senior engineer', 'a future change does not alter the shown value');
  assert.equal(p.scheduled[0].date, '2027-01-01'); assert.match(p.history[0].what, /^Scheduled for 1 Jan 2027 · Position: Senior engineer → Lead engineer$/);
});
