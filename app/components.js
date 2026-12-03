/* =====================================================================
   NAYA COMPONENT BEHAVIOURS · v1.4 · release candidate · 3 Dec 2026
   NayaUI.init(root)  wires menus, tabs, segmented controls, dialogs, drawers,
                      toasts, tags, file drop, combobox, command palette,
                      date presets and approval sign-off. NayaUI.tabsCue(el) adds n-tabs--more-start/-end when a tab strip overflows.
   NayaGrid(el, cfg)  data grid: search, filter chips, sort, select, bulk bar,
                      column visibility, density, paging, pay masking, totals.
   NayaChart.bar/line/hbar/heat(el, cfg)  SVG charts with tooltips,
                      keyboard focus and a table view.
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
  var FOCUSABLE = 'a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';

  /* ---------- toasts ---------- */
  /* toast(msg) or toast(msg, actionLabel, onAction): the action button calls onAction (e.g. a real undo). At most 3 stay on screen. */
  function toast(msg, action, onAction) {
    var region = $('#n-toasts');
    if (!region) { region = document.createElement('div'); region.id = 'n-toasts'; region.className = 'n-toasts'; region.setAttribute('role', 'status'); region.setAttribute('aria-live', 'polite'); document.body.appendChild(region); }
    var t = document.createElement('div'); t.className = 'n-toast';
    t.innerHTML = '<span>' + esc(msg) + '</span>' + (action ? '<button type="button">' + esc(action) + '</button>' : '');
    region.appendChild(t);
    var b = t.querySelector('button'); if (b) b.addEventListener('click', function () { t.remove(); if (typeof onAction === 'function') onAction(); else toast('Undone'); });
    while (region.children.length > 3) region.removeChild(region.firstChild);
    setTimeout(function () { t.remove(); }, action ? 8000 : 4200);
  }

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
    var el = $('#n-palette'); if (!el) return;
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
    $$('.n-combo', root).forEach(combo);
    palette();
    $$('.n-tabs', root).forEach(tabsCue);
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
    $$('[role="tab"]', root).forEach(function (tab) { tab.addEventListener('click', function () { selectTab(tab); }); });
    $$('.n-drop', root).forEach(function (d) {
      var input = $('input[type="file"]', d), out = $('[data-file]', d);
      ['dragenter', 'dragover'].forEach(function (e) { d.addEventListener(e, function (ev) { ev.preventDefault(); d.setAttribute('data-over', 'true'); }); });
      ['dragleave', 'drop'].forEach(function (e) { d.addEventListener(e, function (ev) { ev.preventDefault(); d.setAttribute('data-over', 'false'); if (e === 'drop' && ev.dataTransfer.files[0]) out.textContent = 'Selected: ' + ev.dataTransfer.files[0].name; }); });
      input.addEventListener('change', function () { if (input.files[0]) out.textContent = 'Selected: ' + input.files[0].name; });
    });
    $$('[data-sign]', root).forEach(function (box) {
      var cb = $('input[type="checkbox"]', box), btn = $('[data-approve]', box);
      var sync = function () { btn.disabled = !cb.checked; };
      cb.addEventListener('change', sync); sync();
      btn.addEventListener('click', function () { toast('Approved run v1. Rohit Sen can now review it.'); });
    });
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
      el._cue = true; el.addEventListener('scroll', set, { passive: true }); window.addEventListener('resize', set);
      if (window.ResizeObserver) new ResizeObserver(set).observe(el);
    }
    set();
  }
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
          col.edit { type: 'select' | 'text' | 'number', options: ['A', ...] or [{ value, label }] }: the cell becomes a button (Enter or click opens the editor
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
      var o = (c.edit.options || []).map(function (x) { return typeof x === 'object' ? x : { value: x, label: x }; });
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
    ['click', 'change', 'input'].forEach(function (ev) { el.addEventListener(ev, on); });
    el.addEventListener('n-table-edit', function (e) {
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
  function mountChart(el, cfg, drawSvg) {
    cfg.format = cfg.format || function (v) { return INR.format(v); };
    var plot = $('.n-chart__plot', el), lg = $('[data-legend]', el), toggle = $('[data-view]', el), showTable = false;
    if (lg) lg.innerHTML = legend(cfg.series);
    function render() {
      if (showTable) { plot.innerHTML = tableView(cfg); return; }
      var w = Math.max(280, plot.clientWidth || 600);
      plot.innerHTML = drawSvg(w) + '<div class="n-ctip" hidden></div>';
      wireTip(plot, cfg);
    }
    if (toggle) toggle.addEventListener('click', function (e) { var b = e.target.closest('button'); if (!b) return; showTable = b.getAttribute('data-v') === 'table'; $$('button', toggle).forEach(function (x) { x.setAttribute('aria-pressed', x === b); }); render(); });
    if (window.ResizeObserver) { var last = 0; new ResizeObserver(function () { var w = plot.clientWidth; if (Math.abs(w - last) > 8) { last = w; render(); } }).observe(plot); }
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
  function heat(el, cfg) {
    var plot = $('.n-chart__plot', el), steps = ['--seq-100', '--seq-200', '--seq-300', '--seq-400', '--seq-500', '--seq-600'];
    var cells = '', lead = cfg.firstWeekday;
    ['M', 'T', 'W', 'T', 'F', 'S', 'S'].forEach(function (d) { cells += '<i class="is-empty" aria-hidden="true" style="font-weight:600;color:var(--chart-ink-soft)">' + d + '</i>'; });
    for (var k = 0; k < lead; k++) cells += '<i class="is-empty" aria-hidden="true"></i>';
    cfg.values.forEach(function (v, i) {
      if (v == null) { cells += '<i role="img" aria-label="' + (i + 1) + ' Nov: no working day" style="background:var(--surface-3);color:var(--text-muted)">' + (i + 1) + '</i>'; return; }
      var s = steps[Math.min(steps.length - 1, Math.floor(v * steps.length))], dark = steps.indexOf(s) >= 3;
      cells += '<i role="img" aria-label="' + (i + 1) + ' Nov: ' + Math.round(v * 100) + '% present" title="' + (i + 1) + ' Nov · ' + Math.round(v * 100) + '% present" style="background:var(' + s + ');color:' + (dark ? 'var(--n-0)' : 'var(--n-950)') + '">' + (i + 1) + '</i>';
    });
    plot.innerHTML = '<div class="n-heat" style="grid-template-columns:repeat(7,minmax(0,2.75rem))">' + cells + '</div>';
    var lg = $('[data-legend]', el); if (lg) lg.innerHTML = '<div class="n-heat-legend"><span>Fewer present</span>' + steps.map(function (s) { return '<i style="background:var(' + s + ')"></i>'; }).join('') + '<span>More present</span></div>';
  }


  /* ---------- calendar ---------- */
  var MONTHS = ['January','February','March','April','May','June','July','August','September','October','November','December'];
  var DOWS = ['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'];
  var iso = function (d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  function NayaCalendar(el, cfg) {
    var st = { y: cfg.year, m: cfg.month, view: 'month', sel: cfg.today, focus: cfg.today };
    var types = cfg.types;
    function evOn(day) {
      return cfg.events.filter(function (e) { var end = e.end || e.date; return day >= e.date && day <= end; });
    }
    function chip(e) { return '<span class="n-ev" style="--ev:' + types[e.type].color + '"><span>' + esc(e.title) + '</span></span>'; }
    function label(d, evs) { return DOWS[(d.getDay() + 6) % 7] + ' ' + d.getDate() + ' ' + MONTHS[d.getMonth()] + (evs.length ? ', ' + evs.map(function (e) { return e.title + ' (' + types[e.type].label + ')'; }).join('; ') : ', nothing scheduled'); }
    function detail(day) {
      var d = new Date(day + 'T00:00:00'), evs = evOn(day);
      return '<h4>' + DOWS[(d.getDay() + 6) % 7] + ', ' + d.getDate() + ' ' + MONTHS[d.getMonth()] + '</h4>' + (evs.length ? '<ul class="n-list">' + evs.map(function (e) { return '<li><span class="n-ev" style="--ev:' + types[e.type].color + ';width:auto">' + esc(types[e.type].label) + '</span><span><b>' + esc(e.title) + '</b><small>' + esc(e.note || '') + '</small></span><span></span></li>'; }).join('') + '</ul>' : '<p class="n-muted">Nothing scheduled. Everyone is expected in.</p>');
    }
    function draw(refocus) {
      var first = new Date(st.y, st.m, 1), lead = (first.getDay() + 6) % 7, start = new Date(st.y, st.m, 1 - lead);
      var head = '<div class="n-cal__head"><button type="button" class="n-btn n-btn--ghost n-btn--icon n-btn--sm" data-cal="prev" aria-label="Previous month">' + icon('chev-l', 'ic--sm') + '</button><h3 aria-live="polite">' + MONTHS[st.m] + ' ' + st.y + '</h3><button type="button" class="n-btn n-btn--ghost n-btn--icon n-btn--sm" data-cal="next" aria-label="Next month">' + icon('chev-r', 'ic--sm') + '</button><button type="button" class="n-btn n-btn--secondary n-btn--sm" data-cal="today">Today</button>' +
        '<div class="n-seg" role="group" aria-label="Calendar view"><button type="button" data-cal="month" aria-pressed="' + (st.view === 'month') + '">Month</button><button type="button" data-cal="agenda" aria-pressed="' + (st.view === 'agenda') + '">Agenda</button></div></div>' +
        '<div class="n-cal__legend">' + Object.keys(types).map(function (k) { return '<span><i style="background:' + types[k].color + '"></i>' + esc(types[k].label) + '</span>'; }).join('') + '</div>';
      var body;
      if (st.view === 'agenda') {
        var days = []; for (var d = new Date(st.y, st.m, 1); d.getMonth() === st.m; d.setDate(d.getDate() + 1)) { var k = iso(d), evs = evOn(k); if (evs.length) days.push([new Date(d), evs]); }
        body = '<ul class="n-agenda">' + days.map(function (x) { return '<li><time datetime="' + iso(x[0]) + '">' + DOWS[(x[0].getDay() + 6) % 7].slice(0, 3) + ' ' + x[0].getDate() + ' ' + MONTHS[x[0].getMonth()].slice(0, 3) + '</time><div class="n-evs">' + x[1].map(chip).join('') + '</div></li>'; }).join('') + '</ul>';
      } else {
        var rows = '';
        for (var w = 0; w < 6; w++) {
          var cells = '';
          for (var i = 0; i < 7; i++) {
            var day = new Date(start); day.setDate(start.getDate() + w * 7 + i); var k2 = iso(day), ev = evOn(k2), out = day.getMonth() !== st.m;
            var cls = [i > 4 ? 'is-weekend' : '', out ? 'is-out' : '', k2 === cfg.today ? 'is-today' : ''].join(' ');
            /* no aria-label: the name is built from the visible text (number, event titles, "+N more") and then a hidden full description, so it starts with what is on screen */
            cells += '<td class="' + cls + '"><button type="button" class="n-day" data-day="' + k2 + '" tabindex="' + (k2 === st.focus ? 0 : -1) + '" aria-pressed="' + (k2 === st.sel) + '"' + (k2 === cfg.today ? ' aria-current="date"' : '') + '><span class="n-day__num">' + day.getDate() + '</span> ' +
              ev.slice(0, 2).map(function (e) { return chip(e) + ' '; }).join('') + (ev.length > 2 ? '<span class="n-more">+' + (ev.length - 2) + ' more</span> ' : '') + '<span class="sr">. ' + esc(label(day, ev)) + '</span>' +
              '<span class="n-day__dots" aria-hidden="true">' + ev.slice(0, 3).map(function (e) { return '<i style="--ev:' + types[e.type].color + '"></i>'; }).join('') + '</span></button></td>';
          }
          rows += '<tr>' + cells + '</tr>';
          var next = new Date(start); next.setDate(start.getDate() + (w + 1) * 7); if (next.getMonth() !== st.m && w >= 3) break;
        }
        body = '<table><caption class="sr">' + MONTHS[st.m] + ' ' + st.y + '. Use arrow keys to move between days, Enter to see details.</caption><thead><tr>' + DOWS.map(function (d) { return '<th scope="col"><abbr title="' + d + '">' + d.slice(0, 3) + '</abbr></th>'; }).join('') + '</tr></thead><tbody>' + rows + '</tbody></table>';
      }
      el.innerHTML = head + body + '<div class="n-cal__detail" aria-live="polite">' + detail(st.sel) + '</div>';
      if (refocus) { var f = el.querySelector('[data-day="' + st.focus + '"]'); if (f) f.focus(); }
    }
    function move(days) {
      var d = new Date(st.focus + 'T00:00:00'); d.setDate(d.getDate() + days); st.focus = iso(d);
      if (d.getMonth() !== st.m || d.getFullYear() !== st.y) { st.y = d.getFullYear(); st.m = d.getMonth(); }
      draw(true);
    }
    el.addEventListener('click', function (e) {
      var b = e.target.closest('[data-cal]'), day = e.target.closest('[data-day]');
      if (day) { st.sel = st.focus = day.getAttribute('data-day'); draw(true); return; }
      if (!b) return; var a = b.getAttribute('data-cal');
      if (a === 'prev' || a === 'next') { var d = new Date(st.y, st.m + (a === 'prev' ? -1 : 1), 1); st.y = d.getFullYear(); st.m = d.getMonth(); st.focus = iso(d); }
      else if (a === 'today') { var t = new Date(cfg.today + 'T00:00:00'); st.y = t.getFullYear(); st.m = t.getMonth(); st.focus = st.sel = cfg.today; }
      else st.view = a;
      draw(); var again = el.querySelector('[data-cal="' + a + '"]'); if (again) again.focus();
    });
    el.addEventListener('keydown', function (e) {
      if (!e.target.closest('[data-day]')) return;
      var k = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: 7, ArrowUp: -7 }[e.key];
      if (k) { e.preventDefault(); move(k); }
      else if (e.key === 'Home') { e.preventDefault(); var d = new Date(st.focus + 'T00:00:00'); move(-((d.getDay() + 6) % 7)); }
      else if (e.key === 'End') { e.preventDefault(); var d2 = new Date(st.focus + 'T00:00:00'); move(6 - (d2.getDay() + 6) % 7); }
    });
    draw();
  }

  /* ---------- org chart ---------- */
  function NayaOrg(el, cfg) {
    /* cfg.onOpen(person): called when a node is activated (click or Enter). The same moment fires a bubbling 'n-org-open' event on el, detail { person }.
       With onOpen set, click and Enter open the person and only the count chip (or ArrowRight/ArrowLeft, Space) folds a team; without it they fold as before. */
    var tree = el.querySelector('.n-org'), find = el.querySelector('[data-org-find]'), count = 0, byId = {};
    function size(n) { return (n.reports || []).reduce(function (a, c) { return a + 1 + size(c); }, 0); }
    function node(n, level, open) {
      count++;
      var kids = n.reports || [], total = size(n), id = el.id + '-n' + count; byId[id] = n;
      var initials = n.open ? '+' : n.name.split(' ').map(function (p) { return p[0]; }).join('').slice(0, 2);
      /* the name is built from the visible text (aria-labelledby lists the text spans of the node and of its team in screen order, never the avatar initials), so it always contains what is shown inside the item */
      return '<li role="treeitem" id="' + id + '" tabindex="-1" aria-level="' + level + '"' + (kids.length ? ' aria-expanded="' + open + '"' : '') + ' data-name="' + esc(n.name.toLowerCase()) + '">' +
        ' <div class="n-node' + (n.open ? ' n-node--open' : '') + (level === 1 ? ' n-node--root' : '') + '">' +
          '<span class="n-avatar n-avatar--lg" aria-hidden="true"' + (n.open ? ' data-tint="1"' : level > 2 ? ' data-tint="' + (count % 3 + 1) + '"' : '') + ' data-i="' + esc(initials) + '"></span>' +
          '<span data-nm><b>' + esc(n.name) + '</b> <small>' + esc(n.title) + '</small>' + (n.open ? '<span class="sr"> Open role</span>' : '') + '</span> ' +
          (n.status ? '<span data-nm class="n-badge n-badge--' + (n.tone || 'info') + '">' + esc(n.status) + '</span> ' : '') +
          (kids.length ? '<span data-nm class="n-node__toggle">' + icon('chev-d') + total + '</span>' : '') +
        '</div>' +
        (kids.length ? '<ul role="group">' + kids.map(function (c) { return node(c, level + 1, false); }).join('') + '</ul>' : '') + '</li>';
    }
    tree.innerHTML = '<ul role="tree" aria-label="' + esc(cfg.label) + '">' + node(cfg.root, 1, true) + '</ul>';
    var nmN = 0; Array.prototype.forEach.call(tree.querySelectorAll('[data-nm]'), function (x) { x.id = el.id + '-m' + (++nmN); });
    /* each item is named by the text spans it shows (its own and those of any open team below it), so the name always holds what is on screen */
    function relabel() {
      Array.prototype.forEach.call(tree.querySelectorAll('[role="treeitem"]'), function (li) {
        var ids = Array.prototype.filter.call(li.querySelectorAll('[data-nm]'), function (x) {
          for (var p = x.closest('[role="treeitem"]'); p && p !== li; p = p.parentNode.closest('[role="treeitem"]')) { var q = p.parentNode.closest('[role="treeitem"]'); if (q && q.getAttribute('aria-expanded') === 'false') return false; }
          return true;
        }).map(function (x) { return x.id; });
        li.setAttribute('aria-labelledby', ids.join(' '));
      });
    }
    relabel();
    var items = function () { return Array.prototype.slice.call(tree.querySelectorAll('[role="treeitem"]')).filter(function (li) { var p = li.parentNode.closest('[role="treeitem"]'); while (p) { if (p.getAttribute('aria-expanded') === 'false') return false; p = p.parentNode.closest('[role="treeitem"]'); } return true; }); };
    function focusItem(li) { tree.querySelectorAll('[role="treeitem"]').forEach(function (x) { x.tabIndex = -1; }); li.tabIndex = 0; li.focus(); }
    var firstItem = tree.querySelector('[role="treeitem"]'); firstItem.tabIndex = 0;
    function toggle(li, v) { if (!li.hasAttribute('aria-expanded')) return; li.setAttribute('aria-expanded', v == null ? li.getAttribute('aria-expanded') !== 'true' : v); relabel(); }
    function centre(li) { var n = li.querySelector('.n-node'), r = n.getBoundingClientRect(), t = tree.getBoundingClientRect(); tree.scrollLeft += (r.left + r.width / 2) - (t.left + t.width / 2); }
    function open(li) { var person = byId[li.id]; if (!person || person.open) return; if (cfg.onOpen) cfg.onOpen(person); el.dispatchEvent(new CustomEvent('n-org-open', { bubbles: true, detail: { person: person } })); }
    tree.addEventListener('click', function (e) {
      var n = e.target.closest('.n-node'); if (!n) return; var li = n.parentNode;
      if (!cfg.onOpen || e.target.closest('.n-node__toggle')) { toggle(li); centre(li); } focusItem(li); open(li);
    });
    requestAnimationFrame(function () { centre(firstItem); });
    tree.addEventListener('keydown', function (e) {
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
    if (find) find.addEventListener('input', function () {
      var q = find.value.trim().toLowerCase(); tree.querySelectorAll('.n-node.is-hit').forEach(function (n) { n.classList.remove('is-hit'); });
      var out = el.querySelector('[data-org-result]'); if (!q) { out.textContent = ''; return; }
      var hit = Array.prototype.slice.call(tree.querySelectorAll('[role="treeitem"]')).filter(function (li) { return li.getAttribute('data-name').indexOf(q) > -1; })[0];
      if (!hit) { out.textContent = 'No one matches "' + find.value + '".'; return; }
      var p = hit.parentNode.closest('[role="treeitem"]'); while (p) { p.setAttribute('aria-expanded', 'true'); p = p.parentNode.closest('[role="treeitem"]'); }
      relabel();
      hit.querySelector('.n-node').classList.add('is-hit'); hit.scrollIntoView({ block: 'nearest', inline: 'center' });
      out.textContent = 'Found ' + hit.querySelector('b').textContent + '.';
    });
  }

  window.NayaUI = { init: init, tabsCue: tabsCue, toast: toast, open: openOverlay, close: closeOverlay, inr: inr, lakh: lakh };
  window.NayaTable = NayaTable;
  window.NayaChart = { bar: bar, line: line, hbar: hbar, heat: heat };
  window.NayaCalendar = NayaCalendar;
  window.NayaOrg = NayaOrg;
})();
