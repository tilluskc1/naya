import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

/* F25 + F26: people start on working days, addresses fit their city, and the shell shows the year only outside this year */
const src = (f) => readFileSync(new URL('../app/' + f, import.meta.url), 'utf8');
const load = () => { const window = {}; vm.runInNewContext(src('data.js'), { window }); return window.NayaData; };
const loadApp = (route, state) => {
  const ctx = { innerWidth: 1440, scrollTo() {}, addEventListener() {}, setTimeout, clearTimeout }, w = ctx; ctx.window = ctx;
  vm.runInNewContext(src('data.js'), ctx); vm.runInNewContext(src('components.js'), ctx); vm.runInNewContext(src('screens.js'), ctx);
  const root = { innerHTML: '', querySelector: () => null, querySelectorAll: () => [], addEventListener() {} };
  return { D: w.NayaData, app: w.NayaApp.mount(root, route, { state: state || {} }) };
};

test('nobody starts on a Saturday or a Sunday, and ids are unchanged', () => {
  const D = load();
  for (const p of D.people) { const [y, m, d] = p.start.split('-').map(Number), w = new Date(y, m - 1, d).getDay(); assert.ok(w !== 0 && w !== 6, p.id + ' starts ' + p.start); }
  assert.equal(D.person.pooja.start, '2024-03-04'); assert.equal(D.person.sneha.start, '2025-02-03');
  assert.equal(D.people.length, 72); assert.ok(D.person['siddharth-banerjee'] && D.person['tara-desai']);
});

test('street, area and PIN code belong to the person’s city', () => {
  const D = load(), PIN = { Bengaluru: /^560\d{3}$/, Pune: /^411\d{3}$/ };
  const PUNE = /Baner|FC Road|Koregaon|Kothrud|Viman Nagar/, BLR = /MG Road|Indiranagar|Koramangala|Jayanagar|HSR Layout/;
  for (const p of D.people) {
    assert.match(p.pin, PIN[p.city], p.id + ' ' + p.city + ' ' + p.pin);
    assert.match(p.addr1, p.city === 'Pune' ? PUNE : BLR, p.id + ' ' + p.city + ': ' + p.addr1);
  }
});

test('the shell writes "Mon 23 Nov" this year and "Mon 4 Mar 2024" in another year', () => {
  const { D, app } = loadApp('reports', { repTab: 'all', report: 'headcount' });
  const s = app.state.tb['rep-headcount'], c = s.cfg.cols.find((x) => x.k === 'start');
  const pooja = s.cfg.rows.find((r) => (r.p || r).id === 'pooja'), kavya = s.cfg.rows.find((r) => (r.p || r).id === 'kavya');
  assert.equal(c.fmt(pooja), 'Mon 4 Mar 2024');
  assert.equal(c.fmt(kavya), 'Mon 16 Nov');
  assert.equal(D.today.slice(0, 4), '2026');
});
