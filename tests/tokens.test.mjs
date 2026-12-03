// The lock on app/tokens.css. "Locked" is a fact a test can check, not a note in a document.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { root, parse, usage, lockOf, indexBlock, indexHtml } from '../scripts/tokens.mjs';

const tokens = parse(), u = usage(tokens);
const css = f => fs.readFileSync(path.join(root, 'app', f), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
const SHEETS = ['base.css', 'components.css', 'app.css'].concat(fs.readdirSync(path.join(root, 'app/modules')).filter(f => f.endsWith('.css')).map(f => 'modules/' + f));

test('tokens.css matches the lock file (a change needs the owner, then npm run tokens:lock)', () => {
  const lock = JSON.parse(fs.readFileSync(path.join(root, 'tests/tokens.lock.json'), 'utf8')), now = lockOf(tokens);
  const added = now.names.filter(n => !lock.names.includes(n)), removed = lock.names.filter(n => !now.names.includes(n));
  assert.deepEqual({ added, removed }, { added: [], removed: [] });
  assert.equal(now.sha256, lock.sha256, 'a token value changed');
});

test('every var() the app and library use is a token or a local knob', () => {
  assert.deepEqual(u.undefined, []);
});

test('foundations.html lists every token and is in step with tokens.css', () => {
  assert.equal(indexBlock().trim(), indexHtml(tokens, u.unused).trim(), 'run npm run tokens:index');
});

test('no colour literals outside tokens.css', () => {
  for (const f of SHEETS) {
    const s = css(f);
    assert.deepEqual(s.match(/#[0-9a-fA-F]{3,8}\b/g) || [], [], f + ' has hex colours');
    assert.deepEqual(s.match(/\b(rgba?|hsla?)\(/g) || [], [], f + ' has rgb or hsl colours');
  }
});

test('layers use --z-* roles (z-index:-1 inside a component is the one exception)', () => {
  for (const f of SHEETS) assert.deepEqual((css(f).match(/z-index\s*:\s*[^;}]+/g) || []).filter(z => !/var\(--z-/.test(z) && !/:\s*-1$/.test(z)), [], f);
});

test('font sizes come from the type scale (em sizes relative to the parent are allowed)', () => {
  for (const f of SHEETS) assert.deepEqual(css(f).match(/font-size\s*:\s*[\d.]+(px|rem)/g) || [], [], f);
});

test('no shadow or duration literals: elevation and motion come from tokens (looping spinners and skeletons keep their own cycle time)', () => {
  for (const f of SHEETS) {
    const s = css(f);
    assert.deepEqual((s.match(/box-shadow\s*:[^;}]+/g) || []).filter(x => /\d+px[^;}]*\d+px[^;}]*\d+px/.test(x.replace(/var\([^)]*\)/g, '')) && !/inset/.test(x) && !/var\(--/.test(x)), [], f + ' has a raw shadow');
    assert.deepEqual((s.match(/(transition|animation)[a-z-]*\s*:[^;}]+/g) || []).filter(x => !/infinite/.test(x) && /(^|[\s,])\d*\.?\d+m?s\b/.test(x.replace(/var\([^)]*\)/g, ''))), [], f + ' has a raw duration');
  }
});
