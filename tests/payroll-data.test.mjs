import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const window = {};
vm.runInNewContext(readFileSync(new URL('../app/data.js', import.meta.url), 'utf8'), { window });
const D = window.NayaData;
const sum = (a) => a.reduce((s, x) => s + x, 0);

test('run net is the sum of every November payslip', () => {
  assert.equal(D.people.length, 72);
  const nets = D.people.map((p) => D.payOf(p).net);
  assert.equal(D.run.net, sum(nets));
  assert.equal(D.run.net, D.payTotals('2026-11').net);
  assert.equal(D.run.gross, D.payTotals('2026-11').gross);
  assert.equal(D.run.ded, D.payTotals('2026-11').ded);
  assert.equal(D.run.prevNet, D.payTotals('2026-10').net);
  D.people.forEach((p) => assert.equal(p.pay, D.payOf(p).net, p.id));
});

test('every payslip net is gross minus deductions, both months', () => {
  ['2026-10', '2026-11'].forEach((ym) => D.people.forEach((p) => {
    const s = D.payOf(p, ym); if (!s) return;
    assert.equal(s.ded, sum(s.lines.map((l) => l.amt)), p.id + ym);
    assert.equal(s.net, s.gross - s.ded, p.id + ym);
  }));
});

test('part month and joiners', () => {
  const k = D.payOf(D.person.kavya);
  assert.equal(k.days, 30); assert.equal(k.paidDays, 15);
  assert.deepEqual([...k.reasons], ['Part month: joined 16 Nov']);
  ['kavya', 'ishita', 'harsh'].forEach((id) => assert.equal(D.payOf(D.person[id], '2026-10'), null, id));
  assert.equal(D.company.newJoiners, 3);
  assert.equal(D.payOf(D.person.tanvi).paidDays, 28);
  assert.equal(D.deductionsOf(D.person.kavya, '2026-10').length, 0);
});

test('October to November differences carry the right sign', () => {
  const diffs = D.payDiffs('2026-10', '2026-11'), by = {};
  diffs.forEach((d) => { by[d.p.id] = d; });
  assert.ok(by.pooja.diff > 0 && by.divya.diff > 0);
  assert.ok(by.neha.diff < 0 && by.aman.diff < 0 && by.tanvi.diff < 0);
  assert.equal(by.pooja.reason, 'Salary revision from 1 Nov');
  assert.equal(by.neha.reason, 'Diwali bonus in October');
  assert.equal(by.tanvi.reason, 'Loss of pay, 2 days');
  assert.deepEqual(Object.keys(by).sort(), ['aman', 'divya', 'neha', 'pooja', 'tanvi']);
  for (let i = 1; i < diffs.length; i++) assert.ok(Math.abs(diffs[i - 1].diff) >= Math.abs(diffs[i].diff));
});

test('display strings match the computed net', () => {
  assert.equal(D.run.netFull, '₹' + new Intl.NumberFormat('en-IN').format(D.run.net));
  assert.equal(D.run.netShort, '₹' + (D.run.net / 1e5).toFixed(1) + ' L');
  const ans = D.chat.answers['What changes from October?'].text;
  const diff = D.run.net - D.run.prevNet;
  assert.ok(ans.includes('₹' + new Intl.NumberFormat('en-IN').format(Math.abs(diff))), ans);
  assert.equal(D.chat.threads.find((t) => t.id === 't2').msgs[1].text, ans);
  assert.ok(!/12BB/.test(D.task.form12bb.title) || /Form 124 \(earlier 12BB\)/.test(D.task.form12bb.title));
});

const load = () => { const w = {}; vm.runInNewContext(readFileSync(new URL('../app/data.js', import.meta.url), 'utf8'), { window: w }); return w.NayaData; };
const lines = (s) => s.lines.map((l) => l.c + ' ' + l.amt).join(', ');

test('pay rules are pinned to literal amounts', () => {
  const k = D.payOf(D.person.kavya);
  assert.equal(k.gross, 21000);
  assert.equal(lines(k), 'EPF 1512, PT 200, TDS 924');
  assert.equal(D.payOf(D.person.harsh).lines.find((l) => l.c === 'TDS').amt, 4987);
  const n = D.payOf(D.person.neha, '2026-10');
  assert.equal(n.gross, 114000);
  assert.equal(n.lines.find((l) => l.c === 'EPF').amt, 7488);
  const low = D.people.find((p) => p.salary.basic + p.salary.hra + p.salary.special === 19500);
  assert.ok(low, 'someone earns 19500');
  assert.equal(D.payOf(low).lines.find((l) => l.c === 'ESI').amt, 147);
});

test('nobody is paid on a zero salary', () => {
  assert.equal(D.payOf({ id: 'x', start: '2026-11-10', salary: { basic: 0, hra: 0, special: 0 } }), null);
});

test('recompute keeps run, people, counts and chat live', () => {
  const N = load();
  N.people.push({ id: 'zed', name: 'Zed New', start: '2026-11-20', salary: { basic: 18000, hra: 9000, special: 3000 } });
  N.person.zed = N.people[N.people.length - 1];
  N.recompute();
  const t = N.payTotals('2026-11');
  assert.equal(N.run.net, t.net); assert.equal(N.run.people, t.people); assert.equal(t.people, 73);
  assert.equal(N.company.people, N.people.length); assert.equal(N.company.newJoiners, 4);
  assert.equal(N.person.zed.pay, N.payOf(N.person.zed).net);
  assert.equal(N.run.netFull, '₹' + new Intl.NumberFormat('en-IN').format(t.net));
  const ans = N.chat.answers['What changes from October?'].text;
  assert.match(ans, /The 4 new joiners on payroll add/);
  assert.equal(N.chat.threads.find((x) => x.id === 't2').msgs[1].text, ans);
});

test('chat sentence reads right for one and zero new joiners', () => {
  const N = load();
  N.person.ishita.start = '2026-10-01'; N.person.harsh.start = '2026-10-01'; N.recompute();
  assert.match(N.chat.answers['What changes from October?'].text, /The new joiner on payroll adds ₹/);
  N.person.kavya.start = '2026-10-01'; N.recompute();
  const a = N.chat.answers['What changes from October?'].text;
  assert.doesNotMatch(a, /joiner/); assert.match(a, /^Net pay is (up|down) ₹[\d,]+ from October\. Other changes (add|take off) ₹[\d,]+\.$/);
});

test('nobody is paid when loss of pay leaves no paid days', () => {
  const N = load();
  N.person.tanvi.start = '2026-11-30'; N.recompute();
  assert.equal(N.payOf(N.person.tanvi), null);
  assert.equal(N.run.notInRun, 1);
  assert.equal(N.run.people, N.people.length - 1);
});

test('run card counts come from the data', () => {
  assert.equal(D.run.joiners, 3);
  assert.equal(D.run.leaving, 1);
  assert.equal(D.run.notInRun, 0);
  assert.equal(D.run.approveBy, '2026-11-24T18:00');
  const N = load();
  N.people.push({ id: 'dec', name: 'Dec Start', start: '2026-12-01', salary: { basic: 18000, hra: 9000, special: 3000 } });
  N.person.dec = N.people[N.people.length - 1]; N.recompute();
  assert.equal(N.run.notInRun, 1); assert.equal(N.run.joiners, 3);
});

test('due dates and last run are listed as given', () => {
  assert.deepEqual(JSON.parse(JSON.stringify(D.dueDates.map((d) => [d.date, d.title, d.confirmed]))), [
    ['2026-11-24', 'Approve November run', true], ['2026-11-25', 'Salaries paid', true], ['2026-12-07', 'TDS deposit', true],
    ['2026-12-15', 'PF payment and return', true], ['2026-12-15', 'ESI payment', true],
    ['2026-12-20', 'Professional tax, Karnataka', false], ['2026-12-31', 'Professional tax, Maharashtra', false]]);
  D.dueDates.forEach((d) => assert.ok(d.note, d.title));
  assert.deepEqual(JSON.parse(JSON.stringify(D.lastRun.map((x) => [x.title, x.date]))), [
    ['Approved by HR and Finance', '2026-10-26'], ['Salaries paid', '2026-10-28'], ['Payslips published', '2026-10-29'],
    ['TDS deposited', '2026-11-07'], ['PF and ESI paid', '2026-11-15']]);
});

test('a person with a cleared start date is not paid', () => {
  const N = load(), before = N.run.people;
  N.person.sneha.start = ''; N.recompute();
  assert.equal(N.payOf(N.person.sneha), null);
  assert.equal(N.payOf(N.person.sneha, '2026-10'), null);
  assert.equal(N.run.people, before - 1);
  assert.equal(N.person.sneha.pay, 0);
});
