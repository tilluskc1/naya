"""Build mocks/app-v9.js from src/js/app.js: Today v9 proposal.

Only the Today view, the page title area and the storage key change.
Run: python3 mocks/build-v9.py
"""
from pathlib import Path

root = Path(__file__).resolve().parent.parent
src = (root / 'src/js/app.js').read_text()


def swap(text, old, new):
    assert text.count(old) == 1, f'anchor not found once: {old[:60]}'
    return text.replace(old, new)


# 1. own storage key, so the mock never touches the live prototype's saved state
src = swap(src, "const KEY = 'naya-v8-locked';", "const KEY = 'naya-v9-mock';")

# 2. run stages in the title area instead of a greeting
src = swap(src, "today:['Hi, ' + me().first + '!', 'Here’s where November payroll stands.']",
           "today:['November payroll', '']")
src = swap(src, "$('#greet').innerHTML = `<h1 id=\"h1\" tabindex=\"-1\">${esc(h)}</h1><p>${esc(p)}</p>`;",
           "$('#greet').innerHTML = r.k === 'today' ? `<div class=\"v9-title\"><h1 id=\"h1\" tabindex=\"-1\">${esc(h)}</h1><span class=\"v9-cutoff\">${I('calendar', 'ic--sm')}Cutoff ${dShort(CLOCK.cutoff)} · ${rel(CLOCK.cutoff)}</span></div>${stageBar()}` : `<h1 id=\"h1\" tabindex=\"-1\">${esc(h)}</h1><p>${esc(p)}</p>`;")

STAGEBAR = r'''
/* v9: compact run stages for the title area */
function stageBar() {
  const cur = stageIndex(), subs = stageSubs();
  return `<ol class="stagebar" aria-label="Payroll run stages">${STAGES.map((s, i) =>
    `<li class="${i < cur ? 'done' : i === cur ? 'cur' : ''}"${i === cur ? ' aria-current="step"' : ''}><span class="sb-dot" aria-hidden="true">${i < cur ? I('check') : ''}</span>${esc(s[0])}${i === cur ? `<small class="sb-count">Stage ${cur + 1} of ${STAGES.length}</small>` : ''}</li>`).join('')}</ol>`;
}
'''
src = swap(src, "function stageBadge() {", STAGEBAR + "function stageBadge() {")

# 3. new Today composition
start = src.index('function vTodayB() {')
end = src.index('function costCard(t) {')
TODAY = r'''function vTodayB() {
  const t = totals(), a = nextAction(), crit = critOpen(), rev = openChecks('review'), open = [...crit, ...rev];
  const pct = t.gross / ORG.budget;
  const rc = EMP.map((e) => calc(e)), nReady = rc.filter((c) => c.ready).length;
  const nWait = rc.filter((c) => c.status[0] === 'Waiting for import').length, nDec = rc.filter((c) => c.status[0] === 'Needs decision').length;
  const others = runsList(t).split('<div class="prow">').slice(2).map((x) => '<div class="prow">' + x).join('');
  return `<div class="wgrid">
    <section class="card span2 v9-run" aria-labelledby="runT">
      <div class="hero__top"><h2 class="wtitle" id="runT" style="margin:0">${I('wallet', 'ic--sm')}Bank payout · ${dDay(CLOCK.payday)}</h2>${stageBadge()}</div>
      <div class="v9-cols">
        <div class="stack" style="gap:var(--s-4)">
          <div><p class="v9-amount num">${inr(t.payout)}</p><p class="t-sm t-muted">${plural(t.people - t.held, 'person', 'people')} · salary net plus reimbursements</p></div>
          <dl class="dl">
            <div><dt>Ready to pay</dt><dd>${nReady} of ${EMP.length}</dd></div>
            <div><dt>Waiting for the Pune import</dt><dd>${nWait}</dd></div>
            <div><dt>Need a decision</dt><dd>${nDec}</dd></div>
            <div><dt>Held</dt><dd>${t.held}</dd></div>
          </dl>
        </div>
        <div class="stack" style="gap:var(--s-4)">
          <dl class="dl">
            <div><dt>Gross pay</dt><dd>${inr(t.gross)}</dd></div>
            <div><dt>Change vs October</dt><dd>${signed(t.gross - t.oct)}</dd></div>
            <div><dt>Budget used</dt><dd>${Math.round(pct * 100)}% of ${inr(ORG.budget)}</dd></div>
          </dl>
          <div class="v9-next"><div><b>${esc(a.text)}</b><span>${esc(a.sub)}</span></div>${nextBlock(a)}</div>
        </div>
      </div>
    </section>
    <section class="card"><h2 class="wtitle">${I('shield', 'ic--sm')}Statutory dues</h2>${DUES.map((ev, i) => eventRow(ev).replace(/<\/div>$/, `<b class="v9-amt num">${inr([t.tds, t.pf + t.esi, t.pt][i])}</b></div>`)).join('')}<p class="t-xs t-faint" style="margin-top:12px">Employee share deducted this run. Common due dates; confirm before launch.</p></section>
    <section class="card span2" aria-labelledby="ocT"><div class="wtitle"><h2 id="ocT" style="font:inherit;margin:0;display:flex;align-items:center;gap:8px">${I('alert', 'ic--sm')}Open checks</h2>
      ${crit.length ? badge(crit.length + ' blocking', 'danger') : ''}${rev.length ? badge(rev.length + ' to review', 'warning') : ''}<a class="t-sm" href="#payroll">All checks</a></div>
      ${open.length ? `<div class="rows">${open.slice(0, 5).map(checkRowCompact).join('')}</div>${open.length > 5 ? `<p class="t-xs t-faint" style="margin-top:8px">${open.length - 5} more in Payroll</p>` : ''}` : `<p class="t-muted">Nothing open. Every check has a decision.</p>`}</section>
    <section class="card"><div class="wtitle"><h2 style="font:inherit;margin:0;display:flex;align-items:center;gap:8px">${I('refresh', 'ic--sm')}Changes on October</h2><a class="t-sm" href="#payroll-changes">All</a></div><dl class="dl">${changedList(4)}</dl></section>
    <section class="card"><h2 class="wtitle">${I('calendar', 'ic--sm')}Coming up</h2>${EVENTS.map(eventRow).join('')}</section>
    <section class="card"><h2 class="wtitle">${I('wallet', 'ic--sm')}Next runs</h2>${others}</section>
  </div>`;
}
'''
src = src[:start] + TODAY + src[end:]

(root / 'mocks/app-v9.js').write_text(src)
print('wrote mocks/app-v9.js')
