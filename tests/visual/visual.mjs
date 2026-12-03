// Visual regression for app/: renders every route in the key appearance combos and diffs against goldens.
// The component catalog and the token reference are checked section by section against pixel hashes in
// golden/pages.json (full-page PNGs would add 30 MB); a changed section is written to out/ so you can look at it.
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
import crypto from 'node:crypto';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '../..');
const require = createRequire(import.meta.url);
let playwright;
try { playwright = require('playwright'); } catch { playwright = require(path.join(execSync('npm root -g').toString().trim(), 'playwright')); }

const UPDATE = process.argv.includes('--update');
const ONLY = (process.argv.find(a => a.startsWith('--only=')) || '').slice(7);
const GOLD = path.join(here, 'golden'), OUT = path.join(here, 'out');
const ROUTES = ['today', 'tasks', 'task-kavya', 'calendar', 'chat', 'people', 'person-pooja', 'payroll', 'timeoff', 'reports', 'settings'];
/* the other HR areas (app/modules): one hash per screen in golden/pages.json instead of a PNG each */
const AREAS = ['performance', 'performance-reviews', 'performance-goals', 'performance-ones', 'performance-calibration', 'performance-review-kavya',
  'hiring', 'hiring-jobs', 'hiring-interviews', 'hiring-job-j101', 'hiring-candidate-ishaan-verma', 'onboarding', 'onboarding-offboarding', 'onboarding-plan-kavya', 'onboarding-exit-gaurav-shah', 'documents', 'documents-signatures', 'documents-requests',
  'documents-templates', 'documents-policies', 'documents-doc-d529', 'attendance', 'attendance-timesheets', 'attendance-regularisation', 'attendance-shifts',
  'attendance-reports', 'attendance-policy', 'me', 'me-pay', 'me-timeoff', 'me-attendance', 'me-growth', 'me-documents', 'me-profile'];
const COMBOS = [
  { look: 'glass', mode: 'light', w: 1440 },
  { look: 'glass', mode: 'dark', w: 1440 },
  { look: 'glass', mode: 'light', w: 390 },
  { look: 'flat', mode: 'light', w: 1440 },
];
const url = pathToFileURL(path.join(root, 'app/index.html')).href;
/* the design system's own pages: a change to a component or a token shows up here even when no screen uses it yet */
const PAGES = ['library', 'foundations'];

fs.mkdirSync(GOLD, { recursive: true }); fs.rmSync(OUT, { recursive: true, force: true }); fs.mkdirSync(OUT, { recursive: true });
const browser = await playwright.chromium.launch();
let changed = 0, added = 0, same = 0;
const HASHES = path.join(GOLD, 'pages.json');
const known = fs.existsSync(HASHES) ? JSON.parse(fs.readFileSync(HASHES, 'utf8')) : {}, seen = {};
for (const c of COMBOS) {
  const ctx = await browser.newContext({ viewport: { width: c.w, height: c.w === 390 ? 844 : 900 }, deviceScaleFactor: 1, reducedMotion: 'reduce', timezoneId: 'Asia/Kolkata' });
  const page = await ctx.newPage();
  await page.clock.setFixedTime(new Date('2026-11-23T18:30:00+05:30'));
  await page.addInitScript(([look, mode]) => { try { localStorage.clear(); } catch (e) { /* file: */ }
    document.addEventListener('DOMContentLoaded', () => { const h = document.documentElement; h.dataset.look = look; h.dataset.mode = mode; h.dataset.theme = 'blue'; }); }, [c.look, c.mode]);
  for (const r of ROUTES.concat(AREAS, PAGES)) {
    const name = `${c.look}-${c.mode}-${c.w}-${r}.png`, whole = PAGES.includes(r);
    if (ONLY && !name.includes(ONLY)) continue;
    if (whole) await page.goto(pathToFileURL(path.join(root, 'app', r + '.html')).href); else { await page.goto(url + '#' + r); await page.reload(); }
    await page.evaluate(([look, mode]) => { const h = document.documentElement; h.dataset.look = look; h.dataset.mode = mode; h.dataset.theme = 'blue'; }, [c.look, c.mode]);
    await page.addStyleTag({ content: '*,*::before,*::after{transition:none!important;animation:none!important;caret-color:transparent!important}' });
    await page.evaluate(() => Promise.all([...document.images].map(i => { i.loading = 'eager'; return i.complete ? 0 : new Promise(r => { i.onload = i.onerror = r; }); })));
    await page.waitForTimeout(150);
    if (whole) {
      await page.waitForTimeout(600);
      const parts = page.locator('section');
      for (let i = 0, n = await parts.count(); i < n; i++) {
        const el = parts.nth(i), id = await el.evaluate(e => e.id || e.getAttribute('aria-labelledby') || '');
        if (!id) continue;
        const key = name.replace('.png', '') + '#' + id, shot = await el.screenshot(), png = PNG.sync.read(shot);
        const hash = crypto.createHash('sha256').update(png.width + 'x' + png.height).update(png.data).digest('hex').slice(0, 20);
        seen[key] = hash;
        if (UPDATE || !known[key]) added++;
        else if (known[key] !== hash) { changed++; fs.writeFileSync(path.join(OUT, key.replace('#', '--') + '.png'), shot); console.log('diff  ' + key); }
        else same++;
      }
      continue;
    }
    const buf = await page.screenshot();
    if (AREAS.includes(r)) {
      const key = name.replace('.png', ''), png = PNG.sync.read(buf);
      const hash = crypto.createHash('sha256').update(png.width + 'x' + png.height).update(png.data).digest('hex').slice(0, 20);
      seen[key] = hash;
      if (UPDATE || !known[key]) added++;
      else if (known[key] !== hash) { changed++; fs.writeFileSync(path.join(OUT, name), buf); console.log('diff  ' + name); }
      else same++;
      continue;
    }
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
if (!ONLY && (UPDATE || added)) fs.writeFileSync(HASHES, JSON.stringify(Object.assign({}, UPDATE ? {} : known, seen), null, 1) + '\n');
console.log(`${same} same, ${changed} changed, ${added} written`);
if (changed && !UPDATE) process.exit(1);
