import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const src = (f) => readFileSync(new URL('../app/' + f, import.meta.url), 'utf8');
const loadTable = () => { const w = {}; vm.runInNewContext(src('components.js'), { window: w }); return w.NayaTable; };
const loadData = () => { const w = {}; vm.runInNewContext(src('data.js'), { window: w }); return w.NayaData; };
const T = loadTable();

const rows = [
  { id: 'a', name: 'Asha', city: 'Pune', note: '=SUM(A1)', net: 500, tag: '-5' },
  { id: 'b', name: 'Bo "B" Rao', city: 'Pune', note: '@home', net: -20, tag: '+1' },
  { id: 'c', name: 'Chitra', city: 'Bengaluru', note: '\tx', net: 300, tag: '\rx' },
  { id: 'd', name: 'Dev', city: 'Pune', note: 'plain', net: 100, tag: '' },
  { id: 'e', name: 'Esha', city: 'Pune', note: '', net: 200, tag: null }
];
const cfg = () => ({
  label: 'Salary register', size: 2, rows,
  cols: [
    { k: 'name', label: 'Full name', fmt: (r) => '<b>' + r.name + '</b>' },
    { k: 'city', label: 'City', filter: true },
    { k: 'note', label: 'Note' },
    { k: 'tag', label: 'Tag' },
    { k: 'hid', label: 'Hidden', hidden: true },
    { k: 'net', label: 'Net pay', money: true, total: true, fmt: () => '<i>money</i>' },
    { k: 'act', label: 'Actions', nosort: true, sr: true, fmt: () => '<button>Approve</button>' }
  ]
});
const lines = (out) => out.text.slice(1).split('\r\n');

test('csv: BOM, CRLF, file name from label, raw values, no HTML, no action or hidden columns', () => {
  const c = cfg(), t = T.state(c), out = T.csv(c, t);
  assert.equal(out.name, 'salary-register.csv');
  assert.equal(out.text.charAt(0), '﻿');
  assert.ok(!/<|Approve|Hidden/.test(out.text), out.text);
  const L = lines(out);
  assert.equal(L[0], '"Full name","City","Note","Tag"');
  assert.equal(L.length, 1 + 5 + 1); /* header, 5 rows (all pages), trailing CRLF */
  assert.equal(L[6], '');
  assert.ok(!out.text.replace(/\r\n/g, '').includes('\n'), 'only CRLF line ends');
});

test('csv: money columns are left out while pay is hidden and included with raw numbers when shown', () => {
  const c = cfg(), t = T.state(c);
  let out = T.csv(c, t);
  assert.equal(out.omitted, true); assert.ok(!/Net pay/.test(out.text));
  t.pay = true; out = T.csv(c, t);
  assert.equal(out.omitted, false);
  const L = lines(out);
  assert.equal(L[0], '"Full name","City","Note","Tag","Net pay"');
  assert.ok(L[2].endsWith(',"-20"'), L[2]); /* numbers stay numbers, even negative */
});

test('csv: quotes doubled and formula starts escaped', () => {
  const c = cfg(), t = T.state(c), L = lines(T.csv(c, t));
  assert.equal(L[1], '"Asha","Pune","\'=SUM(A1)","\'-5"');
  assert.equal(L[2], '"Bo ""B"" Rao","Pune","\'@home","\'+1"');
  assert.equal(L[3], '"Chitra","Bengaluru","\'\tx","\'\rx"');
  assert.equal(L[5], '"Esha","Pune","",""');
});

test('csv: follows filters, search and sort across all pages', () => {
  const c = cfg(), t = T.state(c);
  t.f.city = 'Pune'; t.sort = 'name'; t.dir = -1; t.page = 1;
  const out = T.csv(c, t), L = lines(out);
  assert.equal(out.rows, 4);
  assert.deepEqual(L.slice(1, 5).map((l) => l.split(',')[0]), ['"Esha"', '"Dev"', '"Bo ""B"" Rao"', '"Asha"']);
  t.q = 'dev'; assert.equal(T.csv(c, t).rows, 1);
});

test('csv: selected rows only when the table has a selection and rows are selected', () => {
  const c = cfg(); c.select = true; const t = T.state(c);
  assert.equal(T.csv(c, t).rows, 5);
  t.sel = { b: true, d: true, e: false };
  const out = T.csv(c, t);
  assert.equal(out.rows, 2); assert.equal(out.selected, true);
  assert.match(lines(out)[1], /^"Bo/);
  t.hide = { city: true };
  assert.equal(lines(T.csv(c, t))[0], '"Full name","Note","Tag"');
});

test('reports: statutory figures agree with the payslip lines and the run totals', () => {
  const D = loadData();
  let pfEe = 0, pfEr = 0, esiEe = 0, ded = 0, net = 0, esiN = 0;
  D.people.forEach((p) => {
    const s = D.payOf(p); if (!s) return;
    const line = (c) => (s.lines.find((l) => l.c === c) || { amt: 0 }).amt;
    assert.equal(s.basic + s.hra + s.special + s.bonus, s.gross, p.id);
    assert.equal(s.er.epf, Math.round(s.basic * 0.12), p.id);
    assert.equal(line('EPF'), Math.round(s.basic * 0.12), p.id);
    if (line('ESI')) { esiN++; assert.equal(s.er.esi, Math.ceil(s.gross * 0.0325), p.id); } else assert.equal(s.er.esi, 0, p.id);
    pfEe += line('EPF'); pfEr += s.er.epf; esiEe += line('ESI'); ded += s.ded; net += s.net;
  });
  const t = D.payTotals('2026-11');
  assert.equal(ded, t.ded); assert.equal(net, t.net); assert.equal(net, D.run.net);
  assert.equal(pfEe, pfEr); assert.ok(esiN > 0 && esiEe > 0);
});

test('reports: a person added at runtime with no salary has no pay and is left out of pay reports', () => {
  const D = loadData();
  const np = { id: 'new-hire', name: 'New Hire', first: 'New', last: 'Hire', position: 'Engineer', department: 'Engineering', office: 'Pune', location: 'Pune', start: '2026-11-20', tags: ['new'], pan: 'Not added', bank: 'Not added', notes: [], emergency: [], history: [], counts: {}, salary: { basic: 0, hra: 0, special: 0 } };
  const before = D.payTotals('2026-11');
  D.people.push(np); D.person[np.id] = np; D.recompute();
  assert.equal(D.payOf(np), null);
  assert.deepEqual(D.payTotals('2026-11'), before);
  assert.equal(D.company.people, 73);
});

/* screens.js under a stub DOM: enough to render a route and read the table state */
const loadApp = (route, state) => {
  const ctx = { innerWidth: 1440, scrollTo() {}, addEventListener() {}, setTimeout, clearTimeout }, w = ctx; ctx.window = ctx;
  vm.runInNewContext(src('data.js'), ctx); vm.runInNewContext(src('components.js'), ctx); vm.runInNewContext(src('screens.js'), ctx);
  const root = { innerHTML: '', querySelector: () => null, querySelectorAll: () => [], addEventListener() {} };
  return { D: w.NayaData, T: w.NayaTable, app: w.NayaApp.mount(root, route, { state: state || {} }) };
};

test('csv: tasks with no due date export a readable value that still sorts last', () => {
  const { D, T, app } = loadApp('tasks');
  D.tasks.push({ id: 'nodue', state: 'todo', group: 'later', title: 'No due date task', due: 'No date', app: 'Payroll', assignee: 'You', related: 'Meridian India' });
  app.go('today'); app.go('tasks');
  const s = app.state.tb.tasks; s.sort = 'due'; s.dir = 1;
  const out = T.csv(s.cfg, s), L = out.text.slice(1).split('\r\n').filter(Boolean);
  const di = L[0].split(',').indexOf('"Due date"');
  assert.ok(di > -1);
  assert.ok(!out.text.includes('9999'), 'no sort placeholder in the CSV');
  const last = L[L.length - 1];
  assert.match(last, /No due date task/); assert.match(last, /"No date"/); /* the due text the screen shows */
  const undated = D.tasks.filter((t) => !t.dueISO && t.due && t.id !== 'nodue');
  assert.ok(undated.length > 0);
  undated.forEach((t) => { const row = L.find((l) => l.includes(t.title.replace(/"/g, '""'))); if (row) assert.ok(row.includes('"' + t.due + '"'), t.id + ' exports ' + t.due); });
  assert.ok(!out.text.includes('No set date'));
});

test('csv: a column can give its own export value', () => {
  const c = { label: 'X', rows: [{ id: 1, a: 'zz', b: 'Tue 6 pm' }], cols: [{ k: 'a', label: 'A', csv: (r) => r.b }] };
  assert.equal(T.csv(c, T.state(c)).text.slice(1).split('\r\n')[1], '"Tue 6 pm"');
});

test('csv: formula guard covers leading spaces, new lines and full-width signs, strings only', () => {
  const c = { label: 'X', rows: [{ id: 1, a: '  =1', b: '\n@x', c: '＝SUM(1)', d: '＋1', e: '－1', f: '＠x', g: ' plain', h: -3 }], cols: 'abcdefgh'.split('').map((k) => ({ k, label: k })) };
  const L = T.csv(c, T.state(c)).text.slice(1).split('\r\n');
  assert.equal(L[1], `"'  =1","'\n@x","'＝SUM(1)","'＋1","'－1","'＠x"," plain","-3"`);
});

test('export: nothing downloads while the table is loading or has failed', () => {
  ['loading', 'error'].forEach((status) => {
    const c = cfg(); c.status = status; const t = T.state(c); T.render('k', c, t, 'u');
    const a = { getAttribute: (n) => ({ 'data-act': 'texport', 'data-v': 'k', 'data-n': '5' })[n] };
    const r = T.handle({ type: 'click', target: { getAttribute: () => null, closest: () => a } }, { k: t }); /* no document here: a download would throw */
    assert.ok(r && r.stay && /load/i.test(r.toast), status + ' ' + (r && r.toast));
  });
});

test('reports: a hire starting after today reads Joining later, not Joined in November', () => {
  const { D, T, app } = loadApp('reports', { repTab: 'all', report: 'moves' });
  const p = D.person.kavya; p.start = '2026-11-28'; D.recompute(); app.go('today'); app.go('reports');
  const s = app.state.tb['rep-moves'], L = T.csv(s.cfg, s).text.split('\r\n');
  assert.match(L.find((l) => l.startsWith('"Kavya')), /"Joining later"/);
  assert.ok(L.some((l) => /"Joined in November"/.test(l)), 'earlier November joiners still say joined');
});

const found = (T, s, q) => { s.q = q; const n = T.csv(s.cfg, s).rows; s.q = ''; return n; };

test('search: date columns match the date as shown', () => {
  [['payroll', { payTab: 'runs' }, 'runs', 'runDate'], ['reports', { repTab: 'all', report: 'headcount' }, 'rep-headcount', 'start'], ['reports', { repTab: 'all', report: 'moves' }, 'rep-moves', 'date']].forEach(([route, state, key, col]) => {
    const { T, app } = loadApp(route, state);
    const s = app.state.tb[key], c = s.cfg.cols.find((x) => x.k === col), r = s.cfg.rows[0];
    const shown = c.fmt(r);
    assert.match(shown, /^(Mon|Tue|Wed|Thu|Fri|Sat|Sun) \d{1,2} [A-Z][a-z]{2}( \d{4})?$/); /* the year only outside the current year */
    assert.ok(found(T, s, shown) > 0, key + ' finds ' + shown);
    assert.equal(found(T, s, c.get ? c.get(r) : r[col]), 0, key + ' hidden ISO');
  });
});

test('search: tasks due column matches the shown text, not the hidden sort value', () => {
  const { D, T, app } = loadApp('tasks');
  const s = app.state.tb.tasks; s.view = 'all';
  const t = D.tasks.find((x) => x.dueISO && x.due !== x.dueISO);
  assert.ok(found(T, s, t.due) > 0, 'finds ' + t.due);
  assert.ok(found(T, s, t.dueISO) > 0, 'finds the exported ' + t.dueISO);
  assert.equal(found(T, s, 'No set date'), 0);
});
