/* =====================================================================
   NAYA COMPONENT BEHAVIOURS · v1.6 · LOCKED 3 Dec 2026 (see components.css; lock file tests/components.lock.json)
   NayaUI.init(root)  wires menus, tabs, segmented controls, dialogs, drawers,
                      toasts, tags, file drop, combobox, command palette,
                      date presets and approval sign-off. NayaUI.tabsCue(el) adds n-tabs--more-start/-end when a tab strip overflows.
   NayaGrid(el, cfg)  data grid: search, filter chips, sort, select, bulk bar,
                      column visibility, density, paging, pay masking, totals.
   NayaChart.bar/line/hbar/heat(el, cfg)  SVG charts with tooltips,
                      keyboard focus and a table view.
   NayaCalendar(el, cfg)  day, week, month and agenda calendar (all-day rows, current-time line,
                      search, type filters, phone layout); NayaOrg(el, cfg) org chart as an ARIA tree.
   Icons come from app/icons.js (one sprite for every page): <use href="#ni-name">.
   ===================================================================== */
(function () {
  'use strict';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var esc = function (v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var icon = function (n, cls) { return '<svg class="ic ' + (cls || '') + '" aria-hidden="true"><use href="#ni-' + n + '"/></svg>'; };
  var INR = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 });
  var inr = function (n) { return '₹' + INR.format(Math.round(n)); };
  var lakh = function (n) { return '₹' + (n / 1e5).toFixed(1) + ' L'; };
  /* safeHref(url, { absolute }): the one rule for every link the library writes or accepts.
     Allowed: http(s)://, mailto:, tel:, and (unless absolute) relative '#route', '/path', './x', '../x' and bare paths with no scheme.
     Anything else (javascript:, data:, vbscript:, protocol-relative //host, backslash tricks) becomes '#'. */
  function safeHref(v, o) {
    v = String(v == null ? '' : v).trim();
    var c = v.replace(/[\u0000-\u0020\u007f-\u009f\u200b-\u200f\u2028\u2029\ufeff]/g, '');
    if (!c) return '#';
    var m = /^([a-zA-Z][a-zA-Z0-9+.\-]*):/.exec(c);
    if (m) {
      var sc = m[1].toLowerCase();
      if (sc === 'http' || sc === 'https') return /^https?:\/\/[^\/\\\s]/i.test(c) ? v : '#';
      return (sc === 'mailto' || sc === 'tel') && c.length > sc.length + 1 ? v : '#';
    }
    if (o && o.absolute) return '#';
    if (/^[\/\\]{2}/.test(c) || c.charAt(0) === '\\') return '#';
    return v;
  }
  var FOCUSABLE = 'a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';

  /* ---------- toasts ---------- */
  /* toast(msg) or toast(msg, actionLabel, onAction[, opts]): the action button calls onAction (e.g. a real undo).
     At most 2 stay on screen; the newest replaces the oldest. opts.kind: a new toast of the same kind replaces the last one
     (e.g. 'persona'). Each toast belongs to the current scope (toast.scope(name), e.g. the area) so a host can drop undo toasts
     that no longer apply: toast.clear(function (info) { return info.undo && info.scope !== 'payroll'; }).
     Timing (WCAG 2.2.1): plain toasts stay 5 s, toasts with an action 15 s; both pause while hovered or focused, and Escape closes one. */
  var TOAST_MS = 5000, TOAST_UNDO_MS = 15000, toastScope = '';
  function dropToast(t) { if (t._timer) clearTimeout(t._timer); t._timer = null; t._gone = true; if (t.parentNode) t.parentNode.removeChild(t); }
  function toast(msg, action, onAction, opts) {
    opts = opts || {};
    var region = $('#n-toasts');
    if (!region) { region = document.createElement('div'); region.id = 'n-toasts'; region.className = 'n-toasts'; region.setAttribute('role', 'status'); region.setAttribute('aria-live', 'polite'); document.body.appendChild(region); }
    if (opts.kind) $$('.n-toast', region).forEach(function (o) { if (o._kind === opts.kind) dropToast(o); });
    var t = document.createElement('div'); t.className = 'n-toast';
    t._kind = opts.kind || ''; t._scope = opts.scope != null ? String(opts.scope) : toastScope; t._undo = !!action;
    t.innerHTML = '<span>' + esc(msg) + '</span>' + (action ? '<button type="button">' + esc(action) + '</button>' : '');
    region.appendChild(t);
    if (!region._back) { region._back = true; region.addEventListener('focusin', function (e) { if (e.relatedTarget && !region.contains(e.relatedTarget)) region._from = e.relatedTarget; }); }
    var back = function () {
      /* the toast (and the focused button) is gone: put focus back where it was, else on the page heading, never <body> */
      var from = region._from, a = document.activeElement;
      if (!a || a === document.body || !a.isConnected) {
        if (from && from.isConnected && from !== document.body && from.focus) from.focus();
        else { var h = $('h1'); if (h) { if (!h.hasAttribute('tabindex')) h.tabIndex = -1; h.focus(); } }
      }
    };
    var b = t.querySelector('button'); if (b) b.addEventListener('click', function () {
      dropToast(t); if (typeof onAction === 'function') onAction(); else toast('Undone');
      back();
    });
    while (region.children.length > 2) dropToast(region.firstChild);
    /* the timer pauses while the pointer or focus is on the toast and resumes with the time that was left */
    var left = action ? TOAST_UNDO_MS : TOAST_MS, since = 0, hover = false, focus = false;
    var run = function () { if (t._gone || hover || focus || t._timer) return; since = Date.now(); t._timer = setTimeout(function () { dropToast(t); }, left); };
    var hold = function () { if (t._timer) { clearTimeout(t._timer); t._timer = null; left = Math.max(1000, left - (Date.now() - since)); } };
    t.addEventListener('mouseenter', function () { hover = true; hold(); });
    t.addEventListener('mouseleave', function () { hover = false; run(); });
    t.addEventListener('focusin', function () { focus = true; hold(); });
    t.addEventListener('focusout', function (e) { if (t.contains(e.relatedTarget)) return; focus = false; run(); });
    t.addEventListener('keydown', function (e) { if (e.key === 'Escape') { dropToast(t); back(); } });
    run();
    unhide(region);
    return t;
  }
  /* a toast never hides the control you are on or the page's next step (WCAG 2.4.11): if the focused element, a primary button
     or a form control on the page sits under the toasts, the page scrolls up just enough, without pushing the first one off the top */
  function unhide(region) {
    if (!region.getBoundingClientRect || !window.scrollBy) return;
    var rt = region.getBoundingClientRect(); if (!rt.height) return;
    var a = document.activeElement, list = $$('.n-btn--primary, input:not([type="hidden"]), select, textarea').concat(a && a !== document.body ? [a] : []);
    var need = 0, room = Infinity;
    list.forEach(function (el) {
      if (region.contains(el) || el.closest('.dock, [role="dialog"], .n-drawer, .n-palette, [aria-modal="true"]')) return;
      var r = el.getBoundingClientRect(); if (!r.width || r.bottom <= 0 || r.top >= window.innerHeight) return;
      room = Math.min(room, r.top - 8);
      if (r.bottom > rt.top - 8 && r.top < rt.bottom && r.right > rt.left && r.left < rt.right) need = Math.max(need, r.bottom - rt.top + 12);
    });
    if (need > 0) window.scrollBy(0, Math.min(need, Math.max(0, room)));
  }
  /* the scope new toasts belong to (the host sets it to the current area) */
  toast.scope = function (name) { if (name !== undefined) toastScope = String(name || ''); return toastScope; };
  /* drop the toasts a test accepts ({ kind, scope, undo, text }); with no test, all of them */
  toast.clear = function (test) {
    var region = $('#n-toasts'), n = 0; if (!region) return 0;
    $$('.n-toast', region).forEach(function (t) { if (!test || test({ kind: t._kind, scope: t._scope, undo: t._undo, text: t.textContent })) { dropToast(t); n++; } });
    return n;
  };

  /* ---------- overlays: dialog, drawer, palette ---------- */
  var openStack = [];
  function openOverlay(el, opener) {
    if (!el) return;
    var scrim = document.createElement('div'); scrim.className = 'n-scrim';
    scrim.addEventListener('click', function () { closeOverlay(); });
    document.body.appendChild(scrim);
    el.hidden = false; openStack.push({ el: el, scrim: scrim, opener: opener || document.activeElement });
    var f = $(el.getAttribute('data-initial') || FOCUSABLE, el); (f || el).focus();
  }
  function closeOverlay() {
    var top = openStack.pop(); if (!top) return;
    top.el.hidden = true; top.scrim.remove();
    if (top.opener && top.opener.focus) top.opener.focus();
  }
  function trapTab(ev) {
    var top = openStack[openStack.length - 1]; if (!top || ev.key !== 'Tab') return;
    var f = $$(FOCUSABLE, top.el).filter(function (x) { return x.offsetParent !== null; }); if (!f.length) return;
    var first = f[0], last = f[f.length - 1];
    if (ev.shiftKey && document.activeElement === first) { ev.preventDefault(); last.focus(); }
    else if (!ev.shiftKey && document.activeElement === last) { ev.preventDefault(); first.focus(); }
  }

  /* ---------- menus ---------- */
  function closeMenus(except) { $$('.n-menu').forEach(function (m) { if (m !== except && !m.hidden) { m.hidden = true; var b = $('[aria-controls="' + m.id + '"]'); if (b) b.setAttribute('aria-expanded', 'false'); } }); }
  function menuKeys(ev, menu) {
    var items = $$('[role^="menuitem"]', menu); var i = items.indexOf(document.activeElement);
    if (ev.key === 'ArrowDown') { ev.preventDefault(); items[(i + 1) % items.length].focus(); }
    else if (ev.key === 'ArrowUp') { ev.preventDefault(); items[(i - 1 + items.length) % items.length].focus(); }
    else if (ev.key === 'Home') { ev.preventDefault(); items[0].focus(); }
    else if (ev.key === 'End') { ev.preventDefault(); items[items.length - 1].focus(); }
    else if (ev.key === 'Escape' || ev.key === 'Tab') { menu.hidden = true; var b = $('[aria-controls="' + menu.id + '"]'); if (b) { b.setAttribute('aria-expanded', 'false'); if (ev.key === 'Escape') b.focus(); } }
  }

  /* ---------- combobox ---------- */
  function combo(wrap) {
    if (wrap._nCombo) return; wrap._nCombo = true;
    var input = $('input', wrap), list = $('[role="listbox"]', wrap);
    var data = JSON.parse(wrap.getAttribute('data-options') || '[]'), active = -1, shown = [];
    function render(q) {
      q = (q || '').toLowerCase();
      shown = data.filter(function (o) { return !q || (o.label + ' ' + (o.sub || '')).toLowerCase().indexOf(q) > -1; }).slice(0, 8);
      list.innerHTML = shown.length ? shown.map(function (o, i) { return '<li role="option" id="' + list.id + '-' + i + '" aria-selected="false" class="' + (i === active ? 'is-active' : '') + '" data-i="' + i + '"><span class="n-avatar n-avatar--sm" data-tint="1" aria-hidden="true">' + esc(o.label.split(' ').map(function (p) { return p[0]; }).slice(0, 2).join('')) + '</span><span>' + esc(o.label) + '<small>' + esc(o.sub || '') + '</small></span></li>'; }).join('') : '<li role="option" aria-disabled="true" aria-selected="false"><span class="n-muted">No one matches. Check the spelling or search by employee ID.</span></li>';
      input.setAttribute('aria-activedescendant', active > -1 ? list.id + '-' + active : '');
    }
    function open(v) { list.hidden = !v; input.setAttribute('aria-expanded', v); }
    function pick(i) { var o = shown[i]; if (!o) return; input.value = o.label; open(false); toast('Selected ' + o.label); }
    input.addEventListener('input', function () { active = -1; render(input.value); open(true); });
    input.addEventListener('focus', function () { render(input.value); open(true); });
    input.addEventListener('blur', function () { setTimeout(function () { open(false); }, 150); });
    input.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowDown') { e.preventDefault(); open(true); active = Math.min(active + 1, shown.length - 1); render(input.value); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); active = Math.max(active - 1, 0); render(input.value); }
      else if (e.key === 'Enter' && active > -1) { e.preventDefault(); pick(active); }
      else if (e.key === 'Escape') open(false);
    });
    list.addEventListener('mousedown', function (e) { var li = e.target.closest('[data-i]'); if (li) { e.preventDefault(); pick(+li.getAttribute('data-i')); } });
  }

  /* ---------- command palette ---------- */
  /* items: { label, kind, icon, group, keywords }. Search matches label + keywords. Groups show as headings in this order:
     Actions, Pages, Tasks, People (other groups after). At most 50 options show; a last row says how many more. */
  var PAL_MAX = 50, PAL_ORDER = ['Actions', 'Pages', 'Tasks', 'People'];
  function palette() {
    var el = $('#n-palette'); if (!el || el._nPal) return; el._nPal = true;
    var input = $('input', el), list = $('ul', el);
    var items = JSON.parse(el.getAttribute('data-items') || '[]'), sel = 0, shown = items;
    function groupsOf(rows) {
      var names = PAL_ORDER.slice(); rows.forEach(function (it) { var g = it.group || ''; if (names.indexOf(g) < 0) names.push(g); });
      return names.map(function (g) { return { name: g, rows: rows.filter(function (it) { return (it.group || '') === g; }) }; }).filter(function (g) { return g.rows.length; });
    }
    function render() {
      var q = input.value.trim().toLowerCase();
      var hits = items.filter(function (it) { return !q || (it.label + ' ' + (it.keywords || '')).toLowerCase().indexOf(q) > -1; });
      var groups = groupsOf(hits), room = PAL_MAX;
      /* every group shows in order; the later groups (people) get what is left of the 50, earlier ones keep their place */
      groups.forEach(function (g, gi) {
        var later = groups.length - gi - 1, take = Math.max(0, Math.min(g.rows.length, room - later * (q ? 0 : 3)));
        g.show = g.rows.slice(0, take); room -= take;
      });
      shown = []; groups.forEach(function (g) { g.show.forEach(function (it) { shown.push(it); }); });
      sel = Math.min(sel, Math.max(shown.length - 1, 0));
      var html = '', i = 0;
      groups.forEach(function (g) {
        if (!g.show.length) return;
        if (g.name) html += '<li role="presentation" class="n-pal__h">' + esc(g.name) + '</li>';
        g.show.forEach(function (it) { html += '<li role="option" id="pal-' + i + '" aria-selected="' + (i === sel) + '" data-i="' + i + '">' + icon(it.icon || 'search', 'ic--sm') + '<span>' + esc(it.label) + '</span><small>' + esc(it.kind || '') + '</small></li>'; i++; });
      });
      if (hits.length > shown.length) html += '<li role="presentation" class="n-pal__more">' + (hits.length - shown.length) + ' more. Keep typing to narrow.</li>';
      list.innerHTML = html || '<li role="option" aria-selected="false" aria-disabled="true">No results. Try a person, a check or a page.</li>';
      input.setAttribute('aria-activedescendant', shown.length ? 'pal-' + sel : '');
      var cur = list.querySelector('[aria-selected="true"]'); if (cur && cur.scrollIntoView) cur.scrollIntoView({ block: 'nearest' });
    }
    function go(i) { var it = shown[i]; if (!it) return; closeOverlay();
      /* hosts can take the pick (e.g. navigate) by cancelling n-palette-pick; otherwise the demo toast runs */
      if (el.dispatchEvent(new CustomEvent('n-palette-pick', { detail: it, cancelable: true }))) toast('Opened ' + it.label); }
    input.addEventListener('input', function () { sel = 0; render(); });
    input.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowDown') { e.preventDefault(); sel = Math.min(sel + 1, shown.length - 1); render(); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); sel = Math.max(sel - 1, 0); render(); }
      else if (e.key === 'Enter') { e.preventDefault(); go(sel); }
    });
    list.addEventListener('click', function (e) { var li = e.target.closest('[data-i]'); if (li) go(+li.getAttribute('data-i')); });
    el._setItems = function (next) { items = next; };
    el._open = function (opener) { input.value = ''; sel = 0; render(); openOverlay(el, opener); input.focus(); };
  }

  /* ---------- init: delegated wiring ---------- */
  function init(root) {
    root = root || document;
    $$('.n-combo:not(.n-combo--multi)', root).forEach(combo);
    palette();
    $$('.n-tabs', root).forEach(tabsCue);
    $$('[role="tab"]', root).forEach(function (tab) { if (tab._nTab) return; tab._nTab = true; tab.addEventListener('click', function () { selectTab(tab); }); });
    $$('.n-drop', root).forEach(dropWire);
    $$('[data-sign]', root).forEach(signWire);
    wireDoc();
  }
  var docWired = false;
  function wireDoc() {
    if (docWired) return; docWired = true;
    document.addEventListener('click', function (ev) {
      var t = ev.target;
      var opener = t.closest('[data-open]');
      if (opener) { ev.preventDefault(); openOverlay($('#' + opener.getAttribute('data-open')), opener); return; }
      var tb0 = t.closest('[data-toast]');
      if (t.closest('[data-close]')) { closeOverlay(); if (tb0) toast(tb0.getAttribute('data-toast'), tb0.getAttribute('data-undo')); return; }
      if (t.closest('[data-palette]')) { var p = $('#n-palette'); if (p && p._open) p._open(t.closest('[data-palette]')); return; }
      var tb = t.closest('[data-toast]'); if (tb) { toast(tb.getAttribute('data-toast'), tb.getAttribute('data-undo')); }
      var mb = t.closest('[aria-haspopup="menu"]');
      if (mb) { var m = $('#' + mb.getAttribute('aria-controls')); var open = m.hidden; closeMenus(m); m.hidden = !open; mb.setAttribute('aria-expanded', open); if (open) { var first = $('[role^="menuitem"]', m); if (first) first.focus(); } return; }
      var mi = t.closest('[role="menuitemcheckbox"]'); if (mi) { mi.setAttribute('aria-checked', mi.getAttribute('aria-checked') !== 'true'); return; }
      var mi2 = t.closest('.n-menu [role="menuitem"]'); if (mi2) { var menu = mi2.closest('.n-menu'); menu.hidden = true; var ctl = $('[aria-controls="' + menu.id + '"]'); if (ctl) { ctl.setAttribute('aria-expanded', 'false'); ctl.focus(); } return; }
      if (!t.closest('.n-menu')) closeMenus();
      var seg = t.closest('.n-seg[data-single] button'); if (seg) { $$('button', seg.parentNode).forEach(function (b) { b.setAttribute('aria-pressed', b === seg); }); }
      var rm = t.closest('[data-remove]'); if (rm) { var tag = rm.closest('.n-tag'); var name = tag.firstChild.textContent; tag.remove(); toast('Removed ' + name.trim(), 'Undo'); }
      var pr = t.closest('[data-preset]'); if (pr) {
        var wrap = pr.closest('.n-daterange-wrap'), days = +pr.getAttribute('data-preset'), end = new Date(2026, 10, 23), start = new Date(end);
        if (days === 0) start = new Date(2026, 10, 1); else start.setDate(end.getDate() - days + 1);
        var f = function (d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
        $$('input[type="date"]', wrap)[0].value = f(start); $$('input[type="date"]', wrap)[1].value = f(end);
        $$('[data-preset]', wrap).forEach(function (b) { b.setAttribute('aria-pressed', b === pr); });
      }
      var busy = t.closest('[data-busy]'); if (busy) { busy.setAttribute('aria-busy', 'true'); var label = busy.textContent; busy.textContent = busy.getAttribute('data-busy'); setTimeout(function () { busy.removeAttribute('aria-busy'); busy.textContent = label; toast('Payslips generated for 72 people'); }, 1400); }
    });
    document.addEventListener('keydown', function (ev) {
      if ((ev.metaKey || ev.ctrlKey) && ev.key.toLowerCase() === 'k') { var p = $('#n-palette'); if (p && p._open) { ev.preventDefault(); p._open(document.activeElement); } return; }
      var menu = ev.target.closest && ev.target.closest('.n-menu'); if (menu) { menuKeys(ev, menu); return; }
      if (ev.key === 'Escape' && openStack.length) { closeOverlay(); return; }
      trapTab(ev);
      if (ev.target.getAttribute && ev.target.getAttribute('role') === 'tab' && /Arrow(Left|Right)|Home|End/.test(ev.key)) {
        var tabs = $$('[role="tab"]', ev.target.closest('[role="tablist"]')), i = tabs.indexOf(ev.target);
        var n = ev.key === 'Home' ? 0 : ev.key === 'End' ? tabs.length - 1 : (i + (ev.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length;
        ev.preventDefault(); selectTab(tabs[n]); tabs[n].focus();
      }
    });
  }
  function dropWire(d) {
    if (d._nDrop) return; d._nDrop = true;
    var input = $('input[type="file"]', d), out = $('[data-file]', d);
    ['dragenter', 'dragover'].forEach(function (e) { d.addEventListener(e, function (ev) { ev.preventDefault(); d.setAttribute('data-over', 'true'); }); });
    ['dragleave', 'drop'].forEach(function (e) { d.addEventListener(e, function (ev) { ev.preventDefault(); d.setAttribute('data-over', 'false'); if (e === 'drop' && ev.dataTransfer.files[0]) out.textContent = 'Selected: ' + ev.dataTransfer.files[0].name; }); });
    input.addEventListener('change', function () { if (input.files[0]) out.textContent = 'Selected: ' + input.files[0].name; });
  }
  function signWire(box) {
    if (box._nSign) return; box._nSign = true;
    var cb = $('input[type="checkbox"]', box), btn = $('[data-approve]', box);
    var sync = function () { btn.disabled = !cb.checked; };
    cb.addEventListener('change', sync); sync();
    btn.addEventListener('click', function () { toast('Approved run v1. Rohit Sen can now review it.'); });
  }
  /* tabsCue(el): toggles n-tabs--more-start / n-tabs--more-end while an n-tabs strip has more tabs to scroll to (for an edge fade in CSS).
     Wired once per strip; call it for strips the app renders later. */
  function tabsCue(el) {
    if (!el) return;
    var set = function () {
      var max = el.scrollWidth - el.clientWidth, x = Math.abs(el.scrollLeft);
      el.classList.toggle('n-tabs--more-start', max > 1 && x > 1);
      el.classList.toggle('n-tabs--more-end', max > 1 && x < max - 1);
    };
    if (!el._cue) {
      el._cue = true; el.addEventListener('scroll', set, { passive: true });
      cues = cues.filter(function (c) { return c.el.isConnected || !c.seen; }); cues.forEach(function (c) { if (c.el.isConnected) c.seen = true; });
      cues.push({ el: el, set: set, seen: el.isConnected });
      if (!cueWired) { cueWired = true; window.addEventListener('resize', function () { cues = cues.filter(function (c) { if (c.el.isConnected) { c.seen = true; return true; } return !c.seen; }); cues.forEach(function (c) { if (c.el.isConnected) c.set(); }); }); }
      if (window.ResizeObserver) { var ro = new ResizeObserver(function () { if (!el.isConnected) { ro.disconnect(); return; } set(); }); ro.observe(el); }
    }
    set();
  }
  var cues = [], cueWired = false;
  function selectTab(tab) {
    var list = tab.closest('[role="tablist"]');
    $$('[role="tab"]', list).forEach(function (t) { var on = t === tab; t.setAttribute('aria-selected', on); t.tabIndex = on ? 0 : -1; var p = $('#' + t.getAttribute('aria-controls')); if (p) p.hidden = !on; });
  }

  /* ---------- NayaTable: the one data table ----------
     Pure render + event handler, so any host can keep the state:
       NayaTable.state(cfg) -> state;  NayaTable.render(key, cfg, state, uid) -> html
       NayaTable.handle(event, states) -> { focus, toast, retry } | null  (host re-renders, then focuses)
       NayaTable.mount(el, cfg)  self-contained host (library, simple pages)
       NayaTable.csv(cfg, state) -> { name, text, rows, selected, omitted }  what Export downloads
     cfg: label, rows, cols [{ k, label, get(r), fmt(r), csv(r) export value, find(r) search text if not the export value, filter, hidden, fixed, num, money, total, nosort, sr }],
          views [[id, label, fn]], sort, dir, size (50), rowHeader, select + bulk ['Remind', ...], rowId(r),
          status 'loading' | 'error', empty.
          col.edit { type: 'select' | 'text' | 'number', options: ['A', ...] or [{ value, label }], can(row) -> false keeps that cell plain,
            why(row) -> reason read after the value by screen readers ('Nothing to correct: approved leave') }: the cell becomes a button (Enter or click opens the editor
          in place, Enter saves, Esc or leaving cancels, focus returns to the cell). The table fires a bubbling CustomEvent 'n-table-edit' on the cell:
          detail { key (table key), rowId, col (col.k), value, previous }. NayaTable.mount writes the value back to cfg.rows when the col has no get();
          other hosts update their data in a listener and re-render.
          The empty state has a "Clear search and filters" button (search, column filters and view back to default; focus returns to search).
          Below 640px the first data column is sticky (see part CSS: .n-tb__first). */
  function tState(cfg) { return { q: '', sort: cfg.sort || null, dir: cfg.dir || 1, page: 0, hide: {}, f: {}, filters: false, cols: false, view: cfg.views ? cfg.views[0][0] : null, dense: false, sel: {}, pay: false }; }
  var tVal = function (c, r) { return c.get ? c.get(r) : r[c.k]; };
  var tRid = function (cfg) { return cfg.rowId || function (r) { return r.id; }; };
  var tVis = function (cfg, t) { return cfg.cols.filter(function (c) { return !(c.k in t.hide ? t.hide[c.k] : c.hidden); }); };
  /* rows after view, search and filters (all = skip them), then sorted */
  function tRows(cfg, t, all) {
    var colOf = function (k) { return cfg.cols.filter(function (c) { return c.k === k; })[0]; };
    var val = tVal, rows = cfg.rows.slice();
    if (!all) {
      if (cfg.views) { var vw = cfg.views.filter(function (x) { return x[0] === t.view; })[0] || cfg.views[0]; rows = rows.filter(vw[2]); }
      if (t.q) { var q = t.q.toLowerCase(); rows = rows.filter(function (r) { return cfg.cols.filter(function (c) { return !c.money; }).map(function (c) { return (c.find || c.csv) ? (c.find || c.csv)(r) : val(c, r); }).join(' ').toLowerCase().indexOf(q) > -1; }); } /* shown/export text matches, never a hidden sort value */
      Object.keys(t.f).forEach(function (k) { var c = colOf(k); if (t.f[k] && c) rows = rows.filter(function (r) { return String(val(c, r)) === t.f[k]; }); });
    }
    if (t.sort && colOf(t.sort)) { var sc = colOf(t.sort); rows.sort(function (a, b) { var x = val(sc, a), y = val(sc, b); return (x > y ? 1 : x < y ? -1 : 0) * t.dir; }); }
    return rows;
  }
  var tSel = function (t) { return Object.keys(t.sel).filter(function (k) { return t.sel[k]; }).length; };
  /* CSV of what the table shows: visible columns, filtered and sorted rows on every page, or the selected rows.
     Raw values only (never fmt HTML); action columns skipped; pay columns left out while pay is hidden. */
  function tCsv(cfg, t) {
    var rid = tRid(cfg), selected = !!(cfg.select && tSel(t));
    var rows = selected ? tRows(cfg, t, true).filter(function (r) { return t.sel[rid(r)]; }) : tRows(cfg, t);
    var vis = tVis(cfg, t).filter(function (c) { return !(c.nosort && c.sr); }), cols = vis.filter(function (c) { return !c.money || t.pay; });
    var q = function (v) { if (typeof v !== 'number') { v = v == null ? '' : String(v); if (/^\s*[=+\-@＝＋－＠]|^[\t\r\n]/.test(v)) v = "'" + v; } return '"' + String(v).replace(/"/g, '""') + '"'; };
    var line = function (vals) { return vals.map(q).join(',') + '\r\n'; };
    var text = '\uFEFF' + line(cols.map(function (c) { return c.label; })) + rows.map(function (r) { return line(cols.map(function (c) { return c.csv ? c.csv(r) : tVal(c, r); })); }).join('');
    var name = String(cfg.label).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'table';
    return { name: name + '.csv', text: text, rows: rows.length, selected: selected, omitted: cols.length < vis.length };
  }
  function tDownload(name, text) {
    var a = document.createElement('a'), url = URL.createObjectURL(new Blob([text], { type: 'text/csv;charset=utf-8' }));
    a.href = url; a.download = name; a.hidden = true; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  }
  function tRender(key, cfg, t, uid) {
    uid = uid || 'nt';
    t.cfg = cfg; /* Export reads the rows this table last drew */
    var val = tVal, rid = tRid(cfg), rows = tRows(cfg, t);
    var size = cfg.size || 50, pages = Math.max(1, Math.ceil(rows.length / size)); t.page = Math.min(t.page, pages - 1);
    var from = t.page * size, view = rows.slice(from, from + size);
    var vis = tVis(cfg, t);
    var id = key + '-' + uid, money = cfg.cols.some(function (c) { return c.money; }), status = cfg.status;
    var mask = '<span class="n-masked" aria-label="Hidden. Needs payroll access.">••••••</span>';
    var cell0 = function (c, r) { return c.money && !t.pay ? mask : c.fmt ? c.fmt(r) : c.money ? inr(val(c, r)) : esc(val(c, r)); };
    var cell = function (c, r) {
      if (!c.edit || (c.money && !t.pay)) return cell0(c, r);
      if (c.edit.can && !c.edit.can(r)) { var why = c.edit.why ? c.edit.why(r) : ''; return cell0(c, r) + (why ? '<span class="sr">. ' + esc(why) + '</span>' : ''); } /* per-cell decision: plain content, reason for screen readers */
      var o =(c.edit.options || []).map(function (x) { return typeof x === 'object' ? x : { value: x, label: x }; });
      return '<button type="button" class="n-tb__edit" data-tedit="' + key + '" data-id="' + esc(rid(r)) + '" data-c="' + esc(c.k) + '" data-type="' + esc(c.edit.type || 'text') + '" data-l="' + esc(c.label) + '" data-val="' + esc(val(c, r)) + '" data-opts="' + esc(JSON.stringify(o)) + '"><span>' + cell0(c, r) + '</span>' + icon('edit', 'ic--sm n-tb__pen') + '<span class="sr">Edit ' + esc(c.label) + '</span></button>';
    };
    var fc = function (j) { return j === 0 ? ' n-tb__first' : ''; };
    var b = function (label, attrs, ic, cls) { return '<button type="button" class="n-btn ' + (cls || 'n-btn--secondary') + '" ' + attrs + '>' + (ic ? icon(ic, 'ic--sm') : '') + label + '</button>'; };
    var nsel = tSel(t);
    var tools = '<div class="n-tb__tools">' +
      (cfg.views ? '<label class="n-tb__view"><span class="sr">Saved view</span><span class="n-select"><select class="n-input" data-tsel="' + key + '" data-tk="view">' + cfg.views.map(function (v) { return '<option value="' + v[0] + '"' + (v[0] === t.view ? ' selected' : '') + '>' + esc(v[1]) + '</option>'; }).join('') + '</select>' + icon('down', 'ic--sm') + '</span></label>' : '') +
      '<label class="n-tb__q">' + icon('search', 'ic--sm') + '<span class="sr">Search ' + esc(cfg.label) + '</span><input type="search" data-tq="' + key + '" value="' + esc(t.q) + '" placeholder="Search" autocomplete="off"></label>' +
      (cfg.cols.some(function (c) { return c.filter; }) ? b('Filters', 'data-act="tfilters" data-v="' + key + '" aria-expanded="' + t.filters + '" aria-controls="' + id + '-f"', 'filter') : '') +
      '<span class="n-tb__wrap">' + b('Columns', 'data-act="tcols" data-v="' + key + '" aria-expanded="' + t.cols + '" aria-controls="' + id + '-c"', 'columns') +
        (t.cols ? '<fieldset class="n-tb__menu" id="' + id + '-c"><legend class="sr">Show columns</legend>' + cfg.cols.filter(function (c) { return !c.fixed; }).map(function (c) { var on = !(c.k in t.hide ? t.hide[c.k] : c.hidden); return '<label class="n-tb__opt"><input type="checkbox" data-tcol="' + key + '" data-c="' + c.k + '"' + (on ? ' checked' : '') + '>' + esc(c.label) + '</label>'; }).join('') +
          '<label class="n-tb__opt n-tb__opt--sep"><input type="checkbox" data-tdense="' + key + '"' + (t.dense ? ' checked' : '') + '>Compact rows</label></fieldset>' : '') + '</span>' +
      (money ? '<label class="n-switch n-switch--lg n-tb__pay"><input type="checkbox" role="switch" data-tpay="' + key + '"' + (t.pay ? ' checked' : '') + '>Show pay</label>' : '') +
      b('Export', 'data-act="texport" data-v="' + key + '" data-n="' + (cfg.select && nsel ? nsel : rows.length) + '"', 'download') + '</div>';
    var filters = t.filters ? '<div class="n-tb__filters" id="' + id + '-f">' + cfg.cols.filter(function (c) { return c.filter; }).map(function (c) {
      var opts = []; cfg.rows.forEach(function (r) { var v = String(val(c, r)); if (opts.indexOf(v) < 0) opts.push(v); }); opts.sort();
      return '<label class="n-field"><span class="n-tb__fl">' + esc(c.label) + '</span><span class="n-select"><select class="n-input" data-tsel="' + key + '" data-tk="f:' + c.k + '"><option value="">Any</option>' + opts.map(function (o) { return '<option' + (t.f[c.k] === o ? ' selected' : '') + '>' + esc(o) + '</option>'; }).join('') + '</select>' + icon('down', 'ic--sm') + '</span></label>';
    }).join('') + '</div>' : '';
    var bulk = cfg.select && nsel ? '<div class="n-tb__bulk" role="region" aria-label="Bulk actions"><b>' + nsel + ' selected</b>' + (cfg.bulk || []).map(function (x) { return b(esc(x), 'data-act="tbulk" data-v="' + key + '" data-b="' + esc(x) + '"', null, 'n-btn--secondary n-btn--sm'); }).join('') + b('Clear', 'data-act="tclear" data-v="' + key + '"', null, 'n-btn--ghost n-btn--sm') + '</div>' : '';
    var allOn = view.length && view.every(function (r) { return t.sel[rid(r)]; });
    var head = '<tr>' + (cfg.select ? '<th scope="col" class="n-tb__cb"><input type="checkbox" data-tall="' + key + '" aria-label="Select all on this page"' + (allOn ? ' checked' : '') + '></th>' : '') + vis.map(function (c) { var s = t.sort === c.k ? (t.dir > 0 ? 'ascending' : 'descending') : 'none'; return '<th scope="col" aria-sort="' + s + '" class="' + (c.num || c.money ? 'n-r' : '') + fc(vis.indexOf(c)) + '">' + (c.nosort ? (c.sr ? '<span class="sr">' + esc(c.label) + '</span>' : esc(c.label)) : '<button type="button" data-act="tsort" data-v="' + key + '" data-c="' + c.k + '">' + esc(c.label) + icon(s === 'descending' ? 'up' : 'down', 'ic--sm n-tb__si') + '</button>') + '</th>'; }).join('') + '</tr>';
    var span = vis.length + (cfg.select ? 1 : 0), body;
    var filtered = !!t.q || Object.keys(t.f).some(function (x) { return t.f[x]; }) || (cfg.views && t.view !== cfg.views[0][0]);
    if (status === 'loading') { body = ''; for (var i = 0; i < 6; i++) body += '<tr>' + (cfg.select ? '<td></td>' : '') + vis.map(function (c, j) { return '<td><span class="n-skel" style="width:' + (40 + (i * 7 + j * 13) % 45) + '%"></span></td>'; }).join('') + '</tr>'; }
    else if (status === 'error') body = '<tr><td colspan="' + span + '"><div class="n-tb__state" role="alert"><p><b>Couldn’t load ' + esc(cfg.label.charAt(0).toLowerCase() + cfg.label.slice(1)) + '.</b> Check your connection, then try again.</p>' + b('Try again', 'data-act="tretry" data-v="' + key + '"') + '</div></td></tr>';
    else body = view.length ? view.map(function (r) { var k = rid(r); return '<tr' + (cfg.select ? ' aria-selected="' + !!t.sel[k] + '"' : '') + '>' + (cfg.select ? '<td class="n-tb__cb"><input type="checkbox" data-trow="' + key + '" data-id="' + esc(k) + '" aria-label="Select row ' + esc(val(vis[0], r)) + '"' + (t.sel[k] ? ' checked' : '') + '></td>' : '') + vis.map(function (c, j) { return j === 0 && cfg.rowHeader ? '<th scope="row" class="n-tb__first">' + cell(c, r) + '</th>' : '<td class="' + (c.num || c.money ? 'n-r' : '') + fc(j) + '">' + cell(c, r) + '</td>'; }).join('') + '</tr>'; }).join('')
      : '<tr><td colspan="' + span + '"><div class="n-tb__state"><p>' + esc(cfg.empty || 'Nothing matches. Clear the search or filters.') + '</p>' + (filtered ? b('Clear search and filters', 'data-act="tclearf" data-v="' + key + '"') : '') + '</div></td></tr>';
    var totals = status ? '' : cfg.cols.some(function (c) { return c.total; }) ? '<tfoot><tr>' + (cfg.select ? '<td></td>' : '') + vis.map(function (c, j) { if (j === 0) return '<th scope="row" class="n-tb__first">Total · ' + rows.length + '</th>'; if (!c.total) return '<td class="' + fc(j).trim() + '"></td>'; var sum = rows.reduce(function (a, r) { return a + (+val(c, r) || 0); }, 0); return '<td class="n-r">' + (c.money && !t.pay ? mask : inr(sum)) + '</td>'; }).join('') + '</tr></tfoot>' : '';
    var foot = '<div class="n-tb__foot"><p aria-live="polite">' + (status === 'loading' ? 'Loading…' : status === 'error' ? 'Not loaded' : rows.length ? (from + 1) + '–' + (from + view.length) + ' of ' + rows.length : '0 results') + '</p>' + (pages > 1 && !status ? '<span class="n-tb__pager">' +
      '<button type="button" class="n-btn n-btn--ghost n-btn--icon" data-act="tpage" data-v="' + key + '" data-d="-1" aria-label="Previous page"' + (t.page === 0 ? ' disabled' : '') + '>' + icon('back') + '</button>' +
      '<button type="button" class="n-btn n-btn--ghost n-btn--icon" data-act="tpage" data-v="' + key + '" data-d="1" aria-label="Next page"' + (t.page >= pages - 1 ? ' disabled' : '') + '>' + icon('next') + '</button></span>' : '') + '</div>';
    return '<div class="n-tb' + (t.dense ? ' n-tb--dense' : '') + (cfg.select ? ' n-tb--sel' : '') + '">' + tools + filters + bulk +
      '<div class="n-tb__scroll" tabindex="0" role="region" aria-label="' + esc(cfg.label) + ' table, scrolls sideways"><table class="n-table"' + (status === 'loading' ? ' aria-busy="true"' : '') + '><caption class="sr">' + esc(cfg.label) + '</caption><thead>' + head + '</thead><tbody>' + body + '</tbody>' + totals + '</table></div>' + foot + '</div>';
  }
  function tHandle(e, S) {
    var t = e.target, k, s;
    if (e.type === 'input' && (k = t.getAttribute('data-tq')) && S[k]) { S[k].q = t.value; S[k].page = 0; return { focus: '[data-tq="' + k + '"]' }; }
    if (e.type === 'change') {
      if ((k = t.getAttribute('data-tsel')) && S[k]) { var tk = t.getAttribute('data-tk'); if (tk === 'view') S[k].view = t.value; else S[k].f[tk.slice(2)] = t.value; S[k].page = 0; return { focus: '[data-tsel="' + k + '"][data-tk="' + tk + '"]' }; }
      if ((k = t.getAttribute('data-tcol')) && S[k]) { S[k].hide[t.getAttribute('data-c')] = !t.checked; return { focus: '[data-tcol="' + k + '"][data-c="' + t.getAttribute('data-c') + '"]' }; }
      if ((k = t.getAttribute('data-tdense')) && S[k]) { S[k].dense = t.checked; return { focus: '[data-tdense="' + k + '"]' }; }
      if ((k = t.getAttribute('data-tpay')) && S[k]) { S[k].pay = t.checked; return { focus: '[data-tpay="' + k + '"]' }; }
      if ((k = t.getAttribute('data-trow')) && S[k]) { S[k].sel[t.getAttribute('data-id')] = t.checked; return { focus: '[data-trow="' + k + '"][data-id="' + t.getAttribute('data-id') + '"]' }; }
      if ((k = t.getAttribute('data-tall')) && S[k]) { var root = t.closest('.n-tb'); Array.prototype.forEach.call(root.querySelectorAll('[data-trow="' + k + '"]'), function (x) { S[k].sel[x.getAttribute('data-id')] = t.checked; }); return { focus: '[data-tall="' + k + '"]' }; }
      return null;
    }
    var a = t.closest && t.closest('[data-act]'); if (!a) return null;
    var act = a.getAttribute('data-act'); k = a.getAttribute('data-v'); s = S[k];
    if (!s || act.charAt(0) !== 't' || ['tsort', 'tpage', 'tfilters', 'tcols', 'texport', 'tbulk', 'tclear', 'tclearf', 'tretry'].indexOf(act) < 0) return null;
    if (act === 'tsort') { var c = a.getAttribute('data-c'); s.dir = s.sort === c ? -s.dir : 1; s.sort = c; return { focus: '[data-act="tsort"][data-v="' + k + '"][data-c="' + c + '"]' }; }
    if (act === 'tpage') { s.page += +a.getAttribute('data-d'); return { focus: '[data-act="tpage"][data-v="' + k + '"][data-d="' + a.getAttribute('data-d') + '"]:not([disabled]), [data-tq="' + k + '"]' }; }
    if (act === 'tfilters') { s.filters = !s.filters; return { focus: '[data-act="tfilters"][data-v="' + k + '"]' }; }
    if (act === 'tcols') { s.cols = !s.cols; return { focus: '[data-act="tcols"][data-v="' + k + '"]' }; }
    if (act === 'texport') {
      if (s.cfg.status) return { toast: 'Nothing to export until the table loads.', stay: true };
      var out = tCsv(s.cfg, s); tDownload(out.name, out.text);
      return { toast: 'Downloaded ' + out.name + ', ' + out.rows + (out.selected ? ' selected' : '') + (out.rows === 1 ? ' row.' : ' rows.') + (out.omitted ? ' Pay columns left out. Turn on Show pay to include them.' : ''), stay: true };
    }
    var n = Object.keys(s.sel).filter(function (x) { return s.sel[x]; }).length;
    if (act === 'tbulk') return { toast: a.getAttribute('data-b') + ': drafted for ' + n + (n === 1 ? ' row.' : ' rows.'), stay: true };
    if (act === 'tclearf') { s.q = ''; s.f = {}; s.page = 0; if (s.cfg && s.cfg.views) s.view = s.cfg.views[0][0]; return { focus: '[data-tq="' + k + '"]' }; }
    if (act === 'tclear') { s.sel = {}; return { focus: '[data-tq="' + k + '"]' }; }
    if (act === 'tretry') return { retry: k, focus: '[data-tq="' + k + '"]' };
    return null;
  }
  function tMount(el, cfg) {
    var S = {}, key = el.id || 'table'; S[key] = tState(cfg);
    function draw(sel) { el.innerHTML = tRender(key, cfg, S[key], key); if (sel) { var f = el.querySelector(sel); if (f) f.focus(); } }
    function on(e) { var r = tHandle(e, S); if (!r) return; if (r.retry) cfg.status = null; if (r.toast && window.NayaUI) toast(r.toast); if (!r.stay) draw(r.focus); }
    ['click', 'change', 'input'].forEach(function (ev) { bind(el, ev, on); }); /* mounting again replaces the handlers */
    bind(el, 'n-table-edit', function (e) {
      var d = e.detail; if (d.key !== key) return;
      var col = cfg.cols.filter(function (c) { return c.k === d.col; })[0], rid = tRid(cfg);
      if (col && !col.get) cfg.rows.forEach(function (r) { if (String(rid(r)) === String(d.rowId)) r[col.k] = d.value; });
      draw('[data-tedit="' + key + '"][data-id="' + d.rowId + '"][data-c="' + d.col + '"]');
    });
    draw(); return { state: S[key], redraw: draw };
  }
  /* inline cell edit: DOM only, wired once. The table host keeps the data (listen for n-table-edit). */
  function tEditOpen(btn) {
    var td = btn.closest('td,th'); if (!td || td._tedit) return;
    var type = btn.getAttribute('data-type'), val = btn.getAttribute('data-val'), label = btn.getAttribute('data-l'), ed;
    if (type === 'select') ed = '<select class="n-input" aria-label="' + esc(label) + '">' + JSON.parse(btn.getAttribute('data-opts') || '[]').map(function (o) { return '<option value="' + esc(o.value) + '"' + (String(o.value) === val ? ' selected' : '') + '>' + esc(o.label) + '</option>'; }).join('') + '</select>';
    else ed = '<input class="n-input" type="' + (type === 'number' ? 'number' : 'text') + '" value="' + esc(val) + '" aria-label="' + esc(label) + '">';
    var keep = { html: td.innerHTML, btn: btn, type: type, val: val };
    td.innerHTML = '<span class="n-tb__ed">' + ed + '</span>'; td._tedit = keep; /* set after the swap so the old button's blur is not read as a cancel */
    var f = td.querySelector('select,input'); f.focus(); if (f.select && type !== 'select') f.select();
  }
  function tEditClose(td, save, refocus) {
    var st = td._tedit; if (!st) return;
    var f = td.querySelector('select,input'), v = f ? f.value : st.val; td._tedit = null;
    var sel = '[data-tedit="' + st.btn.getAttribute('data-tedit') + '"][data-id="' + st.btn.getAttribute('data-id') + '"][data-c="' + st.btn.getAttribute('data-c') + '"]';
    td.innerHTML = st.html;
    var b = td.querySelector('[data-tedit]');
    if (save && String(v) !== st.val) {
      var shown = st.type === 'select' ? (JSON.parse(b.getAttribute('data-opts') || '[]').filter(function (o) { return String(o.value) === v; })[0] || { label: v }).label : v;
      b.setAttribute('data-val', v); b.firstChild.textContent = shown;
      var conv = function (x) { return st.type === 'number' && x !== '' ? Number(x) : x; };
      b.dispatchEvent(new CustomEvent('n-table-edit', { bubbles: true, detail: { key: b.getAttribute('data-tedit'), rowId: b.getAttribute('data-id'), col: b.getAttribute('data-c'), value: conv(v), previous: conv(st.val) } }));
    }
    if (refocus) { var nb = document.querySelector(sel); if (nb) nb.focus(); }
  }
  if (typeof document !== 'undefined') {
  document.addEventListener('click', function (e) { var b = e.target.closest && e.target.closest('[data-tedit]'); if (b) tEditOpen(b); });
  document.addEventListener('keydown', function (e) {
    var td = e.target.closest && e.target.closest('td,th'); if (!td || !td._tedit) return;
    if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); tEditClose(td, true, true); }
    else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); tEditClose(td, false, true); }
  }, true);
  document.addEventListener('focusout', function (e) {
    var td = e.target.closest && e.target.closest('td,th'); if (!td || !td._tedit) return;
    if (e.relatedTarget && td.contains(e.relatedTarget)) return;
    tEditClose(td, false, false);
  });
  }
  var NayaTable = { state: tState, render: tRender, handle: tHandle, mount: tMount, csv: tCsv };

  /* ---------- charts ---------- */
  function niceMax(v) { if (v <= 0) return 1; var p = Math.pow(10, Math.floor(Math.log10(v))), n = v / p; return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * p; }
  function colorOf(i) { return 'var(--chart-' + (i + 1) + ')'; }
  function legend(series) { return series.length > 1 ? '<div class="n-legend">' + series.map(function (s, i) { return '<span><i style="background:' + colorOf(i) + '"></i>' + esc(s.name) + '</span>'; }).join('') + '</div>' : ''; }
  function tableView(cfg) {
    return '<div class="n-table-wrap" tabindex="0" role="region" aria-label="' + esc(cfg.title) + ' as a table"><table class="n-table"><thead><tr><th scope="col">' + esc(cfg.xLabel || '') + '</th>' + cfg.series.map(function (s) { return '<th scope="col" class="n-r">' + esc(s.name) + '</th>'; }).join('') + '</tr></thead><tbody>' +
      cfg.categories.map(function (c, i) { return '<tr><th scope="row">' + esc(c) + '</th>' + cfg.series.map(function (s) { return '<td class="n-r">' + esc(cfg.format(s.values[i])) + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table></div>';
  }
  /* Chart or Table switch ([data-view] with buttons data-v="chart"|"table"), shared by every chart.
     cfg.view 'chart'|'table' sets the first view, so a re-mount keeps it; cfg.onView(view) and the bubbling 'n-chart-view' {view} report a switch.
     Mounting again on the same figure replaces its handlers and resize observer. */
  function chartView(el, cfg, render) {
    var toggle = $('[data-view]', el), st = { table: cfg.view === 'table' };
    if (toggle) {
      $$('button', toggle).forEach(function (x) { x.setAttribute('aria-pressed', String((x.getAttribute('data-v') === 'table') === st.table)); });
      bind(toggle, 'click', function (e) {
        var b = e.target.closest('button'); if (!b) return; var v = b.getAttribute('data-v') === 'table' ? 'table' : 'chart';
        $$('button', toggle).forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
        if (st.table === (v === 'table')) return; st.table = v === 'table'; cfg.view = v; render();
        if (cfg.onView) cfg.onView(v); el.dispatchEvent(new CustomEvent('n-chart-view', { bubbles: true, detail: { view: v } }));
      });
    }
    return st;
  }
  function chartResize(el, plot, render) {
    if (el._nRO) el._nRO.disconnect(); if (!window.ResizeObserver) return;
    var last = 0, ro = el._nRO = new ResizeObserver(function () { if (!plot.isConnected) { ro.disconnect(); return; } var w = plot.clientWidth; if (Math.abs(w - last) > 8) { last = w; render(); } }); ro.observe(plot);
  }
  function mountChart(el, cfg, drawSvg) {
    cfg.format = cfg.format || function (v) { return INR.format(v); };
    var plot = $('.n-chart__plot', el), lg = $('[data-legend]', el), st;
    if (lg) lg.innerHTML = legend(cfg.series);
    function render() {
      if (st.table) { plot.innerHTML = tableView(cfg); return; }
      var w = Math.max(280, plot.clientWidth || 600);
      plot.innerHTML = drawSvg(w) + '<div class="n-ctip" hidden></div>';
      wireTip(plot, cfg);
    }
    st = chartView(el, cfg, render);
    chartResize(el, plot, render);
    render();
  }
  function wireTip(plot, cfg) {
    var svg = $('svg', plot), tip = $('.n-ctip', plot); if (!svg) return;
    var n = cfg.categories.length, idx = -1;
    function show(i) {
      idx = i; if (i < 0) { tip.hidden = true; svg.classList.remove('dim'); $$('.is-hot', svg).forEach(function (m) { m.classList.remove('is-hot'); }); var c = $('.cross', svg); if (c) c.setAttribute('opacity', 0); return; }
      svg.classList.add('dim'); $$('.mark', svg).forEach(function (m) { m.classList.toggle('is-hot', +m.getAttribute('data-i') === i); });
      var anchor = $('[data-anchor="' + i + '"]', svg); var box = anchor.getBBox(), vb = svg.viewBox.baseVal, sc = svg.getBoundingClientRect().width / vb.width;
      var cross = $('.cross', svg); if (cross) { cross.setAttribute('x1', box.x + box.width / 2); cross.setAttribute('x2', box.x + box.width / 2); cross.setAttribute('opacity', 1); }
      tip.innerHTML = '<b>' + esc(cfg.categories[i]) + '</b>' + cfg.series.map(function (s, k) { return '<span><i style="background:' + colorOf(k) + '"></i>' + esc(s.name) + ': ' + esc(cfg.format(s.values[i])) + '</span>'; }).join('');
      tip.style.left = ((box.x + box.width / 2) * sc) + 'px'; tip.style.top = (Math.max(box.y, 8) * sc) + 'px'; tip.hidden = false;
    }
    svg.addEventListener('pointermove', function (e) { var r = svg.getBoundingClientRect(), vb = svg.viewBox.baseVal, x = (e.clientX - r.left) * vb.width / r.width; var best = -1, bd = 1e9; $$('[data-anchor]', svg).forEach(function (a) { var b = a.getBBox(), d = Math.abs(b.x + b.width / 2 - x); if (d < bd) { bd = d; best = +a.getAttribute('data-anchor'); } }); show(best); });
    svg.addEventListener('pointerleave', function () { show(-1); });
    svg.addEventListener('focus', function () { show(idx < 0 ? n - 1 : idx); });
    svg.addEventListener('blur', function () { show(-1); });
    svg.addEventListener('keydown', function (e) { if (e.key === 'ArrowRight') { e.preventDefault(); show(Math.min(n - 1, idx + 1)); } else if (e.key === 'ArrowLeft') { e.preventDefault(); show(Math.max(0, idx - 1)); } else if (e.key === 'Escape') show(-1); });
  }
  function frame(w, h, max, ticks, fmt, padL, min) {
    min = min || 0; var s = ''; for (var t = 0; t <= ticks; t++) { var v = min + (max - min) * t / ticks, y = h - 28 - (h - 44) * t / ticks; s += '<line class="' + (t === 0 ? 'axis' : 'grid') + '" x1="' + padL + '" x2="' + (w - 4) + '" y1="' + y + '" y2="' + y + '"/><text class="tick" x="' + (padL - 8) + '" y="' + (y + 4) + '" text-anchor="end">' + esc(fmt(v)) + '</text>'; }
    return s;
  }
  function bar(el, cfg) {
    mountChart(el, cfg, function (w) {
      var h = cfg.height || 240, padL = cfg.padL || 56, n = cfg.categories.length, S = cfg.series.length, stacked = !!cfg.stacked;
      var max = niceMax(stacked ? Math.max.apply(null, cfg.categories.map(function (_, i) { return cfg.series.reduce(function (a, s) { return a + s.values[i]; }, 0); })) : Math.max.apply(null, cfg.series.map(function (s) { return Math.max.apply(null, s.values); })));
      var bw = (w - padL - 8) / n, gw = Math.min(bw * 0.64, stacked ? 48 : 22 * S), y0 = h - 28, sy = (h - 44) / max, svg = frame(w, h, max, 4, cfg.tick || cfg.format, padL);
      cfg.categories.forEach(function (c, i) {
        var cx = padL + bw * i + bw / 2, acc = 0;
        svg += '<rect data-anchor="' + i + '" x="' + (cx - bw / 2) + '" y="16" width="' + bw + '" height="' + (h - 44) + '" fill="transparent"/>';
        cfg.series.forEach(function (s, k) {
          var v = s.values[i], bh = Math.max(v * sy, 0), x = stacked ? cx - gw / 2 : cx - gw / 2 + k * (gw / S), bwi = stacked ? gw : gw / S - 2, y = stacked ? y0 - (acc + v) * sy : y0 - bh;
          var r = Math.min(4, bwi / 2), top = !stacked || k === S - 1;
          svg += top ? '<path class="mark" data-i="' + i + '" fill="' + colorOf(k) + '" d="M' + x + ',' + (y + bh - (stacked ? 2 : 0)) + 'V' + (y + r) + 'q0,-' + r + ' ' + r + ',-' + r + 'H' + (x + bwi - r) + 'q' + r + ',0 ' + r + ',' + r + 'V' + (y + bh - (stacked ? 2 : 0)) + 'Z"/>'
            : '<rect class="mark" data-i="' + i + '" fill="' + colorOf(k) + '" x="' + x + '" y="' + y + '" width="' + bwi + '" height="' + Math.max(bh - 2, 0) + '"/>';
          acc += v;
        });
        svg += '<text class="tick" x="' + cx + '" y="' + (h - 8) + '" text-anchor="middle">' + esc(c) + '</text>';
      });
      return '<svg viewBox="0 0 ' + w + ' ' + h + '" role="img" tabindex="0" aria-label="' + esc(cfg.summary) + ' Use left and right arrows for values.">' + svg + '</svg>';
    });
  }
  function line(el, cfg) {
    mountChart(el, cfg, function (w) {
      var h = cfg.height || 240, padL = cfg.padL || 56, n = cfg.categories.length, min = cfg.min || 0, max = min + niceMax(Math.max.apply(null, cfg.series.map(function (s) { return Math.max.apply(null, s.values); })) - min);
      var sx = (w - padL - 24) / (n - 1), y = function (v) { return h - 28 - (h - 44) * (v - min) / (max - min); }, svg = frame(w, h, max, 4, cfg.tick || cfg.format, padL, min);
      svg += '<line class="cross" y1="16" y2="' + (h - 28) + '" opacity="0"/>';
      cfg.categories.forEach(function (c, i) { var x = padL + 12 + sx * i; svg += '<rect data-anchor="' + i + '" x="' + (x - sx / 2) + '" y="16" width="' + sx + '" height="' + (h - 44) + '" fill="transparent"/><text class="tick" x="' + x + '" y="' + (h - 8) + '" text-anchor="middle">' + esc(c) + '</text>'; });
      cfg.series.forEach(function (s, k) {
        svg += '<path class="line" stroke="' + colorOf(k) + '" d="' + s.values.map(function (v, i) { return (i ? 'L' : 'M') + (padL + 12 + sx * i) + ',' + y(v); }).join('') + '"/>';
        s.values.forEach(function (v, i) { svg += '<circle class="mark dot" data-i="' + i + '" cx="' + (padL + 12 + sx * i) + '" cy="' + y(v) + '" r="' + (i === n - 1 ? 5 : 4) + '" fill="' + colorOf(k) + '"/>'; });
        if (cfg.series.length <= 4) svg += '<text class="lbl" x="' + (padL + 12 + sx * (n - 1) + 8) + '" y="' + (y(s.values[n - 1]) + 4) + '">' + esc(cfg.format(s.values[n - 1])) + '</text>';
      });
      return '<svg viewBox="0 0 ' + (w + 40) + ' ' + h + '" role="img" tabindex="0" aria-label="' + esc(cfg.summary) + ' Use left and right arrows for values.">' + svg + '</svg>';
    });
  }
  function hbar(el, cfg) {
    mountChart(el, cfg, function (w) {
      var rowH = 34, h = cfg.categories.length * rowH + 8, padL = cfg.padL || 130, s = cfg.series[0], max = niceMax(Math.max.apply(null, s.values)), svg = '';
      cfg.categories.forEach(function (c, i) {
        var y = 4 + i * rowH, bw = (w - padL - 80) * s.values[i] / max;
        svg += '<rect data-anchor="' + i + '" x="0" y="' + y + '" width="' + w + '" height="' + rowH + '" fill="transparent"/>' +
          '<text class="tick" x="' + (padL - 10) + '" y="' + (y + rowH / 2 + 4) + '" text-anchor="end">' + esc(c) + '</text>' +
          '<rect class="mark" data-i="' + i + '" x="' + padL + '" y="' + (y + 9) + '" width="' + Math.max(bw, 2) + '" height="' + (rowH - 18) + '" rx="4" fill="' + colorOf(0) + '"/>' +
          '<text class="lbl" x="' + (padL + bw + 8) + '" y="' + (y + rowH / 2 + 4) + '">' + esc(cfg.format(s.values[i])) + '</text>';
      });
      return '<svg viewBox="0 0 ' + w + ' ' + h + '" role="img" tabindex="0" aria-label="' + esc(cfg.summary) + ' Use left and right arrows for values.">' + svg + '</svg>';
    });
  }
  /* heat: a month of daily shares (0-1, null = no working day), Monday first.
     cfg: values, firstWeekday (0 = Monday), month ('Nov', used in labels), label(v, day) -> text for one day ('3 Nov: 80% present'),
          emptyText ('no working day'), legend [low, high] (['Fewer present', 'More present']), title (names the table view),
          columns [day, value] (['Day', 'Present']), format(v) ('80%'), table() -> HTML to show instead of the built-in table,
          view 'chart'|'table', onView(view) (also 'n-chart-view'). The figure's [data-view] switch shows the table. */
  function heat(el, cfg) {
    var plot = $('.n-chart__plot', el), steps = ['--seq-100', '--seq-200', '--seq-300', '--seq-400', '--seq-500', '--seq-600'];
    var month = cfg.month || 'Nov', empty = cfg.emptyText || 'no working day', words = cfg.legend || ['Fewer present', 'More present'];
    var fmt = cfg.format || function (v) { return Math.round(v * 100) + '%'; };
    var label = cfg.label || function (v, day) { return day + ' ' + month + ': ' + Math.round(v * 100) + '% present'; };
    var cols = cfg.columns || ['Day', 'Present'], st;
    function grid() {
      var cells = '', lead = cfg.firstWeekday || 0;
      ['M', 'T', 'W', 'T', 'F', 'S', 'S'].forEach(function (d) { cells += '<i class="is-empty" aria-hidden="true" style="font-weight:600;color:var(--chart-ink-soft)">' + d + '</i>'; });
      for (var k = 0; k < lead; k++) cells += '<i class="is-empty" aria-hidden="true"></i>';
      cfg.values.forEach(function (v, i) {
        if (v == null) { cells += '<i role="img" aria-label="' + esc((i + 1) + ' ' + month + ': ' + empty) + '" style="background:var(--surface-3);color:var(--text-muted)">' + (i + 1) + '</i>'; return; }
        var s = steps[Math.min(steps.length - 1, Math.floor(v * steps.length))], dark = steps.indexOf(s) >= 3, l = label(v, i + 1);
        cells += '<i role="img" aria-label="' + esc(l) + '" title="' + esc(l.replace(': ', ' · ')) + '" style="background:var(' + s + ');color:' + (dark ? 'var(--n-0)' : 'var(--n-950)') + '">' + (i + 1) + '</i>';
      });
      return '<div class="n-heat" style="grid-template-columns:repeat(7,minmax(0,2.75rem))">' + cells + '</div>';
    }
    function table() {
      if (cfg.table) return cfg.table();
      return '<div class="n-table-wrap" tabindex="0" role="region" aria-label="' + esc((cfg.title || month) + ' as a table') + '"><table class="n-table"><thead><tr><th scope="col">' + esc(cols[0]) + '</th><th scope="col" class="n-r">' + esc(cols[1]) + '</th></tr></thead><tbody>' +
        cfg.values.map(function (v, i) { return '<tr><th scope="row">' + (i + 1) + ' ' + esc(month) + '</th><td class="n-r">' + esc(v == null ? empty.charAt(0).toUpperCase() + empty.slice(1) : fmt(v)) + '</td></tr>'; }).join('') + '</tbody></table></div>';
    }
    var lg = $('[data-legend]', el);
    function render() {
      plot.innerHTML = st.table ? table() : grid();
      if (lg) lg.innerHTML = st.table ? '' : '<div class="n-heat-legend"><span>' + esc(words[0]) + '</span>' + steps.map(function (s) { return '<i style="background:var(' + s + ')"></i>'; }).join('') + '<span>' + esc(words[1]) + '</span></div>';
    }
    st = chartView(el, cfg, render);
    render();
  }


  /* ---------- calendar ---------- */
  /* NayaCalendar(el, cfg) -> { state(), setView(v), setDate(day) }: day, week, month and agenda views of dated events
     (leave, holidays, birthdays, payroll dates, tasks). Event chips are n-ev--TYPE (roles --ev-*).
     cfg: label, level (heading level of the period title, 3), heading false (the title is for screen readers only, when the page
          header already shows the period), today 'YYYY-MM-DD', now 'YYYY-MM-DDTHH:MM' (draws the current-time line on that day),
          date (selected day, default today; the older year + month (0-11) open that month), focus (day with the roving tab stop, default date),
          view 'day'|'week'|'month'|'agenda', views (offered, default all four; one hides the switch),
          types { key: { label, color } } in legend and filter order (color only for keys without an n-ev--KEY role),
          events [{ date, end, type, title, note, time 'HH:MM', state 'pending'|'approved', badge [word, tone] }]
            (an event with a time and no end is timed, everything else sits in the all-day row),
          marks { 'YYYY-MM-DD': 'Payday' }, legend 'counts' (types in view with counts, default) | true (every type) | false,
          search true + query, filter true + hidden { type: true } + filtersOpen, detail false (no selected-day list),
          compact true|false (default: under 720px wide; phones get a week strip, a number-only month and day lists),
          empty ('Nothing scheduled.'), canOpen(ev) -> bool (default: every event once onOpen is set).
     Callbacks, each also a bubbling event on el: onSelect(day) 'n-cal-select' {date}; onView(view) 'n-cal-view' {view};
          onNavigate(day, view) 'n-cal-nav' {date, view} when the period changes; onOpen(ev, day) 'n-cal-open' {event, date};
          onSearch(query) 'n-cal-search' {query}; onFilter(hidden, open) 'n-cal-filter' {hidden, open}.
     Keyboard on days: arrows move a day (left, right) or a week (up, down), Home and End go to the week's ends,
          PageUp and PageDown move a period, Enter or Space selects. Mounting again on the same element replaces its handlers. */
  var MONTHS = ['January','February','March','April','May','June','July','August','September','October','November','December'];
  var DOWS = ['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'];
  var pad2 = function (n) { return (n < 10 ? '0' : '') + n; };
  var iso = function (d) { return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()); };
  var pday = function (k) { var p = String(k).slice(0, 10).split('-'); return new Date(+p[0], +p[1] - 1, +p[2]); };
  var wdi = function (d) { return (d.getDay() + 6) % 7; };
  var mon3 = function (d) { return MONTHS[d.getMonth()].slice(0, 3); };
  function bind(el, type, fn) { var h = el._nH || (el._nH = {}); if (h[type]) el.removeEventListener(type, h[type]); h[type] = fn; el.addEventListener(type, fn); }
  /* pure helpers, also on NayaCalendar for tests and callers */
  function calAdd(k, n) { var d = pday(k); d.setDate(d.getDate() + n); return iso(d); }
  function calDays(view, k) { /* the days a view covers: day -> [k], week -> Monday to Sunday, month and agenda -> every day of the month */
    if (view === 'day') return [iso(pday(k))];
    var out = [], i;
    if (view === 'week') { var m = calAdd(k, -wdi(pday(k))); for (i = 0; i < 7; i++) out.push(calAdd(m, i)); return out; }
    var d = pday(k), n = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
    for (i = 1; i <= n; i++) out.push(iso(new Date(d.getFullYear(), d.getMonth(), i)));
    return out;
  }
  function calShift(view, k, n) { /* the next or previous period: a day, a week, or the 1st of a month */
    if (!n) return k;
    if (view === 'day') return calAdd(k, n);
    if (view === 'week') return calAdd(k, 7 * n);
    var d = pday(k); return iso(new Date(d.getFullYear(), d.getMonth() + n, 1));
  }
  function calTitle(view, k) {
    var d = pday(k);
    if (view === 'day') return DOWS[wdi(d)].slice(0, 3) + ' ' + d.getDate() + ' ' + mon3(d) + ' ' + d.getFullYear();
    if (view === 'week') {
      var w = calDays('week', k), a = pday(w[0]), b = pday(w[6]);
      return a.getDate() + (a.getMonth() !== b.getMonth() ? ' ' + mon3(a) : '') + (a.getFullYear() !== b.getFullYear() ? ' ' + a.getFullYear() : '') + ' – ' + b.getDate() + ' ' + mon3(b) + ' ' + b.getFullYear();
    }
    return MONTHS[d.getMonth()] + ' ' + d.getFullYear();
  }
  function calTime(s) { /* '6 pm', 'Due Tue 6:30 pm', '18:00 IST' -> 'HH:MM'; null when the text holds no time */
    if (s == null) return null;
    var m = /\b(\d{1,2})(?::([0-5]\d))?\s*(am|pm)\b/i.exec(String(s));
    if (m) { var h = +m[1]; if (h < 1 || h > 12) return null; return pad2(h % 12 + (/pm/i.test(m[3]) ? 12 : 0)) + ':' + (m[2] || '00'); }
    m = /\b([01]?\d|2[0-3]):([0-5]\d)\b/.exec(String(s));
    return m ? pad2(+m[1]) + ':' + m[2] : null;
  }
  function calClock(t) { var h = +t.slice(0, 2), m = t.slice(3, 5); return (h % 12 || 12) + (m !== '00' ? ':' + m : '') + ' ' + (h < 12 ? 'am' : 'pm'); }
  function calTimed(e) { return e.time && !(e.end && e.end > e.date) ? e.time : null; }
  function calOn(events, k) { /* events on day k: all-day first in the given order, then timed ones by time */
    var list = events.filter(function (e) { return k >= e.date && k <= (e.end || e.date); });
    return list.filter(function (e) { return !calTimed(e); }).concat(list.filter(calTimed).sort(function (a, b) { return calTimed(a) < calTimed(b) ? -1 : calTimed(a) > calTimed(b) ? 1 : 0; }));
  }
  var CAL_LABELS = { anniversary: 'Anniversaries', birthday: 'Birthdays', task: 'Tasks', timeoff: 'Time off', holiday: 'Holidays', payroll: 'Payroll', event: 'Events' };
  var CAL_VIEWS = { day: 'Day', week: 'Week', month: 'Month', agenda: 'Agenda' };
  var calSeq = 0;
  function NayaCalendar(el, cfg) {
    cfg = cfg || {};
    var today = cfg.today || iso(new Date()), events = cfg.events || [], types = cfg.types || {}, H = cfg.level || 3;
    var views = cfg.views || ['day', 'week', 'month', 'agenda'];
    var legacy = cfg.year != null ? iso(new Date(cfg.year, cfg.month || 0, 1)) : null;
    var first = cfg.date || (legacy && legacy.slice(0, 7) !== today.slice(0, 7) ? legacy : today);
    var st = { view: views.indexOf(cfg.view) > -1 ? cfg.view : views.indexOf('month') > -1 ? 'month' : views[0], sel: first, focus: cfg.focus || first, q: cfg.query || '', off: {}, open: !!cfg.filtersOpen, compact: false };
    Object.keys(cfg.hidden || {}).forEach(function (t) { if (cfg.hidden[t]) st.off[t] = true; });
    var uid = el.id || ('ncal' + (++calSeq)), mk = cfg.marks || {};
    var nowDay = cfg.now ? (cfg.now.length > 5 ? cfg.now.slice(0, 10) : today) : null, nowT = cfg.now ? cfg.now.slice(-5) : null;
    var order = Object.keys(types).length ? Object.keys(types) : Object.keys(CAL_LABELS);
    var tName = function (t) { return (types[t] && types[t].label) || CAL_LABELS[t] || t; };
    var tStyle = function (t) { return types[t] && types[t].color ? ' style="--ev:' + esc(types[t].color) + '"' : ''; };
    var unit = function () { return st.view === 'agenda' ? 'month' : st.view; };
    var pkey = function (k) { return calDays(unit(), k)[0]; };
    function shown(e) { if (st.off[e.type]) return false; var q = st.q.trim().toLowerCase(); return !q || (e.title + ' ' + (e.note || '') + ' ' + tName(e.type)).toLowerCase().indexOf(q) > -1; }
    function on(k) { return calOn(events.filter(shown), k); }
    function evClass(e, tag) { return 'n-ev n-ev--' + esc(e.type) + (tag ? ' n-ev--tag' : '') + (e.state ? ' n-ev--' + esc(e.state) : ''); }
    function canOpen(e) { return !!cfg.onOpen && (!cfg.canOpen || cfg.canOpen(e)); }
    /* a chip sits inside its day's button; a pointer click on a chip that can open selects the day and opens the event (keyboard: the list under the grid) */
    function chip(k) { return function (e) { var t = calTimed(e), multi = e.end && e.end > e.date, go = canOpen(e);
      return '<span class="' + evClass(e) + (go ? ' n-ev--go' : '') + '"' + (go ? ' data-cal-chip="' + events.indexOf(e) + '"' : '') + tStyle(e.type) + '><span>' + (t ? '<b class="n-ev__t">' + calClock(t) + '</b> ' : '') + (multi && k > e.date ? '‹ ' : '') + esc(e.title) + (multi && k < e.end ? ' ›' : '') + '</span></span>'; }; }
    function evText(k) { return function (e) { var t = calTimed(e), multi = e.end && e.end > e.date;
      return (t ? calClock(t) + ' ' : '') + e.title + ' (' + tName(e.type) + (e.state ? ', ' + e.state : '') + (multi && k > e.date ? ', continued' : '') + (multi && k < e.end ? ', continues' : '') + ')'; }; }
    function dayName(k, ev) {
      var d = pday(k);
      return DOWS[wdi(d)] + ' ' + d.getDate() + ' ' + MONTHS[d.getMonth()] + (k === today ? ', today' : '') + (mk[k] ? ', ' + String(mk[k]).toLowerCase() : '') +
        (ev.length ? ', ' + ev.length + (ev.length === 1 ? ' event: ' : ' events: ') + ev.map(evText(k)).join('; ') : ', nothing scheduled');
    }
    function markTag(k) { return mk[k] ? '<em class="n-day__mark">' + esc(mk[k]) + '</em>' : ''; }
    function dayBtn(k, cls, inner, ev) {
      return '<button type="button" class="' + cls + (k === today ? ' is-today' : '') + (mk[k] ? ' is-mark' : '') + '" data-cal-day="' + k + '" tabindex="' + (k === st.focus ? 0 : -1) + '" aria-pressed="' + (k === st.sel) + '"' + (k === today ? ' aria-current="date"' : '') + '>' +
        inner + '<span class="sr">' + esc(dayName(k, ev)) + '</span></button>';
    }
    /* timed things on day k with the current-time line between the past and the future */
    function withNow(k, list, item, nowItem) {
      if (k !== nowDay || !nowT) return list.map(item).join('');
      var out = '', put = false;
      list.forEach(function (e) { if (!put && calTimed(e) > nowT) { out += nowItem(); put = true; } out += item(e); });
      return put ? out : out + nowItem();
    }
    function search() { return '<label class="n-tb__q n-cal__q">' + icon('search', 'ic--sm') + '<span class="sr">Search events</span><input type="search" data-cal-q value="' + esc(st.q) + '" placeholder="Search events" autocomplete="off"></label>'; }
    function filterLabel() { var n = Object.keys(st.off).length; return icon('filter', 'ic--sm') + 'Filters' + (n ? ' · ' + n + ' off' : st.compact && st.q ? ' (on)' : ''); }
    function head() {
      var u = unit();
      return (views.length > 1 ? '<div class="n-seg" role="group" aria-label="Calendar view">' + views.map(function (v) { return '<button type="button" data-cal="' + v + '" aria-pressed="' + (st.view === v) + '">' + CAL_VIEWS[v] + '</button>'; }).join('') + '</div>' : '') +
        '<span class="n-cal__nav"><button type="button" class="n-btn n-btn--ghost n-btn--icon" data-cal="prev" aria-label="Previous ' + u + '">' + icon('chev-l') + '</button><button type="button" class="n-btn n-btn--secondary" data-cal="today">Today</button><button type="button" class="n-btn n-btn--ghost n-btn--icon" data-cal="next" aria-label="Next ' + u + '">' + icon('chev-r') + '</button></span>' +
        '<h' + H + ' class="n-cal__title' + (cfg.heading === false ? ' sr' : '') + '" aria-live="polite">' + esc(calTitle(u, st.focus)) + '</h' + H + '>' +
        (cfg.search && !(st.compact && cfg.filter) ? search() : '') +
        (cfg.filter ? '<button type="button" class="n-btn n-btn--secondary n-cal__fbtn" data-cal="filters" aria-expanded="' + st.open + '" aria-controls="' + uid + '-f">' + filterLabel() + '</button>' : '');
    }
    function filters() {
      return '<fieldset class="n-cal__filters" id="' + uid + '-f"' + (st.open ? '' : ' hidden') + '><legend class="sr">Show event types</legend>' + (cfg.search && st.compact ? search() : '') +
        order.map(function (t) { return '<label class="n-tb__opt"><input type="checkbox" data-cal-type="' + esc(t) + '"' + (st.off[t] ? '' : ' checked') + '><span class="n-ev n-ev--' + esc(t) + ' n-ev--tag"' + tStyle(t) + '><span>' + esc(tName(t)) + '</span></span></label>'; }).join('') + '</fieldset>';
    }
    function legend(days) {
      if (cfg.legend === false) return '';
      var all = cfg.legend === true, c = {};
      if (!all) days.forEach(function (k) { on(k).forEach(function (e) { c[e.type] = (c[e.type] || 0) + 1; }); });
      var keys = all ? order : order.concat(Object.keys(c).filter(function (t) { return order.indexOf(t) < 0; })).filter(function (t) { return c[t]; });
      return keys.length ? '<ul class="n-cal__legend" aria-label="' + (all ? 'Event types' : 'Event types in view') + '">' + keys.map(function (t) {
        return '<li><span class="n-ev n-ev--' + esc(t) + ' n-ev--tag"' + tStyle(t) + '><span>' + esc(tName(t)) + '</span></span>' + (all ? '' : '<span class="n-cal__count">' + c[t] + '<span class="sr"> ' + (c[t] === 1 ? 'event' : 'events') + '</span></span>') + '</li>';
      }).join('') + '</ul>' : '';
    }
    /* the events of day k as a list of rows (n-entries): all-day first, then timed with the current-time line */
    function items(k) {
      var ev = on(k), all = ev.filter(function (e) { return !calTimed(e); }), tm = ev.filter(calTimed), withLine = k === nowDay && nowT;
      var item = function (e) {
        var t = calTimed(e), can = cfg.onOpen && (!cfg.canOpen || cfg.canOpen(e)), c = 'n-entry n-cal__entry' + (t ? ' n-cal__entry--timed' : '') + (can ? '' : ' n-entry--static');
        var inner = (t ? '<time class="n-entry__time" datetime="' + k + 'T' + t + '">' + calClock(t) + '</time>' : '') + '<span class="' + evClass(e, true) + '"' + tStyle(e.type) + '><span>' + esc(tName(e.type)) + '</span></span>' +
          '<span class="n-entry__t">' + esc(e.title) + (e.note ? '<small class="n-entry__s">' + esc(e.note) + '</small>' : '') + '</span>' + (e.badge ? '<span class="n-badge n-badge--' + esc(e.badge[1] || 'plain') + '">' + esc(e.badge[0]) + '</span>' : '');
        return '<li>' + (can ? '<button type="button" class="' + c + '" data-cal-ev="' + events.indexOf(e) + '" data-cal-on="' + k + '">' + inner + '</button>' : '<div class="' + c + '">' + inner + '</div>') + '</li>';
      };
      var now = function () { return '<li class="n-cal__nowrow"><span class="n-cal__now" aria-hidden="true"></span><span>Now, ' + calClock(nowT) + '</span></li>'; };
      var html = '';
      if (all.length) html += '<ul class="n-entries n-cal__list" aria-label="All day">' + all.map(item).join('') + '</ul>';
      if (tm.length || (withLine && all.length)) html += '<ul class="n-entries n-cal__list n-cal__list--timed" aria-label="At a set time">' + withNow(k, tm, item, now) + '</ul>';
      return html || '<p class="n-cal__empty">' + esc(cfg.empty || 'Nothing scheduled.') + '</p>';
    }
    function dayHead(k, tag, cls) { var d = pday(k); return '<h' + (H + 1) + ' class="' + cls + '"><time datetime="' + k + '">' + DOWS[wdi(d)] + ', ' + d.getDate() + ' ' + MONTHS[d.getMonth()] + '</time>' + (mk[k] ? ' · ' + esc(mk[k]) : '') + '</h' + (H + 1) + '>'; }
    function month() {
      var f = pday(st.focus), m = f.getMonth(), one = new Date(f.getFullYear(), m, 1), start = new Date(f.getFullYear(), m, 1 - wdi(one)), rows = '';
      for (var w = 0; w < 6; w++) {
        var cells = '';
        for (var i = 0; i < 7; i++) {
          var d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + w * 7 + i), k = iso(d), ev = on(k), out = d.getMonth() !== m;
          cells += '<td' + (i > 4 || out ? ' class="' + (i > 4 ? 'is-weekend' : '') + (out ? ' is-out' : '') + '"' : '') + '>' + dayBtn(k, 'n-day', '<span class="n-day__num" aria-hidden="true">' + d.getDate() + '</span>' + markTag(k).replace('<em', '<em aria-hidden="true"') +
            (ev.length ? '<span class="n-day__evs" aria-hidden="true">' + ev.slice(0, 2).map(chip(k)).join('') + (ev.length > 2 ? '<span class="n-more">+' + (ev.length - 2) + ' more</span>' : '') + '</span>' +
              '<span class="n-day__dots" aria-hidden="true">' + ev.slice(0, 3).map(function (e) { return '<i class="n-ev--' + esc(e.type) + '"' + tStyle(e.type) + '></i>'; }).join('') + '</span>' : ''), ev) + '</td>';
        }
        rows += '<tr>' + cells + '</tr>';
        if (new Date(start.getFullYear(), start.getMonth(), start.getDate() + (w + 1) * 7).getMonth() !== m) break;
      }
      return '<table class="n-cal__month"><caption class="sr">' + esc(calTitle('month', st.focus)) + '</caption><thead><tr>' + DOWS.map(function (x) { return '<th scope="col"><abbr title="' + x + '">' + (st.compact ? x.slice(0, 1) : x.slice(0, 3)) + '</abbr></th>'; }).join('') + '</tr></thead><tbody>' + rows + '</tbody></table>';
    }
    function week() {
      var ds = calDays('week', st.focus), n = 0;
      ds.forEach(function (k) { n = Math.max(n, on(k).filter(function (e) { return !calTimed(e); }).length); });
      var now = function () { return '<span class="n-cal__now"></span>'; };
      return '<ol class="n-cal__week" aria-label="' + esc(calTitle('week', st.focus)) + '">' + ds.map(function (k, i) {
        var d = pday(k), ev = on(k), all = ev.filter(function (e) { return !calTimed(e); }), tm = ev.filter(calTimed);
        return '<li' + (i > 4 ? ' class="is-weekend"' : '') + '>' + dayBtn(k, 'n-wday', '<span class="n-wday__h" aria-hidden="true">' + DOWS[wdi(d)].slice(0, 3) + ' <b>' + d.getDate() + '</b>' + markTag(k) + '</span>' +
          (n ? '<span class="n-wday__all" aria-hidden="true" style="--n:' + n + '">' + all.map(chip(k)).join('') + '</span>' : '') +
          (tm.length || k === nowDay ? '<span class="n-wday__timed" aria-hidden="true">' + withNow(k, tm, chip(k), now) + '</span>' : ''), ev) + '</li>';
      }).join('') + '</ol>';
    }
    function strip() {
      return '<ol class="n-cal__strip" aria-label="' + esc(calTitle('week', st.focus)) + '">' + calDays('week', st.focus).map(function (k) {
        var d = pday(k), ev = on(k);
        return '<li>' + dayBtn(k, 'n-sday', '<small aria-hidden="true">' + DOWS[wdi(d)].slice(0, 1) + '</small><b aria-hidden="true">' + d.getDate() + '</b>' + (ev.length ? '<i aria-hidden="true"></i>' : ''), ev) + '</li>';
      }).join('') + '</ol>';
    }
    function agenda() {
      var ds = calDays('month', st.focus).filter(function (k) { return on(k).length; });
      return ds.length ? '<ul class="n-cal__agenda">' + ds.map(function (k) { return '<li>' + dayHead(k, null, 'n-cal__ah') + items(k) + '</li>'; }).join('') + '</ul>'
        : '<p class="n-cal__empty">' + esc(cfg.empty || 'Nothing scheduled.') + '</p>';
    }
    function paint() {
      var u = unit(), body = st.view === 'day' ? '<div class="n-cal__day">' + dayHead(st.focus, null, 'sr') + items(st.focus) + '</div>' : st.view === 'agenda' ? agenda() : st.view === 'week' ? (st.compact ? strip() : week()) : month();
      var grid = st.view === 'week' || st.view === 'month';
      var det = grid && cfg.detail !== false ? '<section class="n-cal__detail" aria-live="polite">' + dayHead(st.sel, null, 'n-cal__dh') + items(st.sel) + '</section>' : '';
      var part = $('[data-cal-part]', el); if (!part) return;
      part.innerHTML = legend(calDays(u, st.focus)) + (grid ? '<p class="sr">Arrow keys move between days, Enter shows a day.</p>' : '') + '<div class="n-cal__body">' + body + '</div>' + det;
    }
    function draw(refocus) {
      st.compact = cfg.compact != null ? !!cfg.compact : (el.clientWidth || 9999) < 720;
      el.classList.add('n-cal'); el.classList.toggle('n-cal--compact', st.compact); el.setAttribute('data-view', st.view);
      if (cfg.label && !el.getAttribute('aria-label') && !el.getAttribute('aria-labelledby')) el.setAttribute('aria-label', cfg.label);
      el.innerHTML = '<div class="n-cal__head">' + head() + '</div>' + (cfg.filter ? filters() : '') + '<div data-cal-part></div>';
      paint();
      if (refocus) focusIn(refocus);
    }
    function focusIn(sel) { var f = $(sel, el); if (f) f.focus(); }
    function fire(fn, name, args, detail) { if (cfg[fn]) cfg[fn].apply(null, args); el.dispatchEvent(new CustomEvent(name, { bubbles: true, detail: detail })); }
    /* move the roving stop (and the selection) to day k; a new period redraws the head */
    function moveTo(k, select) {
      var before = pkey(st.focus), sel = '[data-cal-day="' + k + '"]', nav = pkey(k) !== before;
      st.focus = k; if (select) st.sel = k;
      if (nav) draw(sel); else { paint(); focusIn(sel); }
      if (select) fire('onSelect', 'n-cal-select', [k], { date: k });
      if (nav) fire('onNavigate', 'n-cal-nav', [k, st.view], { date: k, view: st.view });
    }
    bind(el, 'click', function (e) {
      var dayB = e.target.closest('[data-cal-day]'), evB = e.target.closest('[data-cal-ev]'), b = e.target.closest('[data-cal]');
      if (dayB) { var chipB = e.target.closest('[data-cal-chip]'), dk = dayB.getAttribute('data-cal-day'), cx = chipB && events[+chipB.getAttribute('data-cal-chip')];
        moveTo(dk, true); if (cx) fire('onOpen', 'n-cal-open', [cx, dk], { event: cx, date: dk }); return; }
      if (evB) { var x = events[+evB.getAttribute('data-cal-ev')], on2 = evB.getAttribute('data-cal-on'); if (x) fire('onOpen', 'n-cal-open', [x, on2], { event: x, date: on2 }); return; }
      if (!b) return;
      var a = b.getAttribute('data-cal');
      if (a === 'prev' || a === 'next' || a === 'today') {
        var k = a === 'today' ? today : calShift(unit(), st.focus, a === 'prev' ? -1 : 1), nav = pkey(k) !== pkey(st.focus);
        st.sel = st.focus = k; draw('[data-cal="' + a + '"]');
        fire('onSelect', 'n-cal-select', [k], { date: k });
        if (nav) fire('onNavigate', 'n-cal-nav', [k, st.view], { date: k, view: st.view });
      } else if (a === 'filters') {
        st.open = !st.open; var p = $('.n-cal__filters', el); if (p) p.hidden = !st.open; b.setAttribute('aria-expanded', String(st.open));
        if (st.open) { var c = $('.n-cal__filters input', el); if (c) c.focus(); }
        fire('onFilter', 'n-cal-filter', [JSON.parse(JSON.stringify(st.off)), st.open], { hidden: st.off, open: st.open });
      } else if (CAL_VIEWS[a] && views.indexOf(a) > -1 && a !== st.view) {
        st.view = a; if (a === 'day') st.focus = st.sel; draw('[data-cal="' + a + '"]');
        fire('onView', 'n-cal-view', [a], { view: a });
      }
    });
    bind(el, 'change', function (e) {
      var t = e.target.closest && e.target.closest('[data-cal-type]'); if (!t) return;
      var k = t.getAttribute('data-cal-type'); if (t.checked) delete st.off[k]; else st.off[k] = true;
      paint(); var fb = $('.n-cal__fbtn', el); if (fb) fb.innerHTML = filterLabel();
      fire('onFilter', 'n-cal-filter', [JSON.parse(JSON.stringify(st.off)), st.open], { hidden: st.off, open: st.open });
    });
    bind(el, 'input', function (e) {
      if (!e.target.hasAttribute || !e.target.hasAttribute('data-cal-q')) return;
      st.q = e.target.value; paint(); var fb = $('.n-cal__fbtn', el); if (fb) fb.innerHTML = filterLabel();
      fire('onSearch', 'n-cal-search', [st.q], { query: st.q });
    });
    bind(el, 'keydown', function (e) {
      var b = e.target.closest && e.target.closest('[data-cal-day]'); if (!b) return;
      var k = b.getAttribute('data-cal-day'), d = pday(k), step = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: 7, ArrowUp: -7 }[e.key], n = null;
      if (step) n = calAdd(k, step);
      else if (e.key === 'Home') n = calAdd(k, -wdi(d));
      else if (e.key === 'End') n = calAdd(k, 6 - wdi(d));
      else if (e.key === 'PageUp' || e.key === 'PageDown') {
        var dir = e.key === 'PageUp' ? -1 : 1;
        if (unit() === 'month') { var last = new Date(d.getFullYear(), d.getMonth() + dir + 1, 0).getDate(); n = iso(new Date(d.getFullYear(), d.getMonth() + dir, Math.min(d.getDate(), last))); }
        else n = calAdd(k, 7 * dir);
      } else return;
      e.preventDefault(); moveTo(n, false);
    });
    if (el._nRO) { el._nRO.disconnect(); el._nRO = null; }
    if (cfg.compact == null && typeof window !== 'undefined' && window.ResizeObserver) {
      el._nRO = new window.ResizeObserver(function () { if (((el.clientWidth || 9999) < 720) !== st.compact) draw(); });
      el._nRO.observe(el);
    }
    draw();
    return { state: function () { return { view: st.view, date: st.sel, focus: st.focus, query: st.q, hidden: JSON.parse(JSON.stringify(st.off)), filtersOpen: st.open }; },
      setView: function (v) { if (views.indexOf(v) > -1) { st.view = v; draw(); } }, setDate: function (k) { st.sel = st.focus = k; draw(); } };
  }
  NayaCalendar.days = calDays; NayaCalendar.shift = calShift; NayaCalendar.title = calTitle; NayaCalendar.time = calTime; NayaCalendar.clock = calClock; NayaCalendar.on = calOn;

  /* ---------- org chart ---------- */
  function NayaOrg(el, cfg) {
    /* cfg: label, root { id, name, title, photo, status, tone, open (an open role), reports [...] },
            open [ids of expanded people] (default: the root), focus (id that keeps the tab stop and is centred).
       cfg.onOpen(person, item): called when a node is activated (click or Enter). The same moment fires a bubbling 'n-org-open' event on el, detail { person }.
       With onOpen set, click and Enter open the person and only the count chip (or ArrowRight/ArrowLeft, Space) folds a team; without it they fold as before.
       cfg.onToggle(openIds): a team folded or unfolded (also by Find); the same moment fires 'n-org-toggle', detail { open }.
       Mounting again on the same element replaces its handlers. */
    var tree = el.querySelector('.n-org'), find = el.querySelector('[data-org-find]'), count = 0, byId = {}, want = cfg.open || null;
    if (!el.id) el.id = 'norg' + (++calSeq);
    function size(n) { return (n.reports || []).reduce(function (a, c) { return a + 1 + size(c); }, 0); }
    function node(n, level) {
      count++;
      var kids = n.reports || [], total = size(n), id = el.id + '-n' + count, open = want ? want.indexOf(n.id) > -1 : level === 1; byId[id] = n;
      var initials = n.open ? '+' : n.name.split(' ').map(function (p) { return p[0]; }).join('').slice(0, 2);
      /* the item is named by its content: the name, title, status and team size it shows (and the open team below it, which is hidden from the name when folded); the avatar initials are aria-hidden. No aria-label, so the name always holds the visible text, even when the wide tree scrolls part of it out of view */
      return '<li role="treeitem" id="' + id + '" tabindex="-1" aria-level="' + level + '"' + (kids.length ? ' aria-expanded="' + open + '"' : '') + ' data-name="' + esc(n.name.toLowerCase()) + '"' + (n.id != null ? ' data-id="' + esc(n.id) + '"' : '') + '>' +
        ' <div class="n-node' + (n.open ? ' n-node--open' : '') + (level === 1 ? ' n-node--root' : '') + '">' +
          '<span class="n-avatar n-avatar--lg" aria-hidden="true"' + (n.open ? ' data-tint="1"' : level > 2 ? ' data-tint="' + (count % 3 + 1) + '"' : '') + ' data-i="' + esc(initials) + '">' + (n.photo ? '<img src="' + esc(n.photo) + '" alt="" loading="lazy" decoding="async" onerror="this.remove()">' : '') + '</span>' +
          '<span><b>' + esc(n.name) + '</b> <small>' + esc(n.title) + '</small>' + (n.open ? '<span class="sr"> Open role</span>' : '') + '</span> ' +
          (n.status ? '<span class="n-badge n-badge--' + (n.tone || 'info') + '">' + esc(n.status) + '</span> ' : '') +
          (kids.length ? '<span class="n-node__toggle">' + icon('chev-d') + total + '</span>' : '') +
        '</div>' +
        (kids.length ? '<ul role="group">' + kids.map(function (c) { return node(c, level + 1); }).join('') + '</ul>' : '') + '</li>';
    }
    tree.innerHTML = '<ul role="tree" aria-label="' + esc(cfg.label) + '">' + node(cfg.root, 1) + '</ul>';
    var items = function () { return Array.prototype.slice.call(tree.querySelectorAll('[role="treeitem"]')).filter(function (li) { var p = li.parentNode.closest('[role="treeitem"]'); while (p) { if (p.getAttribute('aria-expanded') === 'false') return false; p = p.parentNode.closest('[role="treeitem"]'); } return true; }); };
    function focusItem(li) { tree.querySelectorAll('[role="treeitem"]').forEach(function (x) { x.tabIndex = -1; }); li.tabIndex = 0; li.focus(); }
    var firstItem = tree.querySelector('[role="treeitem"]'), stop = (cfg.focus != null && tree.querySelector('[data-id="' + String(cfg.focus).replace(/["\\]/g, '') + '"]')) || null;
    if (stop && items().indexOf(stop) < 0) stop = null;
    (stop || firstItem).tabIndex = 0;
    function openIds() { return Array.prototype.map.call(tree.querySelectorAll('[aria-expanded="true"][data-id]'), function (li) { return li.getAttribute('data-id'); }); }
    function toggled() { var ids = openIds(); if (cfg.onToggle) cfg.onToggle(ids); el.dispatchEvent(new CustomEvent('n-org-toggle', { bubbles: true, detail: { open: ids } })); }
    function toggle(li, v) { if (!li.hasAttribute('aria-expanded')) return; li.setAttribute('aria-expanded', v == null ? li.getAttribute('aria-expanded') !== 'true' : v); toggled(); }
    function centre(li) { var n = li.querySelector('.n-node'), r = n.getBoundingClientRect(), t = tree.getBoundingClientRect(); tree.scrollLeft += (r.left + r.width / 2) - (t.left + t.width / 2); }
    function open(li) { var person = byId[li.id]; if (!person || person.open) return; if (cfg.onOpen) cfg.onOpen(person, li); el.dispatchEvent(new CustomEvent('n-org-open', { bubbles: true, detail: { person: person } })); }
    bind(tree, 'click', function (e) {
      var n = e.target.closest('.n-node'); if (!n) return; var li = n.parentNode, fold = !cfg.onOpen || !!e.target.closest('.n-node__toggle');
      if (fold) { toggle(li); centre(li); } focusItem(li); if (!fold || !cfg.onOpen) open(li);
    });
    /* focus that arrives from outside (a closed profile handing focus back) becomes the tab stop */
    bind(tree, 'focusin', function (e) { var li = e.target.closest && e.target.closest('[role="treeitem"]'); if (li && li.tabIndex !== 0) { tree.querySelectorAll('[role="treeitem"]').forEach(function (x) { x.tabIndex = -1; }); li.tabIndex = 0; } });
    if (typeof requestAnimationFrame !== 'undefined') requestAnimationFrame(function () { if (tree.isConnected) centre(stop || firstItem); });
    bind(tree, 'keydown', function (e) {
      var li = e.target.closest('[role="treeitem"]'); if (!li) return;
      var vis = items(), i = vis.indexOf(li), exp = li.getAttribute('aria-expanded');
      if (e.key === 'ArrowDown' && i < vis.length - 1) { e.preventDefault(); focusItem(vis[i + 1]); }
      else if (e.key === 'ArrowUp' && i > 0) { e.preventDefault(); focusItem(vis[i - 1]); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); if (exp === 'false') toggle(li, true); else if (exp === 'true') focusItem(li.querySelector('[role="treeitem"]')); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); if (exp === 'true') toggle(li, false); else { var p = li.parentNode.closest('[role="treeitem"]'); if (p) focusItem(p); } }
      else if (e.key === 'Home') { e.preventDefault(); focusItem(vis[0]); }
      else if (e.key === 'End') { e.preventDefault(); focusItem(vis[vis.length - 1]); }
      else if (e.key === 'Enter') { e.preventDefault(); if (!cfg.onOpen) { toggle(li); centre(li); } open(li); }
      else if (e.key === ' ') { e.preventDefault(); toggle(li); centre(li); }
    });
    function findNow(announce) {
      var q = find.value.trim().toLowerCase(); tree.querySelectorAll('.n-node.is-hit').forEach(function (n) { n.classList.remove('is-hit'); });
      var out = el.querySelector('[data-org-result]'); if (!q) { if (out) out.textContent = ''; return; }
      var hit = Array.prototype.slice.call(tree.querySelectorAll('[role="treeitem"]')).filter(function (li) { return li.getAttribute('data-name').indexOf(q) > -1; })[0];
      if (!hit) { if (out) out.textContent = 'No one matches "' + find.value + '".'; return; }
      var p = hit.parentNode.closest('[role="treeitem"]'), changed = false; while (p) { if (p.getAttribute('aria-expanded') !== 'true') { p.setAttribute('aria-expanded', 'true'); changed = true; } p = p.parentNode.closest('[role="treeitem"]'); }
      if (changed) toggled();
      hit.querySelector('.n-node').classList.add('is-hit'); if (announce) hit.scrollIntoView({ block: 'nearest', inline: 'center' });
      if (out) out.textContent = 'Found ' + hit.querySelector('b').textContent + '.';
    }
    if (find) { bind(find, 'input', function () { findNow(true); }); if (find.value) findNow(false); }
  }

  window.NayaUI = { init: init, safeHref: safeHref, tabsCue: tabsCue, toast: toast, open: openOverlay, close: closeOverlay, inr: inr, lakh: lakh };
  window.NayaTable = NayaTable;
  window.NayaChart = { bar: bar, line: line, hbar: hbar, heat: heat };
  window.NayaCalendar = NayaCalendar;
  window.NayaOrg = NayaOrg;
})();

/* ---------- NayaAgent: agent patterns (added 3 Dec 2026) ----------
   The agent reads and drafts; a person decides. No pattern here makes a money or pay action one click.
   NayaAgent.stream(el, cfg) -> { stop() }   streamed answer (n-answer): thinking, streaming, done, stopped, no sources
     cfg: text, reading ("Reading November payroll, 72 payslips"), sources [label | { label, href, state: 'denied'|'stale', note }],
          actions [{ label, primary, onClick, toast }], speed (ms per word, 40), think (ms, 1200), onDone(state)
   NayaAgent.answer(el, cfg)       static answer in cfg.state ('thinking'|'streaming'|'done'|'stopped'), cfg.shown 0..1 for streaming
   NayaAgent.action(el, cfg)       action card (n-action, n-action--pay) -> { set(state) }
     cfg.state (draft|editing|confirming|done|dismissed|expired|denied), restoreTo (state Undo brings back from dismissed, 'draft'),
     onConfirm(data, finish), onDone(data), onDismiss(), onRestore(state), onUndo(); every state change fires bubbling 'n-action-change' {state, prev}
   NayaAgent.approval(el, cfg)     approval request (n-approval) -> { set(state) }
     cfg.state (you|other|approved|sentback|withdrawn), comments [{ who, when, text }], resultText, note, undo (false: no Undo in the card,
     the page offers it; true: a re-mount after a decision keeps Undo), onApprove(info), onSendBack(note, info), onComment(comment, comments),
     onUndo(fromState), onChange(change); change { action 'approve'|'sendback'|'comment'|'undo', state, comments, ... } also fires as 'n-approval-change'
   NayaAgent.run(el, cfg)          multi-step job (n-agentrun) -> { step(i, status, note), start(), pause(), resume(), cancel() }
     cfg.state (ready|running|paused|waiting|failed|done|cancelled; 'paused' holds the running step), when (time of cancelling), handed (hand-off text),
     restart { label } (a button in the cancelled state) + onRestart(), onStart, onPause(i), onResume(i), onCancel, onDecide(i), onRetry(i), onHand(text),
     onChange(change); change { action, step, state } also fires as 'n-run-change'
   NayaAgent.fail(el, cfg)         error and hand-off (n-agentfail--retry|permission|scope); cfg.badge [tone, word], cfg.state 'handed'|'fixed' + cfg.result, onHand(result), onUndo
   NayaAgent.nudge(el, cfg)        agent-started nudge (n-nudge); cfg.state 'open'|'later', facts [[term, detail]] before Due and If not,
     onAction, onLater, onUndo, onChange(state); 'n-nudge-change' {state}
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
  var safeUrl = function (v) { return window.NayaUI && window.NayaUI.safeHref ? window.NayaUI.safeHref(v) : '#'; };
  /* one handler per event type per element: mounting a card on the same element again replaces the old handler */
  function bind(el, type, fn) { var h = el._naH || (el._naH = {}); if (h[type]) el.removeEventListener(type, h[type]); h[type] = fn; el.addEventListener(type, fn); }
  /* every card reports its changes as a bubbling event too, so a page can listen once on a container */
  var emit = function (el, name, detail) { el.dispatchEvent(new CustomEvent(name, { bubbles: true, detail: detail })); };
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
    return '<a class="n-source' + (stale ? ' n-source--stale' : '') + '" href="' + esc(safeUrl(s.href || '#')) + '">' + icon(stale ? 'alert' : 'file', 'ic--sm') + '<span>' + esc(s.label) + '</span>' + (stale ? '<span class="n-source__note">' + esc(s.note || 'Changed since Naya read it') + '</span>' : '') + '</a>';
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
    bind(el, 'click', function (ev) {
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
    var st = { state: c.state || 'draft', prev: c.restoreTo || 'draft', text: c.draft == null ? null : String(c.draft), reason: '', attest: false, err: '', when: c.when || clock(), undo: true };
    var dead = false; if (el._naStop) el._naStop(); el._naStop = function () { dead = true; clearTimeout(undoTimer); };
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
    function set(state, focus) { var was = st.state; if (state !== 'dismissed') st.prev = state; st.state = state; render(focus); if (was !== state) emit(el, 'n-action-change', { state: state, prev: was }); }
    function finish() {
      if (dead) return; st.when = clock(); st.undo = true; set('done', '[data-na-focus]'); say(el, doneText());
      clearTimeout(undoTimer);
      undoTimer = setTimeout(function () { if (st.state !== 'done') return; st.undo = false; render(); }, c.undoFor || 30000);
      if (typeof c.onDone === 'function') c.onDone({ text: st.text, reason: st.reason });
    }
    bind(el, 'click', function (ev) {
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
      else if (a === 'dismiss') { var was = st.state; st.prev = st.state; st.state = 'dismissed'; render('[data-na="restore"]'); say(el, 'Dismissed. Nothing was sent.'); if (typeof c.onDismiss === 'function') c.onDismiss(); emit(el, 'n-action-change', { state: 'dismissed', prev: was }); }
      else if (a === 'restore') { set(st.prev, '#' + id + '-t'); if (typeof c.onRestore === 'function') c.onRestore(st.state); }
      else if (a === 'undo') { clearTimeout(undoTimer); set('draft', '#' + id + '-t'); say(el, c.undoText || 'Undone. Nothing was changed.'); if (typeof c.onUndo === 'function') c.onUndo(); }
    });
    bind(el, 'input', function (ev) {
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
    var report = function (action, more) { var d = { action: action, state: st.state, comments: st.comments.slice() }; for (var k in more) d[k] = more[k]; if (typeof c.onChange === 'function') c.onChange(d); emit(el, 'n-approval-change', d); };
    var dead = false; if (el._naStop) el._naStop(); el._naStop = function () { dead = true; clearTimeout(undoTimer); };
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
    function undoable() { if (c.undo === false) return; st.undo = true; clearTimeout(undoTimer); undoTimer = setTimeout(function () { st.undo = false; render(); }, c.undoFor || 30000); }
    if (c.undo === true && (st.state === 'approved' || st.state === 'sentback')) undoable(); /* a re-mount right after a decision keeps its Undo */
    bind(el, 'click', function (ev) {
      var t = ev.target.closest('[data-na]'); if (!t || !el.contains(t)) return;
      var a = t.getAttribute('data-na'), me = mine(), when = clock();
      if (a === 'approve') {
        if (st.state !== 'you' || st.busy) return; /* a second click while the first is saving must not approve again */
        if (c.pay && !st.attest) { st.err = 'Tick the box to confirm you reviewed the run first.'; render('[data-na="attest"]'); return; }
        st.busy = true; t.setAttribute('aria-busy', 'true');
        setTimeout(function () {
          if (dead) return; st.busy = false;
          if (me) { me.status = 'done'; me.when = when; }
          var nx = chain.filter(function (p) { return p.status === 'next'; })[0]; if (nx) nx.status = 'current';
          st.state = 'approved'; st.err = ''; st.result = 'Approved by you, ' + when + '. ' + (nx ? nx.name + ' approves next.' : 'All approvals are in.'); undoable();
          render('[data-na-focus]'); say(el, st.result);
          report('approve', { when: when, result: st.result });
          if (typeof c.onApprove === 'function') c.onApprove({ when: when, result: st.result });
        }, 700);
      } else if (a === 'back' || a === 'comment') { st.compose = a; st.err = ''; render('[data-na="note"]'); }
      else if (a === 'close') { grab(); var was = st.compose; st.compose = null; st.err = ''; render('[data-na="' + was + '"]'); }
      else if (a === 'send-back' || a === 'post') {
        grab();
        if (!st.note.trim()) { st.err = a === 'send-back' ? 'Write what ' + first(req.name) + ' needs to change. A note is required to send this back.' : 'Write a comment first.'; render('[data-na="note"]'); return; }
        st.err = '';
        if (a === 'post') {
          var cm = { who: 'You', when: when, text: st.note.trim() }; st.comments.push(cm); st.note = ''; st.compose = null; render('[data-na="comment"]'); say(el, 'Comment added.');
          if (typeof c.onComment === 'function') c.onComment(cm, st.comments.slice()); report('comment', { comment: cm }); return;
        }
        if (me) { me.status = 'back'; me.when = when; }
        st.compose = null; st.state = 'sentback'; st.note = st.note.trim(); st.result = 'Sent back to ' + req.name + ' by you, ' + when + '.'; undoable();
        render('[data-na-focus]'); say(el, st.result + ' Note: ' + st.note);
        report('sendback', { note: st.note, when: when, result: st.result });
        if (typeof c.onSendBack === 'function') c.onSendBack(st.note, { when: when, result: st.result });
      } else if (a === 'undo') {
        clearTimeout(undoTimer);
        if (me) { me.status = 'current'; me.when = ''; }
        chain.forEach(function (p) { if (!p.you && p.status === 'current') p.status = 'next'; });
        var from = st.state; st.state = 'you'; st.attest = false; st.undo = false; render('#' + id + '-t'); say(el, 'Undone. The request is waiting on you again.');
        report('undo', { from: from }); if (typeof c.onUndo === 'function') c.onUndo(from);
      }
    });
    bind(el, 'input', function (ev) {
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
    var st = { state: c.state || 'running', result: c.when || '', handed: c.handed || '' };
    if (st.state === 'paused') steps.some(function (s) { if (s.status === 'running') { s.status = 'paused'; return true; } return false; }); /* cfg.state 'paused' wins over a running step */
    var report = function (action, i) { var d = { action: action, step: i == null ? -1 : i, state: st.state }; if (typeof c.onChange === 'function') c.onChange(d); emit(el, 'n-run-change', d); };
    if (el._naStop) el._naStop(); el._naStop = function () { clearTimeout(timer); st.state = 'cancelled'; };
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
          (wt.href ? '<a class="n-btn n-btn--primary" href="' + esc(safeUrl(wt.href)) + '" data-na="decide">' + esc(wt.label || 'Open the decision') + '</a>' : btn('primary', 'decide', esc(wt.label || 'Open the decision'))) + btn('ghost', 'cancel', 'Cancel job') + '</div>';
      }
      if (s === 'failed') h += summary() + (st.handed ? done(st.handed) : '<div class="n-agent-acts">' + btn('primary', 'retry', 'Retry ' + esc(lowerFirst(names(function (x) { return x.status === 'failed'; })[0] || 'the step'))) + (handName ? btn('secondary', 'hand', 'Hand to ' + esc(handName)) : '') + '</div>');
      if (s === 'cancelled') h += summary() + (c.restart ? '<div class="n-agent-acts">' + btn('secondary', 'restart', esc(c.restart.label || 'Start again')) + '</div>' : '');
      if (s === 'done') h += '<div class="n-agent-done">' + icon('check', 'ic--sm') + '<p tabindex="-1" data-na-focus>' + esc(c.doneText || 'Done. Nothing changes until a person approves it.') + '</p></div>' + (c.open ? '<div class="n-agent-acts"><a class="n-btn n-btn--primary" href="' + esc(safeUrl(c.open.href || '#')) + '">' + esc(c.open.label) + '</a></div>' : '');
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
    bind(el, 'click', function (ev) {
      var t = ev.target.closest('[data-na]'); if (!t || !el.contains(t)) return;
      var a = t.getAttribute('data-na'), i = cur();
      if (a === 'start') { st.state = 'running'; render('#' + id + '-t'); advance(); report('start', 0); if (typeof c.onStart === 'function') c.onStart(); }
      else if (a === 'pause') { clearTimeout(timer); if (i > -1) steps[i].status = 'paused'; st.state = 'paused'; derive(); render('[data-na="resume"]'); if (i > -1) say(el, steps[i].label + ': paused.'); report('pause', i); if (typeof c.onPause === 'function') c.onPause(i); }
      else if (a === 'resume') { if (i > -1) steps[i].status = 'running'; st.state = 'running'; derive(); render('[data-na="pause"]'); if (i > -1) say(el, steps[i].label + ': in progress.'); advance(); report('resume', i); if (typeof c.onResume === 'function') c.onResume(i); }
      else if (a === 'cancel') { clearTimeout(timer); steps.forEach(function (x) { if (x.status !== 'done') x.status = 'skipped'; }); st.state = 'cancelled'; st.result = clock(); render('[data-na-focus]'); report('cancel', i); if (typeof c.onCancel === 'function') c.onCancel(); }
      else if (a === 'restart') {
        report('restart', -1); if (typeof c.onRestart === 'function') { c.onRestart(); return; }
        steps.forEach(function (x) { x.status = 'todo'; x.waited = x.failed = false; }); st.state = 'ready'; st.handed = ''; render('[data-na="start"]'); say(el, 'Ready to start again.');
      }
      else if (a === 'decide') {
        if (t.tagName === 'A' && typeof c.onDecide !== 'function' && !c.demo) return;
        if (t.tagName === 'A') ev.preventDefault();
        report('decide', i); if (typeof c.onDecide === 'function') { c.onDecide(i); return; }
        steps[i].status = 'running'; steps[i].note = steps[i].wait && steps[i].wait.after || steps[i].note; derive(); render('#' + id + '-t'); say(el, steps[i].label + ': in progress.'); advance();
      }
      else if (a === 'retry') { report('retry', i); if (typeof c.onRetry === 'function') { c.onRetry(i); return; } steps[i].status = 'running'; steps[i].note = 'Second try'; derive(); render('#' + id + '-t'); say(el, steps[i].label + ': in progress, second try.'); advance(); }
      else if (a === 'hand') { st.handed = 'Handed to ' + handName + ', ' + clock() + ', with the steps above. Naya won\'t retry.'; render('.n-agent-done [data-na-focus]'); say(el, st.handed); report('hand', i); if (typeof c.onHand === 'function') c.onHand(st.handed); }
    });
    render();
    return { step: step, start: function () { st.state = 'running'; render(); advance(); }, pause: function () { var b = $('[data-na="pause"]', view); if (b) b.click(); }, resume: function () { var b = $('[data-na="resume"]', view); if (b) b.click(); }, cancel: function () { var b = $('[data-na="cancel"]', view); if (b) b.click(); }, el: el };
  }

  /* ---------- 6. error and hand-off ---------- */
  var FAIL_BADGE = { retry: ['danger', 'Failed'], permission: ['warning', 'No access'], scope: ['info', 'Not something Naya does'] };
  function fail(el, c) {
    c = c || {};
    var kind = c.kind || 'retry', id = uid('fail'), st = { state: c.state || 'open', result: c.result || '' }; /* c.state 'handed'|'fixed' with c.result re-mounts a finished card */
    var view = shell(el, 'n-agentfail n-agentfail--' + kind, id);
    var hand = c.handTo ? (typeof c.handTo === 'object' ? c.handTo : { name: c.handTo }) : null;
    function html() {
      var b = c.badge || FAIL_BADGE[kind], h = ''; /* c.badge [tone, word] overrides the kind's badge, e.g. ['info', 'No records'] */
      h += '<div class="n-agent-top">' + badge(b[0], b[1]) + byNaya('Naya') + '</div>';
      h += '<h3 class="n-agent-title" id="' + id + '-t" tabindex="-1">' + esc(c.title) + '</h3>';
      if (c.what) h += '<p>' + esc(c.what) + '</p>';
      if (c.notDone && c.notDone.length) h += '<div class="n-agent-sum"><p><b>Not done</b></p>' + list(c.notDone) + '</div>';
      if (st.state === 'handed') return h + done(st.result, 'Undo');
      if (st.state === 'fixed') return h + done(st.result);
      if (hand && c.context) h += '<div class="n-field"><p class="n-agent-label" id="' + id + '-cx">' + esc(hand.name) + ' will get</p><div class="n-agent-sum" aria-labelledby="' + id + '-cx" role="group">' + list(c.context) + '</div></div>';
      h += '<div class="n-agent-acts">';
      if (kind === 'retry') h += btn('primary', 'retry', esc(c.retryLabel || 'Retry'), st.state === 'busy' ? ' aria-busy="true" aria-disabled="true"' : '');
      if (kind === 'scope' && c.open) h += '<a class="n-btn n-btn--primary" href="' + esc(safeUrl(c.open.href || '#')) + '">' + esc(c.open.label) + '</a>';
      if (hand) h += btn(kind === 'permission' ? 'primary' : 'secondary', 'hand', 'Hand to ' + esc(hand.name), st.state === 'busy' ? ' disabled' : '');
      return h + '</div>';
    }
    function render(focus) { paint(el, view, html(), focus); }
    bind(el, 'click', function (ev) {
      var t = ev.target.closest('[data-na]'); if (!t || !el.contains(t)) return;
      var a = t.getAttribute('data-na');
      if (a === 'retry') {
        if (st.state === 'busy') return; st.state = 'busy'; render('[data-na="retry"]');
        var end = function (ok, msg) { st.state = ok ? 'fixed' : 'open'; st.result = msg || (ok ? 'Done on the second try, ' + clock() + '.' : ''); render(ok ? '[data-na-focus]' : '[data-na="retry"]'); say(el, ok ? st.result : 'Failed again. ' + (c.what || '')); };
        if (typeof c.onRetry === 'function') c.onRetry(end); else setTimeout(function () { end(true, c.retryDone); }, 900);
      } else if (a === 'hand') {
        st.state = 'handed'; st.result = 'Handed to ' + hand.name + ', ' + clock() + '. ' + first(hand.name) + ' got the context above. Naya won\'t retry this.';
        render('.n-agent-done [data-na-focus]'); say(el, st.result); if (typeof c.onHand === 'function') c.onHand(st.result);
      } else if (a === 'undo') { st.state = 'open'; render('[data-na="hand"]'); say(el, 'Undone. ' + hand.name + ' won\'t get it.'); if (typeof c.onUndo === 'function') c.onUndo(); }
    });
    render();
    return { el: el };
  }

  /* ---------- 7. nudge ---------- */
  function nudge(el, c) {
    c = c || {};
    var id = uid('ndg'), st = { state: c.state === 'later' ? 'later' : 'open' };
    var report = function (state) { if (typeof c.onChange === 'function') c.onChange(state); emit(el, 'n-nudge-change', { state: state }); };
    var view = shell(el, 'n-nudge', id);
    el.setAttribute('role', 'region');
    function html() {
      if (st.state === 'later') return '<div class="n-agent-collapsed"><p tabindex="-1" data-na-focus id="' + id + '-t">' + esc(c.laterText || 'Hidden until tomorrow, 9 am.') + '</p>' + btn('ghost n-btn--sm', 'undo', 'Undo') + '</div>';
      return '<span class="n-mark" aria-hidden="true">N</span><div class="n-nudge__body"><p class="n-agent-meta">' + esc(c.from || 'Naya noticed') + '</p>' +
        '<h3 class="n-agent-title" id="' + id + '-t" tabindex="-1">' + esc(c.title) + '</h3>' +
        '<dl class="n-nudge__facts">' + (c.facts || []).map(function (f) { return '<div><dt>' + esc(f[0]) + '</dt><dd>' + esc(f[1]) + '</dd></div>'; }).join('') + (c.due ? '<div><dt>Due</dt><dd>' + esc(c.due) + '</dd></div>' : '') + (c.consequence ? '<div><dt>If not</dt><dd>' + esc(c.consequence) + '</dd></div>' : '') + '</dl>' +
        '<div class="n-agent-acts">' + btn('secondary', 'act', esc(c.action || 'Open')) + btn('ghost', 'later', 'Not now') + '</div></div>';
    }
    function render(focus) { el.classList.toggle('is-collapsed', st.state === 'later'); paint(el, view, html(), focus); }
    bind(el, 'click', function (ev) {
      var t = ev.target.closest('[data-na]'); if (!t || !el.contains(t)) return;
      var a = t.getAttribute('data-na');
      if (a === 'act') { if (typeof c.onAction === 'function') c.onAction(); else toast(c.actionToast || 'Draft ready. Review it before it goes.'); }
      else if (a === 'later') { st.state = 'later'; render('[data-na="undo"]'); if (typeof c.onLater === 'function') c.onLater(); report('later'); }
      else if (a === 'undo') { st.state = 'open'; render('[data-na="act"]'); if (typeof c.onUndo === 'function') c.onUndo(); report('open'); }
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
  if (typeof document !== 'undefined') document.addEventListener('click', function (ev) {
    var b = ev.target.closest && ev.target.closest('[data-agent-play]'); if (!b) return;
    var t = document.getElementById(b.getAttribute('data-agent-play')); if (!t) return;
    var c = {}, k; for (k in (t._cfg || {})) c[k] = t._cfg[k]; delete c.state;
    stream(t, c);
  });

  window.NayaAgent = { stream: stream, answer: answer, action: action, approval: approval, run: run, fail: fail, nudge: nudge, log: log, sources: function (a, l) { return sources(a, l); }, source: source, init: init };
  if (typeof document === 'undefined') return; /* loaded without a page (tests) */
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { init(document); }); else init(document);
})();

/* =====================================================================
   L4 · variants for Performance and Recruiting (3 Dec 2026). Appended to components.js.
   NayaUI.multi(el, cfg)       multi-select people picker (n-combo--multi)
   NayaUI.compareText(el)      phone switch for n-compare--text
   NayaUI.dock(el)             docked context panel (n-dockwrap + n-drawer--docked)
   NayaUI.slider(el)           progress slider (n-slider)
   NayaUI.esign(root)          e-sign blocks in n-doc (n-doc__sign + n-sign dialog)
   NayaChart.dist|funnel|stack(el, cfg)   same contract as NayaChart.bar
   NayaGoals(el, cfg)          goal tree (n-goaltree), ARIA tree like NayaOrg
   NayaChecklist(el, cfg)      1:1 agenda and action items (n-checklist)
   NayaViewer(el)              file viewer shell (n-viewer)
   NayaComments(el, cfg)       record comments with @mentions (n-comments)
   NayaUI.init(root) also wires the markup-only parts above (compare, dock, slider, viewer, e-sign, multi with data-options).
   ===================================================================== */
(function () {
  'use strict';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var esc = function (v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var icon = function (n, cls) { return '<svg class="ic ' + (cls || '') + '" aria-hidden="true"><use href="#ni-' + n + '"/></svg>'; };
  var initials = function (name) { return String(name).split(' ').map(function (p) { return p[0]; }).slice(0, 2).join(''); };
  var toast = function (m, a, f) { if (window.NayaUI && NayaUI.toast) NayaUI.toast(m, a, f); };
  var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  var uid = 0;
  var nid = function (p) { uid += 1; return p + '-' + uid; };
  var PHONE = '(max-width:760px)';
  /* registry: one shared document or window listener for many components; entries whose element left the page are dropped */
  function registry() {
    var list = [];
    function prune() { list = list.filter(function (x) { if (x.el.isConnected) { x.seen = true; return true; } return !x.seen; }); }
    return { add: function (el, fn) { prune(); list = list.filter(function (x) { return x.el !== el; }); list.push({ el: el, fn: fn, seen: !!el.isConnected }); }, each: function (a, b) { prune(); list.slice().forEach(function (x) { x.fn(a, b); }); }, size: function () { prune(); return list.length; } };
  }
  var dockReg = registry();
  /* on: one handler per element, part and event type, so mounting a part again replaces its handlers instead of doubling them */
  function on(el, part, type, fn) { var h = el._nOn || (el._nOn = {}), k = part + ':' + type; if (h[k]) el.removeEventListener(type, h[k]); h[k] = fn; el.addEventListener(type, fn); }
  var fire = function (el, name, detail, cancelable) { var ev = new CustomEvent(name, { bubbles: true, cancelable: !!cancelable, detail: detail }); el.dispatchEvent(ev); return !ev.defaultPrevented; };

  /* ---------- 1. multi-select people picker ----------
     Markup: .n-field.n-combo.n-combo--multi > label.n-label[for] + .n-combo__box > (ul.n-combo__chips + input[role=combobox])
             + ul.n-listbox[role=listbox][aria-multiselectable=true] + p.n-combo__count
     cfg: options [{ id, label, sub, group }] (or data-options), selected [ids], max (or data-max), noun ['person', 'people'], onChange(ids)
     Every change also fires bubbling 'n-combo-change' {ids, note} (and the older 'n-change' with the ids, now bubbling too).
     Calling multi again on a wired element applies the new cfg (options, selected, max, noun, onChange) and keeps the handlers. */
  function multi(el, cfg) {
    if (el._nMulti) { if (cfg) el._nMulti.configure(cfg); return el._nMulti; }
    cfg = cfg || {};
    var opts = cfg.options || JSON.parse(el.getAttribute('data-options') || '[]');
    opts.forEach(function (o) { if (o.id == null) o.id = o.label; });
    var max = cfg.max || +el.getAttribute('data-max') || 0;
    var noun = cfg.noun || ['person', 'people'];
    var sel = (cfg.selected || JSON.parse(el.getAttribute('data-selected') || '[]')).slice();
    var input = $('input', el), list = $('[role="listbox"]', el), chips = $('.n-combo__chips', el), count = $('.n-combo__count', el);
    var rows = [], active = -1, note = '';
    var byId = function (id) { return opts.filter(function (o) { return o.id === id; })[0]; };
    var isOn = function (id) { return sel.indexOf(id) > -1; };
    var n = function (k) { return k + ' ' + (k === 1 ? noun[0] : noun[1]); };
    function build(q) {
      q = (q || '').trim().toLowerCase(); rows = [];
      var shown = opts.filter(function (o) { return !q || (o.label + ' ' + (o.sub || '') + ' ' + (o.group || '')).toLowerCase().indexOf(q) > -1; });
      var groups = []; shown.forEach(function (o) { if (o.group && groups.indexOf(o.group) < 0) groups.push(o.group); });
      if (groups.length) {
        groups.forEach(function (g) {
          var members = opts.filter(function (o) { return o.group === g; }).map(function (o) { return o.id; });
          rows.push({ group: g, ids: members });
          shown.filter(function (o) { return o.group === g; }).forEach(function (o) { rows.push({ o: o }); });
        });
        shown.filter(function (o) { return !o.group; }).forEach(function (o) { rows.push({ o: o }); });
      } else shown.forEach(function (o) { rows.push({ o: o }); });
    }
    function rowState(r) {
      if (r.o) { var on = isOn(r.o.id); return { on: on, off: !on && max && sel.length >= max }; }
      var all = r.ids.every(isOn), add = r.ids.filter(function (id) { return !isOn(id); }).length;
      return { on: all, off: !all && max && sel.length + add > max };
    }
    function render() {
      list.innerHTML = rows.length ? rows.map(function (r, i) {
        var s = rowState(r), id = list.id + '-' + i, cls = (i === active ? 'is-active' : '') + (r.group ? ' n-combo__group' : '');
        var head = '<li role="option" id="' + id + '" class="' + cls + '" data-i="' + i + '" aria-selected="' + s.on + '"' + (s.off ? ' aria-disabled="true"' : '') + '><span class="n-combo__tick" aria-hidden="true">' + icon('check') + '</span>';
        if (r.group) return head + '<span class="n-combo__gi" aria-hidden="true">' + icon('people', 'ic--sm') + '</span><span class="n-combo__txt">' + (s.on ? 'All in ' + esc(r.group) + ' selected' : 'Select all in ' + esc(r.group)) + '<small>' + n(r.ids.length) + (s.off ? ' · over the limit of ' + max : s.on ? ' · choose to remove them' : '') + '</small></span></li>';
        return head + '<span class="n-avatar n-avatar--sm" data-tint="1" aria-hidden="true">' + esc(initials(r.o.label)) + '</span><span class="n-combo__txt">' + esc(r.o.label) + '<small>' + esc(r.o.sub || '') + '</small></span></li>';
      }).join('') : '<li role="option" aria-disabled="true" aria-selected="false"><span class="n-muted">No one matches. Check the spelling or search by team.</span></li>';
      input.setAttribute('aria-activedescendant', active > -1 && rows[active] ? list.id + '-' + active : '');
      chips.innerHTML = sel.map(function (id) { var o = byId(id); if (!o) return ''; return '<li class="n-tag"><span class="n-avatar n-avatar--sm" data-tint="1" aria-hidden="true">' + esc(initials(o.label)) + '</span>' + esc(o.label) + '<button type="button" data-multi-rm="' + esc(id) + '" aria-label="Remove ' + esc(o.label) + '">' + icon('x', 'ic--sm') + '</button></li>'; }).join('');
      count.innerHTML = (note ? esc(note) + ' ' : '') + '<b>' + n(sel.length) + ' selected</b>' + (max ? ' · up to ' + max : '');
      var a = active > -1 && $('#' + list.id + '-' + active); if (a && a.scrollIntoView) a.scrollIntoView({ block: 'nearest' });
    }
    function open(v) { list.hidden = !v; input.setAttribute('aria-expanded', String(!!v)); if (!v) { active = -1; input.setAttribute('aria-activedescendant', ''); } }
    function changed(msg) { note = msg || ''; render(); if (cfg.onChange) cfg.onChange(sel.slice()); el.dispatchEvent(new CustomEvent('n-change', { bubbles: true, detail: sel.slice() })); fire(el, 'n-combo-change', { ids: sel.slice(), note: note }); }
    function toggle(i) {
      var r = rows[i]; if (!r) return; var s = rowState(r);
      if (s.off) { changed('You can choose up to ' + max + '. Remove someone first.'); return; }
      if (r.o) {
        if (s.on) { sel.splice(sel.indexOf(r.o.id), 1); changed('Removed ' + r.o.label + '.'); }
        else { sel.push(r.o.id); if (input.value) { input.value = ''; build(''); active = rows.indexOf(rows.filter(function (x) { return x.o && x.o.id === r.o.id; })[0]); } changed('Added ' + r.o.label + '.'); }
      } else if (s.on) { sel = sel.filter(function (id) { return r.ids.indexOf(id) < 0; }); changed('Removed everyone in ' + r.group + '.'); }
      else { r.ids.forEach(function (id) { if (!isOn(id)) sel.push(id); }); changed('Added everyone in ' + r.group + '.'); }
    }
    function remove(id) { var o = byId(id); sel.splice(sel.indexOf(id), 1); build(input.value); changed('Removed ' + (o ? o.label : id) + '.'); }
    input.addEventListener('focus', function () { build(input.value); render(); open(true); });
    input.addEventListener('input', function () { active = -1; build(input.value); render(); open(true); });
    input.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowDown') { e.preventDefault(); if (list.hidden) open(true); active = Math.min(active + 1, rows.length - 1); render(); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); active = Math.max(active - 1, 0); render(); }
      else if (e.key === 'Enter') { if (!list.hidden && active > -1) { e.preventDefault(); toggle(active); } }
      else if (e.key === 'Escape') { if (!list.hidden) { e.preventDefault(); e.stopPropagation(); open(false); } }
      else if (e.key === 'Backspace' && !input.value && sel.length) { e.preventDefault(); active = -1; remove(sel[sel.length - 1]); }
    });
    el.addEventListener('focusout', function (e) { if (!el.contains(e.relatedTarget)) open(false); });
    list.addEventListener('mousedown', function (e) { var li = e.target.closest('[data-i]'); if (li) { e.preventDefault(); active = +li.getAttribute('data-i'); toggle(active); } });
    chips.addEventListener('click', function (e) { var b = e.target.closest('[data-multi-rm]'); if (b) { remove(b.getAttribute('data-multi-rm')); input.focus(); } });
    $('.n-combo__box', el).addEventListener('click', function (e) { if (e.target === e.currentTarget) input.focus(); });
    build(''); render(); open(false);
    el._nMulti = { get: function () { return sel.slice(); }, set: function (ids) { sel = ids.slice(); build(input.value); changed(''); },
      configure: function (c) {
        cfg = c; if (c.options) { opts = c.options; opts.forEach(function (o) { if (o.id == null) o.id = o.label; }); }
        if (c.max != null) max = c.max; if (c.noun) noun = c.noun; if (c.selected) sel = c.selected.slice();
        build(input.value); render();
      } };
    return el._nMulti;
  }

  /* ---------- 2. long text compare: phone switch ---------- */
  function compareText(el) {
    if (el._nWired) return; el._nWired = true;
    var sw = $('.n-compare__switch', el); if (!sw) return;
    sw.addEventListener('click', function (e) {
      var b = e.target.closest('[data-side]'); if (!b) return;
      el.setAttribute('data-side', b.getAttribute('data-side'));
      $$('[data-side]', sw).forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
    });
  }

  /* ---------- 3. docked context panel ----------
     Markup: .n-dockwrap > .n-dockwrap__main (with button.n-dockwrap__open[data-dock-open]) + aside.n-drawer.n-drawer--docked[id]
             whose head holds button[data-dock-toggle]. Desktop: role=complementary, collapses to a rail. Phone: modal bottom sheet. */
  function dock(el) {
    if (el._nWired) return; el._nWired = true;
    var aside = $('.n-drawer--docked', el), tg = $('[data-dock-toggle]', aside), ob = $('[data-dock-open]', el), mq = window.matchMedia(PHONE);
    var name = aside.getAttribute('data-name') || 'context panel', phone = null;
    function setToggle() {
      var c = aside.getAttribute('data-collapsed') === 'true';
      if (phone) { tg.setAttribute('aria-label', 'Close ' + name); tg.removeAttribute('aria-expanded'); tg.innerHTML = icon('x'); }
      else { tg.setAttribute('aria-label', (c ? 'Show ' : 'Collapse ') + name); tg.setAttribute('aria-expanded', String(!c)); tg.innerHTML = icon('chev-r'); }
    }
    function apply() {
      var p = mq.matches; if (p === phone) return; var wasOpen = phone && !aside.hidden; phone = p;
      if (p) { aside.setAttribute('role', 'dialog'); aside.setAttribute('aria-modal', 'true'); aside.hidden = true; }
      else { if (wasOpen) NayaUI.close(); aside.setAttribute('role', 'complementary'); aside.removeAttribute('aria-modal'); aside.hidden = false; }
      setToggle();
    }
    tg.addEventListener('click', function () {
      if (phone) { NayaUI.close(); return; }
      aside.setAttribute('data-collapsed', String(aside.getAttribute('data-collapsed') !== 'true')); setToggle(); tg.focus();
    });
    if (ob) ob.addEventListener('click', function () { if (phone) NayaUI.open(aside, ob); else { aside.setAttribute('data-collapsed', 'false'); setToggle(); var h = $('h2', aside); if (h) { h.tabIndex = -1; h.focus(); } } });
    dockReg.add(el, apply);
    if (!dockReg.hooked) { dockReg.hooked = true; var gmq = window.matchMedia(PHONE), fire = function () { dockReg.each(); }; if (gmq.addEventListener) gmq.addEventListener('change', fire); else gmq.addListener(fire); }
    apply();
  }

  /* ---------- 9. progress slider ---------- */
  function slider(el) {
    if (el._nWired) return; el._nWired = true;
    var input = $('input[type="range"]', el), bubble = $('.n-slider__bubble', el), unit = el.getAttribute('data-unit') == null ? '%' : el.getAttribute('data-unit');
    function sync() {
      var min = +input.min || 0, max = input.max === '' ? 100 : +input.max, v = +input.value, p = (v - min) / ((max - min) || 1);
      el.style.setProperty('--p', p.toFixed(4));
      if (bubble) bubble.textContent = v + unit;
      input.setAttribute('aria-valuetext', v + (unit === '%' ? ' percent' : unit));
    }
    input.addEventListener('input', sync); sync();
  }

  /* ---------- 10. e-sign block (opens the n-sign pattern in a dialog) ----------
     button[data-esign="dialog-id"] inside .n-doc__sign; the dialog holds input[type=checkbox] + button[data-esign-confirm].
     NayaUI.esign(root, opts) wires them. opts (optional, also applied on a later call): onSign(info) with info { signer, when, block, dialog },
       return false to keep the page in charge (the block is left as it is and the dialog closes); toast (text after signing,
       'Offer letter signed. A copy goes to HR.'; false for none). Before the block changes, a cancelable bubbling 'n-esign-sign'
       event with the same info fires on the block: preventDefault() does what onSign returning false does.
     NayaUI.esignBlock(o) -> markup for one signer: o { id, name, label (shown name, default name), role, state 'waiting'|'signed'|'declined',
       badge [word, tone], html (trusted markup after the badge: buttons, hints) }. State-driven pages build their blocks with it. */
  var esignFor = null;
  function esignBlock(o) {
    var id = o.id || nid('sg'), st = o.state || 'waiting';
    var line = st === 'signed' ? '<span class="n-doc__sig" aria-hidden="true">' + esc(o.name) + '</span><span class="sr">Signed by ' + esc(o.name) + '</span>' : st === 'declined' ? 'Not signed' : 'Sign here';
    return '<section class="n-doc__sign" data-state="' + esc(st) + '" data-signer="' + esc(o.name) + '" aria-labelledby="' + esc(id) + '"><div class="n-doc__sign-line">' + line + '</div>' +
      '<p class="n-doc__sign-who"><b id="' + esc(id) + '">' + esc(o.label || o.name) + '</b><small>' + esc(o.role || '') + '</small></p>' +
      '<div class="n-doc__sign-act">' + (o.badge ? '<span class="n-badge n-badge--' + esc(o.badge[1] || 'plain') + '">' + esc(o.badge[0]) + '</span>' : '') + (o.html || '') + '</div></section>';
  }
  function esign(root, opts) {
    $$('[data-esign]', root).forEach(function (b) {
      if (opts) b._nEsign = opts;
      if (b._nWired) return; b._nWired = true;
      b.addEventListener('click', function () {
        var dlg = document.getElementById(b.getAttribute('data-esign')); if (!dlg) return;
        esignFor = b.closest('.n-doc__sign'); dlg._nEsign = b._nEsign || {};
        var cb = $('input[type="checkbox"]', dlg), ok = $('[data-esign-confirm]', dlg); cb.checked = false; ok.disabled = true;
        if (!dlg._nWired) {
          dlg._nWired = true;
          cb.addEventListener('change', function () { ok.disabled = !cb.checked; });
          ok.addEventListener('click', function () {
            var blk = esignFor; if (!blk || !cb.checked) return;
            var o = dlg._nEsign || {}, who = blk.getAttribute('data-signer') || 'Signer', when = dlg.getAttribute('data-today') || (new Date().getDate() + ' ' + MON[new Date().getMonth()]);
            var info = { signer: who, when: when, block: blk, dialog: dlg };
            var go = fire(blk, 'n-esign-sign', info, true); if (go && o.onSign && o.onSign(info) === false) go = false;
            NayaUI.close();
            if (!go) return;
            blk.setAttribute('data-state', 'signed');
            $('.n-doc__sign-line', blk).innerHTML = '<span class="n-doc__sig" aria-hidden="true">' + esc(who) + '</span><span class="sr">Signed by ' + esc(who) + '</span>';
            $('.n-doc__sign-act', blk).innerHTML = '<span class="n-badge n-badge--success">Signed ' + esc(when) + '</span><span class="n-hint">A signed copy goes to ' + esc(who.split(' ')[0]) + ' and HR.</span>';
            var st = $('.n-doc__sign-act', blk); st.tabIndex = -1; st.focus();
            if (o.toast !== false) toast(o.toast || 'Offer letter signed. A copy goes to HR.');
          });
        }
        NayaUI.open(dlg, b);
      });
    });
  }

  /* ---------- 4. charts: dist, funnel, stack ----------
     Same contract as NayaChart.bar: el is figure.n-chart with .n-chart__plot, optional [data-view] Chart/Table switch and [data-legend];
     cfg: title, xLabel, categories, series [{ name, values }], format, tick, summary, height, padL. Colours: --chart-1..8 in order. */
  var NUM = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 });
  function niceMax(v) { if (v <= 0) return 1; var p = Math.pow(10, Math.floor(Math.log10(v))), m = v / p; return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 2.5 ? 2.5 : m <= 5 ? 5 : 10) * p; }
  var colorOf = function (i) { return 'var(--chart-' + (i % 8 + 1) + ')'; };
  function tableOf(cfg, head, rows) {
    return '<div class="n-table-wrap" tabindex="0" role="region" aria-label="' + esc(cfg.title) + ' as a table"><table class="n-table"><thead><tr>' + head.map(function (h, i) { return '<th scope="col"' + (i ? ' class="n-r"' : '') + '>' + esc(h) + '</th>'; }).join('') + '</tr></thead><tbody>' +
      rows.map(function (r) { return '<tr><th scope="row">' + esc(r[0]) + '</th>' + r.slice(1).map(function (v) { return '<td class="n-r">' + esc(v) + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table></div>';
  }
  /* cfg.view 'chart'|'table' sets the first view (a re-mount keeps it); cfg.onView(view) and bubbling 'n-chart-view' {view} report a switch */
  function chartMount(el, cfg, o) {
    cfg.format = cfg.format || function (v) { return NUM.format(v); };
    var plot = $('.n-chart__plot', el), lg = $('[data-legend]', el), toggle = $('[data-view]', el), showTable = cfg.view === 'table';
    if (lg) lg.innerHTML = o.legend || '';
    function render() {
      if (showTable) { plot.innerHTML = o.table(); return; }
      var w = Math.max(280, plot.clientWidth || 600);
      plot.innerHTML = o.svg(w) + '<div class="n-ctip" hidden></div>';
      wireTip(plot, cfg.categories.length, o);
    }
    if (toggle) {
      $$('button', toggle).forEach(function (x) { x.setAttribute('aria-pressed', String((x.getAttribute('data-v') === 'table') === showTable)); });
      on(toggle, 'chart', 'click', function (e) {
        var b = e.target.closest('button'); if (!b) return; var v = b.getAttribute('data-v') === 'table' ? 'table' : 'chart';
        $$('button', toggle).forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
        if (showTable === (v === 'table')) return; showTable = v === 'table'; cfg.view = v; render();
        if (cfg.onView) cfg.onView(v); fire(el, 'n-chart-view', { view: v });
      });
    }
    if (el._nRO) el._nRO.disconnect();
    if (window.ResizeObserver) { var last = 0, ro = el._nRO = new ResizeObserver(function () { if (!plot.isConnected) { ro.disconnect(); return; } var w = plot.clientWidth; if (Math.abs(w - last) > 8) { last = w; render(); } }); ro.observe(plot); }
    render();
  }
  function wireTip(plot, n, o) {
    var svg = $('svg', plot), tip = $('.n-ctip', plot), idx = -1; if (!svg) return;
    function show(i) {
      idx = i; if (i < 0) { tip.hidden = true; svg.classList.remove('dim'); $$('.is-hot', svg).forEach(function (m) { m.classList.remove('is-hot'); }); return; }
      svg.classList.add('dim'); $$('.mark', svg).forEach(function (m) { m.classList.toggle('is-hot', +m.getAttribute('data-i') === i); });
      var box = $('[data-anchor="' + i + '"]', svg).getBBox(), sc = svg.getBoundingClientRect().width / svg.viewBox.baseVal.width;
      tip.innerHTML = o.tip(i); tip.style.left = ((box.x + box.width / 2) * sc) + 'px'; tip.style.top = (Math.max(box.y, 8) * sc) + 'px'; tip.hidden = false;
    }
    svg.addEventListener('pointermove', function (e) {
      var r = svg.getBoundingClientRect(), vb = svg.viewBox.baseVal, px = (e.clientX - r.left) * vb.width / r.width, py = (e.clientY - r.top) * vb.height / r.height, best = -1, bd = 1e9;
      $$('[data-anchor]', svg).forEach(function (a) { var b = a.getBBox(), d = o.horizontal ? Math.abs(b.y + b.height / 2 - py) : Math.abs(b.x + b.width / 2 - px); if (d < bd) { bd = d; best = +a.getAttribute('data-anchor'); } });
      show(best);
    });
    svg.addEventListener('pointerleave', function () { show(-1); });
    svg.addEventListener('focus', function () { show(idx < 0 ? 0 : idx); });
    svg.addEventListener('blur', function () { show(-1); });
    svg.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') { e.preventDefault(); show(Math.min(n - 1, idx + 1)); }
      else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') { e.preventDefault(); show(Math.max(0, idx - 1)); }
      else if (e.key === 'Home') { e.preventDefault(); show(0); } else if (e.key === 'End') { e.preventDefault(); show(n - 1); }
      else if (e.key === 'Escape') show(-1);
    });
  }
  var svgOpen = function (w, h, cfg, keys) { return '<svg viewBox="0 0 ' + w + ' ' + h + '" role="img" tabindex="0" aria-label="' + esc(cfg.summary) + ' Use ' + (keys || 'left and right') + ' arrows for values.">'; };
  var swatch = function (name, i) { return '<span><i style="background:' + colorOf(i) + '"></i>' + esc(name) + '</span>'; };

  /* dist: rating distribution. cfg.target [values per category], cfg.targetName ('Target'), cfg.shortCategories for narrow plots.
     Wording of the difference: cfg.words { same ('on target'), over ('over'), under ('under'), noun ('target', added in the long form) },
     e.g. { same: 'at guideline', over: 'above', under: 'below', noun: 'guideline' } reads '3 above guideline'; or cfg.diffText(d, i, long) -> text. */
  function dist(el, cfg) {
    var s = cfg.series[0], tg = cfg.target || [], tName = cfg.targetName || 'Target', f = function (v) { return cfg.format(v); };
    var wd = cfg.words || {}, W = { same: wd.same || 'on target', over: wd.over || 'over', under: wd.under || 'under', noun: wd.noun == null ? 'target' : wd.noun };
    var diff = function (i, long) { var d = s.values[i] - tg[i]; if (tg[i] == null) return ''; if (cfg.diffText) return cfg.diffText(d, i, !!long); return d === 0 ? W.same : Math.abs(d) + ' ' + (d > 0 ? W.over : W.under) + (long && W.noun ? ' ' + W.noun : ''); };
    chartMount(el, cfg, {
      legend: '<div class="n-legend">' + swatch(s.name, 0) + '<span><i class="n-legend__line"></i>' + esc(tName) + '</span></div>',
      tip: function (i) { return '<b>' + esc(cfg.categories[i]) + '</b><span><i style="background:' + colorOf(0) + '"></i>' + esc(s.name) + ': ' + esc(f(s.values[i])) + '</span>' + (tg[i] != null ? '<span>' + esc(tName) + ': ' + esc(f(tg[i])) + ', ' + esc(diff(i, true)) + '</span>' : ''); },
      table: function () { return tableOf(cfg, [cfg.xLabel || '', s.name, tName, 'Difference'], cfg.categories.map(function (c, i) { return [c, f(s.values[i]), tg[i] == null ? '' : f(tg[i]), diff(i, true)]; })); },
      svg: function (w) {
        var h = cfg.height || 260, padL = cfg.padL || 40, n = cfg.categories.length, y0 = h - 46, top = 22;
        var max = niceMax(Math.max(Math.max.apply(null, s.values), tg.length ? Math.max.apply(null, tg.filter(function (v) { return v != null; })) : 0));
        var bw = (w - padL - 8) / n, gw = Math.min(bw * 0.56, 56), sy = (y0 - top) / max, narrow = bw < 72, cats = narrow && cfg.shortCategories ? cfg.shortCategories : cfg.categories, out = '';
        for (var t = 0; t <= 4; t++) { var v = max * t / 4, y = y0 - (y0 - top) * t / 4; out += '<line class="' + (t ? 'grid' : 'axis') + '" x1="' + padL + '" x2="' + (w - 4) + '" y1="' + y + '" y2="' + y + '"/><text class="tick" x="' + (padL - 8) + '" y="' + (y + 4) + '" text-anchor="end">' + esc((cfg.tick || f)(v)) + '</text>'; }
        cfg.categories.forEach(function (c, i) {
          var cx = padL + bw * i + bw / 2, v = s.values[i], bh = Math.max(v * sy, 0), x = cx - gw / 2, y = y0 - bh, r = Math.min(4, gw / 2);
          out += '<rect data-anchor="' + i + '" x="' + (cx - bw / 2) + '" y="' + top + '" width="' + bw + '" height="' + (y0 - top) + '" fill="transparent"/>';
          out += '<path class="mark" data-i="' + i + '" fill="' + colorOf(0) + '" d="M' + x + ',' + y0 + 'V' + (y + r) + 'q0,-' + r + ' ' + r + ',-' + r + 'H' + (x + gw - r) + 'q' + r + ',0 ' + r + ',' + r + 'V' + y0 + 'Z"/>';
          var ly = y;
          if (tg[i] != null) { var ty = y0 - tg[i] * sy; out += '<line class="target" x1="' + (x - 6) + '" x2="' + (x + gw + 6) + '" y1="' + ty + '" y2="' + ty + '"/>'; ly = Math.min(y, ty); }
          out += '<text class="lbl" x="' + cx + '" y="' + (ly - 6) + '" text-anchor="middle">' + esc(f(v)) + '</text>';
          out += '<text class="tick" x="' + cx + '" y="' + (h - 26) + '" text-anchor="middle">' + esc(cats[i]) + '</text>';
          out += '<text class="lbl" x="' + cx + '" y="' + (h - 8) + '" text-anchor="middle">' + esc(diff(i, !narrow)) + '</text>';
        });
        return svgOpen(w, h, cfg) + out + '</svg>';
      }
    });
  }

  /* funnel: stages top to bottom with the pass-through share between each pair */
  function funnel(el, cfg) {
    var s = cfg.series[0], f = function (v) { return cfg.format(v); }, v = s.values;
    var pct = function (a, b) { return b ? Math.round(a / b * 100) + '%' : '0%'; };
    chartMount(el, cfg, {
      horizontal: true,
      tip: function (i) { return '<b>' + esc(cfg.categories[i]) + '</b><span><i style="background:' + colorOf(0) + '"></i>' + esc(s.name) + ': ' + esc(f(v[i])) + '</span>' + (i ? '<span>' + pct(v[i], v[i - 1]) + ' of ' + esc(cfg.categories[i - 1]) + ', ' + pct(v[i], v[0]) + ' of ' + esc(cfg.categories[0]) + '</span>' : ''); },
      table: function () { return tableOf(cfg, [cfg.xLabel || 'Stage', s.name, 'Moved on from previous stage', 'Share of ' + cfg.categories[0].toLowerCase()], cfg.categories.map(function (c, i) { return [c, f(v[i]), i ? pct(v[i], v[i - 1]) : '', pct(v[i], v[0])]; })); },
      svg: function (w) {
        var rowH = 32, gapH = 24, padL = cfg.padL || 104, padR = 64, max = Math.max.apply(null, v) || 1, out = '', y = 4;
        cfg.categories.forEach(function (c, i) {
          if (i) { out += '<text class="stage-gap" x="' + (padL + 4) + '" y="' + (y + 16) + '">' + pct(v[i], v[i - 1]) + ' moved on</text>'; y += gapH; }
          var bw = Math.max((w - padL - padR) * v[i] / max, 2);
          out += '<rect data-anchor="' + i + '" x="0" y="' + y + '" width="' + w + '" height="' + rowH + '" fill="transparent"/>' +
            '<text class="tick" x="' + (padL - 10) + '" y="' + (y + rowH / 2 + 4) + '" text-anchor="end">' + esc(c) + '</text>' +
            '<rect class="mark" data-i="' + i + '" x="' + padL + '" y="' + (y + 4) + '" width="' + bw + '" height="' + (rowH - 8) + '" rx="4" fill="' + colorOf(0) + '"/>' +
            '<text class="lbl" x="' + (padL + bw + 8) + '" y="' + (y + rowH / 2 + 4) + '">' + esc(f(v[i])) + '</text>';
          y += rowH;
        });
        return svgOpen(w, y + 4, cfg, 'up and down') + out + '</svg>';
      }
    });
  }

  /* stack: horizontal stacked bars, one row per category; cfg.percent draws each row as shares of 100% */
  function stack(el, cfg) {
    var S = cfg.series, f = function (v) { return cfg.format(v); };
    var total = function (i) { return S.reduce(function (a, s) { return a + s.values[i]; }, 0); };
    var share = function (v, t) { return t ? Math.round(v / t * 100) + '%' : '0%'; };
    chartMount(el, cfg, {
      horizontal: true,
      legend: '<div class="n-legend">' + S.map(function (s, k) { return swatch(s.name, k); }).join('') + '</div>',
      tip: function (i) { var t = total(i); return '<b>' + esc(cfg.categories[i]) + ' · ' + esc(f(t)) + '</b>' + S.map(function (s, k) { return '<span><i style="background:' + colorOf(k) + '"></i>' + esc(s.name) + ': ' + esc(f(s.values[i])) + (cfg.percent ? ' (' + share(s.values[i], t) + ')' : '') + '</span>'; }).join(''); },
      table: function () { return tableOf(cfg, [cfg.xLabel || ''].concat(S.map(function (s) { return s.name; })).concat(['Total']), cfg.categories.map(function (c, i) { var t = total(i); return [c].concat(S.map(function (s) { return f(s.values[i]) + (cfg.percent ? ' (' + share(s.values[i], t) + ')' : ''); })).concat([f(t)]); })); },
      svg: function (w) {
        var rowH = 36, padL = Math.min(cfg.padL || 110, Math.round(w * 0.32)), padR = 76, n = cfg.categories.length, h = n * rowH + 8, out = '';
        var max = cfg.percent ? 1 : niceMax(Math.max.apply(null, cfg.categories.map(function (_, i) { return total(i); })));
        cfg.categories.forEach(function (c, i) {
          var y = 4 + i * rowH, t = total(i), x = padL, full = w - padL - padR;
          out += '<rect data-anchor="' + i + '" x="0" y="' + y + '" width="' + w + '" height="' + rowH + '" fill="transparent"/><text class="tick" x="' + (padL - 10) + '" y="' + (y + rowH / 2 + 4) + '" text-anchor="end">' + esc(c) + '</text>';
          S.forEach(function (s, k) { var sw = full * (cfg.percent ? (t ? s.values[i] / t : 0) : s.values[i] / max); if (sw <= 0) return; out += '<rect class="mark" data-i="' + i + '" x="' + x + '" y="' + (y + 9) + '" width="' + Math.max(sw - 2, 1) + '" height="' + (rowH - 18) + '" rx="2" fill="' + colorOf(k) + '"/>'; x += sw; });
          out += '<text class="lbl" x="' + (x + 6) + '" y="' + (y + rowH / 2 + 4) + '">' + esc(f(t)) + '</text>';
        });
        return svgOpen(w, h, cfg, 'up and down') + out + '</svg>';
      }
    });
  }

  /* ---------- 5. goal tree ----------
     cfg: label, goals [{ id, title, owner, kind ('Company goal'), status ('not'|'on'|'risk'|'off'|'done'), progress (0-100, leaves), children, open }],
          selected (id of the chosen goal: aria-selected and a tinted row; leave it out for no selection).
     A goal with children shows the average of its children (roll-up). Keyboard and fold/unfold as NayaOrg.
     Callbacks, each also a bubbling event on el: onSelect(goal) 'n-goal-select' {goal, id} when a goal without children is clicked
          or gets Enter or Space; onToggle(goal, open) 'n-goal-toggle' {goal, id, open} when a goal folds or unfolds (g.open is kept in cfg.goals).
     Built as a flat ARIA tree (aria-level, aria-setsize, aria-posinset) so each item's name is only its own row.
     Mounting again on the same element replaces its handlers. Returns { setProgress(id, value, status), roll(id), select(id) }. */
  var GSTATUS = { not: ['Not started', ''], on: ['On track', 'success'], risk: ['At risk', 'warning'], off: ['Off track', 'danger'], done: ['Completed', 'info'] };
  function NayaGoals(el, cfg) {
    var focusId = null, base = el.id || 'goals';
    var roll = function (g) { return g.children && g.children.length ? Math.round(g.children.reduce(function (a, c) { return a + roll(c); }, 0) / g.children.length) : (g.progress || 0); };
    function walk(list, level, parent, hidden, out) {
      list.forEach(function (g, i) {
        if (g.id == null) g.id = 'g' + out.length; if (g.open == null) g.open = level === 1;
        out.push({ g: g, level: level, pos: i + 1, size: list.length, parent: parent, hidden: hidden });
        if (g.children && g.children.length) walk(g.children, level + 1, g, hidden || !g.open, out);
      });
      return out;
    }
    function row(x) {
      var g = x.g, kids = g.children || [], p = roll(g), st = GSTATUS[g.status] || GSTATUS.not;
      var sub = g.owner + (g.kind ? ' · ' + g.kind : ''), pl = kids.length ? 'Average of ' + kids.length + (kids.length === 1 ? ' goal' : ' goals') : 'Progress';
      return '<li role="treeitem" id="' + base + '-' + esc(g.id) + '" data-g="' + esc(g.id) + '"' + (x.parent ? ' data-parent="' + esc(x.parent.id) + '"' : '') + (cfg.selected != null ? ' aria-selected="' + (String(cfg.selected) === String(g.id)) + '"' : '') + ' tabindex="-1" aria-level="' + x.level + '" aria-setsize="' + x.size + '" aria-posinset="' + x.pos + '"' +
        (kids.length ? ' aria-expanded="' + !!g.open + '"' : '') + (x.hidden ? ' hidden' : '') +
        '>' +
        '<div class="n-goal" style="--lvl:' + (x.level - 1) + '">' +
          '<span class="n-goal__toggle" aria-hidden="true">' + (kids.length ? icon('chev-d', 'ic--sm') : '') + '</span>' +
          '<span class="n-goal__main"><span class="n-avatar" aria-hidden="true"' + (x.level > 1 ? ' data-tint="' + ((x.level % 3) + 1) + '"' : '') + '>' + esc(initials(g.owner)) + '</span><span><b>' + esc(g.title) + '</b><small>' + esc(sub) + '</small></span></span><span class="sr">, </span>' +
          '<span class="n-badge' + (st[1] ? ' n-badge--' + st[1] : '') + '">' + st[0] + '</span><span class="sr">, </span>' +
          '<span class="n-progress"><span class="n-progress__top"><span>' + pl + '</span><b>' + p + '%</b></span><span class="n-bar' + (st[1] === 'danger' ? ' n-bar--danger' : st[1] === 'info' ? ' n-bar--success' : '') + '"><i style="width:' + p + '%"></i></span></span>' +
        '</div></li>';
    }
    function find(list, id) { for (var i = 0; i < list.length; i++) { if (String(list[i].id) === String(id)) return list[i]; var r = find(list[i].children || [], id); if (r) return r; } return null; }
    function draw(refocus) {
      if (!cfg.goals || !cfg.goals.length) { el.innerHTML = '<div class="n-empty n-empty--plate"><p><b>No goals yet for this cycle.</b></p></div>'; return; }
      el.innerHTML = '<ul role="tree" aria-label="' + esc(cfg.label) + '">' + walk(cfg.goals, 1, null, false, []).map(row).join('') + '</ul>';
      var f = focusId && $('[data-g="' + focusId + '"]:not([hidden])', el); f = f || $('[role="treeitem"]', el); if (!f) return; f.tabIndex = 0;
      if (refocus) f.focus();
    }
    var visible = function () { return $$('[role="treeitem"]:not([hidden])', el); };
    function focusItem(li) { $$('[role="treeitem"]', el).forEach(function (x) { x.tabIndex = -1; }); li.tabIndex = 0; li.focus(); focusId = li.getAttribute('data-g'); }
    function toggle(li, v) {
      if (!li.hasAttribute('aria-expanded')) return; var g = find(cfg.goals, li.getAttribute('data-g')), was = !!g.open; g.open = v == null ? !g.open : v; focusId = g.id; draw(true);
      if (!!g.open !== was) { if (cfg.onToggle) cfg.onToggle(g, !!g.open); fire(el, 'n-goal-toggle', { goal: g, id: g.id, open: !!g.open }); }
    }
    function select(li) {
      var g = find(cfg.goals, li.getAttribute('data-g')); if (!g) return;
      if (cfg.selected != null) { cfg.selected = g.id; $$('[role="treeitem"]', el).forEach(function (x) { x.setAttribute('aria-selected', String(x === li)); }); }
      if (cfg.onSelect) cfg.onSelect(g); fire(el, 'n-goal-select', { goal: g, id: g.id });
    }
    on(el, 'goals', 'click', function (e) { var r = e.target.closest('.n-goal'); if (!r) return; var li = r.parentNode; focusId = li.getAttribute('data-g'); if (li.hasAttribute('aria-expanded')) toggle(li); else { focusItem(li); select(li); } });
    on(el, 'goals', 'keydown', function (e) {
      var li = e.target.closest('[role="treeitem"]'); if (!li || li !== e.target) return;
      var vis = visible(), i = vis.indexOf(li), exp = li.getAttribute('aria-expanded');
      if (e.key === 'ArrowDown' && i < vis.length - 1) { e.preventDefault(); focusItem(vis[i + 1]); }
      else if (e.key === 'ArrowUp' && i > 0) { e.preventDefault(); focusItem(vis[i - 1]); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); if (exp === 'false') toggle(li, true); else if (exp === 'true') focusItem(vis[i + 1]); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); if (exp === 'true') toggle(li, false); else { var p = li.getAttribute('data-parent'); if (p) focusItem($('[data-g="' + p + '"]', el)); } }
      else if (e.key === 'Home') { e.preventDefault(); focusItem(vis[0]); }
      else if (e.key === 'End') { e.preventDefault(); focusItem(vis[vis.length - 1]); }
      else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); if (exp) toggle(li); else select(li); }
    });
    draw();
    return { setProgress: function (id, v, status) { var g = find(cfg.goals, id); if (!g) return; g.progress = v; if (status) g.status = status; draw(el.contains(document.activeElement)); }, roll: function (id) { return roll(find(cfg.goals, id)); },
      select: function (id) { cfg.selected = id; focusId = id; draw(el.contains(document.activeElement)); } };
  }

  /* ---------- 6. 1:1 agenda and action items ----------
     cfg: label, today 'YYYY-MM-DD', me, people [names], items [{ id, text, owner, due 'YYYY-MM-DD', done }],
          removable (true: each row gets a Remove button; a removed item can be put back from the toast's Undo).
     cfg.items is changed in place (ticks, adds, moves, removals), so items kept in the page's data survive a re-render.
     Callbacks, each after the change: onToggle(item, done), onAdd(item), onMove(item, from, to), onRemove(item, index),
          onRestore(item, index), and onChange(items, change) for all of them, change { type 'toggle'|'add'|'move'|'remove'|'restore', item, from, to, index }.
          The same change also fires as bubbling 'n-checklist-change' {items, change} on el.
     Reorder by drag (grip) or by Move up / Move down buttons; every change is announced. Mounting again on the same element replaces its handlers. */
  function NayaChecklist(el, cfg) {
    var base = el.id || nid('cl'), items = cfg.items, n = 0, live, dragId = null;
    function changed(ch) {
      var cb = { toggle: ['onToggle', [ch.item, ch.item.done]], add: ['onAdd', [ch.item]], move: ['onMove', [ch.item, ch.from, ch.to]], remove: ['onRemove', [ch.item, ch.index]], restore: ['onRestore', [ch.item, ch.index]] }[ch.type];
      if (cb && cfg[cb[0]]) cfg[cb[0]].apply(null, cb[1]);
      if (cfg.onChange) cfg.onChange(items.slice(), ch);
      fire(el, 'n-checklist-change', { items: items.slice(), change: ch });
    }
    items.forEach(function (it) { if (it.id == null) { n++; it.id = base + '-i' + n; } });
    var fmt = function (d) { var p = d.split('-'); return +p[2] + ' ' + MON[+p[1] - 1]; };
    var say = function (m) { live.textContent = ''; setTimeout(function () { live.textContent = m; }, 30); };
    function row(it, i) {
      var over = it.due && !it.done && it.due < cfg.today, today = it.due && !it.done && it.due === cfg.today, p = it.due ? it.due.split('-') : null, first = i === 0, last = i === items.length - 1;
      return '<li class="n-checklist__item' + (it.done ? ' is-done' : '') + '" data-id="' + esc(it.id) + '">' +
        '<span class="n-checklist__grip" aria-hidden="true" title="Drag to reorder">' + icon('grip', 'ic--sm') + '</span>' +
        '<label class="n-check"><input type="checkbox" data-cl-done' + (it.done ? ' checked' : '') + '><span>' + esc(it.text) + '</span></label>' +
        '<span class="n-checklist__who"><span class="n-avatar n-avatar--sm" data-tint="1" aria-hidden="true">' + esc(initials(it.owner)) + '</span><span><span class="sr">Owner: </span>' + esc(it.owner === cfg.me ? 'You' : it.owner) + '</span></span>' +
        '<span class="n-checklist__due">' + (p ? '<span class="sr">Due </span><time class="n-date__tile" datetime="' + esc(it.due) + '"><span class="n-date__day">' + +p[2] + '</span><span class="n-date__mon">' + MON[+p[1] - 1] + '</span></time>' : '<span class="n-muted">No due date</span>') +
          (over ? '<span class="n-badge n-badge--danger">Overdue</span>' : today ? '<span class="n-badge n-badge--warning">Due today</span>' : '') + '</span>' +
        '<span class="n-checklist__move"><button type="button" class="n-btn n-btn--ghost n-btn--icon" data-cl-move="-1" aria-label="Move up: ' + esc(it.text) + '"' + (first ? ' disabled' : '') + '>' + icon('chev') + '</button>' +
          '<button type="button" class="n-btn n-btn--ghost n-btn--icon" data-cl-move="1" aria-label="Move down: ' + esc(it.text) + '"' + (last ? ' disabled' : '') + '>' + icon('chev-d') + '</button>' +
          (cfg.removable ? '<button type="button" class="n-btn n-btn--ghost n-btn--icon" data-cl-rm aria-label="Remove: ' + esc(it.text) + '">' + icon('x') + '</button>' : '') + '</span></li>';
    }
    function draw(focus) {
      var done = items.filter(function (x) { return x.done; }).length;
      $('.n-checklist__count', el).textContent = done + ' of ' + items.length + ' done';
      $('.n-checklist__list', el).innerHTML = items.length ? items.map(row).join('') : '<li class="n-checklist__empty">No action items yet. Add the first one below.</li>';
      if (focus) { var f = $(focus, el); if (f) f.focus(); }
    }
    var hid = base + '-h';
    el.innerHTML = '<div class="n-checklist__head"><h3 id="' + hid + '">' + esc(cfg.label) + '</h3><span class="n-checklist__count n-count"></span></div>' +
      '<ul class="n-checklist__list" aria-labelledby="' + hid + '"></ul>' +
      '<form class="n-checklist__add" novalidate><div class="n-field"><label class="n-label" for="' + base + '-t">Add an action item</label><input class="n-input" id="' + base + '-t" autocomplete="off" placeholder="What needs doing?"><span class="n-error" id="' + base + '-e" hidden>' + icon('alert', 'ic--sm') + 'Write what needs doing first.</span></div>' +
      '<div class="n-field"><label class="n-label" for="' + base + '-o">Owner</label><div class="n-select"><select id="' + base + '-o">' + cfg.people.map(function (p) { return '<option' + (p === cfg.me ? ' selected' : '') + '>' + esc(p) + '</option>'; }).join('') + '</select>' + icon('chev-d', 'ic--sm') + '</div></div>' +
      '<div class="n-field"><label class="n-label" for="' + base + '-d">Due</label><input class="n-input" type="date" id="' + base + '-d"></div>' +
      '<button type="submit" class="n-btn n-btn--secondary">' + icon('plus', 'ic--sm') + 'Add item</button></form><p class="sr" aria-live="polite"></p>';
    live = $('p.sr', el);
    function move(id, d, viaKeys) {
      var i = items.map(function (x) { return x.id; }).indexOf(id), j = i + d; if (i < 0 || j < 0 || j >= items.length) return;
      var it = items.splice(i, 1)[0]; items.splice(j, 0, it);
      var sel = '[data-id="' + id + '"] [data-cl-move="' + d + '"]', other = '[data-id="' + id + '"] [data-cl-move="' + (-d) + '"]';
      draw(viaKeys ? ((d < 0 ? j > 0 : j < items.length - 1) ? sel : other) : null);
      say('Moved "' + it.text + '" to position ' + (j + 1) + ' of ' + items.length + '.');
      changed({ type: 'move', item: it, from: i, to: j });
    }
    function remove(id) {
      var i = items.map(function (x) { return x.id; }).indexOf(id); if (i < 0) return; var it = items.splice(i, 1)[0];
      var next = items[Math.min(i, items.length - 1)];
      draw(next ? '[data-id="' + next.id + '"] [data-cl-done]' : '#' + base + '-t'); say('Removed "' + it.text + '".');
      changed({ type: 'remove', item: it, index: i });
      toast('Removed "' + it.text + '"', 'Undo', function () {
        if (!el.isConnected || items.indexOf(it) > -1) return; var at = Math.min(i, items.length); items.splice(at, 0, it);
        draw('[data-id="' + it.id + '"] [data-cl-done]'); say('Put back "' + it.text + '".'); changed({ type: 'restore', item: it, index: at });
      });
    }
    on(el, 'cl', 'click', function (e) {
      var rm = e.target.closest('[data-cl-rm]'); if (rm) { remove(rm.closest('[data-id]').getAttribute('data-id')); return; }
      var b = e.target.closest('[data-cl-move]'); if (!b) return; move(b.closest('[data-id]').getAttribute('data-id'), +b.getAttribute('data-cl-move'), true);
    });
    on(el, 'cl', 'change', function (e) {
      if (!e.target.hasAttribute('data-cl-done')) return; var id = e.target.closest('[data-id]').getAttribute('data-id'), it = items.filter(function (x) { return x.id === id; })[0];
      it.done = e.target.checked; draw('[data-id="' + id + '"] [data-cl-done]'); say((it.done ? 'Marked done: ' : 'Marked not done: ') + it.text);
      changed({ type: 'toggle', item: it });
    });
    $('form', el).addEventListener('submit', function (e) {
      e.preventDefault(); var t = $('#' + base + '-t'), err = $('#' + base + '-e'), v = t.value.trim();
      if (!v) { t.setAttribute('aria-invalid', 'true'); t.setAttribute('aria-describedby', base + '-e'); err.hidden = false; t.focus(); return; }
      t.removeAttribute('aria-invalid'); t.removeAttribute('aria-describedby'); err.hidden = true;
      n++; var it = { id: base + '-i' + n + 'x', text: v, owner: $('#' + base + '-o').value, due: $('#' + base + '-d').value || '', done: false };
      items.push(it); t.value = ''; draw(); t.focus();
      say('Added "' + v + '" for ' + (it.owner === cfg.me ? 'you' : it.owner) + (it.due ? ', due ' + fmt(it.due) : '') + '. Item ' + items.length + ' of ' + items.length + '.');
      changed({ type: 'add', item: it, index: items.length - 1 });
    });
    /* drag: only from the grip; keyboard and touch use the Move buttons */
    on(el, 'cl', 'pointerdown', function (e) { var g = e.target.closest('.n-checklist__grip'); if (g) g.parentNode.draggable = true; });
    var undrag = function () { $$('[data-id]', el).forEach(function (x) { x.draggable = false; }); };
    on(el, 'cl', 'pointerup', undrag);
    on(el, 'cl', 'pointercancel', function () { setTimeout(function () { if (!dragId) undrag(); }, 60); }); /* a started drag also cancels the pointer; dragend cleans up then */
    on(el, 'cl', 'dragstart', function (e) { var li = e.target.closest && e.target.closest('[data-id]'); if (!li) return; dragId = li.getAttribute('data-id'); li.classList.add('is-dragging'); e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', dragId); });
    on(el, 'cl', 'dragover', function (e) { if (!dragId) return; var li = e.target.closest('[data-id]'); if (!li) return; e.preventDefault(); $$('.is-over', el).forEach(function (x) { x.classList.remove('is-over'); }); li.classList.add('is-over'); });
    on(el, 'cl', 'drop', function (e) {
      if (!dragId) return; var li = e.target.closest('[data-id]'); e.preventDefault(); if (!li) return;
      var ids = items.map(function (x) { return x.id; }), from = ids.indexOf(dragId), to = ids.indexOf(li.getAttribute('data-id'));
      if (from > -1 && to > -1 && from !== to) { var it = items.splice(from, 1)[0]; items.splice(to, 0, it); draw(); say('Moved "' + it.text + '" to position ' + (to + 1) + ' of ' + items.length + '.'); changed({ type: 'move', item: it, from: from, to: to }); }
    });
    on(el, 'cl', 'dragend', function () { dragId = null; $$('[data-id]', el).forEach(function (x) { x.draggable = false; x.classList.remove('is-dragging', 'is-over'); }); });
    draw();
    return { items: function () { return items.slice(); }, move: move, remove: remove };
  }

  /* ---------- 7. file viewer shell ----------
     Markup: figure.n-viewer[data-state][data-file] > .n-viewer__bar (file, tools: pages, zoom, download.n-viewer__dl) + .n-viewer__stage (.n-viewer__sheet ...)
     States: ready | loading | error | unsupported. Returns { setState(state) }.
     NayaViewer(el, cfg) cfg (optional; a later call updates it): page, zoom (index into 50, 75, 100, 125, 150, 200%, default 2) to restore a re-mount,
       onRetry(done): the page loads the file again and calls done(true) when it opened or done(false) when it failed (default: a 0.9 s demo),
       onPage(page) (0-based), onZoom(percent), onDownload(file). Each also fires bubbling 'n-viewer-retry' | 'n-viewer-page' {page} |
       'n-viewer-zoom' {zoom} | 'n-viewer-download' {file}. */
  var ZOOMS = [0.5, 0.75, 1, 1.25, 1.5, 2];
  function NayaViewer(el, cfg) {
    if (el._nViewer) { if (cfg) el._nViewer.configure(cfg); return el._nViewer; }
    cfg = cfg || {};
    var stage = $('.n-viewer__stage', el), file = el.getAttribute('data-file') || 'this file', ext = (file.split('.').pop() || '').toLowerCase();
    var pageOut = $('[data-vw-page]', el), zoomOut = $('[data-vw-zoom]', el), live = $('[data-vw-live]', el), z = cfg.zoom != null ? Math.max(0, Math.min(ZOOMS.length - 1, cfg.zoom)) : 2, page = 0;
    var content = stage.innerHTML, dl = $('.n-viewer__dl', el);
    var sheets = function () { return $$('.n-viewer__sheet', stage); };
    var dlBtn = function () { return '<button type="button" class="n-btn n-btn--primary" data-toast="Downloaded ' + esc(file) + '">' + icon('download', 'ic--sm') + 'Download file</button>'; };
    function syncTools() {
      var all = sheets(); if (pageOut) pageOut.textContent = 'Page ' + (all.length ? page + 1 : 0) + ' of ' + all.length;
      if (zoomOut) zoomOut.textContent = Math.round(ZOOMS[z] * 100) + '%';
      var set = function (k, off) { var b = $('[data-vw="' + k + '"]', el); if (b) b.disabled = off; };
      set('prev', page <= 0); set('next', page >= all.length - 1); set('out', z <= 0); set('in', z >= ZOOMS.length - 1);
    }
    function setState(state) {
      el.setAttribute('data-state', state); stage.removeAttribute('aria-busy');
      if (state === 'ready') { stage.innerHTML = content; page = 0; stage.style.setProperty('--zoom', ZOOMS[z]); syncTools(); return; }
      if (state === 'loading') { stage.setAttribute('aria-busy', 'true'); stage.innerHTML = '<div class="n-viewer__skel" aria-hidden="true"><span class="n-skel" style="width:46%;height:1.25rem"></span><span class="n-skel" style="width:30%"></span><span class="n-skel"></span><span class="n-skel" style="width:92%"></span><span class="n-skel" style="width:80%"></span><span class="n-skel" style="width:88%"></span></div><p class="sr">Opening ' + esc(file) + '</p>'; return; }
      var msg = state === 'error'
        ? '<b>Couldn’t open this file. Download it instead.</b><p>' + esc(file) + ' may be damaged or still uploading. The download is the original file.</p>' + dlBtn() + '<button type="button" class="n-btn n-btn--secondary" data-vw="retry">Try again</button>'
        : '<b>Naya can’t show .' + esc(ext) + ' files here.</b><p>Download it to open it on your device. PDF, Word and image files open in this viewer.</p>' + dlBtn();
      stage.innerHTML = '<div class="n-viewer__state">' + icon(state === 'error' ? 'alert' : 'file') + msg + '</div>';
    }
    el.addEventListener('click', function (e) {
      var b = e.target.closest('[data-vw]'); if (!b) return; var k = b.getAttribute('data-vw'), all = sheets();
      if (k === 'in' || k === 'out') { z = Math.max(0, Math.min(ZOOMS.length - 1, z + (k === 'in' ? 1 : -1))); stage.style.setProperty('--zoom', ZOOMS[z]); syncTools(); if (live) live.textContent = 'Zoom ' + Math.round(ZOOMS[z] * 100) + '%'; if (b.disabled) $('[data-vw="' + (k === 'in' ? 'out' : 'in') + '"]', el).focus(); var zp = Math.round(ZOOMS[z] * 100); if (cfg.onZoom) cfg.onZoom(zp); fire(el, 'n-viewer-zoom', { zoom: zp, index: z }); }
      else if (k === 'prev' || k === 'next') { page = Math.max(0, Math.min(all.length - 1, page + (k === 'next' ? 1 : -1))); stage.scrollTop = all[page].offsetTop - stage.offsetTop - 16; syncTools(); if (live) live.textContent = 'Page ' + (page + 1) + ' of ' + all.length; if (b.disabled) $('[data-vw="' + (k === 'next' ? 'prev' : 'next') + '"]', el).focus(); pageOut2(); }
      else if (k === 'retry') {
        setState('loading'); if (live) live.textContent = 'Trying again'; fire(el, 'n-viewer-retry', {});
        var done = function (ok) { if (ok == null) ok = !!content.trim(); setState(ok ? 'ready' : 'error'); if (live) live.textContent = ok ? 'Opened ' + file : 'Still couldn’t open ' + file + '. Download it instead.'; var f = $('.n-viewer__state .n-btn', el) || stage; f.focus(); };
        if (cfg.onRetry) cfg.onRetry(done); else setTimeout(function () { done(); }, 900);
      }
    });
    var lastPage = -1;
    function pageOut2() { if (page === lastPage) return; lastPage = page; if (cfg.onPage) cfg.onPage(page); fire(el, 'n-viewer-page', { page: page }); }
    stage.addEventListener('scroll', function () {
      var all = sheets(), top = stage.scrollTop + stage.offsetTop + 40, p = 0;
      all.forEach(function (s, i) { if (s.offsetTop <= top) p = i; });
      if (p !== page) { page = p; syncTools(); pageOut2(); }
    });
    el.addEventListener('click', function (e) { var d = e.target.closest('.n-viewer__dl, [data-toast^="Downloaded"]'); if (!d) return; if (cfg.onDownload) cfg.onDownload(file); fire(el, 'n-viewer-download', { file: file }); });
    if (dl && !dl.hasAttribute('data-toast')) dl.setAttribute('data-toast', 'Downloaded ' + file);
    setState(el.getAttribute('data-state') || 'ready');
    function goPage(p) { var all = sheets(); if (!all.length) return; page = Math.max(0, Math.min(all.length - 1, p)); lastPage = page; stage.scrollTop = all[page].offsetTop - stage.offsetTop - 16; syncTools(); }
    if (cfg.page) goPage(cfg.page);
    el._nViewer = { setState: setState, page: function () { return page; }, zoom: function () { return Math.round(ZOOMS[z] * 100); },
      configure: function (c) { cfg = c || {}; if (c && c.zoom != null) { z = Math.max(0, Math.min(ZOOMS.length - 1, c.zoom)); stage.style.setProperty('--zoom', ZOOMS[z]); syncTools(); } if (c && c.page != null) goPage(c.page); } };
    return el._nViewer;
  }

  /* ---------- 8. record comments with @mentions ----------
     cfg: label, me, now (time shown on new comments), people [{ name, sub }], comments [{ id, author, time, text, mine, edited }], empty, placeholder,
          draft (text already in the new-comment box, so a re-mount keeps it) + onDraft(text) on every keystroke.
     cfg.comments is changed in place. Callbacks, each after the change: onAdd(comment, mentions), onEdit(comment, previousText),
          onDelete(comment, index), onRestore(comment, index) (Undo in the toast), and onChange(comments, change) for all of them,
          change { type 'add'|'edit'|'delete'|'restore', comment, index, previous, mentions }; also bubbling 'n-comments-change' {comments, change}. */
  /* pure: every @Name in text, one pass, longest name first, on word boundaries -> [{ name, at }] (at = index of the @).
     "@Ravi Kumar" is one mention of "Ravi Kumar", never also of "Ravi". */
  function mentionScan(text, names) {
    var sorted = (names || []).filter(Boolean).slice().sort(function (a, b) { return b.length - a.length; }), out = [], m;
    if (!sorted.length) return out;
    var re = new RegExp('(^|[^A-Za-z0-9_@])@(' + sorted.map(function (n) { return String(n).replace(/[.*+?^${}()|[\]\\\/-]/g, '\\$&'); }).join('|') + ')(?![A-Za-z0-9_])', 'g');
    text = String(text == null ? '' : text);
    while ((m = re.exec(text))) out.push({ name: m[2], at: m.index + m[1].length });
    return out;
  }
  function NayaComments(el, cfg) {
    var base = el.id || nid('cm'), list = cfg.comments, people = cfg.people || [], k = 0, act = -1, hits = [], lastHits = -1;
    list.forEach(function (c) { if (c.id == null) { k++; c.id = base + '-c' + k; } });
    var names = people.map(function (p) { return p.name; });
    function rich(text) {
      text = String(text == null ? '' : text); var out = '', last = 0;
      mentionScan(text, names).forEach(function (m) { out += esc(text.slice(last, m.at)) + '<span class="n-mention">@' + esc(m.name) + '</span>'; last = m.at + 1 + m.name.length; });
      return out + esc(text.slice(last));
    }
    function item(c) {
      return '<li data-c="' + esc(c.id) + '"><span class="n-avatar" ' + (c.mine ? '' : 'data-tint="1" ') + 'aria-hidden="true">' + esc(initials(c.author)) + '</span><div>' +
        '<p class="n-comment__meta"><b>' + esc(c.author + (c.mine ? ' (you)' : '')) + '</b><time>' + esc(c.time) + '</time>' + (c.edited ? '<span>· edited</span>' : '') + '</p>' +
        '<p class="n-comment__text">' + rich(c.text) + '</p>' +
        (c.mine ? '<div class="n-comment__acts"><button type="button" class="n-btn n-btn--ghost n-btn--sm" data-cm="edit">' + icon('edit', 'ic--sm') + 'Edit<span class="sr"> your comment from ' + esc(c.time) + '</span></button><button type="button" class="n-btn n-btn--ghost n-btn--sm" data-cm="delete">Delete<span class="sr"> your comment from ' + esc(c.time) + '</span></button></div>' : '') +
        '</div></li>';
    }
    var hid = base + '-h', tid = base + '-t', lid = base + '-l';
    el.classList.add('n-thread', 'n-comments');
    el.innerHTML = '<h3 class="n-section-title" id="' + hid + '"></h3><div data-cm-list></div>' +
      '<form class="n-comments__new" novalidate><label class="n-label" for="' + tid + '">Add a comment</label>' +
      '<textarea class="n-textarea" id="' + tid + '" aria-describedby="' + base + '-hint" aria-controls="' + lid + '" placeholder="' + esc(cfg.placeholder || 'Write a comment. Type @ to mention someone.') + '"></textarea>' +
      '<ul class="n-listbox" role="listbox" id="' + lid + '" aria-label="People you can mention" hidden></ul>' +
      '<span class="n-error" id="' + base + '-e" hidden>' + icon('alert', 'ic--sm') + 'Write a comment first.</span>' +
      '<div class="n-form-foot"><span class="n-hint" id="' + base + '-hint">Type @ and a name to mention someone. They get a notification.</span><button type="submit" class="n-btn n-btn--secondary">Post comment</button></div>' +
      '<p class="sr" aria-live="polite" data-cm-live></p></form>';
    var ta = $('#' + tid), lb = $('#' + lid), live = $('[data-cm-live]', el), wrap = $('[data-cm-list]', el);
    var say = function (m) { live.textContent = ''; setTimeout(function () { live.textContent = m; }, 30); };
    if (cfg.draft) ta.value = cfg.draft;
    function changed(ch) {
      var cb = { add: ['onAdd', [ch.comment, ch.mentions]], edit: ['onEdit', [ch.comment, ch.previous]], 'delete': ['onDelete', [ch.comment, ch.index]], restore: ['onRestore', [ch.comment, ch.index]] }[ch.type];
      if (cb && cfg[cb[0]]) cfg[cb[0]].apply(null, cb[1]);
      if (cfg.onChange) cfg.onChange(list.slice(), ch);
      fire(el, 'n-comments-change', { comments: list.slice(), change: ch });
    }
    var draftOut = function () { cfg.draft = ta.value; if (cfg.onDraft) cfg.onDraft(ta.value); };
    function draw(focus) {
      $('#' + hid, el).textContent = (cfg.label || 'Comments') + (list.length ? ' · ' + list.length : '');
      wrap.innerHTML = list.length ? '<ol class="n-comments__list" aria-labelledby="' + hid + '">' + list.map(item).join('') + '</ol>'
        : '<div class="n-empty n-empty--plate"><p><b>No comments yet</b></p><p>' + esc(cfg.empty || 'Ask a question or leave a note for the hiring team. Only people on this requisition see comments.') + '</p></div>';
      if (focus) { var f = $(focus, el); if (f) f.focus(); }
    }
    /* mention popup */
    function token() { var before = ta.value.slice(0, ta.selectionStart), m = /(^|\s)@([A-Za-z]*)$/.exec(before); return m ? { q: m[2], start: before.length - m[2].length - 1 } : null; }
    function closeList() { lb.hidden = true; act = -1; ta.setAttribute('aria-activedescendant', ''); lastHits = -1; }
    function showList() {
      var t = token(); if (!t) { closeList(); return; }
      var q = t.q.toLowerCase(); hits = people.filter(function (p) { return p.name.toLowerCase().split(' ').some(function (w) { return w.indexOf(q) === 0; }) || p.name.toLowerCase().indexOf(q) === 0; }).slice(0, 6);
      if (!hits.length) { lb.innerHTML = '<li role="option" aria-disabled="true" aria-selected="false"><span class="n-muted">No one on this requisition matches.</span></li>'; lb.hidden = false; act = -1; if (lastHits !== 0) say('No one matches.'); lastHits = 0; return; }
      act = Math.max(0, Math.min(act, hits.length - 1));
      lb.innerHTML = hits.map(function (p, i) { return '<li role="option" id="' + lid + '-' + i + '" data-i="' + i + '" aria-selected="' + (i === act) + '" class="' + (i === act ? 'is-active' : '') + '"><span class="n-avatar n-avatar--sm" data-tint="1" aria-hidden="true">' + esc(initials(p.name)) + '</span><span>' + esc(p.name) + '<small>' + esc(p.sub || '') + '</small></span></li>'; }).join('');
      lb.hidden = false; ta.setAttribute('aria-activedescendant', lid + '-' + act);
      if (hits.length !== lastHits) say(hits.length + (hits.length === 1 ? ' person matches' : ' people match') + '. Use up and down, then Enter to mention.');
      lastHits = hits.length;
    }
    function insert(i) {
      var p = hits[i], t = token(); if (!p || !t) return;
      var v = ta.value, after = v.slice(ta.selectionStart), ins = '@' + p.name + ' ';
      ta.value = v.slice(0, t.start) + ins + after; var pos = t.start + ins.length; ta.setSelectionRange(pos, pos); closeList(); say('Mentioned ' + p.name + '.');
    }
    ta.addEventListener('input', function () { draftOut(); act = 0; showList(); if (ta.value.trim()) { ta.removeAttribute('aria-invalid'); $('#' + base + '-e').hidden = true; } });
    ta.addEventListener('keydown', function (e) {
      if (lb.hidden || !hits.length) { if (e.key === 'Escape' && !lb.hidden) { e.stopPropagation(); closeList(); } return; }
      if (e.key === 'ArrowDown') { e.preventDefault(); act = Math.min(act + 1, hits.length - 1); showList(); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); act = Math.max(act - 1, 0); showList(); }
      else if (e.key === 'Enter' || e.key === 'Tab') { e.preventDefault(); insert(act); }
      else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closeList(); }
    });
    ta.addEventListener('blur', function () { setTimeout(closeList, 150); });
    lb.addEventListener('mousedown', function (e) { var li = e.target.closest('[data-i]'); if (li) { e.preventDefault(); insert(+li.getAttribute('data-i')); } });
    $('form', el).addEventListener('submit', function (e) {
      e.preventDefault(); var v = ta.value.trim();
      if (!v) { ta.setAttribute('aria-invalid', 'true'); ta.setAttribute('aria-describedby', base + '-e ' + base + '-hint'); $('#' + base + '-e').hidden = false; ta.focus(); return; }
      ta.setAttribute('aria-describedby', base + '-hint');
      k++; var c = { id: base + '-c' + k + 'n', author: cfg.me, time: cfg.now || 'Just now', text: v, mine: true };
      list.push(c); ta.value = ''; draw(); ta.focus();
      var who = []; mentionScan(v, names).forEach(function (m) { if (who.indexOf(m.name) < 0) who.push(m.name); });
      say('Comment posted.' + (who.length ? ' ' + who.join(' and ') + (who.length === 1 ? ' gets' : ' get') + ' a notification.' : ''));
      draftOut(); changed({ type: 'add', comment: c, index: list.length - 1, mentions: who });
    });
    wrap.addEventListener('click', function (e) {
      var b = e.target.closest('[data-cm]'); if (!b) return; var li = b.closest('[data-c]'), id = li.getAttribute('data-c'), i = list.map(function (c) { return c.id; }).indexOf(id), c = list[i], a = b.getAttribute('data-cm');
      if (a === 'delete') {
        list.splice(i, 1); draw(); ta.focus(); changed({ type: 'delete', comment: c, index: i });
        toast('Comment deleted', 'Undo', function () { if (list.indexOf(c) > -1) return; var at = Math.min(i, list.length); list.splice(at, 0, c); draw('[data-c="' + id + '"] [data-cm="edit"]'); say('Comment restored.'); changed({ type: 'restore', comment: c, index: at }); });
      } else if (a === 'edit') {
        var eid = id + '-edit', txt = $('.n-comment__text', li);
        txt.outerHTML = '<div class="n-comment__edit"><label class="sr" for="' + eid + '">Edit your comment</label><textarea class="n-textarea" id="' + eid + '">' + esc(c.text) + '</textarea><div class="n-form-foot"><button type="button" class="n-btn n-btn--ghost" data-cm="cancel">Cancel</button><button type="button" class="n-btn n-btn--primary" data-cm="save">Save changes</button></div></div>';
        $('.n-comment__acts', li).hidden = true; var t = $('#' + eid); t.focus(); t.setSelectionRange(t.value.length, t.value.length);
      } else if (a === 'cancel') { draw('[data-c="' + id + '"] [data-cm="edit"]'); }
      else if (a === 'save') { var nv = $('textarea', li).value.trim(), was = c.text, ed = nv && nv !== c.text; if (ed) { c.text = nv; c.edited = true; say('Comment updated.'); } draw('[data-c="' + id + '"] [data-cm="edit"]'); if (ed) changed({ type: 'edit', comment: c, index: i, previous: was }); }
    });
    draw();
    return { comments: function () { return list.slice(); } };
  }

  /* ---------- wiring ---------- */
  function parts(root) {
    root = root || document;
    $$('.n-compare--text', root).forEach(compareText);
    $$('.n-dockwrap', root).forEach(dock);
    $$('.n-slider', root).forEach(slider);
    $$('.n-viewer', root).forEach(function (v) { NayaViewer(v); });
    $$('.n-combo--multi[data-options]', root).forEach(function (m) { multi(m); });
    esign(root);
  }
  var UI = window.NayaUI || (window.NayaUI = {});
  var baseInit = UI.init;
  /* NayaUI.init also wires these parts (the base init skips .n-combo--multi) */
  UI.init = function (root) { if (baseInit) baseInit(root); parts(root); };
  UI.multi = multi; UI.compareText = compareText; UI.dock = dock; UI.slider = slider; UI.esign = esign; UI.esignBlock = esignBlock;
  var C = window.NayaChart || (window.NayaChart = {});
  C.dist = dist; C.funnel = funnel; C.stack = stack;
  window.NayaGoals = NayaGoals;
  window.NayaChecklist = NayaChecklist;
  window.NayaViewer = NayaViewer;
  NayaComments.mentions = mentionScan;
  window.NayaComments = NayaComments;
})();

/* =====================================================================
   PERFORMANCE AND RECRUITING PARTS (L3, 3 Dec 2026) · append to components.js
   NayaRating.init(root)            wires "Not applicable" and error clearing on n-rating;
   NayaRating.validate(fieldset)    shows the error when nothing is picked.
   NayaEditor(el, cfg)              rich text editor; NayaEditor.sanitize(html).
   NayaBoard(el, cfg)               kanban board: pointer drag, keyboard move, Move to menu;
                                    NayaBoard.place(columns, id, toCol, index) pure move.
   NayaNineBox(el, cfg)             9-box grid with the same move model and a list view.
   NayaTimeGrid(el, cfg)            day and week time grid, slot picker;
                                    NayaTimeGrid.range(date, start, end), NayaTimeGrid.lanes(events).
   ES5, no dependencies. Safe to load without a DOM (pure helpers are testable in node:vm).
   ===================================================================== */
(function () {
  'use strict';
  var W = window, hasDoc = typeof document !== 'undefined';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var esc = function (v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var icon = function (n, cls) { return '<svg class="ic ' + (cls || '') + '" aria-hidden="true"><use href="#ni-' + n + '"/></svg>'; };
  var initials = function (name) { return String(name).split(' ').map(function (p) { return p.charAt(0); }).slice(0, 2).join(''); };
  var toast = function (m) { if (W.NayaUI && W.NayaUI.toast) W.NayaUI.toast(m); };
  var seq = 0;
  /* registry: one shared document or window listener for many components; entries whose element left the page are dropped */
  function registry() {
    var list = [];
    function prune() { list = list.filter(function (x) { if (x.el.isConnected) { x.seen = true; return true; } return !x.seen; }); }
    return { add: function (el, fn) { prune(); list = list.filter(function (x) { return x.el !== el; }); list.push({ el: el, fn: fn, seen: !!el.isConnected }); }, each: function (a, b) { prune(); list.slice().forEach(function (x) { x.fn(a, b); }); }, size: function () { prune(); return list.length; } };
  }
  var selReg = registry(), dragReg = registry(), phoneReg = registry();
  /* on: one handler per element, part and event type, so a second mount on the same element replaces the first one's */
  function on(el, part, type, fn) { var h = el._nOn || (el._nOn = {}), k = part + ':' + type; if (h[k]) el.removeEventListener(type, h[k]); h[k] = fn; el.addEventListener(type, fn); }
  var phone = function () { return hasDoc && W.matchMedia && W.matchMedia('(max-width:760px)').matches; };

  /* ---------- dates and times (pure) ---------- */
  var DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  var DOWL = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  var MONL = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  var pad = function (n) { return (n < 10 ? '0' : '') + n; };
  var pDate = function (s) { var p = String(s).slice(0, 10).split('-'); return new Date(+p[0], +p[1] - 1, +p[2]); };
  var isoD = function (d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };
  var addDays = function (s, n) { var d = pDate(s); d.setDate(d.getDate() + n); return isoD(d); };
  var mins = function (t) { var p = String(t).split(':'); return +p[0] * 60 + (+p[1] || 0); };
  var hhmm = function (m) { return pad(Math.floor(m / 60)) + ':' + pad(m % 60); };
  var ampm = function (m) { return Math.floor(m / 60) % 24 >= 12 ? 'pm' : 'am'; };
  var clock = function (m, withAp) { var h = Math.floor(m / 60) % 24; return (h % 12 || 12) + ':' + pad(m % 60) + (withAp ? ' ' + ampm(m) : ''); };
  var hourLabel = function (m) { var h = Math.floor(m / 60) % 24; return (h % 12 || 12) + ' ' + ampm(m); };
  var dayShort = function (s) { var d = pDate(s); return DOW[d.getDay()] + ' ' + d.getDate() + ' ' + MON[d.getMonth()]; };
  var dayLong = function (s) { var d = pDate(s); return DOWL[d.getDay()] + ' ' + d.getDate() + ' ' + MONL[d.getMonth()]; };
  /* "Tue 24 Nov, 3:00 to 3:45 pm" (or "11:30 am to 12:15 pm" across noon) */
  function range(date, start, end) { var a = mins(start), b = mins(end); return dayShort(date) + ', ' + clock(a, ampm(a) !== ampm(b)) + ' to ' + clock(b, true); }
  var timeNow = function () { var d = new Date(); return clock(d.getHours() * 60 + d.getMinutes(), true); };

  /* ---------- live region (one per component, kept across renders) ---------- */
  function liveRegion(el) { var l = document.createElement('div'); l.className = 'n-dnd-live'; l.setAttribute('aria-live', 'assertive'); l.setAttribute('aria-atomic', 'true'); el.appendChild(l); return function (msg) { l.textContent = ''; setTimeout(function () { l.textContent = msg; }, 30); }; }

  /* =====================================================================
     Rating scale
     ===================================================================== */
  function ratingInit(root) {
    $$('.n-rating', root || document).forEach(function (fs) {
      if (fs._nWired || fs.classList.contains('n-rating--read')) return; fs._nWired = true;
      var na = $('[data-na]', fs), prev = null;
      var radios = function () { return $$('.n-rating__opt input', fs); };
      function clearErr() { if (!fs.classList.contains('is-error')) return; fs.classList.remove('is-error'); var e = $('[data-rating-error]', fs); if (e) e.hidden = true; }
      function sync() {
        var off = !!(na && na.checked); fs.classList.toggle('is-na', off);
        radios().forEach(function (r) { if (off && r.checked) { prev = r.value; r.checked = false; } r.disabled = off; if (!off && prev === r.value) r.checked = true; });
        if (!off) prev = null;
      }
      if (na) { na.addEventListener('change', function () { sync(); clearErr(); }); sync(); }
      fs.addEventListener('change', function (e) { if (e.target.type === 'radio') clearErr(); });
    });
  }
  function ratingValidate(fs) {
    var na = $('[data-na]', fs), picked = $$('.n-rating__opt input', fs).some(function (r) { return r.checked; });
    if (picked || (na && na.checked)) return true;
    fs.classList.add('is-error'); var e = $('[data-rating-error]', fs); if (e) e.hidden = false;
    var first = $('.n-rating__opt input', fs); if (first) first.focus();
    return false;
  }

  /* =====================================================================
     Rich text editor
     ===================================================================== */
  var ALLOWED = { p: 1, br: 1, strong: 1, em: 1, ul: 1, ol: 1, li: 1, a: 1 };
  var RENAME = { b: 'strong', i: 'em', div: 'p' };
  function decode(s) {
    return s.replace(/&#x([0-9a-f]+);?/gi, function (_, h) { return String.fromCharCode(parseInt(h, 16)); })
      .replace(/&#(\d+);?/g, function (_, n) { return String.fromCharCode(+n); })
      .replace(/&quot;/g, '"').replace(/&apos;|&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&colon;/gi, ':').replace(/&tab;|&newline;/gi, '').replace(/&amp;/g, '&');
  }
  function safeHref(attrs) {
    var m = /(?:^|\s)href\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+))/i.exec(attrs || ''); if (!m) return '';
    var v = decode(m[1] != null ? m[1] : m[2] != null ? m[2] : m[3]).replace(/[\u0000-\u0020\u007f-\u009f]/g, '');
    var h = W.NayaUI && W.NayaUI.safeHref ? W.NayaUI.safeHref(v, { absolute: true }) : '#'; /* the one link rule lives in NayaUI.safeHref */
    return h === '#' ? '' : h;
  }
  var textPart = function (s) { return s.replace(/&(?!(?:[a-zA-Z][a-zA-Z0-9]*|#\d+|#x[0-9a-fA-F]+);)/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); };
  /* Keep only p, br, strong, em, ul, ol, li and a[href^=http(s)|mailto]. b/i/div become strong/em/p.
     Every other tag is dropped (its text kept); script, style and similar blocks are dropped with their content.
     The result is always balanced. String based, so it runs without a DOM. */
  function sanitize(html) {
    var s = String(html == null ? '' : html)
      .replace(/<!--[\s\S]*?(-->|$)/g, '')
      .replace(/<(script|style|template|iframe|object|embed|noscript|textarea|title|svg|math|select)\b[\s\S]*?<\/\1\s*>/gi, '')
      .replace(/<(script|style|template|iframe|object|embed|noscript|textarea|title|svg|math|select)\b[\s\S]*$/i, '');
    var re = /<(\/?)([a-zA-Z][a-zA-Z0-9]*)((?:[^>"']|"[^"]*"|'[^']*')*)>/g, out = '', stack = [], last = 0, m;
    while ((m = re.exec(s))) {
      out += textPart(s.slice(last, m.index)); last = re.lastIndex;
      var close = !!m[1], name = m[2].toLowerCase(); name = RENAME[name] || name;
      if (!ALLOWED[name]) continue;
      if (name === 'br') { if (!close) out += '<br>'; continue; }
      if (close) { var at = stack.lastIndexOf(name); if (at < 0) continue; while (stack.length > at) out += '</' + stack.pop() + '>'; continue; }
      if (name === 'a') { var h = safeHref(m[3]); if (!h || stack.indexOf('a') > -1) continue; out += '<a href="' + esc(h) + '">'; stack.push('a'); continue; }
      out += '<' + name + '>'; stack.push(name);
    }
    out += textPart(s.slice(last));
    while (stack.length) out += '</' + stack.pop() + '>';
    return out;
  }
  var countOf = function (text, unit) { text = String(text || '').replace(/\u00a0/g, ' ').trim(); return unit === 'chars' ? text.length : (text ? text.split(/\s+/).length : 0); };

  function NayaEditor(el, cfg) {
    cfg = cfg || {};
    var uid = el.id || ('ned' + (++seq)), unit = cfg.count === 'chars' ? 'chars' : 'words', limit = cfg.limit || 0, timer = null, range0 = null, readOnly = !!cfg.readOnly;
    var TOOLS = [['bold', 'Bold', 'bold', 'Control+B'], ['italic', 'Italic', 'italic', 'Control+I'], 0, ['insertUnorderedList', 'Bulleted list', 'list'], ['insertOrderedList', 'Numbered list', 'list-ol'], 0, ['link', 'Add link', 'link', 'Control+K']];
    var name = cfg.labelledby ? 'aria-labelledby="' + esc(cfg.labelledby) + '"' : 'aria-label="' + esc(cfg.label || 'Text') + '"';
    el.classList.add('n-editor');
    el.innerHTML = '<div class="n-editor__bar" role="toolbar" aria-label="Formatting" aria-controls="' + uid + '-area">' +
      TOOLS.map(function (t, i) { return t ? '<button type="button" class="n-editor__tool" data-cmd="' + t[0] + '" aria-label="' + t[1] + '"' + (t[0] === 'link' ? ' aria-expanded="false" aria-controls="' + uid + '-link"' : ' aria-pressed="false"') + (t[3] ? ' aria-keyshortcuts="' + t[3] + '"' : '') + ' tabindex="' + (i ? -1 : 0) + '">' + icon(t[2]) + '</button>' : '<span class="n-editor__sep" aria-hidden="true"></span>'; }).join('') + '</div>' +
      '<div class="n-editor__link" id="' + uid + '-link" hidden><label class="n-field"><span class="n-label">Link address</span><input class="n-input" type="url" inputmode="url" placeholder="https://" autocomplete="off" data-link-url aria-describedby="' + uid + '-lerr"></label>' +
        '<button type="button" class="n-btn n-btn--primary n-btn--sm" data-link-apply>Add link</button><button type="button" class="n-btn n-btn--ghost n-btn--sm" data-link-cancel>Cancel</button>' +
        '<p class="n-error" id="' + uid + '-lerr" hidden>Use a web address that starts with https:// or an email that starts with mailto:</p></div>' +
      '<div class="n-editor__area" id="' + uid + '-area" role="textbox" aria-multiline="true" ' + name + ' aria-describedby="' + uid + '-count ' + uid + '-err" data-placeholder="' + esc(cfg.placeholder || '') + '"></div>' +
      '<div class="n-editor__foot"><span class="n-editor__count" id="' + uid + '-count"></span><span class="n-editor__save" role="status" aria-live="polite"></span></div>';
    var err = document.getElementById(uid + '-err');
    if (!err) { err = document.createElement('p'); err.className = 'n-error'; err.id = uid + '-err'; err.hidden = true; el.parentNode.insertBefore(err, el.nextSibling); }
    var bar = $('.n-editor__bar', el), area = $('.n-editor__area', el), linkRow = $('.n-editor__link', el), url = $('[data-link-url]', el), lerr = $('#' + uid + '-lerr', el), cnt = $('.n-editor__count', el), saveEl = $('.n-editor__save', el);
    var tools = $$('.n-editor__tool', bar);
    area.innerHTML = sanitize(cfg.value || '');

    function inArea(node) { return node && (node === area || area.contains(node)); }
    function sync() {
      if (readOnly) return;
      var sel = W.getSelection && W.getSelection(); if (!sel || !inArea(sel.anchorNode)) return;
      tools.forEach(function (b) { var c = b.getAttribute('data-cmd'); if (c !== 'link') { var on = false; try { on = document.queryCommandState(c); } catch (e) {} b.setAttribute('aria-pressed', on ? 'true' : 'false'); } });
    }
    function count() {
      var n = countOf(area.innerText, unit), word = unit === 'chars' ? 'character' : 'word', over = limit && n > limit;
      cnt.textContent = over ? (n - limit) + ' ' + word + (n - limit === 1 ? '' : 's') + ' over the limit of ' + limit : limit ? n + ' of ' + limit + ' ' + word + 's' : n + ' ' + word + (n === 1 ? '' : 's');
      cnt.classList.toggle('is-over', !!over);
      if (over) area.setAttribute('aria-invalid', 'true'); else if (!el.classList.contains('is-error')) area.removeAttribute('aria-invalid');
      return n;
    }
    function status(kind) {
      saveEl.classList.toggle('is-failed', kind === 'fail');
      if (kind === 'saving') saveEl.textContent = 'Saving…';
      else if (kind === 'saved') saveEl.textContent = 'Saved ' + (cfg.clock ? cfg.clock() : timeNow());
      else if (kind === 'fail') { saveEl.innerHTML = '<span>Couldn’t save.</span><button type="button" class="n-btn n-btn--ghost n-btn--sm" data-retry>Retry</button>'; }
      else saveEl.textContent = kind || '';
    }
    function save() {
      clearTimeout(timer); if (!cfg.onSave) return;
      status('saving');
      cfg.onSave(api.getHTML(), function (ok) { status(ok === false ? 'fail' : 'saved'); });
    }
    function changed() { count(); if (cfg.onInput) cfg.onInput(api); if (cfg.onSave) { clearTimeout(timer); timer = setTimeout(save, cfg.delay == null ? 1000 : cfg.delay); } }
    function exec(cmd) {
      area.focus(); if (range0) { var s = W.getSelection(); s.removeAllRanges(); s.addRange(range0); range0 = null; }
      try { document.execCommand('styleWithCSS', false, false); } catch (e) {}
      document.execCommand(cmd, false, null); sync(); changed();
    }
    function keepRange() { var s = W.getSelection(); range0 = s && s.rangeCount && inArea(s.anchorNode) ? s.getRangeAt(0).cloneRange() : null; }
    function openLink(v) {
      var b = $('[data-cmd="link"]', bar);
      if (v) { keepRange(); linkRow.hidden = false; url.value = ''; lerr.hidden = true; url.removeAttribute('aria-invalid'); b.setAttribute('aria-expanded', 'true'); url.focus(); }
      else { linkRow.hidden = true; b.setAttribute('aria-expanded', 'false'); area.focus(); if (range0) { var s = W.getSelection(); s.removeAllRanges(); s.addRange(range0); range0 = null; } }
    }
    function applyLink() {
      var v = url.value.trim();
      if (!safeHref('href="' + v.replace(/"/g, '%22') + '"')) { lerr.hidden = false; url.setAttribute('aria-invalid', 'true'); url.focus(); return; }
      var r = range0; linkRow.hidden = true; $('[data-cmd="link"]', bar).setAttribute('aria-expanded', 'false');
      area.focus(); var s = W.getSelection(); if (r) { s.removeAllRanges(); s.addRange(r); } range0 = null;
      if (!r || r.collapsed) document.execCommand('insertHTML', false, '<a href="' + esc(v) + '">' + esc(v) + '</a>&nbsp;');
      else document.execCommand('createLink', false, v);
      changed();
    }
    bar.addEventListener('mousedown', function (e) { if (e.target.closest('.n-editor__tool')) e.preventDefault(); });
    bar.addEventListener('click', function (e) { var b = e.target.closest('[data-cmd]'); if (!b) return; tools.forEach(function (x) { x.tabIndex = x === b ? 0 : -1; }); var c = b.getAttribute('data-cmd'); if (c === 'link') openLink(linkRow.hidden); else exec(c); });
    bar.addEventListener('keydown', function (e) {
      var i = tools.indexOf(document.activeElement); if (i < 0) return;
      var n = e.key === 'ArrowRight' ? (i + 1) % tools.length : e.key === 'ArrowLeft' ? (i - 1 + tools.length) % tools.length : e.key === 'Home' ? 0 : e.key === 'End' ? tools.length - 1 : -1;
      if (n < 0) return; e.preventDefault(); tools.forEach(function (x, k) { x.tabIndex = k === n ? 0 : -1; }); tools[n].focus();
    });
    linkRow.addEventListener('click', function (e) { if (e.target.closest('[data-link-apply]')) applyLink(); else if (e.target.closest('[data-link-cancel]')) openLink(false); });
    linkRow.addEventListener('keydown', function (e) { if (e.key === 'Enter' && e.target === url) { e.preventDefault(); applyLink(); } else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); openLink(false); } });
    area.addEventListener('keydown', function (e) {
      if (readOnly || !(e.ctrlKey || e.metaKey) || e.altKey) return;
      var k = e.key.toLowerCase();
      if (k === 'b' || k === 'i') { e.preventDefault(); exec(k === 'b' ? 'bold' : 'italic'); }
      else if (k === 'k') { e.preventDefault(); openLink(true); }
      else if (k === 'u') e.preventDefault(); /* underline is not part of the allowed set */
    });
    area.addEventListener('paste', function (e) { if (readOnly) return; e.preventDefault(); var t = (e.clipboardData || W.clipboardData).getData('text/plain'); document.execCommand('insertText', false, t); });
    area.addEventListener('drop', function (e) { if (readOnly) return; var t = e.dataTransfer && e.dataTransfer.getData('text/plain'); e.preventDefault(); if (t) { area.focus(); document.execCommand('insertText', false, t); } });
    area.addEventListener('input', changed);
    el.addEventListener('click', function (e) { if (e.target.closest('[data-retry]')) save(); });
    if (cfg.labelledby) { var lab = document.getElementById(cfg.labelledby); if (lab) lab.addEventListener('click', function () { area.focus(); }); }
    selReg.add(el, sync);
    if (!selReg.hooked) { selReg.hooked = true; document.addEventListener('selectionchange', function () { selReg.each(); }); }

    var api = {
      getHTML: function () { return sanitize(area.innerHTML); },
      setHTML: function (h) { area.innerHTML = sanitize(h); count(); },
      text: function () { return area.innerText; },
      count: count,
      save: save,
      focus: function () { area.focus(); },
      setError: function (msg) {
        el.classList.toggle('is-error', !!msg); err.hidden = !msg; err.innerHTML = msg ? icon('alert', 'ic--sm') + esc(msg) : '';
        if (msg) area.setAttribute('aria-invalid', 'true'); else area.removeAttribute('aria-invalid'); count();
      },
      setReadOnly: function (v) {
        readOnly = !!v; bar.hidden = readOnly; linkRow.hidden = true;
        area.setAttribute('contenteditable', readOnly ? 'false' : 'true'); area.setAttribute('aria-readonly', readOnly ? 'true' : 'false');
        if (readOnly) { area.tabIndex = 0; el.setAttribute('data-readonly', ''); } else { area.removeAttribute('tabindex'); el.removeAttribute('data-readonly'); }
      }
    };
    api.setReadOnly(readOnly); count(); if (cfg.saved) status('Saved ' + cfg.saved);
    if (cfg.error) api.setError(cfg.error);
    return api;
  }
  NayaEditor.sanitize = sanitize;
  NayaEditor.count = countOf;

  /* =====================================================================
     Shared: pointer drag and the Move to menu
     ===================================================================== */
  /* o: item (selector), touch (selector a touch must start on), over(x, y, item) -> target|null,
        show(target|null), drop(item, target), start(item) */
  function dragger(root, o) {
    var st = null, ghost = null, suppress = false;
    root.addEventListener('pointerdown', function (e) {
      if (e.button !== 0 || st) return;
      var it = e.target.closest(o.item); if (!it || !root.contains(it) || e.target.closest('[data-nodrag]')) return;
      if (e.pointerType !== 'mouse' && !e.target.closest(o.touch)) return;
      st = { it: it, x: e.clientX, y: e.clientY, id: e.pointerId, on: false, t: null };
    });
    function begin(e) {
      var r = st.it.getBoundingClientRect();
      ghost = st.it.cloneNode(true); ghost.removeAttribute('id'); $$('[id]', ghost).forEach(function (n) { n.removeAttribute('id'); });
      ghost.classList.add('n-dnd-ghost'); ghost.setAttribute('aria-hidden', 'true'); ghost.inert = true; ghost.style.width = r.width + 'px';
      st.ox = st.x - r.left; st.oy = st.y - r.top; document.body.appendChild(ghost);
      st.it.classList.add('is-placeholder'); st.on = true; if (o.start) o.start(st.it);
    }
    function end(commit) {
      if (!st) return; var s = st; st = null;
      if (!s.on) return;
      if (ghost) { ghost.remove(); ghost = null; }
      s.it.classList.remove('is-placeholder'); o.show(null); suppress = true; setTimeout(function () { suppress = false; }, 0);
      if (commit && s.t) o.drop(s.it, s.t);
    }
    var onMove = function (e) {
      if (!st || e.pointerId !== st.id) return;
      if (!st.on) { if (Math.abs(e.clientX - st.x) + Math.abs(e.clientY - st.y) < 6) return; begin(e); }
      e.preventDefault();
      ghost.style.left = (e.clientX - st.ox) + 'px'; ghost.style.top = (e.clientY - st.oy) + 'px';
      st.t = o.over(e.clientX, e.clientY, st.it); o.show(st.t);
    };
    var onUp = function (e) { if (st && e.pointerId === st.id) end(true); };
    var onCancel = function (e) { if (st && e.pointerId === st.id) end(false); };
    var onKey = function (e) { if (e.key === 'Escape' && st && st.on) { e.preventDefault(); end(false); } };
    var fns = { move: onMove, up: onUp, cancel: onCancel, key: onKey };
    dragReg.add(root, function (type, e) { fns[type](e); });
    if (!dragReg.hooked) {
      dragReg.hooked = true; /* one window listener per event for every board and 9-box; removed roots drop out of the registry */
      W.addEventListener('pointermove', function (e) { dragReg.each('move', e); }, { passive: false });
      W.addEventListener('pointerup', function (e) { dragReg.each('up', e); });
      W.addEventListener('pointercancel', function (e) { dragReg.each('cancel', e); });
      W.addEventListener('keydown', function (e) { dragReg.each('key', e); });
    }
    root.addEventListener('click', function (e) { if (suppress) { e.preventDefault(); e.stopPropagation(); } }, true);
    return { active: function () { return !!(st && st.on); } };
  }
  /* A Move to menu positioned next to its button, outside scroll containers.
     items: [{ label, sub, value, disabled }]; pick(value) runs the move. */
  function moveMenu(host, btn, title, items, pick) {
    closeMoveMenu();
    var m = document.createElement('div'); m.className = 'n-menu n-dnd-menu'; m.setAttribute('role', 'menu'); m.setAttribute('aria-label', title); m.id = 'n-dnd-menu';
    m.innerHTML = items.map(function (x) { return '<button type="button" role="menuitem" tabindex="-1" data-v="' + esc(x.value) + '"' + (x.disabled ? ' aria-disabled="true"' : '') + '><span>' + esc(x.label) + '</span>' + (x.sub ? '<small class="n-muted">' + esc(x.sub) + '</small>' : '') + '</button>'; }).join('');
    host.appendChild(m); btn.setAttribute('aria-expanded', 'true');
    var r = btn.getBoundingClientRect(), mw = m.offsetWidth, mh = m.offsetHeight, vw = document.documentElement.clientWidth, vh = W.innerHeight;
    m.style.left = Math.max(8, Math.min(r.right - mw, vw - mw - 8)) + 'px';
    m.style.top = (r.bottom + 4 + mh > vh && r.top - 4 - mh > 0 ? r.top - 4 - mh : Math.min(r.bottom + 4, Math.max(8, vh - mh - 8))) + 'px';
    var list = $$('[role="menuitem"]', m), first = list.filter(function (x) { return !x.hasAttribute('aria-disabled'); })[0] || list[0];
    if (first) first.focus();
    function close(refocus) { closeMoveMenu(); if (refocus) btn.focus(); }
    m.addEventListener('keydown', function (e) {
      e.stopPropagation();
      var i = list.indexOf(document.activeElement);
      if (e.key === 'ArrowDown') { e.preventDefault(); list[(i + 1) % list.length].focus(); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); list[(i - 1 + list.length) % list.length].focus(); }
      else if (e.key === 'Home') { e.preventDefault(); list[0].focus(); }
      else if (e.key === 'End') { e.preventDefault(); list[list.length - 1].focus(); }
      else if (e.key === 'Escape') { e.preventDefault(); close(true); }
      else if (e.key === 'Tab') close(false);
    });
    m.addEventListener('click', function (e) {
      e.stopPropagation(); var b = e.target.closest('[role="menuitem"]'); if (!b || b.hasAttribute('aria-disabled')) return;
      closeMoveMenu(); pick(b.getAttribute('data-v'));
    });
    moveMenu.cur = { m: m, btn: btn };
  }
  function closeMoveMenu() { var c = moveMenu.cur; if (!c) return; moveMenu.cur = null; c.m.remove(); if (c.btn.isConnected) c.btn.setAttribute('aria-expanded', 'false'); }
  if (hasDoc) {
    document.addEventListener('pointerdown', function (e) { var c = moveMenu.cur; if (c && !c.m.contains(e.target) && !c.btn.contains(e.target)) closeMoveMenu(); });
    W.addEventListener('resize', closeMoveMenu);
  }

  /* =====================================================================
     Kanban board
     cfg: label, help, columns [{ id, title, note, empty, cards [{ id, name, role, tag, tone, days, tint }] }],
          noun ['candidate', 'candidates'], staleDays (10), onMove(card, from, to, index) -> false | 'reason' to veto,
          confirmMove(card, from, to, index, done): ask before a move lands. Return true to let it land now; otherwise the card waits
            in the new place, marked as waiting (aria-busy), until the page calls done(true) to commit or done(false | 'reason') to put it back.
            A re-mount meanwhile makes done a no-op (the page's data decides then).
          onOpen(card): a click on a card or Enter opens it.
     Each committed move also fires bubbling 'n-board-move' {card, from, to, index}; opening fires 'n-board-open' {card}.
     Names wrap at spaces only; a single word too long for the card ends in an ellipsis.
     ===================================================================== */
  /* pure: move card id to column toCol at index; returns { from, to, index } or null */
  function place(columns, id, toCol, index) {
    var from = -1, at = -1;
    columns.forEach(function (c, ci) { c.cards.forEach(function (x, i) { if (x.id === id) { from = ci; at = i; } }); });
    var to = typeof toCol === 'number' ? toCol : columns.map(function (c) { return c.id; }).indexOf(toCol);
    if (from < 0 || to < 0) return null;
    var card = columns[from].cards.splice(at, 1)[0];
    index = Math.max(0, Math.min(index == null ? columns[to].cards.length : index, columns[to].cards.length));
    columns[to].cards.splice(index, 0, card);
    return { from: from, fromIndex: at, to: to, index: index, card: card };
  }
  var cloneCols = function (cols) { return cols.map(function (c) { var o = {}; for (var k in c) o[k] = c[k]; o.cards = c.cards.slice(); return o; }); };

  function NayaBoard(el, cfg) {
    var uid = el.id || ('nbd' + (++seq)), cols = cloneCols(cfg.columns), noun = cfg.noun || ['candidate', 'candidates'], stale = cfg.staleDays || 10;
    var lifted = null, rendering = false, pending = null, gen = (el._nBoardGen = (el._nBoardGen || 0) + 1);
    var fireEv = function (name, d) { el.dispatchEvent(new CustomEvent(name, { bubbles: true, detail: d })); };
    var words = function (s) { return String(s || '').split(/\s+/).filter(Boolean).map(function (w) { return '<span class="n-board__w">' + esc(w) + '</span>'; }).join(' '); };
    function openCard(card) { if (cfg.onOpen) cfg.onOpen(card); fireEv('n-board-open', { card: card }); }
    el.classList.add('n-board'); el.setAttribute('role', 'region'); el.setAttribute('aria-label', cfg.label);
    el.innerHTML = '<p class="n-board__help" id="' + uid + '-help">' + esc(cfg.help || 'To move a card with the keyboard, focus it and press Space. Arrow keys move it between and within stages, Space drops it, Escape cancels. Or use the Move to menu on each card.') + '</p><div class="n-board__cols" data-cols></div>';
    var host = $('[data-cols]', el), say = liveRegion(el);
    function find(id) { for (var c = 0; c < cols.length; c++) for (var i = 0; i < cols[c].cards.length; i++) if (cols[c].cards[i].id === id) return { c: c, i: i, card: cols[c].cards[i] }; return null; }
    var daysText = function (d) { return d === 0 ? 'New today' : d === 1 ? '1 day in stage' : d + ' days in stage'; };
    var count = function (n) { return n + ' ' + (n === 1 ? noun[0] : noun[1]); };
    function where(id) { var p = find(id); return cols[p.c].title + ', position ' + (p.i + 1) + ' of ' + cols[p.c].cards.length; }
    function cardHtml(card, c, i) {
      var n = cols[c].cards.length, isStale = card.days >= stale;
      var wait = pending && pending.id === card.id;
      return '<li class="n-board__card' + (lifted && lifted.id === card.id ? ' is-lifted' : '') + (wait ? ' is-pending' : '') + '" data-card="' + esc(card.id) + '"' + (wait ? ' aria-busy="true"' : '') + '>' +
        '<div class="n-board__grab" role="button" tabindex="0" aria-roledescription="movable card" aria-describedby="' + uid + '-help"' + (lifted && lifted.id === card.id ? ' aria-pressed="true"' : '') + '>' +
          '<span class="n-avatar"' + (card.tint ? ' data-tint="' + card.tint + '"' : '') + ' aria-hidden="true">' + esc(initials(card.name)) + '</span>' +
          '<b>' + words(card.name) + '</b><small>' + esc(card.role) + '</small>' +
          '<span class="n-board__meta">' + (card.tag ? '<span class="n-badge n-badge--' + (card.tone || 'plain') + '">' + esc(card.tag) + '</span>' : '') + (isStale ? '<span class="n-badge n-badge--warning">Waiting ' + card.days + ' days</span>' : '<span>' + daysText(card.days) + '</span>') + '</span>' +
          '<span class="sr">. ' + esc(cols[c].title) + ', ' + (i + 1) + ' of ' + n + '.' + (wait ? ' Waiting for a decision.' : '') + '</span>' +
        '</div>' +
        '<span class="n-board__grip" aria-hidden="true" data-grip>' + icon('grip') + '</span>' +
        '<button type="button" class="n-btn n-btn--ghost n-btn--icon" data-move-menu aria-haspopup="menu" aria-expanded="false" aria-label="Move ' + esc(card.name) + ' to another stage">' + icon('more') + '</button></li>';
    }
    function render(focusId, focusMenu) {
      rendering = true;
      var sl = host.scrollLeft, lists = $$('.n-board__list', host).map(function (l) { return l.scrollTop; });
      host.innerHTML = cols.map(function (col, c) {
        return '<section class="n-board__col" data-col="' + esc(col.id) + '" aria-labelledby="' + uid + '-c' + c + '">' +
          '<div class="n-board__head"><h3 id="' + uid + '-c' + c + '">' + esc(col.title) + ' <span class="n-board__count">' + col.cards.length + '<span class="sr"> ' + (col.cards.length === 1 ? noun[0] : noun[1]) + '</span></span></h3>' + (col.note ? '<small>' + esc(col.note) + '</small>' : '') + '</div>' +
          '<ul class="n-board__list" aria-labelledby="' + uid + '-c' + c + '">' + (col.cards.length ? col.cards.map(function (card, i) { return cardHtml(card, c, i); }).join('') : '<li class="n-board__empty">' + esc(col.empty || 'No ' + noun[1] + ' in this stage. Drag a card here or use Move to.') + '</li>') + '</ul></section>';
      }).join('');
      host.scrollLeft = sl; $$('.n-board__list', host).forEach(function (l, i) { if (lists[i]) l.scrollTop = lists[i]; });
      if (focusId) {
        var li = $('[data-card="' + cssEsc(focusId) + '"]', host);
        if (li) { var f = focusMenu ? $('[data-move-menu]', li) : $('.n-board__grab', li); f.focus(); if (li.scrollIntoView) li.scrollIntoView({ block: 'nearest', inline: 'nearest' }); }
      }
      rendering = false;
    }
    /* run onMove; on veto put everything back. moved = result of place() on the live columns */
    function commit(moved, before, focusMenu) {
      var card = moved.card, from = before[moved.from], to = cols[moved.to];
      if (moved.from === moved.to && moved.fromIndex === moved.index) { say(card.name + ' dropped. No change.'); render(card.id, focusMenu); return; }
      function back(res) {
        cols = before; render(card.id, focusMenu);
        var why = typeof res === 'string' ? res : card.name + ' can’t move to ' + to.title + '.';
        say(why + ' ' + card.name + ' is back in ' + where(card.id) + '.'); toast(why);
      }
      function land() {
        var res = cfg.onMove ? cfg.onMove(card, from, to, moved.index) : true;
        if (res === false || typeof res === 'string') { back(res); return; }
        if (moved.from !== moved.to) card.days = 0;
        render(card.id, focusMenu);
        say('Moved ' + card.name + ' to ' + where(card.id) + '.');
        fireEv('n-board-move', { card: card, from: from, to: to, index: moved.index });
      }
      if (!cfg.confirmMove) { land(); return; }
      var settled = false, now;
      now = cfg.confirmMove(card, from, to, moved.index, function (ok) {
        if (settled || gen !== el._nBoardGen) return; settled = true; pending = null;
        if (ok === true) land(); else back(ok);
      });
      if (settled) return;
      if (now === true) { settled = true; land(); return; }
      pending = { id: card.id }; render(card.id, focusMenu); say(card.name + ' waits in ' + to.title + ' for a decision.');
    }
    /* keyboard: Space picks up and drops, arrows move, Escape cancels */
    host.addEventListener('keydown', function (e) {
      var g = e.target.closest('.n-board__grab'); if (!g) return;
      var id = g.parentNode.getAttribute('data-card'), p = find(id);
      if (e.key === ' ' || e.key === 'Spacebar') {
        e.preventDefault();
        if (!lifted) { lifted = { id: id, before: cloneCols(cols), from: p.c, fromIndex: p.i }; render(id); say('Picked up ' + p.card.name + '. ' + where(id) + '. Arrow keys move, Space drops, Escape cancels.'); }
        else drop();
      } else if (e.key === 'Enter') {
        e.preventDefault(); if (lifted) drop(); else openCard(p.card);
      } else if (e.key === 'Escape' && lifted) {
        e.preventDefault(); cancel();
      } else if (lifted && /^Arrow/.test(e.key)) {
        e.preventDefault();
        var c = p.c, i = p.i;
        if (e.key === 'ArrowLeft') c = Math.max(0, c - 1); else if (e.key === 'ArrowRight') c = Math.min(cols.length - 1, c + 1);
        else if (e.key === 'ArrowUp') i = Math.max(0, i - 1); else if (e.key === 'ArrowDown') i = Math.min(cols[c].cards.length - 1, i + 1);
        if (c === p.c && i === p.i) { say(p.card.name + ', ' + where(id) + '. ' + (e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? 'Already first.' : 'Already last.')); return; }
        if (c !== p.c) i = Math.min(p.i, cols[c].cards.length);
        place(cols, id, c, i); render(id); say(p.card.name + ', ' + where(id) + '.');
      }
    });
    function drop() {
      var l = lifted; lifted = null; var p = find(l.id);
      commit({ card: p.card, from: l.from, fromIndex: l.fromIndex, to: p.c, index: p.i }, l.before);
    }
    function cancel() { var l = lifted; lifted = null; cols = l.before; render(l.id); say('Move cancelled. ' + find(l.id).card.name + ' is back in ' + where(l.id) + '.'); }
    host.addEventListener('focusout', function (e) {
      if (rendering || !lifted) return;
      if (!e.relatedTarget || !el.contains(e.relatedTarget)) setTimeout(function () { if (lifted && !el.contains(document.activeElement)) cancel(); }, 0);
    });
    /* Move to menu (the non-drag alternative) */
    host.addEventListener('click', function (e) {
      var g = e.target.closest('.n-board__grab'); if (g && !lifted && !g.parentNode.classList.contains('is-pending')) { var pc = find(g.parentNode.getAttribute('data-card')); if (pc) openCard(pc.card); return; }
      var b = e.target.closest('[data-move-menu]'); if (!b) return;
      e.stopPropagation(); if (moveMenu.cur && moveMenu.cur.btn === b) { closeMoveMenu(); return; }
      var id = b.parentNode.getAttribute('data-card'), p = find(id);
      moveMenu(el, b, 'Move ' + p.card.name, cols.map(function (c, ci) { return { label: ci === p.c ? 'In ' + c.title + ' now' : 'Move to ' + c.title, sub: count(c.cards.length), value: c.id, disabled: ci === p.c }; }), function (to) {
        var before = cloneCols(cols); commit(place(cols, id, to), before, true);
      });
    });
    /* pointer drag */
    var ins = null;
    function showTarget(t) {
      $$('.n-board__col.is-target', host).forEach(function (c) { c.classList.remove('is-target'); }); if (ins) { ins.remove(); ins = null; }
      if (!t) return;
      t.col.classList.add('is-target'); ins = document.createElement('li'); ins.className = 'n-board__insert'; ins.setAttribute('aria-hidden', 'true');
      var list = $('.n-board__list', t.col), cards = $$('.n-board__card:not(.is-placeholder)', list);
      if (cards[t.index]) list.insertBefore(ins, cards[t.index]); else if (cards.length) list.insertBefore(ins, cards[cards.length - 1].nextSibling); else list.insertBefore(ins, list.firstChild);
    }
    dragger(host, {
      item: '.n-board__card', touch: '[data-grip]',
      start: function () { closeMoveMenu(); },
      over: function (x, y) {
        var col = $$('.n-board__col', host).filter(function (c) { var r = c.getBoundingClientRect(); return x >= r.left && x <= r.right && y >= r.top - 40 && y <= r.bottom + 40; })[0];
        if (!col) return null;
        var cards = $$('.n-board__card:not(.is-placeholder)', col), idx = cards.length;
        for (var i = 0; i < cards.length; i++) { var r = cards[i].getBoundingClientRect(); if (y < r.top + r.height / 2) { idx = i; break; } }
        return { col: col, index: idx };
      },
      show: showTarget,
      drop: function (item, t) { var id = item.getAttribute('data-card'), before = cloneCols(cols); commit(place(cols, id, t.col.getAttribute('data-col'), t.index), before); }
    });
    render();
    return {
      columns: function () { return cols; },
      move: function (id, to, index) { var before = cloneCols(cols); var m = place(cols, id, to, index); if (m) commit(m, before); },
      redraw: function () { render(); }
    };
  }
  NayaBoard.place = place;
  var cssEsc = function (s) { return String(s).replace(/["\\]/g, '\\$&'); };

  /* =====================================================================
     9-box (performance x potential)
     cfg: title, note, label, people [{ id, name, role, perf 1-3, pot 1-3 }], targets { 'PERF-POT': percent },
          names { 'PERF-POT': 'Box name' }, view 'grid' | 'list', onMove(person, from, to) -> false | 'reason',
          onView(view) when Grid or List is chosen (also bubbling 'n-ninebox-view' {view}; cfg.view is updated, pass it back on a re-mount).
          Mounting again on the same element replaces its handlers.
     ===================================================================== */
  var NB_NAMES = { '1-1': 'Needs support', '2-1': 'Steady contributor', '3-1': 'Trusted expert', '1-2': 'Inconsistent', '2-2': 'Core contributor', '3-2': 'High performer', '1-3': 'Untapped potential', '2-3': 'Growing', '3-3': 'Future leader' };
  var LV = ['low', 'moderate', 'high'];
  function nbStats(people, key) { var n = people.filter(function (p) { return p.perf + '-' + p.pot === key; }).length; return { n: n, share: people.length ? Math.round(n * 100 / people.length) : 0 }; }

  function NayaNineBox(el, cfg) {
    var uid = el.id || ('nnb' + (++seq)), people = cfg.people, names = cfg.names || NB_NAMES, targets = cfg.targets || {};
    var view = cfg.view || (phone() ? 'list' : 'grid'), lifted = null, rendering = false, table = null;
    var boxName = function (k) { return names[k]; };
    var axes = function (k) { var p = k.split('-'); return 'performance ' + LV[p[0] - 1] + ', potential ' + LV[p[1] - 1]; };
    var keyOf = function (p) { return p.perf + '-' + p.pot; };
    var byId = function (id) { return people.filter(function (p) { return p.id === id; })[0]; };
    var statText = function (k) { var s = nbStats(people, k); return s.n + (s.n === 1 ? ' person, ' : ' people, ') + s.share + '%'; };
    el.classList.add('n-ninebox');
    el.innerHTML = '<div class="n-ninebox__top"><div><h3 id="' + uid + '-t">' + esc(cfg.title) + '</h3>' + (cfg.note ? '<p>' + esc(cfg.note) + '</p>' : '') + '</div>' +
      '<div class="n-seg" role="group" aria-label="View"><button type="button" data-nb-view="grid">' + icon('grid', 'ic--sm') + ' Grid</button><button type="button" data-nb-view="list">' + icon('list', 'ic--sm') + ' List</button></div></div>' +
      '<p class="n-board__help" id="' + uid + '-help">Select a person to move them with the Move to menu. Or press Space to pick them up, use the arrow keys to change box (left and right for performance, up and down for potential), and Space to drop.</p>' +
      '<div data-nb-body></div>';
    var body = $('[data-nb-body]', el), say = liveRegion(el);
    function boxHtml(k) {
      var s = nbStats(people, k), t = targets[k], over = t != null && s.share > t, p = k.split('-');
      var inBox = people.filter(function (x) { return keyOf(x) === k; });
      return '<div class="n-nbox" role="group" data-box="' + k + '" data-perf="' + p[0] + '" data-pot="' + p[1] + '" style="--nb:var(--nbox-' + k + ')" aria-labelledby="' + uid + '-b' + k + '">' +
        '<div class="n-nbox__head" id="' + uid + '-b' + k + '"><b>' + esc(boxName(k)) + '</b><span>' + s.n + ' · ' + s.share + '%<span class="sr">. ' + esc(axes(k)) + '</span></span>' +
          (t != null ? '<span class="n-badge ' + (over ? 'n-badge--warning">Over target ' : 'n-badge--plain">Target ') + t + '%</span>' : '') + '</div>' +
        (inBox.length ? '<ul class="n-nbox__people">' + inBox.map(function (x) {
          return '<li><button type="button" class="n-nbox__chip' + (lifted && lifted.id === x.id ? ' is-lifted' : '') + '" data-person="' + esc(x.id) + '" aria-haspopup="menu" aria-expanded="false" aria-describedby="' + uid + '-help"' + (lifted && lifted.id === x.id ? ' aria-pressed="true"' : '') + '>' +
            '<span class="n-avatar n-avatar--sm" aria-hidden="true">' + esc(initials(x.name)) + '</span><span class="n-nbox__name">' + esc(x.name.split(' ')[0]) + '</span><span class="sr"> ' + esc(x.name.split(' ').slice(1).join(' ') + ', ' + x.role + ', in ' + boxName(k)) + '</span></button></li>';
        }).join('') + '</ul>' : '<p class="n-nbox__none">No one in this box</p>') + '</div>';
    }
    function render(focusId) {
      rendering = true;
      $$('[data-nb-view]', el).forEach(function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-nb-view') === view ? 'true' : 'false'); });
      if (view === 'grid') {
        var h = '<div class="n-ninebox__scroll"><div class="n-ninebox__grid" role="group" aria-labelledby="' + uid + '-t"><div class="n-ninebox__ytitle" aria-hidden="true">Potential</div>';
        [3, 2, 1].forEach(function (pot) { h += '<div class="n-ninebox__ylab" data-pot="' + pot + '" aria-hidden="true"><span>' + LV[pot - 1].charAt(0).toUpperCase() + LV[pot - 1].slice(1) + '<span class="n-ninebox__ax"> potential</span></span></div>'; [1, 2, 3].forEach(function (perf) { h += boxHtml(perf + '-' + pot); }); });
        [1, 2, 3].forEach(function (perf) { h += '<div class="n-ninebox__xlab" data-perf="' + perf + '" aria-hidden="true">' + LV[perf - 1].charAt(0).toUpperCase() + LV[perf - 1].slice(1) + '</div>'; });
        body.innerHTML = h + '<div class="n-ninebox__xtitle" aria-hidden="true">Performance</div></div></div>';
        table = null;
        if (focusId) { var f = $('[data-person="' + cssEsc(focusId) + '"]', body); if (f) f.focus(); }
      } else {
        if (!table) {
          body.innerHTML = '<div id="' + uid + '-list"></div>';
          var opts = function (p) { return Object.keys(names).sort(function (a, b) { var x = a.split('-'), y = b.split('-'); return (y[1] - x[1]) || (y[0] - x[0]); }).map(function (k) { return '<option value="' + k + '"' + (k === keyOf(p) ? ' selected' : '') + '>' + esc(boxName(k)) + '</option>'; }).join(''); };
          table = W.NayaTable.mount($('#' + uid + '-list', body), {
            label: cfg.label || cfg.title, rows: people, sort: 'name', size: 50, rowHeader: true, rowId: function (r) { return r.id; },
            cols: [
              { k: 'name', label: 'Person', fixed: true, fmt: function (r) { return '<span class="n-person"><span class="n-avatar n-avatar--sm" aria-hidden="true">' + esc(initials(r.name)) + '</span><span><b>' + esc(r.name) + '</b><small>' + esc(r.role) + '</small></span></span>'; }, csv: function (r) { return r.name; } },
              { k: 'box', label: 'Box', filter: true, get: function (r) { return boxName(keyOf(r)); } },
              { k: 'perfw', label: 'Performance', filter: true, get: function (r) { return LV[r.perf - 1].charAt(0).toUpperCase() + LV[r.perf - 1].slice(1); } },
              { k: 'potw', label: 'Potential', filter: true, get: function (r) { return LV[r.pot - 1].charAt(0).toUpperCase() + LV[r.pot - 1].slice(1); } },
              { k: 'move', label: 'Move to', nosort: true, fmt: function (r) { return '<span class="n-select"><select class="n-input" data-nb-move="' + esc(r.id) + '" aria-label="Box for ' + esc(r.name) + '">' + opts(r) + '</select>' + icon('down', 'ic--sm') + '</span>'; } }
            ]
          });
        } else table.redraw(focusId ? '[data-nb-move="' + cssEsc(focusId) + '"]' : null);
      }
      rendering = false;
    }
    function commit(p, fromKey, toKey, focusId) {
      if (fromKey === toKey) { say(p.name + ' stays in ' + boxName(toKey) + '.'); render(focusId); return; }
      var tp = toKey.split('-'), fp = fromKey.split('-');
      p.perf = +tp[0]; p.pot = +tp[1];
      var res = cfg.onMove ? cfg.onMove(p, { key: fromKey, name: boxName(fromKey) }, { key: toKey, name: boxName(toKey) }) : true;
      if (res === false || typeof res === 'string') {
        p.perf = +fp[0]; p.pot = +fp[1]; render(focusId);
        var why = typeof res === 'string' ? res : p.name + ' can’t move to ' + boxName(toKey) + '.'; say(why); toast(why); return;
      }
      render(focusId);
      var t = targets[toKey], s = nbStats(people, toKey);
      say('Moved ' + p.name + ' to ' + boxName(toKey) + ', ' + axes(toKey) + '. ' + statText(toKey) + '.' + (t != null && s.share > t ? ' Over the ' + t + '% target.' : ''));
    }
    var spaceDown = false;
    on(el, 'nb', 'click', function (e) {
      var v = e.target.closest('[data-nb-view]');
      if (v) {
        var nv = v.getAttribute('data-nb-view'), was = view; view = nv; cfg.view = nv; table = null; render(); v.focus();
        if (nv !== was) { if (cfg.onView) cfg.onView(nv); el.dispatchEvent(new CustomEvent('n-ninebox-view', { bubbles: true, detail: { view: nv } })); }
        return;
      }
      var chip = e.target.closest('[data-person]'); if (!chip || chip.tagName !== 'BUTTON') return;
      e.stopPropagation(); if (spaceDown || lifted) return;
      if (moveMenu.cur && moveMenu.cur.btn === chip) { closeMoveMenu(); return; }
      var p = byId(chip.getAttribute('data-person')), cur = keyOf(p);
      var order = ['3-3', '2-3', '1-3', '3-2', '2-2', '1-2', '3-1', '2-1', '1-1'];
      moveMenu(el, chip, 'Move ' + p.name, order.map(function (k) { return { label: (k === cur ? 'In ' : 'Move to ') + boxName(k) + (k === cur ? ' now' : ''), sub: axes(k).charAt(0).toUpperCase() + axes(k).slice(1), value: k, disabled: k === cur }; }), function (k) { commit(p, cur, k, p.id); });
    });
    on(el, 'nb', 'change', function (e) {
      var s = e.target.closest('[data-nb-move]'); if (!s) return;
      var p = byId(s.getAttribute('data-nb-move')); commit(p, keyOf(p), s.value, p.id);
    });
    on(el, 'nb', 'keydown', function (e) {
      var chip = e.target.closest && e.target.closest('.n-nbox__chip'); if (!chip) return;
      var p = byId(chip.getAttribute('data-person'));
      if (e.key === ' ' || e.key === 'Spacebar') {
        e.preventDefault(); spaceDown = true;
        if (!lifted) { lifted = { id: p.id, from: keyOf(p) }; render(p.id); say('Picked up ' + p.name + ' in ' + boxName(keyOf(p)) + '. Arrow keys change box, Space drops, Escape cancels.'); }
        else drop();
      } else if (e.key === 'Enter' && lifted) { e.preventDefault(); drop(); }
      else if (e.key === 'Escape' && lifted) { e.preventDefault(); cancel(); }
      else if (lifted && /^Arrow/.test(e.key)) {
        e.preventDefault();
        var perf = p.perf + (e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0), pot = p.pot + (e.key === 'ArrowUp' ? 1 : e.key === 'ArrowDown' ? -1 : 0);
        if (perf < 1 || perf > 3 || pot < 1 || pot > 3) { say('Edge of the grid. ' + p.name + ' is over ' + boxName(keyOf(p)) + '.'); return; }
        p.perf = perf; p.pot = pot; render(p.id); say(p.name + ' over ' + boxName(keyOf(p)) + ', ' + axes(keyOf(p)) + '.');
      }
    });
    /* Space on a button clicks on keyup; Space is pick up and drop here, so that click must not open the menu */
    on(el, 'nb', 'keyup', function (e) { if (e.key === ' ' || e.key === 'Spacebar') { if (e.target.closest && e.target.closest('.n-nbox__chip')) e.preventDefault(); setTimeout(function () { spaceDown = false; }, 0); } });
    function drop() { var l = lifted, p = byId(l.id), to = keyOf(p); lifted = null; var fp = l.from.split('-'); p.perf = +fp[0]; p.pot = +fp[1]; commit(p, l.from, to, p.id); }
    function cancel() { var l = lifted, p = byId(l.id), fp = l.from.split('-'); lifted = null; p.perf = +fp[0]; p.pot = +fp[1]; render(p.id); say('Move cancelled. ' + p.name + ' is back in ' + boxName(l.from) + '.'); }
    body.addEventListener('focusout', function (e) {
      if (rendering || !lifted) return;
      setTimeout(function () { if (lifted && !el.contains(document.activeElement)) cancel(); }, 0);
    });
    dragger(body, {
      item: '.n-nbox__chip', touch: '.n-nbox__chip',
      start: function () { closeMoveMenu(); },
      over: function (x, y) { return $$('.n-nbox', body).filter(function (b) { var r = b.getBoundingClientRect(); return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom; })[0] || null; },
      show: function (b) { $$('.n-nbox.is-target', body).forEach(function (x) { x.classList.remove('is-target'); }); if (b) b.classList.add('is-target'); },
      drop: function (item, b) { var p = byId(item.getAttribute('data-person')); commit(p, keyOf(p), b.getAttribute('data-box'), p.id); }
    });
    render();
    return { people: people, setView: function (v) { view = v; table = null; render(); }, move: function (id, key) { var p = byId(id); commit(p, keyOf(p), key); } };
  }
  NayaNineBox.stats = nbStats;
  NayaNineBox.names = NB_NAMES;

  /* =====================================================================
     Time grid
     cfg: label, date 'YYYY-MM-DD', view 'week' | 'day', days 5 | 7, start 8, end 19 (hours), today, now 'YYYY-MM-DDTHH:MM',
          events [{ date, start, end, title, note, type, allDay, until }], onSlot({ date, time, label }),
          mode 'pick': slots [{ date, start, end }], busy [{ date, start, end, label }], multiple, selected [keys],
          sendLabel(n) -> label, onSend(list), onPick(list),
          onNavigate(date, view) when Previous, Next, Today, a phone day button or Day/Week changes what shows. Keep date and view
            and pass them back on the next mount, so a page re-render stays on the same week (cfg.date and cfg.view are also updated).
     Each callback also fires a bubbling event on el: 'n-timegrid-nav' {date, view}, 'n-timegrid-slot' {slot}, 'n-timegrid-pick' {slots},
          'n-timegrid-send' {slots}. Mounting again on the same element replaces its handlers.
     ===================================================================== */
  /* pure: lanes for overlapping timed events in one day -> [{ ev, lane, lanes }] */
  function lanes(evs) {
    var list = evs.slice().sort(function (a, b) { return mins(a.start) - mins(b.start) || mins(b.end) - mins(a.end); }), out = [], cluster = [], ends = [], clusterEnd = -1;
    function flush() { var n = ends.length; cluster.forEach(function (x) { x.lanes = n; }); cluster = []; ends = []; }
    list.forEach(function (ev) {
      var s = mins(ev.start), e = mins(ev.end);
      if (s >= clusterEnd) { flush(); clusterEnd = -1; }
      var lane = -1; for (var i = 0; i < ends.length; i++) if (ends[i] <= s) { lane = i; break; }
      if (lane < 0) { lane = ends.length; ends.push(e); } else ends[lane] = e;
      var x = { ev: ev, lane: lane, lanes: 1 }; cluster.push(x); out.push(x); clusterEnd = Math.max(clusterEnd, e);
    });
    flush(); return out;
  }
  var slotKey = function (s) { return s.date + 'T' + s.start; };

  function NayaTimeGrid(el, cfg) {
    var uid = el.id || ('ntg' + (++seq)), pick = cfg.mode === 'pick', H0 = (cfg.start == null ? 8 : cfg.start) * 60, H1 = (cfg.end == null ? 19 : cfg.end) * 60, ROWS = (H1 - H0) / 30;
    var st = { date: cfg.date, view: cfg.view || 'week', fd: 0, fr: 0, sel: {}, fslot: null };
    (cfg.selected || []).forEach(function (k) { st.sel[k] = true; });
    var today = cfg.today || (cfg.now ? cfg.now.slice(0, 10) : null), nDays = cfg.days || 5;
    el.classList.add('n-timegrid'); if (pick) el.classList.add('n-timegrid--pick');
    el.innerHTML = '<div data-tg-body></div>' + (pick ? '<div class="n-timegrid__summary"><div role="status" aria-live="polite" data-tg-sum></div><button type="button" class="n-btn n-btn--primary" data-tg-send></button></div>' : '') +
      '<p class="n-timegrid__hint">' + (pick ? 'Arrow keys move between free slots: up and down within a day, left and right across days. Space or Enter picks a slot.' : 'Arrow keys move between half-hour slots. Enter adds an event at that time.') + '</p>';
    var body = $('[data-tg-body]', el), sum = $('[data-tg-sum]', el), send = $('[data-tg-send]', el);
    var monday = function (s) { var d = pDate(s), k = (d.getDay() + 6) % 7; d.setDate(d.getDate() - k); return isoD(d); };
    var isPhone = false;
    function days() { if (st.view === 'day' && !isPhone) return [st.date]; if (isPhone) return [st.date]; var m = monday(st.date), out = []; for (var i = 0; i < nDays; i++) out.push(addDays(m, i)); return out; }
    function weekDays() { var m = monday(st.date), out = []; for (var i = 0; i < nDays; i++) out.push(addDays(m, i)); return out; }
    var timed = function (d) { return (cfg.events || []).filter(function (e) { return !e.allDay && e.date === d; }); };
    var allDay = function (d) { return (cfg.events || []).filter(function (e) { return e.allDay && d >= e.date && d <= (e.until || e.date); }); };
    var slotsOn = function (d) { return (cfg.slots || []).filter(function (s) { return s.date === d; }).sort(function (a, b) { return mins(a.start) - mins(b.start); }); };
    var busyOn = function (d) { return (cfg.busy || []).filter(function (s) { return s.date === d; }); };
    var pos = function (s, e) { return '--t:' + (mins(s) - H0) / 30 + ';--h:' + (mins(e) - mins(s)) / 30; };
    function title() {
      var ds = days();
      if (ds.length === 1) return dayLong(ds[0]) + ' ' + pDate(ds[0]).getFullYear();
      var a = pDate(ds[0]), b = pDate(ds[ds.length - 1]);
      return a.getDate() + (a.getMonth() !== b.getMonth() ? ' ' + MON[a.getMonth()] : '') + ' to ' + b.getDate() + ' ' + MON[b.getMonth()] + ' ' + b.getFullYear();
    }
    function render(refocus) {
      isPhone = phone();
      var ds = days(), step = (st.view === 'day' || isPhone) ? 1 : 7;
      st.fd = Math.max(0, Math.min(st.fd, ds.length - 1)); st.fr = Math.max(0, Math.min(st.fr, ROWS - 1)); /* the roving stop must exist after Week to Day */
      var head = '<div class="n-timegrid__head"><button type="button" class="n-btn n-btn--ghost n-btn--icon" data-tg="prev" aria-label="Previous ' + (step === 1 ? 'day' : 'week') + '">' + icon('chev-l', 'ic--sm') + '</button>' +
        '<h3 id="' + uid + '-t">' + esc(title()) + '</h3><button type="button" class="n-btn n-btn--ghost n-btn--icon" data-tg="next" aria-label="Next ' + (step === 1 ? 'day' : 'week') + '">' + icon('chev-r', 'ic--sm') + '</button>' +
        (today ? '<button type="button" class="n-btn n-btn--secondary n-btn--sm" data-tg="today">Today</button>' : '') +
        (isPhone ? '' : '<div class="n-seg" role="group" aria-label="Time grid view"><button type="button" data-tg="day" aria-pressed="' + (st.view === 'day') + '">Day</button><button type="button" data-tg="week" aria-pressed="' + (st.view === 'week') + '">Week</button></div>') + '</div>';
      var sw = isPhone ? '<div class="n-timegrid__days" role="group" aria-label="Day">' + weekDays().map(function (d) { var x = pDate(d); return '<button type="button" data-tg-day="' + d + '" aria-pressed="' + (d === st.date) + '"' + (d === today ? ' aria-current="date"' : '') + '>' + DOW[x.getDay()] + ' ' + x.getDate() + '</button>'; }).join('') + '</div>' : '';
      var anyAll = ds.some(function (d) { return allDay(d).length; });
      var t = '<div class="n-timegrid__scroll"><table' + (pick ? '' : ' role="grid" aria-readonly="true"') + ' aria-labelledby="' + uid + '-t"' + (ds.length > 1 ? ' style="--tg-min:' + (ds.length * 8 + 5) + 'rem"' : '') + '><colgroup><col class="n-timegrid__tcol">' + ds.map(function () { return '<col>'; }).join('') + '</colgroup>' +
        '<thead><tr><th scope="col"><span class="sr">Time</span></th>' + ds.map(function (d) { var x = pDate(d); return '<th scope="col"' + (d === today ? ' class="is-today" aria-current="date"' : '') + '><span class="n-timegrid__dow">' + DOW[x.getDay()] + '</span><span class="n-timegrid__date">' + x.getDate() + '</span><span class="sr"> ' + MONL[x.getMonth()] + '</span></th>'; }).join('') + '</tr>' +
        (anyAll ? '<tr class="n-timegrid__allday"><th scope="row">All day</th>' + ds.map(function (d) { return '<td>' + allDay(d).map(function (e) { return '<span class="n-ev n-ev--' + esc(e.type || 'event') + '"><span>' + esc(e.title) + '</span></span>'; }).join('') + '</td>'; }).join('') + '</tr>' : '') + '</thead><tbody>';
      for (var r = 0; r < ROWS; r++) {
        var m = H0 + r * 30, hour = m % 60 === 0;
        t += '<tr' + (hour ? ' class="is-hour"' : '') + '><th scope="row">' + (hour ? '<span aria-hidden="true">' + hourLabel(m) + '</span>' : '') + '<span class="sr">' + clock(m, true) + '</span></th>';
        ds.forEach(function (d, di) {
          var wk = pDate(d).getDay() % 6 === 0, cls = [wk ? 'is-weekend' : '', r === 0 ? 'n-timegrid__col' : ''].join(' ').trim(), inner = '';
          if (!pick) {
            var starts = timed(d).filter(function (e) { var s = mins(e.start); return s >= m && s < m + 30; });
            inner += starts.map(function (e) { return '<span class="sr">' + esc((e.title) + ', ' + range(d, e.start, e.end).split(', ')[1]) + (e.note ? '. ' + esc(e.note) : '') + '</span>'; }).join('');
          }
          if (r === 0) inner += layer(d);
          t += '<td' + (cls ? ' class="' + cls + '"' : '') + (pick ? '' : ' role="gridcell" tabindex="' + (di === st.fd && r === st.fr ? 0 : -1) + '" data-d="' + di + '" data-r="' + r + '"') + '>' + inner + '</td>';
        });
        t += '</tr>';
      }
      t += '</tbody></table></div>';
      body.innerHTML = head + sw + t;
      if (pick) summary();
      if (refocus) focusNow(refocus);
    }
    function layer(d) {
      var h = '';
      if (!pick) {
        lanes(timed(d)).forEach(function (x) { var e = x.ev; h += '<div class="n-tev n-ev--' + esc(e.type || 'event') + (mins(e.end) - mins(e.start) <= 30 ? ' n-tev--short' : '') + '" aria-hidden="true" style="' + pos(e.start, e.end) + ';--l:' + (x.lane / x.lanes) + ';--w:' + (1 / x.lanes) + '"><b>' + esc(e.title) + '</b><span>' + esc(range(d, e.start, e.end).split(', ')[1]) + '</span></div>'; });
      } else {
        busyOn(d).forEach(function (b) { h += '<div class="n-slot n-slot--busy" style="' + pos(b.start, b.end) + '"><span aria-hidden="true">Busy' + (b.label ? ' · ' + esc(b.label) : '') + '</span><span class="sr">' + esc(range(d, b.start, b.end)) + ', busy' + (b.label ? ', ' + esc(b.label) : '') + '</span></div>'; });
        slotsOn(d).forEach(function (s) {
          var k = slotKey(s), on = !!st.sel[k];
          h += '<button type="button" class="n-slot" data-slot="' + k + '" style="' + pos(s.start, s.end) + '" aria-pressed="' + on + '" aria-label="' + esc(range(d, s.start, s.end)) + ', free" tabindex="' + (k === st.fslot ? 0 : -1) + '">' + icon('check', 'ic--sm') + '<span aria-hidden="true">' + esc(clock(mins(s.start), ampm(mins(s.start)) !== ampm(mins(s.end))) + ' to ' + clock(mins(s.end), true)) + '</span></button>';
        });
      }
      if (cfg.now && cfg.now.slice(0, 10) === d) { var nm = mins(cfg.now.slice(11, 16)); if (nm >= H0 && nm <= H1) h += '<div class="n-timegrid__now" aria-hidden="true" style="--t:' + (nm - H0) / 30 + '" title="Now, ' + clock(nm, true) + '"></div>'; }
      return h;
    }
    function allSlots() { var out = []; days().forEach(function (d, di) { slotsOn(d).forEach(function (s) { out.push({ s: s, di: di, k: slotKey(s) }); }); }); return out; }
    function chosen() { return (cfg.slots || []).filter(function (s) { return st.sel[slotKey(s)]; }).sort(function (a, b) { return slotKey(a) < slotKey(b) ? -1 : 1; }); }
    function summary() {
      var list = chosen(), n = list.length;
      sum.innerHTML = n ? '<b>' + n + (n === 1 ? ' slot' : ' slots') + ' picked:</b> <ul>' + list.map(function (s) { return '<li>' + esc(range(s.date, s.start, s.end)) + '</li>'; }).join('') + '</ul>' : '<b>No slots picked yet.</b> Pick ' + (cfg.multiple ? 'one or more free slots' : 'a free slot') + '.';
      send.textContent = cfg.sendLabel ? cfg.sendLabel(n) : 'Send ' + n + (n === 1 ? ' slot' : ' slots');
      send.disabled = !n;
      /* keep a roving stop on a slot */
      var all = allSlots(); if (!all.some(function (x) { return x.k === st.fslot; }) && all.length) { st.fslot = all[0].k; var b = $('[data-slot="' + st.fslot + '"]', body); if (b) b.tabIndex = 0; }
    }
    function focusNow(sel) { var f = $(sel, body); if (f) f.focus(); }
    var tgFire = function (name, d) { el.dispatchEvent(new CustomEvent(name, { bubbles: true, detail: d })); };
    function navigated() { cfg.date = st.date; cfg.view = st.view; if (cfg.onNavigate) cfg.onNavigate(st.date, st.view); tgFire('n-timegrid-nav', { date: st.date, view: st.view }); }
    body.addEventListener('click', function (e) {
      var b = e.target.closest('[data-tg]'), dsw = e.target.closest('[data-tg-day]'), slot = e.target.closest('[data-slot]'), cell = e.target.closest('td[role="gridcell"]');
      if (b) {
        var a = b.getAttribute('data-tg'), step = (st.view === 'day' || isPhone) ? 1 : 7;
        if (a === 'prev' || a === 'next') st.date = addDays(st.date, a === 'prev' ? -step : step);
        else if (a === 'today') st.date = today; else st.view = a;
        render('[data-tg="' + a + '"]'); navigated(); return;
      }
      if (dsw) { st.date = dsw.getAttribute('data-tg-day'); render('[data-tg-day="' + st.date + '"]'); navigated(); return; }
      if (slot) {
        var k = slot.getAttribute('data-slot'), on = !st.sel[k];
        if (!cfg.multiple) st.sel = {}; st.sel[k] = on; st.fslot = k;
        render('[data-slot="' + k + '"]'); if (cfg.onPick) cfg.onPick(chosen()); tgFire('n-timegrid-pick', { slots: chosen() }); return;
      }
      if (cell) { st.fd = +cell.getAttribute('data-d'); st.fr = +cell.getAttribute('data-r'); activate(); }
    });
    function activate() {
      var d = days()[st.fd], m = H0 + st.fr * 30;
      $$('td[role="gridcell"]', body).forEach(function (c) { c.tabIndex = (+c.getAttribute('data-d') === st.fd && +c.getAttribute('data-r') === st.fr) ? 0 : -1; });
      var sl = { date: d, time: hhmm(m), label: dayShort(d) + ', ' + clock(m, true) };
      if (cfg.onSlot) cfg.onSlot(sl); tgFire('n-timegrid-slot', { slot: sl });
    }
    body.addEventListener('keydown', function (e) {
      var cell = e.target.closest('td[role="gridcell"]'), slot = e.target.closest('[data-slot]');
      if (cell) {
        var d = +cell.getAttribute('data-d'), r = +cell.getAttribute('data-r'), nd = days().length;
        var mv = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[e.key];
        if (mv) { e.preventDefault(); d = Math.max(0, Math.min(nd - 1, d + mv[0])); r = Math.max(0, Math.min(ROWS - 1, r + mv[1])); }
        else if (e.key === 'Home') { e.preventDefault(); d = 0; }
        else if (e.key === 'End') { e.preventDefault(); d = nd - 1; }
        else if (e.key === 'PageUp') { e.preventDefault(); r = Math.max(0, r - 4); }
        else if (e.key === 'PageDown') { e.preventDefault(); r = Math.min(ROWS - 1, r + 4); }
        else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); st.fd = d; st.fr = r; activate(); return; }
        else return;
        st.fd = d; st.fr = r;
        $$('td[role="gridcell"]', body).forEach(function (c) { c.tabIndex = -1; });
        var t = $('td[data-d="' + d + '"][data-r="' + r + '"]', body); t.tabIndex = 0; t.focus();
      } else if (slot && /^Arrow|Home|End/.test(e.key)) {
        var all = allSlots(), i = all.map(function (x) { return x.k; }).indexOf(slot.getAttribute('data-slot')), cur = all[i], next = null;
        if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
          var same = all.filter(function (x) { return x.di === cur.di; }), j = same.indexOf(cur) + (e.key === 'ArrowDown' ? 1 : -1); next = same[j];
        } else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
          var dir = e.key === 'ArrowRight' ? 1 : -1;
          for (var di = cur.di + dir; di >= 0 && di < days().length && !next; di += dir) {
            var cand = all.filter(function (x) { return x.di === di; });
            if (cand.length) next = cand.reduce(function (a, b) { return Math.abs(mins(b.s.start) - mins(cur.s.start)) < Math.abs(mins(a.s.start) - mins(cur.s.start)) ? b : a; });
          }
        } else next = e.key === 'Home' ? all[0] : all[all.length - 1];
        e.preventDefault();
        if (!next) return;
        st.fslot = next.k; $$('[data-slot]', body).forEach(function (b) { b.tabIndex = b.getAttribute('data-slot') === next.k ? 0 : -1; });
        $('[data-slot="' + next.k + '"]', body).focus();
      }
    });
    if (send) send.addEventListener('click', function () { if (cfg.onSend) cfg.onSend(chosen()); tgFire('n-timegrid-send', { slots: chosen() }); });
    if (hasDoc && W.matchMedia) {
      phoneReg.add(el, function () { render(); });
      if (!phoneReg.hooked) { phoneReg.hooked = true; var mq = W.matchMedia('(max-width:760px)'), fire = function () { phoneReg.each(); }; if (mq.addEventListener) mq.addEventListener('change', fire); else if (mq.addListener) mq.addListener(fire); }
    }
    render();
    return { selected: chosen, date: function () { return st.date; }, view: function () { return st.view; }, setDate: function (d) { st.date = d; cfg.date = d; render(); }, setView: function (v) { st.view = v; cfg.view = v; render(); } };
  }
  NayaTimeGrid.range = range;
  NayaTimeGrid.lanes = lanes;

  W.NayaRating = { init: ratingInit, validate: ratingValidate };
  W.NayaEditor = NayaEditor;
  W.NayaBoard = NayaBoard;
  W.NayaNineBox = NayaNineBox;
  W.NayaTimeGrid = NayaTimeGrid;
})();
