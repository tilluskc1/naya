import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

/* Saved state covers what the later areas add without registering: the hiring pipeline, My space requests and the persona. */
const FILES = ['data', 'modules/performance.data', 'modules/hiring.data', 'modules/onboarding.data', 'modules/documents.data', 'modules/attendance.data', 'modules/me.data']
  .map(f => readFileSync(new URL('../app/' + f + '.js', import.meta.url), 'utf8'));
function load(store, warns) {
  const w = { NayaStore: store, console: { warn: m => warns.push(String(m)) } };
  FILES.forEach(src => vm.runInNewContext(src, { window: w }));
  w.NayaData.persist.start();
  return w.NayaData;
}
const memStore = () => { const m = {}; return { get: k => (k in m ? m[k] : null), set: (k, v) => { m[k] = v; }, remove: k => { delete m[k]; } }; };

test('a hiring move, a leave request from My space and the persona survive a reload', () => {
  const store = memStore(), warns = [];
  let D = load(store, warns);
  assert.equal(D.hiring.move('rakesh-pillai', 'screen', { reason: 'Phone screen booked' }).ok, true);
  D.setPersona('employee');
  const r = D.self.requestLeave('pooja', { type: 'casual', start: '2026-12-01', end: '2026-12-02', reason: 'Family visit' });
  assert.ok(!r.errors, JSON.stringify(r.errors));
  const mine = D.self.requests('pooja').length;
  D.persist.save();

  D = load(store, warns);
  assert.deepEqual(warns, []);
  assert.equal(D.persist.restored(), true);
  assert.equal(D.hiring.candidates.find(c => c.id === 'rakesh-pillai').stage, 'screen');
  assert.equal(D.persona, 'employee');
  assert.equal(D.me.name, 'Pooja Nair');
  assert.equal(D.can('payroll'), false);
  assert.equal(D.self.requests('pooja').length, mine);
  D.setPersona('hr');
  assert.equal(D.me.name, 'Aarav Rao');
  assert.equal(D.can('payroll'), true);
});
