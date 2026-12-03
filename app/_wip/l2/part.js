/* ---------- NayaAgent: agent patterns (added 3 Dec 2026) ----------
   The agent reads and drafts; a person decides. No pattern here makes a money or pay action one click.
   NayaAgent.stream(el, cfg) -> { stop() }   streamed answer (n-answer): thinking, streaming, done, stopped, no sources
     cfg: text, reading ("Reading November payroll, 72 payslips"), sources [label | { label, href, state: 'denied'|'stale', note }],
          actions [{ label, primary, onClick, toast }], speed (ms per word, 40), think (ms, 1200), onDone(state)
   NayaAgent.answer(el, cfg)       static answer in cfg.state ('thinking'|'streaming'|'done'|'stopped'), cfg.shown 0..1 for streaming
   NayaAgent.action(el, cfg)       action card (n-action, n-action--pay) -> { set(state) }
   NayaAgent.approval(el, cfg)     approval request (n-approval) -> { set(state) }
   NayaAgent.run(el, cfg)          multi-step job (n-agentrun) -> { step(i, status, note), start(), pause(), resume(), cancel() }
   NayaAgent.fail(el, cfg)         error and hand-off (n-agentfail--retry|permission|scope)
   NayaAgent.nudge(el, cfg)        agent-started nudge (n-nudge)
   NayaAgent.log(el, rows)         activity log rows (n-agentlog)
   NayaAgent.sources(list)         source chip HTML;  NayaAgent.init(root) mounts <script type="application/json" data-agent="kind">
   Every card takes cfg.me (the signed-in person, default Aarav Rao) and on* callbacks; without them the demo behaviour runs. */
(function () {
  'use strict';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var esc = function (v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var icon = function (n, cls) { return '<svg class="ic ' + (cls || '') + '" aria-hidden="true"><use href="#ni-' + n + '"/></svg>'; };
  var reduce = function () { return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); };
  var toast = function (m, a, f) { if (window.NayaUI && window.NayaUI.toast) window.NayaUI.toast(m, a, f); };
  var seq = 0;
  var uid = function (p) { seq += 1; return 'na-' + p + '-' + seq; };
  var first = function (n) { return String(n || '').split(' ')[0]; };
  var initials = function (n) { return String(n || '').split(' ').map(function (p) { return p.charAt(0); }).slice(0, 2).join(''); };
  var lowerFirst = function (s) { s = String(s || ''); return s.charAt(0).toLowerCase() + s.slice(1); };
  function clock(d) { d = d || new Date(); var h = d.getHours(), m = d.getMinutes(); return (h % 12 || 12) + ':' + (m < 10 ? '0' : '') + m + ' ' + (h < 12 ? 'am' : 'pm'); }
  function badge(tone, word) { return '<span class="n-badge' + (tone ? ' n-badge--' + tone : '') + '">' + esc(word) + '</span>'; }
  function byNaya(word) { return '<span class="n-agent-by"><span class="n-mark n-mark--sm" aria-hidden="true">N</span>' + esc(word || 'Drafted by Naya') + '</span>'; }
  function btn(kind, act, label, extra) { return '<button type="button" class="n-btn n-btn--' + kind + '" data-na="' + act + '"' + (extra || '') + '>' + label + '</button>'; }
  function say(el, msg) { var r = el.querySelector('[data-live]'); if (!r) return; r.textContent = ''; setTimeout(function () { r.textContent = msg; }, 60); }
  var LIVE = '<p class="sr" role="status" aria-live="polite" data-live></p>';
  function paras(t) { return String(t || '').split(/\n{2,}/).map(function (p) { return '<p>' + esc(p.trim()) + '</p>'; }).join(''); }
  function list(items) { return '<ul class="n-agent-list">' + items.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>'; }
  function done(text, undoLabel) {
    return '<div class="n-agent-done">' + icon('check', 'ic--sm') + '<p tabindex="-1" data-na-focus>' + esc(text) + '</p>' + (undoLabel ? btn('ghost n-btn--sm', 'undo', esc(undoLabel)) : '') + '</div>';
  }
  function plain(text, ic) { return '<p class="n-agent-result" tabindex="-1" data-na-focus>' + icon(ic || 'info', 'ic--sm') + '<span>' + esc(text) + '</span></p>'; }
  /* a card root: role=group named by its title, a view that re-renders, and a polite live region that survives re-renders */
  function shell(el, cls, id) {
    cls.split(' ').forEach(function (c) { if (c) el.classList.add(c); });
    el.setAttribute('role', 'group'); el.setAttribute('aria-labelledby', id + '-t');
    el.innerHTML = '<div class="n-agent-view" data-view></div>' + LIVE;
    return $('[data-view]', el);
  }
  /* re-render, then focus a selector (or keep focus on the same data-na control when it still exists) */
  function paint(el, view, html, focus) {
    var a = document.activeElement, had = !!(a && view.contains(a)), keep = had ? a.getAttribute('data-na') : null;
    view.innerHTML = html;
    var f = focus ? $(focus, view) : keep ? $('[data-na="' + keep + '"]', view) : null;
    if (!f && had) f = $('[data-na-focus]', view) || $('#' + el.getAttribute('aria-labelledby'), view);
    if (f) f.focus();
  }
  var nameOf = function (x) { return x && typeof x === 'object' ? x.name : x; };

  /* ---------- source chips ---------- */
  function source(s) {
    if (typeof s === 'string') s = { label: s };
    if (s.state === 'denied') return '<span class="n-source n-source--denied">' + icon('lock', 'ic--sm') + '<span>' + esc(s.label) + '</span><span class="n-source__note">' + esc(s.note || 'You can\'t open this record') + '</span></span>';
    var stale = s.state === 'stale';
    return '<a class="n-source' + (stale ? ' n-source--stale' : '') + '" href="' + esc(s.href || '#') + '">' + icon(stale ? 'alert' : 'file', 'ic--sm') + '<span>' + esc(s.label) + '</span>' + (stale ? '<span class="n-source__note">' + esc(s.note || 'Changed since Naya read it') + '</span>' : '') + '</a>';
  }
  function sources(arr, label) {
    if (!arr || !arr.length) return '';
    return '<div class="n-agent-src"><p class="n-agent-label">' + esc(label || 'Based on') + '</p><div class="n-sources">' + arr.map(source).join('') + '</div></div>';
  }

  /* ---------- 1. streamed answer ---------- */
  var NO_SOURCES = 'No records found for this. Check before you rely on it.';
  function notice(tone, msg) { return '<p class="n-answer__notice' + (tone ? ' n-answer__notice--' + tone : '') + '">' + icon(tone ? 'alert' : 'info', 'ic--sm') + '<span>' + esc(msg) + '</span></p>'; }
  function answerAfter(c, state) {
    if (state === 'stopped') return notice('warn', 'Stopped. This answer is incomplete, so check the records before you rely on it.');
    if (state !== 'done') return '';
    var h = c.sources && c.sources.length ? sources(c.sources) : notice('', NO_SOURCES);
    if (c.actions && c.actions.length) h += '<div class="n-agent-acts">' + c.actions.map(function (a, i) { return '<button type="button" class="n-btn n-btn--' + (a.primary ? 'primary' : 'secondary') + ' n-btn--sm" data-na-act="' + i + '">' + esc(a.label) + '</button>'; }).join('') + '</div>';
    return h;
  }
  var STOP = '<button type="button" class="n-btn n-btn--secondary n-btn--sm" data-na="stop" aria-keyshortcuts="Escape">' + icon('stop', 'ic--sm') + 'Stop</button>';
  function answerInner(c, state, text) {
    var live = state === 'thinking' || state === 'streaming';
    return '<p class="n-answer__status" data-status' + (state === 'thinking' ? '' : ' hidden') + '><span class="n-spinner n-answer__spin" aria-hidden="true"></span><span>' + esc(c.reading || 'Reading the records') + '</span></p>' +
      '<div class="n-answer__body" data-body>' + (text ? paras(text) : '') + '</div>' +
      '<div class="n-answer__after" data-after>' + answerAfter(c, state) + '</div>' +
      '<div class="n-agent-acts" data-ctl>' + (live ? STOP : '') + '</div>' + LIVE;
  }
  function wireAnswer(el) {
    if (el._naWired) return; el._naWired = true;
    el.addEventListener('click', function (ev) {
      if (ev.target.closest('[data-na="stop"]')) { if (el._na) el._na.stop(); return; }
      var a = ev.target.closest('[data-na-act]'); if (!a) return;
      var act = ((el._cfg || {}).actions || [])[+a.getAttribute('data-na-act')];
      if (act && typeof act.onClick === 'function') act.onClick(ev); else if (act && act.toast) toast(act.toast);
    });
    el.addEventListener('keydown', function (ev) {
      if (ev.key === 'Escape' && el.getAttribute('aria-busy') === 'true' && el._na) { ev.preventDefault(); ev.stopPropagation(); el._na.stop(); }
    });
  }
  function stream(el, c) {
    c = c || {};
    if (el._na) el._na.stop(true);
    el._cfg = c; wireAnswer(el);
    var toks = String(c.text || '').match(/\S+\s*/g) || [], n = 0, timer = null, over = false;
    var speed = c.speed == null ? 40 : +c.speed, think = c.think == null ? 1200 : +c.think;
    el.classList.add('n-answer'); el.tabIndex = -1;
    el.setAttribute('aria-busy', 'true'); el.setAttribute('data-state', 'thinking');
    el.innerHTML = answerInner(c, 'thinking', '');
    var body = $('[data-body]', el);
    say(el, 'Naya is ' + lowerFirst(c.reading || 'Reading the records'));
    function draw() { body.innerHTML = paras(toks.slice(0, n).join('')); }
    function tick() { if (over) return; n += 1; draw(); if (n >= toks.length) finish('done'); else timer = setTimeout(tick, speed); }
    function begin() {
      if (over) return;
      el.setAttribute('data-state', 'streaming'); $('[data-status]', el).hidden = true;
      if (reduce() || speed <= 0) { n = toks.length; draw(); finish('done'); } else tick();
    }
    function finish(state, silent) {
      if (over) return; over = true; clearTimeout(timer);
      var hadFocus = el.contains(document.activeElement);
      el.setAttribute('aria-busy', 'false'); el.setAttribute('data-state', state);
      $('[data-status]', el).hidden = true;
      $('[data-after]', el).innerHTML = answerAfter(c, state);
      $('[data-ctl]', el).innerHTML = '';
      if (silent) return;
      var said = toks.slice(0, n).join('').trim();
      if (state === 'done') say(el, said + (c.sources && c.sources.length ? ' Based on ' + c.sources.length + (c.sources.length === 1 ? ' record.' : ' records.') : ' ' + NO_SOURCES));
      else say(el, 'Stopped. ' + (said ? 'The answer is incomplete.' : 'Naya had not started answering.'));
      if (hadFocus) el.focus();
      if (typeof c.onDone === 'function') c.onDone(state);
    }
    timer = setTimeout(begin, think);
    el._na = { stop: function (silent) { finish('stopped', silent); } };
    return { stop: function () { el._na.stop(); } };
  }
  function answer(el, c) {
    c = c || {}; var state = c.state || 'done';
    el._cfg = c; wireAnswer(el); el.classList.add('n-answer'); el.tabIndex = -1;
    if (c.id) el.id = c.id;
    var text = String(c.text || '');
    if (state === 'thinking') text = '';
    if (state === 'streaming' || (state === 'stopped' && c.shown != null)) { var cut = Math.round(text.length * (c.shown == null ? 0.45 : c.shown)); text = text.slice(0, cut).replace(/\s+\S*$/, ''); }
    var live = state === 'thinking' || state === 'streaming';
    el.setAttribute('aria-busy', live ? 'true' : 'false'); el.setAttribute('data-state', state);
    el.innerHTML = answerInner(c, state, text);
    el._na = live ? { stop: function () {
      var hadFocus = el.contains(document.activeElement);
      el.setAttribute('aria-busy', 'false'); el.setAttribute('data-state', 'stopped');
      $('[data-status]', el).hidden = true; $('[data-after]', el).innerHTML = answerAfter(c, 'stopped'); $('[data-ctl]', el).innerHTML = '';
      say(el, 'Stopped. The answer is incomplete.'); el._na = null; if (hadFocus) el.focus();
    } } : null;
    return { stop: function () { if (el._na) el._na.stop(); } };
  }

  /* ---------- 3. action card ---------- */
  var ACT_BADGE = { draft: ['info', 'Draft'], editing: ['info', 'Editing'], confirming: ['info', 'Confirming'], done: ['success', 'Done'], expired: ['', 'Expired'], denied: ['warning', 'Not allowed'] };
  function action(el, c) {
    c = c || {};
    var id = uid('act'), me = c.me || 'Aarav Rao', undoTimer = null;
    var st = { state: c.state || 'draft', prev: 'draft', text: c.draft == null ? null : String(c.draft), reason: '', attest: false, err: '', when: c.when || clock(), undo: true };
    var view = shell(el, 'n-action' + (c.pay ? ' n-action--pay' : ''), id);
    var gateOk = function () { return !c.pay || (c.need === 'attest' ? st.attest : st.reason.trim().length >= 3); };
    var doneText = function () { return (c.doneVerb || 'Sent') + ' by ' + first(me) + ', ' + st.when + ' · drafted by Naya'; };
    function gate() {
      if (!c.pay || st.state !== 'draft') return '';
      var err = '<p class="n-error" id="' + id + '-err"' + (st.err ? '' : ' hidden') + '>' + icon('alert', 'ic--sm') + '<span>' + esc(st.err) + '</span></p>';
      if (c.need === 'attest') return '<div class="n-field"><label class="n-check"><input type="checkbox" data-na="attest"' + (st.attest ? ' checked' : '') + ' aria-describedby="' + id + '-err"' + (st.err ? ' aria-invalid="true"' : '') + '><span>' + esc(c.attest || 'I checked the records and want to go ahead.') + '</span></label>' + err + '</div>';
      return '<div class="n-field"><label class="n-label" for="' + id + '-r">' + esc(c.reasonLabel || 'Reason') + ' (required)</label>' +
        '<textarea class="n-textarea n-action__reason" id="' + id + '-r" rows="2" data-na="reason" aria-required="true" aria-describedby="' + id + '-rh ' + id + '-err"' + (st.err ? ' aria-invalid="true"' : '') + '>' + esc(st.reason) + '</textarea>' +
        '<p class="n-hint" id="' + id + '-rh">' + esc(c.reasonHint || 'Saved with the change and shown in the activity log.') + '</p>' + err + '</div>';
    }
    function acts() {
      var s = st.state;
      if (s === 'draft') return '<div class="n-agent-acts">' + btn('primary', 'confirm', esc(c.confirm || 'Confirm'), (gateOk() ? '' : ' aria-disabled="true"') + (c.pay ? ' aria-describedby="' + id + '-err"' : '')) + (st.text != null ? btn('secondary', 'edit', 'Edit') : '') + btn('ghost', 'dismiss', 'Dismiss') + '</div>';
      if (s === 'editing') return '<div class="n-agent-acts">' + btn('primary', 'save', 'Save draft') + btn('ghost', 'cancel', 'Cancel') + '</div>';
      if (s === 'confirming') return '<div class="n-agent-acts">' + btn('primary', 'confirm', esc(c.busy || 'Confirming…'), ' aria-busy="true" aria-disabled="true"') + btn('secondary', 'edit', 'Edit', ' disabled') + btn('ghost', 'dismiss', 'Dismiss', ' disabled') + '</div>';
      if (s === 'done') return done(doneText() + (st.undo ? '' : ' · ' + (c.wayBack || 'Undo is no longer possible.')), st.undo ? 'Undo' : '');
      if (s === 'expired') return plain(c.expiredText || 'This draft expired. Ask Naya to draft it again.', 'info') + '<div class="n-agent-acts">' + btn('ghost', 'dismiss', 'Dismiss') + '</div>';
      if (s === 'denied') return plain(c.deniedText || 'You don\'t have permission to do this.', 'lock') + '<div class="n-agent-acts">' + btn('ghost', 'dismiss', 'Dismiss') + '</div>';
      return '';
    }
    function html() {
      if (st.state === 'dismissed') return '<div class="n-agent-collapsed"><p tabindex="-1" data-na-focus id="' + id + '-t">Dismissed: ' + esc(c.title) + '</p>' + btn('ghost n-btn--sm', 'restore', 'Undo') + '</div>';
      var b = ACT_BADGE[st.state] || ACT_BADGE.draft, h = '';
      h += '<div class="n-agent-top">' + badge(b[0], b[1]) + byNaya() + '</div>';
      h += '<h3 class="n-agent-title" id="' + id + '-t" tabindex="-1">' + esc(c.title) + '</h3>';
      if (c.affects) h += '<p class="n-agent-meta">' + esc(c.affects) + '</p>';
      if (c.before != null || c.after != null) h += '<dl class="n-compare n-action__diff"><div><dt>' + esc(st.state === 'done' ? (c.beforeDoneLabel || 'Before') : (c.beforeLabel || 'Now')) + '</dt><dd>' + esc(c.before) + '</dd></div><div><dt>' + esc(st.state === 'done' ? (c.afterDoneLabel || 'Now') : (c.afterLabel || 'After you confirm')) + '</dt><dd>' + esc(c.after) + '</dd></div></dl>';
      if (st.text != null) {
        if (st.state === 'editing') h += '<div class="n-field"><label class="n-label" for="' + id + '-ta">' + esc(c.draftLabel || 'Draft') + '</label><textarea class="n-textarea" id="' + id + '-ta" rows="4" data-na="text">' + esc(st.text) + '</textarea></div>';
        else h += '<div class="n-field"><p class="n-agent-label" id="' + id + '-dl">' + esc(c.draftLabel || 'Draft') + '</p><p class="n-action__text" aria-labelledby="' + id + '-dl">' + esc(st.text) + '</p></div>';
      }
      h += sources(c.sources);
      if (c.consequence && (st.state === 'draft' || st.state === 'confirming' || st.state === 'editing')) h += '<p class="n-note">' + icon('info', 'ic--sm') + '<span>' + esc(c.consequence) + '</span></p>';
      return h + gate() + acts();
    }
    function render(focus) { el.classList.toggle('is-collapsed', st.state === 'dismissed'); paint(el, view, html(), focus); }
    function set(state, focus) { if (state !== 'dismissed') st.prev = state; st.state = state; render(focus); }
    function finish() {
      st.when = clock(); st.undo = true; set('done', '[data-na-focus]'); say(el, doneText());
      clearTimeout(undoTimer);
      undoTimer = setTimeout(function () { if (st.state !== 'done') return; st.undo = false; render(); }, c.undoFor || 30000);
      if (typeof c.onDone === 'function') c.onDone({ text: st.text, reason: st.reason });
    }
    el.addEventListener('click', function (ev) {
      var t = ev.target.closest('[data-na]'); if (!t || !el.contains(t)) return;
      var a = t.getAttribute('data-na');
      if (a === 'confirm') {
        if (st.state !== 'draft') return;
        if (!gateOk()) { st.err = c.need === 'attest' ? 'Tick the box to confirm you checked this first.' : 'Type a reason first. It is saved with the change.'; render(c.need === 'attest' ? '[data-na="attest"]' : '[data-na="reason"]'); return; }
        st.err = ''; set('confirming', '[data-na="confirm"]');
        if (typeof c.onConfirm === 'function') c.onConfirm({ text: st.text, reason: st.reason }, finish); else setTimeout(finish, 900);
      } else if (a === 'edit') { set('editing', 'textarea'); }
      else if (a === 'save') { var ta = $('textarea', view); st.text = ta.value; set('draft', '[data-na="edit"]'); say(el, 'Draft saved. It has not been sent.'); }
      else if (a === 'cancel') { set('draft', '[data-na="edit"]'); }
      else if (a === 'dismiss') { st.prev = st.state; st.state = 'dismissed'; render('[data-na="restore"]'); say(el, 'Dismissed. Nothing was sent.'); if (typeof c.onDismiss === 'function') c.onDismiss(); }
      else if (a === 'restore') { set(st.prev, '#' + id + '-t'); }
      else if (a === 'undo') { clearTimeout(undoTimer); set('draft', '#' + id + '-t'); say(el, c.undoText || 'Undone. Nothing was changed.'); if (typeof c.onUndo === 'function') c.onUndo(); }
    });
    el.addEventListener('input', function (ev) {
      var a = ev.target.getAttribute('data-na');
      if (a === 'reason') st.reason = ev.target.value; else if (a === 'attest') st.attest = ev.target.checked; else return;
      var b = $('[data-na="confirm"]', view); if (b) { if (gateOk()) b.removeAttribute('aria-disabled'); else b.setAttribute('aria-disabled', 'true'); }
      if (gateOk() && st.err) { st.err = ''; var e = $('#' + id + '-err', view); if (e) e.hidden = true; ev.target.removeAttribute('aria-invalid'); }
    });
    render();
    return { set: set, el: el };
  }

  /* ---------- 4. approval request ---------- */
  var APR_BADGE = { you: ['warning', 'Waiting on you'], other: ['info', 'Waiting on '], approved: ['success', 'Approved'], sentback: ['', 'Sent back'], withdrawn: ['', 'Withdrawn'] };
  var CHAIN_WORD = { done: 'Approved', current: 'Waiting', next: 'Next', back: 'Sent back', skipped: 'Not needed' };
  function approval(el, c) {
    c = c || {};
    var id = uid('apr'), undoTimer = null;
    var chain = (c.chain || []).map(function (p) { var q = {}; for (var k in p) q[k] = p[k]; return q; });
    var st = { state: c.state || 'you', compose: null, note: c.note || '', err: '', attest: false, comments: (c.comments || []).slice(), result: c.resultText || '', undo: false };
    var view = shell(el, 'n-approval', id);
    var mine = function () { return chain.filter(function (p) { return p.you; })[0]; };
    var waitingOn = function () { var p = chain.filter(function (x) { return x.status === 'current'; })[0]; return p ? p.name : 'the next approver'; };
    var req = c.requester || {};
    function chainHTML() {
      return '<div class="n-field"><p class="n-agent-label" id="' + id + '-ch">Approvers, in order</p><ol class="n-timeline n-approval__chain" aria-labelledby="' + id + '-ch">' + chain.map(function (p, i) {
        var cls = { done: 'is-done', current: 'is-current', back: 'is-back' }[p.status] || '';
        var dot = p.status === 'done' ? icon('check', 'ic--sm') : p.status === 'back' ? icon('back', 'ic--sm') : String(i + 1);
        return '<li class="' + cls + '"' + (p.status === 'current' ? ' aria-current="step"' : '') + '><span class="n-tl-dot" aria-hidden="true">' + dot + '</span><div><b>' + esc(p.name) + (p.you ? ' (you)' : '') + '</b><small>' + esc(p.role || '') + '</small></div><span class="n-r">' + esc((CHAIN_WORD[p.status] || '') + (p.when ? ', ' + p.when : '')) + '</span></li>';
      }).join('') + '</ol></div>';
    }
    function compose() {
      var back = st.compose === 'back', to = first(req.name);
      var label = back ? 'Note for ' + req.name + ' (required)' : 'Comment for ' + to + ' and the approvers';
      return '<div class="n-approval__compose n-field">' +
        '<label class="n-label" for="' + id + '-n">' + esc(label) + '</label>' +
        '<textarea class="n-textarea" id="' + id + '-n" rows="3" data-na="note" aria-required="true" aria-describedby="' + id + '-nh ' + id + '-err"' + (st.err ? ' aria-invalid="true"' : '') + '>' + esc(st.note) + '</textarea>' +
        '<p class="n-hint" id="' + id + '-nh">' + esc(back ? to + ' gets this note and the request comes back to you after the change.' : 'Everyone on this request can read it.') + '</p>' +
        '<p class="n-error" id="' + id + '-err"' + (st.err ? '' : ' hidden') + '>' + icon('alert', 'ic--sm') + '<span>' + esc(st.err) + '</span></p>' +
        '<div class="n-agent-acts">' + (back ? btn('primary', 'send-back', 'Send back to ' + esc(to)) : btn('primary', 'post', 'Add comment')) + btn('ghost', 'close', 'Cancel') + '</div></div>';
    }
    function html() {
      var s = st.state, b = APR_BADGE[s], h = '';
      h += '<div class="n-agent-top">' + badge(b[0], b[1] + (s === 'other' ? waitingOn() : '')) + (c.due && (s === 'you' || s === 'other') ? '<span class="n-approval__due">' + icon('calendar', 'ic--sm') + 'Due ' + esc(c.due) + '</span>' : '') + '</div>';
      h += '<h3 class="n-agent-title" id="' + id + '-t" tabindex="-1">' + esc(c.title) + '</h3>';
      h += '<div class="n-approval__from"><span class="n-avatar n-avatar--sm" data-tint="1" aria-hidden="true">' + esc(initials(req.name)) + '</span><span>Requested by <b>' + esc(req.name) + '</b>' + (req.role ? ', ' + esc(req.role) : '') + '</span>' + (c.drafted === false ? '' : byNaya()) + '</div>';
      if (c.summary && c.summary.length && s !== 'withdrawn') h += '<dl class="n-dl">' + c.summary.map(function (r) { return '<div' + (r[2] ? ' class="n-total"' : '') + '><dt>' + esc(r[0]) + '</dt><dd>' + esc(r[1]) + '</dd></div>'; }).join('') + '</dl>';
      if (chain.length && s !== 'withdrawn') h += chainHTML();
      if (st.comments.length) h += '<div class="n-field"><p class="n-agent-label">Comments</p><ul class="n-approval__comments">' + st.comments.map(function (m) { return '<li><b>' + esc(m.who) + '</b> <span class="n-agent-meta">' + esc(m.when || '') + '</span><p>' + esc(m.text) + '</p></li>'; }).join('') + '</ul></div>';
      if (st.compose) return h + compose();
      if (s === 'you') {
        if (c.pay) h += '<div class="n-field"><label class="n-check"><input type="checkbox" data-na="attest"' + (st.attest ? ' checked' : '') + ' aria-describedby="' + id + '-err"' + (st.err ? ' aria-invalid="true"' : '') + '><span>' + esc(c.attest || 'I reviewed the open items and the change from last month.') + '</span></label><p class="n-error" id="' + id + '-err"' + (st.err ? '' : ' hidden') + '>' + icon('alert', 'ic--sm') + '<span>' + esc(st.err) + '</span></p></div>';
        h += '<div class="n-agent-acts">' + btn('primary', 'approve', esc(c.approve || 'Approve'), c.pay && !st.attest ? ' aria-disabled="true" aria-describedby="' + id + '-err"' : '') + btn('secondary', 'back', 'Send back with a note') + btn('ghost', 'comment', 'Comment') + '</div>';
      } else if (s === 'other') {
        h += '<p class="n-agent-meta">' + esc(waitingOn()) + ' decides next. You can add a comment.</p><div class="n-agent-acts">' + btn('secondary', 'comment', 'Comment') + '</div>';
      } else if (s === 'approved') h += done(st.result, st.undo ? 'Undo approval' : '');
      else if (s === 'sentback') h += done(st.result, st.undo ? 'Undo' : '') + (st.note ? '<blockquote class="n-action__text">' + esc(st.note) + '</blockquote>' : '');
      else if (s === 'withdrawn') h += plain(st.result || 'The requester withdrew this. Nothing to do.', 'info');
      return h;
    }
    function render(focus) { paint(el, view, html(), focus); }
    function grab() { var ta = $('[data-na="note"]', view); if (ta) st.note = ta.value; }
    function undoable() { st.undo = true; clearTimeout(undoTimer); undoTimer = setTimeout(function () { st.undo = false; render(); }, c.undoFor || 30000); }
    el.addEventListener('click', function (ev) {
      var t = ev.target.closest('[data-na]'); if (!t || !el.contains(t)) return;
      var a = t.getAttribute('data-na'), me = mine(), when = clock();
      if (a === 'approve') {
        if (c.pay && !st.attest) { st.err = 'Tick the box to confirm you reviewed the run first.'; render('[data-na="attest"]'); return; }
        t.setAttribute('aria-busy', 'true');
        setTimeout(function () {
          if (me) { me.status = 'done'; me.when = when; }
          var nx = chain.filter(function (p) { return p.status === 'next'; })[0]; if (nx) nx.status = 'current';
          st.state = 'approved'; st.err = ''; st.result = 'Approved by you, ' + when + '. ' + (nx ? nx.name + ' approves next.' : 'All approvals are in.'); undoable();
          render('[data-na-focus]'); say(el, st.result);
          if (typeof c.onApprove === 'function') c.onApprove();
        }, 700);
      } else if (a === 'back' || a === 'comment') { st.compose = a; st.err = ''; render('[data-na="note"]'); }
      else if (a === 'close') { grab(); var was = st.compose; st.compose = null; st.err = ''; render('[data-na="' + was + '"]'); }
      else if (a === 'send-back' || a === 'post') {
        grab();
        if (!st.note.trim()) { st.err = a === 'send-back' ? 'Write what ' + first(req.name) + ' needs to change. A note is required to send this back.' : 'Write a comment first.'; render('[data-na="note"]'); return; }
        st.err = '';
        if (a === 'post') { st.comments.push({ who: 'You', when: when, text: st.note.trim() }); st.note = ''; st.compose = null; render('[data-na="comment"]'); say(el, 'Comment added.'); return; }
        if (me) { me.status = 'back'; me.when = when; }
        st.compose = null; st.state = 'sentback'; st.note = st.note.trim(); st.result = 'Sent back to ' + req.name + ' by you, ' + when + '.'; undoable();
        render('[data-na-focus]'); say(el, st.result + ' Note: ' + st.note);
        if (typeof c.onSendBack === 'function') c.onSendBack(st.note);
      } else if (a === 'undo') {
        clearTimeout(undoTimer);
        if (me) { me.status = 'current'; me.when = ''; }
        chain.forEach(function (p) { if (!p.you && p.status === 'current') p.status = 'next'; });
        st.state = 'you'; st.attest = false; st.undo = false; render('#' + id + '-t'); say(el, 'Undone. The request is waiting on you again.');
      }
    });
    el.addEventListener('input', function (ev) {
      if (ev.target.getAttribute('data-na') !== 'attest') return;
      st.attest = ev.target.checked; var b = $('[data-na="approve"]', view);
      if (b) { if (st.attest) { b.removeAttribute('aria-disabled'); b.removeAttribute('aria-describedby'); } else b.setAttribute('aria-disabled', 'true'); }
      if (st.attest && st.err) { st.err = ''; $('#' + id + '-err', view).hidden = true; ev.target.removeAttribute('aria-invalid'); }
    });
    render();
    return { set: function (s) { st.state = s; render(); }, el: el };
  }

  /* ---------- 5. multi-step job ---------- */
  var STEP = { done: ['success', 'Done', 'is-done'], running: ['info', 'In progress', 'is-current'], paused: ['', 'Paused', 'is-current'], waiting: ['warning', 'Waiting on you', 'is-waiting'], failed: ['danger', 'Failed', 'is-failed'], todo: ['plain', 'Not started', ''], skipped: ['plain', 'Not done', ''] };
  var RUN_BADGE = { ready: ['plain', 'Not started'], running: ['info', 'Running'], paused: ['', 'Paused'], waiting: ['warning', 'Waiting on you'], failed: ['danger', 'Failed'], done: ['success', 'Done'], cancelled: ['', 'Cancelled'] };
  function run(el, c) {
    c = c || {};
    var id = uid('run'), timer = null;
    var steps = (c.steps || []).map(function (s) { return { label: s.label, note: s.note || '', status: s.status || 'todo', ms: s.ms || 1400, wait: s.wait, fail: s.fail, doneNote: s.doneNote }; });
    var handName = nameOf(c.handTo);
    var st = { state: c.state || 'running', result: c.when || '' };
    var view = shell(el, 'n-agentrun', id);
    var names = function (f) { return steps.filter(f).map(function (s) { return s.label; }); };
    function derive() {
      if (st.state === 'cancelled' || st.state === 'ready') return;
      if (steps.some(function (s) { return s.status === 'failed'; })) st.state = 'failed';
      else if (steps.some(function (s) { return s.status === 'waiting'; })) st.state = 'waiting';
      else if (steps.every(function (s) { return s.status === 'done'; })) st.state = 'done';
      else if (steps.some(function (s) { return s.status === 'paused'; })) st.state = 'paused';
      else st.state = 'running';
    }
    function summary() {
      var d = names(function (s) { return s.status === 'done'; }), nd = names(function (s) { return s.status !== 'done'; });
      return '<div class="n-agent-sum" tabindex="-1" data-na-focus>' + (st.state === 'failed' ? '<p><b>' + esc(c.failText || 'Naya stopped because a step failed.') + '</b></p>' : st.state === 'cancelled' ? '<p><b>Cancelled by you, ' + esc(st.result) + '.</b></p>' : '') +
        '<p><b>Done:</b> ' + esc(d.join(', ') || 'nothing yet') + '</p><p><b>Not done:</b> ' + esc(nd.join(', ') || 'nothing') + '</p>' +
        '<p>' + esc(c.safeText || 'Nothing was saved to the payroll run.') + '</p></div>';
    }
    function html() {
      var s = st.state, b = RUN_BADGE[s], doneN = steps.filter(function (x) { return x.status === 'done'; }).length, h = '';
      h += '<div class="n-agentrun__head"><span class="n-mark" aria-hidden="true">N</span><div><h3 class="n-agent-title" id="' + id + '-t" tabindex="-1">' + esc(c.title) + '</h3><p class="n-agent-meta">' + esc(c.meta || '') + '</p></div>' + badge(b[0], b[1]) + '</div>';
      h += '<div class="n-progress"><div class="n-progress__top"><span>' + doneN + ' of ' + steps.length + ' steps done</span></div><div class="n-bar' + (s === 'failed' ? ' n-bar--danger' : s === 'done' ? ' n-bar--success' : '') + '" role="progressbar" aria-label="Steps done" aria-valuemin="0" aria-valuemax="' + steps.length + '" aria-valuenow="' + doneN + '" aria-valuetext="' + doneN + ' of ' + steps.length + ' steps done"><i style="width:' + Math.round(doneN / Math.max(steps.length, 1) * 100) + '%"></i></div></div>';
      h += '<ol class="n-timeline n-agentrun__steps">' + steps.map(function (x, i) {
        var m = STEP[x.status] || STEP.todo;
        var dot = x.status === 'done' ? icon('check', 'ic--sm') : x.status === 'failed' ? icon('x', 'ic--sm') : x.status === 'waiting' ? icon('alert', 'ic--sm') : String(i + 1);
        return '<li class="' + m[2] + '"' + (x.status === 'running' || x.status === 'waiting' ? ' aria-current="step"' : '') + '><span class="n-tl-dot" aria-hidden="true">' + dot + '</span><div><b>' + esc(x.label) + '</b>' + (x.note ? '<small>' + esc(x.note) + '</small>' : '') + '</div><span class="n-r">' + badge(m[0], m[1]) + '</span></li>';
      }).join('') + '</ol>';
      if (s === 'ready') h += '<div class="n-agent-acts">' + btn('primary', 'start', esc(c.startLabel || 'Start')) + '</div>';
      if (s === 'running' || s === 'paused') h += '<div class="n-agent-acts">' + (s === 'paused' ? btn('secondary', 'resume', icon('play', 'ic--sm') + 'Resume') : btn('secondary', 'pause', icon('pause', 'ic--sm') + 'Pause')) + btn('ghost', 'cancel', 'Cancel job') + '</div>';
      if (s === 'waiting') {
        var w = steps.filter(function (x) { return x.status === 'waiting'; })[0] || {}, wt = w.wait || {};
        h += '<div class="n-agent-sum n-agent-sum--warn"><p><b>Naya needs a decision.</b> ' + esc(wt.text || '') + '</p></div><div class="n-agent-acts">' +
          (wt.href ? '<a class="n-btn n-btn--primary" href="' + esc(wt.href) + '" data-na="decide">' + esc(wt.label || 'Open the decision') + '</a>' : btn('primary', 'decide', esc(wt.label || 'Open the decision'))) + btn('ghost', 'cancel', 'Cancel job') + '</div>';
      }
      if (s === 'failed') h += summary() + (st.handed ? done(st.handed) : '<div class="n-agent-acts">' + btn('primary', 'retry', 'Retry ' + esc(lowerFirst(names(function (x) { return x.status === 'failed'; })[0] || 'the step'))) + (handName ? btn('secondary', 'hand', 'Hand to ' + esc(handName)) : '') + '</div>');
      if (s === 'cancelled') h += summary();
      if (s === 'done') h += '<div class="n-agent-done">' + icon('check', 'ic--sm') + '<p tabindex="-1" data-na-focus>' + esc(c.doneText || 'Done. Nothing changes until a person approves it.') + '</p></div>' + (c.open ? '<div class="n-agent-acts"><a class="n-btn n-btn--primary" href="' + esc(c.open.href || '#') + '">' + esc(c.open.label) + '</a></div>' : '');
      return h;
    }
    function render(focus) { paint(el, view, html(), focus); }
    derive();
    function cur() { for (var i = 0; i < steps.length; i++) if (steps[i].status !== 'done') return i; return -1; }
    function step(i, status, note) {
      var x = steps[i]; if (!x) return; x.status = status; if (note != null) x.note = note;
      derive(); render();
      say(el, x.label + ': ' + lowerFirst(STEP[status][1]) + (note ? '. ' + note : '') + (st.state === 'done' ? '. All steps done.' : ''));
    }
    function advance() {
      clearTimeout(timer); if (!c.demo || st.state !== 'running') return;
      var i = cur(); if (i < 0) return;
      var x = steps[i];
      if (x.status !== 'running') { step(i, 'running'); }
      timer = setTimeout(function () {
        if (st.state !== 'running') return;
        if (x.wait && !x.waited) { x.waited = true; step(i, 'waiting', x.wait.note); return; }
        if (x.fail && !x.failed) { x.failed = true; step(i, 'failed', x.fail); return; }
        step(i, 'done', x.doneNote || x.note); advance();
      }, x.ms);
    }
    el.addEventListener('click', function (ev) {
      var t = ev.target.closest('[data-na]'); if (!t || !el.contains(t)) return;
      var a = t.getAttribute('data-na'), i = cur();
      if (a === 'start') { st.state = 'running'; render('#' + id + '-t'); advance(); if (typeof c.onStart === 'function') c.onStart(); }
      else if (a === 'pause') { clearTimeout(timer); if (i > -1) steps[i].status = 'paused'; derive(); render('[data-na="resume"]'); say(el, steps[i].label + ': paused.'); }
      else if (a === 'resume') { if (i > -1) steps[i].status = 'running'; derive(); render('[data-na="pause"]'); say(el, steps[i].label + ': in progress.'); advance(); }
      else if (a === 'cancel') { clearTimeout(timer); steps.forEach(function (x) { if (x.status !== 'done') x.status = 'skipped'; }); st.state = 'cancelled'; st.result = clock(); render('[data-na-focus]'); if (typeof c.onCancel === 'function') c.onCancel(); }
      else if (a === 'decide') {
        if (t.tagName === 'A' && typeof c.onDecide !== 'function' && !c.demo) return;
        if (t.tagName === 'A') ev.preventDefault();
        if (typeof c.onDecide === 'function') { c.onDecide(i); return; }
        steps[i].status = 'running'; steps[i].note = steps[i].wait && steps[i].wait.after || steps[i].note; derive(); render('#' + id + '-t'); say(el, steps[i].label + ': in progress.'); advance();
      }
      else if (a === 'retry') { if (typeof c.onRetry === 'function') { c.onRetry(i); return; } steps[i].status = 'running'; steps[i].note = 'Second try'; derive(); render('#' + id + '-t'); say(el, steps[i].label + ': in progress, second try.'); advance(); }
      else if (a === 'hand') { st.handed = 'Handed to ' + handName + ', ' + clock() + ', with the steps above. Naya won\'t retry.'; render('.n-agent-done [data-na-focus]'); say(el, st.handed); if (typeof c.onHand === 'function') c.onHand(); }
    });
    render();
    return { step: step, start: function () { st.state = 'running'; render(); advance(); }, pause: function () { var b = $('[data-na="pause"]', view); if (b) b.click(); }, resume: function () { var b = $('[data-na="resume"]', view); if (b) b.click(); }, cancel: function () { var b = $('[data-na="cancel"]', view); if (b) b.click(); }, el: el };
  }

  /* ---------- 6. error and hand-off ---------- */
  var FAIL_BADGE = { retry: ['danger', 'Failed'], permission: ['warning', 'No access'], scope: ['info', 'Not something Naya does'] };
  function fail(el, c) {
    c = c || {};
    var kind = c.kind || 'retry', id = uid('fail'), st = { state: 'open', result: '' };
    var view = shell(el, 'n-agentfail n-agentfail--' + kind, id);
    var hand = c.handTo ? (typeof c.handTo === 'object' ? c.handTo : { name: c.handTo }) : null;
    function html() {
      var b = FAIL_BADGE[kind], h = '';
      h += '<div class="n-agent-top">' + badge(b[0], b[1]) + byNaya('Naya') + '</div>';
      h += '<h3 class="n-agent-title" id="' + id + '-t" tabindex="-1">' + esc(c.title) + '</h3>';
      if (c.what) h += '<p>' + esc(c.what) + '</p>';
      if (c.notDone && c.notDone.length) h += '<div class="n-agent-sum"><p><b>Not done</b></p>' + list(c.notDone) + '</div>';
      if (st.state === 'handed') return h + done(st.result, 'Undo');
      if (st.state === 'fixed') return h + done(st.result);
      if (hand && c.context) h += '<div class="n-field"><p class="n-agent-label" id="' + id + '-cx">' + esc(hand.name) + ' will get</p><div class="n-agent-sum" aria-labelledby="' + id + '-cx" role="group">' + list(c.context) + '</div></div>';
      h += '<div class="n-agent-acts">';
      if (kind === 'retry') h += btn('primary', 'retry', esc(c.retryLabel || 'Retry'), st.state === 'busy' ? ' aria-busy="true" aria-disabled="true"' : '');
      if (kind === 'scope' && c.open) h += '<a class="n-btn n-btn--primary" href="' + esc(c.open.href || '#') + '">' + esc(c.open.label) + '</a>';
      if (hand) h += btn(kind === 'permission' ? 'primary' : 'secondary', 'hand', 'Hand to ' + esc(hand.name), st.state === 'busy' ? ' disabled' : '');
      return h + '</div>';
    }
    function render(focus) { paint(el, view, html(), focus); }
    el.addEventListener('click', function (ev) {
      var t = ev.target.closest('[data-na]'); if (!t || !el.contains(t)) return;
      var a = t.getAttribute('data-na');
      if (a === 'retry') {
        if (st.state === 'busy') return; st.state = 'busy'; render('[data-na="retry"]');
        var end = function (ok, msg) { st.state = ok ? 'fixed' : 'open'; st.result = msg || (ok ? 'Done on the second try, ' + clock() + '.' : ''); render(ok ? '[data-na-focus]' : '[data-na="retry"]'); say(el, ok ? st.result : 'Failed again. ' + (c.what || '')); };
        if (typeof c.onRetry === 'function') c.onRetry(end); else setTimeout(function () { end(true, c.retryDone); }, 900);
      } else if (a === 'hand') {
        st.state = 'handed'; st.result = 'Handed to ' + hand.name + ', ' + clock() + '. ' + first(hand.name) + ' got the context above. Naya won\'t retry this.';
        render('.n-agent-done [data-na-focus]'); say(el, st.result); if (typeof c.onHand === 'function') c.onHand();
      } else if (a === 'undo') { st.state = 'open'; render('[data-na="hand"]'); say(el, 'Undone. ' + hand.name + ' won\'t get it.'); }
    });
    render();
    return { el: el };
  }

  /* ---------- 7. nudge ---------- */
  function nudge(el, c) {
    c = c || {};
    var id = uid('ndg'), st = { state: 'open' };
    var view = shell(el, 'n-nudge', id);
    el.setAttribute('role', 'region');
    function html() {
      if (st.state === 'later') return '<div class="n-agent-collapsed"><p tabindex="-1" data-na-focus id="' + id + '-t">' + esc(c.laterText || 'Hidden until tomorrow, 9 am.') + '</p>' + btn('ghost n-btn--sm', 'undo', 'Undo') + '</div>';
      return '<span class="n-mark" aria-hidden="true">N</span><div class="n-nudge__body"><p class="n-agent-meta">' + esc(c.from || 'Naya noticed') + '</p>' +
        '<h3 class="n-agent-title" id="' + id + '-t" tabindex="-1">' + esc(c.title) + '</h3>' +
        '<dl class="n-nudge__facts">' + (c.due ? '<div><dt>Due</dt><dd>' + esc(c.due) + '</dd></div>' : '') + (c.consequence ? '<div><dt>If not</dt><dd>' + esc(c.consequence) + '</dd></div>' : '') + '</dl>' +
        '<div class="n-agent-acts">' + btn('secondary', 'act', esc(c.action || 'Open')) + btn('ghost', 'later', 'Not now') + '</div></div>';
    }
    function render(focus) { el.classList.toggle('is-collapsed', st.state === 'later'); paint(el, view, html(), focus); }
    el.addEventListener('click', function (ev) {
      var t = ev.target.closest('[data-na]'); if (!t || !el.contains(t)) return;
      var a = t.getAttribute('data-na');
      if (a === 'act') { if (typeof c.onAction === 'function') c.onAction(); else toast(c.actionToast || 'Draft ready. Review it before it goes.'); }
      else if (a === 'later') { st.state = 'later'; render('[data-na="undo"]'); if (typeof c.onLater === 'function') c.onLater(); }
      else if (a === 'undo') { st.state = 'open'; render('[data-na="act"]'); }
    });
    render();
    return { el: el };
  }

  /* ---------- 8. activity log ---------- */
  function logRows(rows) {
    return (rows || []).map(function (r) {
      var naya = r.actor === 'naya';
      var who = naya ? 'Naya' + (r.forName ? ' for ' + r.forName : '') : r.name;
      var meta = [];
      if (r.read && r.read.length) meta.push('Read ' + r.read.join(', '));
      if (r.approvedBy) meta.push('Approved by ' + r.approvedBy);
      if (r.note) meta.push(r.note);
      return '<li>' + (naya ? '<span class="n-mark n-mark--sm" aria-hidden="true">N</span>' : '<span class="n-avatar n-avatar--sm" data-tint="1" aria-hidden="true">' + esc(initials(r.name)) + '</span>') +
        '<div><p class="n-agentlog__what"><b>' + esc(who) + '</b>' + (naya ? ' <span class="n-badge n-badge--plain">Agent</span>' : '') + ' ' + esc(r.verb) + '</p>' + (meta.length ? '<p class="n-agentlog__meta">' + esc(meta.join(' · ')) + '</p>' : '') + '</div>' +
        '<time' + (r.iso ? ' datetime="' + esc(r.iso) + '"' : '') + '>' + esc(r.when) + '</time></li>';
    }).join('');
  }
  function log(el, c) {
    var rows = Array.isArray(c) ? c : (c || {}).rows;
    el.classList.add('n-agentlog'); if (c && c.label) el.setAttribute('aria-label', c.label);
    el.innerHTML = logRows(rows);
    return { el: el };
  }

  /* ---------- mount from JSON (library and static pages) ---------- */
  var KINDS = { answer: answer, action: action, approval: approval, run: run, fail: fail, nudge: nudge, log: log };
  function init(root) {
    root = root || document;
    $$('script[type="application/json"][data-agent]', root).forEach(function (s) {
      var kind = s.getAttribute('data-agent'), fn = KINDS[kind]; if (!fn) return;
      var cfg; try { cfg = JSON.parse(s.textContent); } catch (e) { return; }
      var el = document.createElement(kind === 'log' ? 'ol' : 'div');
      if (cfg.id && kind !== 'answer') el.id = cfg.id;
      s.parentNode.replaceChild(el, s); fn(el, cfg);
    });
  }
  /* any button with data-agent-play="<answer id>" streams that answer again */
  document.addEventListener('click', function (ev) {
    var b = ev.target.closest && ev.target.closest('[data-agent-play]'); if (!b) return;
    var t = document.getElementById(b.getAttribute('data-agent-play')); if (!t) return;
    var c = {}, k; for (k in (t._cfg || {})) c[k] = t._cfg[k]; delete c.state;
    stream(t, c);
  });

  window.NayaAgent = { stream: stream, answer: answer, action: action, approval: approval, run: run, fail: fail, nudge: nudge, log: log, sources: function (a, l) { return sources(a, l); }, source: source, init: init };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { init(document); }); else init(document);
})();
