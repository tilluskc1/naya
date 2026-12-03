import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

/* F16: Sneha's Fri 20 Nov is one story everywhere: approved casual leave, a short visit (09:40, no check-out), paid once as leave */
const load = () => {
  const ctx = vm.createContext({ window: {} });
  for (const f of ['../app/data.js', '../app/modules/attendance.data.js']) vm.runInContext(readFileSync(new URL(f, import.meta.url), 'utf8'), ctx);
  return ctx.window.NayaData;
};
const at = 'Mon 23 Nov, 6:32 pm';

test('the task says she was on approved leave, not that she is paid as present', () => {
  const D = load(), t = D.task['checkouts-sneha'];
  const leave = D.timeoff.requests.find((r) => r.person === 'sneha' && r.start === '2026-11-20');
  assert.equal(leave.status, 'Approved'); assert.equal(leave.type, 'casual');
  const words = [t.title, t.hero, t.why, t.risk, t.reason, t.alt].concat(D.optionsOf(t.id).map((o) => [o.label, o.status, o.effect, o.note, o.said].join(' '))).join(' ');
  assert.match(t.why, /approved casual leave/);
  assert.doesNotMatch(words, /as present|full day/, 'nothing says she is paid as present for a leave day');
  assert.equal(D.att.dayOf('sneha', '2026-11-20').status, 'missing', 'attendance still flags the check-in with no check-out');
  assert.match(t.records.map((r) => r.parts.map((p) => p[0]).join('')).join(' '), /09:40/);
  const rg = D.att.requests.find((r) => r.id === 'RG-117');
  assert.match(t.reason, /11:50/); assert.equal(rg.change.out, '11:50');
});

test('both choices keep their ids; paying it keeps the confirm step, the toast and chat card read as sentences', () => {
  const D = load(), o = D.optionsOf('checkouts-sneha');
  assert.equal(o.map((x) => x.id).join(), 'ask,present');
  const pay = D.optionOf('checkouts-sneha', 'present');
  assert.ok(pay.pay, 'a pay decision asks to confirm'); assert.match(pay.label, /^Pay /, 'the chat card title is built from the label');
  assert.equal(D.saidOf('checkouts-sneha', 'present'), 'Sneha is paid for Fri 20 Nov as casual leave. Logged for Finance.');
  assert.ok(!D.decide('checkouts-sneha', 'present', { at }).error);
  assert.equal(D.taskStatus(D.task['checkouts-sneha']).word, 'Paid as casual leave');
  assert.ok(!D.blockingTasks().some((t) => t.id === 'checkouts-sneha'));
});
