/* Naya module data: hiring. Extends window.NayaData; loads after app/data.js.
   D.hiring holds jobs, candidates, interviews and scorecards for Meridian India, and every change to them.
   Other areas call: D.hiring.jobs, D.hiring.candidates, D.hiring.counts(), D.hiring.move(candidateId, stage, opts).
   Every state change returns { ok: true, ... } or { error: 'plain sentence', code }. Nothing here touches the DOM.
   All people, companies and amounts are invented. Today is Mon 23 Nov 2026. Rules (is an interview done, which slots are left)
   read the day as 9:00 am; actions are stamped with the wall clock on D.today, the same clock as D.clock() in data.js. */
(function () {
  'use strict';
  var D = window.NayaData; if (!D) return;
  var H = D.hiring = {};
  var TODAY = D.today, NOW = TODAY + 'T09:00';
  var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'], DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  var toD = function (k) { var p = String(k).slice(0, 10).split('-').map(Number); return new Date(p[0], p[1] - 1, p[2]); };
  var iso = function (d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  var add = function (k, n) { var d = toD(k); d.setDate(d.getDate() + n); return iso(d); };
  var diff = function (a, b) { return Math.round((toD(b) - toD(a)) / 864e5); };
  var mins = function (t) { var p = t.split(':'); return +p[0] * 60 + +p[1]; };
  var hhmm = function (m) { return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); };
  var workday = function (k) { return D.isWorkday ? D.isWorkday(k) : [0, 6].indexOf(toD(k).getDay()) < 0; };
  var nextWorkday = function (k) { var x = add(k, 1); while (!workday(x)) x = add(x, 1); return x; };
  var person = function (id) { return D.person[id]; };
  /* working days after a and up to b (0 when b is on or before a) */
  var workdaysAfter = function (a, b) { var n = 0, k = a; while (k < b) { k = add(k, 1); if (workday(k)) n++; } return n; };
  var nameOf = function (id) { return person(id) ? person(id).name : id; };
  var first = function (name) { return String(name).split(' ')[0]; };
  /* remove the newest activity entry that fn picks (not just the top one), so an undo never takes out a later, unrelated entry */
  var dropAct = function (c, fn) { for (var i = 0; i < c.activity.length; i++) if (fn(c.activity[i])) { c.activity.splice(i, 1); return true; } return false; };
  var dropRe = function (c, re) { return dropAct(c, function (a) { return re.test(a.what || ''); }); };
  /* the time an action happens: D.today at the wall-clock time, the clock D.clock() stamps payroll and onboarding with */
  var stamp = function () { var d = new Date(); return TODAY + 'T' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); };
  /* a round as it reads in a sentence: 'the technical interview', 'the phone screen' */
  var ivName = function (round) { var r = String(round).toLowerCase(); return /(screen|review|play|study)$/.test(r) ? r : r + ' interview'; };
  var andList = function (a) { return a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1]; };
  H.today = TODAY; H.now = NOW; H.stamp = stamp; H.ivName = ivName;

  /* ---------- formatting shared with the screen ---------- */
  H.day = function (k) { var d = toD(k); return DOW[d.getDay()] + ' ' + d.getDate() + ' ' + MON[d.getMonth()] + (d.getFullYear() !== toD(TODAY).getFullYear() ? ' ' + d.getFullYear() : ''); };
  H.time = function (t) { var m = mins(t), h = Math.floor(m / 60), mm = m % 60; return (h % 12 || 12) + ':' + String(mm).padStart(2, '0') + (h < 12 ? ' am' : ' pm'); };
  H.when = function (iv) { return H.day(iv.date) + ', ' + H.time(iv.start); };
  H.lakh = function (n) { return '₹' + (Math.round(n / 1e4) / 10).toFixed(1).replace(/\.0$/, '') + ' L'; };
  H.daysIn = function (c) { return Math.max(0, diff(c.since, TODAY)); };

  /* ---------- stages and rules ---------- */
  H.stages = [['applied', 'Applied'], ['screen', 'Screen'], ['interview', 'Interview'], ['offer', 'Offer'], ['hired', 'Hired']];
  var ORDER = { applied: 0, screen: 1, interview: 2, offer: 3, hired: 4 };
  var LIVE = ['pending', 'draft', 'approved', 'sent', 'signed']; /* offer statuses that still count; withdrawn and declined do not */
  H.stageLabel = function (s) { return s === 'rejected' ? 'Rejected' : (H.stages.filter(function (x) { return x[0] === s; })[0] || [s, s])[1]; };
  H.stageTone = function (s) { return { applied: 'plain', screen: 'info', interview: 'info', offer: 'warning', hired: 'success', rejected: 'danger' }[s] || 'plain'; };
  H.rejectReasons = ['Not enough experience for the level', 'Skills don’t match the role', 'Expected pay is above the band', 'Notice period is too long', 'Chose another candidate', 'Candidate withdrew'];
  H.recs = [['strong-no', 'Strong no hire', 'danger'], ['no', 'No hire', 'warning'], ['yes', 'Hire', 'success'], ['strong-yes', 'Strong hire', 'success']];
  H.recOf = function (k) { return H.recs.filter(function (r) { return r[0] === k; })[0] || ['', 'No recommendation', 'plain']; };
  H.scale = [[1, 'Well below the bar'], [2, 'Below the bar'], [3, 'Meets the bar'], [4, 'Above the bar']];
  var COMPS = {
    eng: [['ps', 'Problem solving'], ['cq', 'Code quality'], ['sd', 'System design'], ['cm', 'Communication'], ['ow', 'Ownership']],
    qa: [['td', 'Test design'], ['au', 'Automation'], ['ad', 'Attention to detail'], ['cm', 'Communication']],
    sup: [['ce', 'Customer empathy'], ['we', 'Written English'], ['kn', 'Kannada'], ['ps', 'Problem solving']],
    sales: [['di', 'Discovery'], ['ob', 'Objection handling'], ['cm', 'Communication'], ['dr', 'Drive']],
    des: [['cr', 'Craft'], ['pt', 'Product thinking'], ['cm', 'Communication'], ['co', 'Collaboration']]
  };
  var ROUNDS = {
    eng: ['Phone screen', 'Technical', 'System design', 'Hiring manager'], qa: ['Phone screen', 'Technical', 'Hiring manager'],
    sup: ['Phone screen', 'Role play', 'Culture and values'], sales: ['Phone screen', 'Role play', 'Hiring manager'], des: ['Phone screen', 'Portfolio review', 'Hiring manager']
  };

  /* ---------- jobs ---------- */
  function job(id, title, dept, loc, mgr, recruiter, head, min, max, opened, status, kind, extra) {
    var j = { id: id, title: title, department: dept, location: loc, managerId: mgr, recruiterId: recruiter, headcount: head, bandMin: min * 1e5, bandMax: max * 1e5, opened: opened, status: status, kind: kind, comps: COMPS[kind], rounds: ROUNDS[kind] };
    for (var k in extra || {}) j[k] = extra[k];
    return j;
  }
  H.jobs = [
    job('j101', 'Senior backend engineer', 'Engineering', 'Bengaluru', 'rahul', 'lakshmi-desai', 2, 28, 38, '2026-10-05', 'Open', 'eng'),
    job('j102', 'QA engineer', 'Engineering', 'Pune', 'rahul', 'zoya-menon', 1, 10, 16, '2026-10-26', 'Open', 'qa'),
    job('j103', 'Support specialist, Kannada', 'Support', 'Bengaluru', 'divya', 'bhavna-pillai', 2, 4.5, 6.5, '2026-10-12', 'Open', 'sup'),
    job('j104', 'Account executive', 'Sales', 'Bengaluru', 'aman', 'aditi-shah', 1, 9, 14, '2026-10-19', 'Open', 'sales'),
    job('j105', 'Product designer', 'Design', 'Bengaluru', 'rahul', 'lakshmi-desai', 1, 16, 24, '2026-11-02', 'Open', 'des'),
    job('j106', 'Sales associate', 'Sales', 'Pune', 'aman', 'zoya-menon', 1, 5, 7, '2026-11-16', 'Open', 'sales'),
    job('j097', 'Finance analyst', 'Finance', 'Bengaluru', 'rohit', 'aditi-shah', 1, 8, 12, '2026-09-21', 'On hold', 'sales', { comps: [['an', 'Analysis'], ['ac', 'Accuracy'], ['cm', 'Communication']], rounds: ['Phone screen', 'Case study', 'Hiring manager'], note: 'On hold until the FY27 budget is signed.' }),
    job('j094', 'Support associate', 'Support', 'Bengaluru', 'divya', 'bhavna-pillai', 1, 3.5, 5, '2026-09-07', 'Filled', 'sup', { filled: '2026-10-30' })
  ];
  H.job = {}; H.jobs.forEach(function (j) { H.job[j.id] = j; });

  /* ---------- candidates ---------- */
  var SKILLS = { eng: 'Go, Java, PostgreSQL, Kafka, AWS', qa: 'Selenium, Playwright, API testing, SQL', sup: 'Zendesk, Kannada, English, Hindi, ticket triage', sales: 'Discovery calls, CRM, negotiation, Hindi, English', des: 'Figma, prototyping, user research, design systems' };
  var DONE = { eng: 'Rebuilt a payments ledger that handles 2 million entries a day and cut reconciliation breaks by 70%.', qa: 'Moved 1,400 manual checks to automated suites and cut release testing from 3 days to 6 hours.', sup: 'Kept a 94% satisfaction score across 60 chats a day in Kannada and English.', sales: 'Closed ₹1.8 crore of new business in FY26, 128% of quota.', des: 'Redesigned onboarding for a lending app and lifted completion from 41% to 63%.' };
  function cand(id, name, jobId, stage, source, city, years, company, role, cur, exp, notice, applied, since, extra) {
    var j = H.job[jobId], c = { id: id, name: name, jobId: jobId, stage: stage, source: source, city: city, years: years, company: company, role: role,
      currentCtc: Math.round(cur * 1e5), expectedCtc: Math.round(exp * 1e5), notice: notice, applied: applied, since: since,
      email: name.toLowerCase().replace(/[^a-z ]/g, '').replace(/ /g, '.') + '@mail.example', phone: '+91 9' + String(800000000 + (name.length * 7919 + years * 104729) % 199999999).slice(0, 9),
      skills: SKILLS[j.kind], highlight: DONE[j.kind], prev: null, edu: j.kind === 'eng' || j.kind === 'qa' ? 'B.Tech, Computer Science, ' + (2026 - years - 1) : j.kind === 'des' ? 'B.Des, Interaction design, ' + (2026 - years - 1) : 'B.Com, ' + (2026 - years - 1),
      comments: [], activity: [], offer: null, rejection: null, onboarding: null, rank: 0 };
    for (var k in extra || {}) c[k] = extra[k];
    c.activity.unshift({ at: applied + 'T10:00', who: c.source === 'Referral' ? (c.referrer ? nameOf(c.referrer) : 'Referral') : c.name, what: 'Applied through ' + c.source.toLowerCase() });
    return c;
  }
  H.candidates = [
    /* j101 Senior backend engineer */
    cand('ishaan-verma', 'Ishaan Verma', 'j101', 'interview', 'Referral', 'Bengaluru', 8, 'Kiranpay', 'Senior engineer', 29, 36, 60, '2026-10-28', '2026-11-12', { referrer: 'riya-bhat', prev: ['Tallyline', 'Engineer', 4] }),
    cand('meghna-iyer', 'Meghna Iyer', 'j101', 'interview', 'Careers page', 'Chennai', 10, 'Orbitstack', 'Lead engineer', 34, 40, 90, '2026-10-30', '2026-11-16', { prev: ['Byteforge', 'Senior engineer', 5] }),
    cand('neel-joshi', 'Neel Joshi', 'j101', 'offer', 'Agency', 'Bengaluru', 9, 'Ledgerbase', 'Senior engineer', 27, 34, 30, '2026-10-14', '2026-11-18', { prev: ['Nimbus Labs', 'Engineer', 4] }),
    cand('kabir-malhotra', 'Kabir Malhotra', 'j101', 'offer', 'LinkedIn', 'Pune', 7, 'Quickmart', 'Backend engineer', 30, 37, 60, '2026-10-09', '2026-11-16', { prev: ['Saffron Systems', 'Engineer', 3] }),
    cand('farhan-sheikh', 'Farhan Sheikh', 'j101', 'screen', 'Careers page', 'Hyderabad', 6, 'Monsoon Labs', 'Engineer', 22, 30, 30, '2026-11-13', '2026-11-19'),
    cand('anjali-menon', 'Anjali Menon', 'j101', 'screen', 'LinkedIn', 'Kochi', 7, 'Coralbay', 'Senior engineer', 24, 31, 60, '2026-11-02', '2026-11-10'),
    cand('rakesh-pillai', 'Rakesh Pillai', 'j101', 'applied', 'Careers page', 'Bengaluru', 6, 'Indus Retail', 'Engineer', 20, 28, 30, '2026-11-20', '2026-11-20'),
    cand('tushar-agarwal', 'Tushar Agarwal', 'j101', 'applied', 'Naukri', 'Gurugram', 9, 'Deccan Logistics', 'Engineering lead', 33, 42, 90, '2026-11-21', '2026-11-21'),
    cand('nivedita-sharma', 'Nivedita Sharma', 'j101', 'applied', 'Referral', 'Bengaluru', 7, 'Vayu Health', 'Senior engineer', 26, 33, 60, '2026-11-12', '2026-11-12', { referrer: 'arvind-reddy' }),
    cand('gautam-krishnan', 'Gautam Krishnan', 'j101', 'applied', 'Careers page', 'Mysuru', 5, 'Tara Telecom', 'Engineer', 18, 26, 30, '2026-11-18', '2026-11-18'),
    cand('harini-subramanian', 'Harini Subramanian', 'j101', 'interview', 'Agency', 'Bengaluru', 8, 'Byteforge', 'Senior engineer', 28, 35, 60, '2026-11-04', '2026-11-19'),
    cand('vivek-malik', 'Vivek Malik', 'j101', 'rejected', 'Naukri', 'Noida', 11, 'Orbit Freight', 'Principal engineer', 48, 60, 90, '2026-10-20', '2026-11-16', { rejection: { reason: 'Expected pay is above the band', from: 'screen', at: '2026-11-16', by: 'Lakshmi Desai', note: '' } }),
    /* j102 QA engineer */
    cand('pranav-deshpande', 'Pranav Deshpande', 'j102', 'applied', 'Careers page', 'Pune', 4, 'Sahyadri Software', 'QA engineer', 8, 12, 30, '2026-11-19', '2026-11-19'),
    cand('shruti-kale', 'Shruti Kale', 'j102', 'applied', 'Naukri', 'Nashik', 3, 'Indus Retail', 'Test engineer', 6.5, 10, 15, '2026-11-10', '2026-11-10'),
    cand('omkar-jadhav', 'Omkar Jadhav', 'j102', 'screen', 'Referral', 'Pune', 5, 'Quickmart', 'SDET', 11, 14.5, 60, '2026-11-09', '2026-11-17', { referrer: 'dev-joshi' }),
    cand('ritika-saxena', 'Ritika Saxena', 'j102', 'interview', 'LinkedIn', 'Pune', 6, 'Ledgerbase', 'Senior QA engineer', 12, 15, 30, '2026-11-02', '2026-11-13'),
    cand('sameer-khan', 'Sameer Khan', 'j102', 'rejected', 'Careers page', 'Mumbai', 4, 'Coralbay', 'QA engineer', 9, 13, 60, '2026-10-29', '2026-11-13', { rejection: { reason: 'Skills don’t match the role', from: 'interview', at: '2026-11-13', by: 'Rahul Iyer', note: 'Strong on manual testing, little automation yet.' } }),
    /* j103 Support specialist, Kannada */
    cand('chaitra-gowda', 'Chaitra Gowda', 'j103', 'applied', 'Careers page', 'Bengaluru', 2, 'Tara Telecom', 'Support associate', 3.6, 4.8, 15, '2026-11-22', '2026-11-22'),
    cand('manjunath-shetty', 'Manjunath Shetty', 'j103', 'applied', 'Naukri', 'Mangaluru', 3, 'Indus Retail', 'Customer care executive', 3.9, 5.2, 30, '2026-11-14', '2026-11-14'),
    cand('keerthi-nayak', 'Keerthi Nayak', 'j103', 'screen', 'Referral', 'Bengaluru', 3, 'Vayu Health', 'Support associate', 4.2, 5.5, 30, '2026-11-17', '2026-11-20', { referrer: 'gaurav-shah' }),
    cand('bhavya-shetty', 'Bhavya Shetty', 'j103', 'screen', 'Careers page', 'Udupi', 2, 'Quickmart', 'Chat support executive', 3.4, 4.6, 15, '2026-11-06', '2026-11-13'),
    cand('sahana-rao', 'Sahana Rao', 'j103', 'interview', 'LinkedIn', 'Bengaluru', 4, 'Kiranpay', 'Support specialist', 4.8, 6, 30, '2026-11-05', '2026-11-16'),
    cand('deepak-murthy', 'Deepak Murthy', 'j103', 'interview', 'Careers page', 'Bengaluru', 3, 'Monsoon Labs', 'Support associate', 4.1, 5.4, 30, '2026-11-11', '2026-11-20'),
    cand('anusha-kamath', 'Anusha Kamath', 'j103', 'offer', 'Referral', 'Bengaluru', 5, 'Coralbay', 'Senior support associate', 5.2, 6.2, 30, '2026-10-22', '2026-11-17', { referrer: 'manish-kumar' }),
    cand('lavanya-gowda', 'Lavanya Gowda', 'j103', 'hired', 'Careers page', 'Bengaluru', 4, 'Tara Telecom', 'Support specialist', 4.6, 5.8, 15, '2026-10-16', '2026-11-20'),
    cand('imran-pasha', 'Imran Pasha', 'j103', 'rejected', 'Naukri', 'Bengaluru', 3, 'Deccan Logistics', 'Support associate', 4, 5.5, 30, '2026-10-25', '2026-11-11', { rejection: { reason: 'Candidate withdrew', from: 'interview', at: '2026-11-11', by: 'Bhavna Pillai', note: 'Took an offer closer to home.' } }),
    /* j104 Account executive */
    cand('rhea-fernandes', 'Rhea Fernandes', 'j104', 'applied', 'LinkedIn', 'Bengaluru', 5, 'Saffron Systems', 'Inside sales lead', 9, 12.5, 60, '2026-11-16', '2026-11-16'),
    cand('aakash-gupta', 'Aakash Gupta', 'j104', 'applied', 'Careers page', 'Delhi', 4, 'Quickmart', 'Account manager', 8, 11, 30, '2026-11-21', '2026-11-21'),
    cand('sanjana-reddy', 'Sanjana Reddy', 'j104', 'screen', 'Agency', 'Hyderabad', 6, 'Ledgerbase', 'Account executive', 10.5, 13.5, 60, '2026-11-03', '2026-11-09'),
    cand('vikrant-singh', 'Vikrant Singh', 'j104', 'interview', 'Referral', 'Bengaluru', 7, 'Orbitstack', 'Enterprise account executive', 11, 14, 60, '2026-11-04', '2026-11-12', { referrer: 'dev-kumar' }),
    cand('megha-arora', 'Megha Arora', 'j104', 'interview', 'LinkedIn', 'Bengaluru', 5, 'Vayu Health', 'Account executive', 9.5, 12, 30, '2026-11-10', '2026-11-20'),
    cand('tanmay-kulkarni', 'Tanmay Kulkarni', 'j104', 'rejected', 'Careers page', 'Pune', 1, 'Indus Retail', 'Sales trainee', 4, 7, 15, '2026-11-05', '2026-11-12', { rejection: { reason: 'Not enough experience for the level', from: 'screen', at: '2026-11-12', by: 'Aditi Shah', note: '' } }),
    /* j105 Product designer */
    cand('zainab-ali', 'Zainab Ali', 'j105', 'applied', 'Careers page', 'Bengaluru', 5, 'Monsoon Labs', 'Product designer', 15, 20, 60, '2026-11-20', '2026-11-20'),
    cand('arnav-mehta', 'Arnav Mehta', 'j105', 'applied', 'LinkedIn', 'Mumbai', 6, 'Kiranpay', 'Senior product designer', 18, 24, 90, '2026-11-17', '2026-11-17'),
    cand('isha-kapur', 'Isha Kapur', 'j105', 'screen', 'Referral', 'Bengaluru', 4, 'Byteforge', 'Product designer', 13, 18, 30, '2026-11-09', '2026-11-19', { referrer: 'tara-desai' }),
    cand('devika-nair', 'Devika Nair', 'j105', 'interview', 'Careers page', 'Kochi', 6, 'Coralbay', 'Product designer', 16, 21, 60, '2026-11-06', '2026-11-16'),
    /* j106 Sales associate */
    cand('yogesh-pawar', 'Yogesh Pawar', 'j106', 'applied', 'Naukri', 'Pune', 2, 'Indus Retail', 'Sales executive', 4, 5.5, 30, '2026-11-18', '2026-11-18'),
    cand('kritika-more', 'Kritika More', 'j106', 'applied', 'Careers page', 'Pune', 1, 'Tara Telecom', 'Sales trainee', 3.2, 5, 15, '2026-11-20', '2026-11-20'),
    cand('saurabh-bhosale', 'Saurabh Bhosale', 'j106', 'applied', 'Referral', 'Satara', 3, 'Quickmart', 'Field sales executive', 4.5, 6, 30, '2026-11-22', '2026-11-22', { referrer: 'varun-joshi' }),
    cand('ashwini-kadam', 'Ashwini Kadam', 'j106', 'screen', 'LinkedIn', 'Pune', 3, 'Deccan Logistics', 'Inside sales executive', 4.8, 6.5, 30, '2026-11-17', '2026-11-21')
  ];
  H.cand = {}; H.candidates.forEach(function (c, i) { c.rank = i; H.cand[c.id] = c; });

  /* ---------- interviews and scorecards ---------- */
  var ivSeq = 0;
  function iv(cid, round, date, start, panel, mode, extra) {
    ivSeq += 1; var o = { id: 'iv' + String(ivSeq).padStart(2, '0'), cid: cid, round: round, date: date, start: start, end: hhmm(mins(start) + 45), panel: panel, mode: mode || 'Video call', status: 'scheduled', by: 'Aarav Rao' };
    for (var k in extra || {}) o[k] = extra[k]; return o;
  }
  H.interviews = [
    iv('ishaan-verma', 'Technical', '2026-11-17', '11:00', ['riya-bhat', 'arvind-reddy']),
    iv('ishaan-verma', 'System design', '2026-11-20', '15:00', ['rahul', 'nandini-hegde'], 'Bengaluru office'),
    iv('meghna-iyer', 'Technical', '2026-11-19', '10:00', ['riya-bhat', 'pooja']),
    iv('meghna-iyer', 'System design', '2026-11-25', '11:00', ['rahul', 'arvind-reddy']),
    iv('neel-joshi', 'Technical', '2026-11-10', '14:00', ['arvind-reddy', 'varun-chopra']),
    iv('neel-joshi', 'System design', '2026-11-13', '11:00', ['rahul', 'riya-bhat'], 'Bengaluru office'),
    iv('kabir-malhotra', 'Technical', '2026-11-06', '15:00', ['nandini-hegde', 'pooja']),
    iv('kabir-malhotra', 'System design', '2026-11-11', '10:00', ['rahul', 'arvind-reddy']),
    iv('farhan-sheikh', 'Phone screen', '2026-11-24', '10:00', ['lakshmi-desai']),
    iv('harini-subramanian', 'Technical', '2026-11-26', '15:00', ['riya-bhat', 'varun-chopra']),
    iv('ritika-saxena', 'Technical', '2026-11-18', '12:00', ['yash-menon', 'dev-joshi']),
    iv('ritika-saxena', 'Hiring manager', '2026-11-30', '11:00', ['rahul']),
    iv('omkar-jadhav', 'Technical', '2026-12-01', '10:00', ['yash-menon', 'dev-joshi']),
    iv('sameer-khan', 'Technical', '2026-11-12', '14:00', ['yash-menon', 'vikram-naidu']),
    iv('keerthi-nayak', 'Phone screen', '2026-11-23', '16:00', ['bhavna-pillai']),
    iv('sahana-rao', 'Role play', '2026-11-19', '14:00', ['gaurav-shah', 'manish-kumar']),
    iv('sahana-rao', 'Culture and values', '2026-11-20', '11:00', ['aarav', 'divya'], 'Bengaluru office'),
    iv('deepak-murthy', 'Role play', '2026-11-24', '15:00', ['gaurav-shah', 'manish-kumar']),
    iv('deepak-murthy', 'Culture and values', '2026-12-02', '11:00', ['aarav', 'divya'], 'Bengaluru office'),
    iv('anusha-kamath', 'Role play', '2026-11-09', '12:00', ['gaurav-shah', 'meera-ghosh']),
    iv('anusha-kamath', 'Culture and values', '2026-11-12', '15:00', ['aarav', 'divya'], 'Bengaluru office'),
    iv('lavanya-gowda', 'Role play', '2026-11-02', '14:00', ['manish-kumar', 'meera-ghosh']),
    iv('lavanya-gowda', 'Culture and values', '2026-11-05', '11:00', ['aarav', 'divya'], 'Bengaluru office'),
    iv('vikrant-singh', 'Role play', '2026-11-18', '16:00', ['aman', 'dev-kumar']),
    iv('megha-arora', 'Role play', '2026-11-27', '12:00', ['aman', 'nandini-chopra']),
    iv('devika-nair', 'Portfolio review', '2026-11-20', '14:00', ['tara-desai', 'sana-ghosh']),
    iv('isha-kapur', 'Portfolio review', '2026-12-03', '14:00', ['tara-desai', 'fatima-naidu'])
  ];
  H.iv = function (id) { return H.interviews.filter(function (x) { return x.id === id; })[0] || null; };
  var ivOf = function (cid, round) { return H.interviews.filter(function (x) { return x.cid === cid && x.round === round; })[0]; };
  function sc(cid, round, by, ratings, rec, note, at) { var i = ivOf(cid, round), c = H.cand[cid], comps = H.job[c.jobId].comps, r = {}; comps.forEach(function (k, n) { r[k[0]] = ratings[n] == null ? null : ratings[n]; }); return { iv: i.id, by: by, ratings: r, rec: rec, note: note, at: at || add(i.date, 0) + 'T18:10' }; }
  H.scorecards = [
    sc('ishaan-verma', 'Technical', 'riya-bhat', [4, 4, 3, 3, 4], 'strong-yes', 'Solved both problems with clean tests. Asked good questions about failure cases.'),
    sc('ishaan-verma', 'Technical', 'arvind-reddy', [4, 3, 3, 4, 4], 'yes', 'Fast and careful. Would like a little more depth on concurrency.'),
    sc('ishaan-verma', 'System design', 'rahul', [4, 3, 4, 4, 4], 'strong-yes', 'Designed the payout ledger with clear trade-offs. Ready to own the payments service.'),
    sc('ishaan-verma', 'System design', 'nandini-hegde', [3, 3, 4, 4, 3], 'yes', 'Good instincts on load and retries.'),
    sc('meghna-iyer', 'Technical', 'riya-bhat', [4, 4, 4, 3, 4], 'strong-yes', 'Best technical round this quarter.'),
    sc('neel-joshi', 'Technical', 'arvind-reddy', [3, 4, 3, 3, 3], 'yes', 'Solid. Tests first.'),
    sc('neel-joshi', 'Technical', 'varun-chopra', [3, 3, 3, 4, 3], 'yes', 'Clear communicator.'),
    sc('neel-joshi', 'System design', 'rahul', [3, 3, 4, 3, 4], 'yes', 'Good on data modelling.'),
    sc('neel-joshi', 'System design', 'riya-bhat', [4, 3, 3, 3, 3], 'yes', ''),
    sc('kabir-malhotra', 'Technical', 'nandini-hegde', [4, 4, 3, 3, 4], 'strong-yes', 'Strong Go and SQL.'),
    sc('kabir-malhotra', 'Technical', 'pooja', [4, 3, 3, 4, 3], 'yes', 'Kind in review, careful with edge cases.'),
    sc('kabir-malhotra', 'System design', 'rahul', [4, 3, 4, 3, 4], 'strong-yes', ''),
    sc('kabir-malhotra', 'System design', 'arvind-reddy', [3, 3, 4, 3, 3], 'yes', ''),
    sc('ritika-saxena', 'Technical', 'yash-menon', [4, 3, 4, 3], 'yes', 'Writes test plans before code. Playwright is new to her.'),
    sc('ritika-saxena', 'Technical', 'dev-joshi', [3, 3, 4, 4], 'yes', ''),
    sc('sameer-khan', 'Technical', 'yash-menon', [3, 1, 3, 3], 'no', 'No automation experience yet.'),
    sc('sameer-khan', 'Technical', 'vikram-naidu', [3, 2, 3, 3], 'no', ''),
    sc('sahana-rao', 'Role play', 'gaurav-shah', [4, 3, 4, 3], 'strong-yes', 'Calm with an angry customer. Switched to Kannada without missing a beat.'),
    sc('sahana-rao', 'Role play', 'manish-kumar', [4, 3, 4, 4], 'yes', ''),
    sc('anusha-kamath', 'Role play', 'gaurav-shah', [4, 4, 4, 3], 'strong-yes', ''),
    sc('anusha-kamath', 'Role play', 'meera-ghosh', [4, 3, 4, 4], 'yes', ''),
    sc('anusha-kamath', 'Culture and values', 'aarav', [4, 4, 3, 3], 'yes', 'Clear about why she wants to move.'),
    sc('anusha-kamath', 'Culture and values', 'divya', [4, 4, 4, 3], 'strong-yes', ''),
    sc('lavanya-gowda', 'Role play', 'manish-kumar', [4, 3, 4, 3], 'yes', ''),
    sc('lavanya-gowda', 'Role play', 'meera-ghosh', [3, 3, 4, 4], 'yes', ''),
    sc('lavanya-gowda', 'Culture and values', 'aarav', [4, 3, 4, 3], 'yes', ''),
    sc('lavanya-gowda', 'Culture and values', 'divya', [4, 4, 4, 4], 'strong-yes', ''),
    sc('vikrant-singh', 'Role play', 'aman', [4, 3, 4, 4], 'yes', 'Good discovery. Pushes for next steps.'),
    sc('vikrant-singh', 'Role play', 'dev-kumar', [3, 2, 3, 4], 'no', 'Talked over the buyer twice. Coachable?'),
    sc('devika-nair', 'Portfolio review', 'tara-desai', [4, 4, 3, 4], 'strong-yes', 'Clear story from research to shipped work.')
  ];

  /* ---------- offers ---------- */
  /* approvers in order: hiring manager, Finance (Rohit Sen), HR. HR is Aarav unless Aarav made the offer: then Meera Das approves, so nobody approves their own offer */
  var chain = function (j, done, madeBy) { var ids = [j.managerId, 'rohit', madeBy === D.me.name ? 'meera-das' : 'aarav'], roles = ['Hiring manager', 'Finance', 'HR']; return ids.map(function (id, i) { return { id: id, role: roles[i], status: i < done.length ? 'done' : i === done.length ? 'current' : 'next', at: done[i] || null }; }); };
  H.cand['neel-joshi'].offer = { status: 'pending', ctc: 3400000, joinDate: '2027-01-04', designation: 'Senior backend engineer', made: '2026-11-19T12:00', madeBy: 'Lakshmi Desai', chain: chain(H.job.j101, ['2026-11-21T10:20']), note: '', letter: null, sentAt: null, signedAt: null };
  H.cand['kabir-malhotra'].offer = { status: 'sent', ctc: 3700000, joinDate: '2027-01-18', designation: 'Senior backend engineer', made: '2026-11-16T16:00', madeBy: 'Lakshmi Desai', chain: chain(H.job.j101, ['2026-11-17T09:40', '2026-11-18T17:05', '2026-11-19T11:30']), note: '', letter: null, sentAt: '2026-11-20T10:15', signedAt: null };
  H.cand['anusha-kamath'].offer = { status: 'pending', ctc: 620000, joinDate: '2026-12-21', designation: 'Support specialist, Kannada', made: '2026-11-17T15:00', madeBy: 'Bhavna Pillai', chain: chain(H.job.j103, ['2026-11-18T11:00', '2026-11-20T16:45']), note: '', letter: null, sentAt: null, signedAt: null };
  H.cand['lavanya-gowda'].offer = { status: 'signed', ctc: 580000, joinDate: '2026-12-07', designation: 'Support specialist, Kannada', made: '2026-11-09T12:00', madeBy: 'Bhavna Pillai', chain: chain(H.job.j103, ['2026-11-10T10:00', '2026-11-11T15:30', '2026-11-12T09:15']), note: '', letter: null, sentAt: '2026-11-13T10:00', signedAt: '2026-11-20T19:42' };

  /* ---------- seed activity and comments ---------- */
  function act(cid, at, who, what, naya) { H.cand[cid].activity.push({ at: at, who: who, what: what, naya: !!naya }); }
  H.candidates.forEach(function (c) {
    if (c.since !== c.applied && c.stage !== 'rejected') act(c.id, c.since + 'T11:00', nameOf(H.job[c.jobId].recruiterId), 'Moved to ' + H.stageLabel(c.stage));
    if (c.rejection) { act(c.id, c.rejection.at + 'T17:00', c.rejection.by, 'Rejected from ' + H.stageLabel(c.rejection.from) + ': ' + c.rejection.reason); c.rejection.noteSent = c.rejection.at + 'T17:05'; act(c.id, c.rejection.noteSent, c.rejection.by, 'Sent the rejection note to ' + c.email); }
  });
  H.interviews.forEach(function (x) { act(x.cid, add(x.date, -3) + 'T12:00', 'Aarav Rao', 'Booked the ' + ivName(x.round) + ' for ' + H.day(x.date) + ' with ' + andList(x.panel.map(nameOf))); });
  H.scorecards.forEach(function (s) { var x = H.iv(s.iv); act(x.cid, s.at, nameOf(s.by), 'Submitted a scorecard for the ' + ivName(x.round) + ': ' + H.recOf(s.rec)[1]); });
  ['neel-joshi', 'kabir-malhotra', 'anusha-kamath', 'lavanya-gowda'].forEach(function (cid) {
    var o = H.cand[cid].offer; act(cid, o.made, o.madeBy, 'Sent the offer for approval: ' + H.lakh(o.ctc) + ' a year');
    o.chain.forEach(function (s) { if (s.at) act(cid, s.at, nameOf(s.id), 'Approved the offer as ' + s.role.toLowerCase()); });
    if (o.sentAt) act(cid, o.sentAt, 'Aarav Rao', 'Signed and sent the offer letter');
    if (o.signedAt) act(cid, o.signedAt, H.cand[cid].name, 'Signed the offer letter');
  });
  H.cand['ishaan-verma'].comments.push({ author: 'Rahul Iyer', time: 'Fri 20 Nov, 5:40 pm', text: 'Strongest backend candidate so far. @Aarav Rao can we move fast? He has another offer in hand.' }, { author: 'Riya Bhat', time: 'Sat 21 Nov, 10:05 am', text: 'Agree. I referred him; happy to do the sell call.' });
  H.cand['meghna-iyer'].comments.push({ author: 'Riya Bhat', time: 'Thu 19 Nov, 6:30 pm', text: 'Excellent technical round. @Pooja Nair please add your scorecard so we can book the offer call.' });
  H.cand['neel-joshi'].comments.push({ author: 'Rahul Iyer', time: 'Sat 21 Nov, 10:22 am', text: 'Approved at ₹34 L. @Rohit Sen this is inside the band.' });
  H.cand['anusha-kamath'].comments.push({ author: 'Divya Rao', time: 'Wed 18 Nov, 11:05 am', text: 'She can start on 21 Dec, before the January rush.' });
  H.cand['sahana-rao'].comments.push({ author: 'Gaurav Shah', time: 'Thu 19 Nov, 4:10 pm', text: 'Best role play this month.' });
  H.cand['vikrant-singh'].comments.push({ author: 'Aman Shah', time: 'Wed 18 Nov, 6:00 pm', text: 'Dev and I disagree. I would still make an offer; the talk-over is coachable.' });
  H.candidates.forEach(function (c) { c.activity.sort(function (a, b) { return a.at < b.at ? 1 : -1; }); });

  /* ---------- reading ---------- */
  H.jobOf = function (c) { return H.job[(typeof c === 'string' ? H.cand[c] : c).jobId]; };
  H.ofJob = function (jid) { return H.candidates.filter(function (c) { return c.jobId === jid; }).sort(function (a, b) { return a.rank - b.rank; }); };
  H.ivsOf = function (cid) { return H.interviews.filter(function (x) { return x.cid === cid && x.status !== 'cancelled'; }).sort(function (a, b) { return (a.date + a.start) < (b.date + b.start) ? -1 : 1; }); };
  H.isDone = function (x) { return x.status !== 'cancelled' && (x.date + 'T' + x.end) <= NOW; };
  H.upcoming = function (cid) { return H.ivsOf(cid).filter(function (x) { return !H.isDone(x); }); };
  H.scoreOf = function (ivId, by) { return H.scorecards.filter(function (s) { return s.iv === ivId && s.by === by; })[0] || null; };
  H.scoresOf = function (cid) { var ids = H.ivsOf(cid).map(function (x) { return x.id; }); return H.scorecards.filter(function (s) { return ids.indexOf(s.iv) > -1; }); };
  H.dueOf = function (x) { return nextWorkday(x.date); };
  /* every scorecard still owed for done interviews: [{ iv, by, due, late (working days past due, 0 = due today) }] */
  H.owed = function (cid) {
    var out = [];
    H.interviews.forEach(function (x) {
      if ((cid && x.cid !== cid) || !H.isDone(x)) return; var c = H.cand[x.cid]; if (c.stage === 'rejected' && !cid) return;
      x.panel.forEach(function (by) { if (!H.scoreOf(x.id, by)) { var due = H.dueOf(x); out.push({ iv: x, by: by, cid: x.cid, due: due, late: workdaysAfter(due, TODAY) }); } });
    });
    return out.sort(function (a, b) { return b.late - a.late || (a.iv.date < b.iv.date ? -1 : 1); });
  };
  H.panelOf = function (cid) { var ids = []; H.ivsOf(cid).forEach(function (x) { x.panel.forEach(function (p) { if (ids.indexOf(p) < 0) ids.push(p); }); }); return ids; };
  H.inPlay = function (c) { return c.stage !== 'rejected' && c.stage !== 'hired' && H.job[c.jobId].status === 'Open'; };
  H.idle = function (c) { return H.inPlay(c) && H.daysIn(c) > 7; };

  /* ---------- guards: can a candidate move to a stage? { ok } or { error, code } ---------- */
  H.canMove = function (cid, to) {
    var c = H.cand[cid]; if (!c) return { error: 'No such candidate.', code: 'missing' };
    if (to !== 'rejected' && ORDER[to] == null) return { error: 'No such stage.', code: 'stage' };
    if (c.stage === to) return { error: c.name + ' is already in ' + H.stageLabel(to) + '.', code: 'same' };
    /* a hire with an onboarding plan stays hired: the plan has to go first */
    if (c.stage === 'hired' && c.onboarding) return { error: c.name + ' is hired and onboarding has started. Remove ' + first(c.name) + '’s onboarding plan in Onboarding first, then move ' + first(c.name) + '.', code: 'onboarding' };
    if (to === 'rejected') return { ok: true, code: 'reject' };
    /* a rejected candidate comes back through Applied, Screen or Interview, never straight to Offer or Hired */
    if (c.stage === 'rejected') return ORDER[to] < ORDER.offer ? { ok: true, code: 'reason' } : { error: c.name + ' was rejected. Move ' + first(c.name) + ' back to Applied, Screen or Interview first, with a reason.', code: 'rejected' };
    if (ORDER[to] < ORDER[c.stage]) return { ok: true, code: 'reason' };
    if (to === 'offer' || to === 'hired') {
      var done = H.ivsOf(cid).filter(H.isDone), owed = H.owed(cid), later = H.upcoming(cid);
      if (!done.length) return { error: c.name + ' can’t move to ' + H.stageLabel(to) + ': no interview has happened yet. Schedule one first.', code: 'no-interview' };
      if (owed.length) { var who = []; owed.forEach(function (o) { var n = nameOf(o.by); if (who.indexOf(n) < 0) who.push(n); }); return { error: c.name + ' can’t move to ' + H.stageLabel(to) + ' until every interviewer submits a scorecard. Still owed: ' + andList(who) + '.', code: 'scorecards' }; }
      if (later.length) { var x = later[0]; return { error: c.name + ' can’t move to ' + H.stageLabel(to) + ' yet: ' + (x.panel.length === 1 ? nameOf(x.panel[0]) + '’s ' + ivName(x.round) : 'the ' + ivName(x.round) + ' with ' + andList(x.panel.map(nameOf))) + ' is on ' + H.day(x.date) + '. Scorecards from it come first.', code: 'scorecards' }; }
    }
    if (to === 'hired' && !(c.offer && c.offer.status === 'signed')) return { error: c.name + ' can’t move to Hired until the offer letter is signed.', code: 'unsigned' };
    return { ok: true, code: 'forward' };
  };
  /* move: opts { reason (required backward and for rejected), note, by }. Returns { ok, from, to, undo } or { error, code } */
  H.move = function (cid, to, opts) {
    opts = opts || {}; var chk = H.canMove(cid, to); if (chk.error) return chk;
    var c = H.cand[cid], by = opts.by || D.me.name;
    if (to === 'rejected') { if (H.rejectReasons.indexOf(opts.reason) < 0) return { error: 'Choose a reason for rejecting ' + c.name + '.', code: 'reason' }; }
    else if (chk.code === 'reason' && !String(opts.reason || '').trim()) return { error: 'Say why ' + c.name + ' moves back to ' + H.stageLabel(to) + '. Moving back needs a reason.', code: 'reason' };
    var j = H.job[c.jobId], snap = { stage: c.stage, since: c.since, rejection: c.rejection, offer: c.offer ? JSON.parse(JSON.stringify(c.offer)) : null, onboarding: c.onboarding, acts: c.activity.length, jobStatus: j.status, jobFilled: j.filled };
    var from = c.stage; c.stage = to; c.since = TODAY;
    var what, live = c.offer && LIVE.indexOf(c.offer.status) > -1;
    if (to === 'rejected') {
      c.rejection = { reason: opts.reason, from: from, at: TODAY, by: by, note: opts.note || '' }; what = 'Rejected from ' + H.stageLabel(from) + ': ' + opts.reason + (opts.note ? '. Note for the hiring team: ' + String(opts.note).trim() : '');
      /* a rejected candidate has no live offer: nothing more can be approved, sent or signed */
      if (live) { c.offer.prevStatus = c.offer.status; c.offer.status = 'withdrawn'; what += '. Offer withdrawn'; }
    }
    else if (chk.code === 'reason') {
      what = (from === 'rejected' ? 'Reconsidered and moved to ' : 'Moved back to ') + H.stageLabel(to) + ': ' + String(opts.reason).trim();
      if (live && ORDER[to] < ORDER.offer) { c.offer.prevStatus = c.offer.status; c.offer.status = 'withdrawn'; what += '. Offer withdrawn'; }
      c.rejection = null;
    } else what = to === 'hired' ? 'Marked as hired, joining ' + H.day(c.offer.joinDate) : 'Moved to ' + H.stageLabel(to);
    if (to === 'hired' && H.stageCounts(j.id).hired >= j.headcount && j.status === 'Open') { j.status = 'Filled'; j.filled = TODAY; what += '. ' + j.title + ' is now filled'; }
    /* leaving Hired frees the place again, as undo would */
    if (from === 'hired' && j.status === 'Filled' && H.stageCounts(j.id).hired < j.headcount) { j.status = 'Open'; j.filled = null; what += '. ' + j.title + ' is open again'; }
    var entry = { at: stamp(), who: by, what: what };
    c.activity.unshift(entry);
    var token = { cid: cid, to: to, snap: snap, entry: entry };
    return { ok: true, from: from, to: to, undo: token };
  };
  H.undoMove = function (token) {
    var c = H.cand[token.cid]; if (!c || c.stage !== token.to) return { error: 'This changed since. Nothing undone.', code: 'changed' };
    if (c.onboarding && !token.snap.onboarding) return { error: 'Onboarding has started for ' + c.name + '. Remove ' + first(c.name) + '’s onboarding plan in Onboarding first, then undo the hire.', code: 'onboarding' };
    if (token.to === 'rejected' && c.rejection && c.rejection.noteSent && !(token.snap.rejection && token.snap.rejection.noteSent)) return { error: 'The rejection note has already been sent to ' + c.name + ', so the rejection can’t be undone. To reopen ' + first(c.name) + ', move ' + first(c.name) + ' back to an earlier stage with a reason.', code: 'note-sent' };
    var s = token.snap, j = H.job[c.jobId]; j.status = s.jobStatus; j.filled = s.jobFilled; c.stage = s.stage; c.since = s.since; c.rejection = s.rejection; c.offer = s.offer;
    /* take out only the entry this move wrote; anything logged since stays */
    var i = token.entry ? c.activity.indexOf(token.entry) : -1; if (i > -1) c.activity.splice(i, 1);
    return { ok: true };
  };
  H.reorder = function (jid, stage, ids) { ids.forEach(function (id, i) { if (H.cand[id]) H.cand[id].rank = i; }); return { ok: true }; };

  /* ---------- calendars: who is busy when (deterministic, no randomness) ---------- */
  H.slotStarts = ['10:00', '11:00', '12:00', '14:00', '15:00', '16:00', '17:00'];
  var hash = function (s) { var h = 0; for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 9973; return h; };
  function offOn(pid, date) {
    var r = (D.timeoff ? D.timeoff.requests : []).filter(function (x) { return x.person === pid && (x.status === 'Approved' || x.status === 'Pending') && date >= x.start && date <= x.end; })[0];
    return r ? 'on ' + (r.status === 'Pending' ? 'leave (pending)' : 'leave') : null;
  }
  H.offOn = offOn;
  /* what a person has at a slot: null when free, else a short reason */
  H.busyAt = function (pid, date, start, end, ignoreIv) {
    if (!workday(date)) return 'not a working day';
    var off = offOn(pid, date); if (off) return off;
    var a = mins(start), b = mins(end || hhmm(a + 45));
    var clash = H.interviews.filter(function (x) { return x.id !== ignoreIv && x.status !== 'cancelled' && x.date === date && x.panel.indexOf(pid) > -1 && mins(x.start) < b && mins(x.end) > a; })[0];
    if (clash) return 'interviewing ' + first(H.cand[clash.cid].name);
    var di = diff('2026-11-23', date), h = hash(pid);
    for (var i = 0; i < H.slotStarts.length; i++) { var s = mins(H.slotStarts[i]); if (s < b && s + 60 > a && ((h + di * 5 + i * 3) % 9) < 2) return 'in a meeting'; }
    return null;
  };
  /* free 45-minute slots where every panel member is free, and the conflicts for the rest.
     Returns { slots: [{ date, start, end }], busy: [{ date, start, end, label }], off: [{ id, text }] } */
  H.freeSlots = function (panel, from, days, ignoreIv) {
    var out = { slots: [], busy: [], off: [] }, seen = {};
    for (var d = 0; d < days; d++) {
      var date = add(from, d); if (!workday(date) || date < TODAY) continue;
      H.slotStarts.forEach(function (st) {
        var end = hhmm(mins(st) + 45);
        if (date === TODAY && date + 'T' + st <= NOW) return;
        var who = panel.filter(function (p) { return H.busyAt(p, date, st, end, ignoreIv); });
        if (!panel.length) return;
        if (who.length) out.busy.push({ date: date, start: st, end: end, label: who.map(function (p) { return first(nameOf(p)); }).join(', ') });
        else out.slots.push({ date: date, start: st, end: end });
      });
      panel.forEach(function (p) { var o = offOn(p, date); if (o && !seen[p + o]) { seen[p + o] = 1; var r = D.timeoff.requests.filter(function (x) { return x.person === p && date >= x.start && date <= x.end; })[0]; out.off.push({ id: p, text: nameOf(p) + ' is ' + o + ' ' + (r.start === r.end ? 'on ' + H.day(r.start) : 'from ' + H.day(r.start) + ' to ' + H.day(r.end)) }); } });
    }
    return out;
  };

  /* ---------- interviews: schedule, reschedule, cancel ---------- */
  H.scheduleInterview = function (cid, o) {
    var c = H.cand[cid]; if (!c) return { error: 'No such candidate.' };
    if (c.stage === 'rejected' || c.stage === 'hired') return { error: c.name + ' is ' + H.stageLabel(c.stage).toLowerCase() + '. Interviews can’t be booked.' };
    if (!o || !o.panel || !o.panel.length) return { error: 'Pick at least one interviewer.', code: 'panel' };
    if (!o.round) return { error: 'Choose the round.', code: 'round' };
    if (!o.date || !o.start) return { error: 'Pick a time.', code: 'slot' };
    if (o.date < TODAY || (o.date + 'T' + o.start) <= NOW) return { error: 'That time has passed. Pick a later slot.', code: 'slot' };
    var end = hhmm(mins(o.start) + 45), clash = o.panel.filter(function (p) { return H.busyAt(p, o.date, o.start, end); });
    if (clash.length) return { error: andList(clash.map(nameOf)) + (clash.length === 1 ? ' is' : ' are') + ' busy then. Pick another slot.', code: 'busy' };
    ivSeq += 1;
    var x = { id: 'iv' + String(ivSeq).padStart(2, '0'), cid: cid, round: o.round, date: o.date, start: o.start, end: end, panel: o.panel.slice(), mode: o.mode || 'Video call', status: 'scheduled', by: D.me.name };
    H.interviews.push(x);
    c.activity.unshift({ at: stamp(), who: D.me.name, what: 'Booked the ' + ivName(x.round) + ' for ' + H.when(x) + ' with ' + andList(x.panel.map(nameOf)), iv: x.id });
    return { ok: true, interview: x };
  };
  H.unbook = function (id) { var x = H.iv(id); if (!x || x.status !== 'scheduled' || H.scoresOf(x.cid).some(function (s) { return s.iv === id; })) return { error: 'This changed since. Nothing undone.' }; H.interviews.splice(H.interviews.indexOf(x), 1); var c = H.cand[x.cid]; dropAct(c, function (a) { return a.iv === id && /^Booked /.test(a.what); }); return { ok: true }; };
  H.cancelInterview = function (id, why) {
    var x = H.iv(id); if (!x || x.status === 'cancelled') return { error: 'This interview is already cancelled.' };
    if (H.isDone(x)) return { error: 'This interview already happened.' };
    x.status = 'cancelled'; H.cand[x.cid].activity.unshift({ at: stamp(), who: D.me.name, what: 'Cancelled the ' + ivName(x.round) + ' on ' + H.when(x) + (why ? ': ' + why : ''), iv: id });
    return { ok: true };
  };
  H.restoreInterview = function (id) { var x = H.iv(id); if (!x || x.status !== 'cancelled') return { error: 'Nothing to restore.' }; x.status = 'scheduled'; var c = H.cand[x.cid]; dropAct(c, function (a) { return a.iv === id && /^Cancelled the /.test(a.what); }); return { ok: true }; };
  H.reschedule = function (id, slot) {
    var x = H.iv(id); if (!x || x.status === 'cancelled') return { error: 'No such interview.' };
    if (H.isDone(x)) return { error: 'This interview already happened. Book a new one instead.' };
    if (!slot || !slot.date || !slot.start) return { error: 'Pick a new time.', code: 'slot' };
    if ((slot.date + 'T' + slot.start) <= NOW) return { error: 'That time has passed. Pick a later slot.', code: 'slot' };
    var end = hhmm(mins(slot.start) + 45), clash = x.panel.filter(function (p) { return H.busyAt(p, slot.date, slot.start, end, x.id); });
    if (clash.length) return { error: andList(clash.map(nameOf)) + ' can’t make that time.', code: 'busy' };
    var prev = { date: x.date, start: x.start, end: x.end }, was = H.when(x);
    x.date = slot.date; x.start = slot.start; x.end = end;
    var entry = { at: stamp(), who: D.me.name, what: 'Moved the ' + ivName(x.round) + ' from ' + was + ' to ' + H.when(x), iv: x.id };
    H.cand[x.cid].activity.unshift(entry);
    return { ok: true, prev: prev, undo: function () { var c = H.cand[x.cid]; if (x.date !== slot.date || x.start !== slot.start) return { error: 'This changed since. Nothing undone.' }; x.date = prev.date; x.start = prev.start; x.end = prev.end; var i = c.activity.indexOf(entry); if (i > -1) c.activity.splice(i, 1); return { ok: true }; } };
  };

  /* ---------- scorecards ---------- */
  /* o: { ratings: { key: 1-4 | null (not applicable) }, rec, note }. Every competency needs a score or Not applicable, and a recommendation. */
  H.submitScorecard = function (ivId, by, o) {
    var x = H.iv(ivId); if (!x) return { error: 'No such interview.' };
    if (x.panel.indexOf(by) < 0) return { error: nameOf(by) + ' isn’t on this panel.' };
    if (!H.isDone(x)) return { error: 'The interview hasn’t happened yet. Scorecards open after it ends.' };
    if (H.scoreOf(ivId, by)) return { error: nameOf(by) + ' already submitted a scorecard.' };
    var comps = H.job[H.cand[x.cid].jobId].comps, errors = {};
    o = o || {}; var r = o.ratings || {};
    comps.forEach(function (k) { if (!(k[0] in r) || (r[k[0]] !== null && [1, 2, 3, 4].indexOf(+r[k[0]]) < 0)) errors[k[0]] = 'Pick a score for ' + k[1].toLowerCase() + ', or mark it Not applicable.'; });
    if (!H.recOf(o.rec)[0]) errors.rec = 'Choose hire or no hire.';
    if (Object.keys(errors).length) return { error: 'Fill in the highlighted answers.', errors: errors };
    var s = { iv: ivId, by: by, ratings: {}, rec: o.rec, note: String(o.note || '').trim(), at: stamp(), enteredBy: by === 'aarav' ? null : D.me.name };
    comps.forEach(function (k) { s.ratings[k[0]] = r[k[0]] === null ? null : +r[k[0]]; });
    H.scorecards.push(s);
    H.cand[x.cid].activity.unshift({ at: stamp(), who: nameOf(by), what: 'Submitted a scorecard for the ' + ivName(x.round) + ': ' + H.recOf(s.rec)[1] + (s.enteredBy ? ' (entered by ' + s.enteredBy + ')' : '') });
    return { ok: true, scorecard: s };
  };
  H.withdrawScorecard = function (ivId, by) {
    var i = H.scorecards.map(function (s) { return s.iv + '|' + s.by; }).indexOf(ivId + '|' + by); if (i < 0) return { error: 'Nothing to undo.' };
    var c0 = H.cand[H.iv(ivId).cid]; if (['offer', 'hired', 'rejected'].indexOf(c0.stage) > -1) return { error: c0.name + ' has moved to ' + H.stageLabel(c0.stage) + ' since, so the scorecard stays.', code: 'stage' };
    var s = H.scorecards.splice(i, 1)[0], c = c0;
    var said = 'Submitted a scorecard for the ' + ivName(H.iv(ivId).round) + ': '; dropAct(c, function (a) { return a.who === nameOf(by) && String(a.what).indexOf(said) === 0; });
    return { ok: true, scorecard: s };
  };
  H.avg = function (cid) {
    var s = H.scoresOf(cid), comps = H.jobOf(cid).comps;
    return comps.map(function (k) { var v = s.map(function (x) { return x.ratings[k[0]]; }).filter(function (v) { return v != null; }); return { key: k[0], label: k[1], avg: v.length ? Math.round(v.reduce(function (a, b) { return a + b; }, 0) / v.length * 10) / 10 : null, n: v.length }; });
  };

  /* ---------- reminders Naya drafts and a person sends ---------- */
  H.draftReminder = function (o) { var x = o.iv, c = H.cand[x.cid]; return 'Hi ' + first(nameOf(o.by)) + ', your scorecard for ' + c.name + '’s ' + ivName(x.round) + ' on ' + H.day(x.date) + ' is ' + (o.late ? o.late + (o.late === 1 ? ' working day' : ' working days') + ' late' : 'due today') + '. ' + first(c.name) + ' can’t move to Offer until every interviewer has scored. It takes about 5 minutes. Thanks, ' + first(D.me.name); };
  H.sendReminder = function (cid, by, text) { var c = H.cand[cid]; c.activity.unshift({ at: stamp(), who: D.me.name, what: 'Sent a scorecard reminder to ' + nameOf(by) + ' (drafted by Naya)', naya: true, text: text }); return { ok: true }; };
  H.unsendReminder = function (cid) { var c = H.cand[cid]; if (c && dropRe(c, /^Sent a scorecard reminder/)) return { ok: true }; return { error: 'Nothing to undo.' }; };
  H.draftRejection = function (cid) { var c = H.cand[cid], j = H.jobOf(cid); return 'Dear ' + first(c.name) + ',\n\nThank you for your time with us for the ' + j.title + ' role. We have decided not to move forward with your application at this stage. This was a close call, and it is no reflection on the effort you put in.\n\nWe will keep your profile on file and may reach out for future roles.\n\nRegards,\n' + D.me.name + ', Meridian India'; };
  H.draftSummary = function (cid) {
    var c = H.cand[cid], s = H.scoresOf(cid), a = H.avg(cid).filter(function (x) { return x.avg != null; });
    if (!s.length) return '';
    var recs = {}; s.forEach(function (x) { var l = H.recOf(x.rec)[1]; recs[l] = (recs[l] || 0) + 1; });
    var strong = a.slice().sort(function (p, q) { return q.avg - p.avg; }), top = strong[0], low = strong[strong.length - 1];
    return first(c.name) + ' has ' + s.length + (s.length === 1 ? ' scorecard' : ' scorecards') + ' from ' + (function (n) { return n + (n === 1 ? ' round' : ' rounds'); })(H.ivsOf(cid).filter(H.isDone).length) + ': ' + Object.keys(recs).map(function (k) { return recs[k] + ' ' + k.toLowerCase(); }).join(', ') + '. ' +
      'Strongest on ' + top.label.toLowerCase() + ' (' + top.avg + ' of 4)' + (low && low !== top ? ', weakest on ' + low.label.toLowerCase() + ' (' + low.avg + ' of 4)' : '') + '. ' +
      (s.some(function (x) { return x.rec === 'no' || x.rec === 'strong-no'; }) ? 'The panel doesn’t agree, so talk it through before deciding.' : 'The panel agrees.');
  };
  H.addComment = function (cid, text, naya) { var c = H.cand[cid]; var m = { author: D.me.name, time: H.day(TODAY) + ', ' + H.time(stamp().slice(11)), text: text, mine: true, naya: !!naya }; c.comments.push(m); c.activity.unshift({ at: stamp(), who: D.me.name, what: naya ? 'Added an interview summary drafted by Naya' : 'Added a comment', naya: !!naya }); return { ok: true, comment: m }; };
  H.removeComment = function (cid, m) { var c = H.cand[cid], i = c.comments.indexOf(m); if (i < 0) return { error: 'Nothing to undo.' }; c.comments.splice(i, 1); dropRe(c, m.naya ? /^Added an interview summary/ : /^Added a comment/); return { ok: true }; };

  /* ---------- offers ---------- */
  /* o: { ctc (rupees a year), joinDate, designation }. Returns { ok, offer } or { error, errors: { field: message } } */
  /* the first working day a candidate can join after serving notice from today */
  H.earliestJoin = function (cid) { var k = add(TODAY, H.cand[cid].notice); while (!workday(k)) k = add(k, 1); return k; };
  H.offerProblems = function (cid, o) {
    var c = H.cand[cid], j = H.jobOf(cid), e = {}; o = o || {};
    if (!String(o.designation || '').trim()) e.designation = 'Enter the designation for the letter.';
    var ctc = +o.ctc;
    if (!o.ctc || !(ctc > 0)) e.ctc = 'Enter the annual CTC in lakh, for example 34.5.';
    else if (ctc < j.bandMin || ctc > j.bandMax) e.ctc = 'Keep the offer inside the band for this job, ' + H.lakh(j.bandMin) + ' to ' + H.lakh(j.bandMax) + '. To go outside it, change the band first.';
    if (!o.joinDate) e.joinDate = 'Choose a joining date.';
    else if (o.joinDate <= TODAY) e.joinDate = 'The joining date must be after today.';
    else if (!workday(o.joinDate)) e.joinDate = H.day(o.joinDate) + ' isn’t a working day. Choose another date.';
    return e;
  };
  H.makeOffer = function (cid, o) {
    var c = H.cand[cid]; if (!c) return { error: 'No such candidate.' };
    if (c.stage !== 'offer') return { error: 'Move ' + c.name + ' to Offer first.', code: 'stage' };
    if (c.offer && ['pending', 'approved', 'sent', 'signed'].indexOf(c.offer.status) > -1) return { error: c.name + ' already has an offer in progress.', code: 'exists' };
    var e = H.offerProblems(cid, o); if (Object.keys(e).length) return { error: 'Fix the highlighted fields.', errors: e };
    var prev = c.offer, j = H.jobOf(cid);
    c.offer = { status: 'pending', ctc: Math.round(+o.ctc), joinDate: o.joinDate, designation: String(o.designation).trim(), made: stamp(), madeBy: D.me.name, chain: chain(j, [], D.me.name), note: '', letter: null, sentAt: null, signedAt: null, history: prev ? [prev] : [] };
    c.activity.unshift({ at: stamp(), who: D.me.name, what: (prev && prev.status === 'draft' ? 'Changed the offer and sent it for approval again: ' : 'Sent the offer for approval: ') + H.lakh(c.offer.ctc) + ' a year, joining ' + H.day(o.joinDate) });
    return { ok: true, offer: c.offer, prev: prev };
  };
  H.withdrawOfferDraft = function (cid, prev) { var c = H.cand[cid]; if (!c.offer || c.offer.status !== 'pending' || c.offer.chain.some(function (s) { return s.status === 'done'; })) return { error: 'This changed since. Nothing undone.' }; c.offer = prev || null; dropRe(c, /^(Sent the offer for approval|Changed the offer)/); return { ok: true }; };
  H.approver = function (cid) { var c = H.cand[cid], o = c && c.offer; if (!o || o.status !== 'pending' || c.stage === 'rejected') return null; return o.chain.filter(function (s) { return s.status === 'current'; })[0] || null; };
  H.approveOffer = function (cid, pid) {
    var c = H.cand[cid], o = c && c.offer, cur = c && c.stage !== 'rejected' && H.approver(cid);
    if (!cur) return { error: 'This offer isn’t waiting for approval.' };
    if (cur.id !== pid) return { error: 'The offer is waiting for ' + nameOf(cur.id) + ', not ' + nameOf(pid) + '.' };
    cur.status = 'done'; cur.at = stamp();
    var nx = o.chain.filter(function (s) { return s.status === 'next'; })[0];
    if (nx) nx.status = 'current'; else o.status = 'approved';
    c.activity.unshift({ at: stamp(), who: nameOf(pid), what: 'Approved the offer as ' + cur.role.toLowerCase() + (pid !== 'aarav' ? ' (recorded by ' + D.me.name + ')' : '') });
    return { ok: true, done: !nx, next: nx ? nx.id : null };
  };
  H.undoApprove = function (cid, pid) {
    var o = H.cand[cid].offer; if (!o) return { error: 'Nothing to undo.' };
    var i = o.chain.map(function (s) { return s.id; }).indexOf(pid), s = o.chain[i];
    if (!s || s.status !== 'done' || (o.chain[i + 1] && o.chain[i + 1].status === 'done') || ['pending', 'approved'].indexOf(o.status) < 0) return { error: 'This changed since. Nothing undone.' };
    s.status = 'current'; s.at = null; if (o.chain[i + 1]) o.chain[i + 1].status = 'next'; o.status = 'pending';
    var c = H.cand[cid], role = 'Approved the offer as ' + s.role.toLowerCase(); dropAct(c, function (a) { return a.who === nameOf(pid) && String(a.what).indexOf(role) === 0; });
    return { ok: true };
  };
  H.sendBackOffer = function (cid, pid, note) {
    var c = H.cand[cid], cur = H.approver(cid); if (!cur || cur.id !== pid) return { error: 'This offer isn’t waiting for ' + nameOf(pid) + '.' };
    if (!String(note || '').trim()) return { error: 'Write what needs to change. A note is required to send an offer back.' };
    c.offer.status = 'draft'; c.offer.note = String(note).trim(); c.offer.backBy = nameOf(pid);
    c.activity.unshift({ at: stamp(), who: nameOf(pid), what: 'Sent the offer back: ' + c.offer.note });
    return { ok: true };
  };
  H.undoSendBack = function (cid, pid) { var c = H.cand[cid], o = c.offer, cur = o && o.chain.filter(function (s) { return s.id === pid; })[0]; if (!o || o.status !== 'draft' || !cur || cur.status !== 'current') return { error: 'This changed since. Nothing undone.' }; o.status = 'pending'; o.note = ''; o.backBy = null; dropRe(c, /^Sent the offer back/); return { ok: true }; };
  H.sendRejectionNote = function (cid, text) { var c = H.cand[cid]; if (!c || c.stage !== 'rejected') return { error: 'Only rejected candidates get a rejection note.' }; if (c.rejection.noteSent) return { error: 'The note was already sent.' }; if (!String(text || '').trim()) return { error: 'Write the note first.' }; c.rejection.noteSent = stamp(); c.rejection.noteText = String(text).trim(); c.activity.unshift({ at: stamp(), who: D.me.name, what: 'Sent the rejection note to ' + c.email + ' (drafted by Naya)', naya: true }); return { ok: true }; };
  H.unsendRejectionNote = function (cid) { var c = H.cand[cid]; if (!c || !c.rejection || !c.rejection.noteSent) return { error: 'Nothing to undo.' }; c.rejection.noteSent = null; c.rejection.noteText = null; dropRe(c, /^Sent the rejection note/); return { ok: true }; };
  /* ---------- CTC annexure: the payroll salary structure, worked back from an annual CTC ----------
     The same structure app/data.js gives every employee (monthly gross split 60% basic, 30% HRA, the rest special allowance)
     and the same CTC D.ctcOf works out (12 x (gross + employer PF at 12% of basic)). Gratuity and variable pay are not
     modelled, so the offer is all fixed pay. ESI applies when the monthly gross is ₹21,000 or less, as in D.payOf.
     Rupee rounding left over by the yearly figure goes to the special allowance, so the yearly lines add up to the CTC. */
  H.PROBATION_MONTHS = 6; H.NOTICE = { probation: '15 days', confirmed: '60 days' };
  H.split = function (g) { var basic = Math.round(g * 0.6), hra = Math.round(g * 0.3); return { basic: basic, hra: hra, special: g - basic - hra }; };
  H.ctcBreakdown = function (ctc, location) {
    ctc = Math.round(+ctc) || 0;
    var cost = function (g) { var s = H.split(g); return D.ctcOf ? D.ctcOf({ salary: s }) : 12 * (g + Math.round(s.basic * 0.12)); };
    var g = Math.max(0, Math.floor(ctc / 12 / 1.072));
    while (g > 0 && cost(g) > ctc) g--;
    while (cost(g + 1) <= ctc) g++;
    var s = H.split(g), epf = Math.round(s.basic * 0.12), rest = ctc - cost(g);
    var lines = [
      { k: 'basic', label: 'Basic', month: s.basic, year: 12 * s.basic },
      { k: 'hra', label: 'House rent allowance (HRA)', month: s.hra, year: 12 * s.hra },
      { k: 'special', label: 'Special allowance', month: s.special, year: 12 * s.special + rest },
      { k: 'gross', label: 'Gross salary', month: g, year: 12 * g + rest, total: true },
      { k: 'epf', label: 'Employer PF, 12% of basic', month: epf, year: 12 * epf },
      { k: 'fixed', label: 'Total fixed pay', month: g + epf, year: ctc, total: true },
      { k: 'variable', label: 'Variable pay', month: 0, year: 0, none: 'None in this offer' },
      { k: 'ctc', label: 'Annual cost to company (CTC)', month: null, year: ctc, total: true }
    ];
    return { ctc: ctc, gross: g, salary: s, epf: epf, rounding: rest, lines: lines, pf: true, esi: g <= 21000, ptState: location === 'Pune' ? 'Maharashtra' : 'Karnataka' };
  };
  /* what PF, ESI and professional tax mean for this person, in the words of the letter */
  H.statutoryText = function (b) {
    return 'Provident fund applies: you and the company each put in 12% of your basic pay every month. ' +
      (b.esi ? 'ESI applies, because your monthly gross is ₹21,000 or less: you put in 0.75% of it and the company 3.25%. ' : 'ESI does not apply, because your monthly gross is above ₹21,000. ') +
      'Professional tax is deducted every month as per ' + b.ptState + ' rules.';
  };
  var plusMonths = function (k, n) { var y = +k.slice(0, 4), m = +k.slice(5, 7) - 1 + n, d = +k.slice(8, 10), Y = y + Math.floor(m / 12), M = m % 12; return iso(new Date(Y, M, Math.min(d, new Date(Y, M + 1, 0).getDate()))); };
  H.probationEnd = function (joinDate) { return plusMonths(joinDate, H.PROBATION_MONTHS); };
  H.letterOf = function (cid) {
    var c = H.cand[cid], o = c.offer, j = H.jobOf(cid), b = H.ctcBreakdown(o.ctc, j.location);
    return 'Dear ' + c.name + ',\n\nWe are pleased to offer you the role of ' + o.designation + ' at Meridian India Pvt Ltd, reporting to ' + nameOf(j.managerId) + '. You will work from our ' + j.location + ' office, and your joining date is ' + H.day(o.joinDate) + '.\n\n' +
      'Your annual cost to company is set out in the annexure below, with its monthly and yearly breakdown. Salary is paid monthly. ' + H.statutoryText(b) + '\n\n' +
      'Your first ' + H.PROBATION_MONTHS + ' months are a probation period, until ' + H.day(H.probationEnd(o.joinDate)) + '. During probation the notice period on either side is ' + H.NOTICE.probation + '; after confirmation it is ' + H.NOTICE.confirmed + '.\n\n' +
      'Please sign this letter by ' + H.day(add(o.sentAt ? o.sentAt.slice(0, 10) : TODAY, 7)) + ' to accept the offer.\n\nRegards,\n' + D.me.name + ', HR, for Meridian India';
  };
  H.setLetter = function (cid, text) { var o = H.cand[cid].offer; if (!o || o.status !== 'approved' || H.cand[cid].stage === 'rejected') return { error: 'The letter can only change before the offer is sent.' }; o.letter = String(text || '').trim() || H.letterOf(cid); H.cand[cid].activity.unshift({ at: stamp(), who: D.me.name, what: 'Accepted the offer letter drafted by Naya', naya: true }); return { ok: true }; };
  H.clearLetter = function (cid) { var o = H.cand[cid].offer; if (!o || o.status !== 'approved') return { error: 'This changed since. Nothing undone.' }; o.letter = null; var c = H.cand[cid]; dropRe(c, /^Accepted the offer letter/); return { ok: true }; };
  H.sendOffer = function (cid) {
    var c = H.cand[cid], o = c && c.offer; if (c && c.stage === 'rejected') return { error: c.name + ' was rejected, so no offer goes out.' };
    if (!o || o.status !== 'approved') return { error: 'The offer needs every approval before it goes out.' };
    if (!o.letter) return { error: 'Accept the offer letter first.' };
    o.status = 'sent'; o.sentAt = stamp(); c.activity.unshift({ at: stamp(), who: D.me.name, what: 'Signed and sent the offer letter to ' + c.email });
    return { ok: true };
  };
  H.recordSignature = function (cid) {
    var c = H.cand[cid], o = c && c.offer; if (!o || o.status !== 'sent' || c.stage === 'rejected') return { error: 'There is no sent offer waiting for a signature.' };
    o.status = 'signed'; o.signedAt = stamp(); c.activity.unshift({ at: stamp(), who: c.name, what: 'Signed the offer letter (recorded by ' + D.me.name + ')' });
    return { ok: true };
  };
  H.undoSignature = function (cid) { var c = H.cand[cid], o = c.offer; if (!o || o.status !== 'signed' || c.stage === 'hired') return { error: 'This changed since. Nothing undone.' }; o.status = 'sent'; o.signedAt = null; dropRe(c, /^Signed the offer letter \(recorded by /); return { ok: true }; };

  /* ---------- jobs ---------- */
  H.jobProblems = function (o) {
    var e = {}; o = o || {};
    if (String(o.title || '').trim().length < 3) e.title = 'Enter a job title, for example Senior backend engineer.';
    if (!o.department) e.department = 'Choose a department.';
    if (!o.location) e.location = 'Choose a location.';
    if (!o.managerId || !person(o.managerId)) e.managerId = 'Choose the hiring manager.';
    var hc = +o.headcount; if (!(hc >= 1 && hc <= 20 && Math.round(hc) === hc)) e.headcount = 'Enter a headcount from 1 to 20.';
    var a = +o.bandMin, b = +o.bandMax;
    if (!(a > 0)) e.bandMin = 'Enter the lowest annual CTC in lakh.';
    if (!(b > 0)) e.bandMax = 'Enter the highest annual CTC in lakh.';
    else if (a > 0 && b <= a) e.bandMax = 'The top of the band must be more than the bottom.';
    else if (b > 300e5) e.bandMax = 'Check the band. ₹300 L a year is the most Naya accepts.';
    return e;
  };
  H.addJob = function (o) {
    var e = H.jobProblems(o); if (Object.keys(e).length) return { error: 'Fix the highlighted fields.', errors: e };
    var n = 107; while (H.job['j' + n]) n++;
    var kind = o.department === 'Engineering' ? 'eng' : o.department === 'Support' ? 'sup' : o.department === 'Design' ? 'des' : 'sales';
    var recruiter = o.location === 'Pune' ? 'zoya-menon' : 'lakshmi-desai';
    var j = job('j' + n, String(o.title).trim(), o.department, o.location, o.managerId, recruiter, +o.headcount, +o.bandMin, +o.bandMax, TODAY, 'Open', kind, { createdBy: D.me.name });
    H.jobs.unshift(j); H.job[j.id] = j;
    return { ok: true, job: j };
  };
  H.removeJob = function (id) { if (H.ofJob(id).length) return { error: 'Candidates have applied since. The job stays open.' }; H.jobs = H.jobs.filter(function (j) { return j.id !== id; }); delete H.job[id]; return { ok: true }; };
  H.stageCounts = function (jid) { var o = { applied: 0, screen: 0, interview: 0, offer: 0, hired: 0, rejected: 0 }; H.ofJob(jid).forEach(function (c) { o[c.stage] += 1; }); return o; };
  /* funnel: how many candidates reached each stage (a candidate in Interview also passed Applied and Screen); rejected count up to where they left */
  H.funnel = function (jid) {
    var v = [0, 0, 0, 0, 0];
    H.candidates.forEach(function (c) { if (jid && c.jobId !== jid) return; if (!jid && H.job[c.jobId].status !== 'Open') return; var top = c.stage === 'rejected' ? ORDER[c.rejection.from] : ORDER[c.stage]; for (var i = 0; i <= top; i++) v[i] += 1; });
    return { stages: H.stages.map(function (s) { return s[1]; }), values: v };
  };

  /* ---------- the one place every count comes from ---------- */
  H.weekOf = function (k) { var d = toD(k), m = (d.getDay() + 6) % 7; return add(k, -m); };
  H.between = function (a, b) { return H.interviews.filter(function (x) { return x.status !== 'cancelled' && x.date >= a && x.date <= b; }).sort(function (p, q) { return (p.date + p.start) < (q.date + q.start) ? -1 : 1; }); };
  H.needs = function () {
    var out = [];
    H.owed().forEach(function (o) { out.push({ kind: 'scorecard', cid: o.cid, by: o.by, iv: o.iv, late: o.late, what: (o.by === 'aarav' ? 'Your scorecard' : nameOf(o.by) + '’s scorecard') + ' for the ' + ivName(o.iv.round), whatSub: 'Held ' + H.day(o.iv.date) + ' · ' + (o.late ? o.late + (o.late === 1 ? ' working day late' : ' working days late') : 'due today'), text: (o.by === 'aarav' ? 'Your scorecard' : nameOf(o.by) + '’s scorecard') + ' for ' + H.cand[o.cid].name, sub: o.iv.round + ' on ' + H.day(o.iv.date) + ' · ' + (o.late ? o.late + (o.late === 1 ? ' working day late' : ' working days late') : 'due today'), tone: o.late ? 'danger' : 'warning', word: o.late ? 'Late' : 'Due today' }); });
    H.candidates.forEach(function (c) {
      if (c.stage === 'rejected') return;
      var a = c.offer && c.offer.status === 'pending' ? H.approver(c.id) : null;
      if (a) out.push({ kind: 'approval', cid: c.id, by: a.id, what: a.id === 'aarav' ? 'Approve the offer' : 'Offer waits for ' + nameOf(a.id), text: (a.id === 'aarav' ? 'Approve ' + c.name + '’s offer' : c.name + '’s offer waits for ' + nameOf(a.id)), sub: 'Step ' + (c.offer.chain.indexOf(a) + 1) + ' of 3 · ' + a.role, tone: a.id === 'aarav' ? 'warning' : 'info', word: a.id === 'aarav' ? 'Your turn' : 'Waiting', mine: a.id === 'aarav' });
      if (c.offer && c.offer.status === 'draft') out.push({ kind: 'offer', cid: c.id, what: 'Offer sent back', text: c.name + '’s offer was sent back', sub: (c.offer.backBy || 'An approver') + ': ' + c.offer.note, tone: 'warning', word: 'Sent back' });
      if (c.stage === 'hired' && !c.onboarding) out.push({ kind: 'onboard', cid: c.id, what: 'Start onboarding', text: 'Start onboarding for ' + c.name, sub: c.offer ? 'Joins ' + H.day(c.offer.joinDate) : 'No joining date on record', tone: 'info', word: 'Hired' });
      if (c.stage === 'offer' && c.offer && c.offer.status === 'signed') out.push({ kind: 'hire', cid: c.id, what: 'Mark as hired', text: 'Mark ' + c.name + ' as hired', sub: c.offer.signedAt ? 'Signed the offer ' + H.day(c.offer.signedAt.slice(0, 10)) : 'Signed the offer', tone: 'success', word: 'Signed' });
    });
    H.candidates.filter(H.idle).sort(function (a, b) { return H.daysIn(b) - H.daysIn(a); }).forEach(function (c) { out.push({ kind: 'idle', cid: c.id, what: 'Waited ' + H.daysIn(c) + ' days in ' + H.stageLabel(c.stage), text: c.name + ' has waited ' + H.daysIn(c) + ' days in ' + H.stageLabel(c.stage), sub: H.jobOf(c).title, tone: 'warning', word: 'Idle' }); });
    return out;
  };
  H.counts = function () {
    var wk = H.weekOf(TODAY), owed = H.owed();
    return {
      openJobs: H.jobs.filter(function (j) { return j.status === 'Open'; }).length,
      inPlay: H.candidates.filter(H.inPlay).length,
      interviewsThisWeek: H.between(wk, add(wk, 6)).length,
      interviewsNextWeek: H.between(add(wk, 7), add(wk, 13)).length,
      offersOut: H.candidates.filter(function (c) { return c.stage !== 'rejected' && c.offer && ['pending', 'approved', 'sent'].indexOf(c.offer.status) > -1; }).length,
      offersWaiting: H.candidates.filter(function (c) { return c.stage !== 'rejected' && c.offer && c.offer.status === 'pending'; }).length,
      scorecardsOwed: owed.length, scorecardsLate: owed.filter(function (o) { return o.late; }).length,
      idle: H.candidates.filter(H.idle).length,
      hired: H.candidates.filter(function (c) { return c.stage === 'hired'; }).length,
      needsYou: H.needs().length
    };
  };

  /* ---------- the next step for a candidate: { text, act, label } (act names what the screen does) ---------- */
  H.nextStep = function (cid) {
    var c = H.cand[cid], o = c.offer, up = H.upcoming(cid), owed = H.owed(cid), mine = owed.filter(function (x) { return x.by === 'aarav'; })[0];
    if (c.stage === 'rejected') return { text: 'Rejected from ' + H.stageLabel(c.rejection.from) + ' on ' + H.day(c.rejection.at) + ': ' + c.rejection.reason + '.', act: 'reconsider', label: 'Reconsider' };
    if (c.stage === 'hired') { var joins = o && o.joinDate ? 'Joins ' + H.day(o.joinDate) + '.' : 'No joining date on record.'; return c.onboarding ? { text: 'Onboarding started ' + H.day(c.onboarding.at) + '. ' + joins, act: 'onboarding', label: 'Open onboarding' } : { text: (o && o.status === 'signed' ? 'Signed. ' : '') + joins + ' Start onboarding so IT, payroll and the buddy are ready.', act: 'onboard', label: 'Start onboarding' }; }
    if (mine) return { text: 'Your scorecard for the ' + ivName(mine.iv.round) + ' is ' + (mine.late ? 'late' : 'due today') + '.', act: 'score', v: mine.iv.id, label: 'Fill in your scorecard' };
    if (c.stage === 'offer') {
      if (!o || o.status === 'withdrawn' || o.status === 'declined') return { text: 'Every scorecard is in. Draft the offer and send it for approval.', act: 'offer', label: 'Make offer' };
      if (o.status === 'draft') return { text: (o.backBy || 'An approver') + ' sent the offer back: ' + o.note, act: 'offer', label: 'Change offer' };
      if (o.status === 'pending') { var a = H.approver(cid); if (!a) return { text: 'The offer waits for approval.', act: 'otab', label: 'See approvals' }; return a.id === 'aarav' ? { text: 'The offer waits for your approval as HR.', act: 'otab', label: 'Review offer' } : { text: 'The offer waits for ' + nameOf(a.id) + ', ' + a.role.toLowerCase() + '.', act: 'otab', label: 'See approvals' }; }
      if (o.status === 'approved') return { text: 'Approved by everyone. Check the letter, then sign and send it.', act: 'otab', label: 'Review offer letter' };
      if (o.status === 'sent') return { text: 'Offer sent' + (o.sentAt ? ' ' + H.day(o.sentAt.slice(0, 10)) : '') + '. Waiting for ' + first(c.name) + ' to sign.', act: 'otab', label: 'See offer letter' };
      if (o.status === 'signed') return { text: first(c.name) + ' signed the offer. Mark ' + first(c.name) + ' as hired to close the loop.', act: 'hire', label: 'Mark as hired' };
    }
    if (owed.length) return { text: 'Waiting on ' + owed.length + (owed.length === 1 ? ' scorecard' : ' scorecards') + ' from ' + andList(owed.map(function (x) { return nameOf(x.by); }).filter(function (n, i, a) { return a.indexOf(n) === i; })) + '.', act: 'stab', label: 'See scorecards' };
    if (up.length) return { text: up[0].round + ' on ' + H.when(up[0]) + ' with ' + up[0].panel.map(nameOf).join(', ') + '.', act: 'itab', label: 'See interviews' };
    if (c.stage === 'interview') { var chk = H.canMove(cid, 'offer'); if (chk.ok) return { text: 'Every scorecard is in. Move ' + first(c.name) + ' to Offer, or book another round.', act: 'move', v: 'offer', label: 'Move to Offer' }; return { text: 'No interview booked. Book the next round.', act: 'schedule', label: 'Schedule interview' }; }
    if (c.stage === 'screen') return { text: 'Book a phone screen or the first round.', act: 'schedule', label: 'Schedule interview' };
    return { text: 'New application. Read the résumé, then move ' + first(c.name) + ' to Screen or reject.', act: 'move', v: 'screen', label: 'Move to Screen' };
  };

  /* ---------- hand-off to onboarding (another area owns it) ---------- */
  H.onboardPayload = function (cid) {
    var c = H.cand[cid], j = H.jobOf(cid);
    return { name: c.name, position: c.offer ? c.offer.designation : j.title, department: j.department, location: j.location, managerId: j.managerId, joinDate: c.offer ? c.offer.joinDate : null, ctc: c.offer ? c.offer.ctc : null, email: c.email, fromCandidate: c.id };
  };
  H.startOnboarding = function (cid) {
    var c = H.cand[cid]; if (!c || c.stage !== 'hired') return { error: 'Only hired candidates can start onboarding.' };
    if (c.onboarding) return { error: 'Onboarding already started for ' + c.name + '.' };
    var ob = D.onboard; if (!ob || typeof ob.startFromCandidate !== 'function') return { error: 'Onboarding isn’t set up in this workspace yet, so Naya can’t start it. Ask an admin to turn on Onboarding.', code: 'unavailable' };
    var r; try { r = ob.startFromCandidate(H.onboardPayload(cid)); } catch (e) { return { error: 'Onboarding couldn’t start: ' + (e && e.message ? e.message : 'unknown error') + '.', code: 'failed' }; }
    if (!r || r.error) return { error: r && r.error ? (typeof r.error === 'string' ? r.error : 'Onboarding couldn’t start. Check the joiner’s details in Onboarding.') : 'Onboarding couldn’t start. Nothing was created. Try again.', code: 'failed' };
    c.onboarding = { at: TODAY, ref: r && (r.id || (r.record && r.record.id)) || null };
    c.activity.unshift({ at: stamp(), who: D.me.name, what: 'Started onboarding' });
    return { ok: true, result: r };
  };
})();
