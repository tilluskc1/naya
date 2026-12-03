/* Naya module data: onboarding. Extends window.NayaData; loads after app/data.js.
   D.onboard holds joiners (the three November hires from D.people plus invented future hires), their plan, the Naya
   "welcome kit" job and the exits of people serving notice. All changes go through the functions below.
   Documents are not stored here: D.docs.ofPerson(key) is read lazily (documents.data.js loads after this file). */
(function () {
  'use strict';
  var D = window.NayaData;
  if (!D) return;

  /* ---------- small helpers (UTC maths, so time zones never move a date) ---------- */
  var pad = function (n) { return (n < 10 ? '0' : '') + n; };
  var ms = function (iso) { var p = String(iso).slice(0, 10).split('-'); return Date.UTC(+p[0], +p[1] - 1, +p[2]); };
  var addDays = function (iso, k) { var d = new Date(ms(iso) + k * 864e5); return d.getUTCFullYear() + '-' + pad(d.getUTCMonth() + 1) + '-' + pad(d.getUTCDate()); };
  var diff = function (a, b) { return Math.round((ms(b) - ms(a)) / 864e5); }; /* days from a to b */
  var DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  var label = function (iso) { var d = new Date(ms(iso)); return DOW[d.getUTCDay()] + ' ' + d.getUTCDate() + ' ' + MON[d.getUTCMonth()]; };
  var weekStart = function (iso) { var d = new Date(ms(iso)); return addDays(iso, -((d.getUTCDay() + 6) % 7)); };
  var first = function (n) { return String(n || '').split(' ')[0]; };
  var slug = function (s) { return String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''); };
  var personOf = function (id) { return (D.person && D.person[id]) || null; };
  var nameOf = function (id) { var p = personOf(id); return p ? p.name : ''; };
  var stamp = function () { return D.clock ? D.clock() : label(D.today); };
  /* Monday to Friday and not a public holiday (D.isWorkday when data.js has it) */
  var workday = function (iso) { return D.isWorkday ? D.isWorkday(iso) : [0, 6].indexOf(new Date(ms(iso)).getUTCDay()) < 0; };
  var prevWorkday = function (iso) { var k = iso, n = 0; while (!workday(k) && n++ < 14) k = addDays(k, -1); return k; };
  var nextWorkday = function (iso) { var k = iso, n = 0; while (!workday(k) && n++ < 14) k = addDays(k, 1); return k; };
  /* k working days after (or before, when negative) a date; 0 is the date itself, moved back to a working day */
  var addWorkdays = function (iso, k) { if (!k) return prevWorkday(iso); var d = iso, step = k < 0 ? -1 : 1, left = Math.abs(k); while (left > 0) { d = addDays(d, step); if (workday(d)) left--; } return d; };

  var O = D.onboard = { joiners: [], exits: [] };
  O.label = label; O.addDays = addDays; O.diff = diff; O.workday = workday; O.prevWorkday = prevWorkday; O.nextWorkday = nextWorkday; O.addWorkdays = addWorkdays;
  /* the span a plan covers: its first and last due dates, which are always working days */
  O.windowOf = function (rec) { var ds = []; (rec.plan || []).forEach(function (g) { g.items.forEach(function (it) { if (it.due) ds.push(it.due); }); }); ds.sort(); return ds.length ? { from: ds[0], to: ds[ds.length - 1] } : null; };
  O.GROUPS = ['HR', 'IT', 'Manager', 'New hire'];
  O.STAGES = ['Pre-boarding', 'First week', 'First month', 'Done'];
  O.DEPARTMENTS = ['Engineering', 'Design', 'Support', 'Sales', 'Operations', 'Finance', 'People', 'Leadership'];
  O.LOCATIONS = ['Bengaluru', 'Pune'];

  /* ---------- the standard joiner plan: group, task, days from the start date (negative = before) ---------- */
  var PLAN = [
    ['HR', 'Send joining instructions and confirm the start date', -10],
    ['HR', 'Collect pre-joining documents', -5],
    ['HR', 'Create the employee record and payroll profile', -3],
    ['HR', 'Run the day-one induction and policy sign-off', 0],
    ['HR', 'Collect the PF nomination and Form 124', 7],
    ['IT', 'Order and set up the laptop', -7],
    ['IT', 'Create email and chat accounts', -3],
    ['IT', 'Hand over the laptop and ID card', 0],
    ['Manager', 'Write the 30-60-90 day plan', -3],
    ['Manager', 'Name a buddy', -3],
    ['Manager', 'Schedule the day-one meetings', -2],
    ['Manager', 'Hold the first 1:1', 5],
    ['Manager', 'Hold the 30-day check-in', 30],
    ['New hire', 'Sign the offer and appointment letters', -7],
    ['New hire', 'Upload Aadhaar, PAN and bank proof', -5],
    ['New hire', 'Complete the profile and emergency contacts', -1],
    ['New hire', 'Read the leave and IT security policies', 3]
  ];
  var ownerOf = function (grp, j) { return grp === 'HR' ? D.me.name : grp === 'IT' ? 'IT desk' : grp === 'Manager' ? (nameOf(j.managerId) || 'Manager') : j.name; };
  O.ownerOf = ownerOf;

  function buildPlan(j, seed) {
    var out = [], n = 0;
    O.GROUPS.forEach(function (g) {
      var items = [];
      PLAN.forEach(function (t) {
        if (t[0] !== g) return; n++;
        var due = prevWorkday(addDays(j.start, t[2])), it = { id: j.id + '-t' + n, text: t[1], owner: ownerOf(g, j), due: due, off: t[2], done: false };
        items.push(it);
      });
      out.push({ grp: g, owner: ownerOf(g, j), items: items });
    });
    if (seed) seed(out);
    return out;
  }
  /* seed: anything due before today counts as done, unless its text is listed in `late` (kept overdue on purpose) */
  var seedDone = function (late) {
    return function (plan) {
      plan.forEach(function (g) { g.items.forEach(function (it) {
        if (it.due < D.today && (late || []).indexOf(it.text) < 0) { it.done = true; it.doneBy = it.owner; it.doneAt = it.due; it.logged = true; }
      }); });
    };
  };

  var tasksOf = O.tasksOf = function (j) { return j.plan.reduce(function (a, g) { return a.concat(g.items); }, []); };
  O.joinerById = function (id) { for (var i = 0; i < O.joiners.length; i++) if (O.joiners[i].id === id) return O.joiners[i]; return null; };
  O.keyOf = function (j) { return j.personId || j.id; }; /* the key D.docs uses for this person */

  /* ---------- job: Naya prepares the welcome kit ---------- */
  var STEPS = [
    { key: 'welcome', label: 'Draft the welcome email', done: 'Draft ready to review' },
    { key: 'laptop', label: 'Book a laptop with IT', done: 'Request drafted for the IT desk' },
    { key: 'accounts', label: 'Create the accounts request', done: 'Request drafted for the IT desk', wait: true },
    { key: 'meetings', label: 'Schedule the day-one meetings', done: 'Four invites drafted' }
  ];
  function newJob(j) {
    return { state: 'ready', steps: STEPS.map(function (s) { return { key: s.key, label: s.label, status: 'todo', note: '', waited: false }; }), sent: {}, edits: {}, waitOn: nameOf(j.managerId) || 'the manager' };
  }
  function log(j, who, verb, note, actor) { j.log.unshift({ actor: actor || (who === 'Naya' ? 'naya' : 'person'), name: who, verb: verb, note: note || '', when: stamp(), iso: D.today }); }
  O.log = log;

  /* ---------- make a joiner ---------- */
  function make(f, seed) {
    var j = { id: f.id, name: f.name, personId: f.personId || null, email: f.email || '', position: f.position, department: f.department, location: f.location, managerId: f.managerId, start: f.start, fromCandidate: !!f.fromCandidate, ctc: +f.ctc > 0 ? Math.round(+f.ctc) : null, log: [] };
    j.plan = buildPlan(j, seed);
    j.job = newJob(j);
    return j;
  }
  /* sync the steps and drafts of a job that was seeded part way */
  function seedJob(j, stateName, doneKeys, sentKeys) {
    var job = j.job;
    job.steps.forEach(function (s, i) {
      var st = STEPS[i];
      if (doneKeys.indexOf(s.key) > -1) { s.status = 'done'; s.note = st.done; s.waited = true; }
    });
    (sentKeys || []).forEach(function (k) { job.sent[k] = { at: stamp(), by: D.me.name, text: '' }; });
    job.state = stateName;
    if (stateName === 'waiting') { var w = job.steps.filter(function (s) { return s.status !== 'done'; })[0]; w.status = 'waiting'; w.waited = true; w.note = 'Waiting on ' + job.waitOn + ' to confirm which tools ' + first(j.name) + ' needs'; }
  }

  function seed() {
    O.joiners.length = 0; O.exits.length = 0;
    /* the three November joiners are real people in D.people */
    [['kavya', ['Collect pre-joining documents']], ['ishita', ['Hold the 30-day check-in']], ['harsh', ['Collect the PF nomination and Form 124']]].forEach(function (x) {
      var p = personOf(x[0]); if (!p) return;
      var j = make({ id: p.id, personId: p.id, name: p.name, email: p.email, position: p.position, department: p.department, location: p.location, managerId: p.managerId, start: p.start }, seedDone(x[1]));
      seedJob(j, 'done', ['welcome', 'laptop', 'accounts', 'meetings'], ['welcome', 'laptop', 'accounts', 'meetings']);
      j.job.steps.forEach(function (s) { s.note = 'Done and sent by ' + D.me.name; });
      log(j, D.me.name, 'added ' + first(p.name) + ' to onboarding', 'Offer accepted', 'person'); j.log[0].iso = addDays(p.start, -21); j.log[0].when = label(addDays(p.start, -21));
      O.joiners.push(j);
    });
    /* invented joiners with a start date still to come */
    var NEW = [
      /* the last column is the annual CTC agreed at offer; Meenal Joshi's is not on record yet, so her letters wait for it */
      ['ananya-kulkarni', 'Ananya Kulkarni', 'Software engineer', 'Engineering', 'Bengaluru', 'rahul', '2026-11-25', 1800000],
      ['rohit-bansal', 'Rohit Bansal', 'Key account manager', 'Sales', 'Pune', 'aman', '2026-12-01', 1100000],
      ['meenal-joshi', 'Meenal Joshi', 'Support quality analyst', 'Support', 'Bengaluru', 'divya', '2026-12-07', null],
      ['farhan-qadri', 'Farhan Qadri', 'Accountant', 'Finance', 'Bengaluru', 'rohit', '2026-12-14', 960000]
    ];
    NEW.forEach(function (n, i) {
      var j = make({ id: n[0], name: n[1], email: slug(n[1]).replace(/-/g, '.') + '@example.com', position: n[2], department: n[3], location: n[4], managerId: n[5], start: n[6], ctc: n[7], fromCandidate: false }, seedDone(i === 0 ? ['Order and set up the laptop', 'Create email and chat accounts', 'Write the 30-60-90 day plan'] : []));
      log(j, D.me.name, 'added ' + first(n[1]) + ' to onboarding', 'Offer accepted', 'person'); j.log[0].iso = addDays(n[6], -24); j.log[0].when = label(addDays(n[6], -24));
      if (i === 0) { seedJob(j, 'waiting', ['welcome', 'laptop'], ['welcome']); log(j, 'Naya', 'drafted the welcome email and the laptop request', 'Nothing was sent. ' + D.me.name + ' sent the welcome email.', 'naya'); }
      O.joiners.push(j);
    });
    /* exits: four people serving notice, picked by id so the data stays the same on every load */
    [['gaurav-shah', 'Better offer from a larger company', '2026-10-23', 'Proposed'], ['sana-ghosh', 'Moving to Hyderabad for family', '2026-10-16', 'Confirmed'], ['yash-patil', 'Higher studies from January', '2026-10-30', 'Proposed'],
      /* Tanvi Joshi (data.js: tag leaving, last day Fri 4 Dec, task tanvi-fnf): 60 days from 5 Oct */
      ['tanvi', 'Moving into a family business', '2026-10-05', 'Confirmed']].forEach(function (x, i) {
      var p = personOf(x[0]) || D.people[30 + i * 9]; if (!p) return;
      var days = parseInt(p.noticePeriod, 10) || 60, lwd = addDays(x[2], days);
      var e = { id: p.id, reason: x[1], resigned: x[2], notice: days, lwd: lwd, lwdStatus: x[3], interview: { done: false, ratings: {}, notes: '' }, log: [] };
      e.plan = buildExit(e, p);
      if (i === 1) { var t0 = e.plan[2].items[0]; t0.done = true; t0.doneBy = p.name; t0.doneAt = '2026-11-20'; t0.logged = true; }
      log(e, p.name, 'resigned', 'Notice ' + days + ' days. Last working day proposed as ' + label(lwd) + '.', 'person'); e.log[0].iso = x[2]; e.log[0].when = label(x[2]);
      if (x[3] === 'Confirmed') { log(e, D.me.name, 'confirmed the last working day', label(lwd), 'person'); e.log[0].iso = '2026-10-19'; e.log[0].when = label('2026-10-19'); }
      O.exits.push(e);
    });
  }
  function buildExit(e, p) {
    var mgr = nameOf(p.managerId) || 'Manager', n = 0, mk = function (grp, owner, items) {
      return { grp: grp, owner: owner, items: items.map(function (t) { n++; return { id: e.id + '-x' + n, text: t[0], owner: t[2] || owner, due: prevWorkday(addDays(e.lwd, t[1])), off: t[1], done: false }; }) };
    };
    return [
      mk('Assets to return', 'IT desk', [['Laptop and charger', -1], ['ID card and access badge', -1, D.me.name], ['Company phone or SIM, if issued', -1]]),
      mk('Access to remove', 'IT desk', [['Email, chat and shared drives', 0], ['Business apps and code repositories', 0], ['HR and payroll system access', 1, D.me.name]]),
      mk('Knowledge handover', mgr, [['Write the handover note', -7, p.name], ['Hold the handover meeting', -5], ['Reassign open tasks and reports', -3]]),
      mk('Exit interview', D.me.name, [['Schedule the exit interview', -10], ['Hold the exit interview and save the answers', -3]]),
      mk('Full and final settlement', D.me.name, [['Check leave encashment and notice recovery', -2], ['Include the settlement in the December payroll run', 0], ['Issue the relieving and experience letters', 1]])
    ];
  }
  O.exitById = function (id) { for (var i = 0; i < O.exits.length; i++) if (O.exits[i].id === id) return O.exits[i]; return null; };
  O.exitTasks = tasksOf;

  /* ---------- derived: stage, progress, blocked on, counts ---------- */
  O.stageOf = function (j) {
    var d = diff(j.start, D.today);
    /* d = days since the start date, so day 1 is d 0: the first week is d 0 to 6, the first month d 0 to 29 */
    return d < 0 ? 'Pre-boarding' : d <= 6 ? 'First week' : d <= 29 ? 'First month' : 'Done';
  };
  O.progressOf = function (j) { var t = tasksOf(j), done = t.filter(function (x) { return x.done; }).length; return { done: done, total: t.length, pct: t.length ? Math.round(done / t.length * 100) : 0 }; };
  O.overdueOf = function (j) { return tasksOf(j).filter(function (x) { return !x.done && x.due < D.today; }); };
  O.blockedOn = function (j) {
    var o = O.overdueOf(j).sort(function (a, b) { return a.due < b.due ? -1 : 1; })[0];
    if (o) return { who: o.owner, what: o.text, due: o.due };
    if (j.job.state === 'waiting') return { who: j.job.waitOn, what: 'Confirm the tools for the accounts request', due: null };
    return null;
  };
  O.daysToStart = function (j) { return diff(D.today, j.start); };
  O.counts = function () {
    var w0 = weekStart(D.today), w1 = addDays(w0, 6), c = { joiners: O.joiners.length, startingThisWeek: 0, preboarding: 0, firstWeek: 0, firstMonth: 0, overdue: 0, exits: O.exits.length, exitsUnconfirmed: 0 };
    O.joiners.forEach(function (j) {
      var s = O.stageOf(j);
      if (j.start >= D.today && j.start >= w0 && j.start <= w1) c.startingThisWeek++;
      if (s === 'Pre-boarding') c.preboarding++; else if (s === 'First week') c.firstWeek++; else if (s === 'First month') c.firstMonth++;
      c.overdue += O.overdueOf(j).length;
    });
    O.exits.forEach(function (e) { if (e.lwdStatus !== 'Confirmed') c.exitsUnconfirmed++; });
    return c;
  };

  /* ---------- add a joiner (form and Hiring) ---------- */
  var EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  O.validate = function (f) {
    var e = {}; f = f || {};
    var name = String(f.name || '').trim(), email = String(f.email || '').trim().toLowerCase();
    if (name.split(/\s+/).filter(Boolean).length < 2) e.name = 'Enter the first and last name.';
    if (!EMAIL.test(email)) e.email = 'Enter a work or personal email, like name@example.com.';
    else if (O.joiners.some(function (j) { return j.email && j.email.toLowerCase() === email; }) || D.people.some(function (p) { return p.email && p.email.toLowerCase() === email; })) e.email = 'Someone with this email is already in Naya.';
    if (!String(f.position || '').trim()) e.position = 'Enter the role.';
    if (O.DEPARTMENTS.indexOf(f.department) < 0) e.department = 'Choose a department.';
    if (O.LOCATIONS.indexOf(f.location) < 0) e.location = 'Choose an office.';
    if (!f.managerId || !personOf(f.managerId)) e.managerId = 'Choose a manager.';
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(f.start || ''))) e.start = 'Pick the start date.';
    else if (f.start < D.today) e.start = 'The start date can’t be in the past.';
    else if (!workday(f.start)) e.start = label(f.start) + ' isn’t a working day. Pick a weekday that isn’t a public holiday.';
    return e;
  };
  O.addJoiner = function (f, by) {
    var err = O.validate(f); if (Object.keys(err).length) return { error: err };
    var id = slug(f.name), k = 1; while (O.joinerById(id) || personOf(id)) { k++; id = slug(f.name) + '-' + k; }
    var j = make({ id: id, name: String(f.name).trim().replace(/\s+/g, ' '), email: String(f.email).trim().toLowerCase(), position: String(f.position).trim(), department: f.department, location: f.location, managerId: f.managerId, start: f.start, ctc: f.ctc, fromCandidate: !!f.fromCandidate });
    log(j, by || D.me.name, 'added ' + first(j.name) + ' to onboarding', f.fromCandidate ? 'Hired through Hiring' : 'Added by hand', 'person');
    O.joiners.push(j);
    return { joiner: j };
  };
  /* take a joiner added by hand back out, as long as nothing was sent to or for them */
  O.undoAdd = function (id) {
    var j = O.joinerById(id); if (!j || j.personId) return { error: 'This joiner can’t be removed.' };
    if (Object.keys(j.job.sent).length) return { error: 'Something was already sent for ' + j.name.split(' ')[0] + ', so the joiner can’t be removed here.' };
    O.joiners.splice(O.joiners.indexOf(j), 1);
    /* a joiner who came from Hiring: free the hire so onboarding can start again (Hiring may not be loaded) */
    var H = D.hiring, c = H && H.cand ? (j.candidateId && H.cand[j.candidateId]) || (H.candidates || []).filter(function (x) { return x.onboarding && x.onboarding.ref === j.id; })[0] : null;
    if (c && c.onboarding) {
      c.onboarding = null;
      var k = -1; (c.activity || []).some(function (a, i) { if (a.what === 'Started onboarding') { k = i; return true; } return false; }); if (k > -1) c.activity.splice(k, 1);
    }
    return { ok: true };
  };
  /* ---------- remove a joiner's plan (Remove plan on the plan page) ----------
     Allowed only while nothing has happened yet: before the start date, no task ticked, nothing sent by Naya and the
     welcome kit not mid-run. A joiner who came from Hiring goes back to "Hired, onboarding not started" there. */
  function candidateOf(j) {
    var H = D.hiring; if (!H || !H.cand) return null;
    return (j.candidateId && H.cand[j.candidateId]) || (H.candidates || []).filter(function (x) { return x.onboarding && x.onboarding.ref === j.id; })[0] || null;
  }
  O.candidateOf = candidateOf;
  O.canRemovePlan = function (id) {
    var j = O.joinerById(id), n = first(j && j.name);
    if (!j) return { error: 'gone', message: 'This joiner is not in onboarding any more.' };
    if (j.personId) return { error: 'employee', message: n + ' is already an employee, so the plan stays. Change tasks on the plan instead.' };
    if (j.start <= D.today) return { error: 'started', message: n + ' ' + (j.start === D.today ? 'starts today' : 'started on ' + label(j.start)) + '. A plan can only be removed before the start date.' };
    var done = tasksOf(j).filter(function (t) { return t.done; }).length;
    if (done) return { error: 'tasks', message: (done === 1 ? '1 task is' : done + ' tasks are') + ' already done on ' + n + '’s plan. A plan with done tasks can’t be removed.' };
    if (Object.keys(j.job.sent).length) return { error: 'sent', message: 'Something was already sent for ' + n + ', so the plan can’t be removed.' };
    if (j.job.state === 'running') return { error: 'running', message: 'Naya is preparing ' + n + '’s welcome kit. Pause or cancel it first.' };
    return { ok: true };
  };
  /* returns { ok, joiner, candidate, undo } or { error, message }. Undo puts the plan back exactly as it was. */
  O.removePlan = function (id, by) {
    var chk = O.canRemovePlan(id); if (chk.error) return chk;
    var j = O.joinerById(id), idx = O.joiners.indexOf(j), c = candidateOf(j), was = c ? c.onboarding : null, line = null;
    O.joiners.splice(idx, 1);
    if (c && c.onboarding) {
      c.onboarding = null;
      if (c.activity) { line = { at: D.hiring && D.hiring.stamp ? D.hiring.stamp() : D.today + 'T09:00', who: by || D.me.name, what: 'Removed the onboarding plan' }; c.activity.unshift(line); }
    }
    return { ok: true, joiner: j, candidate: c, undo: function () {
      if (O.joinerById(id)) return { error: 'changed', message: 'Someone with this id is in onboarding again. Nothing was undone.' };
      if (c && (c.onboarding || c.stage !== 'hired')) return { error: 'changed', message: c.name + ' changed in Hiring since. Nothing was undone.' };
      O.joiners.splice(Math.min(idx, O.joiners.length), 0, j);
      if (c) { c.onboarding = was; var k = line && c.activity ? c.activity.indexOf(line) : -1; if (k > -1) c.activity.splice(k, 1); }
      return { ok: true };
    } };
  };
  /* ---------- pay agreed at offer: the annual CTC a joiner's letters carry until payroll has the profile ---------- */
  O.payProblem = function (v) { var n = +v; return !(n > 0) ? 'Enter the annual CTC in lakh, for example 9.6.' : n < 1e5 ? 'Check the amount. Enter the annual CTC in lakh, for example 9.6.' : n > 3e7 ? 'Check the amount. ₹300 L a year is the most Naya accepts.' : ''; };
  O.setPay = function (id, ctc, by) {
    var j = O.joinerById(id); if (!j) return { error: 'gone', message: 'This joiner is not in onboarding any more.' };
    if (j.personId) return { error: 'employee', message: j.name + ' is already an employee. Change pay on the profile, under Compensation.' };
    var bad = O.payProblem(ctc); if (bad) return { error: 'ctc', message: bad };
    var prev = j.ctc; j.ctc = Math.round(+ctc);
    log(j, by || D.me.name, prev ? 'changed the agreed annual CTC' : 'recorded the annual CTC agreed at offer', 'Letters for ' + first(j.name) + ' now carry the pay breakdown.', 'person'); var line = j.log[0];
    return { ok: true, joiner: j, undo: function () { if (j.ctc !== Math.round(+ctc)) return { error: 'changed', message: 'The pay changed again since. Nothing was undone.' }; j.ctc = prev; var i = j.log.indexOf(line); if (i > -1) j.log.splice(i, 1); return { ok: true }; } };
  };
  /* called by the Hiring area when a candidate is hired: c = { name, position, department, location, managerId, joinDate, email, fromCandidate, ctc } */
  O.startFromCandidate = function (c) {
    c = c || {};
    var start = nextWorkday(c.joinDate && c.joinDate >= D.today ? c.joinDate : addDays(D.today, 14));
    var j = O.addJoiner({ name: c.name || 'New joiner', email: c.email || (slug(c.name || 'new-joiner').replace(/-/g, '.') + '@example.com'), position: c.position || 'To be confirmed', department: O.DEPARTMENTS.indexOf(c.department) > -1 ? c.department : 'Operations',
      location: O.LOCATIONS.indexOf(c.location) > -1 ? c.location : 'Bengaluru', managerId: personOf(c.managerId) ? c.managerId : 'divya', start: start, ctc: c.ctc, fromCandidate: true }, 'Naya');
    var cid = typeof c.fromCandidate === 'string' ? c.fromCandidate : null;
    if (j.joiner) { j.joiner.candidateId = cid; if (c.joinDate && c.joinDate < D.today) log(j.joiner, 'Naya', 'moved the start date to ' + label(start), 'The date in the offer had passed.', 'naya'); return j.joiner; }
    /* the candidate has an email or name that already exists: keep the hire, drop the clash */
    var again = O.addJoiner({ name: c.name || 'New joiner', email: slug(c.name || 'joiner') + '.' + (O.joiners.length + 1) + '@example.com', position: c.position || 'To be confirmed', department: O.DEPARTMENTS.indexOf(c.department) > -1 ? c.department : 'Operations',
      location: O.LOCATIONS.indexOf(c.location) > -1 ? c.location : 'Bengaluru', managerId: personOf(c.managerId) ? c.managerId : 'divya', start: start, ctc: c.ctc, fromCandidate: true }, 'Naya');
    if (again.joiner) again.joiner.candidateId = cid;
    if (again.joiner && c.joinDate && c.joinDate < D.today) log(again.joiner, 'Naya', 'moved the start date to ' + label(start), 'The date in the offer had passed.', 'naya');
    return again.joiner || null;
  };

  /* ---------- tasks: the checklist widget changes items in place; these record who and when ---------- */
  function findTask(list, taskId) { var t = null; list.plan.forEach(function (g) { g.items.forEach(function (it) { if (it.id === taskId) t = it; }); }); return t; }
  /* set a task done or open, and say who did it. Returns the task or null. */
  O.setTask = function (kind, id, taskId, done, by) {
    var r = kind === 'exit' ? O.exitById(id) : O.joinerById(id), t = r && findTask(r, taskId); if (!t) return null;
    var was = !!t.logged; t.done = !!done;
    if (t.done) { t.doneBy = by || D.me.name; t.doneAt = D.today; } else { t.doneBy = ''; t.doneAt = ''; }
    if (t.done !== was) { t.logged = t.done; log(r, t.doneBy || by || D.me.name, t.done ? 'ticked: ' + t.text : 'reopened: ' + t.text, '', 'person'); }
    return t;
  };
  /* items the checklist added by hand have no owner record yet: log them once */
  O.syncTasks = function (kind, id, by) {
    var r = kind === 'exit' ? O.exitById(id) : O.joinerById(id); if (!r) return 0;
    var n = 0;
    r.plan.forEach(function (g) { g.items.forEach(function (it) { if (!it.added && it.off == null) { it.added = true; it.addedBy = by || D.me.name; n++; log(r, it.addedBy, 'added a task for ' + (it.owner === D.me.name ? 'themselves' : it.owner) + ': ' + it.text, it.due ? 'Due ' + label(it.due) : '', 'person'); } }); });
    return n;
  };
  O.noteMoved = function (kind, id, by) { var r = kind === 'exit' ? O.exitById(id) : O.joinerById(id); if (r) log(r, by || D.me.name, 'changed the order of the tasks', '', 'person'); };

  /* ---------- the Naya job ---------- */
  var cur = function (job) { for (var i = 0; i < job.steps.length; i++) if (job.steps[i].status !== 'done') return i; return -1; };
  O.jobStart = function (id) {
    var j = O.joinerById(id); if (!j || (j.job.state !== 'ready')) return { error: 'The job has already started.' };
    j.job.state = 'running'; j.job.steps[0].status = 'running'; j.job.steps[0].note = '';
    log(j, 'Naya', 'started preparing the welcome kit', 'Drafts only. Nothing is sent until ' + D.me.name + ' confirms.', 'naya');
    return { job: j.job };
  };
  /* one step of progress. Returns the changes for the widget: [{ i, status, note }] (empty when nothing moves) */
  O.jobTick = function (id) {
    var j = O.joinerById(id), job = j && j.job, ch = []; if (!job || job.state !== 'running') return ch;
    var i = cur(job); if (i < 0) return ch; var s = job.steps[i], def = STEPS[i];
    if (def.wait && !s.waited) {
      s.waited = true; s.status = 'waiting'; s.note = 'Waiting on ' + job.waitOn + ' to confirm which tools ' + first(j.name) + ' needs'; job.state = 'waiting';
      ch.push({ i: i, status: 'waiting', note: s.note }); log(j, 'Naya', 'is waiting on ' + job.waitOn, 'To confirm the tools for ' + first(j.name) + '’s accounts.', 'naya'); return ch;
    }
    s.status = 'done'; s.note = def.done; ch.push({ i: i, status: 'done', note: s.note });
    log(j, 'Naya', def.label.charAt(0).toLowerCase() + def.label.slice(1), def.done + '. Not sent.', 'naya');
    if (i + 1 < job.steps.length) { job.steps[i + 1].status = 'running'; ch.push({ i: i + 1, status: 'running', note: '' }); } else { job.state = 'done'; log(j, 'Naya', 'finished the welcome kit', 'Four drafts wait for ' + D.me.name + ' to review and send.', 'naya'); }
    return ch;
  };
  O.jobPause = function (id) { var j = O.joinerById(id), job = j && j.job; if (!job || job.state !== 'running') return { error: 'The job is not running.' }; var i = cur(job); job.state = 'paused'; job.steps[i].status = 'paused'; log(j, D.me.name, 'paused the welcome kit job', '', 'person'); return { ok: true }; };
  O.jobResume = function (id) { var j = O.joinerById(id), job = j && j.job; if (!job || job.state !== 'paused') return { error: 'The job is not paused.' }; var i = cur(job); job.state = 'running'; job.steps[i].status = 'running'; log(j, D.me.name, 'resumed the welcome kit job', '', 'person'); return { ok: true }; };
  O.jobCancel = function (id) {
    var j = O.joinerById(id), job = j && j.job; if (!job || ['ready', 'done', 'cancelled'].indexOf(job.state) > -1) return { error: 'There is nothing to cancel.' };
    job.steps.forEach(function (s) { if (s.status !== 'done') { s.status = 'skipped'; } }); job.state = 'cancelled'; job.cancelledAt = stamp();
    log(j, D.me.name, 'cancelled the welcome kit job', 'Drafts that were finished stay. Nothing was sent.', 'person'); return { ok: true };
  };
  O.jobReset = function (id) {
    var j = O.joinerById(id), job = j && j.job; if (!job || job.state !== 'cancelled') return { error: 'Only a cancelled job can start again.' };
    var sent = job.sent, edits = job.edits; j.job = newJob(j); j.job.sent = sent; j.job.edits = edits;
    job.steps.forEach(function (s, i) { if (s.status === 'done') { j.job.steps[i].status = 'done'; j.job.steps[i].note = STEPS[i].done; j.job.steps[i].waited = true; } });
    j.job.state = 'ready'; log(j, D.me.name, 'reset the welcome kit job', 'Finished steps are kept.', 'person'); return { ok: true };
  };
  /* the named person answers (the demo control records it) */
  O.jobAnswer = function (id, by) {
    var j = O.joinerById(id), job = j && j.job; if (!job || job.state !== 'waiting') return { error: 'Nobody is being waited on.' };
    var i = cur(job); job.state = 'running'; job.steps[i].status = 'running'; job.steps[i].note = 'Confirmed by ' + (by || job.waitOn);
    var who = by || job.waitOn; log(j, who, 'confirmed the tools for ' + first(j.name), who === D.me.name ? '' : 'Recorded by ' + D.me.name + '.', 'person'); return { ok: true, i: i };
  };
  /* drafts: the text is written from the joiner's details; edits are kept until sent */
  var dayAt = function (j, off, time, what, mins) { return label(addWorkdays(j.start, off)) + ', ' + time + '  ' + what + ' (' + mins + ' min)'; };
  O.draftOf = function (j, key) {
    var f = first(j.name), mgr = nameOf(j.managerId) || 'your manager', hr = first(D.me.name), start = label(j.start);
    var d = {
      welcome: { title: 'Welcome email', to: j.email || 'No email on file', via: 'Email from ' + D.me.name, text: 'Hi ' + f + ',\n\nWelcome to Meridian India. We are glad you are joining us as ' + j.position + ' in ' + j.department + ' on ' + start + '.\n\nPlease come to the ' + j.location + ' office by 9:30 am. ' + mgr + ' will meet you at reception, and your laptop and ID card will be ready.\n\nBefore then, please upload your Aadhaar, PAN and bank proof in Naya so your first salary is not delayed.\n\nSee you soon,\n' + hr },
      laptop: { title: 'Laptop request', to: 'IT desk', via: 'Request', text: 'Laptop for ' + j.name + ', ' + j.position + ', ' + j.department + ' (' + j.location + ').\nNeeded by ' + label(addWorkdays(j.start, -1)) + '. Standard build, charger and ID card for ' + start + '.' },
      accounts: { title: 'Accounts request', to: 'IT desk', via: 'Request', text: 'Create accounts for ' + j.name + ' from ' + start + ': email, chat, shared drive for ' + j.department + '.\nManager: ' + mgr + '.' },
      meetings: { title: 'Day-one meetings', to: j.name + ', ' + mgr, via: '4 calendar invites', text: [dayAt(j, 0, '10:00', 'Welcome with ' + mgr, 30), dayAt(j, 0, '11:00', 'HR induction and policies with ' + D.me.name, 60), dayAt(j, 0, '14:00', 'Team lunch', 60), dayAt(j, 1, '11:00', 'Buddy session', 45)].join('\n') }
    }[key];
    if (!d) return null;
    if (j.job.edits[key] != null) d.text = j.job.edits[key];
    d.key = key; d.sent = j.job.sent[key] || null;
    var step = j.job.steps.filter(function (s) { return s.key === key; })[0];
    d.ready = !!(step && step.status === 'done');
    d.undoable = key !== 'welcome';
    return d;
  };
  O.draftsOf = function (j) { return ['welcome', 'laptop', 'accounts', 'meetings'].map(function (k) { return O.draftOf(j, k); }).filter(function (d) { return d.ready; }); };
  /* HR confirms one draft. text = the (possibly edited) body. The welcome email can't be unsent; the others can be withdrawn. */
  O.sendDraft = function (id, key, text, by) {
    var j = O.joinerById(id); if (!j) return { error: 'Joiner not found.' };
    var d = O.draftOf(j, key); if (!d) return { error: 'Unknown draft.' };
    if (!d.ready) return { error: 'Naya has not finished this draft.' };
    if (d.sent) return { error: 'This was already sent.' };
    text = text == null ? d.text : String(text);
    if (!text.trim()) return { error: 'The message is empty.' };
    j.job.sent[key] = { at: stamp(), by: by || D.me.name, text: text }; j.job.edits[key] = text;
    log(j, by || D.me.name, 'sent: ' + d.title.toLowerCase(), 'To ' + d.to + '.', 'person');
    return { ok: true, undo: d.undoable ? function () { return O.unsendDraft(id, key); } : null };
  };
  O.unsendDraft = function (id, key) {
    var j = O.joinerById(id); if (!j || !j.job.sent[key] || key === 'welcome') return { error: 'This can’t be withdrawn.' };
    delete j.job.sent[key]; log(j, D.me.name, 'withdrew: ' + O.draftOf(j, key).title.toLowerCase(), 'Undone.', 'person'); return { ok: true };
  };
  O.editDraft = function (id, key, text) { var j = O.joinerById(id); if (!j || (j.job.sent[key])) return { error: 'Sent drafts can’t be edited.' }; j.job.edits[key] = String(text); return { ok: true }; };

  /* ---------- offboarding ---------- */
  O.leaveBalance = function (e) { var p = personOf(e.id), b = p && D.balancesOf ? D.balancesOf(p) : null; return b && b.earned ? b.earned.available : 0; };
  O.exitProgress = O.progressOf;
  O.confirmLwd = function (id, by) {
    var e = O.exitById(id); if (!e) return { error: 'Exit not found.' };
    if (e.lwdStatus === 'Confirmed') return { error: 'The last working day is already confirmed.' };
    if (e.lwd < D.today) return { error: 'This date has passed.' };
    e.lwdStatus = 'Confirmed'; log(e, by || D.me.name, 'confirmed the last working day', label(e.lwd), 'person');
    var entry = e.log[0]; /* undo takes out this entry only, not whatever was logged after it */
    return { ok: true, undo: function () { if (e.lwdStatus !== 'Confirmed') return { error: 'Nothing to undo.' }; e.lwdStatus = 'Proposed'; var i = e.log.indexOf(entry); if (i > -1) e.log.splice(i, 1); return { ok: true }; } };
  };
  O.INTERVIEW = [
    ['role', 'The work matched what I was told when I joined'],
    ['manager', 'I got the support and feedback I needed from my manager'],
    ['growth', 'I could see a path to grow here'],
    ['pay', 'My pay and benefits were fair for the work'],
    ['recommend', 'I would recommend Meridian India as a place to work']
  ];
  /* ratings: { key: 1..5 | 'na' }; every question needs an answer or Not applicable */
  O.saveInterview = function (id, ratings, notes) {
    var e = O.exitById(id); if (!e) return { error: 'Exit not found.' };
    var missing = O.INTERVIEW.filter(function (q) { var v = ratings && ratings[q[0]]; return !(v === 'na' || (v >= 1 && v <= 5)); }).map(function (q) { return q[0]; });
    if (missing.length) return { error: 'Answer every question, or tick Not applicable.', missing: missing };
    e.interview = { done: true, ratings: ratings, notes: String(notes || ''), at: D.today, by: D.me.name };
    log(e, D.me.name, 'saved the exit interview', '', 'person');
    return { ok: true };
  };

  seed();
  O.reset = seed; /* tests */
  if (D.persist) D.persist.register('onboard'); /* saved across reloads (data.js, D.persist) */
})();
