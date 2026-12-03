// The lock on the component library. "Locked" is a fact a test can check, not a note in a document.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { root, lockOf, readLock } from '../scripts/components.mjs';

const now = lockOf(), lock = readLock();

test('no n- class or Naya global was added or removed (a change needs the owner, then npm run components:lock)', () => {
  assert.deepEqual(now.classes.filter(c => !lock.classes.includes(c)), [], 'classes added');
  assert.deepEqual(lock.classes.filter(c => !now.classes.includes(c)), [], 'classes removed');
  assert.deepEqual(now.globals, lock.globals, 'globals changed');
});

test('components.css and components.js match the lock file', () => {
  assert.equal(now.version, lock.version, 'version in the header');
  for (const f of Object.keys(lock.files)) assert.equal(now.files[f], lock.files[f], f + ' changed since the lock');
});

test('the catalog and the docs name the locked version', () => {
  for (const f of ['app/library.html', 'DESIGN.md', 'CLAUDE.md']) assert.ok(fs.readFileSync(path.join(root, f), 'utf8').includes(lock.version), f + ' does not mention ' + lock.version);
});
