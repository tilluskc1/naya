/* =====================================================================
   NAYA v8 · APP
   One state object, one render, event delegation on data-action.
   The payroll engine calculates; people decide; Naya Assist reads and drafts.
   ===================================================================== */
(function () {
'use strict';
const $ = (s, r = document) => r.querySelector(s);
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c]));

/* ---------- format ---------- */
const INR = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 });
const inr = (n) => (n < 0 ? '−₹' : '₹') + INR.format(Math.abs(Math.round(n)));
const signed = (n) => (n > 0 ? '+' : n < 0 ? '−' : '') + '₹' + INR.format(Math.abs(Math.round(n)));
const MON = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const DOW = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
const toD = (iso) => { const [y,m,d] = iso.split('-').map(Number); return new Date(y, m - 1, d); };
const dShort = (iso) => { const d = toD(iso); return d.getDate() + ' ' + MON[d.getMonth()]; };
const dDay = (iso) => { const d = toD(iso); return DOW[d.getDay()] + ' ' + d.getDate() + ' ' + MON[d.getMonth()]; };
const daysTo = (iso) => Math.round((toD(iso) - toD(CLOCK.today)) / 864e5);
const rel = (iso) => { const n = daysTo(iso); return n === 0 ? 'today' : n === 1 ? 'tomorrow' : n === -1 ? 'yesterday' : n > 0 ? 'in ' + n + ' days' : -n + ' days ago'; };
const stamp = () => dShort(CLOCK.today) + ', ' + CLOCK.time;
const ini = (name) => name.split(' ').map((p) => p[0]).slice(0, 2).join('');
const plural = (n, one, many) => n + ' ' + (n === 1 ? one : many || one + 's');

/* ---------- icons (24px outline, stroke 1.8) ---------- */
const ICONS = {
  home:'<path d="M3.5 11 12 4l8.5 7v8.5a1.5 1.5 0 0 1-1.5 1.5h-4.5v-6h-5v6H5a1.5 1.5 0 0 1-1.5-1.5z"/>',
  wallet:'<rect x="3" y="6" width="18" height="13.5" rx="3"/><path d="M3 10.5h18M16 15h2"/>',
  people:'<circle cx="9" cy="8.5" r="3.5"/><path d="M2.5 20c.8-3.4 3.4-5.5 6.5-5.5s5.7 2.1 6.5 5.5M16 5a3.5 3.5 0 0 1 0 7M18 15c1.8.8 3 2.4 3.5 5"/>',
  clock:'<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
  calendar:'<rect x="3.5" y="5" width="17" height="15.5" rx="3"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
  onboard:'<circle cx="10" cy="8.5" r="3.5"/><path d="M3 20c.8-3.4 3.6-5.5 7-5.5 1.5 0 2.9.4 4 1.1M19 14v6M16 17h6"/>',
  offboard:'<path d="M14 4h4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-4M10 16l-4-4 4-4M6 12h10"/>',
  routines:'<path d="M4 7h9M4 12h16M4 17h6"/><circle cx="16.5" cy="7" r="2.5"/><circle cx="13.5" cy="17" r="2.5"/>',
  search:'<circle cx="11" cy="11" r="6.5"/><path d="m20 20-4.2-4.2"/>',
  spark:'<path d="M4.5 6.5A2.5 2.5 0 0 1 7 4h10a2.5 2.5 0 0 1 2.5 2.5v7A2.5 2.5 0 0 1 17 16h-6l-4.5 3.5V16H7a2.5 2.5 0 0 1-2.5-2.5z"/>',
  arrow:'<path d="M5 12h14M13 6l6 6-6 6"/>',
  check:'<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  alert:'<path d="M10.3 4.2 2.8 17.5A2 2 0 0 0 4.5 20.5h15a2 2 0 0 0 1.7-3L13.7 4.2a2 2 0 0 0-3.4 0z"/><path d="M12 9.5v4M12 17v.01"/>',
  x:'<path d="M6 6l12 12M18 6 6 18"/>',
  chevr:'<path d="m9.5 6 6 6-6 6"/>',
  chevd:'<path d="m6 9.5 6 6 6-6"/>',
  bank:'<path d="M3 9.5 12 4l9 5.5M5.5 10.5v7M10 10.5v7M14 10.5v7M18.5 10.5v7M3 20.5h18"/>',
  lock:'<rect x="5" y="10.5" width="14" height="10" rx="2.5"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5"/>',
  shield:'<path d="M12 3 4.5 6v5.5c0 4.5 3.2 8 7.5 9.5 4.3-1.5 7.5-5 7.5-9.5V6z"/><path d="m9 12 2 2 4-4"/>',
  file:'<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h4"/>',
  send:'<path d="M20.5 3.5 10 14M20.5 3.5 14 20.5l-4-6.5-6.5-4z"/>',
  sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M4.6 4.6 6 6M18 18l1.4 1.4M2.5 12h2M19.5 12h2M4.6 19.4 6 18M18 6l1.4-1.4"/>',
  moon:'<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/>',
  pause:'<circle cx="12" cy="12" r="8.5"/><path d="M10 9v6M14 9v6"/>',
  chart:'<path d="M4 19.5h16M7 16v-5M12 16V7M17 16v-8"/>',
  refresh:'<path d="M20 11.5a8 8 0 1 0-2.3 5.7M20 4.5v7h-7"/>',
  menu:'<path d="M4 7h16M4 12h16M4 17h16"/>',
  copy:'<rect x="8.5" y="8.5" width="11" height="11" rx="2.5"/><path d="M15.5 8.5V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v7.5a2 2 0 0 0 2 2h2.5"/>',
  user:'<circle cx="12" cy="8" r="4"/><path d="M4.5 20.5c.9-3.8 3.9-6 7.5-6s6.6 2.2 7.5 6"/>'
};
const I = (n, c = '') => `<svg class="ic ${c}" viewBox="0 0 24 24" aria-hidden="true">${ICONS[n] || ''}</svg>`;

/* ---------- component helpers (mirror the design system) ---------- */
const btn = (label, o = {}) => {
  const cls = ['btn', 'btn--' + (o.v || 'secondary')];
  if (o.size) cls.push('btn--' + o.size);
  if (o.iconOnly) cls.push('btn--icon');
  const attrs = [`class="${cls.join(' ')}"`, `type="button"`];
  if (o.action) attrs.push(`data-action="${o.action}"`);
  if (o.id != null) attrs.push(`data-id="${esc(o.id)}"`);
  if (o.disabled) attrs.push('aria-disabled="true"');
  if (o.iconOnly) attrs.push(`aria-label="${esc(label)}"`);
  if (o.attrs) attrs.push(o.attrs);
  const icon = o.icon ? I(o.icon, 'ic--sm') : '';
  return `<button ${attrs.join(' ')}>${icon}${o.iconOnly ? '' : esc(label)}</button>`;
};
const goBtn = (label, action, id) => `<button type="button" class="btn btn--go" data-action="${action}"${id ? ` data-id="${id}"` : ''}>${esc(label)}<span class="go-dot">${I('arrow')}</span></button>`;
const badge = (text, tone = 'neutral', plain) => `<span class="badge badge--${tone}${plain ? ' badge--plain' : ''}">${esc(text)}</span>`;
const avatar = (name, size = '', tint) => `<span class="avatar${size ? ' avatar--' + size : ''}"${tint != null ? ` data-tint="${tint}"` : ''} aria-hidden="true">${esc(ini(name))}</span>`;
const tintOf = (s) => [...s].reduce((a, c) => a + c.charCodeAt(0), 0) % 4;

/* ---------- people ---------- */
const MGR_BY_TEAM = { Operations:'neha', Finance:'rahul', 'Customer Success':'divya' };
const EMP = [
  ...NAMED.map((p) => ({ ...p })),
  ...GEN.map(([name, eid, team, city, g]) => ({ key:'g' + eid, name, eid, team, city, monthly:g, oct:g, mgr:MGR_BY_TEAM[team] || 'hr',
    bank: eid === 'EMP-013' ? IMRAN_BANK : String(1000 + (parseInt(eid.slice(4), 10) * 137) % 9000) }))
].sort((a, b) => a.name.localeCompare(b.name));
const E = Object.fromEntries(EMP.map((e) => [e.key, e]));
const CK = Object.fromEntries(CHECKS.map((c) => [c.id, c]));

/* ---------- state ---------- */
const KEY = 'naya-v10-mock';
const DEFAULT_BRAND = { name:'Meridian', label:'India workspace', logo:null, wide:false };
const fresh = () => ({ brand:{ ...DEFAULT_BRAND }, role:'hr', theme:'lime', mode:'light', stage:'inputs', version:1, dec:{}, holds:{}, approvedAt:null, releasedAt:null, paidAt:null, publishedAt:null,
  tab:'checks', regQ:'', regF:'all', pQ:'', pF:'all', pCity:'all', pTeam:'all', pSort:{ k:'name', d:1 }, sort:{ k:'name', d:1 }, readyCity:'all', agentOpen:null, thread:[],
  log:[{ at:'24 Nov, 06:00', who:'Naya', what:'Attendance import read 49 of 72 records. Pune file missing.' },
       { at:'24 Nov, 06:05', who:'Naya', what:'Compared 72 people with October. 9 findings attached to run v1.' },
       { at:'23 Nov, 18:20', who:'Anika Sharma', what:'Created run PAY-NOV-26 v1.' }] });
let S = fresh();
try { const saved = JSON.parse(localStorage.getItem(KEY) || 'null'); if (saved && saved.v === 8) S = Object.assign(fresh(), saved.s); } catch (e) { /* storage unavailable */ }
const save = () => { try { localStorage.setItem(KEY, JSON.stringify({ v:8, s:S })); } catch (e) { /* storage full or blocked: branding lasts until reload */ } };
const me = () => USERS[S.role];
const isHR = () => S.role === 'hr';
const isFin = () => S.role === 'fin';
const log = (what, who) => S.log.unshift({ at:stamp(), who:who || me().name, what });

/* ---------- payroll engine (simulated statutory rules) ---------- */
/* PF: 12% of basic up to the ₹15,000 wage ceiling. Basic = 50% of gross.
   ESIC: 0.75% employee share when gross ≤ ₹21,000.
   PT: Karnataka ₹200 when gross ≥ ₹25,000; Maharashtra ₹200 when gross > ₹10,000.
   TDS: new regime slabs, ₹75,000 standard deduction, no tax up to ₹12 lakh taxable, 4% cess.
   Simplified for the prototype. Verify every rate against official sources before production. */
const tdsMonthly = (monthly) => {
  const taxable = monthly * 12 - 75000;
  if (taxable <= 1200000) return 0;
  const slabs = [[400000,0],[800000,.05],[1200000,.10],[1600000,.15],[2000000,.20],[2400000,.25],[Infinity,.30]];
  let tax = 0, prev = 0;
  for (const [cap, r] of slabs) { if (taxable > prev) tax += (Math.min(taxable, cap) - prev) * r; prev = cap; }
  return Math.round(Math.min(tax, taxable - 1200000) * 1.04 / 12);
};
const decided = (id) => !!S.dec[id];
const openChecks = (sev) => CHECKS.filter((c) => !decided(c.id) && (!sev || c.sev === sev));
const critOpen = () => openChecks('critical');
const importOpen = () => !decided('import');
const checksFor = (key) => CHECKS.filter((c) => c.people.includes(key));
function calc(e) {
  const base = e.joined ? Math.round(e.monthly * 15 / 30) : e.monthly;
  const incentive = e.incentive || 0;
  let otHours = 0;
  if (e.ot) otHours = S.dec.ot && S.dec.ot.opt === 'cap' ? e.ot.policy : e.ot.hours;
  const ot = e.ot ? otHours * e.ot.rate : 0;
  let lop = 0;
  checksFor(e.key).forEach((c) => { const d = S.dec[c.id]; if (d) { const o = c.options.find((x) => x.id === d.opt); if (o && o.lop) lop += o.lop; } });
  const gross = base + incentive + ot - lop;
  const basic = Math.round(gross * 0.5);
  const pf = Math.round(Math.min(basic, 15000) * 0.12);
  const esi = gross <= 21000 ? Math.ceil(gross * 0.0075) : 0;
  const pt = e.city === 'Bengaluru' ? (gross >= 25000 ? 200 : 0) : (gross > 10000 ? 200 : 0);
  const tds = tdsMonthly(e.monthly);
  const ded = pf + esi + pt + tds;
  const net = gross - ded;
  const reimb = e.reimb || 0;
  const held = !!S.holds[e.key];
  const pending = checksFor(e.key).filter((c) => !decided(c.id) && c.sev === 'critical');
  const waitImport = importOpen() && e.city === 'Pune';
  let status = ['Ready', 'success'];
  if (held) status = ['Held', 'info'];
  else if (pending.length) status = ['Needs decision', 'warning'];
  else if (waitImport) status = ['Waiting for import', 'neutral'];
  else if (e.joined) status = ['New joiner', 'success'];
  return { base, incentive, ot, otHours, lop, gross, basic, pf, esi, pt, tds, ded, net, reimb, held, payout: held ? 0 : net + reimb, owed: net + reimb, status, ready: status[1] === 'success' };
}
function totals() {
  const t = { gross:0, ded:0, pf:0, pt:0, tds:0, esi:0, reimb:0, payout:0, held:0, heldAmt:0, ready:0, oct:0, people:EMP.length, blr:0, pune:0 };
  EMP.forEach((e) => { const c = calc(e); t.gross += c.gross; t.ded += c.ded; t.pf += c.pf; t.pt += c.pt; t.tds += c.tds; t.esi += c.esi; t.reimb += c.reimb; t.payout += c.payout; t.oct += e.oct;
    if (c.held) { t.held++; t.heldAmt += c.owed; } if (c.ready) t.ready++; if (e.city === 'Pune') t.pune++; else t.blr++; });
  return t;
}

/* ---------- run stages ---------- */
const STAGES = [['Inputs','Attendance and leave'],['Checks','Resolve before lock'],['Lock','Freeze run v1'],['Approval','Finance signs off'],['Payment','Bank batch'],['Payslips','Publish to people']];
function stageIndex() {
  if (S.stage === 'inputs') return importOpen() ? 0 : critOpen().length ? 1 : 2;
  return { locked:3, approved:4, released:4, paid:5, published:6 }[S.stage];
}
function stageSubs() {
  return STAGES.map((s, i) => {
    if (i === 0) return importOpen() ? '49 of 72 imported' : '72 of 72 imported';
    if (i === 1) return critOpen().length ? plural(critOpen().length, 'check') + ' open' : 'All resolved';
    if (i === 2) return S.stage === 'inputs' ? (critOpen().length ? 'Blocked' : 'Ready to lock') : 'Locked';
    if (i === 3) return S.approvedAt ? 'Approved ' + S.approvedAt : 'Karan Malhotra';
    if (i === 4) return S.paidAt ? 'Confirmed ' + S.paidAt : S.releasedAt ? 'Waiting for bank' : 'Due 28 Nov';
    return S.publishedAt ? 'Published' : 'After payment';
  });
}
function stepper() {
  const cur = stageIndex(), subs = stageSubs();
  return `<ol class="stepper" style="--n:6" aria-label="Payroll run stages">${STAGES.map((s, i) =>
    `<li class="${i < cur ? 'done' : i === cur ? 'cur' : ''}"${i === cur ? ' aria-current="step"' : ''}><b>${s[0]}</b><small>${esc(subs[i])}</small></li>`).join('')}</ol>`;
}

/* v10: run stages in the title area */
function stageBar() {
  const cur = stageIndex();
  return `<ol class="stagebar" aria-label="Payroll run stages">${STAGES.map((s, i) =>
    `<li class="${i < cur ? 'done' : i === cur ? 'cur' : ''}"${i === cur ? ' aria-current="step"' : ''}><span class="sb-dot" aria-hidden="true">${i < cur ? I('check') : ''}</span>${esc(s[0])}${i === cur ? `<small class="sb-count">Stage ${cur + 1} of ${STAGES.length}</small>` : ''}</li>`).join('')}</ol>`;
}
function stageBadge() {
  const m = { inputs: critOpen().length ? ['Checks open','warning'] : ['Ready to lock','success'], locked:['Locked · waiting for approval','info'], approved:['Approved','success'], released:['Batch released','info'], paid:['Paid','success'], published:['Payslips published','success'] }[S.stage];
  return badge(m[0], m[1]);
}
/* the one next action for the current stage and role */
function nextAction() {
  const c = critOpen();
  if (S.stage === 'inputs') {
    if (c.length) return { label:'Review ' + plural(c.length, 'check'), action:'open-check', id:c[0].id, who:'hr', text:plural(c.length, 'check') + ' block lock', sub:'Each has an owner and a source record.' };
    return { label:'Lock run v1', action:'lock', who:'hr', text:'Ready to lock', sub:openChecks('review').length ? plural(openChecks('review').length, 'review item') + ' will show on the draft for Finance.' : 'Everything is reviewed.' };
  }
  if (S.stage === 'locked') return { label:'Review and approve', action:'approve', who:'fin', text:'Waiting for Finance approval', sub:'Karan Malhotra approves the locked version.' };
  if (S.stage === 'approved') return { label:'Release bank batch', action:'release', who:'fin', text:'Approved. Release the bank batch', sub:'Due by 28 Nov for a 30 Nov credit.' };
  if (S.stage === 'released') return { label:'Record bank confirmation', action:'paid', who:'fin', text:'Waiting for the bank', sub:'Record the credit confirmation when it arrives.' };
  if (S.stage === 'paid') return { label:'Publish payslips', action:'publish', who:'hr', text:'Paid. Publish payslips', sub:'People see their payslip in self-service.' };
  return { label:'View register', action:'go', id:'payroll-register', who:'any', text:'November payroll is complete', sub:'Payslips published ' + S.publishedAt + '.' };
}
const canDo = (a) => a.who === 'any' || a.who === S.role;

/* ---------- navigation ---------- */
const NAV = [
  { k:'today', l:'Today', i:'home' },
  { k:'payroll', l:'Payroll', i:'wallet' },
  { k:'people', l:'People', i:'people' },
  { k:'time', l:'Time', i:'clock' },
  { k:'leave', l:'Leave', i:'calendar' },
  { sep:true },
  { k:'onboarding', l:'Onboard', i:'onboard' },
  { k:'offboarding', l:'Offboard', i:'offboard' },
  { k:'routines', l:'Routines', i:'routines' }
];
const route = () => { const h = (location.hash || '#today').slice(1); const [k, sub] = h.split(/-(.+)/); return { k: NAV.some((n) => n.k === k) ? k : 'today', sub: sub || null }; };
const navCount = (k) => (k === 'payroll' && S.stage === 'inputs' ? critOpen().length : 0);

/* ---------- views ---------- */
function readyCard(extra = '') {
  const ready = EMP.filter((e) => S.readyCity === 'all' || (S.readyCity === 'blr' ? e.city === 'Bengaluru' : e.city === 'Pune'));
  const rc = ready.map((e) => calc(e));
  const nReady = rc.filter((c) => c.ready).length;
  return `<section class="card card--secondary ready ${extra}" aria-labelledby="readyT">
      <div class="card-head"><h2 class="t-h3" id="readyT">Ready to pay</h2>
        <div class="card-head__end"><div class="seg" role="group" aria-label="Filter by office">${[['all','All'],['blr','BLR'],['pune','PUN']].map(([k, l]) => `<button type="button" data-action="ready-city" data-id="${k}" aria-pressed="${S.readyCity === k}">${l}</button>`).join('')}</div></div></div>
      <p class="t-sm" style="max-width:40ch">${EMP.length} people · Bengaluru ${EMP.filter((e) => e.city === 'Bengaluru').length} · Pune ${EMP.filter((e) => e.city === 'Pune').length} · ${EMP.filter((e) => e.joined).length} joined in November. Each dot is one person; filled means nothing stands between them and payday.</p>
      <div class="ready__grid">
        <div class="dots" role="img" aria-label="${nReady} of ${ready.length} people ready">${rc.map((c) => `<i class="${c.ready ? 'ok' : c.held ? 'held' : ''}"></i>`).join('')}</div>
        <p class="ready__big num">${nReady}<small>/${ready.length}</small></p>
      </div>
      ${(() => { const w = rc.filter((c) => c.status[0] === 'Waiting for import').length, d = rc.filter((c) => c.status[0] === 'Needs decision').length, h = rc.filter((c) => c.held).length;
        return `<dl class="dl ready__why"><div><dt>Waiting for the Pune import</dt><dd>${w}</dd></div><div><dt>Need a decision</dt><dd>${d}</dd></div><div><dt>Held</dt><dd>${h}</dd></div></dl>`; })()}
      <div class="legend"><span><i style="background:var(--mark-strong)"></i>Ready</span><span><i style="background:var(--bg-surface)"></i>Needs a decision or import</span><span><i style="box-shadow:inset 0 0 0 2px var(--mark-strong)"></i>Held</span></div>
    </section>`;
}
const eventRow = (ev) => { const d = toD(ev.date); return `<div class="event"><time datetime="${ev.date}"><b>${String(d.getDate()).padStart(2, '0')}</b>${MON[d.getMonth()]}</time><div><strong>${esc(ev.title)}</strong><small>${esc(ev.sub)} · ${rel(ev.date)}</small></div></div>`; };
const sevBadge = (c) => (decided(c.id) ? badge('Resolved', 'success') : c.sev === 'critical' ? badge('Blocks lock', 'danger') : badge('Review', 'warning'));
const checkTile = (c) => `<span class="itile ${decided(c.id) ? 'itile--accent' : c.sev === 'critical' ? 'itile--danger' : 'itile--warning'}">${I(decided(c.id) ? 'check' : c.icon)}</span>`;
const subject = (c) => (c.person && E[c.person] ? E[c.person].name + ' · ' : '') + c.ref;
function checkRowCompact(c) {
  return `<div class="row">${checkTile(c)}<div style="min-width:0"><div class="row__title">${esc(c.title)}</div><div class="row__sub">${esc(subject(c))}</div></div>
  <div class="row__who">${avatar(MANAGERS[c.owner], 'sm', tintOf(c.owner))}<div><b>${esc(MANAGERS[c.owner])}</b><small>Due ${dShort(c.due)}</small></div></div>${btn('Review', { size:'sm', action:'open-check', id:c.id })}</div>`;
}
function changeReason(e) {
  if (e.joined) return 'Joined ' + dShort(e.joined) + ', 15 of 30 days';
  if (e.change) return e.change;
  if (e.incentive) return 'One-time incentive INC-0911';
  if (e.ot) return 'Overtime ' + calc(e).otHours + ' h, October ' + e.ot.octHours + ' h';
  const c = calc(e); if (c.lop) return 'Loss of pay ' + inr(c.lop);
  return 'Pay change';
}


/* ---------- homepage options B, C, D ---------- */
const volData = (t) => [...PAST.map(([m, v]) => [m, v * 100000]), ['Nov', t.gross]];
function volBars(t, h = 120) {
  const v = volData(t), max = Math.max(...v.map((x) => x[1]));
  return `<div class="bars" style="height:${h}px" role="img" aria-label="Gross pay by month, June to November">${v.map(([m, x], i) => `<div><i class="${i === v.length - 1 ? 'cur' : ''}" style="height:${Math.round(x / max * (h - 24))}px"></i><span>${m}</span></div>`).join('')}</div>`;
}
const nextBlock = (a) => canDo(a) ? goBtn(a.label, a.action, a.id) : `<span class="t-sm t-muted">${S.role === 'hr' ? 'Waiting for Karan Malhotra (Finance).' : 'Waiting for Anika Sharma (HR).'}</span>`;
function runsList(t) {
  const runs = [
    [CLOCK.payday, 'November salary', `${t.people - t.held} people · ${inr(t.payout)}`, stageBadge()],
    ['2026-12-15', 'Off-cycle run', t.held ? `${plural(t.held, 'held payment')} · ${inr(t.heldAmt)}` : 'Only if a payment is held', badge(t.held ? 'Scheduled' : 'Not needed', 'neutral')],
    ['2026-12-31', 'December salary', 'Inputs open 1 Dec', badge('Upcoming', 'neutral')]];
  return runs.map(([d, ti, s, b]) => { const x = toD(d); return `<div class="prow"><span class="itile" style="flex-direction:column;font-size:11px;line-height:1"><b style="font-size:15px">${x.getDate()}</b>${MON[x.getMonth()]}</span><div><b>${esc(ti)}</b><small>${esc(s)}</small></div>${b}</div>`; }).join('');
}
/* v10: Today is the run register, not a widget board */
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
function costCard(t) {
  const pct = t.gross / ORG.budget, bars = 24, on = Math.round(Math.min(pct, 1) * bars);
  return `<section class="card" aria-labelledby="costT"><h2 class="wtitle" id="costT">${I('chart', 'ic--sm')}Payroll cost</h2>
    <p class="t-display" style="font-size:32px;line-height:36px">${inr(t.gross)}<span class="unit">gross</span></p>
    <div class="card-sub" style="margin:6px 0 16px"><span>${signed(t.gross - t.oct)} on October</span><span>${Math.round(pct * 100)}% of ${inr(ORG.budget)} budget</span></div>
    <div class="meter" style="height:40px" role="img" aria-label="Gross pay is ${Math.round(pct * 100)} percent of the monthly budget">${Array.from({ length:bars }, (_, i) => `<i class="${i < on ? (pct > 1 ? 'over' : 'on') : ''}"></i>`).join('')}</div>
    <div class="split"><div><b>${inr(t.pf)}</b><span>Employee PF</span></div><div><b>${inr(t.pt)}</b><span>Prof. tax</span></div><div><b>${inr(t.tds)}</b><span>TDS</span></div></div></section>`;
}
function changedList(n) {
  return EMP.filter((e) => calc(e).gross !== e.oct).map((e) => ({ e, d: calc(e).gross - e.oct })).sort((x, y) => Math.abs(y.d) - Math.abs(x.d)).slice(0, n)
    .map(({ e, d }) => `<div><dt>${esc(e.name)}<br><span class="t-xs t-faint">${esc(changeReason(e))}</span></dt><dd>${signed(d)}</dd></div>`).join('');
}
/* ---------- payroll ---------- */
function vPayroll(sub) {
  if (sub && ['checks','register','changes','activity'].includes(sub)) S.tab = sub;
  const t = totals(), a = nextAction();
  const tabs = [['checks','Checks', openChecks().length], ['register','Register'], ['changes','Changes'], ['activity','Activity']];
  const body = { checks:tabChecks, register:tabRegister, changes:tabChanges, activity:tabActivity }[S.tab]();
  return `<div class="stack">
  <header class="pagehead"><div>
    <div class="meta" style="margin-top:0"><span><b>${ORG.run}</b> · v${S.version}</span><span>${t.people} people · Bengaluru ${t.blr} · Pune ${t.pune}</span><span>Cutoff <b>${dShort(CLOCK.cutoff)}</b></span><span>Pay date <b>${dShort(CLOCK.payday)}</b></span></div></div>
    <div class="btn-row">${stageBadge()}${btn('Ask Naya about this run', { v:'ghost', size:'sm', icon:'spark', action:'ask', id:'blocking' })}</div></header>
  <section class="card" aria-label="Run progress">${stepper()}</section>
  <div class="stat-row">
    ${statCard('Bank payout', inr(t.payout), plural(t.people - t.held, 'payment') + (t.held ? ' · ' + t.held + ' held' : ''))}
    ${statCard('Gross pay', inr(t.gross), signed(t.gross - t.oct) + ' on October', t.gross > t.oct)}
    ${statCard('Deductions', inr(t.ded), 'PF, PT and TDS · simulated')}
    ${statCard('Held', inr(t.heldAmt), t.held ? plural(t.held, 'person', 'people') + ' paid later' : 'Nobody held')}
  </div>
  <div class="runwork">
    <section class="card" aria-label="Run workspace">
      <div class="tabs" role="tablist" aria-label="Run workspace">${tabs.map(([k, l, n]) => `<button type="button" class="tab" role="tab" id="tab-${k}" aria-controls="tabpanel" aria-selected="${S.tab === k}" tabindex="${S.tab === k ? 0 : -1}" data-action="tab" data-id="${k}">${l}${n ? ` <span class="badge badge--plain">${n}</span>` : ''}</button>`).join('')}</div>
      <div role="tabpanel" id="tabpanel" aria-labelledby="tab-${S.tab}">${body}</div>
    </section>
    ${signoff(t, a)}
  </div></div>`;
}
const statCard = (l, v, m, up) => `<div class="card stat"><span class="stat__label">${l}</span><span class="stat__value">${v}</span><span class="stat__meta${up ? ' up' : ''}">${esc(m)}</span></div>`;
function signoff(t, a) {
  const crit = critOpen().length, rev = openChecks('review').length;
  let alert = '';
  if (S.stage === 'inputs') alert = crit ? `<div class="alert alert--warning">${I('alert')}<div><b>${plural(crit, 'check')} block lock.</b> Resolve them before ${dShort(CLOCK.cutoff)} cutoff.</div></div>` : `<div class="alert alert--success">${I('check')}<div><b>Ready to lock.</b> ${rev ? plural(rev, 'review item') + ' will show on the draft.' : 'Nothing open.'}</div></div>`;
  else if (S.stage === 'locked') alert = `<div class="alert">${I('lock')}<div><b>Locked ${esc(S.lockedAt || '')}.</b> Pay can’t change without a new version.</div></div>`;
  else if (S.stage === 'published') alert = `<div class="alert alert--success">${I('check')}<div><b>Complete.</b> Payslips published ${esc(S.publishedAt)}.</div></div>`;
  const act = canDo(a)
    ? (S.stage === 'inputs' && crit ? btn('Review next check', { v:'accent', size:'lg', action:'open-check', id:critOpen()[0].id }) : `<button type="button" class="btn btn--primary btn--lg" data-action="${a.action}"${a.id ? ` data-id="${a.id}"` : ''}>${esc(a.label)}</button>`)
    : `<p class="t-sm t-muted">${a.who === 'fin' ? 'Karan Malhotra (Finance) does this step. Switch role from your profile to try it.' : 'Anika Sharma (HR) does this step. Switch role from your profile to try it.'}</p>`;
  const unlock = S.stage === 'locked' && isHR() ? btn('Unlock and edit', { v:'ghost', size:'sm', action:'unlock' }) : '';
  return `<aside class="card signoff" aria-labelledby="soT">
    <h2 class="t-h3" id="soT">Sign-off</h2>${alert}
    <dl class="dl">
      <div><dt>Run</dt><dd>${ORG.run} · v${S.version}</dd></div>
      <div><dt>Payable</dt><dd>${t.people - t.held} of ${t.people}</dd></div>
      <div><dt>Held</dt><dd>${t.held ? plural(t.held, 'person', 'people') + ' · ' + inr(t.heldAmt) : 'None'}</dd></div>
      <div class="total"><dt>Bank payout</dt><dd>${inr(t.payout)}</dd></div>
      <div><dt>Prepared by</dt><dd>Anika Sharma, HR</dd></div>
      <div><dt>Approver</dt><dd>Karan Malhotra, Finance</dd></div>
    </dl>${act}${unlock}
    <p class="t-xs t-faint">The person who prepares a run can’t approve it.</p></aside>`;
}
function tabChecks() {
  const crit = CHECKS.filter((c) => c.sev === 'critical' && !decided(c.id));
  const rev = CHECKS.filter((c) => c.sev === 'review' && !decided(c.id));
  const done = CHECKS.filter((c) => decided(c.id));
  const grp = (title, sub, list) => list.length ? `<p class="group-label">${title} <span>${sub}</span></p>${list.map(checkRow).join('')}` : '';
  return grp('Blocks lock', plural(crit.length, 'check') + ' open', crit) + grp('Review before approval', 'Finance sees your note', rev) + grp('Resolved', plural(done.length, 'decision'), done) +
    (!crit.length && !rev.length ? `<div class="alert alert--success" style="margin-top:16px">${I('check')}<div><b>All checks have a decision.</b></div></div>` : '') +
    `<p class="t-xs t-faint" style="margin-top:16px">2 explained changes need no action: Leena George’s revision REV-112 and two joiners prorated for 15 of 30 days.</p>`;
}
function checkRow(c) {
  const d = S.dec[c.id];
  const right = d ? `<div class="row__who"><div><b>${esc(c.options.find((o) => o.id === d.opt).label)}</b><small>${esc(d.by)} · ${esc(d.at)}</small></div></div>` :
    `<div class="row__who">${avatar(MANAGERS[c.owner], 'sm', tintOf(c.owner))}<div><b>${esc(MANAGERS[c.owner])}</b><small>Due ${dShort(c.due)}</small></div></div>`;
  return `<div class="checkrow${d ? ' done' : ''}">${checkTile(c)}<div style="min-width:0"><div class="row__title">${esc(c.title)}</div><div class="row__sub">${esc(c.kind)} · ${esc(subject(c))}</div></div>${right}${btn(d ? 'View' : 'Review', { v:d ? 'ghost' : 'secondary', size:'sm', action:'open-check', id:c.id })}</div>`;
}
function regRows() {
  const q = S.regQ.trim().toLowerCase();
  let rows = EMP.map((e) => ({ e, c: calc(e) }));
  if (q) rows = rows.filter(({ e }) => (e.name + ' ' + e.eid + ' ' + e.team).toLowerCase().includes(q));
  const f = S.regF;
  if (f === 'action') rows = rows.filter(({ c }) => c.status[0] === 'Needs decision');
  if (f === 'held') rows = rows.filter(({ c }) => c.held);
  if (f === 'import') rows = rows.filter(({ c }) => c.status[0] === 'Waiting for import');
  if (f === 'changed') rows = rows.filter(({ e, c }) => c.gross !== e.oct);
  if (f === 'blr') rows = rows.filter(({ e }) => e.city === 'Bengaluru');
  if (f === 'pune') rows = rows.filter(({ e }) => e.city === 'Pune');
  const { k, d } = S.sort;
  const val = (r) => (k === 'name' ? r.e.name : k === 'status' ? r.c.status[0] : r.c[k]);
  rows.sort((a, b) => { const x = val(a), y = val(b); return (typeof x === 'string' ? x.localeCompare(y) : x - y) * d; });
  return rows;
}
function tabRegister() {
  const rows = regRows();
  const th = (k, l, r) => { const on = S.sort.k === k; return `<th class="${r ? 'r' : ''}" aria-sort="${on ? (S.sort.d > 0 ? 'ascending' : 'descending') : 'none'}"><button type="button" class="rowbtn" data-action="sort" data-id="${k}">${l}${on ? (S.sort.d > 0 ? ' ↑' : ' ↓') : ''}</button></th>`; };
  const filters = [['all','All people'],['action','Needs decision'],['held','Held'],['import','Waiting for import'],['changed','Changed on October'],['blr','Bengaluru'],['pune','Pune']];
  return `<div class="table-bar"><label class="sr" for="regQ">Search the register</label><input class="input" id="regQ" type="search" placeholder="Search name, ID or team" value="${esc(S.regQ)}" data-input="regQ" autocomplete="off">
    <label class="sr" for="regF">Filter</label><select class="select" id="regF" data-input="regF">${filters.map(([k, l]) => `<option value="${k}"${S.regF === k ? ' selected' : ''}>${l}</option>`).join('')}</select>
    <span class="t-sm t-muted" style="margin-left:auto" aria-live="polite">${rows.length} of ${EMP.length} people</span></div>
  <div class="table-wrap"><table class="table"><caption class="sr">November pay register, run v${S.version}</caption><thead><tr>${th('name','Employee')}${th('gross','Gross',1)}${th('ded','Deductions',1)}${th('reimb','Reimb.',1)}${th('payout','Bank payout',1)}${th('status','Status')}</tr></thead>
  <tbody>${rows.map(({ e, c }) => `<tr data-action="open-emp" data-id="${e.key}"><td><div class="who">${avatar(e.name, 'sm', tintOf(e.key))}<div><button type="button" class="rowbtn" data-action="open-emp" data-id="${e.key}"><b>${esc(e.name)}</b></button><small>${e.eid} · ${esc(e.city)}</small></div></div></td>
    <td class="r">${inr(c.gross)}</td><td class="r">${inr(c.ded)}</td><td class="r">${c.reimb ? inr(c.reimb) : '—'}</td><td class="r"><b>${c.held ? 'Held' : inr(c.payout)}</b></td><td>${badge(c.status[0], c.status[1])}</td></tr>`).join('') ||
    `<tr><td colspan="6"><div class="empty" style="padding:32px"><p class="t-h3">No one matches</p><p>Clear the search or pick another filter.</p></div></td></tr>`}</tbody></table></div>
  <div class="table-foot"><span>Statutory amounts simulated with simplified rules.</span><span>Indian number format · amounts in ₹</span></div>`;
}
function tabChanges() {
  const t = totals();
  const ch = EMP.map((e) => ({ e, c: calc(e) })).filter(({ e, c }) => c.gross !== e.oct).sort((a, b) => (b.c.gross - b.e.oct) - (a.c.gross - a.e.oct));
  return `<div class="compare" style="margin-top:16px"><div><small>October gross</small><b>${inr(t.oct + 61000)}</b></div>${I('arrow')}<div><small>November gross</small><b>${inr(t.gross)}</b></div></div>
  <p class="t-xs t-faint" style="margin-top:8px">October includes Farhan Ali (₹61,000), who left on 31 Oct and isn’t in this run.</p>
  <div class="table-wrap" style="margin-top:16px"><table class="table"><thead><tr><th>Employee</th><th>Reason</th><th class="r">October</th><th class="r">November</th><th class="r">Change</th></tr></thead><tbody>
  ${ch.map(({ e, c }) => `<tr data-action="open-emp" data-id="${e.key}"><td><div class="who">${avatar(e.name, 'sm', tintOf(e.key))}<div><button type="button" class="rowbtn" data-action="open-emp" data-id="${e.key}"><b>${esc(e.name)}</b></button><small>${e.eid}</small></div></div></td><td class="t-sm">${esc(changeReason(e))}</td><td class="r">${e.oct ? inr(e.oct) : '—'}</td><td class="r">${inr(c.gross)}</td><td class="r"><b>${signed(c.gross - e.oct)}</b></td></tr>`).join('')}
  </tbody></table></div>`;
}
const tabActivity = () => `<dl class="dl" style="margin-top:12px">${S.log.map((l) => `<div><dt>${esc(l.what)}<br><span class="t-xs t-faint">${esc(l.who)}</span></dt><dd class="t-sm t-muted" style="font-weight:400;white-space:nowrap">${esc(l.at)}</dd></div>`).join('')}</dl>`;


/* ---------- people ---------- */
const pad = (n) => String(n).padStart(2, '0');
EMP.forEach((e) => {
  const n = parseInt(e.eid.slice(4), 10), x = PEOPLE_EXTRA[e.key] || {};
  const roles = ROLES_BY_TEAM[e.team] || ['Associate'];
  e.role = x.role || roles[n % roles.length];
  e.start = x.start || `${2021 + (n % 5)}-${pad(1 + (n * 7) % 12)}-${pad(1 + (n * 3) % 27)}`;
  e.lwd = x.lwd || null;
  e.regime = x.regime || (n % 6 === 0 ? 'Old' : 'New');
  e.pan = ['K','M','D','N','A','P','R','T'][n % 8] + String(100 + (n * 37) % 900);
  e.uan = String(1000 + (n * 53) % 9000);
});
const tenure = (iso) => { const s = toD(iso), t = toD(CLOCK.today); let m = (t.getFullYear() - s.getFullYear()) * 12 + t.getMonth() - s.getMonth(); if (t.getDate() < s.getDate()) m--; if (m < 1) return 'New'; const y = Math.floor(m / 12), r = m % 12; return (y ? y + ' y ' : '') + (r ? r + ' m' : '').trim() || y + ' y'; };
const dLong = (iso) => { const d = toD(iso); return d.getDate() + ' ' + MON[d.getMonth()] + ' ' + d.getFullYear(); };
function empStatus(e) {
  if (e.lwd) return ['Serving notice', 'warning'];
  if (e.joined) return ['New joiner', 'success'];
  return ['Active', 'neutral'];
}
const openFor = (key) => CHECKS.filter((c) => c.people.includes(key) && !decided(c.id));
function peopleRows() {
  const q = S.pQ.trim().toLowerCase();
  let rows = EMP.slice();
  if (q) rows = rows.filter((e) => (e.name + ' ' + e.eid + ' ' + e.team + ' ' + e.role).toLowerCase().includes(q));
  if (S.pF === 'new') rows = rows.filter((e) => e.joined);
  if (S.pF === 'leaving') rows = rows.filter((e) => e.lwd);
  if (S.pF === 'attention') rows = rows.filter((e) => openFor(e.key).length);
  if (S.pCity !== 'all') rows = rows.filter((e) => e.city === S.pCity);
  if (S.pTeam !== 'all') rows = rows.filter((e) => e.team === S.pTeam);
  const { k, d } = S.pSort;
  const val = (e) => (k === 'name' ? e.name : k === 'team' ? e.team : k === 'city' ? e.city : k === 'mgr' ? MANAGERS[e.mgr] : k === 'start' ? e.start : empStatus(e)[0]);
  return rows.sort((a, b) => val(a).localeCompare(val(b)) * d);
}
function vPeople() {
  const rows = peopleRows(), all = EMP.length;
  const blr = EMP.filter((e) => e.city === 'Bengaluru').length, leaving = EMP.filter((e) => e.lwd).sort((a, b) => a.lwd.localeCompare(b.lwd));
  const joined = EMP.filter((e) => e.joined), attention = EMP.filter((e) => openFor(e.key).length);
  const teams = Object.entries(EMP.reduce((m, e) => (m[e.team] = (m[e.team] || 0) + 1, m), {})).sort((a, b) => b[1] - a[1]);
  const maxT = teams[0][1];
  const anniv = EMP.filter((e) => toD(e.start).getMonth() === 10 && toD(e.start).getFullYear() < 2026).slice(0, 4);
  const th = (k, l) => { const on = S.pSort.k === k; return `<th aria-sort="${on ? (S.pSort.d > 0 ? 'ascending' : 'descending') : 'none'}"><button type="button" class="rowbtn" data-action="psort" data-id="${k}">${l}${on ? (S.pSort.d > 0 ? ' ↑' : ' ↓') : ''}</button></th>`; };
  const seg = [['all','All', all],['new','New', joined.length],['leaving','Leaving', leaving.length],['attention','Needs attention', attention.length]];
  const teamOpts = ['all', ...teams.map((t) => t[0])];
  return `<div class="stack">
  <div class="stat-row">
    ${statCard('Headcount', String(all), `Bengaluru ${blr} · Pune ${all - blr}`)}
    ${statCard('Joined in November', String(joined.length), joined.map((e) => e.name.split(' ')[0]).join(', ') + ' · 16 Nov', true)}
    ${statCard('Leaving', String(leaving.length), leaving.length ? 'Next: ' + leaving[0].name.split(' ')[0] + ', ' + dShort(leaving[0].lwd) : 'Nobody serving notice')}
    ${statCard('Need attention', String(attention.length), attention.length ? 'Open checks before payroll lock' : 'Nothing open')}
  </div>
  <div class="runwork runwork--people">
    <section class="card" aria-labelledby="dirT">
      <h2 class="t-h3" id="dirT">Directory</h2><div class="seg seg--scroll" role="group" aria-label="Filter by status" style="margin-top:12px">${seg.map(([k, l, n]) => `<button type="button" aria-pressed="${S.pF === k}" data-action="pstat" data-id="${k}">${l} <span class="t-faint">${n}</span></button>`).join('')}</div>
      <div class="table-bar"><label class="sr" for="pQ">Search people</label><input class="input" id="pQ" type="search" placeholder="Search name, ID, team or role" value="${esc(S.pQ)}" data-input="pQ" autocomplete="off">
        <label class="sr" for="pCity">Office</label><select class="select" id="pCity" data-input="pCity">${[['all','All offices'],['Bengaluru','Bengaluru'],['Pune','Pune']].map(([k, l]) => `<option value="${k}"${S.pCity === k ? ' selected' : ''}>${l}</option>`).join('')}</select>
        <label class="sr" for="pTeam">Team</label><select class="select" id="pTeam" data-input="pTeam">${teamOpts.map((k) => `<option value="${esc(k)}"${S.pTeam === k ? ' selected' : ''}>${k === 'all' ? 'All teams' : esc(k)}</option>`).join('')}</select>
        <span class="t-sm t-muted" style="margin-left:auto" aria-live="polite">${rows.length} of ${all}</span></div>
      <div class="table-wrap"><table class="table ptable"><caption class="sr">People directory</caption><thead><tr>${th('name','Person')}${th('team','Team')}${th('start','Started')}${th('status','Status')}</tr></thead>
      <tbody>${rows.map((e) => { const st = empStatus(e), oc = openFor(e.key).length; return `<tr data-action="open-person" data-id="${e.key}"><td><div class="who">${avatar(e.name, 'sm', tintOf(e.key))}<div><button type="button" class="rowbtn" data-action="open-person" data-id="${e.key}"><b>${esc(e.name)}</b></button><small>${e.eid} · ${esc(e.role)}</small></div></div></td>
        <td>${esc(e.team)}<br><span class="t-xs t-faint">${esc(e.city)} · ${esc(MANAGERS[e.mgr])}</span></td><td class="t-sm num">${dShort(e.start)} ${toD(e.start).getFullYear()}<br><span class="t-xs t-faint">${tenure(e.start)}</span></td>
        <td>${badge(st[0], st[1])}${oc ? `<br><span class="t-xs" style="color:var(--warning-text)">${plural(oc, 'open check')}</span>` : ''}</td></tr>`; }).join('') ||
        `<tr><td colspan="4"><div class="empty" style="padding:32px"><p class="t-h3">No one matches</p><p>Clear the search or change a filter.</p>${btn('Clear filters', { size:'sm', action:'pclear' })}</div></td></tr>`}</tbody></table></div>
      <div class="table-foot"><span>Fictional people. IDs are masked in the profile.</span><span>Team column shows office · manager</span></div>
    </section>
    <aside class="stack" style="gap:16px">
      <section class="card"><h2 class="wtitle">${I('people', 'ic--sm')}By team</h2><div class="stack" style="gap:10px">${teams.map(([t, n]) => `<button type="button" class="teambar" data-action="pteam" data-id="${esc(t)}" aria-pressed="${S.pTeam === t}"><span class="teambar__l"><span>${esc(t)}</span><b class="num">${n}</b></span><span class="teambar__t"><i style="width:${Math.round(n / maxT * 100)}%"></i></span></button>`).join('')}</div></section>
      <section class="card"><h2 class="wtitle">${I('calendar', 'ic--sm')}Joining and leaving</h2>
        ${[...JOINING_SOON.map((j) => ({ date:j.date, title:j.name + ' joins', sub:j.role + ' · ' + j.city })), ...leaving.map((e) => ({ date:e.lwd, title:e.name + '’s last day', sub:e.role + ' · ' + e.city }))].sort((x, y) => x.date.localeCompare(y.date)).map(eventRow).join('')}</section>
      ${anniv.length ? `<section class="card"><h2 class="wtitle">${I('spark', 'ic--sm')}Work anniversaries in November</h2><dl class="dl">${anniv.map((e) => `<div><dt>${esc(e.name)}</dt><dd>${2026 - toD(e.start).getFullYear()} ${2026 - toD(e.start).getFullYear() === 1 ? 'year' : 'years'}</dd></div>`).join('')}</dl></section>` : ''}
    </aside>
  </div></div>`;
}
function drawerPerson(key) {
  const e = E[key], st = empStatus(e), c = calc(e), oc = openFor(key);
  return `<div class="drawer" role="dialog" aria-modal="true" aria-labelledby="dwT">
    <header class="drawer__head">${avatar(e.name, 'xl', tintOf(e.key))}<div style="min-width:0"><p class="eyebrow">${e.eid} · ${esc(e.role)}</p><h2 class="t-h2" id="dwT" tabindex="-1">${esc(e.name)}</h2><div style="margin-top:8px" class="btn-row">${badge(st[0], st[1])}<span class="t-sm t-muted">${esc(e.team)} · ${esc(e.city)}</span></div></div>${btn('Close', { v:'ghost', iconOnly:true, icon:'x', action:'close' })}</header>
    <div class="drawer__body">
      ${e.lwd ? `<div class="alert alert--warning">${I('calendar')}<div><b>Last working day ${dDay(e.lwd)}.</b> Final wages are owned by Karan Malhotra, Finance.</div></div>` : ''}
      ${oc.length ? `<section><h3 class="t-h3" style="margin-bottom:8px">Open checks</h3>${oc.map(checkRow).join('')}</section>` : ''}
      <section><h3 class="t-h3" style="margin-bottom:4px">Job</h3><dl class="dl">
        <div><dt>Role</dt><dd>${esc(e.role)}</dd></div><div><dt>Team</dt><dd>${esc(e.team)}</dd></div>
        <div><dt>Manager</dt><dd>${esc(MANAGERS[e.mgr])}</dd></div><div><dt>Office</dt><dd>${esc(e.city)}</dd></div>
        <div><dt>Started</dt><dd>${dLong(e.start)} · ${tenure(e.start)}</dd></div><div><dt>Employment</dt><dd>Full-time</dd></div></dl></section>
      <section><h3 class="t-h3" style="margin-bottom:4px">Pay this run</h3><dl class="dl">
        <div><dt>Monthly salary</dt><dd>${inr(e.monthly)}</dd></div><div><dt>November gross</dt><dd>${inr(c.gross)}</dd></div>
        <div class="total"><dt>Bank payout</dt><dd>${c.held ? 'Held' : inr(c.payout)}</dd></div><div><dt>Payroll status</dt><dd>${badge(c.status[0], c.status[1])}</dd></div></dl></section>
      <section><h3 class="t-h3" style="margin-bottom:4px">Statutory and bank</h3><dl class="dl">
        <div><dt>PAN</dt><dd class="mono">••••• ${esc(e.pan)}</dd></div><div><dt>UAN (PF)</dt><dd class="mono">•••• ${esc(e.uan)}</dd></div>
        <div><dt>Tax regime</dt><dd>${e.regime} regime</dd></div><div><dt>Professional tax state</dt><dd>${e.city === 'Bengaluru' ? 'Karnataka' : 'Maharashtra'}</dd></div>
        <div><dt>Salary account</dt><dd>Ending ${esc(e.bank)}</dd></div></dl>
        <p class="t-xs t-faint" style="margin-top:8px">Fictional identifiers, masked. Full numbers are shown only to HR with a reason logged.</p></section>
    </div>
    <footer class="drawer__foot">${btn('Close', { v:'ghost', action:'close' })}${btn('Open pay', { v:'primary', icon:'wallet', action:'open-emp', id:key })}</footer></div>`;
}

/* ---------- placeholder for routes not rebuilt yet ---------- */
const LATER = { time:['Time and attendance','clock'], leave:['Leave','calendar'], onboarding:['Onboarding','onboard'], offboarding:['Offboarding','offboard'], routines:['Routines','routines'] };
function vLater(k) {
  const [l, i] = LATER[k];
  return `<div class="card"><div class="empty"><span class="itile itile--accent">${I(i, 'ic--lg')}</span><h2 class="t-h2">${l} moves to v8 next</h2><p>This screen still lives in Naya v7.1. It will be rebuilt from the same parts: DataTable, Drawer, Badge, Card and Stepper.</p><div class="btn-row">${btn('Go to payroll', { v:'primary', action:'go', id:'payroll' })}${btn('Back to Today', { action:'go', id:'today' })}</div></div></div>`;
}

/* ---------- drawers ---------- */
function drawerCheck(id) {
  const c = CK[id], d = S.dec[id], p = c.person ? E[c.person] : null;
  const editable = S.stage === 'inputs' && isHR() && !d;
  const behalf = c.owner !== 'hr' ? `<p class="t-xs t-faint">Owner is ${esc(MANAGERS[c.owner])}. HR records the decision on their behalf in this prototype.</p>` : '';
  const ev = c.compare ? `<div class="compare"><div><small>October</small><b>${esc(c.compare[0])}</b></div>${I('arrow')}<div><small>November</small><b>${esc(c.compare[1])}</b></div></div>`
    : `<dl class="dl">${c.evidence.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>`;
  const form = editable ? `<form id="decForm" class="stack" data-id="${id}" novalidate><fieldset style="border:0;padding:0;margin:0" class="stack"><legend class="t-h3" style="margin-bottom:12px">Decision</legend>
      ${c.options.map((o, i) => `<label class="choice"><input type="radio" name="opt" value="${o.id}"${i === 0 ? ' checked' : ''}><div><b>${esc(o.label)}</b><span>${esc(o.help)}</span></div></label>`).join('')}</fieldset>
      <div class="field"><label for="decNote">${c.needsNote ? 'Why is this right? Finance sees your note.' : 'Note (optional)'}</label><textarea class="textarea" id="decNote" name="note"${c.needsNote ? ' required aria-required="true"' : ''} placeholder="${c.needsNote ? 'For example: called on the number ending 7781, Dev confirmed the change.' : 'Add context for the record'}"></textarea><span class="hint" id="decErr" role="alert"></span></div>${behalf}</form>`
    : d ? `<div class="alert alert--success">${I('check')}<div><b>${esc(c.options.find((o) => o.id === d.opt).label)}</b><br>${esc(d.note || 'No note')}<br><span class="t-xs">${esc(d.by)} · ${esc(d.at)}</span></div></div>`
    : `<div class="alert">${I('lock')}<div>${S.stage !== 'inputs' ? 'The run is locked. Unlock it to change a decision.' : 'Only HR records decisions. Finance sees them on the draft.'}</div></div>`;
  const foot = editable ? `${btn('Cancel', { v:'ghost', action:'close' })}<button type="submit" form="decForm" class="btn btn--primary">Save decision</button>`
    : d && S.stage === 'inputs' && isHR() ? `${btn('Reopen', { v:'ghost', action:'reopen', id })}${btn('Done', { v:'primary', action:'close' })}` : btn('Close', { v:'primary', action:'close' });
  return `<div class="drawer" role="dialog" aria-modal="true" aria-labelledby="dwT">
    <header class="drawer__head">${checkTile(c)}<div style="min-width:0"><p class="eyebrow">${esc(c.kind)} · ${esc(c.ref)}</p><h2 class="t-h2" id="dwT" tabindex="-1">${esc(c.title)}</h2><div style="margin-top:8px">${sevBadge(c)}</div></div>${btn('Close', { v:'ghost', iconOnly:true, icon:'x', action:'close' })}</header>
    <div class="drawer__body">
      <section class="stack" style="gap:12px"><h3 class="t-h3">What happened</h3><p>${esc(c.what)}</p>${ev}${c.todo ? `<div class="alert alert--warning">${I('alert')}<div><b>Before you decide.</b> ${esc(c.todo)}</div></div>` : ''}</section>
      ${p ? `<section class="card-head" style="border:1px solid var(--border);border-radius:var(--r-md);padding:12px 16px">${avatar(p.name, 'lg', tintOf(p.key))}<div style="min-width:0"><div class="row__title">${esc(p.name)}</div><div class="row__sub">${p.eid} · ${esc(p.team)} · ${esc(p.city)}</div></div><div class="card-head__end">${btn('Open pay', { size:'sm', action:'open-emp', id:p.key })}</div></section>` : ''}
      ${form}
    </div>
    <footer class="drawer__foot">${foot}</footer></div>`;
}
function drawerEmp(key) {
  const e = E[key], c = calc(e), checks = checksFor(key);
  const canHold = isHR() && S.stage === 'inputs';
  return `<div class="drawer" role="dialog" aria-modal="true" aria-labelledby="dwT">
    <header class="drawer__head">${avatar(e.name, 'xl', tintOf(e.key))}<div style="min-width:0"><p class="eyebrow">${e.eid} · ${esc(e.team)}</p><h2 class="t-h2" id="dwT" tabindex="-1">${esc(e.name)}</h2><div style="margin-top:8px" class="btn-row">${badge(c.status[0], c.status[1])}<span class="t-sm t-muted">${esc(e.city)} · bank ending ${esc(e.bank)}</span></div></div>${btn('Close', { v:'ghost', iconOnly:true, icon:'x', action:'close' })}</header>
    <div class="drawer__body">
      <div class="slip__net"><span class="t-muted">${c.held ? 'Held from the bank batch' : 'Bank payout'}</span><b class="num">${inr(c.held ? c.owed : c.payout)}</b></div>
      ${c.held ? `<div class="alert alert--warning">${I('pause')}<div><b>Held.</b> ${inr(c.owed)} is owed and will be paid in an off-cycle run.</div></div>` : ''}
      <section><h3 class="t-h3" style="margin-bottom:4px">Earnings</h3><dl class="dl">
        <div><dt>${e.joined ? 'Salary, 15 of 30 days' : 'Monthly salary'}</dt><dd>${inr(c.base)}</dd></div>
        ${c.incentive ? `<div><dt>One-time incentive</dt><dd>${inr(c.incentive)}</dd></div>` : ''}
        ${c.ot ? `<div><dt>Overtime, ${c.otHours} h</dt><dd>${inr(c.ot)}</dd></div>` : ''}
        ${c.lop ? `<div><dt>Loss of pay</dt><dd>${inr(-c.lop)}</dd></div>` : ''}
        <div class="total"><dt>Gross</dt><dd>${inr(c.gross)}</dd></div></dl></section>
      <section><h3 class="t-h3" style="margin-bottom:4px">Deductions</h3><dl class="dl">
        <div><dt>Employee PF, 12% of basic</dt><dd>${inr(c.pf)}</dd></div>
        ${c.esi ? `<div><dt>ESIC, 0.75%</dt><dd>${inr(c.esi)}</dd></div>` : ''}
        <div><dt>Professional tax, ${e.city === 'Bengaluru' ? 'Karnataka' : 'Maharashtra'}</dt><dd>${inr(c.pt)}</dd></div>
        <div><dt>TDS, new regime</dt><dd>${inr(c.tds)}</dd></div>
        <div class="total"><dt>Total deductions</dt><dd>${inr(c.ded)}</dd></div>
        ${c.reimb ? `<div><dt>Approved reimbursements</dt><dd>${inr(c.reimb)}</dd></div>` : ''}</dl>
        <p class="t-xs t-faint" style="margin-top:8px">Simulated with simplified rules for the prototype.</p></section>
      ${checks.length ? `<section><h3 class="t-h3" style="margin-bottom:8px">Checks on this person</h3>${checks.map(checkRow).join('')}</section>` : ''}
    </div>
    <footer class="drawer__foot">${btn('Preview payslip', { icon:'file', action:'slip', id:key })}${canHold ? (c.held ? btn('Release hold', { v:'primary', action:'unhold', id:key }) : btn('Hold payment', { v:'danger', icon:'pause', action:'hold', id:key })) : ''}</footer></div>`;
}

/* ---------- modals ---------- */
const modal = (title, body, foot, wide) => `<div class="modal${wide ? ' modal--wide' : ''}" role="dialog" aria-modal="true" aria-labelledby="mdT"><div class="card-head"><h2 class="t-h2" id="mdT" tabindex="-1">${title}</h2><div class="card-head__end">${btn('Close', { v:'ghost', iconOnly:true, icon:'x', action:'close' })}</div></div>${body}<div class="modal__foot">${foot}</div></div>`;
function mLock() {
  const t = totals(), rev = openChecks('review');
  return modal('Lock run v' + S.version + '?', `<p>Locking freezes attendance, leave and pay changes. Finance then approves this exact version.</p>
    <dl class="dl"><div><dt>People paid</dt><dd>${t.people - t.held}</dd></div><div><dt>Held</dt><dd>${t.held}</dd></div><div class="total"><dt>Bank payout</dt><dd>${inr(t.payout)}</dd></div></dl>
    ${rev.length ? `<div class="alert alert--warning">${I('alert')}<div><b>${plural(rev.length, 'review item')} still open.</b> They go to Finance on the draft: ${rev.map((r) => esc(r.title)).join('; ')}.</div></div>` : ''}`,
    btn('Cancel', { v:'ghost', action:'close' }) + btn('Lock run', { v:'primary', icon:'lock', action:'do-lock' }));
}
function mApprove() {
  const t = totals(), notes = CHECKS.filter((c) => S.dec[c.id] && S.dec[c.id].note);
  return modal('Approve November payroll', `<p>You’re approving locked run v${S.version}, prepared by Anika Sharma.</p>
    <dl class="dl"><div><dt>Gross pay</dt><dd>${inr(t.gross)}</dd></div><div><dt>Deductions</dt><dd>${inr(t.ded)}</dd></div><div><dt>Reimbursements</dt><dd>${inr(t.reimb)}</dd></div><div><dt>Held</dt><dd>${t.held ? inr(t.heldAmt) + ' · ' + t.held : 'None'}</dd></div><div class="total"><dt>Bank payout</dt><dd>${inr(t.payout)}</dd></div></dl>
    ${notes.length ? `<section><h3 class="t-h3" style="margin-bottom:4px">HR notes on this run</h3><dl class="dl">${notes.map((c) => `<div><dt>${esc(c.title)}</dt><dd style="font-weight:400;max-width:55%">${esc(S.dec[c.id].note)}</dd></div>`).join('')}</dl></section>` : ''}
    ${openChecks('review').length ? `<div class="alert alert--warning">${I('alert')}<div>${plural(openChecks('review').length, 'review item')} were not reviewed by HR.</div></div>` : ''}
    <label class="choice"><input type="checkbox" id="apOk"><div><b>I checked the totals, held payments and HR notes</b><span>Approval is recorded with your name and time.</span></div></label><span class="hint t-xs" id="apErr" role="alert" style="color:var(--danger-text)"></span>`,
    btn('Cancel', { v:'ghost', action:'close' }) + btn('Send back to HR', { action:'reject' }) + btn('Approve run', { v:'primary', icon:'shield', action:'do-approve' }), true);
}
function mRelease() {
  const t = totals();
  return modal('Release bank batch', `<p>Creates the salary transfer file for upload to the bank portal. Held people are left out.</p>
    <div class="batch"><div class="card stat" style="background:var(--bg-subtle)"><span class="stat__label">Transfers</span><span class="stat__value">${t.people - t.held}</span></div><div class="card stat" style="background:var(--bg-subtle)"><span class="stat__label">Amount</span><span class="stat__value" style="font-size:24px">${inr(t.payout)}</span></div><div class="card stat" style="background:var(--bg-subtle)"><span class="stat__label">Held</span><span class="stat__value">${t.held}</span></div></div>
    <p class="t-sm t-muted">File: MERIDIAN-SAL-NOV26-v${S.version}. The prototype doesn’t create a real file or move money.</p>`,
    btn('Cancel', { v:'ghost', action:'close' }) + btn('Release batch', { v:'primary', icon:'send', action:'do-release' }));
}
function mSlip(key) {
  const e = E[key], c = calc(e);
  return modal('Payslip preview', `<article class="slip" aria-label="Payslip for ${esc(e.name)}"><div class="slip__head"><div><p class="t-h3">${ORG.name} India Pvt Ltd</p><p class="t-sm t-muted">Payslip for November 2026 · paid ${dShort(CLOCK.payday)}</p></div><div style="text-align:right"><p class="t-strong">${esc(e.name)}</p><p class="t-sm t-muted">${e.eid} · ${esc(e.team)} · ${esc(e.city)}</p></div></div>
    <div class="slip__cols"><section><h3 class="t-sm t-strong">Earnings</h3><dl class="dl"><div><dt>Basic</dt><dd>${inr(c.basic)}</dd></div><div><dt>Allowances</dt><dd>${inr(c.gross - c.basic)}</dd></div><div class="total"><dt>Gross</dt><dd>${inr(c.gross)}</dd></div></dl></section>
    <section><h3 class="t-sm t-strong">Deductions</h3><dl class="dl"><div><dt>PF</dt><dd>${inr(c.pf)}</dd></div>${c.esi ? `<div><dt>ESIC</dt><dd>${inr(c.esi)}</dd></div>` : ''}<div><dt>Professional tax</dt><dd>${inr(c.pt)}</dd></div><div><dt>TDS</dt><dd>${inr(c.tds)}</dd></div><div class="total"><dt>Total</dt><dd>${inr(c.ded)}</dd></div></dl></section></div>
    <div class="slip__net"><span class="t-strong">Net pay${c.reimb ? ' + reimbursements' : ''}</span><b class="num">${inr(c.owed)}</b></div>
    <p class="t-xs t-faint">Fictional payslip. Bank account ending ${esc(e.bank)}. Statutory amounts simulated.</p></article>`, btn('Close', { v:'primary', action:'close' }), true);
}
function mSearch() {
  return `<div class="modal" role="dialog" aria-modal="true" aria-labelledby="mdT" style="top:12vh;transform:translateX(-50%);gap:12px"><h2 class="sr" id="mdT">Search</h2>
    <label class="sr" for="findQ">Search people, checks and pages</label><input class="input" id="findQ" type="search" placeholder="Search people, checks and pages" autocomplete="off" data-input="find" style="height:48px">
    <div id="findRes" role="listbox" aria-label="Results" class="stack" style="gap:4px"></div><p class="t-xs t-faint">Enter opens the first result · Esc closes</p></div>`;
}
function findResults(q) {
  q = q.trim().toLowerCase();
  const pages = NAV.filter((n) => n.k && (!q || n.l.toLowerCase().includes(q))).map((n) => ({ t:n.l, s:'Page', a:'go', id:n.k, i:n.i }));
  const checks = CHECKS.filter((c) => q && (c.title + ' ' + c.ref + ' ' + subject(c)).toLowerCase().includes(q)).map((c) => ({ t:c.title, s:'Check · ' + subject(c), a:'open-check', id:c.id, i:c.icon }));
  const people = EMP.filter((e) => q && (e.name + ' ' + e.eid).toLowerCase().includes(q)).slice(0, 6).map((e) => ({ t:e.name, s:'Person · ' + e.eid + ' · ' + e.city, a:'open-person', id:e.key, i:'user' }));
  const all = [...checks, ...people, ...pages].slice(0, 9);
  return all.map((r, i) => `<button type="button" class="pop opt" role="option" style="position:static;box-shadow:none;border:0;padding:0 12px" data-action="${r.a}" data-id="${r.id}"${i === 0 ? ' data-first="1"' : ''}><span class="itile" style="width:32px;height:32px">${I(r.i, 'ic--sm')}</span><span><b style="font-weight:500">${esc(r.t)}</b><small>${esc(r.s)}</small></span></button>`).join('') || `<p class="t-sm t-muted" style="padding:12px">No results for “${esc(q)}”.</p>`;
}

/* ---------- company branding (white-label header) ---------- */
const brandMark = (b, big) => b.logo
  ? `<img class="blogo${b.wide ? ' blogo--wide' : ''}${big ? ' blogo--lg' : ''}" src="${esc(b.logo)}" alt="">`
  : `<span class="bmark">${esc(ini(b.name || 'N'))}</span>`;
const brandHTML = (b) => brandMark(b) + (b.logo && b.wide ? `<span class="sr">${esc(b.name)}</span>` : `<span class="bname"><b>${esc(b.name)}</b><small>${esc(b.label)}</small></span>`);
let draft = null;
function mBrand() {
  const b = draft;
  return modal('Company branding', `<p class="t-sm t-muted">Your logo and name replace Naya’s at the top of the app for everyone in this workspace. In this prototype they’re saved in this browser only.</p>
    <div class="brand-preview" aria-label="Preview"><span class="t-xs t-faint">Preview</span><div class="brand--preview">${brandHTML(b)}</div></div>
    <div class="field"><label for="bName">Company name</label><input class="input" id="bName" maxlength="40" value="${esc(b.name)}" data-input="bName" autocomplete="organization"><span class="hint">Shown beside a square logo, and as the logo’s text for screen readers.</span></div>
    <div class="field"><label for="bLabel">Header line</label><input class="input" id="bLabel" maxlength="40" value="${esc(b.label)}" data-input="bLabel" placeholder="India workspace"><span class="hint">A short line under the name, such as an entity or region.</span></div>
    <div class="field"><label for="bLogo">Logo</label><input class="input" id="bLogo" type="file" accept="image/png,image/jpeg,image/svg+xml,image/webp" style="padding-top:8px;height:auto;min-height:40px;border-radius:var(--r-sm)"><span class="hint" id="bHint">PNG, SVG, JPG or WebP, up to 500 KB. A wide logo (wordmark) is shown on its own; a square one sits next to the name.</span></div>
    ${b.logo ? btn('Remove logo', { v:'ghost', size:'sm', icon:'x', action:'brand-nologo' }) : ''}`,
    btn('Reset to default', { v:'ghost', action:'brand-reset' }) + btn('Cancel', { action:'close' }) + btn('Save branding', { v:'primary', action:'brand-save' }));
}
const refreshBrandPreview = () => { const p = $('.brand--preview'); if (p) p.innerHTML = brandHTML(draft); };

/* ---------- profile menu (role, theme, mode) ---------- */
const THEMES = [['lime','Lime and sky','#dfff59','#8acbe0'],['ocean','Ocean','#a8e6f5','#ffd66b'],['forest','Forest','#cdeec0','#0d6b55'],['saffron','Saffron','#ffcf6e','#b04e0c']];
function menuHTML() {
  return `<div class="pop" role="dialog" aria-label="Profile and appearance" id="menu" style="left:${innerWidth < 761 ? 12 : 100}px;bottom:${innerWidth < 761 ? 88 : 24}px;position:fixed">
    <h4>View as</h4>${Object.values(USERS).map((u) => `<button type="button" class="opt" role="menuitemradio" aria-checked="${S.role === u.id}" data-action="role" data-id="${u.id}">${avatar(u.name, 'sm', u.id === 'fin' ? 1 : null)}<span>${esc(u.name)}<small>${esc(u.role)}</small></span>${S.role === u.id ? I('check', 'ic--sm') : ''}</button>`).join('')}
    <hr class="divider" style="margin:8px 0"><h4>Theme</h4><div class="swatches" role="radiogroup" aria-label="Theme">${THEMES.map(([k, l, a, b]) => `<button type="button" class="swatch" role="radio" aria-checked="${S.theme === k}" aria-label="${l}" title="${l}" data-action="theme" data-id="${k}"><span style="background:linear-gradient(135deg,${a} 50%,${b} 50%)"></span></button>`).join('')}</div>
    <h4>Mode</h4><div style="padding:4px 12px 8px"><div class="seg" role="group" aria-label="Mode">${[['light','Light'],['dark','Dark'],['system','System']].map(([k, l]) => `<button type="button" aria-pressed="${S.mode === k}" data-action="mode" data-id="${k}">${l}</button>`).join('')}</div></div>
    <hr class="divider" style="margin:8px 0">${isHR() ? `<button type="button" class="opt" data-action="brand">${brandMark(S.brand)}<span>Company branding<small>Logo and name at the top</small></span></button>` : ''}<button type="button" class="opt" data-action="reset">${I('refresh', 'ic--sm')}<span>Reset demo data</span></button></div>`;
}

/* ---------- Naya Assist (scripted prototype) ---------- */
const CHIPS = [['blocking','What blocks lock?'],['dev','Explain Dev’s bank change'],['remind','Draft a reminder to managers'],['diff','What changed on October?']];
function assistAnswer(kind, text) {
  const t = totals();
  if (kind === 'blocking') {
    const c = critOpen();
    if (!c.length) return { html:`<p>Nothing blocks lock. ${openChecks('review').length ? plural(openChecks('review').length, 'review item') + ' will go to Finance on the draft.' : 'Every check has a decision.'}</p>`, trace:['Read 9 checks on run v' + S.version] };
    return { html:`<p>${plural(c.length, 'check')} block lock before the ${dShort(CLOCK.cutoff)} cutoff:</p><ul>${c.map((x) => `<li><span><b>${esc(x.title)}</b> · ${esc(subject(x))}. Owner ${esc(MANAGERS[x.owner])}.</span></li>`).join('')}</ul><div class="btn-row">${btn('Open the first one', { size:'sm', action:'open-check', id:c[0].id })}</div>`, trace:['Read 9 checks on run v' + S.version, 'Sorted by what blocks lock'] };
  }
  if (kind === 'dev') return { html:`<p>Dev Shah changed his salary account from ending 7310 to 2093 in self-service on 12 Nov, 18 days before payday. His pay is unchanged at ${inr(calc(E.dev).payout)}.</p><p>A new account close to payday is a common fraud pattern, so confirm it with Dev on the number already on file, ending 7781. Don’t use contact details from the change request.</p><div class="btn-row">${btn('Open the check', { size:'sm', action:'open-check', id:'devbank' })}</div>`, trace:['Read BNK-0412 and the self-service change log','Compared with October bank details'] };
  if (kind === 'remind') {
    const by = {}; critOpen().filter((c) => c.owner !== 'hr').forEach((c) => { (by[c.owner] = by[c.owner] || []).push(c); });
    const owners = Object.keys(by);
    if (!owners.length) return { html:'<p>No manager has an open item. Nothing to send.</p>', trace:['Read open checks'] };
    const msg = owners.map((o) => `Hi ${MANAGERS[o].split(' ')[0]}, November payroll locks at cutoff on ${dDay(CLOCK.cutoff)}. Please decide: ${by[o].map((c) => c.title.toLowerCase() + ' for ' + E[c.person].name + ' (' + c.ref + ')').join('; ')}. Thanks, Anika`).join('\n\n');
    return { html:`<p>I drafted one message per manager. Nothing is sent until you choose to.</p><div class="proposal"><b class="t-sm">${plural(owners.length, 'message')} · Slack or email</b><pre id="draftMsg">${esc(msg)}</pre><div class="btn-row">${btn('Copy text', { size:'sm', icon:'copy', action:'copy-draft' })}${btn('Log as sent', { v:'primary', size:'sm', action:'log-remind' })}</div><p class="t-xs t-faint">The prototype doesn’t send messages. Log as sent records that you sent them yourself.</p></div>`, trace:['Read open checks owned by managers','Grouped by owner'] };
  }
  if (kind === 'diff') {
    const ch = EMP.filter((e) => calc(e).gross !== e.oct);
    return { html:`<p>Gross pay is ${inr(t.gross)}, ${signed(t.gross - t.oct)} on the same people in October. ${plural(ch.length, 'person', 'people')} changed:</p><ul>${ch.slice(0, 6).map((e) => `<li><span><b>${esc(e.name)}</b> ${signed(calc(e).gross - e.oct)} · ${esc(changeReason(e))}</span></li>`).join('')}</ul><div class="btn-row">${btn('Open changes', { size:'sm', action:'go', id:'payroll-changes' })}</div>`, trace:['Compared 72 people with October'] };
  }
  const q = (text || '').toLowerCase();
  const p = EMP.find((e) => q.includes(e.name.toLowerCase().split(' ')[0].toLowerCase()) && q.length > 2);
  if (p) { const c = calc(p); return { html:`<p><b>${esc(p.name)}</b> (${p.eid}, ${esc(p.city)}): gross ${inr(c.gross)}, deductions ${inr(c.ded)}, bank payout ${c.held ? 'held' : inr(c.payout)}. Status: ${esc(c.status[0])}.</p><div class="btn-row">${btn('Open pay', { size:'sm', action:'open-emp', id:p.key })}</div>`, trace:['Read ' + p.eid + ' on run v' + S.version] }; }
  return { html:'<p>In this prototype I can answer about this run: what blocks lock, a person’s pay, changes on October, or draft reminders. Try a name, like “Asha”.</p>', trace:[] };
}
function agentHTML() {
  if (!S.thread.length) { const c = critOpen().length, r = openChecks('review').length; S.thread.push({ who:'naya', trace:['Read run v' + S.version + ' · 72 people · 9 checks'], html:`<p>${c ? `<b>${plural(c, 'check')} block lock</b>${r ? ` and ${r} need review` : ''}. Cutoff is ${rel(CLOCK.cutoff)}, ${dDay(CLOCK.cutoff)}.` : 'Nothing blocks lock.'}</p><div class="btn-row">${btn('Show what blocks lock', { size:'sm', action:'ask', id:'blocking' })}</div>` }); }
  return `<div class="agent__head"><span class="itile itile--accent">${I('spark')}</span><div><h2 class="t-h3" id="agT" tabindex="-1">Naya Assist</h2><p>Reads and drafts. People approve.</p></div>${btn('Close Naya Assist', { v:'ghost', iconOnly:true, icon:'x', action:'agent-close' })}</div>
  <div class="agent__body" id="thread" aria-live="polite">${S.thread.map((m) => m.who === 'me' ? `<div class="msg msg--me">${esc(m.text)}</div>` :
    `<div class="msg msg--naya"><span class="by"><i>N</i>Naya</span>${m.trace && m.trace.length ? `<div class="trace">${m.trace.map((x) => `<span>${esc(x)}</span>`).join('')}</div>` : ''}${m.html}</div>`).join('')}</div>
  <div class="agent__foot"><div class="chips">${CHIPS.map(([k, l]) => `<button type="button" class="chip" data-action="ask" data-id="${k}">${l}</button>`).join('')}</div>
    <form class="ask" id="askForm"><label class="sr" for="askIn">Ask Naya</label><input class="input" id="askIn" placeholder="Ask about this run" autocomplete="off"><button class="btn btn--primary btn--icon" type="submit" aria-label="Send">${I('send', 'ic--sm')}</button></form></div>`;
}

/* ---------- render ---------- */
let lastRoute = '';
function applyLook() {
  const root = document.documentElement;
  root.dataset.theme = S.theme;
  const dark = S.mode === 'dark' || (S.mode === 'system' && matchMedia('(prefers-color-scheme: dark)').matches);
  root.dataset.mode = dark ? 'dark' : 'light';
}
function render() {
  applyLook();
  if (S.agentOpen === null) S.agentOpen = innerWidth >= 1600;
  const r = route();
  $('#nav').innerHTML = '<span class="nav-group">Workspace</span>' + NAV.map((n) => n.sep ? '<span class="nav-sep" aria-hidden="true"></span><span class="nav-group">Lifecycle</span>' :
    `<a class="nav-item${LATER[n.k] ? ' later' : ''}" href="#${n.k}"${r.k === n.k ? ' aria-current="page"' : ''}><span class="nav-ic">${I(n.i)}</span><span>${n.l}</span>${navCount(n.k) ? `<span class="count" aria-label="${navCount(n.k)} open">${navCount(n.k)}</span>` : ''}</a>`).join('');
  $('#brand').innerHTML = brandHTML(S.brand);
  $('#brand').setAttribute('aria-label', S.brand.name + ', Today');
  $('#mbrand').innerHTML = brandMark(S.brand);
  $('#mbrand').setAttribute('aria-label', S.brand.name + ', Today');
  document.title = S.brand.name + ' · Naya';
  $('#me').innerHTML = avatar(me().name, 'lg', S.role === 'fin' ? 1 : null);
  $('#meName').innerHTML = `<b>${esc(me().name)}</b><small>${esc(me().role)}</small>`;
  void 0; // = NAV.filter((n) => n.k).map((n) => `<a href="#${n.k}"${r.k === n.k ? ' aria-current="page"' : ''}>${n.l}${navCount(n.k) ? ` <span class="count">${navCount(n.k)}</span>` : ''}</a>`).join('');

  $('#me').setAttribute('aria-label', 'Profile and appearance, signed in as ' + me().name);
  const titles = { today:['November payroll', ''], people:['People', 'One record per person · Meridian India'], payroll:['November payroll', 'Inputs, checks, lock, Finance approval, payment and payslips.'] };
  const [h, p] = titles[r.k] || [LATER[r.k][0], 'Coming in the next v8 pass.'];
  $('#greet').innerHTML = r.k === 'today' ? `<div class="v10-title"><h1 id="h1" tabindex="-1">${esc(h)}</h1><span class="v10-cutoff">Input cutoff ${dShort(CLOCK.cutoff)}, ${rel(CLOCK.cutoff)}</span></div>${stageBar()}` : `<h1 id="h1" tabindex="-1">${esc(h)}</h1><p>${esc(p)}</p>`;
  $('#runchip').innerHTML = `${I('calendar', 'ic--sm')}<span>Cutoff <b>${dShort(CLOCK.cutoff)}</b> · ${rel(CLOCK.cutoff)}</span>`;
  const page = $('#page');
  const st = page.scrollTop;
  page.innerHTML = r.k === 'today' ? vTodayB() : r.k === 'people' ? vPeople() : r.k === 'payroll' ? vPayroll(r.sub) : vLater(r.k);
  const key = r.k + (r.sub || '');
  if (key !== lastRoute) { page.scrollTop = 0; if (lastRoute) $('#h1').focus({ preventScroll:true }); lastRoute = key; } else page.scrollTop = st;
  const ag = $('#agent');
  ag.hidden = !S.agentOpen;
  if (S.agentOpen) { ag.innerHTML = agentHTML(); const th = $('#thread'); th.scrollTop = th.scrollHeight; }
  document.querySelectorAll('[data-agent-toggle]').forEach((b) => b.setAttribute('aria-expanded', String(S.agentOpen)));
  const dk = [['today','Today','home'],['payroll','Payroll','wallet'],['people','People','people']];
  $('#dock').innerHTML = dk.map(([k, l, i]) => `<a href="#${k}"${r.k === k ? ' aria-current="page"' : ''}>${I(i)}${l}${navCount(k) ? `<span class="count">${navCount(k)}</span>` : ''}</a>`).join('') +
    `<button type="button" data-action="agent-toggle" data-agent-toggle aria-expanded="${S.agentOpen}">${I('spark')}Ask</button><button type="button" data-action="menu" aria-haspopup="dialog">${I('menu')}More</button>`;
  save();
}

/* ---------- overlays: one at a time, focus trapped, Esc closes ---------- */
let returnFocus = null;
function openOverlay(html) {
  closeOverlay(true);
  returnFocus = document.activeElement;
  const root = $('#overlay');
  root.innerHTML = `<div class="scrim" data-action="close"></div>${html}`;
  const t = root.querySelector('#findQ') || root.querySelector('[tabindex="-1"]') || root.querySelector('button');
  t && t.focus();
}
function closeOverlay(silent) {
  const root = $('#overlay'); if (!root.innerHTML) return;
  root.innerHTML = '';
  if (!silent && returnFocus && document.contains(returnFocus)) returnFocus.focus();
}
const refreshOverlay = (fn, id) => { if ($('#overlay').innerHTML) { $('#overlay').innerHTML = `<div class="scrim" data-action="close"></div>${fn(id)}`; const f = $('#overlay [tabindex="-1"]'); f && f.focus(); } };
function toast(msg) {
  const el = document.createElement('div'); el.className = 'toast'; el.textContent = msg;
  $('#toasts').appendChild(el); setTimeout(() => el.remove(), 3200);
}
let menuOpen = false;
function toggleMenu(force) {
  menuOpen = force ?? !menuOpen;
  $('#menuRoot').innerHTML = menuOpen ? menuHTML() : '';
  if (menuOpen) { const f = $('#menu button'); f && f.focus(); }
}

/* ---------- actions ---------- */
const A = {
  go: (id) => { closeOverlay(true); toggleMenu(false); location.hash = '#' + id; },
  'open-check': (id) => { toggleMenu(false); openOverlay(drawerCheck(id)); },
  'open-emp': (id) => { toggleMenu(false); openOverlay(drawerEmp(id)); },
  close: () => closeOverlay(),
  tab: (id) => { S.tab = id; if (route().k !== 'payroll' || route().sub) history.replaceState(null, '', '#payroll'); render(); const t = $('#tab-' + id); t && t.focus(); },
  sort: (id) => { S.sort = { k:id, d: S.sort.k === id ? -S.sort.d : 1 }; render(); },
  'open-person': (id) => { toggleMenu(false); openOverlay(drawerPerson(id)); },
  pstat: (id) => { S.pF = id; render(); },
  pteam: (id) => { S.pTeam = S.pTeam === id ? 'all' : id; render(); },
  psort: (id) => { S.pSort = { k:id, d: S.pSort.k === id ? -S.pSort.d : 1 }; render(); },
  pclear: () => { S.pQ = ''; S.pF = 'all'; S.pCity = 'all'; S.pTeam = 'all'; render(); },
  'ready-city': (id) => { S.readyCity = id; render(); },
  reopen: (id) => { const d = S.dec[id], o = d && CK[id].options.find((x) => x.id === d.opt); if (o && o.hold) delete S.holds[o.hold]; delete S.dec[id]; log('Reopened ' + CK[id].ref + '.'); render(); refreshOverlay(drawerCheck, id); },
  hold: (id) => { S.holds[id] = true; log('Held ' + E[id].name + '’s pay from the bank batch.'); render(); refreshOverlay(drawerEmp, id); toast('Payment held. Paid later in an off-cycle run.'); },
  unhold: (id) => { delete S.holds[id]; log('Released hold on ' + E[id].name + '’s pay.'); render(); refreshOverlay(drawerEmp, id); toast('Hold released'); },
  slip: (id) => openOverlay(mSlip(id)),
  lock: () => openOverlay(mLock()),
  'do-lock': () => { S.stage = 'locked'; S.lockedAt = stamp(); log('Locked run v' + S.version + '. Sent to Finance for approval.'); closeOverlay(); render(); toast('Run locked. Karan Malhotra can approve.'); },
  unlock: () => { S.stage = 'inputs'; S.version += 1; log('Unlocked run. Editing as v' + S.version + '.'); render(); toast('Unlocked as v' + S.version); },
  approve: () => openOverlay(mApprove()),
  'do-approve': () => { if (!$('#apOk').checked) { $('#apErr').textContent = 'Tick the box to confirm you checked the run.'; $('#apOk').focus(); return; } S.stage = 'approved'; S.approvedAt = stamp(); log('Approved run v' + S.version + '.'); closeOverlay(); render(); toast('Approved. Release the bank batch next.'); },
  reject: () => { S.stage = 'inputs'; S.version += 1; log('Sent run back to HR. Now v' + S.version + '.'); closeOverlay(); render(); toast('Sent back to HR'); },
  release: () => openOverlay(mRelease()),
  'do-release': () => { S.stage = 'released'; S.releasedAt = stamp(); log('Released bank batch MERIDIAN-SAL-NOV26-v' + S.version + '.'); closeOverlay(); render(); toast('Batch released. Record the bank confirmation when it arrives.'); },
  paid: () => { S.stage = 'paid'; S.paidAt = stamp(); log('Recorded bank confirmation for all transfers.'); render(); toast('Payment confirmed'); },
  publish: () => { S.stage = 'published'; S.publishedAt = stamp(); log('Published ' + (totals().people) + ' payslips to self-service.'); render(); toast('Payslips published'); },
  ask: (id) => { S.agentOpen = true; const chip = CHIPS.find((c) => c[0] === id); S.thread.push({ who:'me', text: chip ? chip[1] : id }, { who:'naya', ...assistAnswer(id) }); render(); },
  'agent-toggle': () => { S.agentOpen = !S.agentOpen; render(); if (S.agentOpen) $('#askIn').focus(); },
  'agent-close': () => { S.agentOpen = false; render(); const b = $('.ask-btn'); b && b.focus(); },
  'copy-draft': () => { const t = $('#draftMsg'); if (!t) return; navigator.clipboard.writeText(t.textContent).then(() => toast('Copied'), () => toast('Copy blocked. Select the text instead.')); },
  'log-remind': () => { log('Logged manager reminders as sent by Anika Sharma.'); S.thread.push({ who:'naya', html:'<p>Logged. I’ll show the reminder on each check’s activity.</p>', trace:[] }); render(); },
  find: () => { toggleMenu(false); openOverlay(mSearch()); $('#findRes').innerHTML = findResults(''); },
  menu: () => toggleMenu(),
  role: (id) => { S.role = id; log('Switched view to ' + USERS[id].name + '.', 'Prototype'); toggleMenu(false); render(); toast('Viewing as ' + USERS[id].name); },
  theme: (id) => { S.theme = id; render(); toggleMenu(true); },
  mode: (id) => { S.mode = id; render(); toggleMenu(true); },
  brand: () => { toggleMenu(false); draft = { ...S.brand }; openOverlay(mBrand()); },
  'brand-nologo': () => { draft.logo = null; draft.wide = false; refreshOverlay(mBrand); },
  'brand-reset': () => { draft = { ...DEFAULT_BRAND }; refreshOverlay(mBrand); },
  'brand-save': () => { draft.name = (draft.name || '').trim(); if (!draft.name) { $('#bHint').textContent = 'Add a company name.'; $('#bName').focus(); return; }
    S.brand = { ...draft, label:(draft.label || '').trim() }; try { save(); } catch (e) {} log('Updated company branding.'); closeOverlay(); render(); toast('Branding saved'); },
  reset: () => { const keep = { theme:S.theme, mode:S.mode, brand:S.brand }; S = Object.assign(fresh(), keep); toggleMenu(false); render(); toast('Demo data reset'); }
};

document.addEventListener('click', (ev) => {
  const el = ev.target.closest('[data-action]');
  if (menuOpen && !ev.target.closest('#menu') && !ev.target.closest('[data-action="menu"]')) toggleMenu(false);
  if (!el) return;
  if (el.getAttribute('aria-disabled') === 'true') return;
  const fn = A[el.dataset.action];
  if (fn) { ev.preventDefault(); ev.stopPropagation(); fn(el.dataset.id, el); }
});
document.addEventListener('input', (ev) => {
  const k = ev.target.dataset.input;
  if (k === 'bName' || k === 'bLabel') { draft[k === 'bName' ? 'name' : 'label'] = ev.target.value; refreshBrandPreview(); return; }
  if (['regQ','regF','pQ','pCity','pTeam'].includes(k)) { S[k] = ev.target.value; const pos = ev.target.selectionStart; render(); const el = $('#' + k); if (el) { el.focus(); if (k === 'regQ' || k === 'pQ') el.setSelectionRange(pos, pos); } }
  if (k === 'find') $('#findRes').innerHTML = findResults(ev.target.value);
});
document.addEventListener('change', (ev) => {
  if (ev.target.id !== 'bLogo' || !ev.target.files[0]) return;
  const f = ev.target.files[0], hint = $('#bHint');
  if (!/^image\/(png|jpeg|svg\+xml|webp)$/.test(f.type)) { hint.textContent = 'Use a PNG, SVG, JPG or WebP file.'; return; }
  if (f.size > 500 * 1024) { hint.textContent = 'That file is ' + Math.round(f.size / 1024) + ' KB. Use one under 500 KB.'; return; }
  const r = new FileReader();
  r.onload = () => { const img = new Image(); img.onload = () => { draft.logo = r.result; draft.wide = img.naturalWidth / Math.max(img.naturalHeight, 1) > 1.6; refreshOverlay(mBrand); const h = $('#bHint'); if (h) h.textContent = draft.wide ? 'Wide logo detected: it’s shown on its own, without the name.' : 'Square logo: it sits next to the name.'; };
    img.onerror = () => { hint.textContent = 'That image couldn’t be read. Try another file.'; }; img.src = r.result; };
  r.readAsDataURL(f);
});
document.addEventListener('submit', (ev) => {
  ev.preventDefault();
  if (ev.target.id === 'askForm') { const v = $('#askIn').value.trim(); if (!v) return; S.thread.push({ who:'me', text:v }, { who:'naya', ...assistAnswer('free', v) }); render(); $('#askIn').focus(); }
  if (ev.target.id === 'decForm') {
    const id = ev.target.dataset.id, c = CK[id], fd = new FormData(ev.target), opt = fd.get('opt'), note = (fd.get('note') || '').trim();
    if (c.needsNote && !note) { $('#decErr').textContent = 'Add a note. Finance reads it before approving.'; $('#decNote').focus(); return; }
    S.dec[id] = { opt, note, by: me().name + (c.owner !== 'hr' ? ' for ' + MANAGERS[c.owner] : ''), at: stamp() };
    const o = c.options.find((x) => x.id === opt);
    if (o.hold) S.holds[o.hold] = true;
    log(c.ref + ': ' + o.label + (note ? '. Note: ' + note : '.'));
    closeOverlay(); render();
    const nx = critOpen()[0];
    toast(nx ? 'Saved. ' + plural(critOpen().length, 'check') + ' left before lock.' : 'Saved. Nothing blocks lock.');
  }
});
document.addEventListener('keydown', (ev) => {
  if ((ev.metaKey || ev.ctrlKey) && ev.key.toLowerCase() === 'k') { ev.preventDefault(); A.find(); return; }
  if (ev.key === 'Escape') { if (menuOpen) { toggleMenu(false); $('#me').focus(); } else closeOverlay(); return; }
  if (ev.key === 'Enter' && ev.target.id === 'findQ') { const f = $('#findRes [data-first]'); f && f.click(); return; }
  if (ev.target.getAttribute && ev.target.getAttribute('role') === 'tab' && (ev.key === 'ArrowRight' || ev.key === 'ArrowLeft')) {
    const tabs = [...document.querySelectorAll('[role="tab"]')], i = tabs.indexOf(ev.target), n = tabs[(i + (ev.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length];
    A.tab(n.dataset.id); return;
  }
  if (ev.key === 'Tab') { /* keep focus inside an open dialog */
    const dlg = $('#overlay [role="dialog"]') || (menuOpen && $('#menu')); if (!dlg) return;
    const f = [...dlg.querySelectorAll('button,input,textarea,select,a[href],[tabindex="0"]')].filter((x) => !x.disabled && x.offsetParent !== null);
    if (!f.length) return; const first = f[0], last = f[f.length - 1];
    if (ev.shiftKey && document.activeElement === first) { ev.preventDefault(); last.focus(); } else if (!ev.shiftKey && document.activeElement === last) { ev.preventDefault(); first.focus(); }
  }
});
addEventListener('hashchange', () => { closeOverlay(true); render(); });
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => S.mode === 'system' && applyLook());
render();
})();

