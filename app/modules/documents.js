/* Naya module screen: documents. Registers with NayaApp.register; loads after app/screens.js.
   Routes: #documents (All documents), #documents-signatures, #documents-requests, #documents-templates, #documents-policies, #documents-doc-<id>. */
(function () {
  'use strict';
  var D = window.NayaData, X = D.docs;
  var TABS = [['all', 'All documents'], ['signatures', 'Signatures'], ['requests', 'Requests'], ['templates', 'Templates and letters'], ['policies', 'Company policies']];
  var first = function (n) { return String(n || '').split(' ')[0]; };
  var INR = new Intl.NumberFormat('en-IN');
  var inr = function (n) { return '₹' + INR.format(n); };
  var longDate = function (iso) { var p = String(iso).split('-'); return +p[2] + ' ' + ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][+p[1] - 1] + ' ' + p[0]; };
  function esc(v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  var plural = function (n, one, many) { return n + ' ' + (n === 1 ? one : many || one + 's'); };
  var ME = function () { return D.me.name; };
  var timerless = null;

  function stat(label, value) { return '<div class="n-kpi"><dt class="n-kpi__label">' + esc(label) + '</dt><dd class="n-kpi__value">' + value + '</dd></div>'; }
  function personCell(api, key) {
    var p = D.person[key], info = X.personInfo(key); if (!info) return esc(key);
    var nm = info.name.replace(' (joining)', '');
    return p ? '<button type="button" class="n-tb__person" data-go="person-' + esc(key) + '">' + api.avatar(p, 'n-avatar--sm') + '<span>' + esc(nm) + '</span></button>' : '<span class="n-tb__person">' + api.avatar({ name: nm }, 'n-avatar--sm') + '<span>' + esc(nm) + '</span></span>';
  }
  /* a date in a table: the year shows when it isn't this year; an empty cell is a dash that reads as what is missing */
  var dateY = function (api, k) { return api.dayLabel(k) + (String(k).slice(0, 4) !== D.today.slice(0, 4) ? ' ' + String(k).slice(0, 4) : ''); };
  var nil = function (what) { return '<span class="n-muted" aria-hidden="true">–</span><span class="sr">' + esc(what) + '</span>'; };
  var statusBadge = function (api, s) { return api.badge(s, X.TONE[s]); };
  /* terms inside a letter: plain text in the body face; amounts keep tabular figures (n-doc's own n-dl sets every value in mono) */
  function termsTable(rows, label) {
    return '<div class="n-table-wrap" tabindex="0" role="region" aria-label="' + esc(label) + '"><table class="n-table dc-terms"><caption class="sr">' + esc(label) + '</caption><thead><tr><th scope="col">Term</th><th scope="col">Detail</th></tr></thead><tbody>' +
      rows.map(function (r) { return '<tr><th scope="row">' + esc(r[0]) + '</th><td' + (/^₹/.test(String(r[1])) ? ' class="n-num"' : '') + '>' + esc(r[1]) + '</td></tr>'; }).join('') + '</tbody></table></div>';
  }
  /* Annexure A: the CTC breakdown from the payroll salary structure (X.annexOf) */
  function annexTable(annex, name) {
    if (!annex) return '';
    return '<section class="dc-annex" aria-label="Annexure A"><h4>Annexure A · Cost to company</h4><div class="n-table-wrap" tabindex="0" role="region" aria-label="Cost to company breakdown"><table class="n-table dc-terms"><caption class="sr">Cost to company breakdown for ' + esc(name) + '</caption><thead><tr><th scope="col">Component</th><th scope="col" class="n-r">Monthly</th><th scope="col" class="n-r">Yearly</th></tr></thead><tbody>' +
      annex.map(function (l) { return '<tr><th scope="row">' + esc(l.label) + '</th><td class="n-r n-num">' + esc(inr(l.month)) + '</td><td class="n-r n-num">' + esc(inr(l.year)) + '</td></tr>'; }).join('') + '</tbody></table></div><p class="n-doc__foot">Gross salary is the structure payroll pays every month: basic 60%, HRA 30%, special allowance the rest. Amounts are before tax and employee deductions.</p></section>';
  }
  /* a letter that can't go out yet: the reason, and a link to where the missing pay is recorded */
  function blockedNote(api, g) {
    return '<div class="n-alert n-alert--warning" role="note">' + api.icon('alert', 'ic--sm') + '<div><b>Can’t be signed yet.</b> <span>' + esc(g.blocked) + '</span> <a class="linkbtn" href="#' + esc(g.payRoute) + '" data-go="' + esc(g.payRoute) + '">' + esc(g.payLabel || 'Record the pay') + '</a></div></div>';
  }
  var daysSince = function (iso) { return iso ? Math.round((Date.UTC.apply(null, D.today.split('-').map(function (v, i) { return i === 1 ? +v - 1 : +v; })) - Date.UTC.apply(null, iso.split('-').map(function (v, i) { return i === 1 ? +v - 1 : +v; }))) / 864e5) : 0; };

  /* ---------- All documents ---------- */
  function allPanel(api) {
    var c = X.counts();
    var tiles = '<dl class="n-kpis">' + stat('Waiting for signature', c.waiting) + stat('Not submitted', c.notSubmitted) + stat('Expiring in 60 days', c.expiringSoon) + stat('Expired', c.expired) + '</dl>';
    var table = api.table('documents-all', {
      label: 'Documents', rowHeader: true, sort: 'person', rows: X.all(), empty: 'No documents match.',
      views: [['all', 'All documents', function () { return true; }], ['wait', 'Waiting for signature', function (d) { return d.status === 'Waiting for signature'; }], ['missing', 'Not submitted', function (d) { return d.status === 'Not submitted'; }], ['soon', 'Expiring in 60 days', function (d) { return d.status === 'Expiring soon'; }], ['expired', 'Expired', function (d) { return d.status === 'Expired'; }], ['check', 'Needs check', function (d) { return d.status === 'Needs check'; }]],
      cols: [
        { k: 'title', label: 'Document', fixed: true, fmt: function (d) { return '<button type="button" class="linkbtn" data-mact="opendoc" data-v="' + esc(d.id) + '">' + esc(d.title) + '</button>'; } },
        { k: 'person', label: 'Person', get: function (d) { return d.personName; }, fmt: function (d) { return personCell(api, d.person); } },
        { k: 'category', label: 'Category', filter: true },
        { k: 'status', label: 'Status', filter: true, fmt: function (d) { return statusBadge(api, d.status); } },
        { k: 'date', label: 'Date', get: function (d) { return d.date || ''; }, fmt: function (d) { return d.date ? esc(dateY(api, d.date)) : nil('No date'); }, csv: function (d) { return d.date || ''; }, find: function (d) { return d.date ? dateY(api, d.date) + ' ' + d.date : ''; } },
        { k: 'expiry', label: 'Expires', get: function (d) { return d.expiry || ''; }, fmt: function (d) { return d.expiry ? esc(api.dayLabel(d.expiry) + ' ' + d.expiry.slice(0, 4)) : '<span class="n-muted">Does not expire</span>'; }, csv: function (d) { return d.expiry || ''; }, find: function (d) { return d.expiry ? api.dayLabel(d.expiry) + ' ' + d.expiry : ''; } }
      ] });
    return tiles + '<section class="n-plate dc-table" aria-label="All documents">' + table + '</section>';
  }

  /* ---------- Signatures ---------- */
  function signRows() { return X.all().filter(function (d) { return d.status === 'Waiting for signature'; }); }
  function signaturesPanel(api) {
    var rows = signRows(), c = X.counts(), late = rows.filter(function (d) { return daysSince(d.date) > 7; }).length;
    var tiles = '<dl class="n-kpis">' + stat('Waiting on you', c.waitingOnMe) + stat('Waiting on employees', c.waitingOnOthers) + stat('Waiting over 7 days', late) + '</dl>';
    var others = rows.filter(function (d) { var w = X.waitingOn(d); return w && w.name !== ME(); });
    var bulk = others.length > 1 ? '<div class="dc-bulk"><button type="button" class="n-btn n-btn--secondary" data-mact="remindall" id="remind-all">' + api.icon('bell', 'ic--sm') + 'Remind all ' + others.length + ' people</button></div>' : '';
    var table = api.table('documents-sign', {
      label: 'Signatures', rowHeader: true, sort: 'since', dir: -1, rows: rows, empty: 'Nothing is waiting for a signature.',
      views: [['all', 'All waiting', function () { return true; }], ['me', 'Waiting on you', function (d) { var w = X.waitingOn(d); return w && w.name === ME(); }], ['emp', 'Waiting on employees', function (d) { var w = X.waitingOn(d); return w && w.name !== ME(); }]],
      cols: [
        { k: 'title', label: 'Document', fixed: true, fmt: function (d) { return '<button type="button" class="linkbtn" data-mact="opendoc" data-v="' + esc(d.id) + '">' + esc(d.title) + '</button>'; } },
        { k: 'person', label: 'Person', get: function (d) { return d.personName; }, fmt: function (d) { return personCell(api, d.person); } },
        { k: 'on', label: 'Waiting on', filter: true, get: function (d) { var w = X.waitingOn(d); return w.name === ME() ? 'You' : w.name; } },
        { k: 'order', label: 'Signer', get: function (d) { var w = X.waitingOn(d); return (d.signers.indexOf(w) + 1) + ' of ' + d.signers.length; } },
        { k: 'since', label: 'Waiting', get: function (d) { return daysSince(d.date); }, fmt: function (d) { var n = daysSince(d.date); return esc(n === 0 ? 'Today' : plural(n, 'day')) + (n > 7 ? ' ' + api.badge('Late', 'danger') : ''); }, csv: function (d) { return daysSince(d.date) + ' days'; } },
        { k: 'rem', label: 'Last reminder', get: function (d) { return d.lastReminded || ''; }, fmt: function (d) { return d.lastReminded ? esc(dateY(api, d.lastReminded)) : nil('Not reminded yet'); } },
        { k: 'act', label: 'Action', nosort: true, fmt: function (d) { var w = X.waitingOn(d); if (X.letterBlock(d)) return '<span class="dc-acts">' + api.badge('No pay on record', 'danger') + '<button type="button" class="n-btn n-btn--secondary n-btn--sm" data-mact="opendoc" data-v="' + esc(d.id) + '" aria-label="See why ' + esc(d.title) + ' for ' + esc(d.personName) + ' can’t be signed">See why</button></span>'; return w.name === ME() ? '<button type="button" class="n-btn n-btn--primary n-btn--sm" data-mact="opendoc" data-v="' + esc(d.id) + '">Open to sign</button>' : '<button type="button" class="n-btn n-btn--secondary n-btn--sm" data-mact="remind" data-v="' + esc(d.id) + '" aria-label="Send reminder to ' + esc(w.name) + ' for ' + esc(d.title) + '">Send reminder</button>'; } }
      ] });
    return tiles + bulk + '<section class="n-plate dc-table" aria-label="Documents waiting for signature">' + table + '</section>';
  }

  /* ---------- Requests ---------- */
  function requestsPanel(api) {
    var rq = X.requests(), open = rq.filter(function (r) { return r.status === 'Requested'; }), late = open.filter(function (r) { return r.due < D.today; }).length;
    var tiles = '<dl class="n-kpis">' + stat('Open requests', open.length) + stat('Overdue', late) + stat('Received', rq.filter(function (r) { return r.status === 'Received'; }).length) + stat('Rejected', rq.filter(function (r) { return r.status === 'Rejected'; }).length) + '</dl>';
    var table = api.table('documents-requests', {
      label: 'Requests', rowHeader: true, sort: 'due', rows: rq, empty: 'No requests yet.',
      views: [['open', 'Open', function (r) { return r.status === 'Requested'; }], ['all', 'All requests', function () { return true; }], ['done', 'Received', function (r) { return r.status === 'Received'; }], ['rej', 'Rejected', function (r) { return r.status === 'Rejected'; }]],
      cols: [
        { k: 'person', label: 'Person', fixed: true, get: function (r) { return X.personName(r.person).replace(' (joining)', ''); }, fmt: function (r) { return personCell(api, r.person); } },
        { k: 'typeLabel', label: 'Document', filter: true, fmt: function (r) { return '<button type="button" class="linkbtn" data-mact="opendoc" data-v="' + esc(r.docId) + '">' + esc(r.typeLabel) + '</button>'; } },
        { k: 'due', label: 'Due', fmt: function (r) { return esc(dateY(api, r.due)) + (r.status === 'Requested' && r.due < D.today ? ' ' + api.badge('Overdue', 'danger') : ''); }, csv: function (r) { return r.due; }, find: function (r) { return api.dayLabel(r.due) + ' ' + r.due; } },
        { k: 'status', label: 'Status', filter: true, fmt: function (r) { return api.badge(r.status, { Requested: 'warning', Received: 'success', Rejected: 'danger' }[r.status]); } },
        { k: 'by', label: 'Asked by', get: function (r) { return r.by + ', ' + dateY(api, r.createdAt); } },
        { k: 'reason', label: 'Reason', get: function (r) { return r.reason || ''; }, fmt: function (r) { return r.reason ? esc(r.reason) : nil('No reason'); }, hidden: true },
        { k: 'act', label: 'Actions', nosort: true, fmt: function (r) { return r.status === 'Requested' ? '<span class="dc-acts"><button type="button" class="n-btn n-btn--secondary n-btn--sm" data-mact="received" data-v="' + esc(r.id) + '" aria-label="Mark received: ' + esc(r.typeLabel) + ' from ' + esc(first(X.personName(r.person))) + '">Mark received</button><button type="button" class="n-btn n-btn--ghost n-btn--sm" data-mact="reject" data-v="' + esc(r.id) + '" aria-label="Reject: ' + esc(r.typeLabel) + ' from ' + esc(first(X.personName(r.person))) + '">Reject</button></span>' : ''; } }
      ] });
    return tiles + '<section class="n-plate dc-table" aria-label="Document requests">' + table + '</section>';
  }

  /* ---------- Templates and letters ---------- */
  function templatesPanel(api) {
    var ms = api.ms, g = X.generate(ms.gen.tpl, ms.gen.person), t = X.templates.filter(function (x) { return x.id === ms.gen.tpl; })[0];
    var people = X.people().filter(function (p) { return p.name.indexOf('(joining)') < 0; }), exits = D.onboard ? D.onboard.exits.map(function (e) { return e.id; }) : [];
    var opts = people.map(function (p) { return [p.key, p.name + (exits.indexOf(p.key) > -1 ? ' (serving notice)' : '')]; });
    var form = '<section class="n-plate" aria-labelledby="gen-h"><h2 class="psec__h" id="gen-h">Generate a letter</h2><p class="psec__p muted">' + esc(t.summary) + '</p><div class="dc-genform">' +
      api.field('tpl', 'Template', 'select', ms.gen.tpl, { options: X.templates.map(function (x) { return [x.id, x.name]; }) }).replace('<select', '<select data-mchange="gen"') +
      api.field('person', 'Person', 'select', ms.gen.person, { options: opts }).replace('<select', '<select data-mchange="gen"') + '</div>' +
      (g.error ? '<p class="n-note n-note--warn" role="status">' + api.icon('alert', 'ic--sm') + '<span>' + esc(g.error) + '</span></p>' : '<h3 class="psec__sub">Pulled from the profile</h3><dl class="n-dl">' + g.fields.map(function (f) { return '<div><dt>' + esc(f.label) + '<small class="dc-src">' + esc(f.source) + '</small></dt><dd>' + esc(f.value) + '</dd></div>'; }).join('') + '</dl>') +
      (g.blocked ? blockedNote(api, g) : '') + '<div class="dc-genacts"><button type="button" class="n-btn n-btn--primary" data-mact="gensend" id="gen-send"' + (g.error || g.blocked ? ' disabled' : '') + '>' + api.icon('send', 'ic--sm') + 'Send for signature</button></div></section>';
    var preview = g.error ? '<section class="n-plate">' + api.nEmpty('No letter to show', g.error) + '</section>' : viewer(api, { file: g.file, sub: 'Preview · not sent', pages: [letterPage(g, 'Page 1')] });
    var made = X.all().filter(function (d) { return d.generated; });
    var recent = '<section class="n-plate" aria-labelledby="gen-r"><h2 class="psec__h" id="gen-r">Letters sent from here</h2>' + (made.length ? '<ul class="n-entries">' + made.map(function (d) { return '<li><button type="button" class="n-entry" data-mact="opendoc" data-v="' + esc(d.id) + '"><span class="n-entry__t">' + esc(d.title) + ': ' + esc(d.personName) + '<small class="n-entry__s">' + esc(dateY(api, d.date)) + '</small></span>' + statusBadge(api, d.status) + '</button></li>'; }).join('') + '</ul>' : api.nEmpty('None yet', 'Letters you send for signature appear here.')) + '</section>';
    return '<div class="cols"><div class="col-main">' + preview + '</div><div class="col-side">' + form + recent + '</div></div>';
  }
  function letterPage(g, aria) {
    return '<article class="n-doc" aria-label="' + esc(aria) + '"><header class="n-doc__head"><div><h3>' + esc(g.docTitle) + '</h3><p class="n-muted">Meridian India Pvt Ltd · ' + esc(longDate(g.date)) + '</p></div><div class="dc-who"><b>' + esc(g.name) + '</b></div></header>' +
      g.paras.map(function (p) { return '<p>' + esc(p) + '</p>'; }).join('') + annexTable(g.annex, g.name) + '<p class="n-doc__foot">Fictional letter for the Naya prototype.</p></article>';
  }

  /* ---------- Company policies ---------- */
  function policiesPanel(api) {
    var ps = X.policies();
    return '<ul class="dc-pol">' + ps.map(function (p) {
      var pct = Math.round(p.ack / p.total * 100), n = p.pending.length, done = !n, today = p.lastReminded === D.today;
      return '<li class="n-plate dc-pol__i"><div class="dc-pol__h"><div><h2 class="psec__h">' + esc(p.name) + '</h2><p class="n-muted">' + esc(p.version) + ' · effective ' + esc(longDate(p.effective)) + '</p></div>' + api.badge(done ? 'Everyone acknowledged' : n + ' to go', done ? 'success' : 'warning') + '</div><p class="psec__p">' + esc(p.summary) + '</p>' +
        '<div class="n-progress"><div class="n-progress__top"><span>' + p.ack + ' of ' + p.total + ' acknowledged</span></div><div class="n-bar' + (done ? ' n-bar--success' : '') + '" role="progressbar" aria-label="' + esc(p.name) + ' acknowledged" aria-valuemin="0" aria-valuemax="' + p.total + '" aria-valuenow="' + p.ack + '" aria-valuetext="' + p.ack + ' of ' + p.total + ' people acknowledged"><i style="width:' + pct + '%"></i></div></div>' +
        (done ? '' : '<div class="dc-pol__acts"><button type="button" class="n-btn n-btn--secondary" data-mact="polremind" data-v="' + p.id + '" id="pol-' + p.id + '"' + (today ? ' disabled' : '') + '>' + api.icon('bell', 'ic--sm') + (today ? 'Reminded today' : 'Remind ' + plural(n, 'person', 'people')) + '</button></div>') + '</li>';
    }).join('') + '</ul>';
  }

  /* ---------- the document page: viewer, facts, signers, history ---------- */
  function viewer(api, o) {
    var id = 'vw-' + api.uid + '-' + (o.file || '').replace(/\W/g, '');
    return '<figure class="n-viewer" data-file="' + esc(o.file) + '" data-state="ready" aria-labelledby="' + id + '"><div class="n-viewer__bar"><div class="n-viewer__file"><span class="n-file" aria-hidden="true">PDF</span><span><b id="' + id + '">' + esc(o.file) + '</b><small>' + esc(o.sub) + ' · ' + plural(o.pages.length, 'page') + '</small></span></div><div class="n-viewer__tools">' +
      '<span class="n-viewer__pages" role="group" aria-label="Pages"><button type="button" class="n-btn n-btn--ghost n-btn--icon" data-vw="prev" aria-label="Previous page">' + api.icon('chev-l', 'ic--sm') + '</button><span data-vw-page>Page 1 of ' + o.pages.length + '</span><button type="button" class="n-btn n-btn--ghost n-btn--icon" data-vw="next" aria-label="Next page">' + api.icon('chev-r', 'ic--sm') + '</button></span>' +
      '<span class="n-viewer__zoom" role="group" aria-label="Zoom"><button type="button" class="n-btn n-btn--ghost n-btn--icon" data-vw="out" aria-label="Zoom out">' + api.icon('minus', 'ic--sm') + '</button><span data-vw-zoom>100%</span><button type="button" class="n-btn n-btn--ghost n-btn--icon" data-vw="in" aria-label="Zoom in">' + api.icon('plus', 'ic--sm') + '</button></span>' +
      '<button type="button" class="n-btn n-btn--secondary n-viewer__dl">' + api.icon('download', 'ic--sm') + 'Download</button></div></div><div class="n-viewer__stage" tabindex="0" role="region" aria-label="' + esc(o.file) + ', pages">' + o.pages.map(function (p) { return '<div class="n-viewer__sheet">' + p + '</div>'; }).join('') + '</div><p class="sr" aria-live="polite" data-vw-live></p></figure>';
  }
  function docBody(it, info) {
    var p = info.person, name = info.name.replace(' (joining)', ''), dl = [], paras = [], k = it.kind, annex = null;
    var gen = (k === 'offer' || k === 'appointment') ? X.generate(k, it.person) : null;
    if (gen && !gen.error) { paras = gen.paras.slice(); dl = gen.fields.slice(4).map(function (f) { return [f.label, f.value]; }); annex = gen.annex; }
    else if (k === 'revision' && p) { var g = p.salary.basic + p.salary.hra + p.salary.special; dl = [['Effective', '1 Nov 2026'], ['New monthly gross', inr(g)], ['Annual pay (CTC)', inr(D.ctcOf(p))]]; paras = ['Dear ' + first(name) + ',', 'Your pay is revised from 1 Nov 2026 as shown. All other terms of your appointment stay the same.', 'Please sign to acknowledge the revision.']; }
    else if (k === 'contractor') { dl = [['Term starts', longDate(it.date || '2026-01-01')], ['Term ends', it.expiry ? longDate(it.expiry) : 'Open']]; paras = ['This agreement sets out the scope, fees and term for ' + name + ' as a contractor to Meridian India.', 'It ends on the date shown unless both sides renew it in writing.']; }
    else if (k === 'medical') { dl = [['Issued', longDate(it.date)], ['Valid until', it.expiry ? longDate(it.expiry) : '']]; paras = ['Annual medical fitness certificate for floor work, uploaded by ' + first(name) + ' and checked by HR.']; }
    else if (k === 'acceptance') { var e = D.onboard && D.onboard.exitById(it.person); dl = e ? [['Resigned', longDate(e.resigned)], ['Notice', e.notice + ' days'], ['Last working day', longDate(e.lwd)]] : []; paras = ['Dear ' + first(name) + ',', 'We accept your resignation and wish you well. Your last working day is subject to your notice period.']; }
    else if (k === 'pf') { dl = [['PF number', p ? p.pfNumber : 'Not on file yet'], ['Nominee', 'As declared in the form']]; paras = ['Nomination for provident fund and insurance benefits, signed by the employee.']; }
    else if (k === 'aadhaar') { dl = [['Aadhaar', p ? p.aadhaar : 'Not on file yet'], ['Check', 'Name and last four digits match the profile']]; paras = ['Masked copy. Naya never shows the full Aadhaar number.']; }
    else if (k === 'pan') { dl = [['PAN', p ? p.pan : 'Not on file yet']]; paras = ['Masked copy. Naya never shows the full PAN.']; }
    else if (k === 'bank') { dl = [['Account holder', name], ['IFSC', p && p.ifsc ? p.ifsc : 'Not on file yet'], ['Check', it.status === 'Needs check' ? 'Needs a second look' : 'Name matches PAN']]; paras = ['Scanned bank proof used to pay salary.']; }
    else if (k === 'form124') { dl = [['Financial year', '2026-27'], ['Tax regime', p && p.regime ? p.regime : 'To be declared']]; paras = ['Investment and tax declaration (Form 124, earlier called Form 12BB).']; }
    else if (k === 'tds') { dl = [['Certificate', 'Form 16'], ['Tax year', '2025-26']]; paras = ['TDS certificate. From tax year 2026-27 this is Form 130.']; }
    else { var lg = it.generated ? X.generate(it.title === 'Experience letter' ? 'experience' : it.title === 'Salary certificate' ? 'salarycert' : it.title === 'Address proof letter' ? 'addressproof' : '', it.person) : null; paras = lg && !lg.error ? lg.paras : ['This document is on file for ' + name + '.']; }
    return { dl: dl, paras: paras, annex: annex };
  }
  function docPages(api, it) {
    var info = X.personInfo(it.person) || { name: it.personName || it.person, position: '', location: 'Bengaluru' }, name = info.name.replace(' (joining)', ''), b = docBody(it, info);
    var p1 = '<article class="n-doc" aria-label="Page 1"><header class="n-doc__head"><div><h3>' + esc(it.title) + '</h3><p class="n-muted">Meridian India Pvt Ltd · ' + esc(info.location || 'Bengaluru') + '</p></div><div class="dc-who"><b>' + esc(name) + '</b><p class="n-muted">' + esc(info.position || '') + '</p></div></header>' +
      (b.dl.length ? termsTable(b.dl, 'Terms of the ' + it.title.toLowerCase()) : '') + b.paras.map(function (t) { return '<p>' + esc(t) + '</p>'; }).join('') + annexTable(b.annex, name) + (it.signers.length ? '' : '<p class="n-doc__foot">Fictional document for the Naya prototype.</p>') + '</article>';
    if (!it.signers.length) return [p1];
    var lb = it.status === 'Waiting for signature' ? X.letterBlock(it) : null;
    var signs = it.signers.map(function (s, i) {
      var sid = 'sg-' + api.uid + '-' + i, w = X.waitingOn(it), mine = s.name === ME();
      if (lb && s === w) return NayaUI.esignBlock({ id: sid, name: s.name, role: s.role, badge: ['Closed: no pay on record', 'danger'], html: '<span class="n-hint">Signing opens once the annual pay is on the letter.</span>' });
      if (s.status === 'signed') return NayaUI.esignBlock({ id: sid, name: s.name, role: s.role, state: 'signed', badge: ['Signed ' + dateY(api, s.at), 'success'], html: s.via === 'recorded' ? '<span class="n-hint">Recorded by HR (demo).</span>' : '' });
      if (s !== w) return NayaUI.esignBlock({ id: sid, name: s.name, role: s.role, badge: ['Waiting', 'plain'], html: '<span class="n-hint">Opens after ' + esc(w ? w.name : 'the earlier signer') + ' signs.</span>' });
      return NayaUI.esignBlock({ id: sid, name: s.name, role: s.role, badge: [mine ? 'Waiting for you' : 'Waiting', 'warning'],
        html: mine ? '<button type="button" class="n-btn n-btn--primary n-btn--sm" data-mact="sign" data-v="' + esc(s.name) + '">Sign as ' + esc(s.name) + '</button>'
          : '<button type="button" class="n-btn n-btn--secondary n-btn--sm" data-mact="record" data-v="' + esc(s.name) + '">Record signature for ' + esc(first(s.name)) + '</button><span class="n-hint">Demo control. ' + esc(first(s.name)) + ' signs from their own link in a live company.</span>' });
    }).join('');
    var p2 = '<article class="n-doc" aria-label="Page 2"><div><h4>Signatures</h4><p class="n-muted">Signers sign in order: ' + it.signers.map(function (s) { return esc(s.name); }).join(', then ') + '.</p></div><div class="n-doc__signs">' + signs + '</div><p class="n-doc__foot">Fictional document for the Naya prototype.</p></article>';
    return [p1, p2];
  }
  function docPage(api, id) {
    var it = X.byId(id);
    if (!it) return '<section class="screen" aria-label="Document">' + api.head('Document not found', '', { back: true }) + api.nEmpty('This document is not on file', 'It may have been withdrawn. Go back to the list.') + '</section>';
    var info = X.personInfo(it.person), name = info ? info.name.replace(' (joining)', '') : it.personName, w = X.waitingOn(it), lb = it.status === 'Waiting for signature' ? X.letterBlock(it) : null;
    var main;
    if (it.status === 'Not submitted') main = '<section class="n-plate">' + api.nEmpty('Nothing uploaded yet', first(name) + ' has not submitted this. There is no file to show.') + '<div class="dc-genacts"><button type="button" class="n-btn n-btn--primary" data-mact="reqfor" data-v="' + esc(it.id) + '" id="req-for">Request it from ' + esc(first(name)) + '</button></div></section>';
    else main = (lb ? blockedNote(api, lb) : '') + viewer(api, { file: it.file || 'Document.pdf', sub: it.signers.length ? 'Signatures ' + it.signers.filter(function (s) { return s.status === 'signed'; }).length + ' of ' + it.signers.length : 'Uploaded copy', pages: docPages(api, it) });
    var facts = '<section class="n-plate" aria-labelledby="dc-f"><h2 class="psec__h" id="dc-f">Facts</h2><dl class="n-dl">' + X.facts(it).map(function (r) { return '<div><dt>' + esc(r[0]) + '</dt><dd>' + (r[0] === 'Status' ? statusBadge(api, r[1]) : esc(r[1])) + '</dd></div>'; }).join('') + '</dl>' + (it.note ? '<p class="n-note">' + api.icon('info', 'ic--sm') + '<span>' + esc(it.note) + '</span></p>' : '') +
      (D.person[it.person] ? '<button type="button" class="n-btn n-btn--secondary n-btn--sm" data-go="person-' + esc(it.person) + '">Open profile</button>' : '') + '</section>';
    var signers = '<section class="n-plate" aria-labelledby="dc-s"><h2 class="psec__h" id="dc-s">Signers</h2>' + (it.signers.length ? '<ol class="dc-signers">' + it.signers.map(function (s, i) {
      return '<li><span class="dc-signers__n" aria-hidden="true">' + (i + 1) + '</span><span class="dc-signers__t"><b>' + esc(s.name === ME() ? s.name + ' (you)' : s.name) + '</b><small>' + esc(s.role) + '</small></span>' + (s.status === 'signed' ? api.badge('Signed ' + dateY(api, s.at), 'success') : s.status === 'waiting' ? api.badge('Waiting', 'warning') : api.badge('Queued', 'plain')) + '</li>';
    }).join('') + '</ol>' + (w && w.name !== ME() && !lb ? '<button type="button" class="n-btn n-btn--secondary" data-mact="remind" data-v="' + esc(it.id) + '" id="remind-one">' + api.icon('bell', 'ic--sm') + 'Send reminder to ' + esc(first(w.name)) + '</button>' + (it.lastReminded ? '<p class="n-hint">Last reminded ' + esc(api.dayLabel(it.lastReminded)) + '.</p>' : '') : '') : '<p class="psec__p muted">No signature needed. ' + (it.status === 'Verified' ? 'Checked by HR.' : 'HR checks it when it arrives.') + '</p>') + '</section>';
    var hist = '<section class="n-plate" aria-labelledby="dc-h"><h2 class="psec__h" id="dc-h">History</h2>' + (it.history.length ? '<ol class="n-timeline">' + it.history.map(function (h) { return '<li class="is-done"><span class="n-tl-dot">' + api.icon('check', 'ic--sm') + '</span><div><b>' + esc(h.what) + '</b><small>' + esc(h.who) + '</small></div><span class="n-r">' + esc(h.when) + '</span></li>'; }).join('') + '</ol>' : '<p class="psec__p muted">Nothing has happened to this document yet.</p>') + '</section>';
    var end = w && w.name === ME() && !lb ? '<button type="button" class="n-btn n-btn--primary" data-mact="sign" data-v="' + esc(ME()) + '" id="head-sign">Sign as ' + esc(ME()) + '</button>' : '';
    return '<section class="screen screen--documents" aria-label="Document">' + api.head(it.title, name + ' · ' + it.status, { back: true, end: end }) + '<div class="cols"><div class="col-main">' + main + '</div><div class="col-side">' + facts + signers + hist + '</div></div></section>';
  }

  /* ---------- dialogs ---------- */
  function signDialog(api, demo) {
    var ms = api.ms, it = X.byId(ms.ctx), who = ms.who; if (!it) return '';
    var info = X.personInfo(it.person), name = info.name.replace(' (joining)', ''), idx = it.signers.map(function (s) { return s.name; }).indexOf(who), next = it.signers[idx + 1];
    var err = ms.signErr ? '<p class="n-error" id="att-e">' + api.icon('alert', 'ic--sm') + ms.signErr + '</p>' : '';
    var body = '<div class="n-dialog__body"><div class="n-sign"><dl class="n-dl"><div><dt>Document</dt><dd>' + esc(it.title) + '</dd></div><div><dt>Employee</dt><dd>' + esc(name) + '</dd></div><div><dt>Signer order</dt><dd>' + it.signers.map(function (s) { return esc(s.name) + (s.status === 'signed' ? ' (signed)' : ''); }).join(' then ') + '</dd></div></dl>' +
      (demo ? '<p class="n-note">' + api.icon('info', 'ic--sm') + '<span>Demo control. In a live company ' + esc(first(who)) + ' signs from their own link. You can undo this recording.</span></p>' : '<p class="n-sign__who">' + api.icon('user', 'ic--sm') + '<span>Signing as <b>' + esc(who) + '</b>, ' + esc(it.signers[idx].role) + '. ' + (next ? esc(first(next.name)) + ' gets it to sign after you.' : 'You are the last signer. The signed copy is filed.') + '</span></p>') +
      '<label class="n-check"><input type="checkbox" name="attest" data-mchange="attest"' + (ms.attest ? ' checked' : '') + ' aria-describedby="att-e"><span>' + (demo ? esc(first(who)) + ' has told me they signed this document.' : 'I’ve read the document and I can sign it for Meridian India.') + '<small>' + (demo ? 'Your name and the time go into the history.' : 'Your name, the time and this device go into the signed copy. Signing can’t be undone.') + '</small></span></label>' + err + '</div></div>';
    var label = demo ? 'Record signature for ' + first(who) : 'Sign as ' + who;
    return api.dialog(demo ? 'Record ' + first(who) + '’s signature' : 'Sign ' + it.title.toLowerCase() + ' for ' + name, '<form data-mform="' + (demo ? 'record' : 'sign') + '" novalidate>' + body + '<div class="n-dialog__foot"><button type="button" class="n-btn n-btn--secondary" data-mact="dclose">Cancel</button><button type="submit" class="n-btn n-btn--primary" data-sign-ok' + (ms.attest ? '' : ' disabled') + '>' + esc(label) + '</button></div></form>');
  }
  function remindDialog(api) {
    var ms = api.ms, ids = ms.ids || [], rows = ids.map(function (id) { var d = X.byId(id); return d && { d: d, w: X.waitingOn(d) }; }).filter(function (r) { return r && r.w; });
    return api.dialog(rows.length === 1 ? 'Remind ' + first(rows[0].w.name) + '?' : 'Remind ' + rows.length + ' people?', '<div class="n-dialog__body"><ul class="n-entries">' + rows.map(function (r) { return '<li class="n-entry n-entry--static"><span class="n-entry__t">' + esc(r.w.name) + (r.w.name === ME() ? ' (you)' : '') + '<small class="n-entry__s">' + esc(r.d.title) + ' for ' + esc(r.d.personName) + '</small></span></li>'; }).join('') + '</ul><p class="n-note">' + api.icon('info', 'ic--sm') + '<span>Each person gets one email and a Naya notification today. You can send one reminder a day per document, and you can undo this right after.</span></p></div>' +
      '<div class="n-dialog__foot"><button type="button" class="n-btn n-btn--secondary" data-mact="dclose">Cancel</button><button type="button" class="n-btn n-btn--primary" data-mact="remind-yes">Send ' + (rows.length === 1 ? 'reminder' : rows.length + ' reminders') + '</button></div>');
  }
  function rejectDialog(api) {
    var ms = api.ms, r = X.requestById(ms.ctx); if (!r) return ''; var nm = X.personName(r.person).replace(' (joining)', '');
    return api.dialog('Reject ' + r.typeLabel + ' from ' + first(nm) + '?', '<form data-mform="reject" novalidate><div class="n-dialog__body"><p>' + esc(first(nm)) + ' sees your reason and is asked to upload it again by ' + esc(api.dayLabel(r.due)) + '.</p>' + api.field('reason', 'Reason', 'textarea', ms.reason || '', { required: true, error: ms.reasonErr, hint: 'For example: the photo is blurry or the name does not match.' }) + '</div>' +
      '<div class="n-dialog__foot"><button type="button" class="n-btn n-btn--secondary" data-mact="dclose">Cancel</button><button type="submit" class="n-btn n-btn--primary">Reject ' + esc(r.typeLabel.toLowerCase()) + '</button></div></form>');
  }
  function requestDialog(api) {
    var ms = api.ms, v = ms.req, e = ms.reqErr || {};
    if (ms.reqStep === 'draft') {
      var names = v.people.map(function (k) { return X.personName(k).replace(' (joining)', ''); });
      return api.dialog(v.fixed ? 'Request documents from ' + first(names[0]) : 'Request a document', '<div class="n-dialog__body"><div data-req-action></div></div><div class="n-dialog__foot"><button type="button" class="n-btn n-btn--secondary" data-mact="reqback">Back</button><button type="button" class="n-btn n-btn--primary" data-mact="dclose">Done</button></div>');
    }
    if (v.fixed) return fixedRequestDialog(api, v, e);
    var people = X.people(), q = ms.pfilter || '';
    var list = '<fieldset class="dc-people" aria-describedby="people-e"><legend class="n-label">Who should send it' + ' <span aria-hidden="true">*</span></legend><div class="dc-people__tools"><label class="n-tb__q">' + api.icon('search', 'ic--sm') + '<span class="sr">Find a person</span><input type="search" data-minput="pfilter" placeholder="Find a person" autocomplete="off" value="' + esc(q) + '"></label><button type="button" class="n-btn n-btn--secondary n-btn--sm" data-mact="pickmissing">Pick who has not given it</button></div><ul class="dc-people__list" tabindex="-1">' +
      people.map(function (p) { var on = v.people.indexOf(p.key) > -1; return '<li' + (q && p.name.toLowerCase().indexOf(q.toLowerCase()) < 0 ? ' hidden' : '') + ' data-pn="' + esc(p.name.toLowerCase()) + '"><label class="n-check"><input type="checkbox" name="people" value="' + esc(p.key) + '"' + (on ? ' checked' : '') + '><span>' + esc(p.name) + '<small>' + esc(p.position) + '</small></span></label></li>'; }).join('') + '</ul>' + (e.people ? '<p class="n-error" id="people-e" role="alert">' + api.icon('alert', 'ic--sm') + esc(e.people) + '</p>' : '<p class="n-hint" id="people-e">One request is made per person.</p>') + '</fieldset>';
    return api.dialog('Request a document', '<form data-mform="reqdraft" novalidate><div class="n-dialog__body"><div class="n-form-grid">' + api.field('type', 'Document', 'select', v.type, { options: X.REQUEST_TYPES.map(function (t) { return [t.id, t.label]; }), error: e.type, attrs: '' }).replace('<select', '<select data-mchange="reqtype"') + api.field('due', 'Due date', 'date', v.due, { required: true, error: e.due }) + '</div>' + list + '</div>' + '<div class="n-dialog__foot"><button type="button" class="n-btn n-btn--secondary" data-mact="dclose">Cancel</button><button type="submit" class="n-btn n-btn--primary">Draft the message with Naya</button></div></form>');
  }
  /* opened for one person (from an onboarding plan): the person is fixed and the documents they still owe are ticked */
  function fixedRequestDialog(api, v, e) {
    var key = v.people[0], nm = X.personName(key).replace(' (joining)', ''), missing = X.missingFor(key);
    var types = '<fieldset class="n-fieldset dc-types" aria-describedby="types-e"><legend>Documents <span aria-hidden="true">*</span></legend>' + X.REQUEST_TYPES.map(function (t) {
      var on = v.types.indexOf(t.id) > -1, owed = missing.indexOf(t.id) > -1;
      return '<label class="n-check"><input type="checkbox" name="types" value="' + esc(t.id) + '"' + (on ? ' checked' : '') + '><span>' + esc(t.label) + '<small>' + (owed ? 'Not given yet' : 'On file or already requested') + '</small></span></label>';
    }).join('') + (e.type ? '<p class="n-error" id="types-e" role="alert">' + api.icon('alert', 'ic--sm') + esc(e.type) + '</p>' : '<p class="n-hint" id="types-e">' + (missing.length ? 'Ticked: what ' + esc(first(nm)) + ' has not given yet. One request is made per document.' : esc(first(nm)) + ' has given everything or has a request open.') + '</p>') + '</fieldset>';
    return api.dialog('Request documents from ' + first(nm), '<form data-mform="reqdraft" novalidate><div class="n-dialog__body"><dl class="n-dl"><div><dt>From</dt><dd>' + esc(nm) + '</dd></div></dl>' + types + '<div class="n-form-grid">' + api.field('due', 'Due date', 'date', v.due, { required: true, error: e.due }) + '</div></div>' + '<div class="n-dialog__foot"><button type="button" class="n-btn n-btn--secondary" data-mact="dclose">Cancel</button><button type="submit" class="n-btn n-btn--primary">Draft the message with Naya</button></div></form>');
  }
  function sendDialog(api) {
    var ms = api.ms, g = X.generate(ms.gen.tpl, ms.gen.person); if (g.error || g.blocked) return '';
    var t = g.template, order = t.signers === 'both' ? ME() + ' signs first, then ' + g.name : ME() + ' signs';
    return api.dialog('Send ' + g.docTitle.toLowerCase() + ' for signature?', '<div class="n-dialog__body"><dl class="n-dl"><div><dt>Letter</dt><dd>' + esc(g.docTitle) + ' for ' + esc(g.name) + '</dd></div><div><dt>Signer order</dt><dd>' + esc(order) + '</dd></div></dl><ul class="dc-what"><li>A document is created with the status Waiting for signature. It shows in Signatures and on ' + esc(first(g.name)) + '’s profile.</li><li>' + (t.signers === 'both' ? esc(first(g.name)) + ' is asked to sign only after you.' : 'No one else needs to sign.') + '</li><li>You can withdraw it with Undo until someone has signed.</li></ul></div>' +
      '<div class="n-dialog__foot"><button type="button" class="n-btn n-btn--secondary" data-mact="dclose">Cancel</button><button type="button" class="n-btn n-btn--primary" data-mact="gensend-yes">Send for signature</button></div>');
  }
  function polDialog(api) {
    var p = X.policies().filter(function (x) { return x.id === api.ms.ctx; })[0]; if (!p) return '';
    var nm = p.pending.slice(0, 6).map(function (k) { return D.person[k].name; });
    return api.dialog('Remind ' + plural(p.pending.length, 'person', 'people') + ' about the ' + p.name.toLowerCase() + '?', '<div class="n-dialog__body"><p><b>' + esc(nm.join(', ')) + '</b>' + (p.pending.length > 6 ? ' and ' + (p.pending.length - 6) + ' more' : '') + ' have not acknowledged ' + esc(p.version) + '.</p><p class="n-note">' + api.icon('info', 'ic--sm') + '<span>Each person gets one email today asking them to read and acknowledge it. People who already did are not contacted. You can undo this right after.</span></p></div>' +
      '<div class="n-dialog__foot"><button type="button" class="n-btn n-btn--secondary" data-mact="dclose">Cancel</button><button type="button" class="n-btn n-btn--primary" data-mact="pol-yes">Send ' + p.pending.length + ' reminders</button></div>');
  }

  /* the Naya proposal inside the request dialog */
  function mountRequestAction(api) {
    var host = api.root.querySelector('[data-req-action]'); if (!host || !window.NayaAgent) return;
    var ms = api.ms, v = ms.req, ids = v.types && v.types.length ? v.types : [v.type], ts = X.REQUEST_TYPES.filter(function (x) { return ids.indexOf(x.id) > -1; }), what = ts.map(function (x) { return x.label; }), names = v.people.map(function (k) { return X.personName(k).replace(' (joining)', ''); }), made = null, h;
    h = NayaAgent.action(host, {
      title: 'Ask for ' + (what.length < 3 ? what.join(' and ') : plural(what.length, 'document', 'documents')) + ' from ' + (names.length === 1 ? names[0] : plural(names.length, 'person', 'people')), affects: 'To ' + (names.length > 4 ? names.slice(0, 4).join(', ') + ' and ' + (names.length - 4) + ' more' : names.join(', ')) + ' · due ' + api.dayLabel(v.due),
      draft: v.message != null ? v.message : X.draftMessage(ids, v.people, v.due), draftLabel: 'Message', confirm: 'Send request', me: ME(), doneVerb: 'Sent', undoFor: 60000,
      consequence: (ts.length > 1 ? 'One request is made per document. ' : '') + 'Each person gets this by email and in Naya. Their document shows as requested. Nothing is sent until you press Send request.',
      onConfirm: function (data, finish) {
        var r = X.request({ people: v.people, types: ids, due: v.due, message: data.text }, ME());
        if (r.error) { api.toast(r.error.message || r.error.people || 'Write a message first.'); h.set('draft', '[data-na="edit"]'); return; }
        made = r; v.message = data.text; ms.reqDone = r; finish();
        if (r.skipped.length) api.toast(r.skipped.map(function (s) { return s.reason; }).join(' '));
      },
      onUndo: function () { if (made) { var u = made.undo(); if (u && u.error) { api.toast(msgOf(u)); h.set('done', '[data-na-focus]'); return; } made = null; ms.reqDone = null; api.toast('Request withdrawn. Nobody was asked.'); } }
    });
  }

  function msgOf(u) { return (u && (u.message || u.error)) || 'This changed since. Nothing was undone.'; }
  /* the document or request behind an open dialog is gone (withdrawn, undone elsewhere): close the dialog and say so */
  function gone(api, msg) { var from = api.ms.from; api.ms.dialog = null; api.render(); if (from) api.refocus(from); api.toast(msg); }
  window.NayaApp.register({
    id: 'documents', label: 'Documents', icon: 'file', keywords: 'documents letters offer appointment signature sign e-sign request PAN Aadhaar bank proof Form 124 templates policies acknowledge',
    state: function () { return { tab: 'all', dialog: null, from: null, ctx: null, who: null, ids: [], attest: false, signErr: null, req: null, reqStep: 'form', reqErr: null, pfilter: '', reason: '', reasonErr: null, gen: { tpl: 'offer', person: 'kavya' } }; },
    title: function (api, arg) { if (/^request-/.test(arg) && X.personInfo(arg.slice(8))) return 'Documents · Request from ' + X.personName(arg.slice(8)).replace(' (joining)', ''); if (/^doc-/.test(arg)) { var d = X.byId(arg.slice(4)); return d ? 'Documents · ' + d.title + ', ' + d.personName : 'Documents'; } return 'Documents'; },
    render: function (api, arg) {
      var ms = api.ms;
      if (/^doc-/.test(arg)) return docPage(api, arg.slice(4));
      /* #documents-request-<person>: the Requests tab with the request dialog open for that person, once per visit */
      var rk = /^request-/.test(arg) ? arg.slice(8) : null;
      if (!rk) ms.reqOpenedFor = null;
      else {
        ms.tab = 'requests';
        if (ms.reqOpenedFor !== rk && X.personInfo(rk)) {
          var miss = X.missingFor(rk);
          ms.reqOpenedFor = rk; ms.req = { people: [rk], types: miss, type: miss[0] || 'bank', due: '2026-11-30', message: null, fixed: true }; ms.reqStep = 'form'; ms.reqErr = null; ms.dialog = 'request'; ms.from = '#req-btn'; api.focusNext();
        }
      }
      if (TABS.some(function (t) { return t[0] === arg; })) ms.tab = arg;
      var c = X.counts(), end = ms.tab === 'all' || ms.tab === 'requests' ? '<button type="button" class="n-btn n-btn--primary" data-mact="request" id="req-btn">' + api.icon('plus', 'ic--sm') + 'Request a document</button>' : '';
      var body = ms.tab === 'all' ? allPanel(api) : ms.tab === 'signatures' ? signaturesPanel(api) : ms.tab === 'requests' ? requestsPanel(api) : ms.tab === 'templates' ? templatesPanel(api) : policiesPanel(api);
      return '<section class="screen screen--documents" aria-label="Documents">' + api.head('Documents', c.total + ' documents · ' + c.waiting + ' waiting for signature', { end: end }) + api.tabs('tab', TABS, ms.tab, 'Documents sections') + api.tabpanel('tab', ms.tab, body) + '</section>';
    },
    overlay: function (api) {
      var d = api.ms.dialog; if (!d) return '';
      return d === 'sign' ? signDialog(api, false) : d === 'record' ? signDialog(api, true) : d === 'remind' ? remindDialog(api) : d === 'reject' ? rejectDialog(api) : d === 'request' ? requestDialog(api) : d === 'send' ? sendDialog(api) : d === 'policy' ? polDialog(api) : '';
    },
    after: function (api, arg) {
      if (window.NayaViewer) api.root.querySelectorAll('.n-viewer').forEach(function (el) { NayaViewer(el); });
      if (api.ms.dialog === 'request' && api.ms.reqStep === 'draft') mountRequestAction(api);
    },
    act: function (api, name, v) {
      var ms = api.ms, route = api.st.route, onDoc = /^documents-doc-/.test(route);
      var open = function (dlg, from) { ms.dialog = dlg; ms.from = from; ms.attest = false; ms.signErr = null; api.focusNext(); api.render(); };
      if (name === 'tab') { ms.tab = v; api.route('documents-' + v); api.rerender('[data-mact="tab"][data-v="' + v + '"]'); }
      else if (name === 'opendoc') api.go('documents-doc-' + v);
      else if (name === 'sign') { ms.ctx = route.slice('documents-doc-'.length); ms.who = v; open('sign', '[data-mact="sign"]'); }
      else if (name === 'record') { ms.ctx = route.slice('documents-doc-'.length); ms.who = v; open('record', '[data-mact="record"]'); }
      else if (name === 'remind') { ms.ids = [v]; open('remind', onDoc ? '#remind-one' : '[data-mact="remind"][data-v="' + v + '"]'); }
      else if (name === 'remindall') { ms.ids = X.all().filter(function (d) { var w = d.status === 'Waiting for signature' && X.waitingOn(d); return w && w.name !== ME(); }).map(function (d) { return d.id; }); open('remind', '#remind-all'); }
      else if (name === 'remind-yes') {
        var r = X.remind(ms.ids, ME());
        if (r.error) { api.toast(msgOf(r)); return; }
        ms.dialog = null; api.rerender(onDoc ? '#remind-one' : '#remind-all'); api.toast('Reminder sent to ' + (r.sent.length === 1 ? r.sent[0].to : plural(r.sent.length, 'person', 'people')) + '.' + (r.skipped.length ? ' ' + r.skipped.length + ' skipped.' : ''), 'Undo', function () { var u = r.undo(); if (u && u.error) { api.toast(msgOf(u)); return; } api.render(); api.toast('Reminder withdrawn.'); });
      }
      else if (name === 'received') {
        var rr = X.setRequest(v, 'Received', '', ME()); if (rr.error) { api.toast(msgOf(rr)); api.render(); return; }
        api.rerender('[data-tq="documents-requests"]'); api.toast(rr.request.typeLabel + ' from ' + first(X.personName(rr.request.person)) + ' marked received.', 'Undo', function () { var u = rr.undo(); if (u && u.error) { api.toast(msgOf(u)); return; } api.render(); api.toast('Back to requested.'); });
      }
      else if (name === 'reject') { ms.ctx = v; ms.reason = ''; ms.reasonErr = null; open('reject', '[data-mact="reject"][data-v="' + v + '"]'); }
      else if (name === 'request') { ms.req = { people: [], type: 'bank', due: '2026-11-30', message: null }; ms.reqStep = 'form'; ms.reqErr = null; ms.pfilter = ''; open('request', '#req-btn'); }
      else if (name === 'reqfor') {
        var d = X.byId(route.slice('documents-doc-'.length));
        if (!d) { gone(api, 'This document was withdrawn, so there is nothing to request.'); return; }
        var t = X.REQUEST_TYPES.filter(function (x) { return x.title === d.title; })[0];
        ms.req = { people: [d.person], type: t ? t.id : 'bank', due: '2026-11-30', message: null }; ms.reqStep = 'form'; ms.reqErr = null; ms.pfilter = ''; open('request', '#req-for');
      }
      else if (name === 'reqback') { ms.reqStep = 'form'; ms.req.message = null; ms.dialog = 'request'; api.render(); api.refocus(ms.req.fixed ? 'input[name="types"]' : 'select[name="type"]'); }
      else if (name === 'pickmissing') {
        var tid = api.root.querySelector('select[name="type"]').value, t2 = X.REQUEST_TYPES.filter(function (x) { return x.id === tid; })[0];
        var miss = {}; X.all().forEach(function (dd) { if (dd.title === t2.title && dd.status === 'Not submitted' && !dd.requestId) miss[dd.person] = 1; });
        var n = 0; api.root.querySelectorAll('input[name="people"]').forEach(function (cb) { cb.checked = !!miss[cb.value]; if (cb.checked) n++; });
        api.toast(n ? n + ' ticked: no ' + t2.label.toLowerCase() + ' on file and no open request.' : 'Everyone already has ' + t2.label.toLowerCase() + ' on file or a request open.');
      }
      else if (name === 'gensend') { open('send', '#gen-send'); }
      else if (name === 'gensend-yes') {
        var g = ms.gen, res = X.sendForSignature(g.tpl, g.person, ME());
        if (res.error) { api.toast(msgOf(res)); return; }
        ms.dialog = null; api.rerender('#gen-send'); api.toast(res.doc.title + ' for ' + res.doc.personName + ' is waiting for signature.', 'Undo', function () { var u = res.undo(); if (u && u.error) { api.toast(msgOf(u)); return; } api.render(); api.toast('Withdrawn.'); });
      }
      else if (name === 'polremind') { ms.ctx = v; open('policy', '#pol-' + v); }
      else if (name === 'pol-yes') {
        var pr = X.remindPolicy(ms.ctx, ME()); var pid = ms.ctx;
        if (pr.error) { api.toast(msgOf(pr)); return; }
        ms.dialog = null; api.rerender('#pol-' + pid); api.toast('Reminder sent to ' + plural(pr.sent, 'person', 'people') + '.', 'Undo', function () { var u = pr.undo(); if (u && u.error) { api.toast(msgOf(u)); return; } api.render(); api.toast('Reminder withdrawn.'); });
      }
    },
    change: function (api, name, el) {
      var ms = api.ms;
      if (name === 'attest') { ms.attest = el.checked; var b = el.form.querySelector('[data-sign-ok]'); if (b) b.disabled = !el.checked; }
      else if (name === 'gen') { ms.gen[el.name] = el.value; api.rerender('select[name="' + el.name + '"]'); }
      else if (name === 'reqtype') { ms.req.type = el.value; }
    },
    input: function (api, name, el) {
      if (name === 'pfilter') { var q = el.value.toLowerCase(); api.ms.pfilter = el.value; api.root.querySelectorAll('[data-pn]').forEach(function (li) { li.hidden = q && li.getAttribute('data-pn').indexOf(q) < 0; }); }
    },
    submit: function (api, name, form) {
      var ms = api.ms, route = api.st.route, id = route.slice('documents-doc-'.length);
      if (name === 'sign' || name === 'record') {
        if (!X.byId(ms.ctx)) { gone(api, 'This document was withdrawn while the dialog was open. Nothing was signed.'); return; }
        var demo = name === 'record', att = form.elements.attest.checked, who = ms.who, r = X.sign(ms.ctx, who, { attested: att, demo: demo });
        if (r.error) { ms.signErr = esc(r.error); api.render(); api.refocus('input[name="attest"]'); return; }
        ms.dialog = null; ms.signErr = null; api.render();
        var next = X.waitingOn(r.doc), msg = r.done ? r.doc.title + ' is signed by everyone. The signed copy is filed.' : (demo ? first(who) + '’s signature recorded.' : 'You signed.') + ' ' + (next ? first(next.name) + ' signs next.' : '');
        if (r.undo) api.toast(msg, 'Undo', function () { var u = r.undo(); if (u && u.error) { api.toast(msgOf(u)); return; } api.render(); api.toast('Recording undone.'); }); else api.toast(msg);
        api.refocus('.screen .title');
      }
      else if (name === 'reject') {
        if (!X.requestById(ms.ctx)) { gone(api, 'This request no longer exists. Nothing was rejected.'); return; }
        var rs = form.elements.reason.value.trim(), rj = X.setRequest(ms.ctx, 'Rejected', rs, ME());
        /* only a missing or short reason belongs on the field; a request that was answered since is said in a toast, and the dialog stays */
        if (rj.error && X.requestById(ms.ctx).status !== 'Requested') { api.toast(msgOf(rj)); return; }
        if (rj.error) { ms.reason = rs; ms.reasonErr = rj.error; api.render(); api.refocus('[aria-invalid="true"]'); return; }
        ms.dialog = null; api.rerender('[data-tq="documents-requests"]'); api.toast('Rejected. ' + first(X.personName(rj.request.person)) + ' is asked to upload it again.', 'Undo', function () { var u = rj.undo(); if (u && u.error) { api.toast(msgOf(u)); return; } api.render(); api.toast('Back to requested.'); });
      }
      else if (name === 'reqdraft') {
        var fixed = ms.req && ms.req.fixed, people = [], types = [];
        if (fixed) { people = ms.req.people.slice(); form.querySelectorAll('input[name="types"]:checked').forEach(function (cb) { types.push(cb.value); }); }
        else form.querySelectorAll('input[name="people"]:checked').forEach(function (cb) { people.push(cb.value); });
        var v = fixed ? { people: people, types: types, type: types[0] || ms.req.type, due: form.elements.due.value, message: 'x', fixed: true } : { people: people, type: form.elements.type.value, due: form.elements.due.value, message: 'x' }, e = {};
        if (!people.length) e.people = 'Choose at least one person.';
        if (fixed && !types.length) e.type = 'Choose at least one document.';
        if (!/^\d{4}-\d{2}-\d{2}$/.test(v.due)) e.due = 'Pick a due date.'; else if (v.due < D.today) e.due = 'The due date can’t be in the past.';
        v.message = null; ms.req = v;
        if (Object.keys(e).length) { ms.reqErr = e; api.render(); api.refocus(e.type && fixed ? 'input[name="types"]' : '[aria-invalid="true"], #people-e'); return; }
        ms.reqErr = null; ms.reqStep = 'draft'; ms.dialog = 'request'; api.focusNext(); api.render();
      }
    },
    palette: function () { return [{ label: 'Request a document', kind: 'Action', icon: 'file', group: 'Actions', keywords: 'PAN Aadhaar bank proof ask employee', go: 'documents-requests' }, { label: 'Signatures waiting', kind: 'Page', icon: 'sign', group: 'Pages', keywords: 'e-sign waiting reminder', go: 'documents-signatures' }, { label: 'Generate a letter', kind: 'Action', icon: 'file', group: 'Actions', keywords: 'offer experience salary certificate template', go: 'documents-templates' }, { label: 'Company policies', kind: 'Page', icon: 'shield', group: 'Pages', keywords: 'acknowledge leave code of conduct POSH IT security', go: 'documents-policies' }]; }
  });
})();
