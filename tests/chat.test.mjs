import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

/* Chat (D.talk in app/modules/chat.data.js): people talking to people. Only the people in a conversation can read it,
   whatever their role; every refusal comes back as { error }; unread counts and saved state follow the messages. */
const FILES = ['app/data.js', 'app/modules/chat.data.js'];
const SRC = FILES.map(f => readFileSync(new URL('../' + f, import.meta.url), 'utf8'));
const memStore = () => { const m = {}; return { m, get: k => (k in m ? m[k] : null), set: (k, v) => { m[k] = v; }, remove: k => { delete m[k]; } }; };
const load = (store, start) => { const w = {}; if (store) w.NayaStore = store; SRC.forEach(s => vm.runInNewContext(s, { window: w })); if (start) w.NayaData.persist.start(); return w.NayaData; };

test('the seed only names people on the list and every conversation has two or more of them', () => {
  const D = load(), X = D.talk;
  assert.ok(X.all().length >= 8);
  X.all().forEach(c => {
    assert.ok(c.members.length >= 2, c.id);
    c.members.forEach(id => assert.ok(D.person[id], id));
    c.msgs.forEach(m => { assert.ok(c.members.includes(m.by), c.id + ' ' + m.by); assert.match(m.at, /^2026-\d\d-\d\dT\d\d:\d\d$/); });
    assert.deepEqual(c.msgs.map(m => m.at), c.msgs.map(m => m.at).slice().sort(), c.id + ' in time order');
    if (c.kind === 'dm') assert.equal(c.members.length, 2); else assert.ok(c.name);
  });
});

test('a person sees only their own conversations, HR included', () => {
  const D = load(), X = D.talk;
  for (const pid of ['aarav', 'rahul', 'pooja', 'kavya']) {
    const mine = X.listFor(pid);
    mine.forEach(c => assert.ok(c.members.includes(pid)));
    X.all().filter(c => !c.members.includes(pid)).forEach(c => {
      assert.equal(X.open(c.id, pid), null, pid + ' cannot open ' + c.id);
      assert.ok(X.read(c.id, pid).error);
      assert.ok(X.send(c.id, 'hello', pid).error);
      assert.equal(c.msgs.filter(m => m.text === 'hello').length, 0);
    });
  }
  /* HR admin Aarav is not in the Rahul and Pooja conversation, and search does not reach into it */
  assert.equal(D.persona, 'hr');
  assert.equal(X.open('c5'), null);
  assert.equal(X.listFor(null, 'EXP-221').length, 0);
  assert.equal(X.listFor('pooja', 'EXP-221').length, 1);
});

test('the list is newest first and follows the persona', () => {
  const D = load(), X = D.talk;
  assert.deepEqual([...X.listFor().map(c => c.id)], ['c1', 'c2', 'c6', 'c3', 'c4', 'c7']);
  assert.equal(X.titleOf(X.byId('c1')), 'Rohit Sen');
  assert.equal(X.titleOf(X.byId('c3')), 'November payroll');
  D.setPersona('employee');
  assert.equal(D.me.id, 'pooja');
  assert.deepEqual([...X.listFor().map(c => c.id)], ['c5', 'c8', 'c7']);
  assert.equal(X.titleOf(X.byId('c7')), 'Aarav Rao');
  assert.match(X.lastLine(X.byId('c5')), /^You: /);
  assert.match(X.lastLine(X.byId('c8')), /^Rahul: /);
});

test('unread counts messages from others after what you saw, and reading clears them', () => {
  const D = load(), X = D.talk;
  assert.equal(X.unread('aarav'), 2); assert.equal(X.unread('rahul'), 2); assert.equal(X.unread('pooja'), 1); assert.equal(X.unread('neha'), 1);
  assert.equal(X.unreadOf(X.byId('c2'), 'aarav'), 1);
  assert.ok(X.read('c2').ok);
  assert.equal(X.unread('aarav'), 1);
  assert.equal(X.unreadOf(X.byId('c2'), 'kavya'), 0, 'your own messages are never unread');
});

test('sending adds the message, marks it read for the sender and unread for the others', () => {
  const D = load(), X = D.talk, c = X.byId('c6'), n = c.msgs.length;
  const r = X.send('c6', '  Thanks, Rahul.  ', null, '2026-11-23T10:00');
  assert.ok(r.ok); assert.equal(r.msg.text, 'Thanks, Rahul.'); assert.equal(r.msg.by, 'aarav');
  assert.equal(c.msgs.length, n + 1);
  assert.equal(X.unreadOf(c, 'aarav'), 0); assert.equal(X.unreadOf(c, 'rahul'), 1);
  assert.equal(X.listFor()[0].id, 'c6', 'the conversation moves to the top');
  assert.match(X.lastLine(c), /^You: Thanks/);
  const ids = X.all().flatMap(x => x.msgs.map(m => m.id)); assert.equal(new Set(ids).size, ids.length, 'message ids stay unique');
  /* a clock that runs behind the last message never puts the new one before it */
  const early = X.send('c6', 'One more', null, '2026-11-01T08:00'); assert.ok(early.msg.at >= r.msg.at);
});

test('send refuses an empty message, a long one, a missing conversation and a stranger', () => {
  const D = load(), X = D.talk, n = X.byId('c1').msgs.length;
  assert.match(X.send('c1', '   ').error, /Write a message/);
  assert.match(X.send('c1', 'x'.repeat(X.MAX + 1)).error, /2,000/);
  assert.ok(X.send('c1', 'x'.repeat(X.MAX)).ok);
  assert.match(X.send('nope', 'hi').error, /no longer exists/);
  assert.match(X.send('c5', 'hi').error, /not in this conversation/);
  assert.equal(X.byId('c1').msgs.length, n + 1);
});

test('a direct message reuses the conversation that exists and makes one when there is none', () => {
  const D = load(), X = D.talk, before = X.all().length;
  assert.equal(X.dm('rohit').id, 'c1');
  assert.equal(X.all().length, before);
  const a = X.dm('neha'); assert.ok(a.ok); assert.equal(X.all().length, before + 1);
  assert.equal(X.dm('neha').id, a.id, 'asked twice, made once');
  assert.deepEqual([...X.byId(a.id).members], ['aarav', 'neha']);
  assert.equal(X.lastLine(X.byId(a.id)), 'No messages yet');
  assert.ok(X.dm('aarav').error); assert.ok(X.dm('nobody').error);
  assert.equal(X.open(a.id, 'rahul'), null);
});

test('a group needs a name and two other people', () => {
  const D = load(), X = D.talk;
  assert.match(X.group('', ['rohit', 'neha']).error, /name/);
  assert.match(X.group('Leads', ['rohit']).error, /at least two/);
  assert.match(X.group('Leads', ['rohit', 'rohit', 'aarav']).error, /at least two/, 'duplicates and yourself do not count');
  assert.match(X.group('x'.repeat(41), ['rohit', 'neha']).error, /40/);
  assert.match(X.group('november payroll', ['rohit', 'neha']).error, /already/);
  const g = X.group('Leads', ['rohit', 'neha', 'nobody']); assert.ok(g.ok);
  assert.deepEqual([...X.byId(g.id).members], ['aarav', 'rohit', 'neha']);
  assert.equal(X.subOf(X.byId(g.id)), '3 people');
  assert.ok(X.open(g.id, 'neha')); assert.equal(X.open(g.id, 'rahul'), null);
});

test('you can start a conversation with anyone but yourself', () => {
  const D = load(), X = D.talk;
  assert.equal(X.people().length, D.people.length - 1);
  assert.ok(!X.people().some(p => p.id === D.me.id));
  assert.ok(X.people(null, 'finance').length > 0);
  assert.equal(X.people(null, 'zzzz').length, 0);
});

test('times read as the demo day', () => {
  const D = load(), X = D.talk;
  assert.equal(X.time('2026-11-23T09:05'), '9:05 am'); assert.equal(X.time('2026-11-23T12:20'), '12:20 pm'); assert.equal(X.time('2026-11-23T00:07'), '12:07 am');
  assert.equal(X.day(D.today + 'T10:00'), 'Today'); assert.equal(X.day('2026-11-20T10:00'), 'Fri 20 Nov'); assert.equal(X.day('2025-12-31T10:00'), 'Wed 31 Dec 2025');
  assert.equal(X.when('2026-11-20T16:10'), 'Fri 20 Nov'); assert.equal(X.when(D.today + 'T16:10'), '4:10 pm');
  assert.match(X.now(new Date(2026, 0, 1, 7, 3)), new RegExp('^' + D.today + 'T07:03$'));
});

test('messages, new conversations and read marks survive a reload', () => {
  const store = memStore();
  let D = load(store, true), X = D.talk;
  X.send('c1', 'Locked. Summary is on its way.', null, '2026-11-23T10:30'); X.read('c2');
  const g = X.group('Leads', ['rohit', 'neha']), d = X.dm('neha'); X.send(d.id, 'Hello Neha', null, '2026-11-23T10:31');
  D.persist.save();
  D = load(store, true); X = D.talk;
  assert.equal(X.byId('c1').msgs.slice(-1)[0].text, 'Locked. Summary is on its way.');
  assert.equal(X.unread('aarav'), 0);
  assert.equal(X.byId(g.id).name, 'Leads');
  assert.equal(X.byId(d.id).msgs[0].text, 'Hello Neha');
  const again = X.send('c1', 'One more', null, '2026-11-23T10:40'), ids = X.all().flatMap(c => c.msgs.map(m => m.id));
  assert.ok(again.ok); assert.equal(new Set(ids).size, ids.length, 'ids keep counting after a restore');
  assert.notEqual(X.dm('leela').id, d.id);
});
