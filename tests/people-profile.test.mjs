import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const load = () => { const w = {}; vm.runInNewContext(readFileSync(new URL('../app/data.js', import.meta.url), 'utf8'), { window: w }); return w.NayaData; };
const D = load();
const KEYS = ['grade', 'costCentre', 'probationEnd', 'noticePeriod', 'pfNumber', 'ptState', 'aadhaar', 'maritalStatus', 'bloodGroup'];
const TYPES = ['casual', 'sick', 'earned', 'compoff'];
const STATUSES = ['Signed', 'Pending signature', 'Verified', 'Not submitted', 'Needs check'];

/* same shape the Add employee form creates */
const addEmp = (N, start) => {
  const np = { id: 'new-hire', name: 'New Hire', first: 'New', last: 'Hire', position: 'Engineer', department: 'Engineering', location: 'Pune', office: 'Pune', start, empType: 'Full-Time', empStatus: 'Active',
    secRole: 'Employee', tags: ['new'], pan: 'Not added', bank: 'Not added', uan: 'Not added', pfNumber: 'Not added', maritalStatus: 'Prefer not to say', bloodGroup: 'Not known',
    history: [], emergency: [], counts: { smartflows: 1, notes: 0, documents: 0, forms: 4, reviews: 0 }, salary: { basic: 0, hra: 0, special: 0 } };
  N.people.push(np); N.person[np.id] = np; N.recompute(); return np;
};

function checkPerson(N, p) {
  KEYS.forEach((k) => assert.ok(p[k], p.id + ' ' + k));
  assert.match(p.aadhaar, /^XXXX XXXX \d{4}$/, p.id);
  assert.match(p.grade, /^L[1-6]$|^Not set$/, p.id);
  assert.ok(['Karnataka', 'Maharashtra'].includes(p.ptState), p.id);
  assert.ok(['15 days', '60 days'].includes(p.noticePeriod), p.id);
  const docs = N.documentsOf(p), notes = N.notesOf(p), bal = N.balancesOf(p);
  docs.forEach((d) => { assert.ok(d.title && d.category && d.date, p.id + ' doc'); assert.ok(STATUSES.includes(d.status), d.status); });
  assert.ok(notes.length <= 3, p.id);
  notes.forEach((x) => assert.ok(x.date && x.who && x.text, p.id + ' note'));
  assert.equal(p.counts.documents, docs.length, p.id); assert.equal(p.counts.notes, notes.length, p.id);
  assert.deepEqual(Object.keys(bal).sort(), [...TYPES].sort(), p.id);
  TYPES.forEach((t) => {
    const b = bal[t];
    ['yearly', 'accrued', 'used', 'pending', 'available'].forEach((k) => assert.equal(typeof b[k], 'number', p.id + t + k));
    assert.ok(b.available >= 0, p.id + ' ' + t + ' negative');
    assert.equal(b.accrued * 2, Math.round(b.accrued * 2), p.id + ' accrued to 0.5');
    const approved = N.timeoff.requests.filter((r) => r.person === p.id && r.type === t && r.status === 'Approved').reduce((a, r) => a + r.days, 0);
    assert.ok(b.used >= approved, p.id + ' ' + t + ' used below approved');
  });
}

test('every one of the 72 people has the India fields, documents, notes and balances', () => {
  assert.equal(D.people.length, 72);
  D.people.forEach((p) => checkPerson(D, p));
});

test('a person added at runtime gets every field and renders empty notes, no requests, no October pay', () => {
  const N = load(), p = addEmp(N, '2026-12-01');
  checkPerson(N, p);
  assert.equal(N.notesOf(p).length, 0);
  assert.equal(N.payOf(p, '2026-10'), null);
  assert.equal(p.ptState, 'Maharashtra'); assert.equal(p.grade, 'Not set'); assert.equal(p.noticePeriod, '15 days');
  assert.equal(N.documentsOf(p).find((d) => d.title === 'Bank proof').status, 'Not submitted');
});

test('job fields follow salary, department, office and start date', () => {
  const k = D.person.kavya, r = D.person.rohit;
  assert.equal(k.probationEnd, '2027-05-16'); assert.equal(k.noticePeriod, '15 days');
  assert.equal(r.noticePeriod, '60 days'); assert.equal(r.grade, 'L6');
  assert.equal(D.person.kavya.grade, 'L2'); assert.equal(D.person.arjun.ptState, 'Maharashtra'); assert.equal(k.ptState, 'Karnataka');
  assert.ok(/Support/.test(k.costCentre));
  const N = load(), s = N.person.sneha;
  assert.equal(s.noticePeriod, '60 days');
  s.start = '2026-11-11'; N.recompute();
  assert.equal(s.probationEnd, '2027-05-11'); assert.equal(s.noticePeriod, '15 days');
  s.department = 'Sales'; N.recompute(); assert.ok(/Sales/.test(s.costCentre));
});

test('documents follow the brief', () => {
  const titles = (id) => D.documentsOf(D.person[id]).map((d) => d.title);
  ['Offer letter', 'Appointment letter', 'PF nomination', 'Aadhaar (masked)', 'Bank proof', 'Form 124 (earlier 12BB)'].forEach((t) => assert.ok(titles('kavya').includes(t), t));
  assert.ok(!titles('kavya').some((t) => /Form 16/.test(t)));
  const f16 = D.documentsOf(D.person.pooja).find((d) => d.title === 'TDS certificate FY 2025-26 · Form 16');
  assert.equal(f16.note, 'From tax year 2026-27 this is Form 130');
  assert.equal(D.documentsOf(D.person.harsh).find((d) => d.title === 'Form 124 (earlier 12BB)').status, 'Not submitted');
  const bank = D.documentsOf(D.person.kavya).find((d) => d.title === 'Bank proof');
  assert.equal(bank.date, '2026-11-17'); assert.equal(bank.status, 'Needs check');
});

test('balances: the current user matches my time off, accrual is prorated', () => {
  const a = D.balancesOf(D.person.aarav), m = D.timeoff.mine;
  TYPES.forEach((t) => { assert.equal(a[t].accrued, m[t].accrued); assert.equal(a[t].used, m[t].used); assert.equal(a[t].pending, m[t].pending); });
  assert.equal(a.earned.available, 16.5 - 5 - 2);
  assert.equal(D.balancesOf(D.person.kavya).earned.accrued, 1.5); /* 1 month of 18 a year */
  assert.equal(D.balancesOf(D.person.pooja).earned.used >= 4, true);
  assert.equal(D.balancesOf(D.person.harsh).casual.pending, 1);
});

test('compensation: CTC and salary history', () => {
  const p = D.person.pooja, h = D.salaryHistory(p);
  assert.equal(h.length, 2); assert.equal(h[0].reason, 'Joined'); assert.equal(h[0].gross, 110000);
  assert.equal(h[1].date, '2026-11-01'); assert.equal(h[1].gross, 118000); assert.equal(h[1].pct, 7.3);
  assert.equal(D.salaryHistory(D.person.kavya).length, 1);
  const s = p.salary; assert.equal(D.ctcOf(p), 12 * (s.basic + s.hra + s.special + Math.round(s.basic * 0.12)));
});
