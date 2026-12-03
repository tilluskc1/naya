// NayaCalendar's pure date helpers in app/components.js (days, shift, title, time, clock, on). Loads with only window = {}.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const w = {}; vm.runInNewContext(readFileSync(new URL('../app/components.js', import.meta.url), 'utf8'), { window: w });
const C = w.NayaCalendar, J = (x) => JSON.parse(JSON.stringify(x));

test('days: one day, a Monday-to-Sunday week, every day of the month', () => {
  assert.deepEqual(J(C.days('day', '2026-11-24')), ['2026-11-24']);
  assert.deepEqual(J(C.days('week', '2026-11-26')), ['2026-11-23', '2026-11-24', '2026-11-25', '2026-11-26', '2026-11-27', '2026-11-28', '2026-11-29']);
  assert.equal(C.days('week', '2026-11-29')[0], '2026-11-23', 'Sunday belongs to the week that started on Monday');
  assert.equal(C.days('month', '2026-02-10').length, 28);
  assert.equal(C.days('agenda', '2026-11-10')[0], '2026-11-01');
});
test('shift: a day, seven days, or the first of another month', () => {
  assert.equal(C.shift('day', '2026-11-30', 1), '2026-12-01');
  assert.equal(C.shift('week', '2026-12-29', 1), '2027-01-05');
  assert.equal(C.shift('month', '2026-01-31', 1), '2026-02-01', 'never overflows into March');
  assert.equal(C.shift('month', '2026-01-15', -1), '2025-12-01');
  assert.equal(C.shift('agenda', '2026-11-15', 1), '2026-12-01');
});
test('title: per view, with the year, across months and years', () => {
  assert.equal(C.title('day', '2026-11-24'), 'Tue 24 Nov 2026');
  assert.equal(C.title('week', '2026-11-24'), '23 – 29 Nov 2026');
  assert.equal(C.title('week', '2026-11-30'), '30 Nov – 6 Dec 2026');
  assert.equal(C.title('week', '2026-12-30'), '28 Dec 2026 – 3 Jan 2027');
  assert.equal(C.title('month', '2026-11-24'), 'November 2026');
});
test('time reads a clock time from a note; clock writes it back', () => {
  assert.equal(C.time('6 pm'), '18:00');
  assert.equal(C.time('Due Tue 6:30 pm'), '18:30');
  assert.equal(C.time('18:00 IST'), '18:00');
  assert.equal(C.time('12 am'), '00:00');
  assert.equal(C.time('12:15 pm'), '12:15');
  assert.equal(C.time('All day'), null);
  assert.equal(C.time(null), null);
  assert.equal(C.clock('18:00'), '6 pm');
  assert.equal(C.clock('09:30'), '9:30 am');
  assert.equal(C.clock('00:00'), '12 am');
  assert.equal(C.clock('12:00'), '12 pm');
});
test('on: a day lists all-day and multi-day events first, then timed events by time', () => {
  const evs = [
    { date: '2026-11-24', title: 'b', time: '14:00' }, { date: '2026-11-24', title: 'a', time: '09:00' },
    { date: '2026-11-20', end: '2026-11-25', title: 'leave' }, { date: '2026-11-24', title: 'holiday' }, { date: '2026-11-25', title: 'other day' }];
  assert.deepEqual(C.on(evs, '2026-11-24').map((e) => e.title), ['leave', 'holiday', 'a', 'b']);
  assert.deepEqual(C.on(evs, '2026-11-26').map((e) => e.title), []);
});
