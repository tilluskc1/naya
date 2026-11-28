"""Build mocks/app-v10.js from src/js/app.js: Today v10 "run register" proposal.

Changes vs live app: storage key, title area (run stages), Ask icon (speech
bubble instead of sparkle) and the Today view. Everything else is the live app.
Run: python3 mocks/build-v10.py
"""
import re
from pathlib import Path

root = Path(__file__).resolve().parent.parent
src = (root / 'src/js/app.js').read_text()


def swap(text, old, new):
    assert text.count(old) == 1, f'anchor not found once: {old[:60]}'
    return text.replace(old, new)


src = swap(src, "const KEY = 'naya-v8-locked';", "const KEY = 'naya-v10-mock';")

# Ask Naya: speech bubble, not the AI sparkle
src, n = re.subn(r"^  spark:'.*$", "  spark:'<path d=\"M4.5 6.5A2.5 2.5 0 0 1 7 4h10a2.5 2.5 0 0 1 2.5 2.5v7A2.5 2.5 0 0 1 17 16h-6l-4.5 3.5V16H7a2.5 2.5 0 0 1-2.5-2.5z\"/>',", src, count=1, flags=re.M)
assert n == 1

# title area: run stages instead of a greeting
src = swap(src, "today:['Hi, ' + me().first + '!', 'Here’s where November payroll stands.']", "today:['November payroll', '']")
src = swap(src, "$('#greet').innerHTML = `<h1 id=\"h1\" tabindex=\"-1\">${esc(h)}</h1><p>${esc(p)}</p>`;",
           "$('#greet').innerHTML = r.k === 'today' ? `<div class=\"v10-title\"><h1 id=\"h1\" tabindex=\"-1\">${esc(h)}</h1><span class=\"v10-cutoff\">Input cutoff ${dShort(CLOCK.cutoff)}, ${rel(CLOCK.cutoff)}</span></div>${stageBar()}` : `<h1 id=\"h1\" tabindex=\"-1\">${esc(h)}</h1><p>${esc(p)}</p>`;")

STAGEBAR = r'''
/* v10: run stages in the title area */
function stageBar() {
  const cur = stageIndex();
  return `<ol class="stagebar" aria-label="Payroll run stages">${STAGES.map((s, i) =>
    `<li class="${i < cur ? 'done' : i === cur ? 'cur' : ''}"${i === cur ? ' aria-current="step"' : ''}><span class="sb-dot" aria-hidden="true">${i < cur ? I('check') : ''}</span>${esc(s[0])}${i === cur ? `<small class="sb-count">Stage ${cur + 1} of ${STAGES.length}</small>` : ''}</li>`).join('')}</ol>`;
}
'''
src = swap(src, "function stageBadge() {", STAGEBAR + "function stageBadge() {")

start = src.index('function vTodayB() {')
end = src.index('function costCard(t) {')
TODAY = r'''/* v10: Today is the run register, not a widget board */
const money = (n) => (n < 0 ? '−' : '') + INR.format(Math.abs(Math.round(n)));
function vTodayB() {
  const t = totals(), a = nextAction(), crit = critOpen(), rev = openChecks('review'), open = [...crit, ...rev];
  const rows = EMP.map((e) => ({ e, c: calc(e) }));
  const flagged = (x) => x.c.gross !== x.e.oct || checksFor(x.e.key).some((k) => !decided(k.id)) || x.c.held || x.e.joined;
  const shown = rows.filter(flagged).sort((x, y) => (checksFor(y.e.key).length - checksFor(x.e.key).length) || Math.abs(y.c.gross - y.e.oct) - Math.abs(x.c.gross - x.e.oct)).slice(0, 5);
  const rest = rows.filter((x) => !shown.includes(x));
  const sum = (list, k) => list.reduce((s, x) => s + x.c[k], 0);
  const tone = { 'Ready':'', 'New joiner':'', 'Needs decision':'warn', 'Waiting for import':'', 'Held':'info' };
  const row = ({ e, c }) => `<tr><th scope="row"><span class="v10-name">${esc(e.name)}</span><small>${esc(c.gross !== e.oct ? signed(c.gross - e.oct) + ' · ' + changeReason(e) : e.team + ' · ' + e.city)}</small></th>
    <td class="v10-st m-hide ${tone[c.status[0]] || ''}">${esc(c.status[0])}</td><td class="n m-hide">${money(c.gross)}</td><td class="n opt">${money(c.pf + c.esi)}</td><td class="n opt">${money(c.pt)}</td><td class="n opt">${money(c.tds)}</td><td class="n">${money(c.net)}</td></tr>`;
  const dates = [
    ...DUES.map((d, i) => ({ date:d.date, title:d.title, sub:d.sub, amt:[t.tds, t.pf + t.esi, t.pt][i] })),
    ...EVENTS.filter((ev) => daysTo(ev.date) >= 0).map((ev) => ({ date:ev.date, title:ev.title, sub:ev.sub })),
    { date:'2026-12-31', title:'December salary', sub:'Inputs open 1 Dec' }
  ].sort((x, y) => x.date.localeCompare(y.date)).slice(0, 7);
  return `<div class="v10">
    <section class="card v10-reg" aria-labelledby="regT">
      <header class="v10-reg__head">
        <div><h2 class="t-h3" id="regT">Run register · ${esc(ORG.run)} v${S.version}</h2><p class="t-sm t-muted">${t.people} people · Bengaluru ${t.blr} · Pune ${t.pune} · pay date ${dDay(CLOCK.payday)}</p></div>
        <div class="v10-payout"><span class="t-sm t-muted">Bank payout</span><b class="mono-fig">₹${money(t.payout)}</b></div>
      </header>
      <div class="v10-table" tabindex="0" role="region" aria-label="Register table, scrolls sideways"><table>
        <caption class="sr">People with a change or an open check this run, then everyone else, then run totals</caption>
        <thead><tr><th scope="col">Person</th><th scope="col" class="m-hide">Status</th><th scope="col" class="n m-hide">Gross</th><th scope="col" class="n opt">PF + ESIC</th><th scope="col" class="n opt">PT</th><th scope="col" class="n opt">TDS</th><th scope="col" class="n">Net</th></tr></thead>
        <tbody>${shown.map(row).join('')}
          <tr class="v10-rest"><th scope="row"><span class="v10-name">${rest.length} others</span><small>No change from October</small></th><td class="v10-st m-hide"></td><td class="n m-hide">${money(sum(rest, 'gross'))}</td><td class="n opt">${money(sum(rest, 'pf') + sum(rest, 'esi'))}</td><td class="n opt">${money(sum(rest, 'pt'))}</td><td class="n opt">${money(sum(rest, 'tds'))}</td><td class="n">${money(sum(rest, 'net'))}</td></tr></tbody>
        <tfoot><tr><th scope="row">Run total · ${t.people} people</th><td class="m-hide"></td><td class="n m-hide">${money(t.gross)}</td><td class="n opt">${money(t.pf + t.esi)}</td><td class="n opt">${money(t.pt)}</td><td class="n opt">${money(t.tds)}</td><td class="n">${money(t.gross - t.ded)}</td></tr></tfoot>
      </table></div>
      <p class="t-xs t-muted v10-note">Net plus ${money(t.reimb)} reimbursements is the bank payout. Gross is ${signed(t.gross - t.oct)} vs October, ${Math.round(t.gross / ORG.budget * 100)}% of the ${inr(ORG.budget)} budget. <a href="#payroll-register">Full register</a></p>
      <footer class="v10-sign">
        <div class="v10-stamp done"><span>Prepared</span><b>Anika Sharma</b><small>HR · run created 23 Nov</small></div>
        <div class="v10-stamp"><span>Approved</span><b>Karan Malhotra</b><small>Finance · signs after lock</small></div>
        <div class="v10-act"><p><b>${esc(a.text)}</b><br><span class="t-sm t-muted">${esc(a.sub)}</span></p>${canDo(a) ? btn(a.label, { v:'primary', action:a.action, id:a.id }) : `<span class="t-sm t-muted">Waiting for ${S.role === 'hr' ? 'Finance' : 'HR'}</span>`}</div>
      </footer>
    </section>
    <aside class="v10-side">
      <section class="card" aria-labelledby="ocT"><div class="v10-sh"><h2 class="t-h3" id="ocT">Before lock</h2><span class="t-sm t-muted">${crit.length} blocking · ${rev.length} to review</span></div>
        ${open.length ? `<ul class="v10-list">${open.slice(0, 6).map((c) => `<li><button type="button" class="v10-check" data-action="open-check" data-id="${c.id}"><span><b>${esc(c.title)}</b><small>${esc(MANAGERS[c.owner])} · due ${dShort(c.due)}</small></span><em class="${c.sev === 'critical' ? 'crit' : 'rev'}">${c.sev === 'critical' ? 'Blocks lock' : 'Review'}</em></button></li>`).join('')}</ul>${open.length > 6 ? `<a class="t-sm v10-more" href="#payroll">${open.length - 6} more in Payroll</a>` : ''}` : '<p class="t-muted">Nothing open.</p>'}
      </section>
      <section class="card" aria-labelledby="dtT"><div class="v10-sh"><h2 class="t-h3" id="dtT">Dates</h2><span class="t-sm t-muted">Statutory dues are reminders</span></div>
        <ul class="v10-list v10-dates">${dates.map((d) => { const x = toD(d.date); return `<li><time datetime="${d.date}">${String(x.getDate()).padStart(2, '0')} ${MON[x.getMonth()]}</time><span><b>${esc(d.title)}</b><small>${esc(d.sub)}</small></span>${d.amt != null ? `<i>${money(d.amt)}</i>` : '<i></i>'}</li>`; }).join('')}</ul>
      </section>
    </aside>
  </div>`;
}
'''
src = src[:start] + TODAY + src[end:]
(root / 'mocks/app-v10.js').write_text(src)
print('wrote mocks/app-v10.js')
