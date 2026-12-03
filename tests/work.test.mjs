import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

/* F17: Tasks is the one list. Each area's rows are counted the way the area counts "needs you", and Today counts the same list */
const AREAS = ['performance', 'hiring', 'onboarding', 'documents', 'attendance', 'me'];
const load = (areas = AREAS) => {
  const ctx = vm.createContext({ window: {} });
  vm.runInContext(readFileSync(new URL('../app/data.js', import.meta.url), 'utf8'), ctx);
  for (const a of areas) vm.runInContext(readFileSync(new URL('../app/modules/' + a + '.data.js', import.meta.url), 'utf8'), ctx);
  return ctx.window.NayaData;
};
const bySource = (rows) => rows.reduce((o, r) => ((o[r.source] = (o[r.source] || 0) + 1), o), {});

test('every area adds its own rows, and the numbers match the area', () => {
  const D = load(), n = bySource(D.work());
  assert.equal(n.Hiring, D.hiring.counts().needsYou, 'Hiring: Needs you');
  assert.equal(n.Attendance, D.att.counts().pending, 'Attendance: waiting for you');
  assert.equal(n.Documents, D.docs.counts().waitingOnMe, 'Documents: waiting on you');
  assert.equal(n.Onboarding, D.onboard.counts().overdue, 'Onboarding: overdue tasks');
  const P = D.perf, late = P.list().filter((r) => P.inCycle(r) && r.self.state !== 'submitted' && D.today > P.cycle.selfDue).length;
  assert.equal(n.Performance, (late ? 1 : 0) + P.toRemind().length, 'Performance: overdue self reviews plus open manager reviews');
  for (const r of D.work()) { assert.ok(r.go && r.title && r.source, r.id); assert.ok(!/^task-/.test(r.go)); }
});

test('Tasks and Today count one list: payroll tasks plus area rows', () => {
  const D = load(), open = D.openWork();
  const payroll = D.tasks.filter((t) => t.state === 'todo' && D.isOpen(t.id)).length;
  assert.equal(open.length, payroll + D.work().length);
  assert.equal(payroll, D.counts().todo, 'D.counts stays the payroll number');
  assert.equal(open[0].id, 'kavya', 'what blocks pay leads');
  assert.equal(open[open.length - 1].id, 'december');
  assert.ok(open.filter((t) => D.isLate(t)).every((t) => D.taskStatus(t).word === 'Overdue'));
});

test('without the area files the list is the payroll tasks alone', () => {
  const D = load([]);
  assert.equal(D.work().length, 0);
  assert.equal(D.openWork().length, D.counts().todo);
});

test('a decision in an area moves its count on Tasks', () => {
  const D = load(), before = bySource(D.work()).Attendance;
  const r = D.att.requests.find((x) => !x.task && x.status === 'Pending');
  const res = D.att.decide(r.id, 'approve', '', D.me.name);
  assert.ok(!res.error, JSON.stringify(res));
  assert.equal(bySource(D.work()).Attendance || 0, before - 1);
  assert.equal(D.att.counts().pending, before - 1);
});

test('due dates use one format', () => {
  const D = load();
  for (const t of D.openWork()) if (t.dueISO) assert.match(t.due, /^(Mon|Tue|Wed|Thu|Fri|Sat|Sun) \d{1,2} [A-Z][a-z]{2}( \d{4})?(, \d{1,2}(:\d\d)? (am|pm))?$/, t.id + ' ' + t.due);
});

test('Today counts only the signed-in person’s work; the rest stays in the Tasks table', () => {
  const D = load(), mine = D.myWork(), open = D.openWork();
  assert.ok(mine.length > 0 && mine.length < open.length);
  for (const t of mine) assert.equal(t.assignee, 'You', t.title);
  assert.equal(open.filter((t) => t.assignee !== 'You').length, open.length - mine.length);
  assert.deepEqual(mine.map((t) => t.id), open.filter((t) => t.assignee === 'You').map((t) => t.id), 'same focus order');
});
