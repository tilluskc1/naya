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
    $$('.n-combo:not(.n-combo--multi)', root).forEach(combo);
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

  /* ---------- 1. multi-select people picker ----------
     Markup: .n-field.n-combo.n-combo--multi > label.n-label[for] + .n-combo__box > (ul.n-combo__chips + input[role=combobox])
             + ul.n-listbox[role=listbox][aria-multiselectable=true] + p.n-combo__count
     cfg: options [{ id, label, sub, group }] (or data-options), selected [ids], max (or data-max), noun ['person', 'people'], onChange(ids) */
  function multi(el, cfg) {
    if (el._nMulti) return el._nMulti;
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
    function changed(msg) { note = msg || ''; render(); if (cfg.onChange) cfg.onChange(sel.slice()); el.dispatchEvent(new CustomEvent('n-change', { detail: sel.slice() })); }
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
    el._nMulti = { get: function () { return sel.slice(); }, set: function (ids) { sel = ids.slice(); build(input.value); changed(''); } };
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
    if (mq.addEventListener) mq.addEventListener('change', apply); else mq.addListener(apply);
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
     button[data-esign="dialog-id"] inside .n-doc__sign; the dialog holds input[type=checkbox] + button[data-esign-confirm]. */
  var esignFor = null;
  function esign(root) {
    $$('[data-esign]', root).forEach(function (b) {
      if (b._nWired) return; b._nWired = true;
      b.addEventListener('click', function () {
        var dlg = document.getElementById(b.getAttribute('data-esign')); if (!dlg) return;
        esignFor = b.closest('.n-doc__sign');
        var cb = $('input[type="checkbox"]', dlg), ok = $('[data-esign-confirm]', dlg); cb.checked = false; ok.disabled = true;
        if (!dlg._nWired) {
          dlg._nWired = true;
          cb.addEventListener('change', function () { ok.disabled = !cb.checked; });
          ok.addEventListener('click', function () {
            var blk = esignFor; if (!blk || !cb.checked) return;
            var who = blk.getAttribute('data-signer') || 'Signer', when = dlg.getAttribute('data-today') || (new Date().getDate() + ' ' + MON[new Date().getMonth()]);
            blk.setAttribute('data-state', 'signed');
            $('.n-doc__sign-line', blk).innerHTML = '<span class="n-doc__sig" aria-hidden="true">' + esc(who) + '</span><span class="sr">Signed by ' + esc(who) + '</span>';
            $('.n-doc__sign-act', blk).innerHTML = '<span class="n-badge n-badge--success">Signed ' + esc(when) + '</span><span class="n-hint">A signed copy goes to ' + esc(who.split(' ')[0]) + ' and HR.</span>';
            NayaUI.close();
            var st = $('.n-doc__sign-act', blk); st.tabIndex = -1; st.focus();
            toast('Offer letter signed. A copy goes to HR.');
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
  function chartMount(el, cfg, o) {
    cfg.format = cfg.format || function (v) { return NUM.format(v); };
    var plot = $('.n-chart__plot', el), lg = $('[data-legend]', el), toggle = $('[data-view]', el), showTable = false;
    if (lg) lg.innerHTML = o.legend || '';
    function render() {
      if (showTable) { plot.innerHTML = o.table(); return; }
      var w = Math.max(280, plot.clientWidth || 600);
      plot.innerHTML = o.svg(w) + '<div class="n-ctip" hidden></div>';
      wireTip(plot, cfg.categories.length, o);
    }
    if (toggle) toggle.addEventListener('click', function (e) { var b = e.target.closest('button'); if (!b) return; showTable = b.getAttribute('data-v') === 'table'; $$('button', toggle).forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); }); render(); });
    if (window.ResizeObserver) { var last = 0; new ResizeObserver(function () { var w = plot.clientWidth; if (Math.abs(w - last) > 8) { last = w; render(); } }).observe(plot); }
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

  /* dist: rating distribution. cfg.target [values per category], cfg.targetName ('Target'), cfg.shortCategories for narrow plots */
  function dist(el, cfg) {
    var s = cfg.series[0], tg = cfg.target || [], tName = cfg.targetName || 'Target', f = function (v) { return cfg.format(v); };
    var diff = function (i, long) { var d = s.values[i] - tg[i]; if (tg[i] == null) return ''; return d === 0 ? 'on target' : Math.abs(d) + (d > 0 ? ' over' : ' under') + (long ? ' target' : ''); };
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
     cfg: label, goals [{ id, title, owner, kind ('Company goal'), status ('not'|'on'|'off'|'done'), progress (0-100, leaves), children, open }]
     A goal with children shows the average of its children (roll-up). Keyboard and fold/unfold as NayaOrg.
     Built as a flat ARIA tree (aria-level, aria-setsize, aria-posinset) so each item's name is only its own row.
     Returns { setProgress(id, value, status), roll(id) }. */
  var GSTATUS = { not: ['Not started', ''], on: ['On track', 'success'], off: ['Off track', 'danger'], done: ['Completed', 'info'] };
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
      return '<li role="treeitem" id="' + base + '-' + esc(g.id) + '" data-g="' + esc(g.id) + '"' + (x.parent ? ' data-parent="' + esc(x.parent.id) + '"' : '') + ' tabindex="-1" aria-level="' + x.level + '" aria-setsize="' + x.size + '" aria-posinset="' + x.pos + '"' +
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
      el.innerHTML = '<ul role="tree" aria-label="' + esc(cfg.label) + '">' + walk(cfg.goals, 1, null, false, []).map(row).join('') + '</ul>';
      var f = focusId && $('[data-g="' + focusId + '"]:not([hidden])', el); f = f || $('[role="treeitem"]', el); f.tabIndex = 0;
      if (refocus) f.focus();
    }
    var visible = function () { return $$('[role="treeitem"]:not([hidden])', el); };
    function focusItem(li) { $$('[role="treeitem"]', el).forEach(function (x) { x.tabIndex = -1; }); li.tabIndex = 0; li.focus(); focusId = li.getAttribute('data-g'); }
    function toggle(li, v) { if (!li.hasAttribute('aria-expanded')) return; var g = find(cfg.goals, li.getAttribute('data-g')); g.open = v == null ? !g.open : v; focusId = g.id; draw(true); }
    el.addEventListener('click', function (e) { var r = e.target.closest('.n-goal'); if (!r) return; var li = r.parentNode; focusId = li.getAttribute('data-g'); if (li.hasAttribute('aria-expanded')) toggle(li); else focusItem(li); });
    el.addEventListener('keydown', function (e) {
      var li = e.target.closest('[role="treeitem"]'); if (!li || li !== e.target) return;
      var vis = visible(), i = vis.indexOf(li), exp = li.getAttribute('aria-expanded');
      if (e.key === 'ArrowDown' && i < vis.length - 1) { e.preventDefault(); focusItem(vis[i + 1]); }
      else if (e.key === 'ArrowUp' && i > 0) { e.preventDefault(); focusItem(vis[i - 1]); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); if (exp === 'false') toggle(li, true); else if (exp === 'true') focusItem(vis[i + 1]); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); if (exp === 'true') toggle(li, false); else { var p = li.getAttribute('data-parent'); if (p) focusItem($('[data-g="' + p + '"]', el)); } }
      else if (e.key === 'Home') { e.preventDefault(); focusItem(vis[0]); }
      else if (e.key === 'End') { e.preventDefault(); focusItem(vis[vis.length - 1]); }
      else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(li); }
    });
    draw();
    return { setProgress: function (id, v, status) { var g = find(cfg.goals, id); if (!g) return; g.progress = v; if (status) g.status = status; draw(el.contains(document.activeElement)); }, roll: function (id) { return roll(find(cfg.goals, id)); } };
  }

  /* ---------- 6. 1:1 agenda and action items ----------
     cfg: label, today 'YYYY-MM-DD', me, people [names], items [{ id, text, owner, due 'YYYY-MM-DD', done }]
     Reorder by drag (grip) or by Move up / Move down buttons; every change is announced. */
  function NayaChecklist(el, cfg) {
    var base = el.id || nid('cl'), items = cfg.items, n = 0, live, dragId = null;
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
          '<button type="button" class="n-btn n-btn--ghost n-btn--icon" data-cl-move="1" aria-label="Move down: ' + esc(it.text) + '"' + (last ? ' disabled' : '') + '>' + icon('chev-d') + '</button></span></li>';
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
    }
    el.addEventListener('click', function (e) { var b = e.target.closest('[data-cl-move]'); if (!b) return; move(b.closest('[data-id]').getAttribute('data-id'), +b.getAttribute('data-cl-move'), true); });
    el.addEventListener('change', function (e) {
      if (!e.target.hasAttribute('data-cl-done')) return; var id = e.target.closest('[data-id]').getAttribute('data-id'), it = items.filter(function (x) { return x.id === id; })[0];
      it.done = e.target.checked; draw('[data-id="' + id + '"] [data-cl-done]'); say((it.done ? 'Marked done: ' : 'Marked not done: ') + it.text);
    });
    $('form', el).addEventListener('submit', function (e) {
      e.preventDefault(); var t = $('#' + base + '-t'), err = $('#' + base + '-e'), v = t.value.trim();
      if (!v) { t.setAttribute('aria-invalid', 'true'); t.setAttribute('aria-describedby', base + '-e'); err.hidden = false; t.focus(); return; }
      t.removeAttribute('aria-invalid'); t.removeAttribute('aria-describedby'); err.hidden = true;
      n++; var it = { id: base + '-i' + n + 'x', text: v, owner: $('#' + base + '-o').value, due: $('#' + base + '-d').value || '', done: false };
      items.push(it); t.value = ''; draw(); t.focus();
      say('Added "' + v + '" for ' + (it.owner === cfg.me ? 'you' : it.owner) + (it.due ? ', due ' + fmt(it.due) : '') + '. Item ' + items.length + ' of ' + items.length + '.');
    });
    /* drag: only from the grip; keyboard and touch use the Move buttons */
    el.addEventListener('pointerdown', function (e) { var g = e.target.closest('.n-checklist__grip'); if (g) g.parentNode.draggable = true; });
    el.addEventListener('dragstart', function (e) { var li = e.target.closest && e.target.closest('[data-id]'); if (!li) return; dragId = li.getAttribute('data-id'); li.classList.add('is-dragging'); e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', dragId); });
    el.addEventListener('dragover', function (e) { if (!dragId) return; var li = e.target.closest('[data-id]'); if (!li) return; e.preventDefault(); $$('.is-over', el).forEach(function (x) { x.classList.remove('is-over'); }); li.classList.add('is-over'); });
    el.addEventListener('drop', function (e) {
      if (!dragId) return; var li = e.target.closest('[data-id]'); e.preventDefault(); if (!li) return;
      var ids = items.map(function (x) { return x.id; }), from = ids.indexOf(dragId), to = ids.indexOf(li.getAttribute('data-id'));
      if (from > -1 && to > -1 && from !== to) { var it = items.splice(from, 1)[0]; items.splice(to, 0, it); draw(); say('Moved "' + it.text + '" to position ' + (to + 1) + ' of ' + items.length + '.'); }
    });
    el.addEventListener('dragend', function () { dragId = null; $$('[data-id]', el).forEach(function (x) { x.draggable = false; x.classList.remove('is-dragging', 'is-over'); }); });
    draw();
    return { items: function () { return items.slice(); }, move: move };
  }

  /* ---------- 7. file viewer shell ----------
     Markup: figure.n-viewer[data-state][data-file] > .n-viewer__bar (file, tools: pages, zoom, download.n-viewer__dl) + .n-viewer__stage (.n-viewer__sheet ...)
     States: ready | loading | error | unsupported. Returns { setState(state) }. */
  var ZOOMS = [0.5, 0.75, 1, 1.25, 1.5, 2];
  function NayaViewer(el) {
    if (el._nViewer) return el._nViewer;
    var stage = $('.n-viewer__stage', el), file = el.getAttribute('data-file') || 'this file', ext = (file.split('.').pop() || '').toLowerCase();
    var pageOut = $('[data-vw-page]', el), zoomOut = $('[data-vw-zoom]', el), live = $('[data-vw-live]', el), z = 2, page = 0;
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
      if (k === 'in' || k === 'out') { z = Math.max(0, Math.min(ZOOMS.length - 1, z + (k === 'in' ? 1 : -1))); stage.style.setProperty('--zoom', ZOOMS[z]); syncTools(); if (live) live.textContent = 'Zoom ' + Math.round(ZOOMS[z] * 100) + '%'; if (b.disabled) $('[data-vw="' + (k === 'in' ? 'out' : 'in') + '"]', el).focus(); }
      else if (k === 'prev' || k === 'next') { page = Math.max(0, Math.min(all.length - 1, page + (k === 'next' ? 1 : -1))); stage.scrollTop = all[page].offsetTop - stage.offsetTop - 16; syncTools(); if (live) live.textContent = 'Page ' + (page + 1) + ' of ' + all.length; if (b.disabled) $('[data-vw="' + (k === 'next' ? 'prev' : 'next') + '"]', el).focus(); }
      else if (k === 'retry') { setState('loading'); if (live) live.textContent = 'Trying again'; setTimeout(function () { setState(content.trim() ? 'ready' : 'error'); if (live) live.textContent = content.trim() ? 'Opened ' + file : 'Still couldn’t open ' + file + '. Download it instead.'; var f = $('.n-viewer__state .n-btn', el) || stage; f.focus(); }, 900); }
    });
    stage.addEventListener('scroll', function () {
      var all = sheets(), top = stage.scrollTop + stage.offsetTop + 40, p = 0;
      all.forEach(function (s, i) { if (s.offsetTop <= top) p = i; });
      if (p !== page) { page = p; syncTools(); }
    });
    if (dl && !dl.hasAttribute('data-toast')) dl.setAttribute('data-toast', 'Downloaded ' + file);
    setState(el.getAttribute('data-state') || 'ready');
    el._nViewer = { setState: setState };
    return el._nViewer;
  }

  /* ---------- 8. record comments with @mentions ----------
     cfg: label, me, people [{ name, sub }], comments [{ id, author, time, text, mine, edited }], empty, placeholder */
  function NayaComments(el, cfg) {
    var base = el.id || nid('cm'), list = cfg.comments, people = cfg.people || [], k = 0, act = -1, hits = [], lastHits = -1;
    list.forEach(function (c) { if (c.id == null) { k++; c.id = base + '-c' + k; } });
    var names = people.map(function (p) { return p.name; }).sort(function (a, b) { return b.length - a.length; });
    function rich(text) {
      var out = esc(text);
      names.forEach(function (nm) { out = out.split('@' + esc(nm)).join('<span class="n-mention">@' + esc(nm) + '</span>'); });
      return out;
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
      '<div class="n-form-foot"><span class="n-hint" id="' + base + '-hint">Type @ and a name to mention someone. They get a notification.</span><button type="submit" class="n-btn n-btn--primary">Post comment</button></div>' +
      '<p class="sr" aria-live="polite" data-cm-live></p></form>';
    var ta = $('#' + tid), lb = $('#' + lid), live = $('[data-cm-live]', el), wrap = $('[data-cm-list]', el);
    var say = function (m) { live.textContent = ''; setTimeout(function () { live.textContent = m; }, 30); };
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
    ta.addEventListener('input', function () { act = 0; showList(); if (ta.value.trim()) { ta.removeAttribute('aria-invalid'); $('#' + base + '-e').hidden = true; } });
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
      var who = names.filter(function (nm) { return v.indexOf('@' + nm) > -1; });
      say('Comment posted.' + (who.length ? ' ' + who.join(' and ') + (who.length === 1 ? ' gets' : ' get') + ' a notification.' : ''));
    });
    wrap.addEventListener('click', function (e) {
      var b = e.target.closest('[data-cm]'); if (!b) return; var li = b.closest('[data-c]'), id = li.getAttribute('data-c'), i = list.map(function (c) { return c.id; }).indexOf(id), c = list[i], a = b.getAttribute('data-cm');
      if (a === 'delete') {
        list.splice(i, 1); draw(); ta.focus();
        toast('Comment deleted', 'Undo', function () { list.splice(Math.min(i, list.length), 0, c); draw('[data-c="' + id + '"] [data-cm="edit"]'); say('Comment restored.'); });
      } else if (a === 'edit') {
        var eid = id + '-edit', txt = $('.n-comment__text', li);
        txt.outerHTML = '<div class="n-comment__edit"><label class="sr" for="' + eid + '">Edit your comment</label><textarea class="n-textarea" id="' + eid + '">' + esc(c.text) + '</textarea><div class="n-form-foot"><button type="button" class="n-btn n-btn--ghost" data-cm="cancel">Cancel</button><button type="button" class="n-btn n-btn--primary" data-cm="save">Save changes</button></div></div>';
        $('.n-comment__acts', li).hidden = true; var t = $('#' + eid); t.focus(); t.setSelectionRange(t.value.length, t.value.length);
      } else if (a === 'cancel') { draw('[data-c="' + id + '"] [data-cm="edit"]'); }
      else if (a === 'save') { var nv = $('textarea', li).value.trim(); if (nv && nv !== c.text) { c.text = nv; c.edited = true; say('Comment updated.'); } draw('[data-c="' + id + '"] [data-cm="edit"]'); }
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
    $$('.n-viewer', root).forEach(NayaViewer);
    $$('.n-combo--multi[data-options]', root).forEach(function (m) { multi(m); });
    esign(root);
  }
  var UI = window.NayaUI || (window.NayaUI = {});
  var baseInit = UI.init;
  /* NayaUI.init also wires these parts (the base init skips .n-combo--multi) */
  UI.init = function (root) { if (baseInit) baseInit(root); parts(root); };
  UI.multi = multi; UI.compareText = compareText; UI.dock = dock; UI.slider = slider; UI.esign = esign;
  var C = window.NayaChart || (window.NayaChart = {});
  C.dist = dist; C.funnel = funnel; C.stack = stack;
  window.NayaGoals = NayaGoals;
  window.NayaChecklist = NayaChecklist;
  window.NayaViewer = NayaViewer;
  window.NayaComments = NayaComments;
})();
