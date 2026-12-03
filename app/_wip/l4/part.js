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
      else if (e.key === 'Backspace' && !input.value && sel.length) { e.preventDefault(); remove(sel[sel.length - 1]); }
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
        var rowH = 36, padL = cfg.padL || 110, padR = 80, n = cfg.categories.length, h = n * rowH + 8, out = '';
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
        ' aria-label="' + esc(g.title + ', ' + g.owner + (g.kind ? ', ' + g.kind : '') + ', ' + st[0] + ', ' + pl + ' ' + p + '%') + '">' +
        '<div class="n-goal" style="--lvl:' + (x.level - 1) + '" aria-hidden="true">' +
          '<span class="n-goal__toggle">' + (kids.length ? icon('chev-d', 'ic--sm') : '') + '</span>' +
          '<span class="n-goal__main"><span class="n-avatar"' + (x.level > 1 ? ' data-tint="' + ((x.level % 3) + 1) + '"' : '') + '>' + esc(initials(g.owner)) + '</span><span><b>' + esc(g.title) + '</b><small>' + esc(sub) + '</small></span></span>' +
          '<span class="n-badge' + (st[1] ? ' n-badge--' + st[1] : '') + '">' + st[0] + '</span>' +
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
    var dlBtn = function () { return '<button type="button" class="n-btn n-btn--primary" data-toast="Downloaded ' + esc(file) + '">' + icon('download', 'ic--sm') + 'Download ' + esc(file) + '</button>'; };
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
  /* the base init wires every .n-combo as a single-select combobox; keep the multi variant out of it */
  UI.init = function (root) {
    var multis = $$('.n-combo--multi', root || document);
    multis.forEach(function (m) { m.classList.remove('n-combo'); });
    if (baseInit) baseInit(root);
    multis.forEach(function (m) { m.classList.add('n-combo'); });
    parts(root);
  };
  UI.multi = multi; UI.compareText = compareText; UI.dock = dock; UI.slider = slider; UI.esign = esign;
  var C = window.NayaChart || (window.NayaChart = {});
  C.dist = dist; C.funnel = funnel; C.stack = stack;
  window.NayaGoals = NayaGoals;
  window.NayaChecklist = NayaChecklist;
  window.NayaViewer = NayaViewer;
  window.NayaComments = NayaComments;
})();
