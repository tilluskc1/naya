/* Naya appearance: Look, Mode, Theme, Text size, Reduce transparency.
   Load in <head> without defer so the page never flashes the wrong look.
   Settings live in this browser (localStorage); the company default look is Glass. */
(function () {
  var KEY = 'naya-appearance';
  var DEFAULTS = { look: 'glass', mode: 'light', theme: 'blue', text: '100', transparency: 'auto' };
  var OPTIONS = {
    look: [['glass', 'Glass'], ['flat', 'Flat']],
    mode: [['light', 'Light'], ['dark', 'Dark'], ['system', 'System']],
    theme: [['blue', 'Blue'], ['steel', 'Steel'], ['green', 'Green'], ['graphite', 'Graphite']],
    text: [['100', 'Default'], ['112.5', 'Large'], ['125', 'Larger']],
    transparency: [['auto', 'Auto'], ['reduced', 'Reduced']]
  };
  var LABELS = { look: 'Look', mode: 'Mode', theme: 'Theme', text: 'Text size', transparency: 'Transparency' };
  var root = document.documentElement;
  var mqDark = window.matchMedia ? matchMedia('(prefers-color-scheme: dark)') : null;
  var mqClear = window.matchMedia ? matchMedia('(prefers-reduced-transparency: reduce)') : null;

  function read() {
    var s = {};
    try { s = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { s = {}; }
    var out = {};
    Object.keys(DEFAULTS).forEach(function (k) {
      var ok = OPTIONS[k].some(function (o) { return o[0] === s[k]; });
      out[k] = ok ? s[k] : DEFAULTS[k];
    });
    return out;
  }
  var state = read();

  function blurSupported() {
    return !!(window.CSS && CSS.supports && (CSS.supports('backdrop-filter', 'blur(1px)') || CSS.supports('-webkit-backdrop-filter', 'blur(1px)')));
  }
  function apply() {
    root.dataset.look = state.look;
    root.dataset.theme = state.theme;
    root.dataset.mode = state.mode === 'system' ? (mqDark && mqDark.matches ? 'dark' : 'light') : state.mode;
    var reduced = state.transparency === 'reduced' || (mqClear && mqClear.matches) || !blurSupported();
    root.dataset.transparency = reduced ? 'reduced' : 'auto';
    root.style.fontSize = state.text + '%';
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { /* settings last until reload */ } }
  function set(key, value) { state[key] = value; save(); apply(); render(); }

  var mounts = [];
  function render() {
    mounts.forEach(function (el, i) {
      el.innerHTML = Object.keys(OPTIONS).map(function (k) {
        var id = 'ap-' + k + (i ? '-' + i : ''); /* unique when two panels are on the page */
        return '<div class="ap-row"><span class="ap-label" id="' + id + '">' + LABELS[k] + '</span><div class="ap-seg" role="group" aria-labelledby="' + id + '">' +
          OPTIONS[k].map(function (o) { return '<button type="button" data-ap="' + k + '" data-v="' + o[0] + '" aria-pressed="' + (state[k] === o[0]) + '">' + o[1] + '</button>'; }).join('') +
          '</div></div>';
      }).join('') + (state.look === 'glass' && root.dataset.transparency === 'reduced' && state.transparency === 'auto'
        ? '<p class="ap-note">Glass panels are opaque on this device (reduced transparency or no blur support).</p>' : '');
    });
  }
  function mount(el) {
    mounts = mounts.filter(function (m) { return m.isConnected; }); /* the app re-renders its panels; drop the old ones */
    if (mounts.indexOf(el) < 0) {
      mounts.push(el);
      el.addEventListener('click', function (ev) {
        var b = ev.target.closest('[data-ap]'); if (!b) return;
        var k = b.getAttribute('data-ap'), v = b.getAttribute('data-v'), had = document.activeElement === b;
        set(k, v);
        if (had) { var n = el.querySelector('[data-ap="' + k + '"][data-v="' + v + '"]'); if (n) n.focus(); } /* re-render replaced the button */
      });
    }
    render();
  }

  if (mqDark && mqDark.addEventListener) mqDark.addEventListener('change', function () { if (state.mode === 'system') apply(); });
  if (mqClear && mqClear.addEventListener) mqClear.addEventListener('change', function () { apply(); render(); });
  apply();
  window.NayaAppearance = { get: function () { return Object.assign({}, state); }, set: set, mount: mount, options: OPTIONS };
})();
