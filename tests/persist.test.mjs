import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

/* Persistence (D.persist in app/data.js): change, save, load into a fresh context with the same store, and the read functions,
   counts and object identities come back the same. The data files run in a vm with only { window }; the store is injected. */
const FILES = ['app/data.js', 'app/modules/performance.data.js', 'app/modules/hiring.data.js', 'app/modules/onboarding.data.js', 'app/modules/documents.data.js', 'app/modules/attendance.data.js', 'app/modules/me.data.js', 'app/modules/chat.data.js'];
const SRC = Object.fromEntries(FILES.map(f => [f, readFileSync(new URL('../' + f, import.meta.url), 'utf8')]));
const memStore = () => { const m = {}; return { m, get: k => (k in m ? m[k] : null), set: (k, v) => { m[k] = v; }, remove: k => { delete m[k]; } }; };
const run = (w, code) => vm.runInNewContext(code, { window: w });
/* load every data file; `before` runs after the files and before start (like the shell registering chat in mount) */
function load(store, { start = true, before, warns } = {}) {
  const w = {}; if (store) w.NayaStore = store; if (warns) w.console = { warn: m => warns.push(m) };
  FILES.forEach(f => run(w, SRC[f]));
  const D = w.NayaData, out = { w, D };
  if (before) before(out);
  if (start) out.started = D.persist.start();
  return out;
}
const KEY = 'naya:demo-state';
const clock = s => s.replace(/(Sun|Mon|Tue|Wed|Thu|Fri|Sat) \d{1,2} [A-Z][a-z]{2}, \d{1,2}:\d{2} [ap]m/g, '~');
const NS = ['perf', 'onboard', 'docs', 'att', 'persist'];
/* the whole data graph as JSON (functions drop out), docs through its read functions */
function graph(D) {
  const core = {}; Object.keys(D).forEach(k => { if (NS.indexOf(k) < 0) core[k] = D[k]; });
  return JSON.stringify({ core, perf: D.perf, onboard: D.onboard, att: D.att, docs: D.docs.all(), docReqs: D.docs.requests() });
}
const J = x => JSON.parse(JSON.stringify(x));

/* what the screens read: counts, payable, statuses, balances, module counts and lists */
function observe(D, chat) {
  const P = D.perf, O = D.onboard, X = D.docs, A = D.att, pay = D.runPayable();
  return J({
    counts: D.counts(), payable: { net: pay.net, heldAmt: pay.heldAmt, payable: pay.payable, paid: pay.paid, held: pay.held.map(h => h.person.id) },
    run: { stage: D.run.stage, version: D.run.version, status: D.run.status, log: D.run.log, approvals: D.run.approvals, net: D.run.net, people: D.run.people },
    tasks: D.tasks.map(t => [t.id, D.taskStatus(t), D.isOpen(t.id), t.related]), decisions: D.decisions, resolved: D.resolved,
    pay: D.people.map(p => [p.id, D.payStatusOf(p, D.notReadyIds()), p.pay]), totals: D.payTotals('2026-11'),
    requests: D.timeoff.requests, mine: D.timeoff.mine, bal: ['aarav', 'tanvi', 'pooja'].map(id => D.balancesOf(D.person[id])),
    events: D.events.filter(e => e.type === 'timeoff' || e.type === 'event'), kavya: { position: D.person.kavya.position, history: D.person.kavya.history },
    settings: D.settings, company: D.company, answers: Object.keys(D.chat.answers).map(k => D.chat.answers[k].text),
    perf: { counts: P.counts(), riya: P.reviewOf('riya-bhat'), pooja: P.boxOf(P.reviewOf('pooja')), final: P.distribution(null, 'final'), goals: P.goalsOf('pooja'), depts: P.depts, log: P.log, one: P.oneOnOne('rahul', 'pooja') },
    onboard: { counts: O.counts(), joiners: O.joiners.map(j => [j.id, O.progressOf(j), O.stageOf(j), j.job.state, O.blockedOn(j)]), exits: O.exits.map(e => [e.id, e.lwdStatus]) },
    docs: { counts: X.counts(), all: X.all().map(d => [d.id, d.person, d.title, d.status, d.signers, d.requestId]), requests: X.requests() },
    att: { counts: A.counts(), aditi: A.dayOf('aditi-shah', '2026-11-16'), pallavi: A.dayOf('pallavi-patil', '2026-11-17'), tanvi: A.dayOf('tanvi', '2026-11-26'), requests: A.requests, log: A.log, edits: A.roster.edits, week: A.roster.week('2026-11-30') },
    chat: chat ? chat.threads : null
  });
}

/* the shell keeps chat threads in mount state; this mirrors screens.js */
function withChat(o) {
  const chat = { threads: JSON.parse(JSON.stringify(o.D.chat.threads)), chatId: 't1' };
  o.D.persist.register('shell', { get: () => ({ threads: chat.threads, chatId: chat.chatId }), set: v => { chat.threads = v.threads; chat.chatId = v.chatId; } });
  o.chat = chat;
}

/* a representative set of changes in every area */
function change(o) {
  const { D, chat } = o, P = D.perf, O = D.onboard, X = D.docs, A = D.att, R = A.roster;
  /* chat: Naya drafts a hold, the person confirms it with a reason (the card keeps the decision it made) */
  const a = D.chat.reply('Hold Kavya’s pay'); assert.equal(a.card.option, 'hold');
  const th = chat.threads[0], card = JSON.parse(JSON.stringify(a.card));
  th.msgs.push({ who: 'me', text: 'Hold Kavya’s pay' }, { who: 'naya', id: 'm1', q: 'Hold Kavya’s pay', intent: a.intent, text: a.text, sources: a.sources, follow: [], card, state: 'done' });
  assert.ok(!D.chat.commit(card, { reason: 'Bank letter not in yet' }).error); card.state = 'done';
  assert.equal(card.expected, D.decisions.kavya);
  /* tasks and pay */
  assert.ok(!D.decide('pooja', 'defer').error);
  assert.ok(!D.decide('checkouts', 'present').error);
  assert.ok(!D.decide('checkouts-sneha', 'ask').error); /* waits on Neha: still blocks */
  assert.ok(!D.decide('form12bb', 'remind').error);
  /* people: a job edit, recomputed like the shell's syncPerson */
  const kv = D.person.kavya, res = D.applyJob(kv, { position: 'Senior support specialist', effective: D.today }, D.me.name);
  assert.equal(res.changes.length, 1); kv.role = kv.position; D.recompute();
  kv.emergency.push({ name: 'Asha Menon', relation: 'Parent', phone: '+91 98765 43210' });
  /* time off: approve one, add one and cancel another */
  D.setRequestStatus('TO-327', 'Approved');
  D.addRequest({ id: 'TO-900', person: 'aarav', type: 'casual', start: '2026-12-14', end: '2026-12-15', days: 2, note: 'Wedding', status: 'Pending' });
  D.addRequest({ id: 'TO-901', person: 'aarav', type: 'sick', start: '2026-12-21', end: '2026-12-21', days: 1, note: '', status: 'Pending' });
  D.cancelRequest('TO-901');
  D.events.push({ type: 'event', date: '2026-11-26', title: 'Payroll review', note: 'IST' });
  /* settings */
  assert.deepEqual(J(D.saveCompany({ displayName: 'Meridian India Pvt', legalName: 'Meridian India Private Limited', blr: '5th floor, 12 Residency Road, Bengaluru 560025', pune: 'Plot 8, Baner Road, Pune 411045' })), {});
  assert.deepEqual(J(D.savePayroll({ payday: '28th', cutoff: '20' })), {});
  D.settings.notifications.joinerDocs = true;
  /* performance: submit a review, move in calibration, check in, add a goal, close a department, remind, a 1:1 note */
  assert.ok(P.submit('riya-bhat', { ratings: { delivery: 4, quality: 3, collab: 4, ownership: 3 }, na: { leading: true }, answers: { q1: '<p>Shipped it.</p>', q2: '<p>Next.</p>', q3: '' }, overall: 3 }, 'Aarav Rao').ok);
  const from = P.boxOf(P.reviewOf('pooja'));
  assert.ok(P.move('pooja', from.perf === 3 ? 2 : 3, from.pot, 'Led the Pune fix end to end', 'Aarav Rao').ok);
  assert.ok(P.checkIn(P.goalsOf('pooja')[0].id, 80, 'Sync half done', 'Aarav Rao').ok);
  o.goal = P.addGoal({ title: 'Close the Pune audit', owner: 'pooja', parent: 'd-engineering', due: '2026-12-31' }, 'Aarav Rao').goal;
  assert.ok(P.closeCal('Finance', 'Aarav Rao').ok);
  assert.ok(P.remind(P.toRemind().map(g => g.manager.id), 'Aarav Rao').ok);
  assert.ok(P.addNote('rahul', 'pooja', 'Agreed to pair on the import.', 'Aarav Rao').ok);
  /* onboarding: add a joiner, tick a task, run the welcome kit, confirm a last day */
  assert.ok(O.addJoiner({ name: 'Tara Menon', email: 'tara.menon@example.com', position: 'Designer', department: 'Design', location: 'Pune', managerId: 'rahul', start: '2026-12-08' }).joiner);
  const rb = O.joinerById('rohit-bansal'), t = O.tasksOf(rb).find(x => !x.done);
  assert.ok(O.setTask('joiner', rb.id, t.id, true, 'Aarav Rao'));
  assert.ok(O.jobStart('rohit-bansal').job); O.jobTick('rohit-bansal'); O.jobTick('rohit-bansal');
  assert.ok(O.confirmLwd('gaurav-shah').ok);
  /* documents: sign, request, mark one received, a letter for signature */
  const ap = X.all().find(d => d.person === 'rohit-bansal' && d.title === 'Appointment letter');
  assert.ok(X.sign(ap.id, D.me.name, { attested: true }).ok);
  assert.ok(X.request({ people: ['pooja'], type: 'pan', due: '2026-12-10', message: 'Please send your PAN' }).ok);
  assert.ok(X.setRequest(X.requests().find(r => r.person === 'kavya').id, 'Received').ok);
  assert.ok(X.sendForSignature('experience', 'gaurav-shah').ok);
  /* attendance: correct a timesheet cell, decide a regularisation, swap a shift (before the run locks) */
  assert.ok(A.correct('aditi-shah', '2026-11-16', { in: '09:05', out: '18:15' }, 'Door log shows these times.').ok);
  assert.ok(A.decide('RG-122', 'approve', '').ok);
  const wk = R.week('2026-11-30'); let sw = null;
  for (let d = 0; d < 6 && !sw; d++) for (const x of wk.rows) for (const y of wk.rows) {
    const cx = x.cells[d], cy = y.cells[d];
    if (sw || x === y || cx.kind !== 'shift' || cy.kind !== 'shift' || cx.shift === cy.shift) continue;
    const s = { person: x.person, iso: wk.days[d], shift: cy.shift, with: y.person }; if (R.check(s).ok) sw = s;
  }
  assert.ok(R.swap(sw).ok); o.swap = sw;
  /* the run: resolve what still blocks, lock and sign off */
  assert.ok(!D.decide('checkouts-sneha', 'present').error);
  assert.deepEqual(J(D.lockRun()), {});
  assert.deepEqual(J(D.signOff({ attest: [true, true] })), {});
}

test('without a store the data files still load, start and save do nothing', () => {
  const { D, started } = load(null);
  assert.equal(started.restored, false);
  assert.equal(D.persist.available(), false);
  assert.equal(D.persist.save(), false);
});

test('a fresh start saves the seed and loads it back unchanged', () => {
  const st = memStore(), a = load(st);
  assert.equal(a.started.restored, false);
  assert.ok(a.D.persist.save()); assert.ok(st.m[KEY]);
  const b = load(st);
  assert.equal(b.started.restored, true);
  assert.equal(clock(graph(b.D)), clock(graph(a.D)));
});

test('every area survives a reload: same read functions, counts, and graph', () => {
  const st = memStore(), a = load(st, { before: withChat });
  change(a);
  const seen = observe(a.D, a.chat);
  assert.ok(a.D.persist.save());
  /* taken after the save: reading D.docs runs its lazy ensure(), which refreshes person.counts.documents */
  const g = graph(a.D);
  const b = load(st, { before: withChat });
  assert.equal(b.started.restored, true);
  assert.deepEqual(observe(b.D, b.chat), seen);
  assert.equal(graph(b.D), g);
  /* the things this test changed really are changed */
  const D = b.D;
  assert.equal(D.run.stage, 'locked'); assert.equal(D.run.approvals[0].done, true);
  assert.equal(D.decisions.kavya.choice, 'hold'); assert.ok(D.runPayable().heldAmt > 0);
  assert.equal(D.counts().blocking, 0);
  assert.equal(D.timeoff.requests.find(r => r.id === 'TO-327').status, 'Approved');
  assert.equal(D.att.dayOf('tanvi', '2026-11-26').status, 'leave', 'attendance follows the restored time off');
  assert.equal(D.att.dayOf('aditi-shah', '2026-11-16').in, '09:05');
  assert.equal(D.perf.reviewOf('riya-bhat').mgr.state, 'submitted');
  assert.ok(D.onboard.joinerById('tara-menon'));
  assert.equal(D.settings.payroll.payday, '28th'); assert.equal(D.company.name, 'Meridian India Pvt');
  assert.equal(b.chat.threads[0].msgs.length, 4);
});

test('identity after a restore: indexes, aliases and closures point at the restored objects', () => {
  const st = memStore(), a = load(st, { before: withChat });
  change(a); a.D.persist.save();
  const { D, chat } = load(st, { before: withChat });
  /* core indexes */
  assert.equal(Object.keys(D.person).length, D.people.length);
  D.people.forEach(p => assert.equal(D.person[p.id], p, p.id));
  assert.equal(Object.keys(D.task).length, D.tasks.length);
  D.tasks.forEach(t => assert.equal(D.task[t.id], t, t.id));
  /* a chat card holds the decision it made: still the same object, so its Undo still works */
  const card = chat.threads[0].msgs[3].card;
  assert.equal(card.expected, D.decisions.kavya);
  /* performance: one entry in both logs, the dept history and the person's calibration log */
  const P = D.perf, r = P.reviewOf('riya-bhat');
  assert.equal(r, P.reviews['riya-bhat']);
  assert.ok(r.log.length && r.log.every(e => P.log.indexOf(e) > -1));
  const pr = P.reviewOf('pooja'); assert.equal(P.depts[D.person.pooja.department].history[0], pr.calLog[0]);
  assert.equal(P.goal(P.goalsOf('pooja')[0].id), P.goals.find(g => g.owner === 'pooja'));
  /* closures in the modules read the restored data (counts come from closure arrays) */
  assert.equal(P.counts().calClosed, 1);
  assert.equal(D.att.roster.shiftOf(a.swap.person, a.swap.iso), a.swap.shift);
  const X = D.docs, req = X.requests().find(x => x.person === 'pooja' && x.status === 'Requested');
  assert.equal(X.byId(req.docId).requestId, req.id);
  assert.equal(D.onboard.joiners.indexOf(D.onboard.joinerById('rohit-bansal')) > -1, true);
});

test('derived values agree with the restored state', () => {
  const st = memStore(), a = load(st, { before: withChat });
  change(a); a.D.persist.save();
  const { D } = load(st, { before: withChat });
  /* working everything out again from the restored records gives what the saved session gets */
  D.syncRun(); D.recompute(); a.D.syncRun(); a.D.recompute();
  assert.equal(graph(D), graph(a.D));
  assert.deepEqual(J(D.counts()), J(a.D.counts())); assert.deepEqual(J(D.perf.counts()), J(a.D.perf.counts()));
  assert.deepEqual(J(D.onboard.counts()), J(a.D.onboard.counts())); assert.deepEqual(J(D.docs.counts()), J(a.D.docs.counts())); assert.deepEqual(J(D.att.counts()), J(a.D.att.counts()));
  assert.equal(D.runPayable().payable, D.run.net - D.runPayable().heldAmt);
  /* syncRun's cached fields (D.resolved, approval words, the chat answer) were saved in step with the decisions */
  const fresh = load(st, { before: withChat }).D, before = graph(fresh); fresh.syncRun();
  assert.equal(graph(fresh), before);
});

test('after a restore the app keeps working: undo, new ids, more changes, a second reload', () => {
  const st = memStore(), a = load(st, { before: withChat });
  change(a); a.D.persist.save();
  const b = load(st, { before: withChat }), D = b.D, P = D.perf;
  const g2 = P.addGoal({ title: 'Write the import runbook', owner: 'pooja', parent: 'd-engineering', due: '2026-12-31' }, 'Aarav Rao').goal;
  assert.notEqual(g2.id, a.goal.id, 'a goal added after a reload gets a new id');
  assert.equal(P.goals.filter(g => g.id === g2.id).length, 1);
  assert.deepEqual(J(D.withdrawApproval()), {}); assert.deepEqual(J(D.unlockRun()), {});
  assert.equal(D.run.version, 2);
  /* the chat card undoes its own hold, because the decision is still the one it made */
  const card = b.chat.threads[0].msgs[3].card;
  assert.deepEqual(J(D.chat.undo(card)), {});
  assert.equal(D.decisions.kavya, undefined);
  D.persist.save();
  const c = load(st, { before: withChat });
  assert.equal(c.D.run.version, 2); assert.equal(c.D.decisions.kavya, undefined);
  assert.equal(c.D.perf.goal(g2.id).title, 'Write the import runbook');
  assert.equal(graph(c.D), graph(D));
});

test('corrupt stored state falls back to the seed and says why', () => {
  const seed = clock(graph(load(null).D));
  for (const bad of ['{not json', 'null', '[]', JSON.stringify({ v: 1, fp: {}, roots: {}, nodes: 'x' })]) {
    const st = memStore(); st.m[KEY] = bad; const warns = [];
    const { D, started } = load(st, { warns });
    assert.equal(started.restored, false, bad);
    assert.ok(warns.length, 'warned for ' + bad);
    assert.equal(clock(graph(D)), seed);
  }
  /* valid JSON with a broken link: nothing live is touched */
  const st = memStore(), a = load(st); change(Object.assign(a, { chat: { threads: JSON.parse(JSON.stringify(a.D.chat.threads)) } })); a.D.persist.save();
  const blob = JSON.parse(st.m[KEY]); blob.nodes[blob.nodes.length - 1] = { o: { x: [999999] } }; st.m[KEY] = JSON.stringify(blob);
  const warns = [], { D, started } = load(st, { warns });
  assert.equal(started.restored, false); assert.ok(warns.some(w => /unreadable/.test(w)));
  assert.equal(clock(graph(D)), seed);
});

test('state from an older data shape or schema falls back to the seed, all parts together', () => {
  const st = memStore(), a = load(st); change(Object.assign(a, { chat: { threads: JSON.parse(JSON.stringify(a.D.chat.threads)) } })); a.D.persist.save();
  const good = st.m[KEY], seed = clock(graph(load(null).D));
  /* one part's seed changed (a module's data or code): nothing restores, so no part mixes saved and seed data */
  const blob = JSON.parse(good); blob.fp.onboard = 'older'; st.m[KEY] = JSON.stringify(blob);
  let warns = [], r = load(st, { warns });
  assert.equal(r.started.restored, false); assert.ok(warns.some(w => /older version \(onboard\)/.test(w)));
  assert.equal(clock(graph(r.D)), seed, 'core and every module stay on the seed');
  /* the core seed changed: attendance is not left derived from a restored core, or the reverse */
  st.m[KEY] = good; warns = [];
  r = load(st, { warns, before: o => { o.D.holidays.push({ date: '2026-11-30', title: 'New holiday', note: 'All offices closed' }); } });
  assert.equal(r.started.restored, false); assert.ok(warns.some(w => /older version \(core/.test(w)));
  assert.equal(r.D.run.stage, 'inputs'); assert.equal(r.D.att.log.filter(e => e.kind === 'correction').length, 0);
  /* an older schema */
  const old = JSON.parse(good); old.v = 0; st.m[KEY] = JSON.stringify(old); warns = [];
  r = load(st, { warns }); assert.equal(r.started.restored, false); assert.ok(warns.length);
  /* a namespace that is new since the save (not in the stored state) also means seed */
  st.m[KEY] = good; warns = [];
  r = load(st, { warns, before: o => { o.D.extra = { n: 1 }; o.D.persist.register('extra'); } });
  assert.equal(r.started.restored, false); assert.ok(warns.some(w => /extra/.test(w)));
});

test('storage that throws or is full never breaks the app', () => {
  const warns = [], throwing = { get: () => { throw new Error('SecurityError'); }, set: () => { throw new Error('QuotaExceededError'); }, remove: () => { throw new Error('SecurityError'); } };
  const { D, started } = load(throwing, { warns });
  assert.equal(started.restored, false);
  assert.ok(!D.decide('pooja', 'defer').error);
  assert.equal(D.persist.save(), false);
  assert.equal(D.persist.reset(), false);
  assert.ok(warns.length >= 2);
  /* a full store: reads work, writes fail; the app goes on with what it has */
  const st = memStore(), b = load(st); st.set = () => { throw new Error('QuotaExceededError'); };
  assert.ok(!b.D.decide('pooja', 'defer').error); assert.equal(b.D.persist.save(), false);
  assert.equal(b.D.decisions.pooja.choice, 'defer');
});

test('reset clears the saved state: the next load is the seed, and nothing saves until then', () => {
  const st = memStore(), a = load(st, { before: withChat }); change(a); a.D.persist.save();
  assert.ok(st.m[KEY]);
  assert.equal(a.D.persist.reset(), true);
  assert.equal(st.m[KEY], undefined);
  assert.equal(a.D.persist.save(), false, 'no save after reset');
  a.D.persist.schedule(); a.D.persist.flush(); assert.equal(st.m[KEY], undefined);
  const b = load(st, { before: withChat });
  assert.equal(b.started.restored, false);
  assert.equal(clock(graph(b.D)), clock(graph(load(null).D)));
  assert.equal(b.D.run.stage, 'inputs');
});

test('automatic saves skip an unchanged seed, so a load that reads nothing never overwrites saved changes', () => {
  /* fresh store: render's schedule writes nothing until something changes */
  const st = memStore(), a = load(st);
  a.D.persist.schedule(); assert.equal(st.m[KEY], undefined);
  assert.ok(!a.D.decide('kavya', 'hold', { note: 'Bank letter not in yet' }).error);
  a.D.persist.schedule(); assert.ok(st.m[KEY], 'a change is saved');
  const saved = st.m[KEY];
  /* a load whose storage reads empty once (Chromium does this on some file:// reloads) shows the seed and keeps the saved state */
  let blind = true; const flaky = Object.assign({}, st, { get: k => (blind ? (blind = false, null) : st.get(k)) });
  const b = load(flaky);
  assert.equal(b.started.restored, false); assert.equal(b.D.decisions.kavya, undefined);
  b.D.persist.schedule(); b.D.persist.flush();
  assert.equal(st.m[KEY], saved, 'still the saved changes');
  assert.equal(load(st).D.decisions.kavya.choice, 'hold');
});

test('a namespace registered after start restores, and its links into core point at the live objects', () => {
  const EXTRA = "(function(){ var D = window.NayaData; D.extra = { notes: [], fav: D.person.kavya, decision: null }; D.persist.register('extra'); })();";
  const st = memStore(), a = load(st, { before: o => run(o.w, EXTRA) });
  assert.ok(!a.D.decide('kavya', 'hold', { note: 'Bank letter not in yet' }).error);
  a.D.applyJob(a.D.person.kavya, { position: 'Team lead', effective: a.D.today }, 'Aarav Rao');
  a.D.extra.notes.push('Checked with the bank'); a.D.extra.decision = a.D.decisions.kavya;
  a.D.persist.save();
  /* the next load starts before the extra file has run */
  const b = load(st);
  assert.equal(b.started.restored, true);
  assert.equal(b.D.extra, undefined);
  b.D.persist.save(); /* a save before the namespace registers keeps its saved part */
  run(b.w, EXTRA);
  const D = b.D;
  assert.deepEqual(J(D.extra.notes), ['Checked with the bank']);
  assert.equal(D.extra.fav, D.person.kavya); assert.equal(D.person.kavya.position, 'Team lead');
  assert.equal(D.extra.decision, D.decisions.kavya);
  /* and it saves and restores again with everything else */
  D.persist.save();
  const c = load(st, { before: o => run(o.w, EXTRA) });
  assert.equal(c.started.restored, true); assert.equal(c.D.extra.decision, c.D.decisions.kavya);
});

test('data the shell keeps outside NayaData (chat) restores through get and set', () => {
  const st = memStore(), a = load(st, { before: withChat });
  a.chat.threads.unshift({ id: 'tnx', title: 'Who is on leave?', when: '6:30 pm', tag: 'people', ctx: 'today', msgs: [{ who: 'me', text: 'Who is on leave this week?' }] });
  a.chat.chatId = 'tnx'; a.D.persist.save();
  const b = load(st, { before: withChat });
  assert.equal(b.chat.chatId, 'tnx'); assert.equal(b.chat.threads[0].title, 'Who is on leave?');
  assert.equal(b.chat.threads.length, 4);
});
