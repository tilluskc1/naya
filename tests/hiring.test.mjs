import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

/* app/data.js, then the hiring data, in one context with only { window } in scope */
const load = (extra) => {
  const w = {}, ctx = vm.createContext({ window: w });
  vm.runInContext(readFileSync(new URL('../app/data.js', import.meta.url), 'utf8'), ctx);
  if (extra) extra(w.NayaData);
  vm.runInContext(readFileSync(new URL('../app/modules/hiring.data.js', import.meta.url), 'utf8'), ctx);
  return w.NayaData;
};

test('seed: jobs, candidates and people are consistent and deterministic', () => {
  const D = load(), H = D.hiring;
  assert.equal(H.jobs.filter(j => j.status === 'Open').length, 6);
  assert.ok(H.candidates.length >= 38 && H.candidates.length <= 45);
  const ids = new Set(H.candidates.map(c => c.id)); assert.equal(ids.size, H.candidates.length, 'candidate ids are unique');
  H.jobs.forEach(j => { assert.ok(D.person[j.managerId], j.id + ' manager is a real person'); assert.ok(D.person[j.recruiterId]); assert.ok(j.bandMax > j.bandMin); });
  H.interviews.forEach(x => { assert.ok(H.cand[x.cid], x.id); x.panel.forEach(p => assert.ok(D.person[p], p + ' on a panel is a real person')); });
  H.scorecards.forEach(s => { const x = H.iv(s.iv); assert.ok(x.panel.includes(s.by), s.by + ' scored an interview they were on'); });
  H.candidates.forEach(c => { assert.ok(H.job[c.jobId]); assert.ok(c.expectedCtc > 0 && c.currentCtc > 0); assert.ok(c.activity.length > 0); });
  const again = load().hiring;
  assert.equal(JSON.stringify(again.counts()), JSON.stringify(H.counts()), 'two loads give the same numbers');
  assert.equal(JSON.stringify(again.freeSlots(['riya-bhat', 'pooja'], '2026-11-23', 12)), JSON.stringify(H.freeSlots(['riya-bhat', 'pooja'], '2026-11-23', 12)));
});

test('counts are the one source for the overview tiles', () => {
  const H = load().hiring, k = H.counts();
  assert.equal(k.openJobs, 6);
  assert.equal(k.inPlay, H.candidates.filter(c => !['rejected', 'hired'].includes(c.stage)).length);
  assert.equal(k.offersOut, 3, 'pending x2 and sent x1');
  assert.equal(k.offersWaiting, 2);
  assert.equal(k.scorecardsOwed, H.owed().length);
  assert.equal(k.needsYou, H.needs().length);
  assert.ok(k.interviewsThisWeek > 0 && k.interviewsNextWeek > 0);
});

test('Offer needs every assigned interviewer to submit a scorecard', () => {
  const H = load().hiring;
  assert.equal(H.canMove('ishaan-verma', 'offer').ok, true, 'Ishaan has every scorecard');
  const m = H.canMove('meghna-iyer', 'offer');
  assert.equal(m.code, 'scorecards'); assert.match(m.error, /Pooja Nair/);
  const r = H.move('meghna-iyer', 'offer'); assert.ok(r.error); assert.equal(H.cand['meghna-iyer'].stage, 'interview', 'a blocked move changes nothing');
  assert.equal(H.canMove('anjali-menon', 'offer').code, 'no-interview', 'no interview yet');
  assert.equal(H.canMove('harini-subramanian', 'offer').code, 'no-interview', 'her first interview is still to come');
});

test('scorecards: validation, submit unblocks the move, withdraw undoes it', () => {
  const H = load().hiring, x = H.ivsOf('meghna-iyer').find(i => i.round === 'Technical');
  const bad = H.submitScorecard(x.id, 'pooja', { ratings: { ps: 4 }, rec: '' });
  assert.ok(bad.errors.cq && bad.errors.rec, 'every competency and a recommendation are required');
  assert.ok(H.submitScorecard(x.id, 'kavya', { ratings: {}, rec: 'yes' }).error, 'only the panel can score');
  const up = H.ivsOf('meghna-iyer').find(i => i.round === 'System design');
  assert.match(H.submitScorecard(up.id, 'rahul', { ratings: {}, rec: 'yes' }).error, /hasn’t happened/);
  const ok = H.submitScorecard(x.id, 'pooja', { ratings: { ps: 4, cq: 3, sd: null, cm: 4, ow: 3 }, rec: 'strong-yes', note: 'Clear thinker.' });
  assert.ok(ok.ok); assert.equal(ok.scorecard.ratings.sd, null, 'Not applicable is kept as null');
  assert.ok(H.submitScorecard(x.id, 'pooja', { ratings: { ps: 4, cq: 3, sd: 3, cm: 4, ow: 3 }, rec: 'yes' }).error, 'one scorecard per person');
  assert.equal(H.owed('meghna-iyer').length, 0);
  assert.equal(H.canMove('meghna-iyer', 'offer').code, 'scorecards', 'the system design round on Wed 25 Nov still blocks Offer');
  assert.ok(H.withdrawScorecard(x.id, 'pooja').ok);
  assert.equal(H.owed('meghna-iyer').length, 1);
});

test('forward move, backward move needs a reason, undo restores everything', () => {
  const H = load().hiring;
  const f = H.move('ishaan-verma', 'offer'); assert.ok(f.ok); assert.equal(H.cand['ishaan-verma'].stage, 'offer');
  assert.ok(H.undoMove(f.undo).ok); assert.equal(H.cand['ishaan-verma'].stage, 'interview'); assert.equal(H.cand['ishaan-verma'].since, '2026-11-12');
  const b = H.move('neel-joshi', 'interview'); assert.equal(b.code, 'reason', 'moving back without a reason is refused');
  const acts = H.cand['neel-joshi'].activity.length;
  const b2 = H.move('neel-joshi', 'interview', { reason: 'Panel wants one more round on system design' });
  assert.ok(b2.ok); assert.equal(H.cand['neel-joshi'].offer.status, 'withdrawn', 'moving back from Offer withdraws the offer');
  assert.ok(H.undoMove(b2.undo).ok);
  assert.equal(H.cand['neel-joshi'].offer.status, 'pending'); assert.equal(H.cand['neel-joshi'].activity.length, acts);
  assert.equal(H.move('ishaan-verma', 'interview').code, 'same');
});

test('reject needs a reason from the list; undo and the rejection note', () => {
  const H = load().hiring, before = H.counts().inPlay;
  assert.equal(H.move('rakesh-pillai', 'rejected', { reason: 'Because' }).code, 'reason');
  const r = H.move('rakesh-pillai', 'rejected', { reason: H.rejectReasons[1] });
  assert.ok(r.ok); assert.equal(H.counts().inPlay, before - 1);
  assert.ok(H.draftRejection('rakesh-pillai').includes('Rakesh'));
  assert.ok(H.sendRejectionNote('rakesh-pillai', 'Dear Rakesh').ok);
  assert.ok(H.sendRejectionNote('rakesh-pillai', 'again').error, 'sent once');
  assert.ok(H.unsendRejectionNote('rakesh-pillai').ok);
  assert.ok(H.undoMove(r.undo).ok); assert.equal(H.cand['rakesh-pillai'].stage, 'applied'); assert.equal(H.counts().inPlay, before);
  const re = H.move('vivek-malik', 'screen', { reason: 'Band was raised' }); assert.ok(re.ok, 'a rejected candidate can be reconsidered with a reason');
  assert.equal(H.cand['vivek-malik'].rejection, null);
});

test('Hired needs a signed offer; hiring fills the job and undo reopens it', () => {
  const H = load().hiring;
  assert.equal(H.canMove('kabir-malhotra', 'hired').code, 'unsigned');
  assert.ok(H.recordSignature('kabir-malhotra').ok);
  assert.ok(H.undoSignature('kabir-malhotra').ok); assert.equal(H.cand['kabir-malhotra'].offer.status, 'sent');
  H.recordSignature('kabir-malhotra');
  const h = H.move('kabir-malhotra', 'hired'); assert.ok(h.ok);
  assert.equal(H.job.j101.status, 'Open', 'two places, one filled');
  const j103 = H.job.j103; assert.equal(H.stageCounts('j103').hired, 1);
  assert.ok(H.undoMove(h.undo).ok); assert.equal(H.cand['kabir-malhotra'].stage, 'offer');
});

test('offer: validation, approval chain in order, send back, undo', () => {
  const D = load(), H = D.hiring;
  H.move('ishaan-verma', 'offer');
  const e = H.makeOffer('ishaan-verma', { designation: '', ctc: 50e5, joinDate: '2026-11-20' });
  assert.ok(e.errors.designation && e.errors.ctc && e.errors.joinDate);
  assert.match(H.makeOffer('ishaan-verma', { designation: 'Senior backend engineer', ctc: 36e5, joinDate: '2027-01-02' }).errors.joinDate, /working day/);
  const o = H.makeOffer('ishaan-verma', { designation: 'Senior backend engineer', ctc: 36e5, joinDate: '2027-01-25' });
  assert.ok(o.ok);
  assert.equal(o.offer.chain.map(s => s.id).join(), 'rahul,rohit,meera-das', 'Aarav made it, so Meera Das approves for HR');
  assert.ok(H.makeOffer('ishaan-verma', { designation: 'x', ctc: 36e5, joinDate: '2027-01-25' }).error, 'one offer at a time');
  assert.match(H.approveOffer('ishaan-verma', 'rohit').error, /Rahul Iyer/, 'approvers go in order');
  assert.ok(H.approveOffer('ishaan-verma', 'rahul').ok);
  assert.ok(H.undoApprove('ishaan-verma', 'rahul').ok); assert.equal(H.approver('ishaan-verma').id, 'rahul');
  H.approveOffer('ishaan-verma', 'rahul');
  assert.ok(H.sendBackOffer('ishaan-verma', 'rohit', '').error, 'a note is required');
  assert.ok(H.sendBackOffer('ishaan-verma', 'rohit', 'Use the Q4 band').ok); assert.equal(H.cand['ishaan-verma'].offer.status, 'draft');
  assert.ok(H.undoSendBack('ishaan-verma', 'rohit').ok); assert.equal(H.cand['ishaan-verma'].offer.status, 'pending');
  H.approveOffer('ishaan-verma', 'rohit');
  const last = H.approveOffer('ishaan-verma', 'meera-das'); assert.ok(last.done);
  assert.equal(H.cand['ishaan-verma'].offer.status, 'approved');
  assert.ok(H.sendOffer('ishaan-verma').error, 'the letter must be accepted first');
  assert.ok(H.setLetter('ishaan-verma', H.letterOf('ishaan-verma')).ok);
  assert.ok(!/₹/.test(H.letterOf('ishaan-verma').replace(/₹21,000/g, '')), 'the letter text carries no pay amount (only the ESI ceiling); the amounts sit in the masked annexure');
  assert.ok(H.sendOffer('ishaan-verma').ok); assert.equal(H.cand['ishaan-verma'].offer.status, 'sent');
  assert.ok(H.recordSignature('ishaan-verma').ok);
  assert.ok(H.move('ishaan-verma', 'hired').ok);
});

test('an offer for a seeded approval waits for Aarav, and the withdraw-draft undo works', () => {
  const H = load().hiring;
  assert.equal(H.approver('anusha-kamath').id, 'aarav');
  assert.ok(H.needs().some(n => n.kind === 'approval' && n.mine));
  H.move('ishaan-verma', 'offer');
  const o = H.makeOffer('ishaan-verma', { designation: 'Senior backend engineer', ctc: 35e5, joinDate: '2027-01-25' });
  assert.ok(H.withdrawOfferDraft('ishaan-verma', o.prev).ok); assert.equal(H.cand['ishaan-verma'].offer, null);
});

test('scheduling: free slots respect leave, busy panel and the past; book, reschedule, cancel, undo', () => {
  const H = load().hiring;
  const s = H.freeSlots(['meera-ghosh'], '2026-11-23', 12);
  assert.ok(!s.slots.some(x => x.date >= '2026-11-24' && x.date <= '2026-11-27'), 'Meera Ghosh is on leave 24 to 27 Nov');
  assert.ok(s.off.length >= 1);
  assert.ok(!s.slots.some(x => x.date === '2026-11-23' && x.start <= '09:00'), 'no slot in the past');
  assert.ok(!H.freeSlots(['riya-bhat'], '2026-11-23', 12).slots.some(x => x.date === '2026-11-26' && x.start === '15:00'), 'Riya interviews Harini then');
  assert.equal(H.scheduleInterview('anjali-menon', { round: 'Technical', panel: [], date: '2026-11-25', start: '10:00' }).code, 'panel');
  assert.equal(H.scheduleInterview('anjali-menon', { round: 'Technical', panel: ['pooja'], date: '2026-11-20', start: '10:00' }).code, 'slot');
  const busy = H.freeSlots(['riya-bhat'], '2026-11-23', 12).busy[0];
  if (busy) assert.equal(H.scheduleInterview('anjali-menon', { round: 'Technical', panel: ['riya-bhat'], date: busy.date, start: busy.start }).code, 'busy');
  const slot = H.freeSlots(['pooja', 'varun-chopra'], '2026-11-23', 12).slots[0];
  const b = H.scheduleInterview('anjali-menon', { round: 'Technical', panel: ['pooja', 'varun-chopra'], date: slot.date, start: slot.start });
  assert.ok(b.ok); assert.ok(H.upcoming('anjali-menon').length === 1);
  assert.ok(H.busyAt('pooja', slot.date, slot.start), 'the panel is now busy then');
  const next = H.freeSlots(['pooja', 'varun-chopra'], '2026-11-23', 12, b.interview.id).slots.find(x => x.date !== slot.date);
  const r = H.reschedule(b.interview.id, next); assert.ok(r.ok); assert.equal(H.iv(b.interview.id).date, next.date);
  assert.ok(r.undo().ok); assert.equal(H.iv(b.interview.id).date, slot.date);
  assert.ok(H.cancelInterview(b.interview.id).ok); assert.equal(H.upcoming('anjali-menon').length, 0);
  assert.ok(H.restoreInterview(b.interview.id).ok);
  assert.ok(H.unbook(b.interview.id).ok); assert.equal(H.iv(b.interview.id), null);
  assert.ok(H.cancelInterview(H.ivsOf('ishaan-verma')[0].id).error, 'a past interview can’t be cancelled');
});

test('jobs: validation, add and remove', () => {
  const H = load().hiring;
  const e = H.addJob({ title: 'x', department: '', location: '', managerId: 'nobody', headcount: 0, bandMin: 10e5, bandMax: 8e5 });
  assert.ok(e.errors.title && e.errors.department && e.errors.location && e.errors.managerId && e.errors.headcount && e.errors.bandMax);
  const n = H.counts().openJobs, j = H.addJob({ title: 'Data analyst', department: 'Operations', location: 'Pune', managerId: 'neha', headcount: 1, bandMin: 8e5, bandMax: 12e5 });
  assert.ok(j.ok); assert.equal(H.counts().openJobs, n + 1); assert.equal(j.job.recruiterId, 'zoya-menon', 'Pune jobs go to Zoya Menon');
  assert.ok(H.removeJob(j.job.id).ok); assert.equal(H.counts().openJobs, n);
});

test('reminders and Naya drafts: nothing is sent until a person confirms', () => {
  const H = load().hiring, o = H.owed('meghna-iyer')[0];
  const text = H.draftReminder(o); assert.match(text, /Pooja/);
  const acts = H.cand['meghna-iyer'].activity.length;
  assert.equal(acts, H.cand['meghna-iyer'].activity.length, 'drafting changes nothing');
  assert.ok(H.sendReminder('meghna-iyer', 'pooja', text).ok); assert.equal(H.cand['meghna-iyer'].activity.length, acts + 1);
  assert.ok(H.unsendReminder('meghna-iyer').ok); assert.equal(H.cand['meghna-iyer'].activity.length, acts);
  assert.match(H.draftSummary('ishaan-verma'), /4 scorecards from 2 rounds/);
  const c = H.addComment('ishaan-verma', 'Summary', true); assert.ok(H.removeComment('ishaan-verma', c.comment).ok);
});

test('onboarding hand-off is guarded: it explains when onboarding is missing and calls it when present', () => {
  const H = load().hiring;
  const r = H.startOnboarding('lavanya-gowda'); assert.equal(r.code, 'unavailable'); assert.match(r.error, /isn’t set up/);
  assert.equal(H.cand['lavanya-gowda'].onboarding, null);
  assert.ok(H.startOnboarding('ishaan-verma').error, 'only hired candidates');
  const D2 = load(), seen = [];
  D2.onboard = { startFromCandidate: (p) => { seen.push(p); return { ok: true, id: 'ob-9' }; } };
  const ok = D2.hiring.startOnboarding('lavanya-gowda');
  assert.ok(ok.ok); assert.equal(seen.length, 1);
  assert.equal(Object.keys(seen[0]).sort().join(), ['ctc', 'department', 'email', 'fromCandidate', 'joinDate', 'location', 'managerId', 'name', 'position'].sort().join());
  assert.equal(seen[0].fromCandidate, 'lavanya-gowda'); assert.equal(seen[0].managerId, 'divya'); assert.equal(seen[0].joinDate, '2026-12-07');
  assert.ok(D2.hiring.startOnboarding('lavanya-gowda').error, 'only once');
  const D3 = load(); D3.onboard = { startFromCandidate: () => { throw new Error('boom'); } };
  assert.equal(D3.hiring.startOnboarding('lavanya-gowda').code, 'failed');
});

test('a rejected candidate comes back through Applied, Screen or Interview only, and nothing throws on a hire without an offer', () => {
  const H = load().hiring, c = H.cand['vivek-malik'];
  const r = H.move('vivek-malik', 'hired', { reason: 'x' });
  assert.equal(r.code, 'rejected'); assert.equal(c.stage, 'rejected'); assert.equal(c.offer, null);
  assert.equal(H.move('vivek-malik', 'offer', { reason: 'x' }).code, 'rejected');
  assert.ok(H.canMove('vivek-malik', 'interview').ok);
  /* even a broken record (hired, no offer) must not take the overview down */
  c.stage = 'hired';
  assert.doesNotThrow(() => { H.nextStep('vivek-malik'); H.needs(); H.counts(); });
  assert.match(H.nextStep('vivek-malik').text, /No joining date/);
});

test('rejecting a candidate withdraws a live offer; undo restores it', () => {
  const H = load().hiring, k = H.counts(), n = H.cand['neel-joshi'];
  const r = H.move('neel-joshi', 'rejected', { reason: H.rejectReasons[4] }); assert.ok(r.ok);
  assert.equal(n.offer.status, 'withdrawn'); assert.equal(n.offer.prevStatus, 'pending');
  assert.equal(H.counts().offersOut, k.offersOut - 1); assert.equal(H.counts().offersWaiting, k.offersWaiting - 1);
  assert.ok(!H.needs().some(x => x.cid === 'neel-joshi'), 'no approval is asked for a rejected candidate');
  assert.ok(H.approveOffer('neel-joshi', 'rohit').error);
  assert.ok(H.undoMove(r.undo).ok); assert.equal(n.offer.status, 'pending');
  assert.equal(H.counts().offersOut, k.offersOut); assert.ok(H.approveOffer('neel-joshi', 'rohit').ok, 'the offer is live again after undo');
  const kb = H.move('kabir-malhotra', 'rejected', { reason: H.rejectReasons[5] }); assert.ok(kb.ok);
  assert.ok(H.recordSignature('kabir-malhotra').error, 'a withdrawn offer cannot be signed');
  assert.ok(H.sendOffer('kabir-malhotra').error);
});

test('undo a move removes only the entry the move wrote', () => {
  const H = load().hiring, c = H.cand['rakesh-pillai'];
  const r = H.move('rakesh-pillai', 'screen');
  H.addComment('rakesh-pillai', 'Strong CV');
  assert.ok(H.undoMove(r.undo).ok);
  assert.equal(c.activity[0].what, 'Added a comment', 'the later comment stays in the activity');
  assert.ok(!c.activity.some(a => /^Moved to Screen/.test(a.what)));
});

test('a reject cannot be undone once the rejection note has gone out; moving back still works', () => {
  const H = load().hiring, c = H.cand['rakesh-pillai'];
  const r = H.move('rakesh-pillai', 'rejected', { reason: H.rejectReasons[1] });
  assert.ok(H.sendRejectionNote('rakesh-pillai', 'Dear Rakesh').ok);
  const u = H.undoMove(r.undo); assert.equal(u.code, 'note-sent'); assert.match(u.error, /already been sent/);
  assert.equal(c.stage, 'rejected'); assert.ok(c.rejection.noteSent);
  assert.ok(H.move('rakesh-pillai', 'screen', { reason: 'Band was raised' }).ok);
  assert.ok(c.activity.some(a => /^Sent the rejection note/.test(a.what)), 'the note stays on record');
});

test('moving a hire back (no onboarding yet) withdraws the offer and reopens a filled job; undo puts it back', () => {
  const H = load().hiring;
  H.recordSignature('kabir-malhotra');
  H.job.j101.headcount = 1; /* one place, so the hire fills it */
  const h = H.move('kabir-malhotra', 'hired'); assert.ok(h.ok); assert.equal(H.job.j101.status, 'Filled');
  const b = H.move('kabir-malhotra', 'interview', { reason: 'Background check failed' }); assert.ok(b.ok);
  assert.equal(H.job.j101.status, 'Open', 'the place is open again'); assert.equal(H.job.j101.filled, null);
  assert.equal(H.cand['kabir-malhotra'].offer.status, 'withdrawn', 'a signed offer does not stay live below Offer');
  assert.ok(H.undoMove(b.undo).ok);
  assert.equal(H.job.j101.status, 'Filled'); assert.equal(H.cand['kabir-malhotra'].offer.status, 'signed');
});

test('a scorecard cannot be withdrawn once the candidate has moved to Offer, Hired or Rejected', () => {
  const H = load().hiring, x = H.ivsOf('ishaan-verma')[0];
  assert.ok(H.move('ishaan-verma', 'offer').ok);
  const w = H.withdrawScorecard(x.id, x.panel[0]); assert.equal(w.code, 'stage');
  assert.equal(H.owed('ishaan-verma').length, 0, 'no scorecard owed at Offer');
  const s = H.scoresOf('anusha-kamath')[0]; assert.ok(H.withdrawScorecard(s.iv, s.by).error);
});

test('startOnboarding treats an empty result from Onboarding as a failure', () => {
  const D = load(); D.onboard = { startFromCandidate: () => null };
  const r = D.hiring.startOnboarding('lavanya-gowda');
  assert.equal(r.code, 'failed'); assert.ok(r.error); assert.equal(D.hiring.cand['lavanya-gowda'].onboarding, null);
  const D2 = load(); D2.onboard = { startFromCandidate: () => undefined };
  assert.equal(D2.hiring.startOnboarding('lavanya-gowda').code, 'failed');
});

test('undo of a booking or a signature takes out its own activity entry, not a later one', () => {
  const H = load().hiring, sl = H.freeSlots(['pooja'], '2026-11-24', 10).slots;
  const a = H.scheduleInterview('anjali-menon', { round: 'Technical', panel: ['pooja'], date: sl[0].date, start: sl[0].start });
  assert.ok(H.scheduleInterview('anjali-menon', { round: 'System design', panel: ['pooja'], date: sl[3].date, start: sl[3].start }).ok);
  assert.ok(H.unbook(a.interview.id).ok);
  const acts = H.cand['anjali-menon'].activity.map(x => x.what);
  assert.ok(acts.some(t => /^Booked the system design/.test(t)), 'the later booking stays');
  assert.ok(!acts.some(t => /^Booked the technical/.test(t)), 'the unbooked one goes');
  H.recordSignature('kabir-malhotra'); H.addComment('kabir-malhotra', 'Welcome!');
  assert.ok(H.undoSignature('kabir-malhotra').ok);
  assert.ok(!H.cand['kabir-malhotra'].activity.some(x => /^Signed the offer letter \(recorded/.test(x.what)));
  assert.equal(H.cand['kabir-malhotra'].activity[0].what, 'Added a comment');
});

test('the offer annexure is the payroll salary structure and adds up to the CTC', () => {
  const D = load(), H = D.hiring;
  /* the split is the one every employee has in data.js */
  D.people.slice(0, 30).forEach(p => { const g = p.salary.basic + p.salary.hra + p.salary.special; assert.deepEqual(H.split(g), p.salary, p.id); });
  [3500000, 3400000, 620000, 580000, 1234567, 450000].forEach(ctc => {
    const b = H.ctcBreakdown(ctc, 'Bengaluru'), L = Object.fromEntries(b.lines.map(l => [l.k, l]));
    assert.deepEqual(b.salary, H.split(b.gross));
    assert.equal(D.ctcOf({ salary: b.salary }) + b.rounding, ctc, 'payroll CTC of this structure plus rounding is the offer');
    assert.ok(b.rounding >= 0 && b.rounding < 30, 'rounding is a few rupees');
    assert.equal(L.basic.year + L.hra.year + L.special.year, L.gross.year);
    assert.equal(L.gross.year + L.epf.year, ctc); assert.equal(L.fixed.year, ctc); assert.equal(L.ctc.year, ctc);
    assert.equal(L.epf.month, Math.round(b.salary.basic * 0.12));
    /* the same person on the payroll engine: same basic, HRA, special, employer PF */
    const s = D.payOf({ id: 'x-offer', start: '2026-01-01', salary: b.salary }, '2026-11');
    assert.equal(s.basic, b.salary.basic); assert.equal(s.hra, b.salary.hra); assert.equal(s.special, b.salary.special); assert.equal(s.er.epf, L.epf.month);
    assert.equal(b.esi, s.lines.some(l => l.c === 'ESI'), 'ESI wording follows the payroll rule');
  });
  assert.equal(H.ctcBreakdown(3500000, 'Pune').ptState, 'Maharashtra');
  const c = H.cand['kabir-malhotra'], text = H.letterOf(c.id);
  assert.match(text, /annexure below/); assert.match(text, /probation period, until /); assert.match(text, /ESI does not apply/); assert.match(text, /Karnataka rules/);
  assert.match(text, /15 days; after confirmation it is 60 days/);
  assert.equal(H.probationEnd('2027-01-18'), '2027-07-18');
  assert.match(H.statutoryText(H.ctcBreakdown(250000, 'Bengaluru')), /^Provident fund applies.*ESI applies, because/);
});

test('a refusal that waits on a later interview reads as a plain sentence', () => {
  const H = load().hiring, r = H.canMove('ritika-saxena', 'offer');
  assert.equal(r.code, 'scorecards');
  assert.equal(r.error, 'Ritika Saxena can’t move to Offer yet: Rahul Iyer’s hiring manager interview is on Mon 30 Nov. Scorecards from it come first.');
  assert.equal(H.ivName('Technical'), 'technical interview');
  assert.equal(H.ivName('Phone screen'), 'phone screen');
  assert.ok(H.cand['ritika-saxena'].activity.some(a => a.what === 'Booked the hiring manager interview for Mon 30 Nov with Rahul Iyer'));
  const o = H.owed()[0]; assert.match(H.draftReminder(o), /’s [a-z ]+(interview|screen|play|review) on /);
});

test('actions are stamped with the same clock as D.clock(), on D.today; seeded history keeps its times', () => {
  const D = load(), H = D.hiring;
  const hm = (t) => { const m = /(\d{1,2}):(\d{2}) ([ap])m$/.exec(t); return String((+m[1] % 12) + (m[3] === 'p' ? 12 : 0)).padStart(2, '0') + ':' + m[2]; };
  const before = H.stamp();
  assert.equal(before.slice(0, 10), D.today);
  assert.equal(before.slice(11), hm(D.clock()), 'the hiring stamp and D.clock() agree');
  assert.equal(H.cand['kabir-malhotra'].offer.made, '2026-11-16T16:00', 'seeded times stay');
  const c = H.cand['ishaan-verma'];
  assert.ok(H.move('ishaan-verma', 'offer').ok);
  const made = H.makeOffer('ishaan-verma', { designation: 'Senior backend engineer', ctc: 3500000, joinDate: H.earliestJoin('ishaan-verma') });
  assert.ok(made.ok, made.error);
  assert.ok(c.offer.made >= before && c.offer.made <= H.stamp(), 'the offer is stamped now');
  assert.ok(H.approveOffer('ishaan-verma', 'rahul').ok);
  assert.ok(c.offer.chain[0].at >= before && c.offer.chain[0].at <= H.stamp(), 'the approval is stamped now');
  assert.ok(c.activity[0].at >= before, 'the activity entry is stamped now');
});
