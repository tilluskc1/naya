import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const load = () => {
  const w = {};
  for (const f of ['app/data.js', 'app/modules/hiring.data.js', 'app/modules/onboarding.data.js', 'app/modules/documents.data.js']) vm.runInNewContext(readFileSync(new URL('../' + f, import.meta.url), 'utf8'), { window: w });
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

test('profile says Waiting for signature while waiting and Signed after', () => {
  const D = load(), X = D.docs, d = find(D, 'pooja', 'Salary revision letter');
  assert.equal(profile(D, 'pooja', 'Salary revision letter').status, 'Waiting for signature');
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
  assert.equal(profile(D, 'gaurav-shah', 'Experience letter').status, 'Waiting for signature');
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

test('one status label: nothing says Pending signature, in the store or on the profile', () => {
  const D = load(), X = D.docs;
  D.people.forEach(p => D.documentsOf(p).forEach(d => assert.notEqual(d.status, 'Pending signature', p.id + ' ' + d.title)));
  X.all().forEach(d => assert.notEqual(d.status, 'Pending signature'));
});

test('finding 22: a request cannot be withdrawn once answered; a stale setRequest undo refuses', () => {
  const D = load(), X = D.docs;
  const r = X.request({ people: ['ishita'], type: 'pan', due: '2026-12-10', message: 'Please send your PAN' });
  assert.ok(r.ok);
  const id = r.requests[0].id, rec = X.setRequest(id, 'Received');
  assert.equal(find(D, 'ishita', 'PAN card').status, 'Verified');
  const u = r.undo();
  assert.ok(typeof u.error === 'string' && u.error.length > 10);
  assert.ok(X.requestById(id), 'the request stays');
  assert.equal(find(D, 'ishita', 'PAN card').status, 'Verified', 'the verified document stays');
  assert.ok(rec.undo().ok, 'undo the receipt first');
  assert.ok(r.undo().ok, 'then the request can be withdrawn');
  assert.equal(X.requestById(id), null);
  assert.ok(rec.undo().error, 'the receipt undo now refuses: the request no longer exists');
});

test('setRequest undo refuses while a newer request for the same document is open', () => {
  const D = load(), X = D.docs;
  const r = X.request({ people: ['ishita'], type: 'pan', due: '2026-12-10', message: 'Please send your PAN' });
  const rej = X.setRequest(r.requests[0].id, 'Rejected', 'Photo is blurry');
  const again = X.request({ people: ['ishita'], type: 'pan', due: '2026-12-12', message: 'Please send a clear photo' });
  assert.ok(again.ok);
  assert.ok(rej.undo().error);
  assert.equal(X.requests().filter(q => q.person === 'ishita' && q.type === 'pan' && q.status === 'Requested').length, 1);
});

test('finding 23: a letter for the signed-in HR user is signed for the company by another HR person', () => {
  const D = load(), X = D.docs;
  const s = X.sendForSignature('offer', 'aarav');
  assert.ok(s.ok);
  assert.deepEqual([...s.doc.signers.map(x => x.name)], ['Meera Das', 'Aarav Rao']);
  assert.ok(X.sign(s.doc.id, 'Meera Das', { attested: true, demo: true }).ok);
  const b = X.sign(s.doc.id, 'Aarav Rao', { attested: true });
  assert.ok(b.ok); assert.equal(b.done, true);
  const c = X.sendForSignature('salarycert', 'aarav');
  assert.deepEqual([...c.doc.signers.map(x => x.name)], ['Meera Das']);
  X.ofPerson('aarav').forEach(d => { const n = d.signers.map(x => x.name); assert.equal(new Set(n).size, n.length, d.title); });
});

test('finding 25: undoing a recorded signature restores the date, the file and the history', () => {
  const D = load(), X = D.docs, d = find(D, 'pooja', 'Salary revision letter');
  const before = JSON.stringify({ date: d.date, file: d.file, base: d.base, history: d.history, status: d.status });
  const s = X.sign(d.id, 'Pooja Nair', { attested: true, demo: true });
  assert.ok(s.done); assert.equal(d.date, D.today);
  assert.ok(s.undo().ok);
  assert.equal(JSON.stringify({ date: d.date, file: d.file, base: d.base, history: d.history, status: d.status }), before);
  const g = X.sendForSignature('experience', 'gaurav-shah');
  g.doc.file = '';
  const r = X.sign(g.doc.id, D.me.name, { attested: true });
  assert.ok(r.done && g.doc.file);
});

test('finding 28: request due dates agree with the payroll tasks in app/data.js', () => {
  const D = load(), X = D.docs, rq = X.requests();
  const harsh = rq.find(r => r.person === 'harsh' && r.type === 'form124'), kavya = rq.find(r => r.person === 'kavya' && r.type === 'bank');
  assert.equal(harsh.due, D.task.form12bb.dueISO.slice(0, 10));
  assert.match(harsh.message, /Fri 20 Nov/);
  assert.equal(kavya.due, D.task.kavya.dueISO.slice(0, 10));
  assert.match(kavya.message, /Tue 24 Nov/);
});

test('fixC D4: an employee signing their own letter signs as themselves; a company signer signs for the company', () => {
  const D = load(), X = D.docs;
  /* HR (the signed-in person) signs a two-signer letter for an employee: for the company */
  const a = X.sendForSignature('offer', 'kavya'); assert.ok(a.ok);
  assert.ok(X.sign(a.doc.id, 'Aarav Rao', { attested: true }).ok);
  assert.ok(a.doc.history.some(h => h.who === 'Aarav Rao' && h.what === 'Signed for the company'));
  /* HR alone on a letter: still a company signature */
  const c = X.sendForSignature('experience', 'gaurav-shah'); assert.ok(c.ok);
  assert.ok(X.sign(c.doc.id, 'Aarav Rao', { attested: true }).ok);
  assert.ok(c.doc.history.some(h => h.who === 'Aarav Rao' && h.what === 'Signed for the company'));
  /* the employee persona signs their own letter: Signed, never for the company */
  D.setPersona('employee');
  const me = D.viewer(), d = find(D, me.id, 'Salary revision letter');
  assert.equal(X.waitingOn(d).name, me.name);
  assert.ok(X.sign(d.id, me.name, { attested: true }).ok);
  assert.ok(d.history.some(h => h.who === me.name && h.what === 'Signed'));
  assert.ok(!d.history.some(h => h.who === me.name && h.what === 'Signed for the company'));
});

test('requests() is a copy: callers cannot change the store', () => {
  const D = load(), X = D.docs, n = X.requests().length;
  X.requests().push({ id: 'x' }); X.requests().length = 0;
  assert.equal(X.requests().length, n);
});

test('offer and appointment letters state PF, ESI and professional tax from the payroll rules, with Annexure A', () => {
  const D = load(), X = D.docs;
  D.people.forEach(p => {
    const g = X.generate('offer', p.id), s = D.payOf(p, '2026-11'), text = g.paras.join(' ');
    const f = Object.fromEntries(g.fields.map(x => [x.label, x.value]));
    const esi = p.salary.basic + p.salary.hra + p.salary.special <= 21000;
    assert.equal(/ESI applies/.test(text), esi, p.id + ' ESI sentence');
    assert.equal(/ESI does not apply/.test(text), !esi, p.id);
    assert.ok(!/as per law/.test(text), 'no blanket statement');
    assert.match(text, new RegExp('as per ' + p.ptState + ' rules'));
    assert.match(text, /Provident fund applies/);
    assert.equal(f.ESI.startsWith('Applies'), esi);
    if (s) assert.equal(s.lines.some(l => l.c === 'ESI'), esi, 'the same rule payroll uses');
    /* the annexure is the profile's salary structure and adds up to the CTC */
    const a = g.annex; assert.equal(a[0].month, p.salary.basic); assert.equal(a[1].month, p.salary.hra); assert.equal(a[2].month, p.salary.special);
    assert.equal(a[a.length - 1].year, D.ctcOf(p)); assert.equal(a[3].year + a[4].year, D.ctcOf(p));
  });
  assert.equal(X.generate('offer', 'arjun').fields.find(x => x.label === 'Professional tax').value, D.person.arjun.ptState);
});

test('a letter without pay cannot go out or be signed; it can once the agreed pay is recorded', () => {
  const D = load(), X = D.docs, d = find(D, 'meenal-joshi', 'Appointment letter');
  assert.match(X.generate('appointment', 'rohit-bansal').paras.join(' '), /Maharashtra rules/, 'a joiner with agreed pay gets the annexure and the state of the office');
  const g = X.generate('appointment', 'meenal-joshi');
  assert.ok(g.blocked && !g.annex); assert.equal(g.payRoute, 'onboarding-plan-meenal-joshi');
  assert.ok(!g.paras.some(t => /Set when|annexure/i.test(t)), 'no pay sentence that points at a missing annexure');
  assert.equal(X.sendForSignature('appointment', 'meenal-joshi').code, 'nopay');
  assert.equal(X.sign(d.id, D.me.name, { attested: true }).code, 'nopay');
  assert.equal(D.onboard.setPay('meenal-joshi', 0).error, 'ctc');
  const r = D.onboard.setPay('meenal-joshi', 640000); assert.ok(r.ok);
  const g2 = X.generate('appointment', 'meenal-joshi');
  assert.ok(!g2.blocked); assert.equal(g2.annex[g2.annex.length - 1].year, 640000); assert.match(g2.paras.join(' '), /Karnataka rules/);
  assert.ok(r.undo().ok); assert.ok(X.generate('appointment', 'meenal-joshi').blocked, 'undo takes the pay off again');
  assert.ok(D.onboard.setPay('meenal-joshi', 640000).ok);
  assert.ok(X.sign(d.id, D.me.name, { attested: true }).ok);
});

test('a joiner’s missing documents can be requested in one go, one request per document', () => {
  const D = load(), X = D.docs;
  const miss = X.missingFor('rohit-bansal');
  assert.equal(miss.join(), 'aadhaar,bank,form124');
  assert.equal(X.request({ people: ['rohit-bansal'], types: [], due: '2026-11-30', message: 'x' }).error.type, 'Choose at least one document.');
  const msg = X.draftMessage(miss, ['rohit-bansal'], '2026-11-30');
  assert.match(msg, /^Hi Rohit, please upload your .+, .+ and .+ in Naya by /);
  const r = X.request({ people: ['rohit-bansal'], types: miss, due: '2026-11-30', message: msg }, D.me.name);
  assert.ok(r.ok); assert.equal(r.requests.length, 3);
  assert.equal(X.missingFor('rohit-bansal').length, 0, 'nothing left to ask for once requested');
  assert.ok(r.undo().ok); assert.equal(X.missingFor('rohit-bansal').join(), miss.join(), 'undo withdraws all three');
});
