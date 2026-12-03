import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const load = () => {
  const w = {};
  for (const f of ['app/data.js', 'app/modules/onboarding.data.js', 'app/modules/documents.data.js']) vm.runInNewContext(readFileSync(new URL('../' + f, import.meta.url), 'utf8'), { window: w });
  return w.NayaData;
};
const GOOD = { name: 'Tara Menon', email: 'tara.menon@example.com', position: 'Designer', department: 'Design', location: 'Pune', managerId: 'rahul', start: '2026-12-08' };

test('joiners: the November hires plus future starts, stage follows the start date', () => {
  const D = load(), O = D.onboard;
  assert.ok(O.joiners.length >= 6);
  ['kavya', 'ishita', 'harsh'].forEach(id => assert.ok(O.joinerById(id).personId, id));
  assert.equal(O.stageOf(O.joinerById('farhan-qadri')), 'Pre-boarding');
  const c = O.counts();
  assert.equal(c.joiners, O.joiners.length);
  assert.ok(c.overdue >= 1, 'one joiner has overdue tasks');
  assert.ok(O.blockedOn(O.joinerById('ananya-kulkarni')), 'the late joiner is blocked on someone');
});

test('plan: due dates run from the start date; ticking records who and when; a repeat does not log twice', () => {
  const D = load(), O = D.onboard, j = O.joinerById('rohit-bansal');
  const t = O.tasksOf(j).find(x => x.off === 0 && x.owner === 'IT desk');
  assert.equal(t.due, j.start);
  assert.equal(O.tasksOf(j).length, 17);
  O.setTask('joiner', j.id, t.id, true, 'Aarav Rao');
  assert.equal(t.doneBy, 'Aarav Rao'); assert.equal(t.doneAt, D.today);
  const n = j.log.length;
  O.setTask('joiner', j.id, t.id, true, 'Aarav Rao');
  assert.equal(j.log.length, n);
  O.setTask('joiner', j.id, t.id, false);
  assert.equal(t.done, false); assert.equal(t.doneBy, '');
  assert.equal(O.setTask('joiner', j.id, 'nope', true), null);
});

test('add joiner validates every field, builds the standard plan, and undo removes it', () => {
  const D = load(), O = D.onboard;
  const bad = O.addJoiner({ name: 'Tara', email: 'nope', position: '', department: 'X', location: 'Mars', managerId: '', start: '2020-01-01' });
  ['name', 'email', 'position', 'department', 'location', 'managerId', 'start'].forEach(k => assert.ok(bad.error[k], k));
  assert.match(O.validate(Object.assign({}, GOOD, { email: D.people[0].email })).email, /already/);
  const r = O.addJoiner(GOOD);
  assert.deepEqual(JSON.parse(JSON.stringify(r.joiner.plan.map(g => g.grp))), ['HR', 'IT', 'Manager', 'New hire']);
  assert.equal(O.stageOf(r.joiner), 'Pre-boarding');
  assert.equal(O.tasksOf(r.joiner).length, 17);
  assert.ok(O.addJoiner(GOOD).error.email, 'the same email is refused the second time');
  assert.equal(D.docs.ofPerson(r.joiner.id).length >= 5, true, 'documents are created for the joiner');
  assert.ok(O.undoAdd(r.joiner.id).ok);
  assert.equal(O.joinerById(r.joiner.id), null);
  assert.ok(D.docs.all().every(d => d.person !== r.joiner.id));
  assert.ok(O.undoAdd('kavya').error, 'a real person is not removed here');
});

test('startFromCandidate adds a joiner, fixes a past date, survives an email clash', () => {
  const D = load(), O = D.onboard, n = O.joiners.length;
  const j = O.startFromCandidate({ name: 'Zoya Khan', position: 'Designer', department: 'Design', location: 'Pune', managerId: 'rahul', joinDate: '2027-01-04', email: 'zoya.khan@example.com' });
  assert.equal(O.joiners.length, n + 1); assert.equal(j.start, '2027-01-04'); assert.ok(j.fromCandidate);
  const k = O.startFromCandidate({ name: 'Zoya Khan', email: 'zoya.khan@example.com', joinDate: '2020-01-01' });
  assert.ok(k, 'a clash does not lose the hire'); assert.ok(k.start >= D.today); assert.notEqual(k.id, j.id);
  assert.ok(k.log.some(l => /moved the start date/.test(l.verb)));
});

test('welcome kit job: runs, waits on the manager, pauses, nothing is sent without a confirm', () => {
  const D = load(), O = D.onboard, id = 'rohit-bansal', j = O.joinerById(id);
  assert.equal(j.job.state, 'ready');
  assert.ok(O.jobStart(id).job); assert.ok(O.jobStart(id).error, 'no second start');
  O.jobTick(id); O.jobTick(id);
  assert.equal(O.draftsOf(j).length, 2);
  assert.ok(O.jobPause(id).ok); assert.equal(O.jobTick(id).length, 0, 'paused does not move');
  assert.ok(O.jobResume(id).ok);
  const ch = O.jobTick(id); assert.equal(ch[0].status, 'waiting'); assert.equal(j.job.state, 'waiting');
  assert.ok(O.sendDraft(id, 'accounts').error, 'unfinished draft cannot be sent');
  assert.ok(O.jobAnswer(id).ok); O.jobTick(id); O.jobTick(id);
  assert.equal(j.job.state, 'done'); assert.equal(O.draftsOf(j).length, 4);
  assert.equal(Object.keys(j.job.sent).length, 0, 'Naya sent nothing');
  assert.ok(O.sendDraft(id, 'welcome', '  ').error, 'empty text is refused');
  const s = O.sendDraft(id, 'welcome', 'Hi Rohit, see you Tuesday.');
  assert.ok(s.ok); assert.equal(s.undo, null, 'an email cannot be unsent');
  assert.ok(O.sendDraft(id, 'welcome').error, 'no double send');
  assert.ok(O.editDraft(id, 'welcome', 'x').error, 'a sent draft is not edited');
  const l = O.sendDraft(id, 'laptop'); assert.ok(l.undo().ok); assert.ok(!O.draftOf(j, 'laptop').sent);
});

test('job cancel keeps finished drafts and can start again', () => {
  const D = load(), O = D.onboard, id = 'meenal-joshi', j = O.joinerById(id);
  assert.ok(O.jobCancel(id).error);
  O.jobStart(id); O.jobTick(id);
  assert.ok(O.jobCancel(id).ok); assert.equal(j.job.state, 'cancelled');
  assert.deepEqual(JSON.parse(JSON.stringify(j.job.steps.map(s => s.status))), ['done', 'skipped', 'skipped', 'skipped']);
  assert.equal(O.draftsOf(j).length, 1);
  assert.ok(O.jobReset(id).ok); assert.equal(j.job.state, 'ready'); assert.equal(j.job.steps[0].status, 'done');
});

test('exits: confirm last working day has guards and undo; payroll is untouched', () => {
  const D = load(), O = D.onboard;
  assert.equal(O.exits.length, 4, 'Gaurav, Sana, Yash and Tanvi are serving notice');
  O.exits.forEach(e => { assert.ok(D.person[e.id]); assert.equal(e.lwd, O.addDays(e.resigned, e.notice)); assert.equal(O.tasksOf(e).length, 14); });
  const e = O.exits.find(x => x.lwdStatus === 'Proposed');
  const pay = JSON.stringify(D.payrollRuns || D.runs || null);
  const r = O.confirmLwd(e.id); assert.ok(r.ok); assert.equal(e.lwdStatus, 'Confirmed');
  assert.ok(O.confirmLwd(e.id).error, 'already confirmed');
  assert.ok(r.undo().ok); assert.equal(e.lwdStatus, 'Proposed');
  assert.equal(JSON.stringify(D.payrollRuns || D.runs || null), pay);
  assert.ok(O.confirmLwd('nobody').error);
});

test('exit interview needs every answer; saving works once complete', () => {
  const D = load(), O = D.onboard, e = O.exits[0];
  const bad = O.saveInterview(e.id, { role: 4 }, ''); assert.ok(bad.error); assert.equal(bad.missing.length, 4);
  assert.ok(O.saveInterview(e.id, { role: 9, manager: 1, growth: 1, pay: 1, recommend: 1 }).error, 'out of range');
  assert.ok(!e.interview.done);
  assert.ok(O.saveInterview(e.id, { role: 4, manager: 'na', growth: 1, pay: 5, recommend: 3 }, 'Left for a bigger team.').ok);
  assert.ok(e.interview.done);
});

test('exit plan has five groups and ticking logs on the exit', () => {
  const D = load(), O = D.onboard, e = O.exits[0];
  assert.deepEqual(JSON.parse(JSON.stringify(e.plan.map(g => g.grp))), ['Assets to return', 'Access to remove', 'Knowledge handover', 'Exit interview', 'Full and final settlement']);
  const t = O.tasksOf(e)[0];
  O.setTask('exit', e.id, t.id, true, 'Aarav Rao');
  assert.ok(t.done); assert.equal(e.log[0].verb.indexOf('ticked'), 0);
});

/* hiring and onboarding together, in the order app/index.html loads them */
const loadBoth = () => {
  const w = {}, ctx = vm.createContext({ window: w });
  for (const f of ['app/data.js', 'app/modules/hiring.data.js', 'app/modules/onboarding.data.js', 'app/modules/documents.data.js']) vm.runInContext(readFileSync(new URL('../' + f, import.meta.url), 'utf8'), ctx);
  return w.NayaData;
};

test('Tanvi is serving notice: her exit matches her last day in data.js and the experience letter can be drafted', () => {
  const D = load(), O = D.onboard, e = O.exitById('tanvi');
  assert.ok(e, 'Tanvi has an exit');
  assert.equal(e.lwd, '2026-12-04', 'last working day Fri 4 Dec, as in data.js');
  assert.equal(D.person.tanvi.lastDay, '4 Dec 2026');
  assert.equal(O.counts().exits, 4);
  const fnf = O.tasksOf(e).find(t => /December payroll/.test(t.text));
  assert.equal(fnf.due, '2026-12-04', 'the settlement goes into the December run on her last day');
  assert.ok(D.task['tanvi-fnf'] && D.task['tanvi-fnf'].dueISO.slice(0, 10) <= e.lwd, 'the full-and-final task falls before her last day');
  const g = D.docs.generate('experience', 'tanvi');
  assert.ok(!g.error, g.error); assert.ok(g.paras.join(' ').includes('4 Dec 2026'));
});

test('seed joiners do not claim a hiring opening they did not come from', () => {
  const D = loadBoth(), O = D.onboard, H = D.hiring;
  O.joiners.filter(j => j.fromCandidate).forEach(j => assert.ok(H.candidates.some(c => c.name === j.name), j.name + ' is marked as hired through Hiring'));
  const opening = (title, loc) => H.jobs.filter(x => x.status === 'Open' && x.location === loc && x.title.split(',')[0] === title);
  O.joiners.filter(j => !j.personId).forEach(j => assert.equal(opening(j.position, j.location).length, 0, j.name + ' (still to join) does not fill an open job'));
  H.candidates.filter(c => c.stage === 'hired').forEach(c => {
    const jb = H.jobOf(c);
    assert.ok(!O.joiners.some(j => j.position === jb.title.split(',')[0] && j.start === c.offer.joinDate), 'no other joiner fills ' + c.name + '’s opening');
  });
  assert.notEqual(O.joinerById('meenal-joshi').position, 'Support specialist');
  assert.notEqual(O.joinerById('rohit-bansal').position, 'Account executive');
});

test('stage boundaries: day 1 to 7 is the first week, day 8 to 30 the first month', () => {
  const D = load(), O = D.onboard, at = (n) => ({ start: O.addDays(D.today, -(n - 1)) }); /* at(n): today is the joiner's nth day */
  assert.equal(O.stageOf({ start: O.addDays(D.today, 1) }), 'Pre-boarding');
  assert.equal(O.stageOf(at(1)), 'First week');
  assert.equal(O.stageOf(at(7)), 'First week');
  assert.equal(O.stageOf(at(8)), 'First month', 'the 8th day is not the first week');
  assert.equal(O.stageOf(O.joinerById('kavya')), 'First month', 'Kavya started Mon 16 Nov; Mon 23 Nov is her 8th day');
  assert.equal(O.stageOf(at(30)), 'First month');
  assert.equal(O.stageOf(at(31)), 'Done');
});

test('start dates are working days and plan due dates never fall on a weekend or holiday', () => {
  const D = load(), O = D.onboard;
  assert.match(O.validate(Object.assign({}, GOOD, { start: '2026-12-05' })).start, /isn’t a working day/, 'Saturday');
  assert.match(O.validate(Object.assign({}, GOOD, { start: '2026-12-25' })).start, /isn’t a working day/, 'Christmas');
  assert.equal(O.validate(GOOD).start, undefined);
  O.joiners.concat(O.exits).forEach(r => O.tasksOf(r).forEach(t => assert.ok(D.isWorkday(t.due), r.id + ': ' + t.text + ' is due on ' + t.due)));
  const a = O.tasksOf(O.joinerById('ananya-kulkarni')).find(t => t.text === 'Create the employee record and payroll profile');
  assert.equal(a.due, '2026-11-20', 'Ananya’s day -3 task moves from Sun 22 Nov to Fri 20 Nov');
  const j = O.startFromCandidate({ name: 'Ravi Teja', email: 'ravi.teja@example.com', joinDate: '2026-12-26' });
  assert.ok(D.isWorkday(j.start), 'a hire never starts on a non-working day');
});

test('removing a joiner that came from Hiring frees the hire so onboarding can start again', () => {
  const D = loadBoth(), O = D.onboard, H = D.hiring, c = H.cand['lavanya-gowda'];
  const s = H.startOnboarding('lavanya-gowda'); assert.ok(s.ok);
  assert.ok(c.onboarding); assert.ok(O.joinerById(s.result.id));
  assert.ok(O.undoAdd(s.result.id).ok);
  assert.equal(c.onboarding, null, 'the candidate no longer points at a removed joiner');
  assert.ok(!c.activity.some(a => a.what === 'Started onboarding'));
  assert.ok(H.startOnboarding('lavanya-gowda').ok, 'onboarding can start again');
  assert.equal(O.joiners.filter(j => j.name === 'Lavanya Gowda').length, 1);
});

test('a hire with onboarding started cannot be undone or moved until the plan is removed', () => {
  const D = loadBoth(), O = D.onboard, H = D.hiring, c = H.cand['kabir-malhotra'];
  H.recordSignature('kabir-malhotra');
  const h = H.move('kabir-malhotra', 'hired'); assert.ok(h.ok);
  const s = H.startOnboarding('kabir-malhotra'); assert.ok(s.ok);
  const u = H.undoMove(h.undo); assert.equal(u.code, 'onboarding'); assert.match(u.error, /onboarding plan/);
  assert.equal(c.stage, 'hired'); assert.ok(O.joinerById(s.result.id));
  assert.equal(H.move('kabir-malhotra', 'interview', { reason: 'x' }).code, 'onboarding');
  assert.equal(H.move('kabir-malhotra', 'rejected', { reason: H.rejectReasons[5] }).code, 'onboarding');
  assert.ok(O.undoAdd(s.result.id).ok);
  assert.ok(H.undoMove(h.undo).ok, 'with the plan removed the hire can be undone');
  assert.equal(c.stage, 'offer'); assert.equal(c.onboarding, null);
});

test('fixC E2: removePlan sends a Hiring joiner back to "hired, onboarding not started", and undo restores it exactly', () => {
  const D = loadBoth(), O = D.onboard, H = D.hiring, c = H.cand['lavanya-gowda'];
  assert.equal(c.stage, 'hired'); assert.equal(c.onboarding, null);
  assert.ok(H.startOnboarding(c.id).ok);
  const id = c.onboarding.ref, j = O.joinerById(id), at = O.joiners.indexOf(j), ob = c.onboarding, acts = c.activity.slice();
  assert.ok(j && j.candidateId === c.id);
  assert.equal(H.canMove(c.id, 'offer').code, 'onboarding');
  assert.ok(O.canRemovePlan(id).ok);
  const r = O.removePlan(id, 'Aarav Rao');
  assert.ok(r.ok); assert.equal(r.candidate, c);
  assert.equal(O.joinerById(id), null);
  assert.equal(c.onboarding, null); assert.equal(c.stage, 'hired');
  assert.equal(c.activity[0].what, 'Removed the onboarding plan');
  assert.equal(H.nextStep(c.id).act, 'onboard', 'Hiring offers Start onboarding again');
  assert.ok(D.docs.all().every(d => d.person !== id), 'the joiner leaves Documents too');
  assert.ok(r.undo().ok);
  assert.equal(O.joiners.indexOf(j), at); assert.equal(c.onboarding, ob);
  assert.deepEqual(c.activity, acts);
  assert.ok(D.docs.all().some(d => d.person === id), 'documents come back');
  assert.equal(r.undo().error, 'changed', 'a second undo is refused');
  /* undo is refused once Hiring has moved on */
  const r2 = O.removePlan(id); assert.ok(r2.ok);
  assert.ok(H.startOnboarding(c.id).ok);
  assert.equal(r2.undo().error, 'changed');
});

test('fixC E2: removePlan refuses after the start date, with a done task, after a send, or for an employee', () => {
  const D = load(), O = D.onboard;
  assert.equal(O.removePlan('kavya').error, 'employee');
  assert.equal(O.removePlan('nobody').error, 'gone');
  assert.equal(O.removePlan('ananya-kulkarni').error, 'tasks', 'the seeded joiner has done tasks');
  const late = O.addJoiner(Object.assign({}, GOOD, { email: 'a1@example.com', start: D.today })).joiner;
  assert.equal(O.removePlan(late.id).error, 'started');
  const j = O.addJoiner(Object.assign({}, GOOD, { name: 'Tara Two', email: 'a2@example.com' })).joiner;
  O.setTask('joiner', j.id, O.tasksOf(j)[0].id, true, 'Aarav Rao');
  const t = O.removePlan(j.id); assert.equal(t.error, 'tasks'); assert.match(t.message, /1 task is already done/);
  O.setTask('joiner', j.id, O.tasksOf(j)[0].id, false);
  O.jobStart(j.id); assert.equal(O.removePlan(j.id).error, 'running'); O.jobCancel(j.id);
  j.job.sent.welcome = { at: 'now', by: 'Aarav Rao', text: '' };
  assert.equal(O.removePlan(j.id).error, 'sent');
  delete j.job.sent.welcome;
  const ok = O.removePlan(j.id); assert.ok(ok.ok); assert.equal(ok.candidate, null);
  assert.ok(ok.undo().ok); assert.ok(O.joinerById(j.id));
});

test('confirm last working day: undo takes out only its own log entry', () => {
  const D = load(), O = D.onboard, e = O.exits.find(x => x.lwdStatus === 'Proposed');
  const r = O.confirmLwd(e.id);
  O.setTask('exit', e.id, O.tasksOf(e)[0].id, true);
  assert.ok(r.undo().ok);
  assert.match(e.log[0].verb, /^ticked/, 'the later tick stays');
  assert.ok(!e.log.some(l => l.verb === 'confirmed the last working day'));
});

test('plan windows, due dates and draft dates fall on working days', () => {
  const D = load(), O = D.onboard;
  const off = d => !O.workday(d);
  [...O.joiners, ...O.exits].forEach(r => {
    r.plan.forEach(g => g.items.forEach(it => { if (it.due) assert.ok(!off(it.due), r.id + ' ' + it.text + ' due ' + it.due); }));
    const w = O.windowOf(r); assert.ok(w && !off(w.from) && !off(w.to), r.id + ' window');
  });
  /* Ananya: the old window ran from a Sunday to 25 Dec, a company holiday */
  const w = O.windowOf(O.joinerById('ananya-kulkarni'));
  assert.notEqual(w.from, '2026-11-15'); assert.notEqual(w.to, '2026-12-25');
  /* working-day arithmetic: Friday + 1 is Monday, Monday - 1 is Friday, 0 on a Sunday is the Friday before */
  assert.equal(O.addWorkdays('2026-11-27', 1), '2026-11-30');
  assert.equal(O.addWorkdays('2026-11-30', -1), '2026-11-27');
  assert.equal(O.addWorkdays('2026-11-29', 0), '2026-11-27');
  /* a joiner starting on a Friday: the buddy session the day after is on Monday, not Saturday */
  const r = O.addJoiner(Object.assign({}, GOOD, { start: '2026-12-11' }));
  const j = O.joinerById(r.joiner ? r.joiner.id : r.id || O.joiners[O.joiners.length - 1].id) || O.joiners.find(x => x.name === GOOD.name);
  assert.match(O.draftOf(j, 'meetings').text, /Mon 14 Dec, 11:00 {2}Buddy session/);
  assert.match(O.draftOf(j, 'laptop').text, /Needed by Thu 10 Dec/);
});
