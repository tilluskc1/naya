import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const load = () => { const w = {}; vm.runInNewContext(readFileSync(new URL('../app/data.js', import.meta.url), 'utf8'), { window: w }); return w.NayaData; };
const D = load();
const KEYS = ['grade', 'costCentre', 'probationEnd', 'noticePeriod', 'pfNumber', 'ptState', 'aadhaar', 'maritalStatus', 'bloodGroup'];
const TYPES = ['casual', 'sick', 'earned', 'compoff'];
const STATUSES = ['Signed', 'Waiting for signature', 'Verified', 'Not submitted', 'Needs check'];

/* same shape the Add employee form creates */
const addEmp = (N, start) => {
  const np = { id: 'new-hire', name: 'New Hire', first: 'New', last: 'Hire', position: 'Engineer', department: 'Engineering', location: 'Pune', office: 'Pune', start, empType: 'Full-Time', empStatus: 'Active',
    secRole: 'Employee', tags: ['new'], pan: 'Not added', bank: 'Not added', uan: 'Not added', pfNumber: 'Not added', aadhaar: 'Not added', notes: [], maritalStatus: 'Prefer not to say', bloodGroup: 'Not known',
    history: [], emergency: [], counts: { smartflows: 1, notes: 0, documents: 0, forms: 4, reviews: 0 }, salary: { basic: 0, hra: 0, special: 0 } };
  N.people.push(np); N.person[np.id] = np; N.recompute(); return np;
};

function checkPerson(N, p, runtime) {
  KEYS.forEach((k) => assert.ok(p[k], p.id + ' ' + k));
  if (runtime) assert.equal(p.aadhaar, 'Not added'); else assert.match(p.aadhaar, /^XXXX XXXX \d{4}$/, p.id);
  assert.match(p.grade, /^L[1-6]$|^Not set$/, p.id);
  assert.ok(['Karnataka', 'Maharashtra'].includes(p.ptState), p.id);
  assert.ok(['15 days', '60 days'].includes(p.noticePeriod), p.id);
  const docs = N.documentsOf(p), notes = N.notesOf(p), bal = N.balancesOf(p);
  docs.forEach((d) => {
    assert.ok(d.title && d.category, p.id + ' doc'); assert.ok(STATUSES.includes(d.status), d.status);
    if (d.status === 'Not submitted') assert.equal(d.date, null, p.id + ' ' + d.title); else assert.ok(d.date && d.date <= N.today, p.id + ' ' + d.title + ' ' + d.date);
    if (/Form 124/.test(d.title) && d.date) assert.ok(d.date >= '2026-04-01', p.id + ' Form 124 ' + d.date);
  });
  if (runtime) { assert.ok(!docs.some((d) => d.status === 'Signed' || d.status === 'Verified'), p.id); assert.ok(!docs.some((d) => /Form 16/.test(d.title)), p.id); }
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
  checkPerson(N, p, true);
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

test('runtime hires far ahead or back-dated have nothing on file', () => {
  ['2027-03-01', '2025-01-06'].forEach((start) => { const N = load(); checkPerson(N, addEmp(N, start), true); });
});

test('approving or denying Aarav\'s request moves his balance', () => {
  const N = load(), m = N.timeoff.mine;
  N.timeoff.requests.push({ id: 'TO-900', person: 'aarav', type: 'casual', start: '2026-12-07', end: '2026-12-08', days: 2, status: 'Pending' }); m.casual.pending += 2;
  N.timeoff.requests.push({ id: 'TO-901', person: 'aarav', type: 'sick', start: '2026-11-10', end: '2026-11-10', days: 1, status: 'Pending' }); m.sick.pending += 1;
  N.timeoff.requests.push({ id: 'TO-902', person: 'aarav', type: 'earned', start: '2026-12-10', end: '2026-12-10', days: 1, status: 'Pending' }); m.earned.pending += 1;
  N.setRequestStatus('TO-900', 'Approved'); N.setRequestStatus('TO-901', 'Approved'); N.setRequestStatus('TO-902', 'Denied');
  assert.deepEqual([m.casual.pending, m.casual.future, m.casual.used], [0, 2, 3]);
  assert.deepEqual([m.sick.pending, m.sick.used], [0, 3]);
  assert.deepEqual([m.earned.pending, m.earned.future, m.earned.used], [0, 2, 5]);
  const b = N.balancesOf(N.person.aarav);
  assert.equal(b.casual.used + b.casual.future, 5); assert.equal(b.casual.pending, 0);
});

test('PT field follows the office, Tanvi encashment equals her balance', () => {
  D.people.forEach((p) => assert.equal(p.pt, 'Yes', p.id));
  const N = load(), t = N.task['tanvi-fnf'], rec = t.records.find((r) => r.label === 'Leave to encash');
  assert.equal(rec.parts[0][0], N.balancesOf(N.person.tanvi).earned.available + ' days');
});

test('seeded notes agree with the records', () => {
  D.people.forEach((p) => D.notesOf(p).forEach((x) => {
    if (p.office === 'Pune') assert.doesNotMatch(x.text, /move to the Pune/, p.id);
    if (!p.emergency.length) assert.doesNotMatch(x.text, /second emergency/, p.id);
    assert.notEqual(x.who, p.name, p.id);
  }));
});
