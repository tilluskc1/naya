// Tests for app/_wip/l3/part.js pure helpers. Move to tests/l3-parts.test.mjs (and the src path to components.js) when merged.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const load = () => { const w = {}; vm.runInNewContext(readFileSync(new URL('./part.js', import.meta.url), 'utf8'), { window: w }); return w; };
const W = load();
const S = W.NayaEditor.sanitize;

test('sanitize keeps the allowed set and maps b/i/div', () => {
  assert.equal(S('<p>Hi <b>there</b> <i>you</i></p>'), '<p>Hi <strong>there</strong> <em>you</em></p>');
  assert.equal(S('<div>One</div><div><br></div>'), '<p>One</p><p><br></p>');
  assert.equal(S('<ul><li>a</li><li>b</li></ul><ol><li>c</li></ol>'), '<ul><li>a</li><li>b</li></ul><ol><li>c</li></ol>');
});
test('sanitize drops scripts, handlers and unknown tags', () => {
  assert.equal(S('<p onclick="x()">a</p><script>alert(1)</script>'), '<p>a</p>');
  assert.equal(S('<img src=x onerror="alert(1)">ok'), 'ok');
  assert.equal(S('<span style="color:red">red</span>'), 'red');
  assert.equal(S('<style>p{}</style><iframe src="https://x"></iframe>t'), 't');
  assert.equal(S('<svg><script>alert(1)</script></svg>x'), 'x');
  assert.equal(S('<!-- c --><p>a</p>'), '<p>a</p>');
  assert.equal(S('<script>unclosed'), '');
});
test('sanitize allows only http(s) and mailto links', () => {
  assert.equal(S('<a href="https://naya.example/r/1" target="_blank">r</a>'), '<a href="https://naya.example/r/1">r</a>');
  assert.equal(S("<a href='mailto:hr@meridian.example'>m</a>"), '<a href="mailto:hr@meridian.example">m</a>');
  assert.equal(S('<a href="javascript:alert(1)">x</a>'), 'x');
  assert.equal(S('<a href="java&#x09;script:alert(1)">x</a>'), 'x');
  assert.equal(S('<a href="JaVaScRiPt&colon;alert(1)">x</a>'), 'x');
  assert.equal(S('<a href=" data:text/html,x">x</a>'), 'x');
  assert.equal(S('<a href="https://a.example/?q=1&amp;b=&quot;2">x</a>'), '<a href="https://a.example/?q=1&amp;b=&quot;2">x</a>');
});
test('sanitize escapes stray text and balances tags', () => {
  assert.equal(S('a < b & c > d'), 'a &lt; b &amp; c &gt; d');
  assert.equal(S('x &amp; y'), 'x &amp; y');
  assert.equal(S('<p><strong>open'), '<p><strong>open</strong></p>');
  assert.equal(S('</em>stray</p>'), 'stray');
  assert.equal(S('<strong><em>a</strong>b'), '<strong><em>a</em></strong>b');
  assert.equal(S('<img src="a>b">'), '');
});
test('word and character counts', () => {
  assert.equal(W.NayaEditor.count('  Led the  November\nrun ', 'words'), 4);
  assert.equal(W.NayaEditor.count('', 'words'), 0);
  assert.equal(W.NayaEditor.count('abc d', 'chars'), 5);
});
test('board place moves within and across columns', () => {
  const cols = [{ id: 'a', cards: [{ id: 1 }, { id: 2 }, { id: 3 }] }, { id: 'b', cards: [{ id: 4 }] }];
  let r = W.NayaBoard.place(cols, 1, 'b', 1);
  assert.deepEqual([r.from, r.fromIndex, r.to, r.index], [0, 0, 1, 1]);
  assert.deepEqual(cols.map(c => c.cards.map(x => x.id)), [[2, 3], [4, 1]]);
  W.NayaBoard.place(cols, 3, 0, 0);
  assert.deepEqual(cols[0].cards.map(x => x.id), [3, 2]);
  W.NayaBoard.place(cols, 2, 'b');
  assert.deepEqual(cols[1].cards.map(x => x.id), [4, 1, 2]);
  assert.equal(W.NayaBoard.place(cols, 99, 'b', 0), null);
  W.NayaBoard.place(cols, 4, 'b', 99);
  assert.deepEqual(cols[1].cards.map(x => x.id), [1, 2, 4]);
});
test('nine-box share per box', () => {
  const people = [{ perf: 3, pot: 3 }, { perf: 3, pot: 3 }, { perf: 2, pot: 2 }, { perf: 1, pot: 1 }];
  assert.deepEqual({ ...W.NayaNineBox.stats(people, '3-3') }, { n: 2, share: 50 });
  assert.deepEqual({ ...W.NayaNineBox.stats(people, '1-3') }, { n: 0, share: 0 });
  assert.equal(Object.keys(W.NayaNineBox.names).length, 9);
});
test('time ranges read like "Tue 24 Nov, 3:00 to 3:45 pm"', () => {
  const R = W.NayaTimeGrid.range;
  assert.equal(R('2026-11-24', '15:00', '15:45'), 'Tue 24 Nov, 3:00 to 3:45 pm');
  assert.equal(R('2026-11-25', '11:30', '12:15'), 'Wed 25 Nov, 11:30 am to 12:15 pm');
  assert.equal(R('2026-11-23', '09:00', '10:00'), 'Mon 23 Nov, 9:00 to 10:00 am');
  assert.equal(R('2026-11-23', '12:00', '12:30'), 'Mon 23 Nov, 12:00 to 12:30 pm');
});
test('overlapping events get lanes', () => {
  const L = W.NayaTimeGrid.lanes([{ start: '10:00', end: '11:00', t: 'a' }, { start: '10:30', end: '11:30', t: 'b' }, { start: '12:00', end: '12:30', t: 'c' }, { start: '10:15', end: '10:45', t: 'd' }]);
  const by = Object.fromEntries(L.map(x => [x.ev.t, [x.lane, x.lanes]]));
  assert.deepEqual(by.a, [0, 3]); assert.deepEqual(by.d, [1, 3]); assert.deepEqual(by.b, [2, 3]); assert.deepEqual(by.c, [0, 1]);
});
