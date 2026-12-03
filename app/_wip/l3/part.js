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
    return /^(https?:\/\/[^\/\s]|mailto:[^\s])/i.test(v) ? v : '';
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
    document.addEventListener('selectionchange', sync);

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
    W.addEventListener('pointermove', function (e) {
      if (!st || e.pointerId !== st.id) return;
      if (!st.on) { if (Math.abs(e.clientX - st.x) + Math.abs(e.clientY - st.y) < 6) return; begin(e); }
      e.preventDefault();
      ghost.style.left = (e.clientX - st.ox) + 'px'; ghost.style.top = (e.clientY - st.oy) + 'px';
      st.t = o.over(e.clientX, e.clientY, st.it); o.show(st.t);
    }, { passive: false });
    W.addEventListener('pointerup', function (e) { if (st && e.pointerId === st.id) end(true); });
    W.addEventListener('pointercancel', function (e) { if (st && e.pointerId === st.id) end(false); });
    W.addEventListener('keydown', function (e) { if (e.key === 'Escape' && st && st.on) { e.preventDefault(); end(false); } });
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
     cfg: label, help, columns [{ id, title, note, cards [{ id, name, role, tag, tone, days, photo }] }],
          noun ['candidate', 'candidates'], staleDays (10), onMove(card, from, to, index) -> false | 'reason' to veto,
          onOpen(card)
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
    var lifted = null, rendering = false;
    el.classList.add('n-board'); el.setAttribute('role', 'region'); el.setAttribute('aria-label', cfg.label);
    el.innerHTML = '<p class="n-board__help" id="' + uid + '-help">' + esc(cfg.help || 'To move a card with the keyboard, focus it and press Space. Arrow keys move it between and within stages, Space drops it, Escape cancels. Or use the Move to menu on each card.') + '</p><div class="n-board__cols" data-cols></div>';
    var host = $('[data-cols]', el), say = liveRegion(el);
    function find(id) { for (var c = 0; c < cols.length; c++) for (var i = 0; i < cols[c].cards.length; i++) if (cols[c].cards[i].id === id) return { c: c, i: i, card: cols[c].cards[i] }; return null; }
    var daysText = function (d) { return d === 0 ? 'New today' : d === 1 ? '1 day in stage' : d + ' days in stage'; };
    var count = function (n) { return n + ' ' + (n === 1 ? noun[0] : noun[1]); };
    function where(id) { var p = find(id); return cols[p.c].title + ', position ' + (p.i + 1) + ' of ' + cols[p.c].cards.length; }
    function cardHtml(card, c, i) {
      var n = cols[c].cards.length, isStale = card.days >= stale;
      var label = card.name + ', ' + card.role + (card.tag ? ', ' + card.tag : '') + ', ' + (isStale ? 'waiting ' + card.days + ' days' : daysText(card.days)) + '. ' + cols[c].title + ', ' + (i + 1) + ' of ' + n + '.';
      return '<li class="n-board__card' + (lifted && lifted.id === card.id ? ' is-lifted' : '') + '" data-card="' + esc(card.id) + '">' +
        '<div class="n-board__grab" role="button" tabindex="0" aria-roledescription="movable card" aria-describedby="' + uid + '-help" aria-label="' + esc(label) + '"' + (lifted && lifted.id === card.id ? ' aria-pressed="true"' : '') + '>' +
          '<span class="n-avatar"' + (card.tint ? ' data-tint="' + card.tint + '"' : '') + ' aria-hidden="true">' + esc(initials(card.name)) + '</span>' +
          '<b>' + esc(card.name) + '</b><small>' + esc(card.role) + '</small>' +
          '<span class="n-board__meta">' + (card.tag ? '<span class="n-badge n-badge--' + (card.tone || 'plain') + '">' + esc(card.tag) + '</span>' : '') + (isStale ? '<span class="n-badge n-badge--warning">Waiting ' + card.days + ' days</span>' : '<span>' + daysText(card.days) + '</span>') + '</span>' +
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
      var res = cfg.onMove ? cfg.onMove(card, from, to, moved.index) : true;
      if (res === false || typeof res === 'string') {
        cols = before; render(card.id, focusMenu);
        var why = typeof res === 'string' ? res : card.name + ' can’t move to ' + to.title + '.';
        say(why + ' ' + card.name + ' is back in ' + where(card.id) + '.'); toast(why); return;
      }
      if (moved.from !== moved.to) card.days = 0;
      render(card.id, focusMenu);
      say('Moved ' + card.name + ' to ' + where(card.id) + '.');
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
        e.preventDefault(); if (lifted) drop(); else if (cfg.onOpen) cfg.onOpen(p.card);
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
          names { 'PERF-POT': 'Box name' }, view 'grid' | 'list', onMove(person, from, to) -> false | 'reason'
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
          return '<li><button type="button" class="n-nbox__chip' + (lifted && lifted.id === x.id ? ' is-lifted' : '') + '" data-person="' + esc(x.id) + '" aria-haspopup="menu" aria-expanded="false" aria-describedby="' + uid + '-help" aria-label="' + esc(x.name + ', ' + x.role + ', in ' + boxName(k)) + '"' + (lifted && lifted.id === x.id ? ' aria-pressed="true"' : '') + '>' +
            '<span class="n-avatar n-avatar--sm" aria-hidden="true">' + esc(initials(x.name)) + '</span><span class="n-nbox__name" aria-hidden="true">' + esc(x.name.split(' ')[0]) + '</span></button></li>';
        }).join('') + '</ul>' : '<p class="n-nbox__none">No one in this box</p>') + '</div>';
    }
    function render(focusId) {
      rendering = true;
      $$('[data-nb-view]', el).forEach(function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-nb-view') === view ? 'true' : 'false'); });
      if (view === 'grid') {
        var h = '<div class="n-ninebox__grid" role="group" aria-labelledby="' + uid + '-t"><div class="n-ninebox__ytitle" aria-hidden="true">Potential</div>';
        [3, 2, 1].forEach(function (pot) { h += '<div class="n-ninebox__ylab" data-pot="' + pot + '" aria-hidden="true">' + LV[pot - 1].charAt(0).toUpperCase() + LV[pot - 1].slice(1) + ' potential</div>'; [1, 2, 3].forEach(function (perf) { h += boxHtml(perf + '-' + pot); }); });
        [1, 2, 3].forEach(function (perf) { h += '<div class="n-ninebox__xlab" data-perf="' + perf + '" aria-hidden="true">' + LV[perf - 1].charAt(0).toUpperCase() + LV[perf - 1].slice(1) + '</div>'; });
        body.innerHTML = h + '<div class="n-ninebox__xtitle" aria-hidden="true">Performance</div></div>';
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
    var skipClick = 0;
    el.addEventListener('click', function (e) {
      var v = e.target.closest('[data-nb-view]');
      if (v) { view = v.getAttribute('data-nb-view'); table = null; render(); v.focus(); return; }
      var chip = e.target.closest('[data-person]'); if (!chip || chip.tagName !== 'BUTTON') return;
      e.stopPropagation(); if (Date.now() - skipClick < 400 || lifted) return;
      if (moveMenu.cur && moveMenu.cur.btn === chip) { closeMoveMenu(); return; }
      var p = byId(chip.getAttribute('data-person')), cur = keyOf(p);
      var order = ['3-3', '2-3', '1-3', '3-2', '2-2', '1-2', '3-1', '2-1', '1-1'];
      moveMenu(el, chip, 'Move ' + p.name, order.map(function (k) { return { label: (k === cur ? 'In ' : 'Move to ') + boxName(k) + (k === cur ? ' now' : ''), sub: axes(k).charAt(0).toUpperCase() + axes(k).slice(1), value: k, disabled: k === cur }; }), function (k) { commit(p, cur, k, p.id); });
    });
    el.addEventListener('change', function (e) {
      var s = e.target.closest('[data-nb-move]'); if (!s) return;
      var p = byId(s.getAttribute('data-nb-move')); commit(p, keyOf(p), s.value, p.id);
    });
    el.addEventListener('keydown', function (e) {
      var chip = e.target.closest && e.target.closest('.n-nbox__chip'); if (!chip) return;
      var p = byId(chip.getAttribute('data-person'));
      if (e.key === ' ' || e.key === 'Spacebar') {
        e.preventDefault(); skipClick = Date.now();
        if (!lifted) { lifted = { id: p.id, from: keyOf(p) }; render(p.id); say('Picked up ' + p.name + ' in ' + boxName(keyOf(p)) + '. Arrow keys change box, Space drops, Escape cancels.'); }
        else drop();
      } else if (e.key === 'Enter' && lifted) { e.preventDefault(); skipClick = Date.now(); drop(); }
      else if (e.key === 'Escape' && lifted) { e.preventDefault(); cancel(); }
      else if (lifted && /^Arrow/.test(e.key)) {
        e.preventDefault();
        var perf = p.perf + (e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0), pot = p.pot + (e.key === 'ArrowUp' ? 1 : e.key === 'ArrowDown' ? -1 : 0);
        if (perf < 1 || perf > 3 || pot < 1 || pot > 3) { say('Edge of the grid. ' + p.name + ' is over ' + boxName(keyOf(p)) + '.'); return; }
        p.perf = perf; p.pot = pot; render(p.id); say(p.name + ' over ' + boxName(keyOf(p)) + ', ' + axes(keyOf(p)) + '.');
      }
    });
    el.addEventListener('keyup', function (e) { if ((e.key === ' ' || e.key === 'Spacebar') && e.target.closest && e.target.closest('.n-nbox__chip')) e.preventDefault(); });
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
          sendLabel(n) -> label, onSend(list), onPick(list)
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
        lanes(timed(d)).forEach(function (x) { var e = x.ev; h += '<div class="n-tev n-ev--' + esc(e.type || 'event') + '" aria-hidden="true" style="' + pos(e.start, e.end) + ';--l:' + (x.lane / x.lanes) + ';--w:' + (1 / x.lanes) + '"><b>' + esc(e.title) + '</b><span>' + esc(range(d, e.start, e.end).split(', ')[1]) + '</span></div>'; });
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
    body.addEventListener('click', function (e) {
      var b = e.target.closest('[data-tg]'), dsw = e.target.closest('[data-tg-day]'), slot = e.target.closest('[data-slot]'), cell = e.target.closest('td[role="gridcell"]');
      if (b) {
        var a = b.getAttribute('data-tg'), step = (st.view === 'day' || isPhone) ? 1 : 7;
        if (a === 'prev' || a === 'next') st.date = addDays(st.date, a === 'prev' ? -step : step);
        else if (a === 'today') st.date = today; else st.view = a;
        render('[data-tg="' + a + '"]'); return;
      }
      if (dsw) { st.date = dsw.getAttribute('data-tg-day'); render('[data-tg-day="' + st.date + '"]'); return; }
      if (slot) {
        var k = slot.getAttribute('data-slot'), on = !st.sel[k];
        if (!cfg.multiple) st.sel = {}; st.sel[k] = on; st.fslot = k;
        render('[data-slot="' + k + '"]'); if (cfg.onPick) cfg.onPick(chosen()); return;
      }
      if (cell) { st.fd = +cell.getAttribute('data-d'); st.fr = +cell.getAttribute('data-r'); activate(); }
    });
    function activate() {
      var d = days()[st.fd], m = H0 + st.fr * 30;
      $$('td[role="gridcell"]', body).forEach(function (c) { c.tabIndex = (+c.getAttribute('data-d') === st.fd && +c.getAttribute('data-r') === st.fr) ? 0 : -1; });
      if (cfg.onSlot) cfg.onSlot({ date: d, time: hhmm(m), label: dayShort(d) + ', ' + clock(m, true) });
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
    if (send) send.addEventListener('click', function () { if (cfg.onSend) cfg.onSend(chosen()); });
    if (hasDoc && W.matchMedia) { var mq = W.matchMedia('(max-width:760px)'); var re = function () { render(); }; if (mq.addEventListener) mq.addEventListener('change', re); else if (mq.addListener) mq.addListener(re); }
    render();
    return { selected: chosen, setDate: function (d) { st.date = d; render(); }, setView: function (v) { st.view = v; render(); } };
  }
  NayaTimeGrid.range = range;
  NayaTimeGrid.lanes = lanes;

  W.NayaRating = { init: ratingInit, validate: ratingValidate };
  W.NayaEditor = NayaEditor;
  W.NayaBoard = NayaBoard;
  W.NayaNineBox = NayaNineBox;
  W.NayaTimeGrid = NayaTimeGrid;
})();
