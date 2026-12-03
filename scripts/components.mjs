// The lock on the component library (app/components.css + app/components.js).
//   node scripts/components.mjs lock    rewrite tests/components.lock.json (only after the owner approved the change)
//   node scripts/components.mjs report  print the current hashes and the version in the file headers
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

export const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const FILES = ['app/components.css', 'app/components.js'];
const LOCK = path.join(root, 'tests/components.lock.json');
const read = f => fs.readFileSync(path.join(root, f), 'utf8');

export function lockOf() {
  const files = {};
  for (const f of FILES) files[f] = crypto.createHash('sha256').update(read(f)).digest('hex');
  const v = (read(FILES[0]).match(/NAYA COMPONENT LIBRARY · (v[\d.]+)/) || [])[1] || '';
  /* the public names: every n- class the stylesheet defines and every Naya* name the script uses */
  const classes = [...new Set(read(FILES[0]).replace(/\/\*[\s\S]*?\*\//g, '').match(/\.n-[a-z0-9]+(?:(?:__|--|-)[a-z0-9]+)*/g) || [])].sort();
  const globals = [...new Set(read(FILES[1]).match(/\bNaya[A-Z][A-Za-z]+\b/g) || [])].sort();
  return { version: v, files, classes, globals };
}
export const readLock = () => JSON.parse(fs.readFileSync(LOCK, 'utf8'));

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const now = lockOf();
  if (process.argv[2] === 'lock') { fs.writeFileSync(LOCK, JSON.stringify(now, null, 1) + '\n'); console.log('locked ' + now.version + ': ' + now.classes.length + ' classes, ' + now.globals.length + ' globals'); }
  else console.log(now.version, now.files, now.classes.length + ' classes', now.globals.join(' '));
}
