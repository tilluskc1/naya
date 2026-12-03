/* Naya module: Hiring. Jobs, the candidate board, candidates (résumé, scorecards, comments, activity), interview scheduling
   and the offer flow (approval chain, offer letter, e-sign). All data and every change live in D.hiring (hiring.data.js).
   Routes: #hiring, #hiring-overview, #hiring-jobs, #hiring-interviews, #hiring-job-<id>, #hiring-candidate-<id>[--tab],
   #hiring-schedule-<candidateId>, #hiring-reschedule-<interviewId>.
   Naya drafts (rejection note, interview summary, offer letter, scorecard reminder); a person confirms every one. */
(function () {
  'use strict';
  var D = window.NayaData; if (!D || !D.hiring || !window.NayaApp) return;
  var H = D.hiring;
  var TABS = [['overview', 'Overview'], ['jobs', 'Jobs'], ['interviews', 'Interviews']];
  var CTABS = [['overview', 'Overview'], ['resume', 'Résumé'], ['scorecards', 'Scorecards'], ['offer', 'Offer'], ['activity', 'Activity']];
  var DEPTS = ['Engineering', 'Support', 'Sales', 'Design', 'Operations', 'Finance'];
  var MASK = '<span class="n-masked"><span aria-hidden="true">••••••</span><span class="sr">Hidden</span></span>';
  var P = function (id) { return D.person[id]; };
  var nm = function (id) { return P(id) ? P(id).name : id; };
  var first = function (n) { return String(n).split(' ')[0]; };
  var ini = function (n) { return String(n).split(' ').map(function (x) { return x[0]; }).slice(0, 2).join(''); };
  var when = function (at) { return H.day(at.slice(0, 10)) + (at.length > 10 ? ', ' + H.time(at.slice(11, 16)) : ''); };
  var plural = function (n, one, many) { return n + ' ' + (n === 1 ? one : many); };

  /* ---------- routes ---------- */
  function parse(arg, ms) {
    arg = arg || '';
    if (!arg) return { page: 'tab', tab: ms.tab || 'overview' };
    if (TABS.some(function (t) { return t[0] === arg; })) return { page: 'tab', tab: arg };
    if (arg.indexOf('job-') === 0) return { page: 'job', id: arg.slice(4) };
    if (arg.indexOf('candidate-') === 0) { var p = arg.slice(10).split('--'); return { page: 'cand', id: p[0], ctab: CTABS.some(function (t) { return t[0] === p[1]; }) ? p[1] : 'overview' }; }
    if (arg.indexOf('schedule-') === 0) return { page: 'sched', id: arg.slice(9) };
    if (arg.indexOf('reschedule-') === 0) return { page: 'resched', id: arg.slice(11) };
    return { page: 'missing' };
  }
  var candRoute = function (id, tab) { return 'hiring-candidate-' + id + (tab && tab !== 'overview' ? '--' + tab : ''); };

  /* ---------- small parts ---------- */
  function pay(api, n) { return api.ms.showPay ? api.esc(api.money(n)) : MASK; }
  function payText(api, n) { return api.ms.showPay ? api.money(n) : 'Hidden'; }
  function band(api, j) { return api.money(j.bandMin) + ' to ' + api.money(j.bandMax); }
  function payToggle(api, w) { return '<label class="n-switch hire-paysw"><input type="checkbox" role="switch" data-mchange="showpay" data-w="' + (w || 'page') + '"' + (api.ms.showPay ? ' checked' : '') + '><span>Show pay</span></label>'; }
  function cav(name, cls) { return '<span class="n-avatar ' + (cls || 'n-avatar--sm') + '" data-tint="1" aria-hidden="true">' + ini(name) + '</span>'; }
  function plate(api, id, title, inner, end, cls) {
    return '<section class="n-plate psec' + (cls ? ' ' + cls : '') + '" aria-labelledby="' + id + '-' + api.uid + '"><div class="psec__top"><h2 class="psec__h" id="' + id + '-' + api.uid + '" tabindex="-1">' + api.esc(title) + '</h2>' + (end || '') + '</div>' + inner + '</section>';
  }
  function emptyPlate(api, h, t) { return '<div class="n-empty n-empty--plate"><p><b>' + api.esc(h) + '</b></p><p>' + api.esc(t) + '</p></div>'; }
  function sbtn(label, attrs, kind) { return '<button type="button" class="n-btn ' + (kind || 'n-btn--secondary') + '" ' + attrs + '>' + label + '</button>'; }
  function msgOf(u) { return u.message || u.error; }
  function demoTag() { return '<span class="n-badge n-badge--plain">Demo control</span>'; }
  function dlgForm(api, title, name, body, save, cls) { return api.dialog(title, '<form data-mform="' + name + '" novalidate><div class="n-dialog__body">' + body + '</div>' + api.formFoot(save == null ? save : api.esc(save)) + '</form>', '', cls); }
  function err(api, k) { return api.ms.err && api.ms.err[k] ? api.ms.err[k] : null; }
  function errP(api, k, id) { var e = err(api, k); return e ? '<p class="n-error" id="' + id + '">' + api.icon('alert', 'ic--sm') + api.esc(e) + '</p>' : ''; }

  /* board card tag: one status word per candidate */
  function tagOf(c) {
    var o = c.offer, owed = H.owed(c.id);
    if (c.stage === 'rejected') return ['Rejected', 'danger'];
    if (c.stage === 'hired') return c.onboarding ? ['Onboarding', 'success'] : ['Joins ' + H.day(o.joinDate).slice(4), 'info'];
    if (c.stage === 'offer') { if (!o || o.status === 'withdrawn') return ['No offer yet', 'plain']; return { pending: ['In approval', 'info'], draft: ['Sent back', 'warning'], approved: ['Approved', 'info'], sent: ['Waiting to sign', 'warning'], signed: ['Signed', 'success'] }[o.status] || ['Offer', 'plain']; }
    if (owed.length) return owed.some(function (x) { return x.late; }) ? ['Scorecard late', 'danger'] : ['Scorecard due', 'warning'];
    if (H.upcoming(c.id).length) return ['Booked', 'info'];
    if (c.stage === 'interview') return H.canMove(c.id, 'offer').ok ? ['Ready for offer', 'success'] : ['Not booked', 'plain'];
    return null;
  }
  function stageBadge(api, c) { return api.badge(H.stageLabel(c.stage), H.stageTone(c.stage)); }

  /* ======================= Overview ======================= */
  function overview(api) {
    var k = H.counts(), needs = H.needs(), ms = api.ms, shown = ms.needsAll ? needs : needs.slice(0, 6);
    var kpi = function (l, v, d) { return '<div class="n-kpi"><dt class="n-kpi__label">' + l + '</dt><dd class="n-kpi__value">' + v + '</dd>' + (d ? '<dd class="n-kpi__delta">' + d + '</dd>' : '') + '</div>'; };
    var tiles = '<dl class="n-kpis">' + kpi('Open jobs', k.openJobs, plural(H.jobs.filter(function (j) { return j.status === 'Open'; }).reduce(function (a, j) { return a + j.headcount - H.stageCounts(j.id).hired; }, 0), 'place', 'places') + ' to fill') +
      kpi('Candidates in play', k.inPlay, k.idle + ' waiting over 7 days') + kpi('Interviews this week', k.interviewsThisWeek, k.interviewsNextWeek + ' next week') + kpi('Offers out', k.offersOut, k.offersWaiting + ' waiting for approval') + '</dl>';
    var need = function (n) {
      var tab = n.kind === 'scorecard' ? 'scorecards' : n.kind === 'approval' || n.kind === 'offer' || n.kind === 'hire' ? 'offer' : 'overview';
      /* the library's two-line entry: the candidate's name on the first line, never cut; what is needed wraps below */
      return '<li><button type="button" class="n-entry n-entry--2" data-go="' + candRoute(n.cid, tab) + '"><span class="n-entry__t">' + api.esc(H.cand[n.cid].name) + '<small class="n-entry__s">' + api.esc(n.what + ' · ' + (n.whatSub || n.sub)) + '</small></span>' + api.badge(n.word, n.tone) + '</button></li>';
    };
    var needsHtml = needs.length ? '<ul class="n-entries">' + shown.map(need).join('') + '</ul>' + (needs.length > 6 ? '<button type="button" class="linkbtn" data-mact="needsall" aria-expanded="' + !!ms.needsAll + '">' + (ms.needsAll ? 'Show fewer' : 'Show all ' + needs.length) + '</button>' : '')
      : emptyPlate(api, 'Nothing needs you', 'Scorecards, approvals and waiting candidates show up here.');
    var wk = H.weekOf(H.today), up = H.between(H.today, addDays(wk, 13)).filter(function (x) { return !H.isDone(x); }).slice(0, 5);
    var upHtml = up.length ? '<ul class="n-entries">' + up.map(function (x) { var c = H.cand[x.cid]; return '<li><button type="button" class="n-entry" data-go="' + candRoute(c.id) + '">' + cav(c.name) + '<span class="n-entry__t">' + api.esc(c.name) + '<small class="n-entry__s">' + api.esc(x.round + ' · ' + H.when(x)) + '</small></span></button></li>'; }).join('') + '</ul>'
      : emptyPlate(api, 'No interviews booked', 'Book one from a candidate’s page.');
    var funnel = '<figure class="n-chart" data-hfunnel><div class="n-chart__head"><div><h3>Hiring funnel, open jobs</h3><p>Candidates who reached each stage</p></div><div class="n-seg" data-view role="group" aria-label="Show as"><button type="button" data-v="chart" aria-pressed="true">Chart</button><button type="button" data-v="table" aria-pressed="false">Table</button></div></div><div class="n-chart__plot"></div><div data-legend></div></figure>';
    return tiles + '<div class="cols"><div class="col-main">' + plate(api, 'h-needs', 'Needs you · ' + needs.length, needsHtml) + funnel + '</div>' +
      '<div class="col-side">' + (nudgeOf(api) ? '<div class="hire-nudge" data-hnudge></div>' : '') + plate(api, 'h-up', 'Coming up', upHtml, '<button type="button" class="linkbtn" data-mact="tab" data-v="interviews">All interviews</button>') + '</div></div>';
  }
  function addDays(k, n) { var d = new Date(+k.slice(0, 4), +k.slice(5, 7) - 1, +k.slice(8, 10) + n); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  /* the one nudge: the latest scorecard that holds a candidate back */
  function nudgeOf(api) { if (api.ms.nudgeLater) return null; var o = H.owed().filter(function (x) { return x.late && x.by !== 'aarav'; })[0]; return o || null; }

  /* ======================= Jobs ======================= */
  function jobsTab(api) {
    return api.table('hiring-jobs', {
      label: 'Jobs', rowHeader: true, sort: 'opened', dir: -1,
      views: [['open', 'Open', function (j) { return j.status === 'Open'; }], ['hold', 'On hold', function (j) { return j.status === 'On hold'; }], ['filled', 'Filled', function (j) { return j.status === 'Filled'; }], ['all', 'All jobs', function () { return true; }]],
      rows: H.jobs,
      empty: 'No jobs in this view.',
      cols: [
        { k: 'title', label: 'Job', fixed: true, fmt: function (j) { return '<button type="button" class="linkbtn" data-go="hiring-job-' + j.id + '">' + api.esc(j.title) + '</button>'; } },
        { k: 'department', label: 'Department', filter: true },
        { k: 'location', label: 'Location', filter: true },
        { k: 'mgr', label: 'Hiring manager', get: function (j) { return nm(j.managerId); }, filter: true, fmt: function (j) { return '<button type="button" class="linkbtn" data-go="person-' + j.managerId + '">' + api.esc(nm(j.managerId)) + '</button>'; } },
        { k: 'opened', label: 'Opened', fmt: function (j) { return api.esc(H.day(j.opened)); }, csv: function (j) { return j.opened; } },
        { k: 'headcount', label: 'Places', num: true },
        { k: 'applied', label: 'Applied', num: true, get: function (j) { return H.stageCounts(j.id).applied; } },
        { k: 'screen', label: 'Screen', num: true, get: function (j) { return H.stageCounts(j.id).screen; } },
        { k: 'interview', label: 'Interview', num: true, get: function (j) { return H.stageCounts(j.id).interview; } },
        { k: 'offer', label: 'Offer', num: true, get: function (j) { return H.stageCounts(j.id).offer; } },
        { k: 'hired', label: 'Hired', num: true, get: function (j) { return H.stageCounts(j.id).hired; } },
        { k: 'band', label: 'Salary band', hidden: true, get: function (j) { return j.bandMin; }, fmt: function (j) { return api.esc(band(api, j)); }, csv: function (j) { return band(api, j); } },
        { k: 'status', label: 'Status', filter: true, fmt: function (j) { return api.badge(j.status, j.status === 'Open' ? 'success' : j.status === 'Filled' ? 'info' : 'warning'); } }
      ]
    });
  }

  /* ======================= Interviews ======================= */
  function scoreState(x) {
    var got = x.panel.filter(function (p) { return H.scoreOf(x.id, p); }).length;
    if (!H.isDone(x)) return ['After the interview', 'plain', 3];
    if (got === x.panel.length) return [got + ' of ' + x.panel.length + ' in', 'success', 2];
    var late = H.owed(x.cid).some(function (o) { return o.iv.id === x.id && o.late; });
    return [(x.panel.length - got) + ' owed', late ? 'danger' : 'warning', late ? 0 : 1];
  }
  function interviewsTab(api) {
    var wk = H.weekOf(H.today), nx = addDays(wk, 7), owed = H.owed();
    var owedHtml = owed.length ? '<ul class="n-entries">' + owed.map(function (o) {
      var c = H.cand[o.cid], mine = o.by === 'aarav';
      return '<li class="n-entry n-entry--static n-entry--2"><span class="n-entry__t">' + api.esc(mine ? 'You' : nm(o.by)) + ' · ' + api.esc(c.name) + '<small class="n-entry__s">' + api.esc(o.iv.round + ' on ' + H.day(o.iv.date) + ' · ' + (o.late ? plural(o.late, 'working day', 'working days') + ' late' : 'due today')) + '</small></span>' +
        '<span class="hire-acts">' + api.badge(o.late ? 'Late' : 'Due today', o.late ? 'danger' : 'warning') + (mine ? sbtn('Fill in your scorecard', 'data-mact="score" data-v="' + o.iv.id + '|aarav"', 'n-btn--secondary n-btn--sm') : sbtn('Draft a reminder<span class="sr"> to ' + api.esc(nm(o.by)) + '</span>', 'data-mact="remind" data-v="' + o.iv.id + '|' + o.by + '"', 'n-btn--secondary n-btn--sm')) + '</span></li>';
    }).join('') + '</ul>' : emptyPlate(api, 'Every scorecard is in', 'Scorecards are due the working day after each interview.');
    var rows = H.interviews.filter(function (x) { return x.status !== 'cancelled'; });
    var tbl = api.table('hiring-ivs', {
      label: 'Interviews', rowHeader: true, sort: 'when', dir: 1,
      views: [['this', 'This week', function (x) { return x.date >= wk && x.date < nx; }], ['next', 'Next week', function (x) { return x.date >= nx && x.date < addDays(nx, 7); }], ['owed', 'Scorecards owed', function (x) { return H.isDone(x) && x.panel.some(function (p) { return !H.scoreOf(x.id, p); }) && H.cand[x.cid].stage !== 'rejected'; }], ['all', 'All interviews', function () { return true; }]],
      rows: rows, empty: 'No interviews in this view.',
      cols: [
        { k: 'when', label: 'When', fixed: true, get: function (x) { return x.date + 'T' + x.start; }, fmt: function (x) { return api.esc(H.when(x)); }, find: function (x) { return H.when(x); } },
        { k: 'cand', label: 'Candidate', get: function (x) { return H.cand[x.cid].name; }, fmt: function (x) { return '<button type="button" class="linkbtn" data-go="' + candRoute(x.cid) + '">' + api.esc(H.cand[x.cid].name) + '</button>'; } },
        { k: 'job', label: 'Job', filter: true, get: function (x) { return H.jobOf(x.cid).title; } },
        { k: 'round', label: 'Round', filter: true },
        { k: 'panel', label: 'Panel', get: function (x) { return x.panel.map(nm).join(', '); } },
        { k: 'mode', label: 'Where', filter: true, hidden: true },
        { k: 'sc', label: 'Scorecards', get: function (x) { return scoreState(x)[2]; }, fmt: function (x) { var s = scoreState(x); return api.badge(s[0], s[1]); }, csv: function (x) { return scoreState(x)[0]; }, find: function (x) { return scoreState(x)[0]; } },
        { k: 'act', label: 'Action', nosort: true, get: function () { return ''; }, fmt: function (x) {
          if (!H.isDone(x)) return sbtn('Reschedule<span class="sr"> ' + api.esc(H.cand[x.cid].name) + ', ' + api.esc(x.round) + '</span>', 'data-mact="resched" data-v="' + x.id + '"', 'n-btn--secondary n-btn--sm');
          var o = x.panel.filter(function (p) { return !H.scoreOf(x.id, p); })[0]; if (!o || H.cand[x.cid].stage === 'rejected') return '<span class="muted" aria-hidden="true">–</span><span class="sr">No action needed</span>';
          return o === 'aarav' ? sbtn('Fill in your scorecard', 'data-mact="score" data-v="' + x.id + '|aarav"', 'n-btn--secondary n-btn--sm') : sbtn('Remind ' + api.esc(first(nm(o))), 'data-mact="remind" data-v="' + x.id + '|' + o + '"', 'n-btn--secondary n-btn--sm');
        } }
      ]
    });
    return '<div class="cols"><div class="col-main">' + plate(api, 'h-ivs', 'Interviews this week and next', tbl) + '</div><div class="col-side">' + plate(api, 'h-owed', 'Who owes a scorecard · ' + owed.length, owedHtml) + '</div></div>';
  }

  /* ======================= Job page ======================= */
  function jobPage(api, j) {
    var ms = api.ms, cs = H.stageCounts(j.id), view = ms.jobView || (api.WEB() ? 'board' : 'list'), rej = H.ofJob(j.id).filter(function (c) { return c.stage === 'rejected'; });
    var facts = '<dl class="n-dl n-dl--grid hire-facts">' +
      '<div><dt>Hiring manager</dt><dd><button type="button" class="linkbtn" data-go="person-' + j.managerId + '">' + api.esc(nm(j.managerId)) + '</button></dd></div>' +
      '<div><dt>Recruiter</dt><dd><button type="button" class="linkbtn" data-go="person-' + j.recruiterId + '">' + api.esc(nm(j.recruiterId)) + '</button></dd></div>' +
      '<div><dt>Places</dt><dd>' + api.esc(cs.hired + ' of ' + j.headcount + ' filled') + '</dd></div>' +
      '<div><dt>Salary band</dt><dd>' + api.esc(band(api, j)) + '</dd></div>' +
      '<div><dt>Opened</dt><dd>' + api.esc(H.day(j.opened)) + '</dd></div>' +
      '<div><dt>Status</dt><dd>' + api.badge(j.status, j.status === 'Open' ? 'success' : j.status === 'Filled' ? 'info' : 'warning') + '</dd></div></dl>' +
      (j.note ? '<p class="n-note">' + api.icon('info', 'ic--sm') + '<span>' + api.esc(j.note) + '</span></p>' : '');
    var body;
    if (view === 'board') {
      body = '<section class="n-plate hire-boardwrap" aria-label="Candidate board"><p class="hire-rules">' + api.icon('info', 'ic--sm') + '<span>Offer needs every interviewer’s scorecard. Hired needs a signed offer. Moving back asks for a reason. Select a card to open the candidate.</span></p><div id="hiring-board-' + api.esc(j.id) + '" data-hboard="' + api.esc(j.id) + '"></div></section>' +
        plate(api, 'h-rej', 'Rejected · ' + rej.length, rej.length ? '<ul class="n-entries">' + rej.map(function (c) { return '<li><button type="button" class="n-entry" data-go="' + candRoute(c.id) + '">' + cav(c.name) + '<span class="n-entry__t">' + api.esc(c.name) + '<small class="n-entry__s">' + api.esc('From ' + H.stageLabel(c.rejection.from) + ' on ' + H.day(c.rejection.at) + ': ' + c.rejection.reason) + '</small></span>' + api.badge('Rejected', 'danger') + '</button></li>'; }).join('') + '</ul>' : emptyPlate(api, 'No one rejected', 'Candidates you reject from this job are listed here, with the reason.'));
    } else body = candTable(api, j);
    return api.head(j.title, j.department + ' · ' + j.location, { back: true }) + '<section class="n-plate" aria-label="Job details">' + facts + '</section>' +
      '<div class="hire-bar">' + api.seg('jobview', [['board', 'Board'], ['list', 'List']], view, 'Candidates view') + '<p class="muted">' + api.esc(plural(H.ofJob(j.id).filter(function (c) { return c.stage !== 'rejected'; }).length, 'candidate', 'candidates') + ' in play') + '</p></div>' + body;
  }
  function candTable(api, j) {
    return api.table('hiring-cand-' + j.id, {
      label: 'Candidates for ' + j.title, rowHeader: true, sort: 'stage', dir: -1,
      views: [['play', 'In play', function (c) { return c.stage !== 'rejected'; }], ['rejected', 'Rejected', function (c) { return c.stage === 'rejected'; }], ['all', 'All candidates', function () { return true; }]],
      rows: H.ofJob(j.id), empty: 'No candidates in this view yet.',
      cols: [
        { k: 'name', label: 'Candidate', fixed: true, fmt: function (c) { return '<button type="button" class="linkbtn" data-go="' + candRoute(c.id) + '">' + api.esc(c.name) + '</button>'; } },
        { k: 'stage', label: 'Stage', filter: true, get: function (c) { return H.stageLabel(c.stage); }, fmt: function (c) { return stageBadge(api, c); } },
        { k: 'status', label: 'Status', get: function (c) { var t = tagOf(c); return t ? t[0] : ''; }, fmt: function (c) { var t = tagOf(c); return t ? api.badge(t[0], t[1]) : '<span class="muted" aria-hidden="true">–</span><span class="sr">No status</span>'; } },
        { k: 'days', label: 'Days in stage', num: true, get: function (c) { return H.daysIn(c); } },
        { k: 'source', label: 'Source', filter: true },
        { k: 'city', label: 'City', filter: true },
        { k: 'years', label: 'Experience', num: true, fmt: function (c) { return api.esc(plural(c.years, 'year', 'years')); } },
        { k: 'notice', label: 'Notice', num: true, fmt: function (c) { return api.esc(c.notice + ' days'); } },
        { k: 'exp', label: 'Expected CTC', money: true, num: true, get: function (c) { return c.expectedCtc; }, fmt: function (c) { return api.esc(api.money(c.expectedCtc)); } }
      ]
    });
  }
  function mountBoard(api, el) {
    var jid = el.getAttribute('data-hboard'), j = H.job[jid];
    var notes = { offer: 'Needs every scorecard', hired: 'Needs a signed offer' };
    NayaBoard(el, {
      label: 'Candidates for ' + j.title, noun: ['candidate', 'candidates'], staleDays: 8,
      help: 'To move a card with the keyboard, focus it and press Space, use the arrow keys, then Space to drop. Enter opens the candidate. Or use the Move to menu on each card.',
      columns: H.stages.map(function (s) {
        return { id: s[0], title: s[1], note: notes[s[0]], empty: 'No one in ' + s[1] + '.', cards: H.ofJob(jid).filter(function (c) { return c.stage === s[0]; }).map(function (c) { var t = tagOf(c); return { id: c.id, name: c.name, role: plural(c.years, 'year', 'years') + ' · ' + c.city, tag: t && t[0], tone: t && t[1], days: H.daysIn(c), tint: 1 }; }) };
      }),
      onOpen: function (card) { api.go(candRoute(card.id)); },
      /* a move that needs a reason or a signed offer waits on the board while the dialog asks; the dialog's answer re-renders the board from the data */
      confirmMove: function (card, from, to, index, done) {
        if (from.id === to.id) return true;
        var chk = H.canMove(card.id, to.id); if (chk.error) { done(chk.error); return; }
        if (chk.code !== 'reason' && to.id !== 'hired') return true;
        setTimeout(function () { openDlg(api, to.id === 'hired' && chk.code !== 'reason' ? 'hire' : 'move', { cid: card.id, to: to.id }, '[data-card="' + card.id + '"] .n-board__grab'); }, 0);
      },
      onMove: function (card, from, to) {
        if (from.id === to.id) { H.reorder(jid, to.id, to.cards.map(function (x) { return x.id; })); return true; }
        var r = H.move(card.id, to.id); if (r.error) return r.error;
        setTimeout(function () { afterMove(api, r, '[data-card="' + card.id + '"] .n-board__grab'); }, 0);
        return true;
      }
    });
  }
  function afterMove(api, r, focusSel) {
    var c = H.cand[r.undo.cid];
    api.rerender(focusSel);
    var msg = r.to === 'rejected' ? 'Rejected ' + c.name + '.' : r.to === 'hired' ? c.name + ' is hired. Start onboarding next.' : 'Moved ' + c.name + ' to ' + H.stageLabel(r.to) + '.' + (r.to === 'offer' ? ' Make the offer next.' : '');
    api.toast(msg, 'Undo', function () { var u = H.undoMove(r.undo); if (u && u.error) { api.toast(msgOf(u)); return; } api.rerender(focusSel); api.toast(c.name + ' is back in ' + H.stageLabel(r.from) + '.'); });
  }

  /* ======================= Candidate page ======================= */
  function nextBtn(api, c, ns, ctab) {
    var primary = { move: 1, schedule: 1, score: 1, offer: 1, hire: 1, onboard: 1, reconsider: 0, otab: /^Review/.test(ns.label) && ctab !== 'offer' ? 1 : 0, stab: 0, itab: 0, onboarding: 0 }[ns.act];
    if (ns.act === 'onboard' && !onboardReady()) return sbtn(api.esc(ns.label), 'data-mact="next" aria-disabled="true" aria-describedby="hire-ob-why"', 'n-btn--primary');
    if (ns.act === 'onboarding') return '<a class="n-btn n-btn--secondary" href="#onboarding" data-go="onboarding">' + api.esc(ns.label) + '</a>';
    return sbtn(api.esc(ns.label), 'data-mact="next"', primary ? 'n-btn--primary' : 'n-btn--secondary');
  }
  function onboardReady() { return !!(D.onboard && typeof D.onboard.startFromCandidate === 'function'); }
  function candPage(api, c, ctab) {
    var j = H.jobOf(c), ns = H.nextStep(c.id), live = c.stage !== 'rejected' && c.stage !== 'hired';
    var btns = nextBtn(api, c, ns, ctab) +
      (live && ns.act !== 'schedule' ? sbtn('Schedule interview', 'data-mact="schedule"') : '') +
      (!c.onboarding && c.stage !== 'rejected' ? sbtn('Move stage', 'data-mact="move"') : '') +
      (live ? sbtn('Reject', 'data-mact="reject"', 'n-btn--ghost') : '');
    var sum = '<section class="n-plate hire-sum" aria-label="Stage and next step"><div class="hire-sum__top">' + stageBadge(api, c) + '<span class="muted">' + api.esc(c.stage === 'rejected' ? 'Since ' + H.day(c.rejection.at) : plural(H.daysIn(c), 'day', 'days') + ' in ' + H.stageLabel(c.stage)) + '</span>' +
      '<span class="muted"><button type="button" class="linkbtn" data-go="hiring-job-' + j.id + '">' + api.esc(j.title) + '</button></span></div>' +
      '<p class="hire-sum__next"><b>Next step</b> ' + api.esc(ns.text) + '</p><div class="n-btn-group hire-acts">' + btns + '</div>' +
      (ns.act === 'onboard' && !onboardReady() ? '<p class="n-note" id="hire-ob-why">' + api.icon('info', 'ic--sm') + '<span>Onboarding isn’t set up in this workspace yet, so Naya can’t hand ' + api.esc(first(c.name)) + ' over to it. Ask an admin to turn on Onboarding. Everything from the offer is kept for when it is.</span></p>' : '') +
      (c.onboarding ? '<p class="n-note">' + api.icon('check', 'ic--sm') + '<span>Onboarding started ' + api.esc(H.day(c.onboarding.at)) + '. <a class="linkbtn" href="#onboarding" data-go="onboarding">Open onboarding</a></span></p>' : '') + '</section>';
    var body = ctab === 'resume' ? resume(api, c) : ctab === 'scorecards' ? scorecards(api, c) : ctab === 'offer' ? offerTab(api, c) : ctab === 'activity' ? activity(api, c) : candOverview(api, c);
    return api.head(c.name, (c.role + ' at ' + c.company), { back: true }) + sum + api.tabs('ctab', CTABS, ctab, 'Candidate sections') + api.tabpanel('ctab', ctab, body);
  }
  function candOverview(api, c) {
    var j = H.jobOf(c), row = function (k, v) { return '<div><dt>' + k + '</dt><dd>' + v + '</dd></div>'; };
    var facts = '<dl class="n-dl n-dl--grid">' + row('Applied', api.esc(H.day(c.applied) + ' · ' + c.source + (c.referrer ? ', referred by ' + nm(c.referrer) : ''))) + row('Experience', api.esc(plural(c.years, 'year', 'years'))) + row('City', api.esc(c.city)) + row('Notice period', api.esc(c.notice + ' days')) +
      row('Email', api.esc(c.email)) + row('Phone', api.esc(c.phone)) + row('Current CTC', pay(api, c.currentCtc)) + row('Expected CTC', pay(api, c.expectedCtc)) + '</dl>' +
      (api.ms.showPay && c.expectedCtc > j.bandMax ? '<p class="n-note">' + api.icon('info', 'ic--sm') + '<span>Expected pay is above the band for this job, ' + api.esc(band(api, j)) + '.</span></p>' : '');
    var ivs = H.ivsOf(c.id), ivHtml = ivs.length ? '<ul class="n-entries">' + ivs.map(function (x) {
      var done = H.isDone(x), s = scoreState(x);
      return '<li class="n-entry n-entry--static n-entry--2"><span class="n-entry__t">' + api.esc(x.round + ' · ' + H.when(x)) + '<small class="n-entry__s">' + api.esc(x.panel.map(nm).join(', ') + ' · ' + x.mode) + '</small></span><span class="hire-acts">' +
        (done ? api.badge('Scorecards ' + s[0], s[1]) : api.badge('Booked', 'info') + sbtn('Reschedule<span class="sr"> the ' + api.esc(H.ivName(x.round)) + '</span>', 'data-mact="resched" data-v="' + x.id + '"', 'n-btn--secondary n-btn--sm') + sbtn('Cancel<span class="sr"> the ' + api.esc(H.ivName(x.round)) + '</span>', 'data-mact="cancel" data-v="' + x.id + '"', 'n-btn--ghost n-btn--sm')) + '</span></li>';
    }).join('') + '</ul>' : emptyPlate(api, 'No interviews yet', c.stage === 'applied' ? 'Move ' + first(c.name) + ' to Screen, then book a phone screen.' : 'Book the first round with Schedule interview.');
    var rej = c.stage === 'rejected' && !c.rejection.noteSent && !(api.ms.noteDismissed || {})[c.id] ? '<div data-hact="rejnote"></div>' : '';
    return '<div class="cols"><div class="col-main">' + rej + plate(api, 'h-facts', 'Details', facts, payToggle(api)) + plate(api, 'h-ivlist', 'Interviews', ivHtml) + '</div>' +
      '<div class="col-side"><section class="n-plate" aria-label="Comments"><div id="hiring-cm-' + api.esc(c.id) + '" data-hcomments></div></section></div></div>';
  }
  function resume(api, c) {
    var j = H.jobOf(c), file = c.name.replace(/ /g, '_') + '_resume.pdf', y = 2026;
    var p1 = '<header class="n-doc__head"><div><h3>' + api.esc(c.name) + '</h3><p class="n-muted">' + api.esc(c.role + ' · ' + c.city) + '</p></div><p class="n-muted">' + api.esc(c.email) + '<br>' + api.esc(c.phone) + '</p></header>' +
      '<div><h4>Summary</h4><p>' + api.esc(plural(c.years, 'year', 'years') + ' as ' + c.role.toLowerCase() + ', now at ' + c.company + '. Applying for ' + j.title + ' in ' + j.location + '. Notice period ' + c.notice + ' days.') + '</p></div>' +
      '<div><h4>Experience</h4><dl class="n-dl"><div><dt>' + api.esc(c.role + ', ' + c.company) + '</dt><dd>' + (y - (c.prev ? c.years - c.prev[2] : c.years)) + ' to now</dd></div>' + (c.prev ? '<div><dt>' + api.esc(c.prev[1] + ', ' + c.prev[0]) + '</dt><dd>' + (y - c.years) + ' to ' + (y - c.years + c.prev[2]) + '</dd></div>' : '') + '</dl></div>' +
      '<div><h4>Selected work</h4><p>' + api.esc(c.highlight) + '</p></div>';
    var p2 = '<div><h4>Education</h4><dl class="n-dl"><div><dt>' + api.esc(c.edu.replace(/, \d{4}$/, '')) + '</dt><dd>' + api.esc(c.edu.slice(-4)) + '</dd></div></dl></div><div><h4>Skills</h4><p>' + api.esc(c.skills) + '</p></div><div><h4>Languages</h4><p>English, Hindi' + (j.kind === 'sup' ? ', Kannada' : '') + '</p></div><p class="n-doc__foot">Fictional résumé made for this prototype. Uploaded ' + api.esc(H.day(c.applied)) + '.</p>';
    return '<figure class="n-viewer" data-file="' + api.esc(file) + '" data-state="ready" data-hviewer aria-labelledby="hire-vw-t">' +
      '<div class="n-viewer__bar"><div class="n-viewer__file"><span class="n-file" aria-hidden="true">PDF</span><span><b id="hire-vw-t">' + api.esc(file) + '</b><small>2 pages · uploaded ' + api.esc(H.day(c.applied)) + '</small></span></div><div class="n-viewer__tools">' +
      '<span class="n-viewer__pages" role="group" aria-label="Pages"><button type="button" class="n-btn n-btn--ghost n-btn--icon" data-vw="prev" aria-label="Previous page">' + api.icon('chev-l', 'ic--sm') + '</button><span data-vw-page>Page 1 of 2</span><button type="button" class="n-btn n-btn--ghost n-btn--icon" data-vw="next" aria-label="Next page">' + api.icon('chev-r', 'ic--sm') + '</button></span>' +
      '<span class="n-viewer__zoom" role="group" aria-label="Zoom"><button type="button" class="n-btn n-btn--ghost n-btn--icon" data-vw="out" aria-label="Zoom out">' + api.icon('minus', 'ic--sm') + '</button><span data-vw-zoom>100%</span><button type="button" class="n-btn n-btn--ghost n-btn--icon" data-vw="in" aria-label="Zoom in">' + api.icon('plus', 'ic--sm') + '</button></span>' +
      '<button type="button" class="n-btn n-btn--secondary n-viewer__dl">' + api.icon('download', 'ic--sm') + 'Download</button></div></div>' +
      '<div class="n-viewer__stage" tabindex="0" role="region" aria-label="' + api.esc(file) + ', pages"><div class="n-viewer__sheet"><article class="n-doc" aria-label="Page 1">' + p1 + '</article></div><div class="n-viewer__sheet"><article class="n-doc" aria-label="Page 2">' + p2 + '</article></div></div><p class="sr" aria-live="polite" data-vw-live></p></figure>';
  }
  function scorecards(api, c) {
    var j = H.jobOf(c), ivs = H.ivsOf(c.id), done = ivs.filter(H.isDone), later = ivs.filter(function (x) { return !H.isDone(x); }), all = H.scoresOf(c.id);
    var hasSum = c.comments.some(function (m) { return m.naya; }), draft = all.length && !H.owed(c.id).length && !hasSum && !(api.ms.sumDismissed || {})[c.id] ? '<div data-hact="summary"></div>' : '';
    var avg = H.avg(c.id), avgHtml = all.length ? '<div class="hire-avg">' + avg.map(function (a) {
      var on = a.avg == null ? 0 : Math.round(a.avg), pips = '<span class="n-rating__pips" aria-hidden="true">' + [1, 2, 3, 4].map(function (i) { return '<i' + (i <= on ? ' class="is-on"' : '') + '></i>'; }).join('') + '</span>';
      return '<div class="n-rating n-rating--read"><span class="n-rating__name">' + api.esc(a.label) + '</span>' + (a.avg == null ? '<b>Not rated</b>' : pips + '<b>' + a.avg + ' of 4</b><span>' + api.esc(H.scale[on - 1][1]) + '</span>') + '<small>' + api.esc(plural(a.n, 'score', 'scores')) + '</small></div>';
    }).join('') + '</div>' : emptyPlate(api, 'No scorecards yet', 'Scorecards open after each interview. Every interviewer scores before an offer.');
    var rounds = done.map(function (x) {
      var list = x.panel.map(function (by) {
        var s = H.scoreOf(x.id, by), who = by === 'aarav' ? 'You' : nm(by);
        if (s) {
          var r = H.recOf(s.rec), comps = j.comps.map(function (k) { var v = s.ratings[k[0]]; return '<li>' + api.esc(k[1]) + ' <b>' + (v == null ? 'N/A' : v) + '</b></li>'; }).join('');
          return '<li class="hire-sc"><div class="hire-sc__top">' + cav(nm(by)) + '<b>' + api.esc(who) + '</b>' + api.badge(r[1], r[2]) + '<span class="muted">' + api.esc(when(s.at) + (s.enteredBy ? ' · entered by ' + s.enteredBy : '')) + '</span></div><ul class="hire-comp" aria-label="Scores">' + comps + '</ul>' + (s.note ? '<p class="hire-sc__note">' + api.esc(s.note) + '</p>' : '') + '</li>';
        }
        var o = H.owed(c.id).filter(function (q) { return q.iv.id === x.id && q.by === by; })[0], late = o && o.late;
        return '<li class="hire-sc"><div class="hire-sc__top">' + cav(nm(by)) + '<b>' + api.esc(who) + '</b>' + api.badge(late ? 'Late' : 'Due today', late ? 'danger' : 'warning') + '<span class="muted">' + api.esc('Due ' + H.day(H.dueOf(x))) + '</span></div>' +
          '<div class="hire-acts">' + (by === 'aarav' ? sbtn('Fill in your scorecard', 'data-mact="score" data-v="' + x.id + '|aarav"') : sbtn('Draft a reminder<span class="sr"> to ' + api.esc(nm(by)) + '</span>', 'data-mact="remind" data-v="' + x.id + '|' + by + '"') + demoTag() + sbtn('Record ' + api.esc(first(nm(by))) + '’s scorecard', 'data-mact="score" data-v="' + x.id + '|' + by + '"', 'n-btn--ghost')) + '</div></li>';
      }).join('');
      return plate(api, 'h-r-' + x.id, x.round + ' · ' + H.day(x.date), '<ul class="hire-scs">' + list + '</ul>');
    }).join('');
    var laterHtml = later.length ? plate(api, 'h-later', 'Coming up', '<ul class="n-entries">' + later.map(function (x) { return '<li class="n-entry n-entry--static n-entry--2"><span class="n-entry__t">' + api.esc(x.round + ' · ' + H.when(x)) + '<small class="n-entry__s">' + api.esc(x.panel.map(nm).join(', ') + '. Scorecards open after it ends.') + '</small></span>' + api.badge('Booked', 'info') + '</li>'; }).join('') + '</ul>') : '';
    return draft + plate(api, 'h-avg', 'Average by competency', avgHtml, all.length ? '<span class="muted">Scale 1 to 4. 3 meets the bar.</span>' : '') + rounds + laterHtml;
  }
  function chainList(api, o) {
    return '<ol class="n-timeline">' + o.chain.map(function (s, i) {
      var cls = s.status === 'done' ? 'is-done' : s.status === 'current' ? 'is-current' : '', word = { done: 'Approved', current: o.status === 'draft' ? 'Sent back' : 'Waiting', next: 'Next' }[s.status];
      return '<li class="' + cls + '"' + (s.status === 'current' ? ' aria-current="step"' : '') + '><span class="n-tl-dot" aria-hidden="true">' + (s.status === 'done' ? api.icon('check', 'ic--sm') : i + 1) + '</span><div><b>' + api.esc(s.id === 'aarav' ? 'You' : nm(s.id)) + '</b><small>' + api.esc(s.role) + '</small></div><span class="n-r">' + api.esc(word + (s.at ? ', ' + when(s.at) : '')) + '</span></li>';
    }).join('') + '</ol>';
  }
  function offerFacts(api, c) {
    var o = c.offer, j = H.jobOf(c);
    return '<dl class="n-dl n-dl--grid"><div><dt>Designation</dt><dd>' + api.esc(o.designation) + '</dd></div><div><dt>Annual CTC</dt><dd>' + pay(api, o.ctc) + '</dd></div><div><dt>Band</dt><dd>' + api.esc(band(api, j)) + '</dd></div><div><dt>Expected</dt><dd>' + pay(api, c.expectedCtc) + '</dd></div><div><dt>Joining date</dt><dd>' + api.esc(H.day(o.joinDate)) + '</dd></div><div><dt>Made by</dt><dd>' + api.esc(o.madeBy + ', ' + when(o.made)) + '</dd></div></dl>';
  }
  function offerTab(api, c) {
    var o = c.offer, j = H.jobOf(c);
    if (!o || o.status === 'withdrawn') {
      var chk = H.canMove(c.id, 'offer');
      return plate(api, 'h-offer', 'Offer', c.stage === 'offer' ? emptyPlate(api, 'No offer yet', 'Every scorecard is in. Make the offer: it goes to ' + nm(j.managerId) + ', then Finance (Rohit Sen), then HR to approve before anything reaches ' + first(c.name) + '.') + '<div class="hire-acts">' + (H.nextStep(c.id).act === 'offer' ? '' : sbtn('Make offer', 'data-mact="offer"')) + '</div>'
        : emptyPlate(api, 'No offer yet', c.stage === 'rejected' ? first(c.name) + ' was rejected.' : 'Offers open once ' + first(c.name) + ' reaches Offer. ' + (chk.error && chk.code !== 'same' ? chk.error : '')));
    }
    var top = plate(api, 'h-offer', 'Offer for ' + c.name, offerFacts(api, c), payToggle(api));
    if (o.status === 'draft') return top + '<div class="n-alert n-alert--warning" role="status">' + api.icon('alert', 'ic--sm') + '<div><b>' + api.esc((o.backBy || 'An approver') + ' sent the offer back.') + '</b> <span>' + api.esc(o.note) + '</span></div></div>' + plate(api, 'h-chain', 'Approvals', chainList(api, o));
    if (o.status === 'pending') {
      var cur = H.approver(c.id), mine = cur.id === 'aarav';
      return '<div class="hire-bar"><p class="muted">' + api.esc('Made by ' + o.madeBy + ', ' + when(o.made)) + '</p>' + payToggle(api) + '</div><div data-happroval></div>' + (mine ? '' : '<section class="n-plate hire-demo" aria-label="Demo control"><p>' + demoTag() + ' <span>In the real product ' + api.esc(nm(cur.id)) + ' approves from Naya or email. Record it here to keep the demo moving.</span></p><div class="hire-acts">' + sbtn('Record approval as ' + api.esc(nm(cur.id)), 'data-mact="approvedemo"') + '</div></section>');
    }
    var chain = plate(api, 'h-chain', 'Approvals', chainList(api, o));
    if (o.status === 'approved' && !o.letter) return top + '<div data-hact="letter"></div>' + chain;
    return top + letterDoc(api, c) + chain;
  }
  function letterDoc(api, c) {
    var o = c.offer, j = H.jobOf(c), text = o.letter || H.letterOf(c.id), sent = o.status === 'sent' || o.status === 'signed';
    var paras = text.split('\n\n').map(function (p) { return '<p>' + p.split('\n').map(api.esc).join('<br>') + '</p>'; }).join('');
    var eb = NayaUI.esignBlock, meRole = 'HR, for Meridian India · signs first', themRole = 'Candidate · signs second';
    var meSign = sent ? eb({ id: 'hs-1', name: D.me.name, role: meRole, state: 'signed', badge: ['Signed ' + H.day(o.sentAt.slice(0, 10)), 'success'] })
      : eb({ id: 'hs-1', name: D.me.name, label: D.me.name + ' (you)', role: meRole, badge: ['Waiting for you', 'warning'], html: sbtn('Sign and send', 'data-mact="sign"', 'n-btn--primary n-btn--sm') });
    var them = o.status === 'signed' ? eb({ id: 'hs-2', name: c.name, role: themRole, state: 'signed', badge: ['Signed ' + H.day(o.signedAt.slice(0, 10)), 'success'] })
      : sent ? eb({ id: 'hs-2', name: c.name, role: themRole, badge: ['Waiting for ' + first(c.name), 'warning'], html: '<span class="n-hint">Sent to ' + api.esc(c.email) + ' on ' + api.esc(H.day(o.sentAt.slice(0, 10))) + '.</span>' + demoTag() + sbtn('Record ' + api.esc(first(c.name)) + '’s signature', 'data-mact="recordsig"', 'n-btn--secondary n-btn--sm') })
      : eb({ id: 'hs-2', name: c.name, role: themRole, badge: ['Waiting', 'plain'], html: '<span class="n-hint">Opens for ' + api.esc(first(c.name)) + ' after you sign.</span>' });
    return '<article class="n-doc hire-letter" aria-labelledby="hire-letter-t"><header class="n-doc__head"><div><h3 id="hire-letter-t" tabindex="-1">Offer letter · ' + api.esc(j.id.toUpperCase().replace('J', 'JOB-')) + '</h3><p class="n-muted">Meridian India Pvt Ltd · ' + api.esc(j.location) + '</p></div><div class="hire-letter__to"><b>' + api.esc(c.name) + '</b><p class="n-muted">' + api.esc(o.designation + ' · joins ' + H.day(o.joinDate)) + '</p></div></header>' + paras +
      annexure(api, c) +
      '<div class="n-doc__signs">' + meSign + them + '</div><p class="n-doc__foot">Signers sign in order. Each one gets a signed copy by email.</p></article>';
  }
  /* Annexure A: the terms and the CTC breakdown, from the payroll salary structure (H.ctcBreakdown); amounts follow Show pay */
  function annexure(api, c) {
    var o = c.offer, j = H.jobOf(c), b = H.ctcBreakdown(o.ctc, j.location), esc = api.esc;
    var cell = function (n) { return n == null ? '<span class="sr">Not monthly</span>' : pay(api, n); };
    var rows = b.lines.map(function (l) {
      var th = l.total ? '<b>' + esc(l.label) + '</b>' : esc(l.label);
      if (l.none) return '<tr><th scope="row">' + th + '</th><td colspan="2" class="muted">' + esc(l.none) + '</td></tr>';
      return '<tr><th scope="row">' + th + '</th><td class="n-r n-num">' + cell(l.month, l) + '</td><td class="n-r n-num">' + cell(l.year, l) + '</td></tr>';
    }).join('');
    var terms = [['Joining date', H.day(o.joinDate)], ['Location', j.location + ' office'], ['Probation', H.PROBATION_MONTHS + ' months, until ' + H.day(H.probationEnd(o.joinDate))], ['Notice period', H.NOTICE.probation + ' during probation, ' + H.NOTICE.confirmed + ' after'],
      ['Provident fund', 'Applies'], ['ESI', b.esi ? 'Applies' : 'Does not apply, gross above ₹21,000 a month'], ['Professional tax', b.ptState]];
    return '<section class="hire-annex" aria-labelledby="hire-annex-t"><h4 id="hire-annex-t">Annexure A · Terms and cost to company</h4>' +
      '<div class="n-table-wrap" tabindex="0" role="region" aria-label="Terms of the offer"><table class="n-table hire-terms"><caption class="sr">Terms of the offer</caption><thead><tr><th scope="col">Term</th><th scope="col">Detail</th></tr></thead><tbody>' + terms.map(function (t) { return '<tr><th scope="row">' + esc(t[0]) + '</th><td>' + esc(t[1]) + '</td></tr>'; }).join('') + '</tbody></table></div>' +
      '<div class="n-table-wrap" tabindex="0" role="region" aria-label="Cost to company breakdown"><table class="n-table"><caption class="sr">Cost to company breakdown for ' + esc(c.name) + (api.ms.showPay ? '' : ', amounts hidden') + '</caption><thead><tr><th scope="col">Component</th><th scope="col" class="n-r">Monthly</th><th scope="col" class="n-r">Yearly</th></tr></thead><tbody>' + rows + '</tbody></table></div>' +
      '<p class="n-doc__foot">' + esc('Gross salary is the same structure payroll pays every month: basic 60%, HRA 30%, special allowance the rest. ' + (b.rounding ? 'The yearly special allowance carries a few rupees of rounding, so the lines add up to the CTC. ' : '') + 'Amounts are before tax and employee deductions.') + '</p></section>';
  }
  function activity(api, c) {
    return plate(api, 'h-act', 'Activity', '<ol class="n-timeline">' + c.activity.map(function (a) { return '<li><span class="n-tl-dot" aria-hidden="true"></span><div><b>' + api.esc(a.what) + '</b><small>' + api.esc(a.who + (a.naya ? ' · drafted by Naya' : '')) + '</small></div><span class="n-r">' + api.esc(when(a.at)) + '</span></li>'; }).join('') + '</ol>');
  }

  /* ======================= Scheduling ======================= */
  function suggest(c, round) {
    var j = H.jobOf(c), used = H.panelOf(c.id);
    if (round === 'Phone screen') return [j.recruiterId];
    if (round === 'Hiring manager') return [j.managerId];
    if (round === 'Culture and values') return ['aarav', j.managerId];
    var pool = D.people.filter(function (p) { return p.department === j.department && p.id !== j.managerId && p.secRole !== 'Manager'; }).map(function (p) { return p.id; });
    var fresh = pool.filter(function (id) { return used.indexOf(id) < 0; }), pick = (fresh.length >= 2 ? fresh : pool).slice(0, 2);
    return round === 'System design' ? [j.managerId, pick[0]] : pick;
  }
  function schedInit(api, c, x) {
    var ms = api.ms, key = x ? 're-' + x.id : c.id;
    if (ms.sched === key) return;
    var j = H.jobOf(c), left = j.rounds.filter(function (r) { return !H.ivsOf(c.id).some(function (y) { return y.round === r; }); });
    ms.sched = key; ms.slot = null;
    ms.round = x ? x.round : left[0] || j.rounds[j.rounds.length - 1];
    ms.mode = x ? x.mode : ms.round === 'Phone screen' ? 'Phone call' : 'Video call';
    ms.panel = x ? x.panel.slice() : suggest(c, ms.round);
  }
  function panelOptions(c) {
    var j = H.jobOf(c), ids = [];
    var add = function (id) { if (P(id) && ids.indexOf(id) < 0) ids.push(id); };
    add(j.managerId); add('aarav'); add(j.recruiterId);
    D.people.forEach(function (p) { if (p.department === j.department) add(p.id); });
    ['lakshmi-desai', 'bhavna-pillai', 'aditi-shah', 'zoya-menon', 'meera-das'].forEach(add);
    return ids.map(function (id) { var p = P(id); return { id: id, label: p.name + (id === 'aarav' ? ' (you)' : ''), sub: p.position, group: p.department }; });
  }
  function conflicts(api, slots) {
    var ms = api.ms, panel = ms.panel || [];
    if (!panel.length) return emptyPlate(api, 'No one picked yet', 'Add interviewers to see when they are all free.');
    var lines = panel.map(function (id) {
      var n = 0, off = []; slots.busy.forEach(function (b) { if (b.label.split(', ').indexOf(first(nm(id))) > -1) n++; });
      slots.off.filter(function (o) { return o.id === id; }).forEach(function (o) { off.push(o.text); });
      return '<li class="n-entry n-entry--static n-entry--2"><span class="n-entry__t">' + api.esc(nm(id)) + '<small class="n-entry__s">' + api.esc(off.length ? off.join('. ') : n ? 'Busy in ' + plural(n, 'slot', 'slots') + ' of the next two weeks' : 'Free in every slot') + '</small></span>' + api.badge(off.length ? 'On leave' : n ? 'Some conflicts' : 'Free', off.length ? 'warning' : n ? 'info' : 'success') + '</li>';
    }).join('');
    return '<p class="hire-free"><b>' + plural(slots.slots.length, 'time', 'times') + '</b> when everyone is free, over the next two weeks.</p><ul class="n-entries">' + lines + '</ul>';
  }
  function slotsFor(api) { var x = api.ms.reschedIv ? H.iv(api.ms.reschedIv) : null; return H.freeSlots(api.ms.panel || [], H.weekOf(H.today), 12, x ? x.id : null); }
  function schedPage(api, c, x) {
    schedInit(api, c, x); var ms = api.ms, j = H.jobOf(c); ms.reschedIv = x ? x.id : null; ms.schedCid = c.id;
    var slots = slotsFor(api);
    var form = '<div class="n-form-grid">' + api.field('round', 'Round', 'select', ms.round, { options: j.rounds.concat(j.rounds.indexOf(ms.round) < 0 ? [ms.round] : []), attrs: '' }).replace('<select ', '<select data-mchange="round"' + (x ? ' disabled' : '') + ' ') +
      api.field('mode', 'Where', 'select', ms.mode, { options: ['Video call', 'Phone call', j.location + ' office'] }).replace('<select ', '<select data-mchange="mode"' + (x ? ' disabled' : '') + ' ') + '</div>';
    var picker = x ? '<div class="n-field"><span class="n-label">Panel</span><p class="n-static">' + api.esc(x.panel.map(nm).join(', ')) + '</p><p class="n-hint">To change the panel, cancel this interview and book a new one.</p></div>'
      : '<div class="n-field n-combo n-combo--multi" data-hmulti><label class="n-label" for="hire-panel-' + api.uid + '">Interview panel</label><div class="n-combo__box"><ul class="n-combo__chips" aria-label="Chosen interviewers"></ul>' +
        '<input id="hire-panel-' + api.uid + '" role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="hire-panel-list-' + api.uid + '" aria-describedby="hire-panel-count-' + api.uid + ' hire-panel-hint-' + api.uid + '" placeholder="Add an interviewer" autocomplete="off">' +
        '<ul class="n-listbox" role="listbox" id="hire-panel-list-' + api.uid + '" aria-label="People" aria-multiselectable="true" hidden></ul></div><p class="n-combo__count" id="hire-panel-count-' + api.uid + '" aria-live="polite"></p><span class="n-hint" id="hire-panel-hint-' + api.uid + '">Up to 4 people. The times below change as you add or remove someone.</span></div>';
    var grid = '<div id="hiring-tg" data-htg></div>';
    var title = x ? 'Reschedule the ' + H.ivName(x.round) : 'Schedule interview';
    return api.head(title, c.name + ' · ' + j.title, { back: true }) +
      '<div class="cols"><div class="col-main">' + plate(api, 'h-who', x ? 'Interview' : 'Round and panel', form + picker) + '</div>' +
      '<div class="col-side">' + plate(api, 'h-conf', 'Who is free', '<div data-hconf>' + conflicts(api, slots) + '</div>') + (x ? plate(api, 'h-now', 'Booked now', '<p>' + api.esc(H.when(x) + ', ' + x.mode) + '</p>') : '') + '</div></div>' +
      plate(api, 'h-when', 'Pick a time', '<p class="muted">Times show only where every interviewer is free. Busy blocks name who is busy.</p>' + grid);
  }
  function mountGrid(api) {
    var el = api.root.querySelector('[data-htg]'); if (!el) return;
    var ms = api.ms, s = slotsFor(api), firstDate = ms.tgDate || (ms.slot ? ms.slot.date : s.slots.length ? s.slots[0].date : H.today);
    if (!ms.panel || !ms.panel.length) { el.innerHTML = emptyPlate(api, 'Add an interviewer first', 'Free times appear once the panel has at least one person.'); return; }
    if (!s.slots.length) { el.innerHTML = emptyPlate(api, 'No time works for everyone', 'Nobody on this panel is free at the same time in the next two weeks. Try a smaller panel or swap someone.'); }
    else NayaTimeGrid(el, {
      label: 'Free times', mode: 'pick', multiple: false, date: firstDate, view: ms.tgView || 'week', days: 5, start: 10, end: 18, today: H.today, now: H.now,
      onNavigate: function (date, view) { ms.tgDate = date; ms.tgView = view; },
      slots: s.slots, busy: s.busy, selected: ms.slot ? [ms.slot.date + 'T' + ms.slot.start] : [],
      sendLabel: function (n) { return n ? (ms.reschedIv ? 'Move to this time' : 'Book this time') : 'Pick a time first'; },
      onPick: function (list) { ms.slot = list[0] || null; },
      onSend: function (list) { if (!list[0]) return; ms.slot = list[0]; openDlg(api, 'book', { cid: ms.schedCid }, '[data-tg-send]'); }
    });
    var cf = api.root.querySelector('[data-hconf]'); if (cf) cf.innerHTML = conflicts(api, s);
  }

  /* ======================= Dialogs ======================= */
  function openDlg(api, name, dv, from) { var ms = api.ms; ms.dialog = name; ms.dv = dv || {}; ms.err = null; ms.from = from || null; api.focusNext(); api.render(); }
  function closeDlg(api) { var ms = api.ms, from = ms.from; ms.dialog = null; ms.dv = null; ms.err = null; ms.from = null; return from; }
  function overlay(api) {
    var ms = api.ms, dv = ms.dv || {}, c = dv.cid && H.cand[dv.cid], esc = api.esc;
    switch (ms.dialog) {
      case 'job': {
        var v = dv.vals || {}, mgrs = D.people.filter(function (p) { return p.secRole === 'Manager'; });
        var o = function (n, l, t, val, ex) { ex = ex || {}; ex.error = err(api, n); ex.required = true; return api.field(n, l, t, val == null ? '' : val, ex); };
        return dlgForm(api, 'Open a job', 'job', '<div class="n-form-grid">' + o('title', 'Job title', 'text', v.title, { attrs: ' autocomplete="off"' }) + o('department', 'Department', 'select', v.department || '', { options: [['', 'Choose']].concat(DEPTS) }) +
          o('location', 'Location', 'select', v.location || '', { options: [['', 'Choose'], 'Bengaluru', 'Pune'] }) + o('managerId', 'Hiring manager', 'select', v.managerId || '', { options: [['', 'Choose']].concat(mgrs.map(function (p) { return [p.id, p.name + ', ' + p.position]; })) }) +
          o('headcount', 'Places to fill', 'number', v.headcount || 1, { attrs: ' min="1" max="20" inputmode="numeric"' }) + '<div></div>' +
          o('bandMin', 'Band from, lakh a year', 'number', v.bandMin, { attrs: ' min="1" step="0.5" inputmode="decimal"', hint: 'For example 12 for ₹12,00,000' }) + o('bandMax', 'Band to, lakh a year', 'number', v.bandMax, { attrs: ' min="1" step="0.5" inputmode="decimal"' }) + '</div>' +
          '<p class="n-note">' + api.icon('info', 'ic--sm') + '<span>The job opens today. Offers for it must sit inside the band. Bengaluru jobs go to Lakshmi Desai to recruit, Pune jobs to Zoya Menon.</span></p>', 'Open job');
      }
      case 'move': {
        /* stages the data layer always refuses (a rejected candidate to Offer or Hired, any move once onboarding has started) are not offered */
        var cur = c.stage, opts = H.stages.filter(function (s) { if (s[0] === cur) return false; var k = H.canMove(c.id, s[0]).code; return k !== 'rejected' && k !== 'onboarding'; });
        if (!opts.length) {
          var why = H.canMove(c.id, H.stages.filter(function (s) { return s[0] !== cur; })[0][0]), ref = c.onboarding && c.onboarding.ref;
          return api.dialog(first(c.name) + ' can’t move now', '<div class="n-dialog__body"><p>Now in <b>' + esc(H.stageLabel(cur)) + '</b>.</p><p>' + esc(why.error || (c.name + ' can’t move to another stage now.')) + '</p></div>',
            '<div class="n-dialog__foot">' + (why.code === 'onboarding' ? '<button type="button" class="n-btn n-btn--secondary" data-go="' + (ref ? 'onboarding-plan-' + esc(ref) : 'onboarding') + '">Open the onboarding plan</button>' : '') + '<button type="button" class="n-btn n-btn--primary" data-act="dclose">Close</button></div>');
        }
        var list = opts.map(function (s) {
          var chk = H.canMove(c.id, s[0]), back = chk.code === 'reason', note = chk.error ? 'Not yet: ' + chk.error : back ? 'Moves back. Needs a reason' + (c.offer && ['pending', 'approved', 'sent'].indexOf(c.offer.status) > -1 && s[0] !== 'offer' && s[0] !== 'hired' ? ' and withdraws the offer' : '') + '.' : s[0] === 'hired' ? 'Asks you to confirm next.' : 'Moves forward.';
          return '<label class="n-check"><input type="radio" name="to" value="' + s[0] + '" data-mchange="moveto"' + (dv.to === s[0] ? ' checked' : '') + '><span>' + esc(s[1]) + '<small>' + esc(note) + '</small></span></label>';
        }).join('');
        var chosen = dv.to && H.canMove(c.id, dv.to), needR = chosen && chosen.code === 'reason';
        return dlgForm(api, 'Move ' + c.name, 'move', '<p>Now in <b>' + esc(H.stageLabel(cur)) + '</b>. Choose where ' + esc(first(c.name)) + ' goes next.</p><fieldset class="hire-radios"' + (err(api, 'to') ? ' aria-describedby="hm-to-e"' : '') + '><legend class="n-label">Stage</legend>' + list + '</fieldset>' + errP(api, 'to', 'hm-to-e') +
          (needR ? '<div class="n-field"><label class="n-label" for="hm-r">Reason (required)</label><textarea class="n-input n-textarea" id="hm-r" name="reason" rows="3" aria-required="true"' + (err(api, 'reason') ? ' aria-invalid="true" aria-describedby="hm-r-e"' : '') + '>' + esc(dv.reason || '') + '</textarea>' + errP(api, 'reason', 'hm-r-e') + '<p class="n-hint">Saved in ' + esc(first(c.name)) + '’s activity. The hiring team can see it.</p></div>' : ''), 'Move ' + first(c.name));
      }
      case 'reject': {
        return dlgForm(api, 'Reject ' + c.name + '?', 'reject', '<p>' + esc(first(c.name)) + ' leaves the board for ' + esc(H.jobOf(c).title) + ' and moves to Rejected. ' + (H.upcoming(c.id).length ? 'Booked interviews stay on the calendar until you cancel them. ' : '') + (c.offer && ['pending', 'approved', 'sent'].indexOf(c.offer.status) > -1 ? 'The offer in progress is withdrawn. ' : '') + 'Nothing is sent to ' + esc(first(c.name)) + ' yet: Naya drafts a note for you to check first.</p>' +
          '<fieldset class="hire-radios"' + (err(api, 'reason') ? ' aria-describedby="hr-e"' : '') + '><legend class="n-label">Reason (required)</legend>' + H.rejectReasons.map(function (r, i) { return '<label class="n-check"><input type="radio" name="reason" value="' + i + '"' + (dv.reason === i ? ' checked' : '') + '><span>' + esc(r) + '</span></label>'; }).join('') + '</fieldset>' + errP(api, 'reason', 'hr-e') +
          '<div class="n-field"><label class="n-label" for="hr-note">Note for the hiring team (optional)</label><textarea class="n-input n-textarea" id="hr-note" name="note" rows="2">' + esc(dv.note || '') + '</textarea></div>', 'Reject ' + first(c.name));
      }
      case 'hire': {
        var o2 = c.offer, j = H.jobOf(c), hc = H.stageCounts(j.id).hired + 1;
        return api.dialog('Mark ' + c.name + ' as hired?', '<div class="n-dialog__body"><p>' + esc(first(c.name)) + ' signed the offer on ' + esc(H.day(o2.signedAt.slice(0, 10))) + ' and joins on ' + esc(H.day(o2.joinDate)) + ' as ' + esc(o2.designation) + '.</p><dl class="n-dl"><div><dt>Job</dt><dd>' + esc(j.title) + '</dd></div><div><dt>Places filled after this</dt><dd>' + esc(hc + ' of ' + j.headcount) + '</dd></div></dl>' +
          (hc >= j.headcount ? '<p class="n-note">' + api.icon('info', 'ic--sm') + '<span>That fills the job, so it closes as Filled and leaves the open jobs.</span></p>' : '') + '<p>Next, start onboarding so IT, payroll and the buddy are ready. You can undo this for a few seconds.</p></div>',
          '<div class="n-dialog__foot"><button type="button" class="n-btn n-btn--secondary" data-mact="dclose">Cancel</button><button type="button" class="n-btn n-btn--primary" data-mact="hireyes">Mark as hired</button></div>');
      }
      case 'offer': {
        var j3 = H.jobOf(c), v3 = dv.vals || {}, earliest = H.earliestJoin(c.id);
        var f = function (n, l, t, val, ex) { ex = ex || {}; ex.error = err(api, n); ex.required = true; return api.field(n, l, t, val, ex); };
        return dlgForm(api, (c.offer && c.offer.status === 'draft' ? 'Change the offer for ' : 'Make an offer to ') + c.name, 'offer',
          (c.offer && c.offer.status === 'draft' ? '<div class="n-alert n-alert--warning">' + api.icon('alert', 'ic--sm') + '<div><b>' + esc(c.offer.backBy + ' sent it back:') + '</b> <span>' + esc(c.offer.note) + '</span></div></div>' : '') +
          '<div class="n-form-grid">' + f('designation', 'Designation', 'text', v3.designation) + f('ctc', 'Annual CTC, lakh', 'number', v3.ctc, { attrs: ' min="1" step="0.1" inputmode="decimal"', hint: 'Band ' + H.lakh(j3.bandMin) + ' to ' + H.lakh(j3.bandMax) + '. ' + first(c.name) + ' expects ' + (api.ms.showPay ? H.lakh(c.expectedCtc) : 'a hidden amount (Show pay to see it)') + '.' }) +
          f('joinDate', 'Joining date', 'date', v3.joinDate, { hint: 'After a ' + c.notice + '-day notice the earliest is ' + H.day(earliest) + '.' }) + '</div>' +
          '<p class="n-note">' + api.icon('info', 'ic--sm') + '<span>Nothing goes to ' + esc(first(c.name)) + ' yet. ' + esc(nm(j3.managerId)) + ' approves first, then Rohit Sen for Finance, then Meera Das for HR, because you made the offer. You send the letter once all three approve.</span></p>', 'Send for approval');
      }
      case 'score': {
        var x = H.iv(dv.iv), cc = H.cand[x.cid], comps = H.jobOf(cc).comps, me = dv.by === 'aarav';
        var fs = comps.map(function (k) {
          return '<fieldset class="n-rating" data-comp="' + k[0] + '"><legend>' + esc(k[1]) + '</legend><div class="n-rating__track"><div class="n-rating__scale">' + H.scale.map(function (s) { return '<label class="n-rating__opt"><input type="radio" name="r-' + k[0] + '" value="' + s[0] + '"><span>' + s[0] + '</span><span class="sr">, ' + esc(s[1].toLowerCase()) + '</span></label>'; }).join('') + '</div><div class="n-rating__ends" aria-hidden="true"><span>Well below the bar</span><span>Above the bar</span></div></div>' +
            '<label class="n-check n-rating__na"><input type="checkbox" name="na-' + k[0] + '" data-na>Not applicable for this round</label><p class="n-error" data-rating-error hidden>' + api.icon('alert', 'ic--sm') + 'Pick a score, or mark it Not applicable.</p></fieldset>';
        }).join('');
        var rec = '<fieldset class="n-rating n-rating--desc" data-rec><legend>Recommendation</legend><div class="n-rating__track"><div class="n-rating__scale">' + H.recs.map(function (r) { return '<label class="n-rating__opt"><input type="radio" name="rec" value="' + r[0] + '"><b>' + esc(r[1]) + '</b><span>' + esc({ 'strong-no': 'Clear no', no: 'Lean no', yes: 'Lean yes', 'strong-yes': 'Clear yes' }[r[0]]) + '</span></label>'; }).join('') + '</div></div><p class="n-error" data-rating-error hidden>' + api.icon('alert', 'ic--sm') + 'Choose hire or no hire.</p></fieldset>';
        return dlgForm(api, (me ? 'Your scorecard: ' : nm(dv.by) + '’s scorecard: ') + cc.name, 'score', (me ? '' : '<p class="n-note">' + demoTag() + '<span>In the real product ' + esc(nm(dv.by)) + ' fills this in. Entering it for them keeps the demo moving, and the activity says you entered it.</span></p>') +
          '<p>' + esc(x.round + ' on ' + H.when(x)) + '. Scale 1 to 4: 3 meets the bar for ' + esc(H.jobOf(cc).title.toLowerCase()) + '.</p><div class="hire-scoreform">' + fs + rec + '</div><div class="n-field"><label class="n-label" for="hsc-note">Notes for the panel (optional)</label><textarea class="n-input n-textarea" id="hsc-note" name="note" rows="3"></textarea></div>', 'Submit scorecard', 'n-dialog--wide');
      }
      case 'book': {
        var s2 = ms.slot, x2 = ms.reschedIv && H.iv(ms.reschedIv), cc2 = H.cand[dv.cid];
        if (!s2) return '';
        var range = window.NayaTimeGrid && NayaTimeGrid.range ? NayaTimeGrid.range(s2.date, s2.start, s2.end) : H.day(s2.date) + ', ' + H.time(s2.start);
        return api.dialog(x2 ? 'Move the ' + H.ivName(x2.round) + '?' : 'Book the ' + H.ivName(ms.round) + '?', '<div class="n-dialog__body"><dl class="n-dl"><div><dt>Candidate</dt><dd>' + esc(cc2.name) + '</dd></div><div><dt>When</dt><dd>' + esc(range) + '</dd></div>' + (x2 ? '<div><dt>Was</dt><dd>' + esc(H.when(x2)) + '</dd></div>' : '') + '<div><dt>Panel</dt><dd>' + esc((x2 ? x2.panel : ms.panel).map(nm).join(', ')) + '</dd></div><div><dt>Where</dt><dd>' + esc(x2 ? x2.mode : ms.mode) + '</dd></div></dl>' +
          '<p>' + (x2 ? 'The panel and ' + esc(first(cc2.name)) + ' get the new time by email when you confirm.' : 'Invites go to the panel and to ' + esc(cc2.email) + ' when you book.') + ' You can undo for a few seconds.</p></div>',
          '<div class="n-dialog__foot"><button type="button" class="n-btn n-btn--secondary" data-mact="dclose">Pick another time</button><button type="button" class="n-btn n-btn--primary" data-mact="bookyes">' + (x2 ? 'Move interview' : 'Book interview') + '</button></div>');
      }
      case 'cancel': {
        var x3 = H.iv(dv.iv), cc3 = H.cand[x3.cid];
        return dlgForm(api, 'Cancel the ' + H.ivName(x3.round) + '?', 'cancel', '<p>' + esc(H.when(x3)) + ' with ' + esc(x3.panel.map(nm).join(', ')) + '. They and ' + esc(first(cc3.name)) + ' get a cancellation by email. You can undo for a few seconds.</p><div class="n-field"><label class="n-label" for="hc-why">Reason (optional)</label><input class="n-input" id="hc-why" name="why" autocomplete="off"></div>', 'Cancel interview');
      }
      case 'remind': {
        var x4 = H.iv(dv.iv);
        return api.dialog('Remind ' + nm(dv.by), '<div class="n-dialog__body"><p>' + esc(nm(dv.by)) + ' owes a scorecard for ' + esc(H.cand[x4.cid].name) + '’s ' + esc(H.ivName(x4.round)) + '. Naya drafted a reminder. Nothing is sent until you confirm.</p><div data-hact="remind"></div></div>', '');
      }
      case 'sign': {
        var o5 = c.offer, attest = !!dv.attest;
        return dlgForm(api, 'Sign and send the offer', 'sign', '<div class="n-sign"><dl class="n-dl"><div><dt>Candidate</dt><dd>' + esc(c.name) + '</dd></div><div><dt>Designation</dt><dd>' + esc(o5.designation) + '</dd></div><div><dt>Joining</dt><dd>' + esc(H.day(o5.joinDate)) + '</dd></div><div class="n-total"><dt>Annual CTC</dt><dd>' + pay(api, o5.ctc) + '</dd></div></dl>' + payToggle(api, 'dlg') +
          '<p class="n-sign__who">' + api.icon('user', 'ic--sm') + '<span>Signing as <b>' + esc(D.me.name) + '</b>, HR, for Meridian India. ' + esc(first(c.name)) + ' signs after you.</span></p>' +
          '<label class="n-check"><input type="checkbox" name="attest" data-mchange="signattest"' + (attest ? ' checked' : '') + (err(api, 'attest') ? ' aria-invalid="true" aria-describedby="hsg-e"' : '') + '><span>I checked the letter, the amount and the joining date.<small>The letter goes to ' + esc(c.email) + ' straight away. It can’t be unsent; to change it, withdraw the offer.</small></span></label>' + errP(api, 'attest', 'hsg-e') + '</div>', 'Sign and send');
      }
    }
    return '';
  }

  /* ======================= Mounting library parts ======================= */
  function after(api, arg) {
    var r = parse(arg, api.ms), root = api.root, ms = api.ms, q = function (s) { return root.querySelector(s); };
    if (window.NayaUI && NayaUI.tabsCue) root.querySelectorAll('.mod--hiring .n-tabs').forEach(function (el) { NayaUI.tabsCue(el); });
    var fn = q('[data-hfunnel]');
    if (fn && NayaChart.funnel) { var f = H.funnel(); NayaChart.funnel(fn, { title: 'Hiring funnel, open jobs', xLabel: 'Stage', categories: f.stages, series: [{ name: 'Candidates', values: f.values }], summary: 'Hiring funnel for open jobs: ' + f.stages.map(function (s, i) { return f.values[i] + ' ' + s.toLowerCase(); }).join(', ') + '.', format: function (v) { return String(v); } }); }
    var nd = q('[data-hnudge]'), o = nudgeOf(api);
    if (nd && o) {
      var cc = H.cand[o.cid];
      NayaAgent.nudge(nd, { from: 'Naya noticed', title: nm(o.by) + '’s scorecard for ' + cc.name + ' is ' + plural(o.late, 'working day', 'working days') + ' late', due: H.day(H.dueOf(o.iv)), consequence: first(cc.name) + ' can’t move to Offer until every scorecard is in. ' + first(cc.name) + ' has a ' + cc.notice + '-day notice period, so each day counts.', action: 'Draft a reminder',
        onAction: function () { openDlg(api, 'remind', { iv: o.iv.id, by: o.by, cid: o.cid }, '[data-hnudge] [data-na="act"]'); }, onLater: function () { ms.nudgeLater = true; } });
    }
    var bd = q('[data-hboard]'); if (bd) mountBoard(api, bd);
    var vw = q('[data-hviewer]'); if (vw && window.NayaViewer) NayaViewer(vw);
    var cm = q('[data-hcomments]');
    if (cm && window.NayaComments && r.page === 'cand') {
      var c = H.cand[r.id], j = H.jobOf(c), team = [j.managerId, j.recruiterId, 'aarav', 'rohit'].concat(H.panelOf(c.id)).filter(function (id, i, a) { return P(id) && a.indexOf(id) === i; });
      var logged = function (what) { c.activity.unshift({ at: H.stamp(), who: D.me.name, what: what, naya: false }); };
      var unlog = function (what) { var i = -1; c.activity.some(function (a, k) { if (a.who === D.me.name && a.what === what) { i = k; return true; } return false; }); if (i > -1) c.activity.splice(i, 1); };
      NayaComments(cm, { label: 'Comments', me: D.me.name, now: H.stamp ? H.stamp() : D.clock(), comments: c.comments, people: team.map(function (id) { return { name: nm(id), sub: P(id).position }; }), empty: 'Ask a question or leave a note for the hiring team. Only people on this job see comments.',
        draft: (ms.cmDraft || {})[c.id] || '', onDraft: function (t) { (ms.cmDraft = ms.cmDraft || {})[c.id] = t; },
        onAdd: function () { logged('Added a comment'); }, onEdit: function () { logged('Edited a comment'); },
        onDelete: function () { logged('Deleted a comment'); }, onRestore: function () { unlog('Deleted a comment'); } });
    }
    if (r.page === 'cand') mountAgents(api, H.cand[r.id]);
    var mu = q('[data-hmulti]');
    if (mu && window.NayaUI && NayaUI.multi) {
      var cs = H.cand[ms.schedCid];
      NayaUI.multi(mu, { options: panelOptions(cs), selected: (ms.panel || []).slice(), max: 4, noun: ['interviewer', 'interviewers'], onChange: function (ids) { ms.panel = ids.slice(); ms.slot = null; mountGrid(api); } });
    }
    if (q('[data-htg]')) mountGrid(api);
    if (ms.dialog === 'score' && window.NayaRating) NayaRating.init(q('.n-dialog'));
    var rm = q('[data-hact="remind"]');
    if (rm && ms.dialog === 'remind') {
      var dv = ms.dv, owed = H.owed(dv.cid || H.iv(dv.iv).cid).filter(function (x) { return x.iv.id === dv.iv && x.by === dv.by; })[0], cid = H.iv(dv.iv).cid;
      if (!owed) { rm.innerHTML = '<p>' + api.esc(nm(dv.by)) + ' already submitted it.</p>'; return; }
      NayaAgent.action(rm, { title: 'Reminder to ' + nm(dv.by), affects: 'Sent by email and in Naya to ' + nm(dv.by), draftLabel: 'Message', draft: H.draftReminder(owed), confirm: 'Send reminder', doneVerb: 'Sent',
        sources: [{ label: owed.iv.round + ', ' + H.day(owed.iv.date) }, { label: 'Scorecard policy: due the next working day' }],
        onConfirm: function (data) { var sr = H.sendReminder(cid, dv.by, data.text); if (sr && sr.error) { api.toast(msgOf(sr)); return; } var from = closeDlg(api); api.rerender(from); api.toast('Reminder sent to ' + nm(dv.by) + '.', 'Undo', function () { var u = H.unsendReminder(cid); if (u && u.error) { api.toast(msgOf(u)); return; } api.render(); api.toast('Reminder withdrawn. ' + first(nm(dv.by)) + ' sees nothing.'); }); },
        onDismiss: function () { var from = closeDlg(api); api.rerender(from); } });
    }
  }
  function mountAgents(api, c) {
    var root = api.root, ms = api.ms, q = function (s) { return root.querySelector(s); }, focusTab = '[data-mact="ctab"][aria-selected="true"]';
    var rj = q('[data-hact="rejnote"]');
    if (rj) NayaAgent.action(rj, { title: 'Rejection note for ' + c.name, affects: 'Email to ' + c.email, draftLabel: 'Note', draft: H.draftRejection(c.id), confirm: 'Send note', doneVerb: 'Sent',
      sources: [{ label: 'Rejection reason: ' + c.rejection.reason }, { label: 'Meridian India candidate email guidelines' }],
      consequence: 'It doesn’t give the reason. ' + first(c.name) + ' can apply again for other jobs.',
      onConfirm: function (data) { var res = H.sendRejectionNote(c.id, data.text); if (res.error) { api.toast(msgOf(res)); return; } api.rerender(focusTab); api.toast('Note sent to ' + c.name + '.', 'Undo', function () { var u = H.unsendRejectionNote(c.id); if (u && u.error) { api.toast(msgOf(u)); return; } api.rerender(focusTab); api.toast('Note withdrawn before it left.'); }); },
      onDismiss: function () { (ms.noteDismissed = ms.noteDismissed || {})[c.id] = true; } });
    var sm = q('[data-hact="summary"]');
    if (sm) NayaAgent.action(sm, { title: 'Interview summary for ' + c.name, affects: 'Posted as a comment the hiring team can see', draftLabel: 'Summary', draft: H.draftSummary(c.id), confirm: 'Post to comments', doneVerb: 'Posted',
      sources: H.scoresOf(c.id).map(function (s) { var x = H.iv(s.iv); return { label: nm(s.by) + ', ' + x.round.toLowerCase() }; }),
      onConfirm: function (data) { var res = H.addComment(c.id, data.text, true); if (res.error) { api.toast(msgOf(res)); return; } api.rerender(focusTab); api.toast('Summary posted to comments.', 'Undo', function () { var u = H.removeComment(c.id, res.comment); if (u && u.error) { api.toast(msgOf(u)); return; } api.rerender(focusTab); api.toast('Summary removed.'); }); },
      onDismiss: function () { (ms.sumDismissed = ms.sumDismissed || {})[c.id] = true; } });
    var lt = q('[data-hact="letter"]');
    if (lt) NayaAgent.action(lt, { title: 'Offer letter for ' + c.name, affects: 'The letter ' + first(c.name) + ' signs. Amounts come from the approved offer.', draftLabel: 'Letter', draft: H.letterOf(c.id), confirm: 'Use this letter', doneVerb: 'Accepted',
      sources: [{ label: 'Approved offer, ' + H.day(c.offer.chain[2].at.slice(0, 10)) }, { label: 'Offer letter template, ' + H.jobOf(c).department }],
      consequence: 'Nothing is sent yet. You sign and send it next.',
      onConfirm: function (data) { var res = H.setLetter(c.id, data.text); if (res.error) { api.toast(msgOf(res)); return; } api.rerender('#hire-letter-t'); api.toast('Letter ready to sign.', 'Undo', function () { var u = H.clearLetter(c.id); if (u && u.error) { api.toast(msgOf(u)); return; } api.rerender(focusTab); api.toast('Letter set aside.'); }); } });
    var ap = q('[data-happroval]');
    if (ap) {
      var o = c.offer, j = H.jobOf(c), cur = H.approver(c.id), mine = cur.id === 'aarav';
      var aprC = (ms.aprComments = ms.aprComments || {})[c.id] || [];
      NayaAgent.approval(ap, { state: mine ? 'you' : 'other', pay: mine, drafted: false, title: 'Offer for ' + c.name, due: H.day(addDays(H.today, 1)),
        undo: false, comments: aprC, onComment: function (cm2, all) { ms.aprComments[c.id] = all; c.activity.unshift({ at: H.stamp(), who: D.me.name, what: 'Commented on the offer approval', naya: false }); },
        attest: 'I checked the offer against the band and the panel’s scorecards.', approve: 'Approve offer',
        requester: { name: o.madeBy, role: o.madeBy === D.me.name ? 'HR' : 'Recruiter' },
        summary: [['Designation', o.designation], ['Joining', H.day(o.joinDate)], ['Band', band(api, j)], ['Expected by ' + first(c.name), payText(api, c.expectedCtc)], ['Annual CTC offered', payText(api, o.ctc), true]],
        chain: o.chain.map(function (s) { return { name: nm(s.id), role: s.role, status: s.status, you: s.id === 'aarav', when: s.at ? when(s.at) : '' }; }),
        onApprove: function () { var res = H.approveOffer(c.id, 'aarav'); if (res.error) { api.toast(msgOf(res)); return; } api.rerender('[data-mact="ctab"][data-v="offer"]'); api.toast(res.done ? 'Approved. All approvals are in. Check the letter next.' : 'Approved. ' + nm(res.next) + ' approves next.', 'Undo', function () { var u = H.undoApprove(c.id, 'aarav'); if (u && u.error) { api.toast(msgOf(u)); return; } api.rerender('[data-mact="ctab"][data-v="offer"]'); api.toast('Approval undone. The offer waits for you again.'); }); },
        onSendBack: function (note) { var res = H.sendBackOffer(c.id, 'aarav', note); if (res.error) { api.toast(msgOf(res)); return; } api.rerender('[data-mact="ctab"][data-v="offer"]'); api.toast('Sent back to ' + o.madeBy + '.', 'Undo', function () { var u = H.undoSendBack(c.id, 'aarav'); if (u && u.error) { api.toast(msgOf(u)); return; } api.rerender('[data-mact="ctab"][data-v="offer"]'); api.toast('The offer waits for you again.'); }); } });
    }
  }

  /* ======================= Clicks, forms, changes ======================= */
  function act(api, name, v, el) {
    var ms = api.ms, r = parse(api.st.route.split('-').slice(1).join('-'), ms), c = r.page === 'cand' ? H.cand[r.id] : null;
    if (name === 'tab') { ms.tab = v; api.route('hiring-' + v); if (r.page !== 'tab') { api.go('hiring-' + v); return; } api.rerender('[data-mact="tab"][data-v="' + v + '"]'); return; }
    if (name === 'ctab') { api.route(candRoute(c.id, v)); api.rerender('[data-mact="ctab"][data-v="' + v + '"]'); return; }
    if (name === 'jobview') { ms.jobView = v; api.rerender('[data-mact="jobview"][data-v="' + v + '"]'); return; }
    if (name === 'needsall') { ms.needsAll = !ms.needsAll; api.rerender('[data-mact="needsall"]'); return; }
    if (name === 'openjob') { openDlg(api, 'job', { vals: {} }, '[data-mact="openjob"]'); return; }
    if (name === 'resched') { api.go('hiring-reschedule-' + v); return; }
    if (name === 'score') { var p = v.split('|'); openDlg(api, 'score', { iv: p[0], by: p[1] }, '[data-mact="score"][data-v="' + v + '"]'); return; }
    if (name === 'remind') { var p2 = v.split('|'); openDlg(api, 'remind', { iv: p2[0], by: p2[1], cid: H.iv(p2[0]).cid }, '[data-mact="remind"][data-v="' + v + '"]'); return; }
    if (name === 'cancel') { openDlg(api, 'cancel', { iv: v }, '[data-mact="cancel"][data-v="' + v + '"]'); return; }
    if (name === 'hireyes') { var hc = H.cand[ms.dv.cid], res = H.move(hc.id, 'hired'); if (res.error) { api.toast(msgOf(res)); return; } var from = closeDlg(api); afterMove(api, res, from || '.title'); return; }
    if (name === 'bookyes') { book(api); return; }
    if (!c) return;
    if (name === 'next') { nextAct(api, c, el); return; }
    if (name === 'schedule') { api.go('hiring-schedule-' + c.id); return; }
    if (name === 'move') { openDlg(api, 'move', { cid: c.id, to: null }, '[data-mact="move"]'); return; }
    if (name === 'reject') { openDlg(api, 'reject', { cid: c.id }, '[data-mact="reject"]'); return; }
    if (name === 'offer') { offerDlg(api, c, '[data-mact="offer"]'); return; }
    if (name === 'sign') { openDlg(api, 'sign', { cid: c.id, attest: false }, '[data-mact="sign"]'); return; }
    if (name === 'recordsig') {
      var rs = H.recordSignature(c.id); if (rs.error) { api.toast(msgOf(rs)); return; }
      api.rerender('#hire-letter-t'); api.toast('Recorded ' + c.name + '’s signature. Mark ' + first(c.name) + ' as hired next.', 'Undo', function () { var u = H.undoSignature(c.id); if (u && u.error) { api.toast(msgOf(u)); return; } api.rerender('#hire-letter-t'); api.toast('Signature removed.'); });
      return;
    }
    if (name === 'approvedemo') {
      var cur = H.approver(c.id), ra = H.approveOffer(c.id, cur.id); if (ra.error) { api.toast(msgOf(ra)); return; }
      api.rerender('[data-mact="ctab"][data-v="offer"]');
      api.toast('Recorded ' + nm(cur.id) + '’s approval.' + (ra.done ? ' All approvals are in.' : ' ' + (ra.next === 'aarav' ? 'It waits for you next.' : nm(ra.next) + ' approves next.')), 'Undo', function () { var u = H.undoApprove(c.id, cur.id); if (u && u.error) { api.toast(msgOf(u)); return; } api.rerender('[data-mact="ctab"][data-v="offer"]'); api.toast('Approval removed.'); });
    }
  }
  function nextAct(api, c, el) {
    var ns = H.nextStep(c.id), from = '[data-mact="next"]';
    if (el && el.getAttribute('aria-disabled') === 'true') { api.toast('Onboarding isn’t set up in this workspace yet.'); return; }
    if (ns.act === 'move') openDlg(api, 'move', { cid: c.id, to: ns.v }, from);
    else if (ns.act === 'reconsider') openDlg(api, 'move', { cid: c.id, to: c.rejection.from }, from);
    else if (ns.act === 'schedule') api.go('hiring-schedule-' + c.id);
    else if (ns.act === 'score') openDlg(api, 'score', { iv: ns.v, by: 'aarav' }, from);
    else if (ns.act === 'offer') offerDlg(api, c, from);
    else if (ns.act === 'hire') openDlg(api, 'hire', { cid: c.id }, from);
    else if (ns.act === 'onboard') {
      var res = H.startOnboarding(c.id);
      if (res.error) { api.rerender(from); api.toast(msgOf(res)); return; }
      api.rerender('[data-go="onboarding"]'); api.toast('Onboarding started for ' + c.name + '. It is in Onboarding now.');
    } else { var t = ns.act === 'otab' ? 'offer' : ns.act === 'stab' ? 'scorecards' : 'overview'; api.route(candRoute(c.id, t)); api.rerender('[data-mact="ctab"][data-v="' + t + '"]'); }
  }
  function offerDlg(api, c, from) {
    var o = c.offer, j = H.jobOf(c), draft = o && o.status === 'draft';
    var ctc = draft ? o.ctc : Math.min(Math.max(c.expectedCtc, j.bandMin), j.bandMax);
    openDlg(api, 'offer', { cid: c.id, vals: { designation: draft ? o.designation : j.title, ctc: String(Math.round(ctc / 1e4) / 10), joinDate: draft ? o.joinDate : H.earliestJoin(c.id) } }, from);
  }
  function book(api) {
    var ms = api.ms, cid = ms.dv.cid, c = H.cand[cid], target = candRoute(cid), x = ms.reschedIv && H.iv(ms.reschedIv), res;
    if (x) res = H.reschedule(x.id, ms.slot); else res = H.scheduleInterview(cid, { round: ms.round, mode: ms.mode, panel: ms.panel, date: ms.slot.date, start: ms.slot.start });
    if (res.error) { api.toast(msgOf(res)); return; }
    closeDlg(api);
    ms.sched = null; ms.slot = null;
    var b = api.st.back; if (b[b.length - 1] === target) b.pop();
    api.go(target, false);
    if (x) api.toast('Moved to ' + H.when(x) + '. The panel and ' + first(c.name) + ' get the new time.', 'Undo', function () { var u = res.undo(); if (u && u.error) { api.toast(msgOf(u)); return; } api.render(); api.toast('Back to ' + H.when(x) + '.'); });
    else api.toast('Booked the ' + H.ivName(res.interview.round) + ' for ' + H.when(res.interview) + '. Invites are out.', 'Undo', function () { var u = H.unbook(res.interview.id); if (u && u.error) { api.toast(msgOf(u)); return; } api.render(); api.toast('Booking removed. Invites are withdrawn.'); });
  }
  function submit(api, name, form) {
    var ms = api.ms, dv = ms.dv || {}, val = function (n) { var e = form.elements[n]; return e ? String(e.value).trim() : ''; }, bad = function (e) { ms.err = e; api.render(); api.refocus('.n-dialog [aria-invalid="true"], .n-dialog .n-error'); };
    if (name === 'job') {
      var vals = { title: val('title'), department: val('department'), location: val('location'), managerId: val('managerId'), headcount: val('headcount'), bandMin: val('bandMin'), bandMax: val('bandMax') };
      dv.vals = vals;
      var res = H.addJob({ title: vals.title, department: vals.department, location: vals.location, managerId: vals.managerId, headcount: +vals.headcount, bandMin: +vals.bandMin * 1e5, bandMax: +vals.bandMax * 1e5 });
      if (res.error && !res.errors) { api.toast(msgOf(res)); return; }
      if (res.error) { var e = res.errors; if (e.bandMin && !vals.bandMin) e.bandMin = 'Enter the lowest annual CTC in lakh.'; bad(e); return; }
      closeDlg(api); ms.tab = 'jobs'; if (api.st.tb['hiring-jobs']) api.st.tb['hiring-jobs'].view = 'open';
      api.rerender('[data-go="hiring-job-' + res.job.id + '"]');
      api.toast('Opened ' + res.job.title + '. It takes applications from today.', 'Undo', function () { var u = H.removeJob(res.job.id); if (u && u.error) { api.toast(msgOf(u)); return; } api.rerender('[data-mact="openjob"]'); api.toast('Job removed.'); });
      return;
    }
    if (name === 'move') {
      var c = H.cand[dv.cid], to = (form.querySelector('input[name="to"]:checked') || {}).value; dv.to = to || null; dv.reason = val('reason');
      if (!to) { bad({ to: 'Choose a stage.' }); return; }
      var chk = H.canMove(c.id, to); if (chk.error) { bad({ to: chk.error }); return; }
      if (to === 'hired' && chk.code !== 'reason') { ms.dialog = 'hire'; ms.err = null; api.focusNext(); api.render(); return; }
      var r = H.move(c.id, to, { reason: dv.reason });
      if (r.error) { bad(r.code === 'reason' ? { reason: r.error } : { to: r.error }); return; }
      var from = closeDlg(api); afterMove(api, r, from && from.indexOf('n-board__grab') > -1 ? from : '[data-mact="move"]');
      return;
    }
    if (name === 'reject') {
      var cr = H.cand[dv.cid], pick = form.querySelector('input[name="reason"]:checked');
      dv.note = val('note'); dv.reason = pick ? +pick.value : null;
      if (!pick) { bad({ reason: 'Choose a reason. It stays in ' + first(cr.name) + '’s record and is never sent.' }); return; }
      var rr = H.move(cr.id, 'rejected', { reason: H.rejectReasons[+pick.value], note: dv.note });
      if (rr.error) { bad({ reason: rr.error }); return; }
      closeDlg(api); afterMove(api, rr, '[data-mact="next"]');
      return;
    }
    if (name === 'offer') {
      var co = H.cand[dv.cid], v = { designation: val('designation'), ctc: val('ctc'), joinDate: val('joinDate') }; dv.vals = v;
      var ro = H.makeOffer(co.id, { designation: v.designation, ctc: v.ctc ? Math.round(+v.ctc * 1e5) : '', joinDate: v.joinDate });
      if (ro.error) { if (ro.errors) { if (ro.errors.ctc && v.ctc) ro.errors.ctc = ro.errors.ctc.replace(/^Keep the offer inside the band for this job, (.+?)\./, 'Keep it inside the band, $1.'); bad(ro.errors); } else api.toast(msgOf(ro)); return; }
      closeDlg(api); api.route(candRoute(co.id, 'offer')); api.rerender('[data-mact="ctab"][data-v="offer"]');
      api.toast('Offer sent for approval. ' + nm(co.offer.chain[0].id) + ' approves first.', 'Undo', function () { var u = H.withdrawOfferDraft(co.id, ro.prev); if (u && u.error) { api.toast(msgOf(u)); return; } api.render(); api.toast('Offer withdrawn before anyone approved it.'); });
      return;
    }
    if (name === 'score') {
      var x = H.iv(dv.iv), comps = H.jobOf(x.cid).comps, ok = true, ratings = {};
      Array.prototype.slice.call(form.querySelectorAll('fieldset.n-rating')).reverse().forEach(function (fs) { if (!NayaRating.validate(fs)) ok = false; });
      if (!ok) return;
      comps.forEach(function (k) { var na = form.elements['na-' + k[0]], pk = form.querySelector('input[name="r-' + k[0] + '"]:checked'); ratings[k[0]] = na && na.checked ? null : pk ? +pk.value : undefined; });
      var rec = (form.querySelector('input[name="rec"]:checked') || {}).value;
      var rs = H.submitScorecard(x.id, dv.by, { ratings: ratings, rec: rec, note: val('note') });
      if (rs.error) { api.toast(msgOf(rs)); return; }
      var by = dv.by, from2 = closeDlg(api), cnd = H.cand[x.cid];
      api.rerender(api.root.querySelector(from2 || '-') ? from2 : '.title');
      api.toast((by === 'aarav' ? 'Your scorecard is in.' : 'Recorded ' + nm(by) + '’s scorecard.') + (H.owed(cnd.id).length ? '' : ' Every scorecard is in for ' + first(cnd.name) + '.'), 'Undo', function () { var u = H.withdrawScorecard(x.id, by); if (u && u.error) { api.toast(msgOf(u)); return; } api.render(); api.toast('Scorecard withdrawn.'); });
      return;
    }
    if (name === 'cancel') {
      var xc = H.iv(dv.iv), rc = H.cancelInterview(xc.id, val('why'));
      if (rc.error) { api.toast(msgOf(rc)); return; }
      closeDlg(api);
      api.rerender('[data-mact="schedule"], [data-mact="next"]');
      api.toast('Cancelled the ' + H.ivName(xc.round) + ' on ' + H.when(xc) + '.', 'Undo', function () { var u = H.restoreInterview(xc.id); if (u && u.error) { api.toast(msgOf(u)); return; } api.render(); api.toast('Interview restored. The panel keeps the time.'); });
      return;
    }
    if (name === 'sign') {
      var cs = H.cand[dv.cid];
      if (!dv.attest) { bad({ attest: 'Tick the box to confirm you checked the letter.' }); return; }
      var s = H.sendOffer(cs.id);
      if (s.error) { api.toast(msgOf(s)); return; }
      closeDlg(api);
      api.rerender('#hire-letter-t'); api.toast('Signed and sent to ' + cs.email + '. ' + first(cs.name) + ' signs next.');
    }
  }
  function change(api, name, el) {
    var ms = api.ms;
    if (name === 'showpay') { ms.showPay = el.checked; api.rerender('[data-mchange="showpay"][data-w="' + el.getAttribute('data-w') + '"]'); return; }
    if (name === 'moveto') { ms.dv.to = el.value; var rs = api.root.querySelector('#hm-r'); if (rs) ms.dv.reason = rs.value; ms.err = null; api.rerender('input[name="to"][value="' + el.value + '"]'); return; }
    if (name === 'signattest') { ms.dv.attest = el.checked; if (el.checked && ms.err) { ms.err = null; api.rerender('input[name="attest"]'); } return; }
    if (name === 'round') { ms.round = el.value; return; }
    if (name === 'mode') { ms.mode = el.value; }
  }

  /* ======================= Register ======================= */
  window.NayaApp.register({
    id: 'hiring', label: 'Hiring', icon: 'briefcase', keywords: 'recruiting jobs candidates interviews offers requisitions scorecards',
    state: function () { return { tab: 'overview', jobView: null, showPay: false, needsAll: false, dialog: null, drawer: null, dv: null, err: null }; },
    title: function (api, arg) {
      var r = parse(arg, api.ms);
      if (r.page === 'job' && H.job[r.id]) return H.job[r.id].title;
      if (r.page === 'cand' && H.cand[r.id]) return H.cand[r.id].name;
      if (r.page === 'sched' || r.page === 'resched') return 'Schedule interview';
      return 'Hiring';
    },
    render: function (api, arg) {
      var r = parse(arg, api.ms), ms = api.ms, missing = function (what) { return '<section class="screen" aria-label="Hiring">' + api.head('Hiring', '', { back: true }) + api.nEmpty(what + ' not found', 'It may have been removed. Go back to Hiring to find it.') + '</section>'; };
      if (r.page === 'tab') {
        ms.tab = r.tab;
        var body = r.tab === 'jobs' ? jobsTab(api) : r.tab === 'interviews' ? interviewsTab(api) : overview(api);
        return '<section class="screen hire" aria-label="Hiring">' + api.head('Hiring', 'Meridian India · ' + plural(H.counts().openJobs, 'open job', 'open jobs'), { end: '<button type="button" class="n-btn n-btn--primary" data-mact="openjob">' + api.icon('plus', 'ic--sm') + 'Open a job</button>' }) +
          api.tabs('tab', TABS, r.tab, 'Hiring sections') + api.tabpanel('tab', r.tab, body) + '</section>';
      }
      if (r.page === 'job') return H.job[r.id] ? '<section class="screen hire" aria-label="' + api.esc(H.job[r.id].title) + '">' + jobPage(api, H.job[r.id]) + '</section>' : missing('Job');
      if (r.page === 'cand') return H.cand[r.id] ? '<section class="screen hire" aria-label="' + api.esc(H.cand[r.id].name) + '">' + candPage(api, H.cand[r.id], r.ctab) + '</section>' : missing('Candidate');
      if (r.page === 'sched') { var c = H.cand[r.id]; if (!c) return missing('Candidate'); if (c.stage === 'rejected' || c.stage === 'hired') return '<section class="screen hire" aria-label="Schedule interview">' + api.head('Schedule interview', c.name, { back: true }) + api.nEmpty('No interviews to book', c.name + ' is ' + H.stageLabel(c.stage).toLowerCase() + '.') + '</section>'; return '<section class="screen hire" aria-label="Schedule interview">' + schedPage(api, c, null) + '</section>'; }
      if (r.page === 'resched') { var x = H.iv(r.id); if (!x || x.status === 'cancelled' || H.isDone(x)) return missing('Upcoming interview'); return '<section class="screen hire" aria-label="Reschedule interview">' + schedPage(api, H.cand[x.cid], x) + '</section>'; }
      return missing('Page');
    },
    overlay: function (api) { return api.ms.dialog ? overlay(api) : ''; },
    after: after, act: act, submit: submit, change: change,
    closed: function (api) { api.ms.dv = null; api.ms.err = null; },
    palette: function () {
      return H.jobs.filter(function (j) { return j.status !== 'Filled'; }).map(function (j) { return { label: j.title, kind: 'Job · ' + j.location, icon: 'briefcase', group: 'Hiring', keywords: 'job hiring ' + j.department, go: 'hiring-job-' + j.id }; })
        .concat(H.candidates.map(function (c) { return { label: c.name, kind: 'Candidate · ' + H.jobOf(c).title, icon: 'user', group: 'Candidates', keywords: 'candidate applicant ' + c.city + ' ' + H.stageLabel(c.stage), go: candRoute(c.id) }; }));
    }
  });
})();
