/* Naya module data: documents. Extends window.NayaData; loads after app/data.js and after onboarding.data.js.
   D.docs is the one store of documents across employees. It builds on D.documentsOf (profile documents), and it wraps
   D.documentsOf so the profile Documents tab always shows what this store holds (signed, requested, received ...).
   Joiners who are not in D.people yet (D.onboard.joiners) get the same standard set. Everything is resolved lazily,
   at the first call, never at load time. */
(function () {
  'use strict';
  var D = window.NayaData;
  if (!D) return;

  var pad = function (n) { return (n < 10 ? '0' : '') + n; };
  var ms = function (iso) { var p = String(iso).slice(0, 10).split('-'); return Date.UTC(+p[0], +p[1] - 1, +p[2]); };
  var addDays = function (iso, k) { var d = new Date(ms(iso) + k * 864e5); return d.getUTCFullYear() + '-' + pad(d.getUTCMonth() + 1) + '-' + pad(d.getUTCDate()); };
  var diff = function (a, b) { return Math.round((ms(b) - ms(a)) / 864e5); };
  var DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  var label = function (iso) { if (!iso) return ''; var d = new Date(ms(iso)); return DOW[d.getUTCDay()] + ' ' + d.getUTCDate() + ' ' + MON[d.getUTCMonth()]; };
  var first = function (n) { return String(n || '').split(' ')[0]; };
  var underscored = function (s) { return String(s || '').replace(/[^A-Za-z0-9]+/g, '_').replace(/^_|_$/g, ''); };
  var ME = function () { return D.me.name; };

  var X = D.docs = {};
  var origDocumentsOf = D.documentsOf;
  var S = null; /* the store, built on first use */

  X.SOON = 60; /* days: "expiring soon" window */
  X.STATUSES = ['Signed', 'Verified', 'Needs check', 'Waiting for signature', 'Not submitted', 'Expiring soon', 'Expired'];
  X.TONE = { 'Signed': 'success', 'Verified': 'success', 'Needs check': 'warning', 'Waiting for signature': 'warning', 'Not submitted': 'danger', 'Expiring soon': 'warning', 'Expired': 'danger' };
  X.REQUEST_TYPES = [
    { id: 'pan', label: 'PAN card', title: 'PAN card', category: 'Identity' },
    { id: 'aadhaar', label: 'Aadhaar', title: 'Aadhaar (masked)', category: 'Identity' },
    { id: 'bank', label: 'Bank proof', title: 'Bank proof', category: 'Payroll' },
    { id: 'form124', label: 'Form 124 (earlier 12BB)', title: 'Form 124 (earlier 12BB)', category: 'Tax' },
    { id: 'address', label: 'Address proof', title: 'Address proof', category: 'Identity' },
    { id: 'education', label: 'Education certificates', title: 'Education certificates', category: 'Background' }
  ];

  /* ---------- who a key is: a person in D.people, or a joiner who is not there yet ---------- */
  function joinerOf(key) { var O = D.onboard; return O && O.joinerById ? O.joinerById(key) : null; }
  X.personName = function (key) { var p = D.person && D.person[key]; if (p) return p.name; var j = joinerOf(key); return j ? j.name : key; };
  X.personInfo = function (key) {
    var p = D.person && D.person[key], j = joinerOf(key);
    if (p) return { key: key, name: p.name, position: p.position, department: p.department, location: p.location, start: p.start, managerId: p.managerId, person: p, email: p.email };
    if (j) return { key: key, name: j.name, position: j.position, department: j.department, location: j.location, start: j.start, managerId: j.managerId, person: null, email: j.email };
    return null;
  };
  X.people = function () {
    var out = D.people.map(function (p) { return { key: p.id, name: p.name, position: p.position }; });
    ((D.onboard && D.onboard.joiners) || []).forEach(function (j) { if (!j.personId) out.push({ key: j.id, name: j.name + ' (joining)', position: j.position }); });
    return out;
  };

  /* ---------- building the store ---------- */
  var canon = function (s) { return s === 'Pending signature' ? 'Waiting for signature' : s; };
  var kindOf = function (title) {
    var t = String(title).toLowerCase();
    return /offer/.test(t) ? 'offer' : /appointment/.test(t) ? 'appointment' : /pf nomination/.test(t) ? 'pf' : /aadhaar/.test(t) ? 'aadhaar' : /bank/.test(t) ? 'bank' : /form 124/.test(t) ? 'form124' : /tds|form 16/.test(t) ? 'tds' :
      /revision/.test(t) ? 'revision' : /contractor/.test(t) ? 'contractor' : /medical/.test(t) ? 'medical' : /pan card/.test(t) ? 'pan' : /address/.test(t) ? 'address' : /education/.test(t) ? 'education' : /acceptance/.test(t) ? 'acceptance' : /experience/.test(t) ? 'experience' : /salary certificate/.test(t) ? 'salarycert' : 'other';
  };
  var UPLOADS = { aadhaar: 1, bank: 1, form124: 1, pan: 1, address: 1, education: 1, medical: 1 };
  var CERT = 'Issued by the company';
  /* the HR person who signs for the company: the signed-in HR user, or another HR person when the letter is for that user */
  var HR_ALT = 'meera-das';
  function hrSignerFor(key) { var name = X.personName(key).replace(' (joining)', ''); return name === ME() && D.person && D.person[HR_ALT] ? D.person[HR_ALT].name : ME(); }
  function signersFor(key, kind, who) { /* who: 'both' | 'hr' | 'employee' */
    var name = X.personName(key).replace(' (joining)', ''), out = [];
    if (who === 'both' || who === 'hr') out.push({ name: hrSignerFor(key), role: 'HR, for Meridian India', status: 'queued' });
    if (who === 'both' || who === 'employee') out.push({ name: name, role: 'Employee', status: 'queued' });
    return out;
  }
  function settle(it) { /* set the waiting and queued signers; the status follows */
    var open = false;
    it.signers.forEach(function (s) { if (s.status === 'signed') return; s.status = open ? 'queued' : 'waiting'; open = true; });
    if (it.signers.length) {
      if (open) it.base = 'Waiting for signature';
      else if (it.base === 'Waiting for signature') { it.base = 'Signed'; }
    }
  }
  function derive(it) {
    var s = it.base;
    if (it.expiry && (s === 'Signed' || s === 'Verified')) { var d = diff(D.today, it.expiry); s = d < 0 ? 'Expired' : d <= X.SOON ? 'Expiring soon' : s; }
    it.status = s; return it;
  }
  function addItem(key, title, category, base, date, extra) {
    var it = { id: 'd' + (++S.seq), person: key, title: title, category: category, base: base, date: date || null, expiry: null, signers: [], history: [], kind: kindOf(title), note: '', requestId: null, lastReminded: null };
    var k; for (k in (extra || {})) it[k] = extra[k];
    it.file = it.kind === 'other' || base === 'Not submitted' ? '' : underscored(X.personName(key).replace(' (joining)', '')) + '_' + underscored(title) + '.pdf';
    S.items.push(it); return it;
  }
  function hist(it, who, what, on) { it.history.unshift({ when: label(on || D.today), iso: on || D.today, who: who, what: what }); }
  var signedBoth = function (it, at) { it.signers.forEach(function (s) { s.status = 'signed'; s.at = at; }); };

  /* a document from D.documentsOf, with its signers and history worked out from its status */
  function fromProfile(key, d) {
    var base = canon(d.status), kind = kindOf(d.title), it = addItem(key, d.title, d.category, base, d.date, { note: d.note || '' });
    var emp = X.personName(key).replace(' (joining)', '');
    if (kind === 'offer' || kind === 'appointment') it.signers = signersFor(key, kind, 'both');
    else if (kind === 'pf') it.signers = signersFor(key, kind, 'employee');
    if (it.signers.length) {
      if (base === 'Signed') { signedBoth(it, d.date); hist(it, ME(), 'Issued for signature', addDays(d.date, -1)); if (it.signers.length > 1) hist(it, it.signers[0].name, 'Signed for the company', d.date); hist(it, emp, 'Signed', d.date); }
      else { hist(it, ME(), 'Issued for signature', d.date); }
      settle(it);
    } else if (base === 'Verified') { hist(it, emp, 'Uploaded', d.date); hist(it, ME(), 'Checked and marked verified', d.date); }
    else if (base === 'Needs check') { hist(it, emp, 'Uploaded', d.date); it.note = it.note || 'Name on the bank account differs from the name on the PAN. Ask for a bank letter.'; }
    else if (base === 'Not submitted') { it.history = []; }
    else if (base === 'Signed') { hist(it, ME(), 'Issued', d.date); }
    return it;
  }

  function ensurePerson(key, p) {
    if (S.keys[key]) return;
    S.keys[key] = true;
    var list = p ? origDocumentsOf(p) : [];
    list.forEach(function (d) { fromProfile(key, d); });
    if (!p) return;
    var idx = D.people.indexOf(p);
    if (p.empType === 'Contract') {
      var it = addItem(key, 'Contractor agreement', 'Contract', 'Signed', p.start, { signers: signersFor(key, 'contractor', 'both'), expiry: addDays(D.today, [-12, 18, 44, 75, 190, 33, 300][idx % 7]) });
      signedBoth(it, p.start); hist(it, ME(), 'Issued for signature', addDays(p.start, -2)); hist(it, X.personName(key), 'Signed', p.start);
    }
    if (p.department === 'Operations') {
      var issued = addDays('2025-11-20', (idx * 29) % 365), m = addItem(key, 'Medical fitness certificate', 'Compliance', 'Verified', issued, { expiry: addDays(issued, 365) });
      hist(m, X.personName(key), 'Uploaded', issued); hist(m, ME(), 'Checked and marked verified', issued);
    }
    if (key === 'pooja' || key === 'divya') {
      var r = addItem(key, 'Salary revision letter', 'Contract', 'Waiting for signature', '2026-11-02', { signers: signersFor(key, 'revision', 'both') });
      r.signers[0].status = 'signed'; r.signers[0].at = '2026-11-02'; hist(r, ME(), 'Issued for signature', '2026-11-02'); hist(r, ME(), 'Signed for the company', '2026-11-02'); settle(r);
    }
  }
  function ensureJoiner(j) {
    var key = j.id; if (S.keys[key]) return; S.keys[key] = true;
    var emp = j.name, at = function (n) { var d = addDays(j.start, n); return d > D.today ? D.today : d; };
    var o = addItem(key, 'Offer letter', 'Contract', 'Signed', at(-24), { signers: signersFor(key, 'offer', 'both') });
    var pending = j.id === 'farhan-qadri';
    if (pending) { o.base = 'Waiting for signature'; o.signers[0].status = 'signed'; o.signers[0].at = at(-3); hist(o, ME(), 'Issued for signature', at(-3)); hist(o, ME(), 'Signed for the company', at(-3)); o.date = at(-3); }
    else { signedBoth(o, at(-24)); hist(o, ME(), 'Issued for signature', at(-25)); hist(o, ME(), 'Signed for the company', at(-24)); hist(o, emp, 'Signed', at(-23)); }
    settle(o);
    if (j.id !== 'farhan-qadri') {
      var a = addItem(key, 'Appointment letter', 'Contract', 'Waiting for signature', at(-5), { signers: signersFor(key, 'appointment', 'both') });
      hist(a, ME(), 'Issued for signature', at(-5));
      if (j.id === 'ananya-kulkarni') { a.signers[0].status = 'signed'; a.signers[0].at = at(-4); hist(a, ME(), 'Signed for the company', at(-4)); }
      settle(a);
    } else addItem(key, 'Appointment letter', 'Contract', 'Not submitted', null);
    addItem(key, 'PF nomination', 'Payroll', 'Not submitted', null, { signers: signersFor(key, 'pf', 'employee') }).signers = [];
    var ad = addItem(key, 'Aadhaar (masked)', 'Identity', j.id === 'ananya-kulkarni' ? 'Verified' : 'Not submitted', j.id === 'ananya-kulkarni' ? at(-6) : null);
    if (ad.base === 'Verified') { hist(ad, emp, 'Uploaded', ad.date); hist(ad, ME(), 'Checked and marked verified', ad.date); ad.file = underscored(emp) + '_Aadhaar_masked.pdf'; }
    var b = addItem(key, 'Bank proof', 'Payroll', j.id === 'ananya-kulkarni' ? 'Needs check' : 'Not submitted', j.id === 'ananya-kulkarni' ? at(-5) : null);
    if (b.base === 'Needs check') { hist(b, emp, 'Uploaded', b.date); b.note = 'The IFSC code is hard to read in the photo. Ask for a clearer copy.'; b.file = underscored(emp) + '_Bank_proof.pdf'; }
    addItem(key, 'Form 124 (earlier 12BB)', 'Tax', 'Not submitted', null);
  }
  function build() {
    S = { items: [], seq: 0, keys: {}, requests: [], rseq: 0, policyReminded: {}, templateSeq: 0 };
    D.people.forEach(function (p) { ensurePerson(p.id, p); });
    syncJoiners();
    seedExitDocs(); seedRequests();
    D.people.forEach(function (p) { if (p.counts) p.counts.documents = ofKey(p.id).length; });
  }
  function syncJoiners() { ((D.onboard && D.onboard.joiners) || []).forEach(function (j) { if (!j.personId) ensureJoiner(j); }); }
  function ensure() { if (!S) build(); else syncJoiners(); return S; }
  function seedExitDocs() {
    ((D.onboard && D.onboard.exits) || []).forEach(function (e, i) {
      var it = addItem(e.id, 'Resignation acceptance letter', 'Exit', i === 1 ? 'Signed' : 'Waiting for signature', i === 1 ? '2026-10-19' : e.resigned, { signers: signersFor(e.id, 'acceptance', 'hr') });
      hist(it, ME(), 'Drafted from the resignation', e.resigned);
      if (i === 1) { signedBoth(it, '2026-10-19'); hist(it, ME(), 'Signed for the company', '2026-10-19'); }
      settle(it);
    });
  }
  function seedRequests() {
    var mk = function (key, typeId, due, status, msg) {
      var t = typeOf(typeId), doc = docFor(key, t), r = { id: 'r' + (++S.rseq), person: key, type: t.id, typeLabel: t.label, docId: doc.id, due: due, message: msg, status: status, reason: '', createdAt: addDays(D.today, -5), by: ME(), resolvedAt: null };
      S.requests.push(r); if (status === 'Requested') doc.requestId = r.id; return r;
    };
    /* due dates follow the payroll tasks in app/data.js: 'kavya' is due Tue 24 Nov (payday Wed 25 Nov), 'form12bb' was due Fri 20 Nov */
    var due = function (taskId, fallback) { var t = D.task && D.task[taskId]; return t && t.dueISO ? t.dueISO.slice(0, 10) : fallback; };
    var kd = due('kavya', '2026-11-24'), hd = due('form12bb', '2026-11-20');
    mk('kavya', 'bank', kd, 'Requested', 'Hi Kavya, the name on your bank account does not match your PAN. Please upload a bank letter or a cancelled cheque with your full name by ' + label(kd) + ' so your salary is not held.');
    mk('harsh', 'form124', hd, 'Requested', 'Hi Harsh, please submit your Form 124 for FY 2026-27 by ' + label(hd) + '. Without it, TDS uses the new regime with no deductions.');
    var r3 = mk('ananya-kulkarni', 'aadhaar', '2026-11-24', 'Received', 'Hi Ananya, please upload your Aadhaar so we can set up your records before you join.');
    r3.resolvedAt = addDays(D.today, -3);
  }

  var typeOf = function (id) { for (var i = 0; i < X.REQUEST_TYPES.length; i++) if (X.REQUEST_TYPES[i].id === id || X.REQUEST_TYPES[i].label === id) return X.REQUEST_TYPES[i]; return null; };
  function docFor(key, t) {
    for (var i = 0; i < S.items.length; i++) if (S.items[i].person === key && S.items[i].title === t.title) return S.items[i];
    return addItem(key, t.title, t.category, 'Not submitted', null, { created: true });
  }
  function ofKey(key) { return S.items.filter(function (it) { return it.person === key; }).map(derive); }

  /* ---------- reading ---------- */
  X.all = function () { ensure(); return S.items.filter(function (it) { return X.personInfo(it.person); }).map(function (it) { derive(it); it.personName = X.personName(it.person).replace(' (joining)', ''); return it; }); };
  X.ofPerson = function (key) { ensure(); return ofKey(key); };
  X.byId = function (id) { ensure(); for (var i = 0; i < S.items.length; i++) if (S.items[i].id === id) return derive(S.items[i]); return null; };
  X.waitingOn = function (it) { var s = it.signers.filter(function (x) { return x.status === 'waiting'; })[0]; return s || null; };
  X.counts = function () {
    var all = X.all(), c = { total: all.length, waiting: 0, waitingOnMe: 0, waitingOnOthers: 0, notSubmitted: 0, expiringSoon: 0, expired: 0, needsCheck: 0, requestsOpen: 0, policiesPending: 0 };
    all.forEach(function (it) {
      if (it.status === 'Waiting for signature') { c.waiting++; var w = X.waitingOn(it); if (w && w.name === ME()) c.waitingOnMe++; else c.waitingOnOthers++; }
      else if (it.status === 'Not submitted') c.notSubmitted++; else if (it.status === 'Expiring soon') c.expiringSoon++; else if (it.status === 'Expired') c.expired++; else if (it.status === 'Needs check') c.needsCheck++;
    });
    c.requestsOpen = S.requests.filter(function (r) { return r.status === 'Requested'; }).length;
    X.policies().forEach(function (p) { c.policiesPending += p.pending.length; });
    return c;
  };
  X.history = function (it) { return it.history; };
  X.facts = function (it) {
    var info = X.personInfo(it.person) || { name: it.personName || it.person }, rows = [['Employee', info.name], ['Document', it.title], ['Category', it.category], ['Status', it.status]];
    if (it.date) rows.push([it.signers.length ? 'Issued' : 'Received', label(it.date) + ' ' + it.date.slice(0, 4)]);
    if (it.expiry) rows.push(['Expires', label(it.expiry) + ' ' + it.expiry.slice(0, 4) + ' (' + (diff(D.today, it.expiry) < 0 ? 'ended ' + -diff(D.today, it.expiry) + ' days ago' : 'in ' + diff(D.today, it.expiry) + ' days') + ')']);
    if (it.signers.length) rows.push(['Signatures', it.signers.filter(function (s) { return s.status === 'signed'; }).length + ' of ' + it.signers.length]);
    if (it.file) rows.push(['File', it.file]);
    return rows;
  };

  /* ---------- wrap D.documentsOf: the profile shows this store ---------- */
  D.documentsOf = function (p) {
    ensure(); ensurePerson(p.id, p);
    return ofKey(p.id).map(function (it) { return { title: it.title, category: it.category, date: it.date, status: canon(it.status), note: it.note || undefined }; });
  };

  /* ---------- signing ---------- */
  /* sign: opts { attested: true, demo: true when HR records it for the employee }. Signers sign in order. */
  X.sign = function (id, signerName, opts) {
    opts = opts || {}; ensure(); var it = X.byId(id);
    if (!it) return { error: 'Document not found.' };
    if (it.status !== 'Waiting for signature') return { error: 'This document is not waiting for a signature.' };
    var s = it.signers.filter(function (x) { return x.name === signerName; })[0];
    if (!s) return { error: signerName + ' is not a signer on this document.' };
    if (s.status === 'signed') return { error: signerName + ' has already signed.' };
    var w = X.waitingOn(it);
    if (s !== w) return { error: 'Waiting for ' + (w ? w.name : 'the earlier signer') + ' to sign first.' };
    var lb = X.letterBlock(it); if (lb) return { error: lb.blocked, code: 'nopay', go: lb.payRoute };
    if (!opts.attested) return { error: 'Confirm that you have read the document first.' };
    var self = signerName === ME();
    if (!self && !opts.demo) return { error: 'Only ' + signerName + ' can sign. In this prototype, use the demo control to record it.' };
    var prev = { base: it.base, date: it.date, file: it.file, lastReminded: it.lastReminded, entries: [] };
    s.status = 'signed'; s.at = D.today; s.via = self ? 'self' : 'recorded';
    /* a person signing their own document signs as themselves; anyone else on it signs for the company (HR, whoever is signed in) */
    var own = s.role === 'Employee' || signerName === X.personName(it.person).replace(' (joining)', '');
    hist(it, self ? ME() : signerName, self ? (own ? 'Signed' : 'Signed for the company') : 'Signature recorded by ' + ME() + ' (demo)'); prev.entries.push(it.history[0]);
    it.lastReminded = null; settle(it);
    var done = it.base !== 'Waiting for signature'; if (done) { it.base = 'Signed'; it.date = D.today; if (!it.file) it.file = underscored(X.personName(it.person).replace(' (joining)', '')) + '_' + underscored(it.title) + '.pdf'; hist(it, 'Naya', 'All signatures collected. Signed copy filed.'); it.history[0].actor = 'naya'; prev.entries.push(it.history[0]); }
    if (!self) s.undoPrev = prev;
    derive(it);
    return { ok: true, doc: it, done: done, undo: self ? null : function () { return X.undoRecorded(id, signerName); } };
  };
  X.undoRecorded = function (id, signerName) {
    var it = X.byId(id), s = it && it.signers.filter(function (x) { return x.name === signerName; })[0];
    if (!s || s.status !== 'signed' || s.via !== 'recorded') return { error: 'Only a recorded signature can be undone.' };
    var later = it.signers.some(function (x, i) { return it.signers.indexOf(s) < i && x.status === 'signed'; });
    if (later) return { error: 'Someone signed after this. It can’t be undone.' };
    var prev = s.undoPrev || { base: 'Waiting for signature', date: it.date, file: it.file, lastReminded: null, entries: it.history.slice(0, it.base === 'Signed' ? 2 : 1) };
    s.status = 'waiting'; s.at = null; s.via = null; delete s.undoPrev;
    prev.entries.forEach(function (e) { var i = it.history.indexOf(e); if (i > -1) it.history.splice(i, 1); });
    it.base = prev.base; it.date = prev.date; it.file = prev.file; it.lastReminded = prev.lastReminded; settle(it); derive(it);
    return { ok: true, doc: it };
  };
  /* reminders go to whoever signs next; one a day per document; you can't remind yourself */
  X.remind = function (ids, by) {
    ensure(); var sent = [], skipped = [], snap = [];
    (Array.isArray(ids) ? ids : [ids]).forEach(function (id) {
      var it = X.byId(id), w = it && X.waitingOn(it);
      if (!it || !w) { skipped.push({ id: id, reason: 'Not waiting for a signature.' }); return; }
      if (w.name === (by || ME())) { skipped.push({ id: id, doc: it, reason: 'It is waiting for you to sign.' }); return; }
      if (it.lastReminded === D.today) { skipped.push({ id: id, doc: it, reason: 'Already reminded today.' }); return; }
      var x = { it: it, prev: it.lastReminded }; snap.push(x); it.lastReminded = D.today; hist(it, 'Naya', 'Reminder sent to ' + w.name, 'Asked by ' + (by || ME())); it.history[0].what = 'Reminder sent to ' + w.name + ' (asked by ' + (by || ME()) + ')'; it.history[0].actor = 'naya'; x.entry = it.history[0];
      sent.push({ doc: it, to: w.name });
    });
    if (!sent.length) return { error: skipped.length ? skipped[0].reason : 'Nothing to remind.', skipped: skipped };
    return { ok: true, sent: sent, skipped: skipped, undo: function () { snap.forEach(function (x) { if (x.it.lastReminded === D.today) x.it.lastReminded = x.prev; var i = x.it.history.indexOf(x.entry); if (i > -1) x.it.history.splice(i, 1); }); return { ok: true }; } };
  };

  /* ---------- requests ---------- */
  X.requests = function () { ensure(); return S.requests.slice(); };
  X.requestById = function (id) { ensure(); for (var i = 0; i < S.requests.length; i++) if (S.requests[i].id === id) return S.requests[i]; return null; };
  /* typeIds: one type id or a list of them */
  X.draftMessage = function (typeIds, keys, due) {
    var ts = (Array.isArray(typeIds) ? typeIds : [typeIds]).map(typeOf).filter(Boolean), names = (keys || []).map(function (k) { return first(X.personName(k)); });
    if (!ts.length) ts = [{ label: 'the document' }];
    var hello = names.length === 1 ? 'Hi ' + names[0] : names.length > 1 && names.length <= 3 ? 'Hi ' + names.slice(0, -1).join(', ') + ' and ' + names[names.length - 1] : 'Hi everyone';
    var by = due ? ' by ' + label(due) : '', list = ts.map(function (t) { return t.label; }), what = list.length < 2 ? list[0] : list.slice(0, -1).join(', ') + ' and ' + list[list.length - 1];
    var WHY = { pan: 'We need it to deduct the right tax.', aadhaar: 'We need a masked copy for your PF and records.', bank: 'We need it to pay your salary to the right account.', form124: 'Without it, tax is deducted under the default regime.', address: 'We need it for your records and statutory filings.', education: 'We need copies for your background record.' };
    var why = ts.length === 1 ? (WHY[ts[0].id] || '') : 'We need them to set up your pay, tax and records before your first salary.';
    return hello + ', please upload your ' + what + ' in Naya' + by + '. ' + why + ' Reply here if you need help. Thanks, ' + first(ME());
  };
  /* the request types a person has not given yet and has no open request for: what to ask for next */
  X.missingFor = function (key) {
    ensure(); if (!X.personInfo(key)) return [];
    return X.REQUEST_TYPES.filter(function (t) {
      var it = S.items.filter(function (d) { return d.person === key && d.title === t.title; })[0];
      if (!it) return false;
      var open = it.requestId && X.requestById(it.requestId) && X.requestById(it.requestId).status === 'Requested';
      return !open && (derive(it).status === 'Not submitted' || it.status === 'Needs check');
    }).map(function (t) { return t.id; });
  };
  /* create requests: { people: [keys], type, due, message }. One request per person; people who already gave it or already have an open request are skipped. */
  X.request = function (o, by) {
    ensure(); o = o || {}; var ids = o.types && o.types.length ? o.types : o.type ? [o.type] : [], ts = ids.map(typeOf), keys = (o.people || []).filter(function (k, i, a) { return a.indexOf(k) === i; }), err = {};
    if (!keys.length) err.people = 'Choose at least one person.';
    else if (keys.some(function (k) { return !X.personInfo(k); })) err.people = 'Someone you chose is not in Naya.';
    if (!ts.length || ts.some(function (t) { return !t; })) err.type = ids.length > 1 || o.types ? 'Choose at least one document.' : 'Choose a document.';
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(o.due || ''))) err.due = 'Pick a due date.'; else if (o.due < D.today) err.due = 'The due date can’t be in the past.';
    if (!String(o.message || '').trim()) err.message = 'Write a short message.';
    if (Object.keys(err).length) return { error: err };
    var made = [], skipped = [], newDocs = [], entries = [];
    ts.forEach(function (t) {
      keys.forEach(function (k) {
        var had = S.items.some(function (it) { return it.person === k && it.title === t.title; }), doc = docFor(k, t); if (!had) newDocs.push(doc);
        var who = first(X.personName(k)) + (ts.length > 1 ? ' (' + t.label + ')' : '');
        if (doc.base === 'Verified' || doc.base === 'Signed') { skipped.push({ person: k, type: t.id, reason: who + ' already gave this.' }); return; }
        if (doc.requestId && X.requestById(doc.requestId) && X.requestById(doc.requestId).status === 'Requested') { skipped.push({ person: k, type: t.id, reason: who + ' already has an open request.' }); return; }
        var r = { id: 'r' + (++S.rseq), person: k, type: t.id, typeLabel: t.label, docId: doc.id, due: o.due, message: String(o.message).trim(), status: 'Requested', reason: '', createdAt: D.today, by: by || ME(), resolvedAt: null };
        S.requests.unshift(r); doc.requestId = r.id; made.push(r); hist(doc, by || ME(), 'Asked for it, due ' + label(o.due)); entries.push(doc.history[0]);
      });
    });
    if (!made.length) { newDocs.forEach(function (d) { S.items.splice(S.items.indexOf(d), 1); }); return { error: { people: skipped.map(function (s) { return s.reason; }).join(' ') } }; }
    return { ok: true, requests: made, skipped: skipped, undo: function () {
      if (made.some(function (r) { return S.requests.indexOf(r) < 0 || r.status !== 'Requested'; })) return { error: made.length === 1 ? 'This request was already answered, so it can’t be withdrawn.' : 'Some of these requests were already answered, so they can’t be withdrawn.' };
      made.forEach(function (r, i) { S.requests.splice(S.requests.indexOf(r), 1); var d = X.byId(r.docId); if (d) { if (d.requestId === r.id) d.requestId = null; var j = d.history.indexOf(entries[i]); if (j > -1) d.history.splice(j, 1); } }); newDocs.forEach(function (d) { if (S.items.indexOf(d) > -1 && !S.requests.some(function (r) { return r.docId === d.id; })) S.items.splice(S.items.indexOf(d), 1); }); return { ok: true }; } };
  };
  /* mark a request received or rejected (with a reason). Both can be undone. */
  X.setRequest = function (id, status, reason, by) {
    ensure(); var r = X.requestById(id); if (!r) return { error: 'Request not found.' };
    if (r.status !== 'Requested') return { error: 'This request is already ' + r.status.toLowerCase() + '.' };
    if (status !== 'Received' && status !== 'Rejected') return { error: 'Unknown status.' };
    if (status === 'Rejected' && String(reason || '').trim().length < 3) return { error: 'Say why you are rejecting it. The person sees the reason.' };
    var d = X.byId(r.docId), prev = { base: d.base, date: d.date, note: d.note, file: d.file, hlen: d.history.length };
    r.status = status; r.reason = status === 'Rejected' ? String(reason).trim() : ''; r.resolvedAt = D.today;
    if (status === 'Received') { d.base = 'Verified'; d.date = D.today; d.note = ''; d.file = d.file || underscored(X.personName(r.person).replace(' (joining)', '')) + '_' + underscored(d.title) + '.pdf'; hist(d, by || ME(), 'Marked received and verified'); d.requestId = null; }
    else { hist(d, by || ME(), 'Rejected: ' + r.reason); d.note = 'Rejected: ' + r.reason; d.requestId = null; }
    var entry = d.history[0]; derive(d);
    return { ok: true, request: r, undo: function () {
      if (S.requests.indexOf(r) < 0 || S.items.indexOf(d) < 0) return { error: 'This request no longer exists, so there is nothing to undo.' };
      if (r.status !== status) return { error: 'This request changed since. Nothing was undone.' };
      if (d.requestId && d.requestId !== r.id) return { error: 'A newer request for this document is open. Nothing was undone.' };
      r.status = 'Requested'; r.reason = ''; r.resolvedAt = null; d.base = prev.base; d.date = prev.date; d.note = prev.note; d.file = prev.file; var i = d.history.indexOf(entry); if (i > -1) d.history.splice(i, 1); d.requestId = r.id; derive(d); return { ok: true };
    } };
  };

  /* ---------- templates and letters ---------- */
  X.templates = [
    { id: 'offer', name: 'Offer letter', summary: 'Role, pay, start date and probation. Signed by HR, then the new hire.', signers: 'both', category: 'Contract' },
    { id: 'appointment', name: 'Appointment letter', summary: 'Terms of employment, PF and notice period. Signed by HR, then the employee.', signers: 'both', category: 'Contract' },
    { id: 'experience', name: 'Experience letter', summary: 'Role and dates of service. Only for people who have a last working day.', signers: 'hr', category: 'Exit' },
    { id: 'salarycert', name: 'Salary certificate', summary: 'Monthly gross and annual pay, for a bank or visa.', signers: 'hr', category: 'Payroll' },
    { id: 'addressproof', name: 'Address proof letter', summary: 'Confirms the address on record and the date of joining.', signers: 'hr', category: 'Identity' }
  ];
  var inr = function (n) { return '₹' + new Intl.NumberFormat('en-IN').format(n); };
  var longDate = function (iso) { var d = new Date(ms(iso)); return d.getUTCDate() + ' ' + MON[d.getUTCMonth()] + ' ' + d.getUTCFullYear(); };
  /* ---------- pay on a letter: the payroll structure (app/data.js), or the CTC agreed at offer for a joiner ----------
     ESI applies when the full monthly gross is ₹21,000 or less and PF always applies, as D.payOf works it out;
     professional tax follows the office state (p.ptState). A joiner's breakdown uses the same split (D.hiring.ctcBreakdown). */
  X.ESI_CEILING = 21000; X.NOTICE_TEXT = '6 months probation; notice 15 days during probation, 60 days after';
  X.payFor = function (key) {
    var p = D.person && D.person[key];
    if (p && p.salary) {
      var s = p.salary, g = s.basic + s.hra + s.special; if (!g) return null;
      return { person: true, ctc: D.ctcOf(p), salary: { basic: s.basic, hra: s.hra, special: s.special }, gross: g, rounding: 0, pf: p.pf !== 'No', esi: g <= X.ESI_CEILING, ptState: p.ptState || (p.office === 'Pune' ? 'Maharashtra' : 'Karnataka'), source: 'Profile: Compensation' };
    }
    var j = joinerOf(key), H = D.hiring;
    if (!j || !(j.ctc > 0) || !H || !H.ctcBreakdown) return null;
    var b = H.ctcBreakdown(j.ctc, j.location);
    return { person: false, ctc: b.ctc, salary: b.salary, gross: b.gross, rounding: b.rounding, pf: true, esi: b.esi, ptState: b.ptState, source: 'Onboarding: pay agreed at offer' };
  };
  X.statutoryText = function (pay) {
    return (pay.pf ? 'Provident fund applies: you and the company each put in 12% of your basic pay.' : 'Provident fund does not apply.') + ' ' +
      (pay.esi ? 'ESI applies, because your monthly gross is ' + inr(X.ESI_CEILING) + ' or less.' : 'ESI does not apply, because your monthly gross is above ' + inr(X.ESI_CEILING) + '.') + ' ' +
      'Professional tax is deducted as per ' + pay.ptState + ' rules.';
  };
  /* Annexure A: [{ label, month, year, total }] in rupees; the yearly lines add up to the CTC */
  X.annexOf = function (pay) {
    var s = pay.salary, epf = Math.round(s.basic * 0.12), r = pay.rounding || 0;
    return [{ label: 'Basic', month: s.basic, year: 12 * s.basic }, { label: 'House rent allowance (HRA)', month: s.hra, year: 12 * s.hra }, { label: 'Special allowance', month: s.special, year: 12 * s.special + r },
      { label: 'Gross salary', month: pay.gross, year: 12 * pay.gross + r, total: true }, { label: 'Employer PF, 12% of basic', month: epf, year: 12 * epf }, { label: 'Annual cost to company (CTC)', month: pay.gross + epf, year: pay.ctc, total: true }];
  };
  /* the letter behind a signed document kind, or null */
  X.letterBlock = function (it) { if (!it || (it.kind !== 'offer' && it.kind !== 'appointment')) return null; var g = X.generate(it.kind, it.person); return g && g.blocked ? g : null; };
  /* the filled letter: { title, file, fields: [{ label, value, source }], paras: [text], annex, blocked?, payRoute? } or { error } */
  X.generate = function (templateId, key) {
    ensure(); var t = null; X.templates.forEach(function (x) { if (x.id === templateId) t = x; });
    if (!t) return { error: 'Choose a template.' };
    var info = X.personInfo(key); if (!info) return { error: 'Choose a person.' };
    var p = info.person, mgr = D.person[info.managerId] ? D.person[info.managerId].name : 'the manager', F = [], add = function (l, v, s) { F.push({ label: l, value: v, source: s }); };
    add('Name', info.name.replace(' (joining)', ''), 'Profile: Personal'); add('Role', info.position, 'Profile: Job'); add('Department', info.department, 'Profile: Job'); add('Office', info.location, 'Profile: Job');
    var name = info.name.replace(' (joining)', ''), fst = first(name), head = 'To whom it may concern', paras = [], title = t.name + ': ' + name;
    var exit = D.onboard && D.onboard.exitById ? D.onboard.exitById(key) : null;
    if (t.id === 'offer' || t.id === 'appointment') {
      var pay = X.payFor(key);
      add('Start date', longDate(info.start), 'Profile: Job'); add('Reports to', mgr, 'Profile: Job');
      if (pay) { add('Annual pay (CTC)', inr(pay.ctc), pay.source); add('Provident fund', pay.pf ? 'Applies' : 'Does not apply', 'Payroll rules'); add('ESI', pay.esi ? 'Applies' : 'Does not apply, gross above ' + inr(X.ESI_CEILING) + ' a month', 'Payroll rules'); add('Professional tax', pay.ptState, 'Payroll rules: office state'); add('Probation and notice', X.NOTICE_TEXT, 'Company standard'); }
      else { add('Annual pay (CTC)', 'Not on record', 'Not in Naya yet'); add('Probation and notice', X.NOTICE_TEXT, 'Company standard'); }
      paras = ['Dear ' + fst + ',', t.id === 'offer' ? 'We are pleased to offer you the role of ' + info.position + ' in ' + info.department + ' at Meridian India, ' + info.location + ', starting ' + longDate(info.start) + '. You will report to ' + mgr + '.' : 'This letter confirms your appointment as ' + info.position + ' in ' + info.department + ' at Meridian India, ' + info.location + ', from ' + longDate(info.start) + '. You will report to ' + mgr + '.'];
      if (pay) paras.push('Your annual pay is ' + inr(pay.ctc) + ' (cost to company), paid monthly. Its breakdown is in Annexure A. ' + X.statutoryText(pay), 'Notice period is ' + pay.notice + (pay.person ? ' once your probation ends.' : '.'));
      paras.push(t.id === 'offer' ? 'Please sign to accept. This offer lapses if not accepted within seven days.' : 'Please sign to accept the terms of your appointment.', 'Aarav Rao, HR, for Meridian India');
      var res0 = { template: t, key: key, name: name, title: t.name, docTitle: t.name, heading: title, file: underscored(name) + '_' + underscored(t.name) + '.pdf', fields: F, paras: paras, date: D.today, annex: pay ? X.annexOf(pay) : null };
      if (!pay) { res0.blocked = name + '’s annual pay is not on record, so this letter has no pay and no annexure. It can’t go out or be signed until the pay agreed at offer is recorded on ' + fst + '’s onboarding plan.'; res0.payRoute = joinerOf(key) ? 'onboarding-plan-' + key : 'person-' + key; res0.payLabel = 'Record ' + fst + '’s pay'; }
      return res0;
    } else if (t.id === 'experience') {
      if (!exit) return { error: name + ' is not serving notice, so there is no last working day. Experience letters are issued at exit.' };
      add('Joined', longDate(info.start), 'Profile: Job'); add('Last working day', longDate(exit.lwd), 'Offboarding' + (exit.lwdStatus === 'Confirmed' ? '' : ' (not confirmed yet)'));
      paras = [head + ',', 'This is to certify that ' + name + ' worked at Meridian India as ' + info.position + ' in ' + info.department + ' from ' + longDate(info.start) + ' to ' + longDate(exit.lwd) + '.', 'During this time ' + fst + '’s conduct was good. We wish ' + fst + ' well.', 'Aarav Rao, HR, for Meridian India'];
    } else if (t.id === 'salarycert') {
      if (!p) return { error: name + ' has no pay on record yet.' };
      var gross = p.salary.basic + p.salary.hra + p.salary.special;
      add('Monthly gross', inr(gross), 'Profile: Compensation'); add('Annual pay (CTC)', inr(D.ctcOf(p)), 'Profile: Compensation'); add('PAN', p.pan, 'Profile: Payroll (masked)'); add('Employee since', longDate(info.start), 'Profile: Job');
      paras = [head + ',', 'This is to certify that ' + name + ' is employed at Meridian India as ' + info.position + ' since ' + longDate(info.start) + '. Monthly gross salary is ' + inr(gross) + ' and annual cost to company is ' + inr(D.ctcOf(p)) + '.', 'Issued on request for the use of the employee. PAN on record: ' + p.pan + '.', 'Aarav Rao, HR, for Meridian India'];
    } else {
      var addr = p ? [p.addr1, p.addr2, p.city, p.state, p.pin].filter(Boolean).join(', ') : '';
      if (!addr) return { error: name + ' has no address on record yet. Ask for an address proof first.' };
      add('Address', addr, 'Profile: Personal'); add('Employee since', longDate(info.start), 'Profile: Job');
      paras = [head + ',', 'This is to certify that ' + name + ' is employed at Meridian India as ' + info.position + ' since ' + longDate(info.start) + ', and that the address on our records is ' + addr + '.', 'Aarav Rao, HR, for Meridian India'];
    }
    return { template: t, key: key, name: name, title: t.name, docTitle: t.name, heading: title, file: underscored(name) + '_' + underscored(t.name) + '.pdf', fields: F, paras: paras, date: D.today };
  };
  /* create the letter as a document that waits for signature */
  X.sendForSignature = function (templateId, key, by) {
    ensure(); var g = X.generate(templateId, key); if (g.error) return { error: g.error };
    if (g.blocked) return { error: g.blocked, code: 'nopay', go: g.payRoute };
    var dupe = S.items.filter(function (it) { return it.person === key && it.title === g.docTitle && it.base === 'Waiting for signature'; })[0];
    if (dupe) return { error: 'A ' + g.docTitle.toLowerCase() + ' for ' + g.name + ' is already waiting for a signature.' };
    var t = g.template, it = addItem(key, g.docTitle, t.category, 'Waiting for signature', D.today, { signers: signersFor(key, t.id, t.signers), generated: true, file: g.file });
    hist(it, by || ME(), 'Created from the ' + g.docTitle.toLowerCase() + ' template and sent for signature'); settle(it); derive(it);
    return { ok: true, doc: it, undo: function () { var i = S.items.indexOf(it); if (i < 0 || it.signers.some(function (s) { return s.status === 'signed'; })) return { error: 'It has been signed, so it can’t be withdrawn.' }; S.items.splice(i, 1); return { ok: true }; } };
  };

  /* ---------- company policies: who has acknowledged ---------- */
  var POL = [
    { id: 'leave', name: 'Leave policy', version: 'v4.1', effective: '2026-04-01', ack: 68, summary: 'Casual, sick and earned leave, carry forward and comp off.' },
    { id: 'conduct', name: 'Code of conduct', version: 'v3.0', effective: '2026-01-01', ack: 61, summary: 'How we work with each other, customers and company assets.' },
    { id: 'posh', name: 'POSH policy', version: 'v2.2', effective: '2026-09-15', ack: 49, summary: 'Prevention of sexual harassment, the committee and how to report.' },
    { id: 'itsec', name: 'IT security policy', version: 'v5.0', effective: '2026-11-02', ack: 37, summary: 'Devices, passwords, data handling and reporting an incident.' }
  ];
  /* deterministic: a fixed order of the 72 people per policy; the first `ack` of them have acknowledged */
  X.policies = function () {
    var n = D.people.length;
    return POL.map(function (p, k) {
      var order = D.people.map(function (x, i) { return { id: x.id, k: (i * 7 + k * 13) % n, i: i }; }).sort(function (a, b) { return a.k - b.k || a.i - b.i; }).map(function (x) { return x.id; });
      var ack = Math.min(p.ack + (S && S.acked && S.acked[p.id] || 0), n), r = (S && S.policyReminded && S.policyReminded[p.id]) || null;
      return { id: p.id, name: p.name, version: p.version, effective: p.effective, summary: p.summary, total: n, ack: ack, acknowledged: order.slice(0, ack), pending: order.slice(ack), lastReminded: r };
    });
  };
  X.remindPolicy = function (id, by) {
    ensure(); var p = X.policies().filter(function (x) { return x.id === id; })[0];
    if (!p) return { error: 'Policy not found.' };
    if (!p.pending.length) return { error: 'Everyone has acknowledged this policy.' };
    if (p.lastReminded === D.today) return { error: 'Everyone who has not acknowledged was already reminded today.' };
    var was = S.policyReminded[id]; S.policyReminded[id] = D.today;
    return { ok: true, sent: p.pending.length, people: p.pending.slice(), undo: function () { if (was === undefined) delete S.policyReminded[id]; else S.policyReminded[id] = was; return { ok: true }; } };
  };

  /* the profile can read which documents wait on whom */
  X.reset = function () { S = null; };
  /* saved across reloads (data.js, D.persist): the store lives in this closure, so persistence reads and sets it here */
  /* what a document says: { dl: [[label, value]], paras: [text], annex, text }. `text` is false when Naya only holds a
     scanned copy or nothing, so there is nothing a person could read before signing. One source for Documents and My space. */
  X.bodyOf = function (it, info) {
    info = info || X.personInfo(it.person) || { name: it.personName || it.person, position: '', location: 'Bengaluru' };
    var text = false, p = info.person, name = info.name.replace(' (joining)', ''), dl = [], paras = [], k = it.kind, annex = null;
    var gen = (k === 'offer' || k === 'appointment') ? X.generate(k, it.person) : null;
    if (gen && !gen.error) { paras = gen.paras.slice(); dl = gen.fields.slice(4).map(function (f) { return [f.label, f.value]; }); annex = gen.annex; text = true; }
    else if (k === 'revision' && p) { var g = p.salary.basic + p.salary.hra + p.salary.special; dl = [['Effective', '1 Nov 2026'], ['New monthly gross', inr(g)], ['Annual pay (CTC)', inr(D.ctcOf(p))]]; paras = ['Dear ' + first(name) + ',', 'Your pay is revised from 1 Nov 2026 as shown. All other terms of your appointment stay the same.', 'Please sign to acknowledge the revision.']; text = true; }
    else if (k === 'contractor') { dl = [['Term starts', longDate(it.date || '2026-01-01')], ['Term ends', it.expiry ? longDate(it.expiry) : 'Open']]; paras = ['This agreement sets out the scope, fees and term for ' + name + ' as a contractor to Meridian India.', 'It ends on the date shown unless both sides renew it in writing.']; text = true; }
    else if (k === 'medical') { dl = [['Issued', longDate(it.date)], ['Valid until', it.expiry ? longDate(it.expiry) : '']]; paras = ['Annual medical fitness certificate for floor work, uploaded by ' + first(name) + ' and checked by HR.']; }
    else if (k === 'acceptance') { var e = D.onboard && D.onboard.exitById(it.person); dl = e ? [['Resigned', longDate(e.resigned)], ['Notice', e.notice + ' days'], ['Last working day', longDate(e.lwd)]] : []; paras = ['Dear ' + first(name) + ',', 'We accept your resignation and wish you well. Your last working day is subject to your notice period.']; text = true; }
    else if (k === 'pf') { dl = [['PF number', p ? p.pfNumber : 'Not on file yet'], ['Nominee', 'As declared in the form']]; paras = ['Nomination for provident fund and insurance benefits, signed by the employee.']; }
    else if (k === 'aadhaar') { dl = [['Aadhaar', p ? p.aadhaar : 'Not on file yet'], ['Check', 'Name and last four digits match the profile']]; paras = ['Masked copy. Naya never shows the full Aadhaar number.']; }
    else if (k === 'pan') { dl = [['PAN', p ? p.pan : 'Not on file yet']]; paras = ['Masked copy. Naya never shows the full PAN.']; }
    else if (k === 'bank') { dl = [['Account holder', name], ['IFSC', p && p.ifsc ? p.ifsc : 'Not on file yet'], ['Check', it.status === 'Needs check' ? 'Needs a second look' : 'Name matches PAN']]; paras = ['Scanned bank proof used to pay salary.']; }
    else if (k === 'form124') { dl = [['Financial year', '2026-27'], ['Tax regime', p && p.regime ? p.regime : 'To be declared']]; paras = ['Investment and tax declaration (Form 124, earlier called Form 12BB).']; }
    else if (k === 'tds') { dl = [['Certificate', 'Form 16'], ['Tax year', '2025-26']]; paras = ['TDS certificate. From tax year 2026-27 this is Form 130.']; }
    else { var lg = it.generated ? X.generate(it.title === 'Experience letter' ? 'experience' : it.title === 'Salary certificate' ? 'salarycert' : it.title === 'Address proof letter' ? 'addressproof' : '', it.person) : null; paras = lg && !lg.error ? lg.paras : ['This document is on file for ' + name + '.']; text = !!(lg && !lg.error); }
    return { dl: dl, paras: paras, annex: annex, text: text };
  };
  if (D.persist) D.persist.register('docs', { get: function () { return ensure(); }, set: function (v) { S = v; } });
})();
