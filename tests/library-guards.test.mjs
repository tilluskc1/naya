// Pure guards in app/components.js: the one link rule and @mention matching. Loads with only window = {}.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const w = {}; vm.runInNewContext(readFileSync(new URL('../app/components.js', import.meta.url), 'utf8'), { window: w });
const H = w.NayaUI.safeHref, M = (t, n) => JSON.parse(JSON.stringify(w.NayaComments.mentions(t, n)));

test('safeHref keeps web, mail, phone, hash and relative links', () => {
  for (const u of ['https://a.com/x?y=1', 'http://a.com', 'mailto:a@b.c', 'tel:+911234', '#task-kavya', '#', '/people', './a', '../a', 'index.html#payroll', 'people/kavya'])
    assert.equal(H(u), u, u);
});
test('safeHref turns everything else into #', () => {
  for (const u of ['javascript:alert(1)', ' JaVaScRiPt:alert(1)', 'java\tscript:alert(1)', 'data:text/html,x', 'vbscript:x', '//evil.com', '\\\\evil.com', '/\\evil.com', 'https:evil.com', 'https:///x', 'file:///etc/passwd', 'a:b', '', null, undefined])
    assert.equal(H(u), '#', String(u));
});
test('safeHref absolute mode rejects relative links', () => {
  assert.equal(H('/people', { absolute: true }), '#');
  assert.equal(H('https://a.com', { absolute: true }), 'https://a.com');
});
test('editor links use the same rule', () => {
  assert.equal(w.NayaEditor.sanitize('<a href="tel:+911234">t</a>'), '<a href="tel:+911234">t</a>');
  assert.equal(w.NayaEditor.sanitize('<a href="/relative">t</a>'), 't');
  assert.equal(w.NayaEditor.sanitize('<a href="javascript:alert(1)">t</a>'), 't');
});
test('mentions: one pass, longest name first, word boundaries', () => {
  const names = ['Ravi', 'Ravi Kumar', 'Asha Rao'];
  assert.deepEqual(M('hi @Ravi Kumar ok', names), [{ name: 'Ravi Kumar', at: 3 }]);
  assert.deepEqual(M('@Ravi and @Asha Rao', names).map(x => x.name), ['Ravi', 'Asha Rao']);
  assert.deepEqual(M('@Ravix', names), []);
  assert.deepEqual(M('mail a@Ravi.com', names), []);
  assert.deepEqual(M('@Ravi, @Ravi', names).length, 2);
  assert.deepEqual(M('@Ravi Kumarx', names).map(x => x.name), ['Ravi']);
  assert.deepEqual(M('x', []), []);
  assert.deepEqual(M('@O.Brien (a)', ['O.Brien (a)']).length, 1);
});
