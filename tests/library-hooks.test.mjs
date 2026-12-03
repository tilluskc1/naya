// Library gaps closed on 3 Dec 2026: pure markup helpers and guards that the module workarounds stay gone.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const read = (p) => readFileSync(new URL('../app/' + p, import.meta.url), 'utf8');
const W = {}; vm.runInNewContext(read('components.js'), { window: W });

test('esignBlock: waiting, signed and declined markup', () => {
  const w = W.NayaUI.esignBlock({ id: 's1', name: 'Arjun Rao', label: 'Arjun Rao (you)', role: 'Operations lead', badge: ['Waiting for you', 'warning'], html: '<button data-esign="d">Sign</button>' });
  assert.match(w, /data-state="waiting"/);
  assert.match(w, /data-signer="Arjun Rao"/);
  assert.match(w, /aria-labelledby="s1"/);
  assert.match(w, /<b id="s1">Arjun Rao \(you\)<\/b>/);
  assert.match(w, /Sign here/);
  assert.match(w, /n-badge--warning">Waiting for you</);
  assert.match(w, /<button data-esign="d">Sign<\/button>/);
  const s = W.NayaUI.esignBlock({ id: 's2', name: 'Neha Kulkarni', state: 'signed', badge: ['Signed 20 Nov', 'success'] });
  assert.match(s, /n-doc__sig" aria-hidden="true">Neha Kulkarni</);
  assert.match(s, /<span class="sr">Signed by Neha Kulkarni<\/span>/);
  assert.match(W.NayaUI.esignBlock({ name: 'Karthik Ghosh', state: 'declined' }), /Not signed/);
});
test('esignBlock escapes names and roles', () => {
  const x = W.NayaUI.esignBlock({ id: 'x', name: '<img src=x>', role: '"r"' });
  assert.doesNotMatch(x, /<img/);
  assert.match(x, /&lt;img src=x&gt;/);
  assert.match(x, /&quot;r&quot;/);
});
test('.sr text stays inside its scroll container', () => {
  const sr = read('base.css').match(/\.sr\{[^}]*\}/)[0];
  assert.match(sr, /position:absolute/);
  assert.match(sr, /left:0/);
  const css = read('components.css');
  assert.match(css, /\.n-table-wrap\{position:relative/);
  assert.match(css, /\.n-tb__scroll\{position:relative/);
});
test('library has the wide dialog and the goal selection tint', () => {
  const css = read('components.css');
  assert.match(css, /\.n-dialog--wide\{width:min\(44rem/);
  assert.match(css, /\.n-goaltree \[role="treeitem"\]\[aria-selected="true"\] > \.n-goal\{background:var\(--row-selected\)\}/);
  assert.match(css, /\.n-rating\.is-na \.n-rating__scale\{opacity/);
  assert.doesNotMatch(css, /\.n-rating\.is-na \.n-rating__track\{opacity/);
});
test('module workarounds are gone', () => {
  for (const m of ['performance', 'onboarding', 'documents', 'attendance', 'hiring']) assert.doesNotMatch(read('modules/' + m + '.css'), /\.mod--[a-z]+\{display:contents\}/, m);
  const hcss = read('modules/hiring.css'), hjs = read('modules/hiring.js');
  assert.doesNotMatch(hcss, /\.n-btn:has\(\.sr\)/);
  assert.doesNotMatch(hcss + hjs, /hire-dlg--wide/);
  assert.match(hjs, /n-dialog--wide/);
  assert.doesNotMatch(hjs, /cloneNode/);
  assert.match(hjs, /confirmMove/);
  const pjs = read('modules/performance.js');
  assert.doesNotMatch(pjs, /MutationObserver/);
  assert.doesNotMatch(pjs, /nudgeback/);
  const ajs = read('modules/attendance.js');
  assert.doesNotMatch(ajs, /nudgelater|nudgeundo|heatview/);
  assert.doesNotMatch(read('modules/attendance.css'), /\.n-nudge \.n-agent-acts/);
  const ojs = read('modules/onboarding.js');
  assert.doesNotMatch(ojs, /jobreset/);
  assert.doesNotMatch(read('modules/onboarding.css'), /\.ob-again/);
});
