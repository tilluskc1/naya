import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const loadData = () => { const w = {}; vm.runInNewContext(readFileSync(new URL('../app/data.js', import.meta.url), 'utf8'), { window: w }); return w.NayaData; };
const company = (o) => Object.assign({ displayName: 'Meridian India', legalName: 'Meridian India Private Limited', blr: 'A', pune: 'B' }, o);

test('company: blank required fields give errors and change nothing', () => {
  const D = loadData(), before = JSON.stringify(D.settings);
  const err = D.saveCompany(company({ displayName: '  ', legalName: '', pune: '' }));
  assert.deepEqual(Object.keys(err).sort(), ['displayName', 'legalName', 'pune']);
  assert.equal(JSON.stringify(D.settings), before);
  assert.equal(D.company.name, 'Meridian India');
});

test('company: save writes settings, company name and tasks that named the company', () => {
  const D = loadData(), name = 'Acme <img src=x onerror=alert(1)>';
  const related = D.tasks.filter((t) => t.related === 'Meridian India').length;
  assert.ok(related > 0);
  assert.deepEqual(Object.keys(D.saveCompany(company({ displayName: ' ' + name + ' ', blr: 'New road' }))), []);
  assert.equal(D.company.name, name);
  assert.equal(D.settings.company.displayName, name);
  assert.equal(D.settings.company.offices[0].address, 'New road');
  assert.equal(D.tasks.filter((t) => t.related === name).length, related);
});

test('company: IDs are masked and not changed by a save', () => {
  const D = loadData(), ids = JSON.stringify(D.settings.company.ids);
  D.settings.company.ids.forEach((x) => assert.match(x[1], /•/));
  D.saveCompany(company({ ids: [] }));
  assert.equal(JSON.stringify(D.settings.company.ids), ids);
});

test('payroll: defaults, cut-off validation, run untouched', () => {
  const D = loadData(), run = JSON.stringify(D.run);
  assert.equal(D.settings.payroll.payday, '25th');
  assert.equal(D.settings.payroll.cutoff, 21);
  ['0', '29', '2.5', 'abc', '', '-3', '1e1'].forEach((c) => assert.ok(D.savePayroll({ payday: '28th', cutoff: c }).cutoff, c));
  assert.equal(D.settings.payroll.payday, '25th');
  assert.ok(D.savePayroll({ payday: '1st', cutoff: '10' }).payday);
  assert.deepEqual(Object.keys(D.savePayroll({ payday: "Last working day", cutoff: "28" })), []);
  assert.equal(D.settings.payroll.payday, 'Last working day');
  assert.equal(D.settings.payroll.cutoff, 28);
  assert.equal(JSON.stringify(D.run), run);
});

test('notifications: four stored switches', () => {
  const D = loadData();
  assert.deepEqual(Object.keys(D.settings.notifications), ['deadlines', 'approvals', 'leave', 'joinerDocs']);
});

test('company: error messages keep proper nouns', () => {
  const D = loadData(), err = D.saveCompany(company({ displayName: '', blr: '', pune: ' ' }));
  assert.equal(err.displayName, 'Enter display name.');
  assert.equal(err.blr, 'Enter Bengaluru office address.');
  assert.equal(err.pune, 'Enter Pune office address.');
});

test('company: only tasks marked as company tasks follow the name', () => {
  const D = loadData();
  const run = D.tasks.filter((t) => t.related === 'November payroll').map((t) => t.id);
  const co = D.tasks.filter((t) => t.related === 'Meridian India').map((t) => t.id);
  D.saveCompany(company({ displayName: 'November payroll' }));
  D.saveCompany(company({ displayName: 'Acme' }));
  assert.deepEqual(D.tasks.filter((t) => t.related === 'November payroll').map((t) => t.id), run);
  assert.deepEqual(D.tasks.filter((t) => t.related === 'Acme').map((t) => t.id), co);
});

test('company: anniversary notes use the current display name', () => {
  const D = loadData(), ann = () => D.events.filter((e) => e.type === 'anniversary');
  assert.ok(ann().length > 0);
  ann().forEach((e) => assert.match(e.note, / at Meridian India$/));
  D.saveCompany(company({ displayName: 'Acme' }));
  ann().forEach((e) => assert.match(e.note, /^\d+ years? at Acme$/));
});

test('table search matches displayed text (csv) while sort uses the value', () => {
  const w = {}; vm.runInNewContext(readFileSync(new URL('../app/components.js', import.meta.url), 'utf8'), { window: w });
  const T = w.NayaTable, ent = (t) => t.n + ' ' + t.u;
  const cfg = { label: 'Leave', rows: [{ id: 'a', n: 26, u: 'weeks', date: '2026-11-08' }, { id: 'b', n: 5, u: 'days', date: '2026-12-25' }],
    cols: [{ k: 'n', label: 'Entitlement', get: (t) => t.n * (t.u === 'weeks' ? 7 : 1), csv: ent }, { k: 'date', label: 'Date', csv: (h) => h.date === '2026-11-08' ? '8 Nov 2026' : '25 Dec 2026' }] };
  const ids = (q) => { const t = T.state(cfg); t.q = q; return T.csv(cfg, t).text.slice(1).split('\r\n').slice(1).filter(Boolean); };
  assert.equal(ids('Nov').length, 1);
  assert.equal(ids('26 weeks').length, 1);
  assert.equal(ids('25 dec').length, 1);
  assert.equal(ids('days').length, 1);
  assert.equal(ids('182').length, 0, 'hidden sort value');
  const t = T.state(cfg); t.sort = 'n'; assert.match(T.csv(cfg, t).text.split('\r\n')[1], /5 days/);
});
