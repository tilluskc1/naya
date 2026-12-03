import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const load = () => {
  const w = {};
  for (const f of ['app/data.js', 'app/modules/onboarding.data.js', 'app/modules/documents.data.js']) vm.runInNewContext(readFileSync(new URL('../' + f, import.meta.url), 'utf8'), { window: w });
  return w.NayaData;
};
const find = (D, person, title) => D.docs.all().find(d => d.person === person && d.title === title);
const profile = (D, id, title) => D.documentsOf(D.person[id]).find(d => d.title === title);

test('every person has documents and the profile list agrees with the store', () => {
  const D = load(), X = D.docs;
  D.people.forEach(p => {
    assert.ok(X.ofPerson(p.id).length >= 5, p.id);
    assert.deepEqual(D.documentsOf(p).map(d => d.title), X.ofPerson(p.id).map(d => d.title));
  });
  assert.equal(X.counts().total, X.all().length);
  const st = new Set(X.all().map(d => d.status));
  ['Signed', 'Verified', 'Waiting for signature', 'Not submitted'].forEach(s => assert.ok(st.has(s), s));
  X.all().forEach(d => assert.ok(X.STATUSES.indexOf(d.status) > -1, d.status));
});

test('generated letters never carry a full Aadhaar or PAN', () => {
  const D = load(), X = D.docs;
  D.people.slice(0, 25).forEach(p => ['salarycert', 'addressproof', 'offer'].forEach(t => {
    const g = X.generate(t, p.id); if (g.error) return;
    const all = JSON.stringify(g);
    assert.ok(!/\b\d{4}\s?\d{4}\s?\d{4}\b/.test(all), 'aadhaar');
    assert.ok(!/\b[A-Z]{5}\d{4}[A-Z]\b/.test(all), 'pan');
  }));
});

test('signing goes in order, needs the attestation, and the profile follows', () => {
  const D = load(), X = D.docs, d = find(D, 'rohit-bansal', 'Appointment letter');
  assert.equal(d.status, 'Waiting for signature');
  assert.ok(X.sign(d.id, 'Rohit Bansal', { attested: true, demo: true }).error, 'HR signs first');
  assert.match(X.sign(d.id, D.me.name, { attested: false }).error, /read/);
  const a = X.sign(d.id, D.me.name, { attested: true });
  assert.ok(a.ok); assert.equal(a.done, false); assert.equal(a.undo, null);
  assert.ok(X.sign(d.id, D.me.name, { attested: true }).error, 'already signed');
  assert.ok(X.sign(d.id, 'Rohit Bansal', { attested: true }).error, 'recording for someone needs the demo flag');
  const b = X.sign(d.id, 'Rohit Bansal', { attested: true, demo: true });
  assert.ok(b.done); assert.equal(find(D, 'rohit-bansal', 'Appointment letter').status, 'Signed');
  assert.ok(b.undo().ok); assert.equal(find(D, 'rohit-bansal', 'Appointment letter').status, 'Waiting for signature');
  assert.ok(X.sign('nope', 'x', { attested: true }).error);
});

test('profile says Pending signature while waiting and Signed after', () => {
  const D = load(), X = D.docs, d = find(D, 'pooja', 'Salary revision letter');
  assert.equal(profile(D, 'pooja', 'Salary revision letter').status, 'Pending signature');
  X.sign(d.id, 'Pooja Nair', { attested: true, demo: true });
  assert.equal(profile(D, 'pooja', 'Salary revision letter').status, 'Signed');
});

test('reminders go to the next signer, once a day, never to yourself, and can be undone', () => {
  const D = load(), X = D.docs, d = find(D, 'pooja', 'Salary revision letter'), mine = find(D, 'rohit-bansal', 'Appointment letter');
  assert.ok(X.remind(mine.id).error, 'it waits for you');
  const r = X.remind([d.id, mine.id]);
  assert.equal(r.sent.length, 1); assert.equal(r.sent[0].to, 'Pooja Nair'); assert.equal(r.skipped.length, 1);
  assert.match(X.remind(d.id).error, /today/);
  r.undo(); assert.ok(X.remind(d.id).ok);
});

test('requests: validation, one per person, skip those who gave it, receive, reject with a reason, undo', () => {
  const D = load(), X = D.docs;
  const bad = X.request({ people: [], type: 'x', due: '2020-01-01', message: ' ' });
  ['people', 'type', 'due', 'message'].forEach(k => assert.ok(bad.error[k], k));
  const r = X.request({ people: ['pooja', 'tanvi', 'pooja'], type: 'pan', due: '2026-12-10', message: 'Please send your PAN' });
  assert.ok(r.ok); assert.equal(r.requests.length, 2, 'duplicates collapse');
  const doc = find(D, r.requests[0].person, 'PAN card');
  assert.ok(doc, 'the document exists'); assert.equal(doc.status, 'Not submitted');
  assert.ok(X.request({ people: [r.requests[0].person], type: 'pan', due: '2026-12-10', message: 'again' }).error.people, 'already open');
  const id = r.requests[0].id;
  assert.ok(X.setRequest(id, 'Rejected', 'ab').error, 'a reason is required');
  const rej = X.setRequest(id, 'Rejected', 'Photo is blurry');
  assert.equal(rej.request.status, 'Rejected'); assert.ok(X.setRequest(id, 'Received').error, 'already closed');
  rej.undo(); assert.equal(X.requestById(id).status, 'Requested');
  const rec = X.setRequest(id, 'Received');
  assert.equal(find(D, r.requests[0].person, 'PAN card').status, 'Verified');
  rec.undo(); assert.equal(find(D, r.requests[0].person, 'PAN card').status, 'Not submitted');
  r.undo(); assert.equal(X.requestById(id), null);
});

test('request skips people who already gave the document', () => {
  const D = load(), X = D.docs, v = X.all().find(d => d.status === 'Verified' && d.title === 'Bank proof');
  assert.ok(v);
  assert.ok(X.request({ people: [v.person], type: 'bank', due: '2026-12-10', message: 'x' }).error.people);
});

test('templates fill from the profile; experience letters need an exit; send for signature makes a waiting document', () => {
  const D = load(), X = D.docs;
  const g = X.generate('offer', 'pooja');
  assert.ok(g.fields.some(f => f.label === 'Annual pay (CTC)' && /Compensation/.test(f.source)));
  assert.match(X.generate('experience', 'pooja').error, /not serving notice/);
  assert.ok(X.generate('experience', 'gaurav-shah').fields.some(f => f.label === 'Last working day'));
  assert.ok(X.generate('zzz', 'pooja').error); assert.ok(X.generate('offer', 'nobody').error);
  const s = X.sendForSignature('experience', 'gaurav-shah');
  assert.ok(s.ok); assert.equal(s.doc.status, 'Waiting for signature'); assert.equal(X.waitingOn(s.doc).name, D.me.name);
  assert.match(X.sendForSignature('experience', 'gaurav-shah').error, /already waiting/);
  assert.equal(profile(D, 'gaurav-shah', 'Experience letter').status, 'Pending signature');
  assert.ok(s.undo().ok); assert.ok(!find(D, 'gaurav-shah', 'Experience letter'));
});

test('policies: 72 people each, reminders once a day, undo', () => {
  const D = load(), X = D.docs; X.counts();
  const ps = X.policies();
  assert.equal(ps.length, 4);
  ps.forEach(p => { assert.equal(p.total, D.people.length); assert.equal(p.ack + p.pending.length, p.total); });
  const r = X.remindPolicy('posh');
  assert.equal(r.sent, ps.find(p => p.id === 'posh').pending.length);
  assert.match(X.remindPolicy('posh').error, /today/);
  r.undo(); assert.ok(X.remindPolicy('posh').ok);
  assert.ok(X.remindPolicy('nope').error);
});

test('joiners from onboarding get their documents in the store', () => {
  const D = load(), X = D.docs;
  D.onboard.joiners.filter(j => !j.personId).forEach(j => assert.ok(X.ofPerson(j.id).length >= 5, j.id));
  const j = D.onboard.startFromCandidate({ name: 'Zoya Khan', position: 'Designer', department: 'Design', location: 'Pune', managerId: 'rahul', joinDate: '2027-01-11', email: 'zoya.khan@example.com' });
  assert.ok(X.ofPerson(j.id).length >= 5);
  assert.ok(X.people().some(p => p.key === j.id));
});
