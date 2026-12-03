// Token tooling for app/tokens.css. No build step: this only keeps the reference page and the lock file honest.
//   node scripts/tokens.mjs index   rewrite the "Every token" table in app/foundations.html
//   node scripts/tokens.mjs lock    rewrite tests/tokens.lock.json (only after the owner approved the change)
//   node scripts/tokens.mjs report  print unused, undefined and undocumented tokens
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

export const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const APP = path.join(root, 'app');
export const CONSUMERS = ['base.css', 'components.css', 'app.css', 'components.js', 'screens.js', 'appearance.js', 'library.html', 'index.html', 'flow.html', 'data.js', 'icons.js']
  .concat(fs.readdirSync(path.join(APP, 'modules')).map(f => 'modules/' + f));
/* names built at run time: NayaChart reads --chart-1..8, the 9-box reads --nbox-PERF-POT */
export const DYNAMIC = [/^--chart-[1-8]$/, /^--nbox-[1-3]-[1-3]$/];
const read = f => fs.readFileSync(path.join(APP, f), 'utf8');
const strip = s => s.replace(/\/\*[\s\S]*?\*\//g, '');

export function parse() {
  const css = strip(read('tokens.css'));
  const tokens = new Map();            // name -> { layer, decls: [[selector, value]] }
  let firstRoot = true, depth = 0, sel = '', buf = '', media = '';
  for (let i = 0; i < css.length; i++) {
    const ch = css[i];
    if (ch === '{') {
      const head = buf.trim(); buf = '';
      if (head.startsWith('@')) { media = head; depth++; continue; }
      sel = head; depth++; continue;
    }
    if (ch === '}') {
      if (sel) {
        const layer = sel === ':root' && firstRoot ? 'Primitive' : 'Role';
        for (const d of buf.split(';')) {
          const m = d.match(/^\s*(--[a-zA-Z0-9-]+)\s*:\s*([\s\S]+?)\s*$/);
          if (!m) continue;
          if (!tokens.has(m[1])) tokens.set(m[1], { layer, decls: [] });
          tokens.get(m[1]).decls.push([(media ? media + ' ' : '') + sel, m[2].replace(/\s+/g, ' ')]);
        }
        if (sel === ':root') firstRoot = false;
        sel = '';
      } else media = '';
      buf = ''; depth--; continue;
    }
    buf += ch;
  }
  return tokens;
}

export function usage(tokens) {
  const used = new Map(), local = new Set();
  for (const f of CONSUMERS) {
    const s = read(f);
    for (const m of s.matchAll(/var\(\s*(--[a-zA-Z0-9-]+)/g)) { if (!used.has(m[1])) used.set(m[1], new Set()); used.get(m[1]).add(f); }
    for (const m of s.matchAll(/(--[a-zA-Z0-9-]+)\s*:/g)) local.add(m[1]);
    for (const m of s.matchAll(/var\(\s*(--[a-zA-Z0-9-]+)\s*,/g)) if (!tokens.has(m[1])) local.add(m[1]);   // a component's own knob with a fallback
    for (const m of s.matchAll(/setProperty\(\s*['"](--[a-zA-Z0-9-]+)/g)) local.add(m[1]);
  }
  const inner = new Set();
  for (const t of tokens.values()) for (const [, v] of t.decls) for (const m of v.matchAll(/var\(\s*(--[a-zA-Z0-9-]+)/g)) inner.add(m[1]);
  const dyn = n => DYNAMIC.some(r => r.test(n));
  const unused = [...tokens.keys()].filter(n => !used.has(n) && !inner.has(n) && !dyn(n));
  const undefined_ = [...used.keys()].filter(n => !tokens.has(n) && !local.has(n) && !/-$/.test(n));
  return { used, unused, undefined: undefined_ };
}

export function lockOf(tokens) {
  const flat = [...tokens].map(([n, t]) => n + '=' + t.decls.map(d => d.join('>')).join('|')).join('\n');
  return { count: tokens.size, sha256: crypto.createHash('sha256').update(flat).digest('hex'), names: [...tokens.keys()] };
}

const FAMILY = [[/^--n-/, 'Neutral ramp'], [/^--c-/, 'Theme ramp'], [/^--(success|warning|danger|info)-(\d|d-)/, 'Status colours'], [/^--(cat|seq)-|^--chart-(good|warning|serious|critical)$|^--signal$/, 'Chart and signal colours'],
  [/^--(font|fs|lh|fw|track)/, 'Type'], [/^--s-\d/, 'Space'], [/^--r-/, 'Radius'], [/^--e-/, 'Elevation'], [/^--(dur|ease)/, 'Motion'], [/^--z-/, 'Layers'], [/^--(blur|rail-w|content-max)/, 'Material and layout'],
  [/^--(canvas|container|frost|feature|panel|card|surface|ring|rail|chip|ask|note)/, 'Surfaces'], [/^--(text|line|accent|action|on-|mark|focus|diff)/, 'Text, lines and accents'],
  [/^--(success|warning|danger|info|neutral)-/, 'Status roles'], [/^--ev-/, 'Calendar events'], [/^--chart-/, 'Chart roles'], [/^--(input|field|row|scrim|tooltip|skeleton)/, 'Controls and data'],
  [/^--(dnd|now|nbox)/, 'Drag and drop, time, 9-box']];
export const familyOf = n => (FAMILY.find(([r]) => r.test(n)) || [0, 'Other'])[1];

export function indexHtml(tokens, unused) {
  const fams = new Map();
  for (const [n, t] of tokens) { const f = familyOf(n); if (!fams.has(f)) fams.set(f, []); fams.get(f).push([n, t]); }
  let out = '';
  for (const [f, list] of fams) {
    out += '      <tbody>\n        <tr class="tok__fam"><th colspan="4" scope="colgroup">' + f + ' · ' + list.length + '</th></tr>\n';
    for (const [n, t] of list) out += '        <tr><th scope="row">' + n + '</th><td>' + t.layer + '</td><td data-v="' + n + '"></td><td>' + (unused.includes(n) ? 'Not used yet' : 'In use') + '</td></tr>\n';
    out += '      </tbody>\n';
  }
  return out;
}

const START = '<!-- tokens:index:start (generated by scripts/tokens.mjs index) -->', END = '<!-- tokens:index:end -->';
export function indexBlock() { const s = read('foundations.html'); const a = s.indexOf(START), b = s.indexOf(END); return a < 0 || b < 0 ? null : s.slice(a + START.length, b); }

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const cmd = process.argv[2], tokens = parse(), u = usage(tokens);
  if (cmd === 'index') {
    const p = path.join(APP, 'foundations.html'), s = fs.readFileSync(p, 'utf8'), a = s.indexOf(START), b = s.indexOf(END);
    if (a < 0 || b < 0) throw new Error('markers missing in foundations.html');
    fs.writeFileSync(p, s.slice(0, a + START.length) + '\n' + indexHtml(tokens, u.unused) + '      ' + s.slice(b));
    console.log('foundations.html: ' + tokens.size + ' tokens listed');
  } else if (cmd === 'lock') {
    fs.writeFileSync(path.join(root, 'tests/tokens.lock.json'), JSON.stringify(lockOf(tokens), null, 1) + '\n');
    console.log('tests/tokens.lock.json: ' + tokens.size + ' tokens');
  } else {
    console.log(tokens.size + ' tokens');
    console.log('unused (' + u.unused.length + '): ' + u.unused.join(' '));
    console.log('undefined (' + u.undefined.length + '): ' + u.undefined.join(' '));
    console.log('family "Other": ' + [...tokens.keys()].filter(n => familyOf(n) === 'Other').join(' '));
  }
}
