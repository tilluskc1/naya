/* Naya module screen: onboarding. Registers with NayaApp.register; loads after app/screens.js.
   Routes: #onboarding (Joiners), #onboarding-offboarding, #onboarding-plan-<joiner>, #onboarding-exit-<person>. */
(function () {
  'use strict';
  var D = window.NayaData, O = D.onboard;
  var TABS = [['joiners', 'Joiners'], ['offboarding', 'Offboarding']];
  var timer = null, editor = null;
  var first = function (n) { return String(n || '').split(' ')[0]; };

  function esc(v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  var STAGE_TONE = { 'Pre-boarding': 'info', 'First week': 'info', 'First month': 'plain', 'Done': 'success' };
  var DOC_TONE = function (s) { return { 'Signed': 'success', 'Verified': 'success', 'Needs check': 'warning', 'Waiting for signature': 'warning', 'Not submitted': 'danger', 'Expiring soon': 'warning', 'Expired': 'danger' }[s] || ''; };
  var personOf = function (j) { return D.person[j.personId || j.id] || { name: j.name }; };
  var mgrName = function (id) { return D.person[id] ? D.person[id].name : 'Not set'; };
  var plural = function (n, one, many) { return n + ' ' + (n === 1 ? one : many || one + 's'); };
  var managers = function () { return D.people.filter(function (p) { return p.secRole === 'Manager' || p.secRole === 'HR User'; }); };

  /* a date in a table: the year shows when it isn't this year */
  var dateY = function (api, k) { return api.dayLabel(k) + (String(k).slice(0, 4) !== D.today.slice(0, 4) ? ' ' + String(k).slice(0, 4) : ''); };
  function stat(label, value, hint) { return '<div class="n-kpi"><dt class="n-kpi__label">' + esc(label) + '</dt><dd class="n-kpi__value">' + value + '</dd>' + (hint ? '<dd class="n-kpi__hint">' + esc(hint) + '</dd>' : '') + '</div>'; }

  /* "Starting this week" as O.counts() counts it: from today to Sunday of this week (weeks run Monday to Sunday) */
  function startsThisWeek(j) {
    var dow = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].indexOf(O.label(D.today).slice(0, 3)), mon = O.addDays(D.today, -dow), sun = O.addDays(mon, 6);
    return j.start >= D.today && j.start >= mon && j.start <= sun;
  }

  /* ---------- Joiners tab ---------- */
  function joinersPanel(api) {
    var c = O.counts();
    var tiles = '<dl class="n-kpis">' + stat('Starting this week', c.startingThisWeek) + stat('In pre-boarding', c.preboarding) + stat('In first week', c.firstWeek) + stat('Overdue tasks', c.overdue) + '</dl>';
    var table = api.table('onboarding-joiners', {
      label: 'Joiners', rowHeader: true, sort: 'start', rows: O.joiners,
      views: [['all', 'All joiners', function () { return true; }], ['pre', 'Pre-boarding', function (j) { return O.stageOf(j) === 'Pre-boarding'; }], ['late', 'Has overdue tasks', function (j) { return O.overdueOf(j).length > 0; }], ['week', 'Starting this week', startsThisWeek]],
      empty: 'No joiners match.',
      cols: [
        { k: 'name', label: 'Person', fixed: true, fmt: function (j) { return '<button type="button" class="n-tb__person" data-mact="plan" data-v="' + esc(j.id) + '">' + api.avatar(personOf(j), 'n-avatar--sm') + '<span>' + esc(j.name) + '</span></button>'; } },
        { k: 'position', label: 'Role', filter: true },
        { k: 'manager', label: 'Manager', filter: true, get: function (j) { return mgrName(j.managerId); } },
        { k: 'start', label: 'Start date', fmt: function (j) { return esc(dateY(api, j.start)); }, csv: function (j) { return j.start; }, find: function (j) { return dateY(api, j.start) + ' ' + j.start; } },
        { k: 'stage', label: 'Stage', filter: true, get: function (j) { return O.stageOf(j); }, fmt: function (j) { return api.badge(O.stageOf(j), STAGE_TONE[O.stageOf(j)]); } },
        { k: 'progress', label: 'Progress', get: function (j) { return O.progressOf(j).pct; }, fmt: function (j) { var p = O.progressOf(j); return esc(p.done + ' of ' + p.total + ' tasks'); }, csv: function (j) { var p = O.progressOf(j); return p.done + ' of ' + p.total; } },
        { k: 'blocked', label: 'Blocked on', get: function (j) { var b = O.blockedOn(j); return b ? b.who : 'Nothing'; }, fmt: function (j) { var b = O.blockedOn(j); return b ? '<span class="ob-block"><b>' + esc(b.who) + '</b><small>' + esc(b.what) + '</small></span>' : '<span class="n-muted">Nothing</span>'; }, csv: function (j) { var b = O.blockedOn(j); return b ? b.who + ': ' + b.what : ''; } }
      ] });
    return tiles + '<section class="n-plate ob-table" aria-label="Joiners">' + table + '</section>';
  }

  /* ---------- Offboarding tab ---------- */
  function exitsPanel(api) {
    var ex = O.exits, soon = ex.filter(function (e) { return e.lwd <= O.addDays(D.today, 30); }).length, un = ex.filter(function (e) { return e.lwdStatus !== 'Confirmed'; }).length;
    var tiles = '<dl class="n-kpis">' + stat('Serving notice', ex.length) + stat('Leaving in 30 days', soon) + stat('Last day not confirmed', un) + stat('Settlements in December run', ex.filter(function (e) { return e.lwd.slice(0, 7) === '2026-12'; }).length) + '</dl>';
    var table = api.table('onboarding-exits', {
      label: 'Exits', rowHeader: true, sort: 'lwd', rows: ex,
      cols: [
        { k: 'name', label: 'Person', fixed: true, get: function (e) { return D.person[e.id].name; }, fmt: function (e) { var p = D.person[e.id]; return '<button type="button" class="n-tb__person" data-mact="exit" data-v="' + esc(e.id) + '">' + api.avatar(p, 'n-avatar--sm') + '<span>' + esc(p.name) + '</span></button>'; } },
        { k: 'role', label: 'Role', filter: true, get: function (e) { return D.person[e.id].position; } },
        { k: 'reason', label: 'Reason' },
        { k: 'notice', label: 'Notice period', get: function (e) { return e.notice + ' days'; } },
        { k: 'lwd', label: 'Last working day', fmt: function (e) { return esc(dateY(api, e.lwd)) + ' ' + api.badge(e.lwdStatus, e.lwdStatus === 'Confirmed' ? 'success' : 'warning'); }, csv: function (e) { return e.lwd + ' ' + e.lwdStatus; }, find: function (e) { return api.dayLabel(e.lwd) + ' ' + e.lwd + ' ' + e.lwdStatus; } },
        { k: 'progress', label: 'Exit tasks', get: function (e) { return O.progressOf(e).pct; }, fmt: function (e) { var p = O.progressOf(e); return esc(p.done + ' of ' + p.total + ' done'); }, csv: function (e) { var p = O.progressOf(e); return p.done + ' of ' + p.total; } }
      ] });
    return tiles + '<section class="n-plate ob-table" aria-label="Exits">' + table + '</section>';
  }

  /* ---------- the joiner plan ---------- */
  function summary(api, j, p) {
    var s = O.stageOf(j), b = O.blockedOn(j), d = O.daysToStart(j), per = O.progressOf(j);
    var startNote = d > 0 ? 'in ' + plural(d, 'day') : d === 0 ? 'today' : plural(-d, 'day') + ' ago';
    return '<section class="n-plate ob-sum" aria-label="Joiner summary"><div class="ob-sum__top"><div class="ob-sum__who">' + api.avatar(personOf(j), '') + '<p class="n-muted">' + esc(j.position) + ' · ' + esc(j.department) + ' · ' + esc(j.location) + '</p></div>' +
      '<div class="ob-sum__tags">' + api.badge(s, STAGE_TONE[s]) + (j.fromCandidate ? api.badge('Hired through Hiring', 'plain') : '') + (j.personId ? '<button type="button" class="n-btn n-btn--secondary n-btn--sm" data-go="person-' + esc(j.personId) + '">Open profile</button>' : '<button type="button" class="n-btn n-btn--ghost n-btn--sm" data-mact="remove" id="ob-remove" aria-haspopup="dialog">Remove plan</button>') + '</div></div>' +
      '<dl class="n-dl n-dl--grid"><div><dt>Starts</dt><dd>' + esc(api.dayLabel(j.start)) + ', ' + startNote + '</dd></div><div><dt>Manager</dt><dd>' + esc(mgrName(j.managerId)) + '</dd></div><div><dt>Email</dt><dd>' + esc(j.email || 'Not set') + '</dd></div>' +
      '<div><dt>Blocked on</dt><dd>' + (b ? esc(b.who) + ': ' + esc(b.what) : 'Nothing') + '</dd></div>' +
      (j.personId ? '' : '<div><dt>Annual CTC agreed at offer</dt><dd class="ob-pay">' + (j.ctc ? esc(api.money(j.ctc)) : '<span>Not on record. Letters wait for it.</span>') + '<button type="button" class="n-btn n-btn--secondary n-btn--sm" data-mact="pay" id="ob-pay" aria-haspopup="dialog">' + (j.ctc ? 'Change pay' : 'Record pay') + '</button></dd></div>') + '</dl>' +
      '<div data-prog>' + progress(per, O.overdueOf(j).length) + '</div></section>';
  }
  function progress(per, late) {
    return '<div class="n-progress"><div class="n-progress__top"><span>' + per.done + ' of ' + per.total + ' tasks done' + (late ? ', ' + late + ' overdue' : '') + '</span></div><div class="n-bar' + (per.pct === 100 ? ' n-bar--success' : '') + '" role="progressbar" aria-label="Tasks done" aria-valuemin="0" aria-valuemax="' + per.total + '" aria-valuenow="' + per.done + '" aria-valuetext="' + per.done + ' of ' + per.total + ' tasks done"><i style="width:' + per.pct + '%"></i></div></div>';
  }

  function docsPlate(api, j) {
    var docs = D.docs ? D.docs.ofPerson(O.keyOf(j)) : [], open = docs.filter(function (d) { return d.status === 'Not submitted' || d.status === 'Needs check'; }).length;
    return '<section class="n-plate" aria-labelledby="ob-docs"><div class="psec__top"><h2 class="psec__h" id="ob-docs">Documents to collect</h2>' + (open ? '<button type="button" class="n-btn n-btn--secondary n-btn--sm" data-go="documents-request-' + esc(O.keyOf(j)) + '" aria-haspopup="dialog">Request documents</button>' : '') + '</div>' +
      (docs.length ? '<ul class="n-entries">' + docs.map(function (d) {
        var w = D.docs.waitingOn(d), sub = d.status === 'Waiting for signature' && w ? 'Waiting for ' + w.name : d.date ? d.category + ' · ' + dateY(api, d.date) : d.category;
        return '<li><button type="button" class="n-entry" data-go="documents-doc-' + esc(d.id) + '"><span class="n-entry__t">' + esc(d.title) + '<small class="n-entry__s">' + esc(sub) + '</small></span>' + api.badge(d.status, DOC_TONE(d.status)) + '</button></li>';
      }).join('') + '</ul>' : api.nEmpty('No documents yet', 'Documents appear here once the employee record exists.')) + '</section>';
  }

  function draftsPlate(api, j) {
    var ds = O.draftsOf(j);
    if (!ds.length) return '';
    return '<section class="n-plate" aria-labelledby="ob-drafts"><h2 class="psec__h" id="ob-drafts">Drafts to review</h2><p class="psec__p muted">Naya wrote these. Nothing leaves until you confirm each one.</p><ul class="n-entries ob-drafts">' + ds.map(function (d) {
      return '<li class="ob-draft"><div class="ob-draft__h"><b>' + esc(d.title) + '</b>' + (d.sent ? api.badge('Sent ' + d.sent.at.split(', ')[0], 'success') : api.badge('Draft', 'warning')) + '</div><p class="n-muted">' + esc(d.via) + ' to ' + esc(d.to) + '</p><p class="ob-draft__t">' + esc((d.sent ? d.sent.text || d.text : d.text)) + '</p>' +
        (d.sent ? (d.undoable ? '<button type="button" class="n-btn n-btn--ghost n-btn--sm" data-mact="withdraw" data-v="' + d.key + '">Withdraw</button>' : '') : '<button type="button" class="n-btn n-btn--secondary n-btn--sm" data-mact="review" data-v="' + d.key + '" id="rev-' + d.key + '">Review and send</button>') + '</li>';
    }).join('') + '</ul></section>';
  }

  function planPage(api, id) {
    var j = O.joinerById(id);
    if (!j) return '<section class="screen" aria-label="Joiner">' + api.head('Joiner not found', '', { back: true }) + api.nEmpty('This joiner is not in onboarding', 'They may have been removed. Go back to the list.') + '</section>';
    var groups = j.plan.map(function (g, gi) { return '<div class="n-checklist ob-cl" id="cl-' + esc(j.id) + '-' + gi + '" data-gi="' + gi + '"></div>'; }).join('');
    var start = dateY(api, j.start), win = O.windowOf(j);
    return '<section class="screen screen--onboard" aria-label="Joiner plan">' + api.head(j.name, 'Starts ' + start + ' · ' + j.position, { back: true }) + summary(api, j) +
      '<div class="cols"><div class="col-main"><section aria-labelledby="ob-plan"><h2 class="psec__h" id="ob-plan">Plan by owner</h2><p class="psec__p muted">' + (win ? 'Due dates count from the start date and fall on working days: ' + esc(dateY(api, win.from)) + ' to ' + esc(dateY(api, win.to)) + '. ' : '') + 'Tick a task to record who did it and when. Drag the grip or use Move up and Move down to reorder.</p><div class="ob-groups">' + groups + '</div></section></div>' +
      '<div class="col-side"><div class="ob-job" data-job aria-label="Naya welcome kit job"></div><div data-drafts>' + draftsPlate(api, j) + '</div>' + docsPlate(api, j) +
      '<section class="n-plate" aria-labelledby="ob-log"><h2 class="psec__h" id="ob-log">What happened</h2><ol class="ob-log" data-log aria-label="Activity on this joiner"></ol></section></div></div></section>';
  }

  /* ---------- the exit plan ---------- */
  function exitPage(api, id) {
    var e = O.exitById(id), p = e && D.person[e.id];
    if (!e || !p) return '<section class="screen" aria-label="Exit">' + api.head('Exit not found', '', { back: true }) + api.nEmpty('This person is not serving notice', 'Go back to the list.') + '</section>';
    var per = O.progressOf(e), conf = e.lwdStatus === 'Confirmed', lv = O.leaveBalance(e), ms = api.ms;
    var sum = '<section class="n-plate ob-sum" aria-label="Exit summary"><div class="ob-sum__top"><div class="ob-sum__who">' + api.avatar(p, '') + '<p class="n-muted">' + esc(p.position) + ' · ' + esc(p.department) + ' · reports to ' + esc(mgrName(p.managerId)) + '</p></div>' +
      '<div class="ob-sum__tags">' + api.badge(conf ? 'Last day confirmed' : 'Last day not confirmed', conf ? 'success' : 'warning') + (conf ? '' : '<button type="button" class="n-btn n-btn--primary" data-mact="lwd" id="lwd-btn">Confirm last working day</button>') + '<button type="button" class="n-btn n-btn--secondary n-btn--sm" data-go="person-' + esc(p.id) + '">Open profile</button></div></div>' +
      '<dl class="n-dl n-dl--grid"><div><dt>Resigned</dt><dd>' + esc(dateY(api, e.resigned)) + '</dd></div><div><dt>Notice period</dt><dd>' + e.notice + ' days</dd></div><div><dt>Last working day</dt><dd>' + esc(dateY(api, e.lwd)) + '</dd></div><div><dt>Reason</dt><dd>' + esc(e.reason) + '</dd></div></dl><div data-prog>' + progress(per, O.overdueOf(e).length) + '</div></section>';
    var groups = e.plan.map(function (g, gi) { return '<div class="n-checklist ob-cl" id="cl-x-' + esc(e.id) + '-' + gi + '" data-gi="' + gi + '"></div>'; }).join('');
    var ff = '<section class="n-plate" aria-labelledby="ob-ff"><h2 class="psec__h" id="ob-ff">Full and final settlement</h2><p class="psec__p">It goes into the <b>December payroll run</b>, paid with December salary. Naya works out pay up to ' + esc(api.dayLabel(e.lwd)) + ', leave encashment and any notice recovery inside that run.</p>' +
      '<dl class="n-dl"><div><dt>Earned leave on record</dt><dd>' + lv + ' days</dd></div><div><dt>Notice served</dt><dd>' + Math.max(0, Math.min(e.notice, O.diff(e.resigned, D.today))) + ' of ' + e.notice + ' days</dd></div></dl>' +
      '<p class="n-note">' + api.icon('info', 'ic--sm') + '<span>Nothing in payroll has changed. This page does not edit pay.</span></p><div class="ob-ff__acts"><button type="button" class="n-btn n-btn--secondary" data-go="payroll">' + api.icon('pay', 'ic--sm') + 'Open payroll</button><button type="button" class="n-btn n-btn--secondary" data-go="documents-templates">' + api.icon('file', 'ic--sm') + 'Experience letter</button></div></section>';
    return '<section class="screen screen--onboard" aria-label="Exit plan">' + api.head(p.name, 'Leaving ' + api.dayLabel(e.lwd), { back: true }) + sum +
      '<div class="cols"><div class="col-main"><section aria-labelledby="ob-xplan"><h2 class="psec__h" id="ob-xplan">Exit checklist</h2><p class="psec__p muted">Due dates count back from the last working day. Reorder with the grip or Move up and Move down.</p><div class="ob-groups">' + groups + '</div></section>' + interview(api, e) + '</div>' +
      '<div class="col-side">' + ff + '<section class="n-plate" aria-labelledby="ob-xlog"><h2 class="psec__h" id="ob-xlog">What happened</h2><ol class="ob-log" data-log aria-label="Activity on this exit"></ol></section></div></div></section>';
  }
  var SCALE = ['strongly disagree', 'disagree', 'neutral', 'agree', 'strongly agree'];
  function interview(api, e) {
    var iv = e.interview, ms = api.ms, p = D.person[e.id];
    if (iv.done && !ms.editIv) {
      return '<section class="n-plate" aria-labelledby="ob-iv"><div class="psec__top"><h2 class="psec__h" id="ob-iv">Exit interview</h2>' + api.badge('Saved ' + api.dayLabel(iv.at), 'success') + '</div><div class="ob-iv">' + O.INTERVIEW.map(function (q) {
        var v = iv.ratings[q[0]];
        return '<div class="n-rating n-rating--read"><span class="n-rating__name">' + esc(q[1]) + '</span>' + (v === 'na' ? '<span class="n-badge n-badge--plain">Not applicable</span>' : '<span class="n-rating__pips" aria-hidden="true">' + [1, 2, 3, 4, 5].map(function (n) { return '<i' + (n <= v ? ' class="is-on"' : '') + '></i>'; }).join('') + '</span><b>' + v + ' of 5</b><span>' + esc(SCALE[v - 1]) + '</span>') + '</div>';
      }).join('') + '</div>' + (iv.notes ? '<div class="ob-notes">' + (window.NayaEditor && NayaEditor.sanitize ? NayaEditor.sanitize(iv.notes) : esc(iv.notes)) + '</div>' : '<p class="n-muted">No notes were added.</p>') + '<button type="button" class="n-btn n-btn--secondary" data-mact="ivedit" id="iv-edit">Edit answers</button></section>';
    }
    return '<section class="n-plate" aria-labelledby="ob-iv"><h2 class="psec__h" id="ob-iv">Exit interview</h2><p class="psec__p muted">Ask these in the interview with ' + esc(first(p.name)) + '. Answer every question, or tick Not applicable. Answers are only seen by HR.</p>' +
      '<form data-mform="interview" novalidate class="ob-ivform">' + O.INTERVIEW.map(function (q) {
        var v = iv.ratings[q[0]], nm = 'rt-' + q[0], eid = 'ivq-' + q[0];
        return '<fieldset class="n-rating" aria-describedby="' + eid + '-e"><legend>' + esc(q[1]) + '</legend><div class="n-rating__track"><div class="n-rating__scale">' + [1, 2, 3, 4, 5].map(function (n) { return '<label class="n-rating__opt"><input type="radio" name="' + nm + '" value="' + n + '"' + (v === n ? ' checked' : '') + '><span>' + n + '</span>' + (n === 1 || n === 5 ? '<span class="sr">, ' + SCALE[n - 1] + '</span>' : '') + '</label>'; }).join('') + '</div><div class="n-rating__ends" aria-hidden="true"><span>Disagree</span><span>Agree</span></div></div>' +
          '<label class="n-check n-rating__na"><input type="checkbox" data-na name="na-' + q[0] + '"' + (v === 'na' ? ' checked' : '') + '>Not applicable</label><p class="n-error" id="' + eid + '-e" data-rating-error hidden>' + api.icon('alert', 'ic--sm') + 'Pick a score, or mark it Not applicable.</p></fieldset>';
      }).join('') +
      '<div class="n-field"><span class="n-label" id="iv-notes-l">What else did they say? <span class="n-opt">(optional)</span></span><div id="iv-notes" data-iv-notes></div></div>' +
      '<div class="ob-ff__acts"><button type="submit" class="n-btn n-btn--primary">Save exit interview</button>' + (iv.done ? '<button type="button" class="n-btn n-btn--ghost" data-mact="ivcancel">Cancel</button>' : '') + '</div></form></section>';
  }

  /* ---------- dialogs ---------- */
  function addJoinerDialog(api) {
    var ms = api.ms, v = ms.form || { name: '', email: '', position: '', department: 'Engineering', location: 'Bengaluru', managerId: 'rahul', start: O.nextWorkday(O.addDays(D.today, 14)) }, e = ms.err || {};
    var body = '<div class="n-dialog__body"><div class="n-form-grid">' + api.field('name', 'Full name', 'text', v.name, { required: true, error: e.name, attrs: ' autocomplete="off"' }) + api.field('email', 'Email', 'email', v.email, { required: true, error: e.email, hint: 'Where the welcome email goes.', attrs: ' autocomplete="off"' }) +
      api.field('position', 'Role', 'text', v.position, { required: true, error: e.position }) + api.field('department', 'Department', 'select', v.department, { options: O.DEPARTMENTS, error: e.department }) + api.field('location', 'Office', 'select', v.location, { options: O.LOCATIONS, error: e.location }) +
      api.field('managerId', 'Manager', 'select', v.managerId, { options: managers().map(function (m) { return [m.id, m.name]; }), error: e.managerId }) + api.field('start', 'Start date', 'date', v.start, { required: true, error: e.start, hint: 'Tasks get due dates from this day.' }) + '</div></div>';
    return api.dialog('Add joiner', '<form data-mform="addjoiner" novalidate>' + body + api.formFoot('Add joiner') + '</form>');
  }
  function payDialog(api) {
    var j = O.joinerById(api.ms.ctx); if (!j) return '';
    var v = api.ms.payVal != null ? api.ms.payVal : j.ctc ? String(Math.round(j.ctc / 1e4) / 10) : '';
    var body = '<div class="n-dialog__body"><p>The annual cost to company agreed in ' + esc(first(j.name)) + '’s offer. The offer and appointment letters show it with the monthly breakdown that payroll uses, and they can be signed once it is on record.</p>' +
      api.field('ctc', 'Annual CTC, in lakh', 'text', v, { required: true, error: api.ms.payErr, hint: 'For example 9.6 for ₹9,60,000 a year.', attrs: ' inputmode="decimal" autocomplete="off"' }) +
      '<p class="n-note">' + api.icon('info', 'ic--sm') + '<span>Payroll is not changed. Pay starts from the employee profile created on the start date.</span></p></div>';
    return api.dialog((j.ctc ? 'Change ' : 'Record ') + first(j.name) + '’s pay', '<form data-mform="setpay" novalidate>' + body + api.formFoot(j.ctc ? 'Save pay' : 'Record pay') + '</form>');
  }
  function reviewDialog(api) {
    var j = O.joinerById(api.ms.ctx), key = api.ms.key, d = j && O.draftOf(j, key); if (!d) return '';
    var email = key === 'welcome', body = '<div class="n-dialog__body"><dl class="n-dl"><div><dt>To</dt><dd>' + esc(d.to) + '</dd></div><div><dt>How</dt><dd>' + esc(d.via) + '</dd></div></dl>' +
      (email ? api.field('text', 'Message', 'textarea', d.text, { attrs: '' }).replace('rows="3"', 'rows="10"') : '<p class="n-field__label n-label">What goes out</p><p class="ob-draft__t">' + esc(d.text) + '</p>') +
      '<p class="n-note">' + api.icon('info', 'ic--sm') + '<span>' + (email ? 'This goes to ' + esc(j.email || 'the email on file') + ' today and can’t be unsent.' : 'This goes out today. You can withdraw it afterwards with Undo.') + ' Nothing happens until you press send.</span></p></div>';
    return api.dialog('Send ' + d.title.toLowerCase() + ' for ' + first(j.name) + '?', '<form data-mform="senddraft" novalidate>' + body + api.formFoot('Send ' + d.title.toLowerCase()) + '</form>');
  }
  function answerDialog(api) {
    var j = O.joinerById(api.ms.ctx); if (!j) return '';
    var who = j.job.waitOn;
    return api.dialog('Record ' + first(who) + '’s answer', '<div class="n-dialog__body"><p>Naya is waiting on <b>' + esc(who) + '</b> to confirm which tools ' + esc(first(j.name)) + ' needs: email, chat and the ' + esc(j.department) + ' shared drive.</p><p class="n-note">' + api.icon('info', 'ic--sm') + '<span>Demo control. In a live company ' + esc(first(who)) + ' answers from a link and you do not record it for them.</span></p></div><div class="n-dialog__foot"><button type="button" class="n-btn n-btn--secondary" data-mact="dclose">Cancel</button><button type="button" class="n-btn n-btn--primary" data-mact="answer-yes">Record ' + esc(first(who)) + '’s confirmation</button></div>');
  }
  function removeDialog(api) {
    var j = O.joinerById(api.ms.ctx); if (!j) return '';
    var n = first(j.name), chk = O.canRemovePlan(j.id), c = O.candidateOf(j);
    if (chk.error) return api.dialog('Can’t remove ' + n + '’s plan', '<div class="n-dialog__body"><p>' + esc(chk.message) + '</p><p class="n-muted">A plan can be removed only before the start date, while no task is done and Naya has sent nothing.</p></div>',
      '<div class="n-dialog__foot"><button type="button" class="n-btn n-btn--primary" data-mact="dclose">Close</button></div>');
    return api.dialog('Remove ' + n + '’s onboarding plan?', '<div class="n-dialog__body"><p>' + esc(j.name) + ' leaves Onboarding. This removes:</p><ul class="ob-what"><li>The plan and its ' + plural(O.tasksOf(j).length, 'task') + '. None is done yet.</li><li>Naya’s welcome kit and its drafts. Nothing was sent.</li><li>' + esc(n) + ' from Joiners, the counts and Documents.</li></ul>' +
      (c ? '<p>In Hiring, ' + esc(c.name) + ' goes back to <b>Hired, onboarding not started</b>. You can start onboarding again from there.</p>' : '') +
      '<p class="n-note">' + api.icon('info', 'ic--sm') + '<span>You can undo this right after. Nobody is emailed.</span></p></div>' +
      '<div class="n-dialog__foot"><button type="button" class="n-btn n-btn--secondary" data-mact="dclose">Cancel</button><button type="button" class="n-btn n-btn--danger" data-mact="remove-yes">Remove plan</button></div>');
  }
  function lwdDialog(api) {
    var e = O.exitById(api.ms.ctx), p = e && D.person[e.id]; if (!e) return '';
    return api.dialog('Confirm ' + p.name + '’s last working day?', '<div class="n-dialog__body"><dl class="n-dl"><div><dt>Last working day</dt><dd>' + esc(dateY(api, e.lwd)) + '</dd></div><div><dt>Notice</dt><dd>' + e.notice + ' days from ' + esc(api.dayLabel(e.resigned)) + '</dd></div></dl>' +
      '<ul class="ob-what"><li>' + esc(first(p.name)) + ' stays on payroll and in the app until this day.</li><li>The IT desk and ' + esc(mgrName(p.managerId)) + ' see the date and can plan asset return, access removal and handover.</li><li>Full and final settlement goes into the December payroll run. Payroll is not changed here.</li><li>Nobody is emailed. You issue the relieving letter from Documents.</li></ul><p class="n-note">' + api.icon('info', 'ic--sm') + '<span>You can undo this right after, and while the date is still ahead.</span></p></div>' +
      '<div class="n-dialog__foot"><button type="button" class="n-btn n-btn--secondary" data-mact="dclose">Cancel</button><button type="button" class="n-btn n-btn--primary" data-mact="lwd-yes">Confirm last working day</button></div>');
  }

  /* ---------- widgets ---------- */
  function refreshLog(api, rec) {
    var ol = api.root.querySelector('[data-log]'); if (!ol || !window.NayaAgent) return;
    NayaAgent.log(ol, { label: 'Activity', rows: rec.log.slice(0, 40) });
  }
  function refreshProg(api, rec) {
    var el = api.root.querySelector('[data-prog]'); if (el) el.innerHTML = progress(O.progressOf(rec), O.overdueOf(rec).length);
  }
  function mountChecklists(api, rec, kind) {
    var cls = api.root.querySelectorAll('.ob-cl');
    Array.prototype.forEach.call(cls, function (el) {
      var g = rec.plan[+el.getAttribute('data-gi')], owners = [];
      g.items.forEach(function (it) { if (owners.indexOf(it.owner) < 0) owners.push(it.owner); }); if (owners.indexOf(g.owner) < 0) owners.unshift(g.owner);
      /* the items are the plan's own arrays (changed in place); the callbacks write the log and the progress */
      NayaChecklist(el, { label: g.grp + (kind === 'joiner' ? ' · ' + (g.owner === D.me.name ? 'Aarav Rao (you)' : g.owner) : ''), today: D.today, me: D.me.name, people: owners, items: g.items,
        onToggle: function (it) { O.setTask(kind, rec.id, it.id, it.done, D.me.name); refreshProg(api, rec); refreshLog(api, rec); },
        onAdd: function () { if (O.syncTasks(kind, rec.id, D.me.name)) { refreshProg(api, rec); refreshLog(api, rec); } },
        onMove: function () { O.noteMoved(kind, rec.id, D.me.name); refreshLog(api, rec); } });
    });
  }
  function mountJob(api, j) {
    var el = api.root.querySelector('[data-job]'); if (!el || !window.NayaAgent) return;
    var job = j.job, handle = null, waitName = job.waitOn;
    var steps = job.steps.map(function (s, i) { var o = { label: s.label, note: s.note, status: s.status }; if (i === 2) o.wait = { text: waitName + ' has to confirm which tools ' + first(j.name) + ' needs before Naya can draft the request.', label: 'Record ' + first(waitName) + '’s answer' }; return o; });
    handle = NayaAgent.run(el, {
      title: 'Prepare the welcome kit', meta: 'For ' + D.me.name + ' · drafts only, nothing is sent until you confirm', state: job.state, steps: steps, startLabel: 'Prepare the welcome kit', when: job.cancelledAt || '',
      safeText: 'Nothing was sent. Finished drafts stay below for you to review.', doneText: 'Four drafts are ready below. Nothing has been sent.',
      restart: { label: 'Prepare the welcome kit again' },
      onStart: function () { var r0 = O.jobStart(j.id); if (r0 && r0.error) return refused(api, r0); handle.step(0, 'running', ''); refreshLog(api, j); schedule(api, j, handle); },
      onPause: function () { clearTimeout(timer); var r1 = O.jobPause(j.id); if (r1 && r1.error) return refused(api, r1); refreshLog(api, j); },
      onResume: function () { var r2 = O.jobResume(j.id); if (r2 && r2.error) return refused(api, r2); refreshLog(api, j); schedule(api, j, handle); },
      onCancel: function () { var r4 = O.jobCancel(j.id); clearTimeout(timer); if (r4 && r4.error) return refused(api, r4); api.rerender('[data-job] [data-na="restart"]'); },
      onRestart: function () { var r3 = O.jobReset(j.id); if (r3 && r3.error) return refused(api, r3); api.rerender('[data-job] [data-na="start"]'); },
      onDecide: function () { api.ms.dialog = 'answer'; api.ms.ctx = j.id; api.ms.from = '[data-job] [data-na="decide"]'; api.focusNext(); api.render(); }
    });
    if (job.state === 'running') schedule(api, j, handle); /* the job's ticks come from the onboarding data (O.jobTick), so the page keeps the timer */
  }
  function msgOf(r) { return (r && (r.message || (typeof r.error === 'string' ? r.error : ''))) || 'This changed since. Nothing was done.'; }
  /* a refused job step: say why and redraw the run from the data, so the card never shows a state the data refused */
  function refused(api, r) { api.toast(msgOf(r)); api.rerender('[data-job] button'); }
  function schedule(api, j, handle) {
    clearTimeout(timer);
    timer = setTimeout(function () {
      var ch = O.jobTick(j.id), here = api.st.route === 'onboarding-plan-' + j.id && api.root.querySelector('[data-job]');
      if (here) { ch.forEach(function (c) { handle.step(c.i, c.status, c.note); }); refreshLog(api, j); }
      if (j.job.state === 'running') { schedule(api, j, handle); return; }
      if (here && (j.job.state === 'done' || j.job.state === 'waiting')) api.rerender(j.job.state === 'done' ? '[data-job] [data-na-focus]' : '[data-job] [data-na="decide"]');
    }, 1300);
  }

  window.NayaApp.register({
    id: 'onboarding', label: 'Onboarding', icon: 'clipboard', keywords: 'onboarding offboarding joiners new hires exits resignation last working day welcome kit checklist',
    state: function () { return { tab: 'joiners', dialog: null, from: null, ctx: null, key: null, form: null, err: null, editIv: false }; },
    title: function (api, arg) {
      if (/^plan-/.test(arg)) { var j = O.joinerById(arg.slice(5)); return j ? 'Onboarding · ' + j.name : 'Onboarding'; }
      if (/^exit-/.test(arg)) { var e = O.exitById(arg.slice(5)); return e && D.person[e.id] ? 'Offboarding · ' + D.person[e.id].name : 'Onboarding'; }
      return 'Onboarding';
    },
    render: function (api, arg) {
      var ms = api.ms; clearTimeout(timer);
      if (/^plan-/.test(arg)) return planPage(api, arg.slice(5));
      if (/^exit-/.test(arg)) return exitPage(api, arg.slice(5));
      if (arg === 'joiners' || arg === 'offboarding') ms.tab = arg;
      var c = O.counts(), sub = c.joiners + ' joiners · ' + c.exits + ' serving notice';
      return '<section class="screen screen--onboard" aria-label="Onboarding">' + api.head('Onboarding', sub, { end: '<button type="button" class="n-btn n-btn--primary" data-mact="add" id="add-joiner">' + api.icon('plus', 'ic--sm') + 'Add joiner</button>' }) +
        api.tabs('tab', TABS, ms.tab, 'Onboarding sections') + api.tabpanel('tab', ms.tab, ms.tab === 'joiners' ? joinersPanel(api) : exitsPanel(api)) + '</section>';
    },
    overlay: function (api) {
      var d = api.ms.dialog; if (!d) return '';
      return d === 'pay' ? payDialog(api) : d === 'add' ? addJoinerDialog(api) : d === 'review' ? reviewDialog(api) : d === 'answer' ? answerDialog(api) : d === 'lwd' ? lwdDialog(api) : d === 'remove' ? removeDialog(api) : '';
    },
    after: function (api, arg) {
      editor = null;
      if (/^plan-/.test(arg)) { var j = O.joinerById(arg.slice(5)); if (!j) return; mountChecklists(api, j, 'joiner'); mountJob(api, j); refreshLog(api, j); return; }
      if (/^exit-/.test(arg)) {
        var e = O.exitById(arg.slice(5)); if (!e) return; mountChecklists(api, e, 'exit'); refreshLog(api, e);
        if (window.NayaRating) NayaRating.init(api.root);
        var host = api.root.querySelector('[data-iv-notes]');
        if (host && window.NayaEditor) editor = NayaEditor(host, { labelledby: 'iv-notes-l', placeholder: 'Anything that should change for the next person in this role.', value: e.interview.notes || '' });
      }
    },
    act: function (api, name, v) {
      var ms = api.ms;
      if (name === 'tab') { ms.tab = v; api.route('onboarding-' + v); api.rerender('[data-mact="tab"][data-v="' + v + '"]'); }
      else if (name === 'plan') api.go('onboarding-plan-' + v);
      else if (name === 'exit') api.go('onboarding-exit-' + v);
      else if (name === 'add') { ms.dialog = 'add'; ms.form = null; ms.err = null; ms.from = '#add-joiner'; api.focusNext(); api.render(); }
      else if (name === 'review') { ms.dialog = 'review'; ms.ctx = api.st.route.slice('onboarding-plan-'.length); ms.key = v; ms.from = '#rev-' + v; api.focusNext(); api.render(); }
      else if (name === 'withdraw') {
        var jid = api.st.route.slice('onboarding-plan-'.length), r = O.unsendDraft(jid, v);
        if (r.error) { api.toast(msgOf(r)); return; } api.rerender('#rev-' + v); api.toast('Withdrawn. Nothing more is sent.');
      }
      else if (name === 'answer-yes') {
        var r2 = O.jobAnswer(ms.ctx, null);
        if (r2.error) { api.toast(msgOf(r2)); return; }
        ms.dialog = null; ms.ctx = null;
        api.rerender('[data-job] [data-na="pause"]'); api.toast('Recorded. Naya carries on with the accounts request.');
      }
      else if (name === 'lwd') { ms.dialog = 'lwd'; ms.ctx = api.st.route.slice('onboarding-exit-'.length); ms.from = '#lwd-btn'; api.focusNext(); api.render(); }
      else if (name === 'lwd-yes') {
        var eid = ms.ctx, r4 = O.confirmLwd(eid, D.me.name);
        if (r4.error) { api.toast(msgOf(r4)); return; }
        ms.dialog = null; ms.ctx = null;
        api.rerender('.ob-sum'); api.toast('Last working day confirmed. Settlement goes into the December run.', 'Undo', function () { var u = r4.undo(); if (u && u.error) { api.toast(msgOf(u)); return; } api.render(); api.toast('Back to not confirmed.'); });
      }
      else if (name === 'pay') { ms.dialog = 'pay'; ms.ctx = api.st.route.slice('onboarding-plan-'.length); ms.payVal = null; ms.payErr = null; ms.from = '#ob-pay'; api.focusNext(); api.render(); }
      else if (name === 'remove') { ms.dialog = 'remove'; ms.ctx = api.st.route.slice('onboarding-plan-'.length); ms.from = '#ob-remove'; api.focusNext(); api.render(); }
      else if (name === 'remove-yes') {
        /* the rule is enforced again here: the data layer refuses after the start date, with a done task or once something was sent */
        var rid = ms.ctx, rm = O.removePlan(rid, D.me.name);
        if (rm.error) { api.toast(msgOf(rm)); return; }
        var rj = rm.joiner, rc = rm.candidate;
        clearTimeout(timer); ms.dialog = null; ms.ctx = null; ms.from = null; ms.tab = 'joiners';
        api.go('onboarding-joiners');
        api.toast('Removed ' + rj.name + '’s onboarding plan.' + (rc ? ' ' + first(rc.name) + ' is back to Hired, onboarding not started.' : ''), 'Undo', function () {
          var u = rm.undo(); if (u && u.error) { api.toast(msgOf(u)); return; }
          if (api.st.route.indexOf('onboarding') === 0) api.go('onboarding-plan-' + rj.id); else api.render();
          api.toast(rj.name + '’s plan is back.');
        });
      }
      else if (name === 'ivedit') { ms.editIv = true; api.rerender('.ob-ivform input'); }
      else if (name === 'ivcancel') { ms.editIv = false; api.rerender('#iv-edit'); }
    },
    submit: function (api, name, form) {
      var ms = api.ms, val = function (n) { var el = form.elements[n]; return el ? String(el.value).trim() : ''; };
      if (name === 'addjoiner') {
        var f = { name: val('name'), email: val('email'), position: val('position'), department: val('department'), location: val('location'), managerId: val('managerId'), start: val('start') };
        var r = O.addJoiner(f);
        /* each problem shows on its field (a start date that is not a working day on the date field) and focus goes to the first */
        if (r.error) { ms.form = f; ms.err = r.error; api.render(); api.refocus('form[data-mform="addjoiner"] [aria-invalid="true"]'); return; }
        ms.dialog = null; ms.form = null; ms.err = null; var j = r.joiner;
        api.go('onboarding-plan-' + j.id);
        api.toast('Added ' + j.name + '. The standard plan has ' + O.tasksOf(j).length + ' tasks.', 'Undo', function () { var u = O.undoAdd(j.id); if (u && u.error) { api.toast(msgOf(u)); return; } if (api.st.route === 'onboarding-plan-' + j.id) api.go('onboarding-joiners'); else api.render(); api.toast('Removed ' + j.name + '.'); });
      }
      else if (name === 'setpay') {
        var raw = val('ctc').replace(/,/g, ''), lakh = +raw, pj = O.joinerById(ms.ctx);
        if (!pj) { ms.dialog = null; api.render(); api.toast('This joiner is not in onboarding any more. Nothing was saved.'); return; }
        var rp = raw && lakh > 0 ? O.setPay(pj.id, Math.round(lakh * 1e5), D.me.name) : { error: 'ctc', message: O.payProblem(0) };
        if (rp.error) { if (rp.error !== 'ctc') { api.toast(msgOf(rp)); return; } ms.payVal = raw; ms.payErr = rp.message; api.render(); api.refocus('form[data-mform="setpay"] [aria-invalid="true"]'); return; }
        ms.dialog = null; ms.payVal = null; ms.payErr = null; api.rerender('#ob-pay');
        api.toast('Recorded ' + first(pj.name) + '’s pay. The letters now carry it.', 'Undo', function () { var u = rp.undo(); if (u && u.error) { api.toast(msgOf(u)); return; } api.render(); api.toast('Pay taken off again.'); });
      }
      else if (name === 'senddraft') {
        var jid = ms.ctx, key = ms.key, sj = O.joinerById(jid), sd = sj && O.draftOf(sj, key);
        if (!sd) { ms.dialog = null; api.render(); api.toast('This joiner is not in onboarding any more. Nothing was sent.'); return; }
        var text = form.elements.text ? form.elements.text.value : null, rr = O.sendDraft(jid, key, text, D.me.name), title = sd.title.toLowerCase();
        if (rr.error) { api.toast(msgOf(rr)); return; }
        ms.dialog = null; api.rerender('#ob-drafts');
        if (rr.undo) api.toast('Sent: ' + title + '.', 'Undo', function () { var u = rr.undo(); if (u && u.error) { api.toast(msgOf(u)); return; } api.render(); api.toast('Withdrawn.'); }); else api.toast('Sent: ' + title + '.');
      }
      else if (name === 'interview') {
        var e = O.exitById(api.st.route.slice('onboarding-exit-'.length)), ratings = {}, ok = true, firstBad = null;
        form.querySelectorAll('fieldset.n-rating').forEach(function (fs) {
          var inp = fs.querySelector('input[type="radio"]'), key = inp.name.replace('rt-', ''), na = fs.querySelector('[data-na]'), on = fs.querySelector('input[type="radio"]:checked');
          if (na && na.checked) ratings[key] = 'na'; else if (on) ratings[key] = +on.value;
          if (!NayaRating.validate(fs)) { ok = false; }
        });
        var html = editor ? editor.getHTML() : '';
        var res = O.saveInterview(e.id, ratings, html.replace(/<p><br><\/p>/g, '').trim() === '' ? '' : html);
        if (!ok || res.error) { if (res.error && ok) api.toast(res.error); return; }
        ms.editIv = false; api.rerender('#iv-edit'); api.toast('Exit interview saved for ' + first(D.person[e.id].name) + '.');
      }
    },
    palette: function () { return [{ label: 'Add joiner', kind: 'Action', icon: 'plus', group: 'Actions', keywords: 'new hire onboarding', go: 'onboarding' }, { label: 'Offboarding', kind: 'Page', icon: 'exit', group: 'Pages', keywords: 'exits resignation notice last working day', go: 'onboarding-offboarding' }]; }
  });
})();
