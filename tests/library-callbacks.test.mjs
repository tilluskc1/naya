// Callbacks and saved state in app/library.html (section #hooks), in a real browser.
// Needs Playwright with Chromium (local, or installed globally); without it the test is skipped.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const require = createRequire(import.meta.url);
function findPlaywright() {
  try { return require('playwright'); } catch (e) { /* not local */ }
  try { return require(path.join(execSync('npm root -g', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim(), 'playwright')); } catch (e) { return null; }
}
const pw = findPlaywright();
const page = pathToFileURL(path.join(path.dirname(fileURLToPath(import.meta.url)), '../app/library.html')).href;

test('library: callbacks and saved state', { skip: pw ? false : 'Playwright is not installed' }, async (t) => {
  let browser;
  try { browser = await pw.chromium.launch(); } catch (e) { t.skip('Chromium is not available'); return; }
  const p = await browser.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
  const errors = []; p.on('pageerror', (e) => errors.push(e.message));
  await p.goto(page);
  const log = () => p.locator('#hk-log').innerText();
  try {
    await t.test('nudge starts hidden and reports undo', async () => {
      assert.match(await p.locator('#hk-nudge').innerText(), /Hidden until tomorrow/);
      await p.click('#hk-nudge [data-na="undo"]');
      assert.match(await p.locator('#hk-nudge').innerText(), /3 missing check-outs/);
      assert.match(await log(), /n-nudge-change: state open/);
    });
    await t.test('dismissed action restores to its draft', async () => {
      await p.click('#hk-action [data-na="restore"]');
      assert.ok(await p.locator('#hk-action [data-na="confirm"]').count() > 0 || /Confirm and send reminder/.test(await p.locator('#hk-action').innerText()));
      assert.match(await log(), /n-action-change: state draft/);
    });
    await t.test('paused run resumes, cancelled run restarts', async () => {
      await p.click('#hk-run [data-na="resume"]');
      assert.match(await log(), /n-run-change: action resume/);
      const again = p.locator('#hk-run2 [data-na="restart"]');
      assert.equal((await again.innerText()).trim(), 'Prepare the draft again');
      await again.click();
      assert.equal(await p.locator('#hk-run2 [data-na="start"]').count(), 1);
    });
    await t.test('approval comments come back after a re-mount', async () => {
      await p.click('#hk-apr [data-na="comment"]');
      await p.fill('#hk-apr [data-na="note"]', 'Checked against the band.');
      await p.click('#hk-apr [data-na="post"]');
      assert.match(await log(), /n-approval-change: action comment/);
      await p.click('#hk-apr-again');
      assert.match(await p.locator('#hk-apr').innerText(), /Checked against the band\./);
    });
    await t.test('goals: at risk word, selected row and onSelect', async () => {
      assert.match(await p.locator('#hk-goals').innerText(), /At risk/);
      assert.equal(await p.locator('#hk-goals [data-g="pune"]').getAttribute('aria-selected'), 'true');
      await p.click('#hk-goals [data-g="audit"] .n-goal__main');
      assert.equal(await p.locator('#hk-goal-pick').innerText(), 'Showing Audit November overtime.');
      assert.equal(await p.locator('#hk-goals [data-g="audit"]').getAttribute('aria-selected'), 'true');
      assert.match(await log(), /n-goal-select/);
    });
    await t.test('checklist removes an item', async () => {
      const before = await p.locator('#hk-cl [data-cl-rm]').count();
      await p.click('#hk-cl [data-cl-rm] >> nth=0');
      assert.equal(await p.locator('#hk-cl [data-cl-rm]').count(), before - 1);
      assert.match(await log(), /n-checklist-change: remove/);
    });
    await t.test('board waits for a decision, then lands or goes back', async () => {
      const grab = '#hk-board [data-card="k2"] .n-board__grab';
      await p.focus(grab); await p.keyboard.press('Space'); await p.keyboard.press('ArrowRight'); await p.keyboard.press('Space');
      assert.equal(await p.locator('#hk-board-ask').isHidden(), false);
      assert.equal(await p.locator('#hk-board [data-card="k2"]').getAttribute('aria-busy'), 'true');
      await p.click('#hk-board-yes');
      assert.equal(await p.locator('#hk-board [data-card="k2"]').getAttribute('aria-busy'), null);
      assert.match(await log(), /n-board-move/);
      const grab3 = '#hk-board [data-card="k3"] .n-board__grab';
      await p.focus(grab3); await p.keyboard.press('Space'); await p.keyboard.press('ArrowRight'); await p.keyboard.press('Space');
      await p.click('#hk-board-no');
      const inInterview = await p.locator('#hk-board .n-board__col >> nth=1').locator('[data-card="k3"]').count();
      assert.equal(inInterview, 1);
    });
    await t.test('time grid keeps its week after a re-mount', async () => {
      await p.click('#hk-week [data-tg="next"]');
      const title = await p.locator('#hk-week .n-timegrid__head h3').innerText();
      assert.match(await log(), /n-timegrid-nav/);
      await p.click('#hk-week-again');
      assert.equal(await p.locator('#hk-week .n-timegrid__head h3').innerText(), title);
    });
    await t.test('table: a locked cell is plain text with a reason', async () => {
      const cells = p.locator('#hk-table tbody tr');
      const imran = cells.filter({ hasText: 'Imran Sheikh' });
      assert.equal(await imran.locator('[data-tedit]').count(), 0);
      assert.match(await imran.locator('.sr').innerText(), /Shift is locked: Imran is on earned leave/);
      assert.equal(await cells.filter({ hasText: 'Arjun Rao' }).locator('[data-tedit]').count(), 1);
    });
    await t.test('heat map words and table view', async () => {
      assert.equal(await p.locator('#hk-heat [aria-label="1 Dec: ' + (await p.evaluate(() => Math.round((0.7 + 13 / 100) * 100))) + '% of the shift"]').count(), 1);
      await p.click('#hk-heat [data-view] [data-v="table"]');
      assert.equal(await p.locator('#hk-heat table').count(), 1);
      assert.match(await p.locator('#hk-heat table').innerText(), /Share of shift/);
      assert.match(await log(), /n-chart-view: view table/);
    });
    await t.test('distribution uses the guideline words', async () => {
      await p.click('#hk-dist [data-view] [data-v="table"]');
      assert.match(await p.locator('#hk-dist').innerText(), /below guideline|at guideline/);
    });
    await t.test('e-sign reports the signer', async () => {
      await p.click('#hk-signs [data-esign]');
      await p.check('#hk-dlg-sign input[type="checkbox"]');
      await p.click('#hk-dlg-sign [data-esign-confirm]');
      assert.equal(await p.locator('#hk-signs .n-doc__sign >> nth=0').getAttribute('data-state'), 'signed');
      assert.match(await log(), /onSign: Arjun Rao, 23 Nov/);
      assert.match(await log(), /n-esign-sign: signer Arjun Rao/);
    });
    await t.test('wide dialog is wider than the standard one', async () => {
      await p.click('[data-open="hk-dlg-wide"]');
      const w = await p.locator('#hk-dlg-wide').evaluate((el) => el.getBoundingClientRect().width);
      const rem = await p.evaluate(() => parseFloat(getComputedStyle(document.documentElement).fontSize));
      assert.ok(w > 32 * rem && w <= 44 * rem + 1, 'width ' + w);
      await p.keyboard.press('Escape');
    });
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
});
