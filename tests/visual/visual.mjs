// Visual regression for app/: renders every route in the key appearance combos and diffs against goldens.
//   npm run visual            compare against tests/visual/golden (fails on any changed screen)
//   npm run visual -- --update  write new goldens (only after you have looked at the diffs)
// Diffs and actual renders go to tests/visual/out (git-ignored).
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { PNG } from 'pngjs';
import pixelmatch from 'pixelmatch';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '../..');
const require = createRequire(import.meta.url);
let playwright;
try { playwright = require('playwright'); } catch { playwright = require(path.join(execSync('npm root -g').toString().trim(), 'playwright')); }

const UPDATE = process.argv.includes('--update');
const ONLY = (process.argv.find(a => a.startsWith('--only=')) || '').slice(7);
const GOLD = path.join(here, 'golden'), OUT = path.join(here, 'out');
const ROUTES = ['today', 'tasks', 'task-kavya', 'calendar', 'chat', 'people', 'person-pooja', 'payroll', 'timeoff', 'reports', 'settings'];
const COMBOS = [
  { look: 'glass', mode: 'light', w: 1440 },
  { look: 'glass', mode: 'dark', w: 1440 },
  { look: 'glass', mode: 'light', w: 390 },
  { look: 'flat', mode: 'light', w: 1440 },
];
const url = pathToFileURL(path.join(root, 'app/index.html')).href;

fs.mkdirSync(GOLD, { recursive: true }); fs.rmSync(OUT, { recursive: true, force: true }); fs.mkdirSync(OUT, { recursive: true });
const browser = await playwright.chromium.launch();
let changed = 0, added = 0, same = 0;
for (const c of COMBOS) {
  const ctx = await browser.newContext({ viewport: { width: c.w, height: c.w === 390 ? 844 : 900 }, deviceScaleFactor: 1, reducedMotion: 'reduce', timezoneId: 'Asia/Kolkata' });
  const page = await ctx.newPage();
  await page.clock.setFixedTime(new Date('2026-11-23T18:30:00+05:30'));
  await page.addInitScript(([look, mode]) => { try { localStorage.clear(); } catch (e) { /* file: */ }
    document.addEventListener('DOMContentLoaded', () => { const h = document.documentElement; h.dataset.look = look; h.dataset.mode = mode; h.dataset.theme = 'blue'; }); }, [c.look, c.mode]);
  for (const r of ROUTES) {
    const name = `${c.look}-${c.mode}-${c.w}-${r}.png`;
    if (ONLY && !name.includes(ONLY)) continue;
    await page.goto(url + '#' + r); await page.reload();
    await page.evaluate(([look, mode]) => { const h = document.documentElement; h.dataset.look = look; h.dataset.mode = mode; h.dataset.theme = 'blue'; }, [c.look, c.mode]);
    await page.addStyleTag({ content: '*,*::before,*::after{transition:none!important;animation:none!important;caret-color:transparent!important}' });
    await page.evaluate(() => Promise.all([...document.images].map(i => { i.loading = 'eager'; return i.complete ? 0 : new Promise(r => { i.onload = i.onerror = r; }); })));
    await page.waitForTimeout(150);
    const buf = await page.screenshot();
    const gold = path.join(GOLD, name);
    if (UPDATE || !fs.existsSync(gold)) { fs.writeFileSync(gold, buf); added++; continue; }
    const a = PNG.sync.read(fs.readFileSync(gold)), b = PNG.sync.read(buf);
    if (a.width !== b.width || a.height !== b.height) { changed++; fs.writeFileSync(path.join(OUT, name), buf); console.log('size  ' + name); continue; }
    const diff = new PNG({ width: a.width, height: a.height });
    const n = pixelmatch(a.data, b.data, diff.data, a.width, a.height, { threshold: 0.1 });
    if (n > 0) { changed++; fs.writeFileSync(path.join(OUT, name), buf); fs.writeFileSync(path.join(OUT, name.replace('.png', '.diff.png')), PNG.sync.write(diff)); console.log(`diff  ${name}  ${n}px`); }
    else same++;
  }
  await ctx.close();
}
await browser.close();
console.log(`${same} same, ${changed} changed, ${added} written`);
if (changed && !UPDATE) process.exit(1);
