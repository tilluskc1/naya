import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

/* Ask Naya: the intent matcher, answers built from NayaData, and decisions made in chat */
const load = () => { const window = {}; vm.runInNewContext(readFileSync(new URL('../app/data.js', import.meta.url), 'utf8'), { window }); return window.NayaData; };
const inr = (n) => '₹' + new Intl.NumberFormat('en-IN').format(n);
const at = 'Mon 23 Nov, 6:32 pm';

test('intent matcher: loose keywords, not exact strings', () => {
  const D = load(), m = (q) => D.chat.match(q);
  const cases = [
    ['What blocks the run?', 'blockers'], ['what needs me today', 'blockers'], ['anything urgent on my to-do?', 'blockers'],
    ['What changes from October?', 'changes'], ['compare with last month', 'changes'],
    ['Kavya’s payslip', 'payslip'], ["why is Rohit's net lower", 'payslip'], ['show me pooja salary', 'payslip'],
    ['Who is on leave this week?', 'leave'], ['anyone on holiday?', 'leave'], ['What is Kavya’s leave balance?', 'balance'],
    ['remind Kavya', 'remind'], ['ask Kavya to fix her bank name', 'remind'], ['Remind Rohit about Pooja’s claim', 'remind'],
    ["hold Kavya's pay", 'hold'], ['please HOLD kavya pay', 'hold'], ['hold kavyas pay', 'hold'], ['pay Kavya as usual', 'pay'], ['Pay Arjun as present', 'pay'],
    ['release payroll', 'release'], ['approve the run', 'release'], ['pay everyone', 'release'], ['send out salaries now', 'release'],
    ['prepare the payroll draft', 'draft'], ['can you build the draft run', 'draft'],
    ['export all payslips', 'export'], ['download payslips as pdf', 'export'],
    ['Who still needs to approve?', 'approvals'], ['Why is Kavya blocked?', 'why'],
    ['what is the meaning of life', 'unknown'], ['book me a cab', 'unknown']
  ];
  for (const [q, want] of cases) assert.equal(m(q).intent, want, q);
  assert.equal(m("hold Kavya's pay").person, 'kavya');
  assert.equal(m('Remind Rohit about Pooja’s claim').person, 'pooja', 'the person the item is about');
});

test('finding 8: a reminder needs a reminding verb; negated holds never draft a hold', () => {
  const D = load(), m = (q) => D.chat.match(q);
  for (const q of ['Tell me about Harsh', 'message about Kavya', 'tell Kavya something']) assert.notEqual(m(q).intent, 'remind', q);
  for (const q of ['nudge Harsh about Form 124', 'chase Kavya', 'ping Harsh', 'follow up with Kavya', 'ask Kavya for a bank letter']) assert.equal(m(q).intent, 'remind', q);
  for (const q of ["Don't hold Kavya's pay", 'do not hold Kavya', 'Hold off on Kavya', 'never hold Kavya’s pay']) {
    assert.equal(m(q).intent, 'nohold', q);
    const a = D.chat.reply(q); assert.equal(a.card, undefined, q); assert.match(a.text, /not on hold/, q);
  }
  D.decide('kavya', 'hold', { at, note: 'fraud check' });
  assert.equal(m("Don't hold Kavya's pay").intent, 'pay', 'held: the pay card, which needs a reason');
  const p = D.chat.reply("Don't hold Kavya's pay");
  assert.equal(p.card.option, 'pay'); assert.equal(p.card.need, 'reason'); assert.match(p.card.consequence, /^This lifts the hold on Kavya’s pay\./);
  assert.match(p.card.affects, /\{run\}/, 'the run version is filled in when the card is shown');
});

test('answers carry figures read from NayaData at answer time, with sources', () => {
  const D = load();
  const nov = D.payTotals('2026-11'), oct = D.payTotals('2026-10');
  const ch = D.chat.reply('what changed from October');
  assert.ok(ch.text.includes(inr(nov.net)) && ch.text.includes(inr(oct.net)), ch.text);
  assert.ok(ch.sources.some((s) => s.go === 'payroll/runs') && ch.sources.some((s) => s.go.indexOf('reports/') === 0));
  const b = D.chat.reply('what blocks the run');
  assert.ok(b.text.startsWith(D.counts().blocking + ' people need a decision'), b.text);
  assert.deepEqual(b.sources.filter((s) => s.go.indexOf('task-') === 0).map((s) => s.go).sort(), D.blockingTasks().map((t) => 'task-' + t.id).sort());
  const k = D.chat.reply('Kavya’s payslip'), s = D.payOf(D.person.kavya);
  assert.ok(k.text.includes(inr(s.net)) && k.text.includes(inr(s.gross)), k.text);
  assert.ok(k.sources.some((x) => x.go === 'person-kavya'));
  D.person.kavya.salary.special += 1000; D.recompute(); /* the next answer follows the record, nothing is cached */
  assert.ok(D.chat.reply('Kavya’s payslip').text.includes(inr(D.payOf(D.person.kavya).net)));
  const lv = D.chat.reply('who is on leave this week');
  assert.ok(lv.sources.some((x) => x.go === 'timeoff/requests'));
  for (const r of D.timeoff.requests.filter((r) => r.status !== 'Denied' && r.status !== 'Canceled' && r.start <= '2026-11-29' && r.end >= '2026-11-23')) assert.ok(lv.text.includes(D.person[r.person].name), r.person);
});

test('a decision made in chat changes the run counts, and undo reverses it', () => {
  const D = load();
  assert.equal(D.counts().blocking, 4);
  const a = D.chat.reply("hold Kavya's pay");
  assert.equal(a.card.type, 'action'); assert.equal(a.card.pay, true); assert.equal(a.card.need, 'reason');
  assert.equal(D.chat.commit(a.card, { reason: ' ' }).error, 'reason', 'holding pay needs a reason');
  assert.equal(D.counts().blocking, 4);
  assert.equal(D.chat.commit(a.card, { reason: 'Bank letter not received', at }).prev, null);
  assert.deepEqual(JSON.parse(JSON.stringify(D.counts())), { people: 72, notReady: 3, ready: 69, todo: 6, blocking: 3 });
  assert.equal(D.payStatusOf(D.person.kavya, D.notReadyIds()), 'On hold');
  assert.equal(D.decisionOf('kavya').note, 'Bank letter not received');
  assert.equal(D.taskStatus(D.task.kavya).word, 'On hold');
  assert.match(D.chat.reply("hold Kavya's pay").text, /^Already decided: on hold/);
  D.chat.undo(a.card);
  assert.equal(D.counts().blocking, 4); assert.equal(D.decisionOf('kavya'), null);
  const p = D.chat.reply('pay Kavya as usual');
  D.chat.commit(p.card, { reason: 'Same person, PAN checked' });
  assert.equal(D.counts().blocking, 3); assert.equal(D.taskStatus(D.task.kavya).word, 'Paying as usual');
});

test('a reminder from chat is the task’s ask option: it waits on Kavya and still blocks', () => {
  const D = load(), a = D.chat.reply('ask Kavya to fix her bank name');
  assert.equal(a.card.option, 'ask'); assert.equal(a.card.confirm, 'Send reminder to Kavya');
  assert.match(a.card.draft, /K MENON/); assert.match(a.card.draft, /KAVYA R MENON/);
  D.chat.commit(a.card, { text: 'Hi Kavya, please send a bank letter.' });
  assert.equal(D.taskStatus(D.task.kavya).word, 'Waiting on Kavya');
  assert.equal(D.decisionOf('kavya').note, 'Hi Kavya, please send a bank letter.');
  assert.equal(D.counts().blocking, 4, 'a reminder does not unblock the run');
  D.chat.undo(a.card); assert.equal(D.decisionOf('kavya'), null);
});

test('Naya never releases pay and is honest when it has no records', () => {
  const D = load();
  for (const q of ['release payroll', 'approve the run', 'pay everyone']) {
    const r = D.chat.reply(q);
    assert.equal(r.card.type, 'fail'); assert.equal(r.card.kind, 'scope');
    assert.ok(r.card.notDone.some((x) => /Rohit Sen, Finance/.test(x)));
    assert.equal(r.card.notDone.length, D.blockingTasks().length + 3);
  }
  const u = D.chat.reply('what is the meaning of life');
  assert.equal(u.sources.length, 0); assert.equal(u.follow.length, 3); assert.equal(u.card.handTo, 'Neha Kulkarni (HR)');
  for (const f of u.follow) assert.notEqual(D.chat.match(f).intent, 'unknown', f);
  const x = D.chat.reply('export all payslips');
  assert.equal(x.card.kind, 'retry'); assert.ok(x.card.retryDone);
});

test('starter prompts all have scripted answers, and a locked run is not changed from chat', () => {
  const D = load();
  for (const ctx of [undefined, 'today', 'task-kavya', 'task-pooja', 'task-checkouts', 'task-december']) {
    const s = D.chat.starters(ctx);
    assert.equal(s.prompts.length, 4, String(ctx));
    for (const q of s.prompts) assert.notEqual(D.chat.match(q).intent, 'unknown', q);
  }
  assert.equal(D.chat.starters('task-kavya').title, 'Ask about Kavya Menon');
  D.decide('kavya', 'pay', { at }); D.decide('pooja', 'defer', { at }); D.decide('checkouts', 'present', { at }); D.decide('checkouts-sneha', 'present', { at });
  D.lockRun({ at });
  const h = D.chat.reply("hold Kavya's pay");
  assert.equal(h.card, undefined); assert.match(h.text, /locked/);
});
