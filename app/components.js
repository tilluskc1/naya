/* =====================================================================
   NAYA COMPONENT BEHAVIOURS · v1.0
   NayaUI.init(root)  wires menus, tabs, segmented controls, dialogs, drawers,
                      toasts, tags, file drop, combobox, command palette,
                      date presets and approval sign-off.
   NayaGrid(el, cfg)  data grid: search, filter chips, sort, select, bulk bar,
                      column visibility, density, paging, pay masking, totals.
   NayaChart.bar/line/hbar/heat(el, cfg)  SVG charts with tooltips,
                      keyboard focus and a table view.
   Icons come from the page's SVG sprite: <use href="#i-name">.
   ===================================================================== */
(function () {
  'use strict';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var esc = function (v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var icon = function (n, cls) { return '<svg class="ic ' + (cls || '') + '" aria-hidden="true"><use href="#i-' + n + '"/></svg>'; };
  var INR = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 });
  var inr = function (n) { return '₹' + INR.format(Math.round(n)); };
  var lakh = function (n) { return '₹' + (n / 1e5).toFixed(1) + ' L'; };
  var FOCUSABLE = 'a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';

  /* ---------- toasts ---------- */
  function toast(msg, action) {
    var region = $('#n-toasts');
    if (!region) { region = document.createElement('div'); region.id = 'n-toasts'; region.className = 'n-toasts'; region.setAttribute('role', 'status'); region.setAttribute('aria-live', 'polite'); document.body.appendChild(region); }
    var t = document.createElement('div'); t.className = 'n-toast';
    t.innerHTML = '<span>' + esc(msg) + '</span>' + (action ? '<button type="button">' + esc(action) + '</button>' : '');
    region.appendChild(t);
    var b = t.querySelector('button'); if (b) b.addEventListener('click', function () { t.remove(); toast('Undone'); });
    setTimeout(function () { t.remove(); }, 4200);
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
  function palette() {
    var el = $('#n-palette'); if (!el) return;
    var input = $('input', el), list = $('ul', el);
    var items = JSON.parse(el.getAttribute('data-items') || '[]'), sel = 0, shown = items;
    function render() {
      var q = input.value.toLowerCase();
      shown = items.filter(function (it) { return it.label.toLowerCase().indexOf(q) > -1; });
      sel = Math.min(sel, Math.max(shown.length - 1, 0));
      list.innerHTML = shown.map(function (it, i) { return '<li role="option" id="pal-' + i + '" aria-selected="' + (i === sel) + '" data-i="' + i + '">' + icon(it.icon || 'search', 'ic--sm') + '<span>' + esc(it.label) + '</span><small>' + esc(it.kind) + '</small></li>'; }).join('') || '<li role="option" aria-selected="false" aria-disabled="true">No results. Try a person, a check or a page.</li>';
      input.setAttribute('aria-activedescendant', shown.length ? 'pal-' + sel : '');
    }
    function go(i) { var it = shown[i]; if (!it) return; closeOverlay(); toast('Opened ' + it.label); }
    input.addEventListener('input', function () { sel = 0; render(); });
    input.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowDown') { e.preventDefault(); sel = Math.min(sel + 1, shown.length - 1); render(); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); sel = Math.max(sel - 1, 0); render(); }
      else if (e.key === 'Enter') { e.preventDefault(); go(sel); }
    });
    list.addEventListener('click', function (e) { var li = e.target.closest('[data-i]'); if (li) go(+li.getAttribute('data-i')); });
    el._open = function (opener) { input.value = ''; sel = 0; render(); openOverlay(el, opener); input.focus(); };
  }

  /* ---------- init: delegated wiring ---------- */
  function init(root) {
    root = root || document;
    $$('.n-combo', root).forEach(combo);
    palette();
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
  function selectTab(tab) {
    var list = tab.closest('[role="tablist"]');
    $$('[role="tab"]', list).forEach(function (t) { var on = t === tab; t.setAttribute('aria-selected', on); t.tabIndex = on ? 0 : -1; var p = $('#' + t.getAttribute('aria-controls')); if (p) p.hidden = !on; });
  }

  /* ---------- data grid ---------- */
  function NayaGrid(el, cfg) {
    var st = { q: '', filter: 'all', sort: { k: cfg.sortKey || cfg.columns[0].k, d: 1 }, page: 0, size: cfg.pageSize || 10, sel: {}, hide: {}, dense: false, showPay: false };
    var cols = cfg.columns;
    el.innerHTML =
      '<div class="n-toolbar">' +
        '<label class="n-affix n-affix--icon">' + icon('search', 'ic--sm') + '<span class="sr">Search people</span><input class="n-input" type="search" placeholder="Search name, ID or team" data-g="q"></label>' +
        '<div class="n-row" role="group" aria-label="Filter by status" data-g="filters"></div>' +
        '<span class="n-spacer"></span>' +
        '<label class="n-switch"><input type="checkbox" role="switch" data-g="pay">Show pay</label>' +
        '<div class="n-menu-wrap"><button type="button" class="n-btn n-btn--secondary n-btn--sm" aria-haspopup="menu" aria-expanded="false" aria-controls="' + el.id + '-cols">' + icon('columns', 'ic--sm') + 'Columns</button>' +
          '<div class="n-menu" role="menu" id="' + el.id + '-cols" hidden style="right:0;top:calc(100% + 4px)">' + cols.filter(function (c) { return c.hideable; }).map(function (c) { return '<button type="button" role="menuitemcheckbox" aria-checked="true" data-col="' + c.k + '">' + icon('check', 'ic--sm') + esc(c.label) + '</button>'; }).join('') +
          '<hr><button type="button" role="menuitemcheckbox" aria-checked="false" data-dense>' + icon('check', 'ic--sm') + 'Compact rows</button></div></div>' +
        '<button type="button" class="n-btn n-btn--secondary n-btn--sm" data-toast="Exported 72 rows to CSV">' + icon('download', 'ic--sm') + 'Export</button>' +
      '</div>' +
      '<div class="n-bulk" data-g="bulk" hidden></div>' +
      '<div class="n-table-wrap" tabindex="0" role="region" aria-label="' + esc(cfg.label) + '"><table class="n-table" data-g="table"><caption class="sr">' + esc(cfg.label) + '. Column headers with buttons are sortable.</caption><thead></thead><tbody></tbody><tfoot></tfoot></table></div>' +
      '<div class="n-table-foot"><span class="n-muted" data-g="count" aria-live="polite"></span><nav class="n-pager" aria-label="Pages" data-g="pager"></nav></div>';
    var table = $('[data-g="table"]', el);
    function rows() {
      var q = st.q.toLowerCase();
      var r = cfg.rows.filter(function (x) { return (st.filter === 'all' || x.status === st.filter) && (!q || (x.name + ' ' + x.id + ' ' + x.team + ' ' + x.city).toLowerCase().indexOf(q) > -1); });
      var k = st.sort.k, d = st.sort.d;
      return r.sort(function (a, b) { return (a[k] > b[k] ? 1 : a[k] < b[k] ? -1 : 0) * d; });
    }
    function cell(c, x) {
      if (c.k === 'name') return '<div class="n-person"><span class="n-avatar n-avatar--sm" data-tint="' + (x.id.charCodeAt(6) % 3 + 1) + '" aria-hidden="true">' + esc(x.name.split(' ').map(function (p) { return p[0]; }).join('').slice(0, 2)) + '</span><span><b>' + esc(x.name) + '</b><small>' + esc(x.id) + '</small></span></div>';
      if (c.k === 'status') { var tone = { Ready: 'success', Check: 'warning', Blocked: 'danger', Held: 'info' }[x.status] || ''; return '<span class="n-badge n-badge--' + tone + '">' + esc(x.status) + '</span>'; }
      if (c.money) return st.showPay ? inr(x[c.k]) : '<span class="n-masked" aria-label="Hidden. Needs payroll access.">••••••</span>';
      return esc(x[c.k]);
    }
    function draw() {
      var all = rows(), pages = Math.max(1, Math.ceil(all.length / st.size)); st.page = Math.min(st.page, pages - 1);
      var view = all.slice(st.page * st.size, st.page * st.size + st.size);
      var vis = cols.filter(function (c) { return !st.hide[c.k]; });
      var allSel = view.length && view.every(function (x) { return st.sel[x.id]; }), someSel = view.some(function (x) { return st.sel[x.id]; });
      $('thead', table).innerHTML = '<tr><th class="n-cb" scope="col"><input type="checkbox" aria-label="Select all on this page" data-g="all"' + (allSel ? ' checked' : '') + '></th>' + vis.map(function (c) {
        var sort = st.sort.k === c.k ? (st.sort.d > 0 ? 'ascending' : 'descending') : 'none';
        return '<th scope="col" class="' + (c.money || c.num ? 'n-r' : '') + '" aria-sort="' + sort + '"><button type="button" data-sort="' + c.k + '">' + esc(c.label) + icon('chev', 'ic--sm') + '</button></th>';
      }).join('') + '<th scope="col"><span class="sr">Actions</span></th></tr>';
      var a = $('[data-g="all"]', table); if (a) a.indeterminate = someSel && !allSel;
      $('tbody', table).innerHTML = view.length ? view.map(function (x) {
        return '<tr aria-selected="' + !!st.sel[x.id] + '"><td class="n-cb"><input type="checkbox" aria-label="Select ' + esc(x.name) + '" data-id="' + x.id + '"' + (st.sel[x.id] ? ' checked' : '') + '></td>' + vis.map(function (c) { return '<td class="' + (c.money || c.num ? 'n-r' : '') + '">' + cell(c, x) + '</td>'; }).join('') +
          '<td class="n-r"><button type="button" class="n-btn n-btn--ghost n-btn--sm n-btn--icon" aria-label="More for ' + esc(x.name) + '" data-toast="Opened ' + esc(x.name) + '">' + icon('more', 'ic--sm') + '</button></td></tr>';
      }).join('') : '<tr><td colspan="' + (vis.length + 2) + '"><div class="n-empty"><span class="n-empty__icon">' + icon('search') + '</span><h3>No one matches</h3><p>Try another name, or clear the status filter.</p></div></td></tr>';
      var sum = function (k) { return all.reduce(function (s, x) { return s + x[k]; }, 0); };
      $('tfoot', table).innerHTML = '<tr><td></td>' + vis.map(function (c, i) { return '<td class="' + (c.money ? 'n-r' : '') + '">' + (i === 0 ? 'Total · ' + all.length + ' people' : c.money ? (st.showPay ? inr(sum(c.k)) : '<span class="n-masked" aria-label="Hidden">••••••</span>') : '') + '</td>'; }).join('') + '<td></td></tr>';
      var counts = {}; cfg.rows.forEach(function (x) { counts[x.status] = (counts[x.status] || 0) + 1; });
      $('[data-g="filters"]', el).innerHTML = [['all', 'All', cfg.rows.length]].concat(cfg.statuses.map(function (s) { return [s, s, counts[s] || 0]; })).map(function (f) { return '<button type="button" class="n-filter" aria-pressed="' + (st.filter === f[0]) + '" data-filter="' + f[0] + '">' + f[1] + ' <span class="n-count">' + f[2] + '</span></button>'; }).join('');
      var n = Object.keys(st.sel).filter(function (k) { return st.sel[k]; }).length, bulk = $('[data-g="bulk"]', el);
      bulk.hidden = !n; bulk.innerHTML = n ? '<b>' + n + ' selected</b><button type="button" class="n-btn n-btn--secondary n-btn--sm" data-toast="Reminder drafted for ' + n + ' people">' + icon('bell', 'ic--sm') + 'Remind</button><button type="button" class="n-btn n-btn--secondary n-btn--sm" data-toast="Flagged ' + n + ' people for review">Flag for review</button><button type="button" class="n-btn n-btn--ghost n-btn--sm" data-g="clear">Clear</button>' : '';
      $('[data-g="count"]', el).textContent = all.length ? 'Showing ' + (st.page * st.size + 1) + '–' + (st.page * st.size + view.length) + ' of ' + all.length : 'No results';
      var pg = ''; for (var i = 0; i < pages; i++) pg += '<button type="button" class="n-btn n-btn--ghost n-btn--sm" data-page="' + i + '"' + (i === st.page ? ' aria-current="page"' : '') + ' aria-label="Page ' + (i + 1) + '">' + (i + 1) + '</button>';
      $('[data-g="pager"]', el).innerHTML = '<button type="button" class="n-btn n-btn--ghost n-btn--sm n-btn--icon" data-page="prev" aria-label="Previous page"' + (st.page === 0 ? ' disabled' : '') + '>' + icon('chev-l', 'ic--sm') + '</button>' + pg + '<button type="button" class="n-btn n-btn--ghost n-btn--sm n-btn--icon" data-page="next" aria-label="Next page"' + (st.page >= pages - 1 ? ' disabled' : '') + '>' + icon('chev-r', 'ic--sm') + '</button>';
      table.setAttribute('data-density', st.dense ? 'compact' : 'comfortable');
    }
    el.addEventListener('input', function (e) { if (e.target.getAttribute('data-g') === 'q') { st.q = e.target.value; st.page = 0; draw(); } });
    el.addEventListener('change', function (e) {
      var t = e.target;
      if (t.getAttribute('data-g') === 'pay') { st.showPay = t.checked; draw(); }
      else if (t.getAttribute('data-g') === 'all') { var all = rows().slice(st.page * st.size, st.page * st.size + st.size); all.forEach(function (x) { st.sel[x.id] = t.checked; }); draw(); }
      else if (t.hasAttribute('data-id')) { st.sel[t.getAttribute('data-id')] = t.checked; draw(); }
    });
    el.addEventListener('click', function (e) {
      var t = e.target;
      var s = t.closest('[data-sort]'); if (s) { var k = s.getAttribute('data-sort'); st.sort = { k: k, d: st.sort.k === k ? -st.sort.d : 1 }; draw(); var b = $('[data-sort="' + k + '"]', el); if (b) b.focus(); return; }
      var f = t.closest('[data-filter]'); if (f) { st.filter = f.getAttribute('data-filter'); st.page = 0; draw(); var nb = $('[data-filter="' + st.filter + '"]', el); if (nb) nb.focus(); return; }
      var p = t.closest('[data-page]'); if (p && !p.disabled) { var v = p.getAttribute('data-page'); st.page = v === 'prev' ? st.page - 1 : v === 'next' ? st.page + 1 : +v; draw(); return; }
      var c = t.closest('[data-col]'); if (c) { st.hide[c.getAttribute('data-col')] = c.getAttribute('aria-checked') === 'true'; draw(); return; }
      if (t.closest('[data-dense]')) { st.dense = !st.dense; draw(); return; }
      if (t.closest('[data-g="clear"]')) { st.sel = {}; draw(); }
    });
    draw();
  }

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
            cells += '<td class="' + cls + '"><button type="button" class="n-day" data-day="' + k2 + '" tabindex="' + (k2 === st.focus ? 0 : -1) + '" aria-pressed="' + (k2 === st.sel) + '" aria-label="' + esc(label(day, ev)) + '"' + (k2 === cfg.today ? ' aria-current="date"' : '') + '><span class="n-day__num" aria-hidden="true">' + day.getDate() + '</span>' +
              ev.slice(0, 2).map(chip).join('') + (ev.length > 2 ? '<span class="n-more" aria-hidden="true">+' + (ev.length - 2) + ' more</span>' : '') +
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
    var tree = el.querySelector('.n-org'), find = el.querySelector('[data-org-find]'), count = 0;
    function size(n) { return (n.reports || []).reduce(function (a, c) { return a + 1 + size(c); }, 0); }
    function node(n, level, open) {
      count++;
      var kids = n.reports || [], total = size(n), id = el.id + '-n' + count;
      var initials = n.open ? '+' : n.name.split(' ').map(function (p) { return p[0]; }).join('').slice(0, 2);
      return '<li role="treeitem" id="' + id + '" tabindex="-1" aria-level="' + level + '" aria-label="' + esc((n.open ? 'Open role: ' : '') + n.name + ', ' + n.title + (kids.length ? ', ' + total + ' in team' : '') + (n.status ? ', ' + n.status : '')) + '"' + (kids.length ? ' aria-expanded="' + open + '"' : '') + ' data-name="' + esc(n.name.toLowerCase()) + '">' +
        '<div class="n-node' + (n.open ? ' n-node--open' : '') + (level === 1 ? ' n-node--root' : '') + '" aria-hidden="true">' +
          '<span class="n-avatar n-avatar--lg"' + (n.open ? ' data-tint="1"' : level > 2 ? ' data-tint="' + (count % 3 + 1) + '"' : '') + '>' + esc(initials) + '</span>' +
          '<span><b>' + esc(n.name) + '</b><small>' + esc(n.title) + '</small></span>' +
          (n.status ? '<span class="n-badge n-badge--' + (n.tone || 'info') + '">' + esc(n.status) + '</span>' : '') +
          (kids.length ? '<span class="n-node__toggle">' + icon('chev-d') + total + '</span>' : '') +
        '</div>' +
        (kids.length ? '<ul role="group">' + kids.map(function (c) { return node(c, level + 1, false); }).join('') + '</ul>' : '') + '</li>';
    }
    tree.innerHTML = '<ul role="tree" aria-label="' + esc(cfg.label) + '">' + node(cfg.root, 1, true) + '</ul>';
    var items = function () { return Array.prototype.slice.call(tree.querySelectorAll('[role="treeitem"]')).filter(function (li) { var p = li.parentNode.closest('[role="treeitem"]'); while (p) { if (p.getAttribute('aria-expanded') === 'false') return false; p = p.parentNode.closest('[role="treeitem"]'); } return true; }); };
    function focusItem(li) { tree.querySelectorAll('[role="treeitem"]').forEach(function (x) { x.tabIndex = -1; }); li.tabIndex = 0; li.focus(); }
    var firstItem = tree.querySelector('[role="treeitem"]'); firstItem.tabIndex = 0;
    function toggle(li, v) { if (!li.hasAttribute('aria-expanded')) return; li.setAttribute('aria-expanded', v == null ? li.getAttribute('aria-expanded') !== 'true' : v); }
    function centre(li) { var n = li.querySelector('.n-node'), r = n.getBoundingClientRect(), t = tree.getBoundingClientRect(); tree.scrollLeft += (r.left + r.width / 2) - (t.left + t.width / 2); }
    tree.addEventListener('click', function (e) { var n = e.target.closest('.n-node'); if (!n) return; var li = n.parentNode; toggle(li); focusItem(li); centre(li); });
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
      else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(li); centre(li); }
    });
    if (find) find.addEventListener('input', function () {
      var q = find.value.trim().toLowerCase(); tree.querySelectorAll('.n-node.is-hit').forEach(function (n) { n.classList.remove('is-hit'); });
      var out = el.querySelector('[data-org-result]'); if (!q) { out.textContent = ''; return; }
      var hit = Array.prototype.slice.call(tree.querySelectorAll('[role="treeitem"]')).filter(function (li) { return li.getAttribute('data-name').indexOf(q) > -1; })[0];
      if (!hit) { out.textContent = 'No one matches "' + find.value + '".'; return; }
      var p = hit.parentNode.closest('[role="treeitem"]'); while (p) { p.setAttribute('aria-expanded', 'true'); p = p.parentNode.closest('[role="treeitem"]'); }
      hit.querySelector('.n-node').classList.add('is-hit'); hit.scrollIntoView({ block: 'nearest', inline: 'center' });
      out.textContent = 'Found ' + hit.getAttribute('aria-label').split(',')[0] + '.';
    });
  }

  window.NayaUI = { init: init, toast: toast, open: openOverlay, close: closeOverlay, inr: inr, lakh: lakh };
  window.NayaGrid = NayaGrid;
  window.NayaChart = { bar: bar, line: line, hbar: hbar, heat: heat };
  window.NayaCalendar = NayaCalendar;
  window.NayaOrg = NayaOrg;
})();
