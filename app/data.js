/* Naya shared mock data. Every screen reads from here so the numbers always agree.
   All people, amounts and records are fictional. */
(function () {
  var people = [
    { id: 'kavya', name: 'Kavya Menon', role: 'Support specialist', office: 'Bengaluru', status: 'decision', tags: ['new', 'attention'], joined: '16 Nov 2026', manager: 'Divya Rao', pan: '••••• 218K', bank: 'HDFC ••••4821', task: 'kavya' },
    { id: 'arjun', name: 'Arjun Rao', role: 'Operations lead', office: 'Pune', status: 'decision', tags: ['attention'], joined: '12 Jul 2022', manager: 'Neha Kulkarni', pan: '••••• 904L', bank: 'ICICI ••••1170', task: 'checkouts' },
    { id: 'sneha', name: 'Sneha Das', role: 'Operations associate', office: 'Pune', status: 'decision', tags: ['attention'], joined: '3 Feb 2025', manager: 'Neha Kulkarni', pan: '••••• 551D', bank: 'SBI ••••7702', task: 'checkouts-sneha' },
    { id: 'pooja', name: 'Pooja Nair', role: 'Engineer', office: 'Bengaluru', status: 'decision', tags: ['attention'], joined: '4 Mar 2024', manager: 'Rahul Iyer', pan: '••••• 316P', bank: 'Axis ••••2290', task: 'pooja' },
    { id: 'ishita', name: 'Ishita Rao', role: 'Sales associate', office: 'Bengaluru', status: 'ready', tags: ['new'], joined: '2 Nov 2026', manager: 'Aman Shah', pan: '••••• 772R', bank: 'HDFC ••••0154' },
    { id: 'harsh', name: 'Harsh Iyer', role: 'Designer', office: 'Bengaluru', status: 'ready', tags: ['new'], joined: '9 Nov 2026', manager: 'Rahul Iyer', pan: '••••• 108H', bank: 'Kotak ••••3381' },
    { id: 'tanvi', name: 'Tanvi Joshi', role: 'Operations associate', office: 'Pune', status: 'ready', tags: ['leaving'], joined: '4 Aug 2023', manager: 'Neha Kulkarni', pan: '••••• 663T', bank: 'SBI ••••9045', lastDay: '4 Dec 2026' },
    { id: 'rohit', name: 'Rohit Sen', role: 'Head of finance', office: 'Bengaluru', status: 'ready', tags: [], joined: '18 Jan 2021', manager: 'Leela Kapoor', pan: '••••• 427S', bank: 'HDFC ••••6612' }
  ];
  var byId = {}; people.forEach(function (p) { byId[p.id] = p; });

  var tasks = [
    { id: 'kavya', state: 'todo', group: 'today', title: 'Fix Kavya’s bank name', hero: 'Kavya Menon’s pay is blocked', why: 'The name on her bank account doesn’t match her PAN.', cta: 'Review bank name', mins: 2, due: 'Tue 6 pm', dueISO: '2026-11-24T18:00', person: 'kavya', owner: 'You', blocks: true, risk: 'Kavya is not paid on Wed 25 Nov unless you decide by Tue 6 pm.',
      records: [{ label: 'Bank account holder', parts: [['K', true], [' MENON', false]] }, { label: 'Name on PAN', parts: [['KAVYA', false], [' R', true], [' MENON', false]] }],
      reason: 'Bank names must match PAN for the bank file. Only the first name and middle initial differ, so this may be the same person.', source: 'Bank proof uploaded 17 Nov', alt: 'Hold payment' },
    { id: 'pooja', state: 'todo', group: 'today', title: 'Get Pooja’s travel claim approved', why: 'Pooja’s travel claim of ₹4,210 is waiting for Rohit’s approval.', cta: 'Review claim', mins: 1, due: 'Tue 6 pm', dueISO: '2026-11-24T18:00', person: 'pooja', owner: 'You', blocks: true, risk: 'If Rohit hasn’t approved by Tue 6 pm, decide whether the claim moves to December.',
      records: [{ label: 'Claim', parts: [['EXP-221 · ₹4,210', false]] }, { label: 'Waiting on', parts: [['Rohit Sen', false]] }],
      reason: 'Without approval the claim moves to December and her pay looks lower this month.', source: 'Expense EXP-221', alt: 'Move to December' },
    { id: 'checkouts', state: 'todo', group: 'week', title: 'Confirm Arjun’s check-out', hero: 'Arjun Rao has no check-out on Fri 20 Nov', why: 'Arjun checked in on Fri 20 Nov but has no check-out.', cta: 'Review check-out', mins: 1, due: 'Tue 12 pm', dueISO: '2026-11-24T12:00', person: 'arjun', owner: 'Neha Kulkarni', blocks: true, risk: 'Arjun is paid as present unless Neha confirms otherwise by Tue 12 pm.',
      records: [{ label: 'Fri 20 Nov', parts: [['In 09:12 · no out', false]] }, { label: 'Manager', parts: [['Neha Kulkarni', false]] }],
      reason: 'Missing check-outs are paid as present. Their manager confirms later, so nobody loses pay by default.', source: 'Attendance import 20 Nov', alt: 'Pay as present' },
    { id: 'checkouts-sneha', state: 'todo', group: 'week', title: 'Sneha checked in on a leave day', hero: 'Sneha Das checked in on her leave day', why: 'Sneha was on approved casual leave on Fri 20 Nov, but checked in at 09:40 and has no check-out.', cta: 'Review the day', mins: 1, due: 'Tue 12 pm', dueISO: '2026-11-24T12:00', person: 'sneha', owner: 'Neha Kulkarni', blocks: true, risk: 'Sneha is paid for the day as casual leave unless Neha says otherwise by Tue 12 pm.',
      records: [{ label: 'Fri 20 Nov', parts: [['Casual leave, approved', false]] }, { label: 'Check-in', parts: [['In 09:40 · ', false], ['no out', true]] }],
      reason: 'A check-in on an approved leave day is flagged so payroll does not pay the day twice. Sneha says she came in for two hours to hand over a file and left at 11:50 (request RG-117). The day is paid once, as the leave she booked.', source: 'Attendance import 20 Nov', alt: 'Pay as casual leave' },
    { id: 'december', state: 'todo', group: 'later', title: 'Open December inputs', why: 'December attendance and changes open on 1 Dec.', cta: 'Open inputs', mins: 1, due: 'Tue 1 Dec', dueISO: '2026-12-01T09:00', opens: '2026-12-01', owner: 'You', risk: 'December inputs stay closed until you open them on Tue 1 Dec.',
      records: [{ label: 'Opens', parts: [['Tue 1 Dec', false]] }, { label: 'Cut-off', parts: [['Mon 21 Dec', false]] }],
      reason: 'December payroll needs inputs opened before the 21 Dec cut-off.', source: 'Payroll calendar', alt: 'Snooze a day' },
    { id: 'rohit-claim', state: 'waiting', group: 'today', title: 'Rohit to approve Pooja’s claim', due: 'Tue 6 pm', dueISO: '2026-11-24T18:00', owner: 'Rohit Sen' },
    { id: 'rohit-run', state: 'waiting', group: 'week', title: 'Rohit to approve the run', due: 'After you', owner: 'Rohit Sen' },
    { id: 'import', state: 'done', group: 'today', title: 'Attendance imported', due: '06:00', dueISO: '2026-11-23T06:00', owner: 'Naya' },
    { id: 'cheque', state: 'done', group: 'week', title: 'Kavya’s cheque received', due: 'Sun 22', dueISO: '2026-11-22', owner: 'Kavya Menon' }
  ];
  var taskById = {}; tasks.forEach(function (t) { taskById[t.id] = t; });
  /* one format for every due date: "Tue 24 Nov, 6 pm", or "Sun 22 Nov" when there is no time */
  var WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], MO = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  function dueLabel(iso) {
    if (!iso) return '';
    var d = new Date(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10)), out = WD[d.getDay()] + ' ' + d.getDate() + ' ' + MO[d.getMonth()] + (iso.slice(0, 4) !== '2026' ? ' ' + iso.slice(0, 4) : '');
    if (iso.length > 10) { var h = +iso.slice(11, 13), m = iso.slice(14, 16); out += ', ' + (h % 12 || 12) + (m !== '00' ? ':' + m : '') + (h < 12 ? ' am' : ' pm'); }
    return out;
  }
  tasks.forEach(function (t) { if (t.dueISO) t.due = dueLabel(t.dueISO); });

  window.NayaData = {
    company: { name: 'Meridian India', people: 72, ready: 68, notReady: 4, newJoiners: 3 },
    me: { name: 'Aarav Rao', initials: 'AR', role: 'Payroll admin' },
    today: '2026-11-23',
    todayLabel: 'Mon, 23 Nov',
    run: {
      name: 'November payroll', status: 'provisional',
      payday: '2026-11-25', paydayLabel: 'Wed 25 Nov', paydayShort: 'Wed',
      blocking: 4, approvalsDone: 0,
      approvals: [
        { name: 'You', role: 'Payroll admin', state: 'Waiting on you', due: 'Tue 6 pm' },
        { name: 'Rohit Sen', role: 'Finance', state: 'Opens after you', due: 'Tue 6 pm' }
      ]
    },
    people: people, person: byId,
    tasks: tasks, task: taskById,
    agenda: {
      '2026-11-23': [{ time: '06:00', title: 'Attendance imported', chip: 'Naya', go: null }],
      '2026-11-24': [
        { time: '12 pm', title: 'Confirm check-outs', chip: 'Neha', go: 'task-checkouts' },
        { time: '6 pm', title: 'Fix Kavya’s bank name', chip: 'You', go: 'task-kavya' },
        { time: '6 pm', title: 'Approve the run', chip: 'You, Rohit', go: 'payroll' }
      ],
      '2026-11-25': [{ time: '10 am', title: 'Payroll goes out', chip: 'Finance', go: 'payroll' }],
      '2026-11-26': [{ time: '9 am', title: 'Payslips go out', chip: 'Naya', go: 'payroll' }],
      '2026-12-01': [{ time: '9 am', title: 'Open December inputs', chip: 'You', go: 'task-december' }]
    },
    chat: {
      answers: {
        'What changes from October?': { text: '', source: { label: 'October run', go: 'payroll' } },
        'Who still needs to approve?': { text: 'You first, then Rohit Sen in Finance. Nothing is approved yet, and 4 people still need a decision.', source: { label: 'Approvals', go: 'payroll' } }
      }
    }
  };
  window.NayaData.dueLabel = dueLabel;
})();

/* ---------- HRIS layer (fields modelled on a full HRIS, adapted for India) ----------
   Extends NayaData in place: every person gets job, payroll (India), personal, bio and
   emergency details; plus time off, calendar events, payroll runs, payslips and tasks.
   Statutory amounts are simplified and illustrative: verify PF, ESI, PT and TDS rules
   with EPFO, ESIC, the state PT schedule and the Income Tax Department before real use. */
(function () {
  var D = window.NayaData;
  var DEPT = { Engineering: 'Product', Design: 'Product', Support: 'Customer', Sales: 'Business', Operations: 'Business', Finance: 'Corporate', People: 'Corporate', Leadership: 'Corporate' };
  var CITY = { Bengaluru: { state: 'Karnataka', pin: '5600', pt: 'Karnataka' }, Pune: { state: 'Maharashtra', pin: '4110', pt: 'Maharashtra' } };
  var pad = function (n, w) { return String(n).padStart(w, '0'); };
  var DETAIL = {
    leela: ['Leela', 'Kapoor', 'Chief executive', 'Leadership', 'Bengaluru', '2019-04-01', 'Full-Time', 'Manager', null, 420000],
    rohit: ['Rohit', 'Sen', 'Head of finance', 'Finance', 'Bengaluru', '2021-01-18', 'Full-Time', 'Manager', 'leela', 182000],
    aarav: ['Aarav', 'Rao', 'Payroll admin', 'People', 'Bengaluru', '2022-06-06', 'Full-Time', 'HR User', 'rohit', 78000],
    divya: ['Divya', 'Rao', 'Support manager', 'Support', 'Bengaluru', '2020-09-14', 'Full-Time', 'Manager', 'leela', 96000],
    neha: ['Neha', 'Kulkarni', 'Operations manager', 'Operations', 'Pune', '2020-02-03', 'Full-Time', 'Manager', 'leela', 104000],
    rahul: ['Rahul', 'Iyer', 'Engineering manager', 'Engineering', 'Bengaluru', '2019-11-11', 'Full-Time', 'Manager', 'leela', 210000],
    aman: ['Aman', 'Shah', 'Sales manager', 'Sales', 'Bengaluru', '2021-07-05', 'Full-Time', 'Manager', 'leela', 120000]
  };
  var MGR = { 'Divya Rao': 'divya', 'Neha Kulkarni': 'neha', 'Rahul Iyer': 'rahul', 'Aman Shah': 'aman', 'Leela Kapoor': 'leela' };
  var START = { kavya: '2026-11-16', arjun: '2022-07-12', sneha: '2025-02-03', pooja: '2024-03-04', ishita: '2026-11-02', harsh: '2026-11-09', tanvi: '2023-08-04', rohit: '2021-01-18' };
  var DEPT_OF = { kavya: 'Support', arjun: 'Operations', sneha: 'Operations', pooja: 'Engineering', ishita: 'Sales', harsh: 'Design', tanvi: 'Operations', rohit: 'Finance' };
  var GROSS = { kavya: 42000, arjun: 82000, sneha: 46000, pooja: 118000, ishita: 52000, harsh: 68000, tanvi: 44000 };

  /* managers and leaders not yet in the people list */
  Object.keys(DETAIL).forEach(function (id) {
    if (D.person[id]) return;
    var x = DETAIL[id];
    var p = { id: id, name: x[0] + ' ' + x[1], role: x[2], office: x[4], status: 'ready', tags: [], pan: '••••• ' + pad(id.length * 137 % 1000, 3) + x[1][0], bank: 'HDFC ••••' + pad(id.length * 1931 % 10000, 4) };
    D.people.push(p); D.person[id] = p;
  });
  /* 72 people in total: fill with invented colleagues */
  var FIRST = ['Ananya', 'Rohan', 'Meera', 'Dev', 'Nikhil', 'Priya', 'Siddharth', 'Riya', 'Karthik', 'Aditi', 'Varun', 'Sana', 'Manish', 'Lakshmi', 'Yash', 'Fatima', 'Gaurav', 'Nandini', 'Irfan', 'Shreya', 'Abhishek', 'Pallavi', 'Omkar', 'Zoya', 'Vikram', 'Deepa', 'Kunal', 'Bhavna', 'Arvind', 'Tara', 'Mohit', 'Revathi'];
  var LAST = ['Pillai', 'Ghosh', 'Das', 'Shah', 'Bhat', 'Menon', 'Patil', 'Reddy', 'Kumar', 'Joshi', 'Chopra', 'Hegde', 'Naidu', 'Banerjee', 'Desai', 'Qureshi'];
  var ROLES = { Engineering: ['Engineer', 'Senior engineer', 'QA engineer'], Design: ['Designer'], Support: ['Support specialist', 'Support associate'], Sales: ['Sales associate', 'Account executive'], Operations: ['Operations associate', 'Operations analyst'], Finance: ['Accountant'], People: ['HR generalist', 'Recruiter'] };
  var DEPTS = Object.keys(ROLES), i = 0;
  while (D.people.length < D.company.people) {
    var f = FIRST[i % FIRST.length], l = LAST[(i * 7 + 3 + Math.floor(i / FIRST.length)) % LAST.length], dep = DEPTS[i % DEPTS.length], id = (f + '-' + l).toLowerCase();
    if (D.person[id]) { i++; continue; }
    var office = dep === 'Operations' || i % 5 === 0 ? 'Pune' : 'Bengaluru';
    var g = i % 11 === 3 ? 19500 : 36000 + (i * 7919 % 64) * 1000;
    var p = { id: id, name: f + ' ' + l, role: ROLES[dep][i % ROLES[dep].length], office: office, status: 'ready', tags: [], pan: '••••• ' + pad(i * 373 % 1000, 3) + l[0], bank: ['HDFC', 'ICICI', 'SBI', 'Axis', 'Kotak'][i % 5] + ' ••••' + pad(i * 4241 % 10000, 4),
      _dep: dep, _gross: g, _start: (2019 + i % 7) + '-' + pad(1 + i * 5 % 12, 2) + '-' + pad(1 + i * 11 % 27, 2), _mgr: { Engineering: 'rahul', Design: 'rahul', Support: 'divya', Sales: 'aman', Operations: 'neha', Finance: 'rohit', People: 'rohit' }[dep], _type: i % 9 === 4 ? 'Contract' : 'Full-Time' };
    D.people.push(p); D.person[id] = p; i++;
  }

  /* invented HR notes; who null = the person's manager */
  var NOTES = [
    { date: '2026-11-12', who: 'Aarav Rao', text: 'Asked to receive payslips by email only. Updated the preference.' },
    { date: '2026-10-05', who: null, text: 'Talked about a move to the {other} office next quarter. Nothing decided yet.' },
    { date: '2026-08-21', who: 'Aarav Rao', text: 'Requested a salary certificate for a home loan. Sent the same day.' },
    { date: '2026-09-14', who: null, text: 'Wants to lead the next intern batch. Revisit at the half-year review.' },
    { date: '2026-07-02', who: 'Aarav Rao', text: 'Confirmed the new home address for tax records.' },
    { date: '2026-11-03', who: null, text: 'Asked how unused earned leave carries into next year. Shared the policy.' },
    { date: '2026-06-18', who: 'Aarav Rao', text: 'Asked to add {contact} emergency contact. Sent the form.' }
  ];
  var BIRTHDAY_NOV = { kavya: '1998-11-27', ishita: '1999-11-24', rahul: '1986-12-02', harsh: '1997-11-30' };
  /* Profile photos: AI-generated faces of people who do not exist (supplied by the owner, 1 Dec 2026).
     Only faces that fit the person's name, gender and age are used; everyone else shows initials, as in a real directory. */
  var PHOTO = ['aarav', 'arjun', 'rohit', 'harsh', 'rahul', 'aman', 'irfan-ghosh', 'dev-kumar', 'kavya', 'pooja', 'sneha', 'tanvi', 'leela', 'fatima-naidu'];
  /* people start on a working day: a generated Saturday or Sunday start moves to the Monday after (ids stay the same) */
  function workStart(k) { var d = new Date(+k.slice(0, 4), +k.slice(5, 7) - 1, +k.slice(8, 10)), w = d.getDay(); if (w === 6 || w === 0) d.setDate(d.getDate() + (w === 6 ? 2 : 1)); return d.getFullYear() + '-' + pad(d.getMonth() + 1, 2) + '-' + pad(d.getDate(), 2); }
  /* addresses come from the person's city: street, area and PIN code belong together */
  var STREETS = { Bengaluru: [['MG Road', '560001'], ['Indiranagar 100 Ft Road', '560038'], ['Koramangala 5th Block', '560095'], ['Jayanagar 4th Block', '560041'], ['HSR Layout Sector 2', '560102']],
    Pune: [['Baner Road', '411045'], ['FC Road, Shivajinagar', '411004'], ['North Main Road, Koregaon Park', '411001'], ['Paud Road, Kothrud', '411038'], ['Viman Nagar', '411014']] };
  D.people.forEach(function (p, n) {
    var det = DETAIL[p.id], parts = p.name.split(' ');
    if (PHOTO.indexOf(p.id) > -1) p.photo = 'img/people/' + p.id + '.jpg';
    p.first = parts[0]; p.last = parts.slice(1).join(' '); p.middle = p.id === 'kavya' ? 'R' : '';
    p.nickname = p.id === 'kavya' ? 'Kav' : '';
    p.empNo = 'MI-' + pad(n + 1, 4);
    p.start = workStart(det ? det[5] : START[p.id] || p._start);
    p.position = p.role;
    p.department = det ? det[3] : DEPT_OF[p.id] || p._dep;
    p.division = DEPT[p.department];
    p.location = p.office;
    p.empStatus = 'Active';
    p.empType = det ? det[6] : p._type || 'Full-Time';
    p.secRole = det ? det[7] : 'Employee';
    p.managerId = det ? det[8] : p.manager ? MGR[p.manager] : p._mgr;
    p.manager = p.managerId ? D.person[p.managerId].name : '';
    var gross = det ? det[9] : GROSS[p.id] || p._gross || 60000;
    p.salary = { basic: Math.round(gross * 0.6), hra: Math.round(gross * 0.3), special: gross - Math.round(gross * 0.6) - Math.round(gross * 0.3) };
    var c = CITY[p.office];
    p.uan = '1009••••' + pad(n * 6151 % 10000, 4);
    p.esicApplicable = gross <= 21000;
    p.esic = p.esicApplicable ? '31••••' + pad(n * 271 % 10000, 4) : 'Not applicable';
    p.ifsc = p.bank.split(' ')[0].toUpperCase().slice(0, 4).padEnd(4, 'B') + '0' + pad(n * 977 % 1000000, 6);
    p.payMode = 'Bank transfer';
    p.regime = n % 6 === 2 ? 'Old' : 'New';
    p.pf = 'Yes'; p.esi = p.esicApplicable ? 'Yes' : 'No'; p.pt = 'Yes'; /* the state is shown as ptState, worked out from the office */
    p.email = (p.first + '.' + p.last).toLowerCase().replace(/\s/g, '') + '@meridian.example';
    p.phone = '+91 90000 ' + pad(10000 + n * 37, 5);
    p.gender = /a$|i$|ya$/.test(p.first) && ['Aarav', 'Ravi', 'Mohit', 'Rahul', 'Rohit', 'Harsh', 'Arjun'].indexOf(p.first) < 0 ? 'Female' : 'Male';
    p.dob = BIRTHDAY_NOV[p.id] || (1984 + n % 16) + '-' + pad(1 + n * 7 % 12, 2) + '-' + pad(1 + n * 13 % 28, 2);
    p.education = ['Bachelor’s degree', 'Master’s degree', 'Diploma'][n % 3];
    var street = (STREETS[p.office] || STREETS.Bengaluru)[n % 5];
    p.addr1 = (12 + n) + ', ' + street[0];
    p.addr2 = n % 3 ? 'Flat ' + (100 + n) : '';
    p.city = p.office; p.state = c.state; p.pin = street[1]; p.country = 'India';
    p.emergency = p.id === 'kavya' ? [{ name: 'Ravi Menon', relation: 'Father', phone: '+91 90000 77812' }] : n % 3 === 0 ? [{ name: ['Anil', 'Sunita', 'Vikram', 'Kavita', 'Mahesh', 'Rekha', 'Suresh', 'Anjali'][n % 8] + ' ' + p.last, relation: 'Spouse', phone: '+91 90000 ' + pad(20000 + n, 5) }] : [];
    p.bio = { skills: p.id === 'kavya' ? ['Customer support', 'Kannada', 'Zendesk'] : [p.department, 'Teamwork'], about: p.id === 'kavya' ? 'Joined Meridian in November after three years in fintech support.' : '', duties: p.id === 'kavya' ? 'Answers payroll and benefits tickets for Bengaluru customers.' : '', links: p.id === 'kavya' ? [{ label: 'LinkedIn', url: 'https://www.linkedin.com/' }] : [] };
    p.counts = { smartflows: p.tags.indexOf('new') > -1 ? 2 : p.tags.indexOf('leaving') > -1 ? 1 : 0, notes: 0, documents: 0, forms: p.tags.indexOf('new') > -1 ? 4 : 1, reviews: n % 3 };
    p.notes = p.id === 'kavya' ? [{ date: '2026-11-18', who: 'Aarav Rao', text: 'Bank proof reads K MENON. Asked Kavya for a bank letter with her full name.' }]
      : NOTES.slice(n % 4 ? n % NOTES.length : 0, n % 4 ? n % NOTES.length + n % 4 : 0).filter(function (x) { return x.date >= p.start; }).map(function (x) { return { date: x.date, who: x.who && p.id !== 'aarav' ? x.who : p.manager || 'Aarav Rao', text: x.text.replace('{other}', p.office === 'Pune' ? 'Bengaluru' : 'Pune').replace('{contact}', p.emergency.length ? 'a second' : 'an') }; });
    p.history = [{ date: '2026-11-17', who: 'Kavya Menon', what: 'Uploaded bank proof' }, { date: p.start, who: 'Aarav Rao', what: 'Created profile' }].filter(function (h, k) { return k || p.id === 'kavya'; });
    delete p._dep; delete p._gross; delete p._start; delete p._mgr; delete p._type;
  });
  D.payStatusOf = function (p, notReady) {
    var dt = D.decisions && D.tasks.filter(function (t) { return t.blocks && t.person === p.id && D.decisions[t.id]; })[0], d = dt && D.decisions[dt.id];
    if (d && d.choice === 'hold') return 'On hold';
    if (notReady.indexOf(p.id) < 0) return 'Ready';
    if (d) return d.status; /* waiting on someone */
    return p.id === 'kavya' ? 'Bank name mismatch' : p.id === 'pooja' ? 'Claim pending' : 'Attendance gap'; };

  /* ---------- time off (India) ---------- */
  D.timeoff = {
    types: [
      { id: 'casual', name: 'Casual leave', unit: 'Days', yearly: 12, policy: 'Casual leave · India' },
      { id: 'sick', name: 'Sick leave', unit: 'Days', yearly: 12, policy: 'Sick leave · India' },
      { id: 'earned', name: 'Earned leave', unit: 'Days', yearly: 18, policy: 'Earned (privileged) leave · India' },
      { id: 'maternity', name: 'Maternity leave', unit: 'Weeks', yearly: 26, policy: 'Maternity Benefit Act' },
      { id: 'paternity', name: 'Paternity leave', unit: 'Days', yearly: 5, policy: 'Paternity leave · company' },
      { id: 'compoff', name: 'Comp-off', unit: 'Days', yearly: 0, policy: 'Comp-off for weekend work' },
      { id: 'lop', name: 'Loss of pay', unit: 'Days', yearly: 0, policy: 'Unpaid leave' }
    ],
    requests: [
      { id: 'TO-311', person: 'pooja', type: 'earned', start: '2026-11-10', end: '2026-11-13', days: 4, note: 'Family wedding', status: 'Approved' },
      { id: 'TO-318', person: 'arjun', type: 'sick', start: '2026-11-17', end: '2026-11-18', days: 2, note: 'Fever', status: 'Approved' },
      { id: 'TO-322', person: 'sneha', type: 'casual', start: '2026-11-20', end: '2026-11-20', days: 1, note: '', status: 'Approved' },
      { id: 'TO-325', person: 'meera-ghosh', type: 'earned', start: '2026-11-24', end: '2026-11-27', days: 4, note: 'Travel', status: 'Approved' },
      { id: 'TO-327', person: 'tanvi', type: 'casual', start: '2026-11-26', end: '2026-11-26', days: 1, note: 'Handover prep', status: 'Pending' },
      { id: 'TO-329', person: 'harsh', type: 'casual', start: '2026-12-04', end: '2026-12-04', days: 1, note: '', status: 'Pending' },
      { id: 'TO-331', person: 'siddharth-banerjee', type: 'casual', start: '2026-12-07', end: '2026-12-08', days: 2, note: 'Family visit', status: 'Approved' },
      { id: 'TO-333', person: 'priya-patil', type: 'earned', start: '2026-12-10', end: '2026-12-11', days: 2, note: '', status: 'Pending' },
      { id: 'TO-301', person: 'dev-kumar', type: 'compoff', start: '2026-11-06', end: '2026-11-06', days: 1, note: 'Worked Sat 31 Oct', status: 'Canceled' },
      { id: 'TO-305', person: 'rohan-chopra', type: 'earned', start: '2026-11-23', end: '2026-11-25', days: 3, note: 'Overlaps payroll week', status: 'Denied' }
    ],
    mine: { casual: { used: 3, pending: 0, future: 0, accrued: 11 }, sick: { used: 2, pending: 0, future: 0, accrued: 11 }, earned: { used: 5, pending: 0, future: 2, accrued: 16.5 }, compoff: { used: 0, pending: 0, future: 0, accrued: 1 }, paternity: { used: 0, pending: 0, future: 0, accrued: 5 }, lop: { used: 0, pending: 0, future: 0, accrued: 0 } }
  };
  ['meera-ghosh', 'dev-kumar', 'rohan-chopra'].forEach(function (id, k) { if (!D.person[id]) D.timeoff.requests = D.timeoff.requests.filter(function (r) { return r.person !== id; }); });

  /* ---------- calendar events ---------- */
  D.holidays = [
    { date: '2026-11-01', title: 'Kannada Rajyotsava', note: 'Bengaluru office closed', offices: ['Bengaluru'] }, /* offices: where it applies; none = every office */
    { date: '2026-11-08', title: 'Diwali', note: 'All offices closed' },
    { date: '2026-11-24', title: 'Guru Nanak Jayanti', note: 'Optional holiday' },
    { date: '2026-12-25', title: 'Christmas', note: 'All offices closed' }
  ];
  D.events = [];
  D.holidays.forEach(function (h) { D.events.push({ type: 'holiday', date: h.date, title: h.title + (h.offices ? ', ' + h.offices.join(' and ') + (h.offices.length === 1 ? ' office' : ' offices') : ''), note: h.note, offices: h.offices || null }); });
  var annNote = function (n) { return n + (n === 1 ? ' year' : ' years') + ' at ' + D.company.name; };
  D.people.forEach(function (p) {
    var md = p.dob.slice(5), sd = p.start.slice(5), y = +p.start.slice(0, 4);
    ['11', '12'].forEach(function (m) {
      if (md.slice(0, 2) === m) D.events.push({ type: 'birthday', date: '2026-' + md, title: p.name, note: 'Birthday', person: p.id });
      if (sd.slice(0, 2) === m && y < 2026) D.events.push({ type: 'anniversary', date: '2026-' + sd, title: p.name, years: 2026 - y, note: annNote(2026 - y), person: p.id });
    });
  });
  D.tasks.forEach(function (t) { if (t.dueISO) D.events.push({ type: 'task', date: t.dueISO.slice(0, 10), title: t.title, note: 'Due ' + t.due, go: 'task-' + t.id, task: t.id }); });
  D.timeoff.requests.forEach(function (r) { if (r.status === 'Approved' || r.status === 'Pending') D.events.push({ type: 'timeoff', date: r.start, end: r.end, title: D.person[r.person].name, note: 'Time off, ' + r.days + (r.days === 1 ? ' day' : ' days') + (r.status === 'Pending' ? ' · pending' : ''), person: r.person }); });
  Object.keys(D.agenda).forEach(function (k) { D.agenda[k].forEach(function (a) { if (/Payroll|Payslips|Approve/.test(a.title)) D.events.push({ type: 'payroll', date: k, title: a.title, note: a.time, go: a.go }); }); });

  /* ---------- tasks: HRIS columns ---------- */
  var APP = { kavya: 'Payroll', pooja: 'Expenses', checkouts: 'Attendance', 'checkouts-sneha': 'Attendance', december: 'Payroll', 'rohit-claim': 'Expenses', 'rohit-run': 'Payroll', import: 'Attendance', cheque: 'Onboarding' };
  D.tasks.forEach(function (t) { t.app = APP[t.id] || 'Payroll'; t.assignee = t.owner; t.related = t.person ? D.person[t.person].name : t.id.indexOf('rohit') === 0 ? 'November payroll' : D.company.name; t.ofCompany = t.related === D.company.name; });
  D.tasks.push(
    { id: 'form12bb', state: 'todo', group: 'today', title: 'Collect Form 124 (earlier 12BB) from Harsh', why: 'Harsh hasn’t declared rent or investments for TDS.', cta: 'Send reminder', mins: 1, due: 'Fri 20 Nov, 6 pm', dueISO: '2026-11-20T18:00', person: 'harsh', owner: 'You', app: 'Payroll', assignee: 'You', related: 'Harsh Iyer',
      records: [{ label: 'Form 124 (earlier 12BB)', parts: [['Not submitted', true]] }, { label: 'Regime', parts: [['New', false]] }], reason: 'Without a declaration TDS uses the new regime with no deductions.', source: 'Onboarding checklist', alt: 'Use new regime', risk: 'Harsh’s TDS uses the new regime with no deductions unless he declares by Fri 20 Nov.' },
    { id: 'tanvi-fnf', state: 'todo', group: 'week', title: 'Prepare Tanvi’s full and final', why: 'Tanvi’s last day is 4 Dec.', cta: 'Start F&F', mins: 10, due: 'Thu 3 Dec, 6 pm', dueISO: '2026-12-03T18:00', person: 'tanvi', owner: 'You', app: 'Offboarding', assignee: 'You', related: 'Tanvi Joshi',
      records: [{ label: 'Last day', parts: [['Fri 4 Dec', false]] }, { label: 'Leave to encash', parts: [['6 days', false]] }], reason: 'Full and final settlement includes leave encashment and any recoveries.', source: 'Resignation accepted 4 Nov', alt: 'Snooze a day', risk: 'Tanvi’s last day is Fri 4 Dec; her settlement must be ready by Thu 3 Dec.' }
  );
  D.task = {}; D.tasks.forEach(function (t) { D.task[t.id] = t; });
  D.events.push({ type: 'task', date: '2026-11-20', title: 'Collect Form 124 (earlier 12BB) from Harsh', note: 'Overdue', go: 'task-form12bb', task: 'form12bb' }, { type: 'task', date: '2026-12-03', title: 'Prepare Tanvi’s full and final', note: 'Due Thu 3 Dec, 6 pm', go: 'task-tanvi-fnf', task: 'tanvi-fnf' });

  /* ---------- payroll (INR) ---------- */
  D.runs = [
    { id: 'PAY-NOV-2026', month: 'November 2026', runDate: '2026-11-25', status: 'Draft' },
    { id: 'PAY-OCT-2026', month: 'October 2026', runDate: '2026-10-28', status: 'Paid' },
    { id: 'PAY-SEP-2026', month: 'September 2026', runDate: '2026-09-28', status: 'Paid' },
    { id: 'PAY-AUG-2026', month: 'August 2026', runDate: '2026-08-27', status: 'Paid' }
  ];
  D.run.approveBy = '2026-11-24T18:00';
  /* Statutory dates are illustrative: verify before use. */
  D.dueDates = [
    { date: '2026-11-24', title: 'Approve November run', note: 'You first, then Finance', confirmed: true },
    { date: '2026-11-25', title: 'Salaries paid', note: 'Bank transfer on payday', confirmed: true },
    { date: '2026-12-07', title: 'TDS deposit', note: 'Tax deducted from November pay', confirmed: true },
    { date: '2026-12-15', title: 'PF payment and return', note: 'Provident fund for November', confirmed: true },
    { date: '2026-12-15', title: 'ESI payment', note: 'State insurance for November', confirmed: true },
    { date: '2026-12-20', title: 'Professional tax, Karnataka', note: 'Bengaluru office', confirmed: false },
    { date: '2026-12-31', title: 'Professional tax, Maharashtra', note: 'Pune office', confirmed: false }
  ];
  D.lastRun = [
    { title: 'Approved by HR and Finance', date: '2026-10-26' }, { title: 'Salaries paid', date: '2026-10-28' },
    { title: 'Payslips published', date: '2026-10-29' }, { title: 'TDS deposited', date: '2026-11-07' }, { title: 'PF and ESI paid', date: '2026-11-15' }
  ];
  /* ---------- November run: stages, sign-off and decisions on tasks ----------
     One state for every screen. HR (Aarav, the user) resolves the items that block the run, locks it,
     then signs off; Rohit Sen (Finance) approves and releases pay. Nobody here can approve as Finance or release pay. */
  D.run.stages = ['inputs', 'locked', 'approved', 'released', 'paid', 'published'];
  D.run.stage = 'inputs'; D.run.version = 1; D.run.log = [];
  D.run.approvals[0].who = D.me.name; D.run.approvals[1].who = 'Rohit Sen';
  /* what each task can be decided as. pay: changes or holds pay, so it needs the confirm step; reason: a typed reason is required;
     closes: false keeps the task open (a reminder or a request waits on someone and still blocks the run) */
  /* a missing check-out: ask the manager, or pay the day in full (a pay decision, so it asks to confirm) */
  function checkoutOpts(first) {
    return [{ id: 'ask', label: 'Ask Neha', status: 'Waiting on Neha', tone: 'info', closes: false, note: 'Asked Neha Kulkarni to confirm the check-out.', said: 'Asked Neha Kulkarni to confirm ' + first + '’s check-out. It still blocks the run.' },
      { id: 'present', label: 'Pay as present', status: 'Paying as present', tone: 'success', pay: true, verb: 'Pay ' + first + ' as present', effect: first + ' is paid for Fri 20 Nov as a full day. If Neha finds a shorter day, it is corrected in December pay.', note: 'Paid as present. Neha can correct it next month.', said: first + ' is paid as present for Fri 20 Nov. Logged for Finance.' }];
  }
  var OPTS = {
    kavya: [{ id: 'pay', label: 'Pay as usual', status: 'Paying as usual', tone: 'success', pay: true, verb: 'Pay Kavya as usual', effect: 'Kavya is paid on Wed 25 Nov into the account held as K MENON. If the bank rejects the name, her pay comes back and goes out late.', note: 'Paying into the account as it is. The first name and middle initial differ from her PAN.', said: 'Kavya is paid as usual on Wed 25 Nov. Logged for Finance.' },
      { id: 'ask', label: 'Ask Kavya to correct the bank name', status: 'Waiting on Kavya', tone: 'info', closes: false, note: 'Asked Kavya for a bank letter with her full name.', said: 'Asked Kavya for a bank letter with her full name. Her pay still blocks the run.' },
      { id: 'hold', label: 'Hold her pay', status: 'On hold', tone: 'warning', pay: true, reason: true, verb: 'Hold Kavya’s pay', effect: 'Kavya is not paid on Wed 25 Nov. Her pay goes out with the next run once you release the hold.', said: 'Kavya’s pay is on hold. Logged for Finance.' }],
    pooja: [{ id: 'remind', label: 'Remind Rohit', status: 'Waiting on Rohit', tone: 'info', closes: false, note: 'Reminded Rohit Sen to approve EXP-221.', said: 'Reminded Rohit Sen to approve Pooja’s claim. It still blocks the run.' },
      { id: 'defer', label: 'Move the claim to December', status: 'Claim moved to December', tone: 'success', pay: true, verb: 'Move the claim to December', effect: 'Pooja is paid ₹4,210 less on Wed 25 Nov. The claim is paid with December pay.', said: 'Pooja’s claim moves to December pay. Logged for Finance.' }],
    checkouts: checkoutOpts('Arjun'),
    /* Sneha's day is approved casual leave with a short visit: it is paid once, as leave. The option ids stay 'ask' and 'present'. */
    'checkouts-sneha': [{ id: 'ask', label: 'Ask Neha', status: 'Waiting on Neha', tone: 'info', closes: false, note: 'Asked Neha Kulkarni whether Sneha’s leave on Fri 20 Nov stands.', said: 'Asked Neha Kulkarni whether Sneha’s leave day stands. It still blocks the run.' },
      { id: 'present', label: 'Pay as casual leave', status: 'Paid as casual leave', tone: 'success', pay: true, verb: 'Pay Sneha’s day as casual leave', effect: 'Sneha is paid for Fri 20 Nov once, as the casual leave she booked. Her two hours in the office don’t add pay, and one casual leave day stays used.', note: 'Paid as casual leave. Neha can still approve the 11:50 check-out in Attendance.', said: 'Sneha is paid for Fri 20 Nov as casual leave. Logged for Finance.' }],
    form12bb: [{ id: 'remind', label: 'Send reminder', status: 'Reminder sent', tone: 'info', closes: false, note: 'Reminded Harsh to submit Form 124.', said: 'Reminded Harsh to submit Form 124.' },
      { id: 'regime', label: 'Use new regime', status: 'New regime, no declarations', tone: 'success', pay: true, verb: 'Use the new regime', effect: 'Harsh’s TDS for November uses the new regime with no deductions. He can still declare later.', said: 'Harsh’s November TDS uses the new regime. Logged for Finance.' }],
    december: [{ id: 'done', label: 'Open inputs', status: 'Inputs opened', tone: 'success', said: 'December inputs are open.' }],
    'tanvi-fnf': [{ id: 'done', label: 'Start F&F', status: 'F&F started', tone: 'success', said: 'Tanvi’s full and final is started.' }]
  };
  D.decisions = {};
  D.resolved = {}; /* task id -> true when its decision closes it; the app reads this */
  D.optionsOf = function (id) { var t = D.task[id]; return OPTS[id] || (t && t.state === 'todo' ? [{ id: 'done', label: 'Mark done', status: 'Done', tone: 'success' }] : []); };
  D.optionOf = function (id, o) { return D.optionsOf(id).filter(function (x) { return x.id === o; })[0] || null; };
  D.decisionOf = function (id) { return D.decisions[id] || null; };
  /* the toast after a decision: one sentence that says what happens now */
  D.saidOf = function (id, o) { var op = D.optionOf(id, o), t = D.task[id]; return op && op.said ? op.said : t ? t.title.replace(/\.$/, '') + ': ' + (op ? op.status.toLowerCase() : 'done') + '.' : ''; };
  /* a task is open with no decision yet, or with one that waits on someone */
  D.isOpen = function (id) { var d = D.decisions[id]; return !d || D.optionOf(id, d.choice).closes === false; };
  D.blockingTasks = function () { return D.tasks.filter(function (t) { return t.blocks && t.state === 'todo' && D.isOpen(t.id); }); };
  D.notReadyIds = function () { return D.blockingTasks().map(function (t) { return t.person; }); };
  /* the one set of numbers every screen shows: each blocking task is one person */
  D.counts = function () {
    var open = D.tasks.filter(function (t) { return t.state === 'todo' && D.isOpen(t.id); }), blocking = D.blockingTasks().length;
    return { people: D.company.people, notReady: blocking, ready: D.company.people - blocking, todo: open.length, blocking: blocking };
  };
  /* what goes to the bank on payday: the engine's net minus the pay a person put on hold. Held pay stays in the run and waits. */
  D.runPayable = function () {
    var ym = D.runs[0].runDate.slice(0, 7), net = D.run.net, held = [];
    Object.keys(D.decisions).forEach(function (k) {
      var d = D.decisions[k], t = D.task[k], p = t && D.person[t.person], s = p && d.choice === 'hold' ? D.payOf(p, ym) : null;
      if (s) held.push({ person: p, amt: s.net });
    });
    var h = held.reduce(function (a, x) { return a + x.amt; }, 0);
    return { net: net, held: held, heldAmt: h, payable: net - h, paid: D.run.people - held.length };
  };
  D.clock = function (d) { d = d || new Date(); var h = d.getHours(), m = d.getMinutes(); return 'Mon 23 Nov, ' + (h % 12 || 12) + ':' + (m < 10 ? '0' : '') + m + (h < 12 ? ' am' : ' pm'); };
  /* Leaving a pay decision (hold, pay as usual, pay as present, defer, regime) is itself a pay change.
     Returns null, or { hold, text } naming what the change lifts or replaces. */
  D.liftOf = function (id, choice) {
    var d = D.decisions[id], po = d && D.optionOf(id, d.choice), t = D.task[id];
    if (!po || !po.pay || d.choice === choice) return null;
    var p = t && t.person && D.person[t.person], f = p ? (p.first || p.name.split(' ')[0]) : 'This person', no = D.optionOf(id, choice), s = p && D.payOf(p);
    var waits = no && no.closes === false ? f + '’s pay waits again until someone decides.' : '';
    if (d.choice === 'hold') return { hold: true, text: 'This lifts the hold on ' + f + '’s pay. ' + (waits || f + ' is paid ' + fmtInr(s ? s.net : 0) + ' on ' + D.run.paydayLabel + '.') };
    return { hold: false, text: 'This replaces “' + d.status + '”.' + (waits ? ' ' + waits : '') };
  };
  /* Returns { error } or { prev, decision } (pass both to undoDecision). Nothing changes unless the run takes inputs. */
  D.decide = function (id, choice, o) {
    o = o || {};
    var t = D.task[id], opt = D.optionOf(id, choice), note = String(o.note || '').trim();
    if (!t || !opt) return { error: 'unknown' };
    var lift = D.liftOf(id, choice);
    if ((opt.reason || (lift && lift.hold)) && !note) return { error: 'reason' };
    if (D.run.stage !== 'inputs') return { error: 'locked' };
    var prev = D.decisions[id] || null;
    D.decisions[id] = { choice: choice, status: opt.status, tone: opt.tone, by: o.by || D.me.name, at: o.at || D.clock(), note: note || opt.note || '',
      earlier: prev ? [{ choice: prev.choice, status: prev.status, by: prev.by, at: prev.at, note: prev.note }].concat(prev.earlier || []) : [] };
    D.syncRun();
    return { prev: prev, decision: D.decisions[id] };
  };
  /* expected: the decision the undo was issued for; if the decision has changed since, nothing is undone */
  D.undoDecision = function (id, prev, expected) {
    if (D.run.stage !== 'inputs') return { error: 'locked' };
    if (expected !== undefined && (D.decisions[id] || null) !== expected) return { error: 'changed' };
    if (prev) D.decisions[id] = prev; else delete D.decisions[id];
    D.syncRun(); return {};
  };
  /* status word for a task: the decision itself, never a generic "Done" for a decision */
  D.taskStatus = function (t) {
    if (t.kind === 'module') return { word: t.word, tone: t.tone }; /* an area's own item says what the area says */
    var d = D.decisions[t.id], late = D.isLate(t);
    if (d) return { word: d.status, tone: d.tone };
    if (t.state === 'waiting') return { word: 'Waiting', tone: 'info' };
    if (t.state === 'done') return { word: 'Done', tone: 'success' };
    if (t.opens && t.opens > D.today) return { word: 'Opens ' + D.dueLabel(t.opens), tone: '' };
    return { word: late ? 'Overdue' : 'To do', tone: late ? 'danger' : '' };
  };
  /* the demo's clock: Mon 23 Nov, 9 am */
  D.now = '2026-11-23T09:00';
  /* overdue: still open and its due time has passed */
  D.isLate = function (t) { if (t && t.kind === 'module') return !!t.late; return !!(t && t.state === 'todo' && t.dueISO && t.dueISO < D.now && D.isOpen(t.id)); };
  /* the order Today and Tasks work through: what blocks pay, then overdue, then due today, then by date; undated after that,
     and anything that can't be started yet (December inputs open on 1 Dec) last. Payroll blockers keep their seed order. */
  D.focusRank = function (t) {
    if (t.opens && t.opens > D.today) return 5;
    if (t.blocks && t.state === 'todo' && D.isOpen(t.id)) return 0;
    if (D.isLate(t) || t.late) return 1;
    var day = t.dueISO ? t.dueISO.slice(0, 10) : '';
    return day === D.today ? 2 : day ? 3 : 4;
  };
  /* Tasks is the one list: the payroll tasks above plus what each HR area says needs you. Every area is optional (guarded) and
     counted the way the area itself counts it, so Tasks, Today and each area's "Needs you" number agree.
     A row: { id, kind: 'module', source, title, sub, assignee, related, due, dueISO, late, word, tone, go } */
  D.work = function () {
    var out = [], me = D.me.name, nm = function (id) { var p = D.person[id]; return p ? p.name : id; };
    var row = function (src, key, o) {
      out.push({ id: src.toLowerCase() + ':' + key, kind: 'module', source: src, app: src, state: 'todo', title: o.title, sub: o.sub || '', why: o.sub || '', cta: o.cta || 'Open',
        assignee: !o.who || o.who === me ? 'You' : o.who, related: o.related || '', dueISO: o.due || '', due: o.due ? D.dueLabel(o.due) : 'No date', late: !!o.late,
        word: o.late ? 'Overdue' : o.word || 'To do', tone: o.late ? 'danger' : o.tone || '', go: o.go,
        group: o.late || (o.due && o.due <= D.today) ? 'today' : o.due && o.due <= '2026-11-29' ? 'week' : 'later' });
    };
    if (D.hiring && D.can('hiring')) D.hiring.needs().forEach(function (n, i) {
      var c = D.hiring.cand && D.hiring.cand[n.cid];
      row('Hiring', n.kind + ':' + n.cid + ':' + (n.by || '') + ':' + i, { title: n.text, sub: n.sub, word: n.word, tone: n.tone, late: n.late > 0, due: n.iv && D.hiring.dueOf ? D.hiring.dueOf(n.iv) : '',
        who: n.by ? nm(n.by) : me, related: c ? c.name : '', go: 'hiring-candidate-' + n.cid, cta: 'Open candidate' });
    });
    if (D.att && D.can('attendance')) D.att.requests.filter(function (r) { return !r.task && r.status === 'Pending'; }).forEach(function (r) {
      row('Attendance', r.id, { title: 'Review ' + nm(r.person).split(' ')[0] + '’s attendance fix for ' + D.dueLabel(r.date), sub: r.id + ' · ' + r.reason, word: 'Waiting for you', tone: 'warning',
        related: nm(r.person), go: 'attendance-regularisation', cta: 'Review request' });
    });
    if (D.docs && D.can('documents')) D.docs.all().filter(function (it) { var w = it.status === 'Waiting for signature' && D.docs.waitingOn(it); return w && w.name === me; }).forEach(function (it) {
      row('Documents', it.id, { title: 'Sign ' + (it.personName || nm(it.person)) + '’s ' + it.title.charAt(0).toLowerCase() + it.title.slice(1), sub: 'Waiting for your signature since ' + D.dueLabel(it.date), word: 'Waiting on you', tone: 'warning',
        related: it.personName || nm(it.person), go: 'documents-doc-' + it.id, cta: 'Open document' });
    });
    if (D.onboard && D.can('onboarding')) {
      D.onboard.joiners.forEach(function (j) { D.onboard.overdueOf(j).forEach(function (t) {
        row('Onboarding', j.id + ':' + t.id, { title: t.text + ' for ' + j.name, sub: (t.owner === me ? 'Your task' : 'Owned by ' + t.owner) + ' in ' + j.name.split(' ')[0] + '’s onboarding plan. ' + (j.start <= D.today ? 'Joined ' : 'Joins ') + D.dueLabel(j.start) + '.', late: true, due: t.due, who: t.owner, related: j.name, go: 'onboarding-plan-' + j.id, cta: 'Open plan' });
      }); });
      D.onboard.exits.forEach(function (x) { D.onboard.overdueOf(x).forEach(function (t) {
        row('Onboarding', 'exit:' + (x.person || x.id) + ':' + t.id, { title: t.text + ' for ' + (x.name || nm(x.person)), sub: (t.owner === me ? 'Your task' : 'Owned by ' + t.owner) + ' in the offboarding plan.', late: true, due: t.due, who: t.owner, related: x.name || nm(x.person), go: 'onboarding-exit-' + (x.person || x.id), cta: 'Open exit' });
      }); });
    }
    if (D.perf && D.can('performance')) {
      var P = D.perf, late = P.list().filter(function (r) { return P.inCycle(r) && r.self.state !== 'submitted' && D.today > P.cycle.selfDue; });
      if (late.length) row('Performance', 'self-late', { title: late.length + (late.length === 1 ? ' self review is overdue' : ' self reviews are overdue'), sub: late.map(function (r) { return nm(r.person); }).join(', '), late: true, due: P.cycle.selfDue, related: 'Review cycle', go: 'performance-reviews', cta: 'Open reviews' });
      P.toRemind().forEach(function (g) {
        row('Performance', 'open:' + g.manager.id, { title: g.manager.name + ': ' + g.reviews.length + (g.reviews.length === 1 ? ' manager review open' : ' manager reviews open'), sub: g.reviews.map(function (r) { return nm(r.person); }).join(', '),
          word: g.reminded ? 'Reminded' : 'Open', tone: g.reminded ? 'info' : 'warning', due: P.cycle.managerDue, who: g.manager.name, related: 'Review cycle', go: 'performance-reviews', cta: 'Open reviews' });
      });
      P.list().filter(function (r) { return P.inCycle(r) && r.mgr.state === 'sentback'; }).forEach(function (r) {
        row('Performance', 'back:' + r.person, { title: nm(r.person) + '’s review was sent back', sub: 'Waiting on ' + nm(r.managerId), word: 'Sent back', tone: 'warning', who: nm(r.managerId), related: nm(r.person), go: 'performance-review-' + r.person, cta: 'Open review' });
      });
    }
    return out;
  };
  /* every open item, payroll tasks first in focus order: what Tasks lists and what Today counts */
  D.openWork = function () { return D.byFocus(D.tasks.filter(function (t) { return t.state === 'todo' && D.isOpen(t.id); }).concat(D.work())); };
  /* what the signed-in person has to do themselves: Today's focus and count, and the phone To do list. Work that waits on
     someone else stays in the Tasks table (Open tasks), where HR follows it. */
  D.myWork = function () { return D.openWork().filter(function (t) { return (t.assignee || t.owner || 'You') === 'You'; }); };
  D.byFocus = function (list) {
    return list.map(function (t, i) { return [D.focusRank(t), t.blocks ? '' : t.dueISO || '', i, t]; })
      .sort(function (a, b) { return a[0] - b[0] || (a[1] < b[1] ? -1 : a[1] > b[1] ? 1 : 0) || a[2] - b[2]; }).map(function (x) { return x[3]; });
  };
  D.lockRun = function (o) {
    if (D.run.stage !== 'inputs') return { error: 'stage' };
    if (D.blockingTasks().length) return { error: 'blocked' };
    D.run.stage = 'locked'; D.run.lockedAt = (o && o.at) || D.clock(); D.run.log.push({ what: 'Locked run v' + D.run.version, at: D.run.lockedAt });
    D.syncRun(); return {};
  };
  D.unlockRun = function (o) {
    if (D.run.stage !== 'locked') return { error: 'stage' };
    if (D.run.approvals[0].done) return { error: 'approved' }; /* withdraw the approval first */
    D.run.stage = 'inputs'; D.run.version++; D.run.log.push({ what: 'Unlocked. Run v' + D.run.version + ' takes changes', at: (o && o.at) || D.clock(), note: o && o.note });
    D.syncRun(); return {};
  };
  /* sign-off as the payroll admin: every attestation must be ticked */
  D.signOff = function (o) {
    o = o || {};
    if (D.run.stage !== 'locked') return { error: 'not-locked' };
    if (D.run.approvals[0].done) return { error: 'done' };
    if (!o.attest || !o.attest.length || o.attest.some(function (x) { return !x; })) return { error: 'attest' };
    var a = D.run.approvals[0]; a.done = true; a.at = o.at || D.clock(); D.run.log.push({ what: 'Approved run v' + D.run.version, at: a.at });
    D.syncRun(); return {};
  };
  D.withdrawApproval = function (o) {
    var a = D.run.approvals[0];
    if (!a.done || D.run.approvals[1].done) return { error: 'stage' };
    a.done = false; a.at = null; D.run.log.push({ what: 'Withdrew approval of run v' + D.run.version, at: (o && o.at) || D.clock() });
    D.syncRun(); return {};
  };
  /* send back: the run returns to inputs with the note; a note is required */
  D.sendBack = function (note, o) {
    note = String(note || '').trim();
    if (!note) return { error: 'note' };
    if (D.run.stage !== 'locked' || D.run.approvals[0].done) return { error: 'stage' };
    return D.unlockRun({ at: o && o.at, note: note });
  };
  /* Finance approves second and releases pay; the user never can */
  D.canApproveAs = function (role) { return role === 'Payroll admin'; };
  /* where the run is, in one word: inputs | locked | hr (you approved, Finance not yet) | approved | released | paid | published */
  D.runPhase = function () {
    var R = D.run, s = R.stage;
    if (s === 'inputs') return 'inputs';
    if (s === 'locked') return R.approvals[1].done ? 'approved' : R.approvals[0].done ? 'hr' : 'locked';
    return s;
  };
  /* every sentence a screen says about the run comes from here, so Today, Tasks and Payroll never disagree */
  D.runWords = function () {
    var R = D.run, ph = D.runPhase(), n = D.blockingTasks().length, fin = R.approvals[1].name, role = R.approvals[1].role, pay = R.paydayLabel;
    var W = {
      inputs: { head: n ? n + (n === 1 ? ' person needs' : ' people need') + ' a decision before payday' : 'Nothing blocks the run. Lock it next',
        title: 'Nothing blocks the run', next: 'Every decision is made. Lock the run next.', who: 'You approve, then ' + fin + ', ' + role, status: 'provisional' },
      locked: { head: 'Run locked. Sign it off next', title: 'The run is locked', next: 'The run is locked. Sign it off next.', who: 'You approve, then ' + fin + ', ' + role, status: 'locked' },
      hr: { head: 'Waiting on ' + fin + ' to approve', title: 'Waiting on ' + fin, next: 'You approved the run. ' + fin + ' approves next and releases pay.', who: 'You approved. Waiting on ' + fin + ', ' + role, status: 'approved by you' },
      approved: { head: 'Approved by you and ' + fin + '. Pay is released next', title: 'The run is approved', next: 'You and ' + fin + ' approved the run. ' + fin + ' releases pay next.', who: 'Approved by you and ' + fin + ', ' + role, status: 'approved' },
      released: { head: 'Pay is released. It reaches accounts on ' + pay, title: 'Pay is released', next: 'Pay is released to the bank and reaches accounts on ' + pay + '.', who: 'Approved by you and ' + fin + ', ' + role, status: 'released' },
      paid: { head: 'Everyone is paid. Payslips go out next', title: 'Everyone is paid', next: 'Pay reached every account. Payslips go out next.', who: 'Approved by you and ' + fin + ', ' + role, status: 'paid' },
      published: { head: 'Payslips are out. ' + R.name + ' is done', title: R.name + ' is done', next: 'Pay is in every account and payslips are out.', who: 'Approved by you and ' + fin + ', ' + role, status: 'published' }
    }[ph] || {};
    W.phase = ph;
    var at = ['inputs', 'locked', 'hr', 'approved', 'released', 'paid', 'published'].indexOf(ph);
    W.payline = (at < 5 ? 'Payroll goes out ' : 'Paid on ') + pay;
    /* an agenda item about the run, worded for where the run is now */
    W.agenda = function (a) {
      if (!a || a.go !== 'payroll') return a ? a.title : '';
      if (a.title === 'Approve the run') return at < 2 ? 'Approve the run' : at === 2 ? fin + ' approves the run' : 'Run approved';
      if (a.title === 'Payroll goes out') return at < 4 ? 'Payroll goes out' : at === 4 ? 'Pay released, reaches accounts' : 'Pay reached accounts';
      if (a.title === 'Payslips go out') return at < 6 ? 'Payslips go out' : 'Payslips sent';
      return a.title;
    };
    return W;
  };
  D.syncRun = function () {
    var R = D.run, n = D.blockingTasks().length, a0 = R.approvals[0], a1 = R.approvals[1];
    Object.keys(D.resolved).forEach(function (k) { delete D.resolved[k]; });
    Object.keys(D.decisions).forEach(function (k) { if (!D.isOpen(k)) D.resolved[k] = true; });
    R.approvalsDone = (a0.done ? 1 : 0) + (a1.done ? 1 : 0);
    R.status = D.runWords().status;
    a0.state = a0.done ? 'Approved ' + String(a0.at).split(', ').pop() : R.stage === 'locked' ? 'Waiting on you' : n ? 'After ' + n + (n === 1 ? ' decision' : ' decisions') : 'Lock the run first';
    a1.state = a1.done ? 'Approved' : a0.done ? 'Waiting on Rohit' : 'Opens after you';
    var ans = D.chat.answers['Who still needs to approve?'];
    if (ans) ans.text = a1.done ? 'Nobody. You and Rohit Sen in Finance approved run v' + R.version + '.' : a0.done ? 'You approved run v' + R.version + '. Rohit Sen in Finance approves next and releases pay.' :'You first, then Rohit Sen in Finance. Nothing is approved yet' + (n ? ', and ' + n + (n === 1 ? ' person still needs' : ' people still need') + ' a decision.' : '. Lock the run, then sign off.');
  };
  D.syncRun();
  /* Pay for one person and month. Simplified, illustrative maths: verify before use. */
  var MON3 = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  var OLD_GROSS = { pooja: 110000, divya: 90000 }; /* salary revisions effective 1 Nov 2026 */
  var ONE_OFF = { '2026-10': { neha: 10000, aman: 10000 } }, ONE_OFF_WHY = { '2026-10': 'Diwali bonus in October' };
  var LOP = { '2026-11': { tanvi: 2 } };
  D.payOf = function (p, ym) {
    ym = ym || '2026-11';
    var y = +ym.slice(0, 4), m = +ym.slice(5, 7), days = new Date(y, m, 0).getDate();
    if (!p.start || p.start > ym + '-' + pad(days, 2)) return null;
    var s = p.salary, reasons = [], paidDays = days;
    if (OLD_GROSS[p.id]) {
      if (ym < '2026-11') { var og = OLD_GROSS[p.id]; s = { basic: Math.round(og * 0.6), hra: Math.round(og * 0.3) }; s.special = og - s.basic - s.hra; }
      else if (ym === '2026-11') reasons.push('Salary revision from 1 Nov');
    }
    if (p.start.slice(0, 7) === ym) { paidDays = days - +p.start.slice(8, 10) + 1; reasons.push('Part month: joined ' + +p.start.slice(8, 10) + ' ' + MON3[m - 1]); }
    var lop = (LOP[ym] || {})[p.id]; if (lop) { paidDays -= lop; reasons.push('Loss of pay, ' + lop + ' days'); }
    var full = s.basic + s.hra + s.special, k = paidDays / days;
    if (!full || paidDays <= 0) return null;
    var basic = Math.round(s.basic * k), bonus = (ONE_OFF[ym] || {})[p.id] || 0;
    if (bonus) reasons.push(ONE_OFF_WHY[ym]);
    var hra = Math.round(s.hra * k), special = Math.round(s.special * k), gross = basic + hra + special + bonus;
    var lines = [{ c: 'EPF', amt: Math.round(basic * 0.12) }];
    var esi = full <= 21000; /* ESI and TDS band use the full monthly salary */
    if (esi) lines.push({ c: 'ESI', amt: Math.ceil(gross * 0.0075) });
    lines.push({ c: 'PT', amt: 200 });
    lines.push({ c: 'TDS', amt: Math.round(gross * (full < 60000 ? 44 : 100) / 1000) });
    var ded = lines.reduce(function (a, l) { return a + l.amt; }, 0);
    /* er: employer contributions, not taken from pay. PF employer share is one 12% figure (no pension split). */
    return { month: ym, days: days, paidDays: paidDays, basic: basic, hra: hra, special: special, bonus: bonus, gross: gross, lines: lines, ded: ded, net: gross - ded, reasons: reasons,
      er: { epf: Math.round(basic * 0.12), esi: esi ? Math.ceil(gross * 0.0325) : 0 } };
  };
  D.deductionsOf = function (p, ym) { var s = D.payOf(p, ym); return s ? s.lines : []; };
  D.payTotals = function (ym) {
    var t = { people: 0, gross: 0, ded: 0, net: 0 };
    D.people.forEach(function (p) { var s = D.payOf(p, ym); if (!s) return; t.people++; t.gross += s.gross; t.ded += s.ded; t.net += s.net; });
    return t;
  };
  D.payDiffs = function (fromYm, toYm) {
    var out = [];
    D.people.forEach(function (p) {
      var a = D.payOf(p, fromYm), b = D.payOf(p, toYm); if (!a || !b || a.net === b.net) return;
      out.push({ p: p, from: a.net, to: b.net, diff: b.net - a.net, pct: Math.round((b.net - a.net) / a.net * 1000) / 10, reason: (b.reasons.length ? b.reasons : a.reasons).join('; ') });
    });
    return out.sort(function (x, y) { return Math.abs(y.diff) - Math.abs(x.diff); });
  };
  var fmtInr = function (n) { return '₹' + new Intl.NumberFormat('en-IN').format(n); };

  /* ---------- profile: India fields, compensation, documents, notes, balances ----------
     Derived fields are worked out again by recompute(), so they stay right for people added
     at runtime and after start, department or office edits. Simplified: verify before use. */
  var grossOf = function (s) { return s.basic + s.hra + s.special; };
  var CC = { Engineering: 'CC-110 Engineering', Design: 'CC-120 Design', Support: 'CC-210 Support', Sales: 'CC-310 Sales', Operations: 'CC-320 Operations', Finance: 'CC-410 Finance', People: 'CC-420 People', Leadership: 'CC-400 Leadership' };
  var addMonths = function (isoD, k) {
    var y = +isoD.slice(0, 4), m = +isoD.slice(5, 7) - 1 + k, d = +isoD.slice(8, 10), Y = y + Math.floor(m / 12), M = m % 12;
    return Y + '-' + pad(M + 1, 2) + '-' + pad(Math.min(d, new Date(Y, M + 1, 0).getDate()), 2);
  };
  var addDays = function (isoD, k) { var d = new Date(+isoD.slice(0, 4), +isoD.slice(5, 7) - 1, +isoD.slice(8, 10) + k); return d.getFullYear() + '-' + pad(d.getMonth() + 1, 2) + '-' + pad(d.getDate(), 2); };
  function deriveProfile(p, n) {
    var g = grossOf(p.salary);
    p.grade = !g ? 'Not set' : g < 30000 ? 'L1' : g < 50000 ? 'L2' : g < 80000 ? 'L3' : g < 120000 ? 'L4' : g < 180000 ? 'L5' : 'L6';
    p.costCentre = CC[p.department] || 'CC-000 Unassigned';
    p.probationEnd = p.start ? addMonths(p.start, 6) : '';
    p.noticePeriod = p.probationEnd && D.today < p.probationEnd ? '15 days' : '60 days';
    p.ptState = p.office === 'Pune' ? 'Maharashtra' : 'Karnataka';
    /* invented once, then kept (edits stick) */
    if (!p.pfNumber) p.pfNumber = (p.office === 'Pune' ? 'MH/PUN' : 'KN/BNG') + '/•••••/' + pad(n * 5279 % 10000, 4);
    if (!p.aadhaar) p.aadhaar = 'XXXX XXXX ' + pad((n * 7307 + 1234) % 10000, 4);
    if (!p.maritalStatus) p.maritalStatus = ['Single', 'Married', 'Married', 'Single', 'Prefer not to say'][n % 5];
    if (!p.bloodGroup) p.bloodGroup = ['O+', 'B+', 'A+', 'AB+', 'O-', 'B-', 'A-'][n % 7];
    p.counts = p.counts || {}; p.counts.documents = D.documentsOf(p).length; p.counts.notes = D.notesOf(p).length;
  }
  D.ctcOf = function (p) { var s = p.salary; return 12 * (grossOf(s) + Math.round(s.basic * 0.12)); };
  D.salaryHistory = function (p) {
    var now = grossOf(p.salary), old = OLD_GROSS[p.id], out = [{ date: p.start, gross: old || now, pct: null, reason: 'Joined' }];
    if (old) out.push({ date: '2026-11-01', gross: now, pct: Math.round((now - old) / old * 1000) / 10, reason: 'Salary revision' });
    return out;
  };
  D.documentsOf = function (p) {
    var cap = function (d) { return d > D.today ? D.today : d; }, NS = function (title, category) { return { title: title, category: category, date: null, status: 'Not submitted' }; };
    if (p.pan === 'Not added' || !p.start) /* added at runtime: nothing is on file yet */
      return [{ title: 'Offer letter', category: 'Contract', date: D.today, status: 'Waiting for signature' }, { title: 'Appointment letter', category: 'Contract', date: D.today, status: 'Waiting for signature' },
        NS('PF nomination', 'Payroll'), NS('Aadhaar (masked)', 'Identity'), NS('Bank proof', 'Payroll'), NS('Form 124 (earlier 12BB)', 'Tax')];
    var started = p.start <= D.today, pf = addDays(p.start, 7);
    var docs = [
      { title: 'Offer letter', category: 'Contract', date: cap(addDays(p.start, -21)), status: 'Signed' },
      { title: 'Appointment letter', category: 'Contract', date: cap(p.start), status: started ? 'Signed' : 'Waiting for signature' },
      { title: 'PF nomination', category: 'Payroll', date: cap(pf), status: pf <= D.today ? 'Signed' : 'Waiting for signature' },
      started ? { title: 'Aadhaar (masked)', category: 'Identity', date: p.start, status: 'Verified' } : NS('Aadhaar (masked)', 'Identity'),
      p.id === 'kavya' ? { title: 'Bank proof', category: 'Payroll', date: '2026-11-17', status: 'Needs check' } : started ? { title: 'Bank proof', category: 'Payroll', date: p.start, status: 'Verified' } : NS('Bank proof', 'Payroll'),
      p.id === 'harsh' || !started ? NS('Form 124 (earlier 12BB)', 'Tax') : { title: 'Form 124 (earlier 12BB)', category: 'Tax', date: p.start > '2026-04-01' ? p.start : '2026-04-01', status: 'Verified' } /* declared for FY 2026-27 */
    ];
    if (p.start < '2026-04-01') docs.push({ title: 'TDS certificate FY 2025-26 · Form 16', category: 'Tax', date: '2026-06-15', status: 'Signed', note: 'From tax year 2026-27 this is Form 130' });
    return docs;
  };
  /* Change a request's status; Aarav's own balance (D.timeoff.mine) moves with it. */
  D.setRequestStatus = function (id, status) {
    var r = D.timeoff.requests.filter(function (x) { return x.id === id; })[0], m = r && r.person === 'aarav' && D.timeoff.mine[r.type];
    if (!r) return null;
    if (m && r.status === 'Pending') m.pending -= r.days;
    if (m && status === 'Approved') { if (r.start > D.today) m.future += r.days; else m.used += r.days; }
    r.status = status; D.recompute(); return r;
  };
  D.notesOf = function (p) { return p.notes || []; };
  D.balancesOf = function (p) {
    var out = {}, ym = D.today.slice(0, 7), from = p.start && p.start.slice(0, 4) === '2026' ? +p.start.slice(5, 7) : 1;
    var months = !p.start || p.start > D.today ? 0 : p.start < '2026' ? +ym.slice(5) : +ym.slice(5) - from + 1, n = D.people.indexOf(p);
    ['casual', 'sick', 'earned', 'compoff'].forEach(function (t) {
      var yearly = D.timeoff.types.filter(function (x) { return x.id === t; })[0].yearly;
      var sum = function (s) { return D.timeoff.requests.filter(function (r) { return r.person === p.id && r.type === t && r.status === s; }).reduce(function (a, r) { return a + r.days; }, 0); };
      var b;
      if (p.id === 'aarav' && D.timeoff.mine[t]) { var m = D.timeoff.mine[t]; b = { yearly: yearly, accrued: m.accrued, used: m.used, pending: m.pending, future: m.future }; }
      else {
        var accrued = Math.round(yearly * months / 12 * 2) / 2, earlier = t === 'casual' || t === 'sick' ? Math.min(n % 4, Math.floor(accrued / 2)) : 0; /* invented earlier leave */
        b = { yearly: yearly, accrued: accrued, used: earlier + sum('Approved'), pending: sum('Pending'), future: 0 };
      }
      b.available = Math.max(0, b.accrued - b.used - b.future - b.pending);
      out[t] = b;
    });
    return out;
  };

  /* ---------- forms: working days, leave rules, phone and job checks (pure, so tests can run them) ---------- */
  var MONS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  var dd = function (k) { var x = String(k).split('-').map(Number); return new Date(x[0], x[1] - 1, x[2]); };
  var di = function (d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1, 2) + '-' + pad(d.getDate(), 2); };
  D.fmtDate = function (k) { if (!k) return ''; var d = dd(String(k).slice(0, 10)); return d.getDate() + ' ' + MONS[d.getMonth()] + ' ' + d.getFullYear(); };
  /* a working day is Monday to Friday and not a public holiday; optional holidays stay working days.
     office (optional): a holiday of one office (Kannada Rajyotsava, Bengaluru) is a working day in the others */
  D.isWorkday = function (k, office) {
    var w = dd(k).getDay(); if (w === 0 || w === 6) return false;
    return !D.holidays.some(function (h) { return h.date === k && !/^Optional/.test(h.note || '') && (!office || !h.offices || h.offices.indexOf(office) > -1); });
  };
  /* days between start and end (inclusive); a half day on the first or last working day counts 0.5 */
  D.workingDays = function (start, end, halfStart, halfEnd, office) {
    if (!start || !end || end < start) return 0;
    var n = 0, d = dd(start), last = dd(end), wd = function (k) { return D.isWorkday(k, office); };
    for (; d <= last; d.setDate(d.getDate() + 1)) if (wd(di(d))) n++;
    if (start === end) { if ((halfStart || halfEnd) && wd(start)) n -= 0.5; return n; } /* one day: one half-day switch */
    if (halfStart && wd(start)) n -= 0.5;
    if (halfEnd && wd(end)) n -= 0.5;
    return n;
  };
  /* the signed-in person (follows the "View as" persona; Aarav by default) */
  var viewerId = function () { var v = D.viewer && D.viewer(); return v ? v.id : 'aarav'; };
  D.myBalance = function (type, pid) { /* what the signed-in person (or pid) can still ask for: accrued - used - approved for later - pending */
    pid = pid || viewerId();
    if (pid !== 'aarav') { var q = D.person[pid], b = q && D.balancesOf(q)[type]; return b ? b.available : 0; }
    var m = D.timeoff.mine[type]; if (!m) return 0; return Math.max(0, m.accrued - m.used - m.future - m.pending);
  };
  D.teamOff = function (start, end, pid) { /* colleagues under the same manager who are away on any of these dates */
    var me = D.person[pid || viewerId()]; if (!me || !start) return [];
    return D.timeoff.requests.filter(function (r) { var q = D.person[r.person]; return q && q.id !== me.id && q.managerId === me.managerId && (r.status === 'Approved' || r.status === 'Pending') && r.start <= (end || start) && r.end >= start; });
  };
  /* everything the Request dialog needs; errors are keyed by field name */
  D.leaveCheck = function (o) {
    var who = o.person || viewerId(), out = { days: 0, available: 0, after: 0, capped: o.type !== 'lop', errors: {}, approver: D.person[who] ? D.person[who].manager : '' };
    var typ = D.timeoff.types.filter(function (t) { return t.id === o.type; })[0], tn = typ ? typ.name : o.type, end = o.end || o.start;
    out.available = D.myBalance(o.type, who);
    if (!o.start) { out.errors.start = 'Choose a start date.'; return out; }
    if (end < o.start) { out.errors.end = 'The end must be on or after the start.'; return out; }
    if (o.start < D.today) out.errors.start = 'Start can’t be in the past. Today is ' + D.fmtDate(D.today) + '.';
    out.days = D.workingDays(o.start, end, o.halfStart, o.halfEnd, D.person[who] && D.person[who].office); /* the person's office holidays */
    out.after = out.available - out.days;
    if (!out.days && !out.errors.start) out.errors.end = 'These dates have no working days. Weekends and holidays are not counted.';
    var clash = D.timeoff.requests.filter(function (r) { return r.person === who && (r.status === 'Approved' || r.status === 'Pending') && r.start <= end && r.end >= o.start; })[0];
    if (clash && !out.errors.start) out.errors.start = 'You already have ' + (D.timeoff.types.filter(function (t) { return t.id === clash.type; })[0] || {}).name.toLowerCase() + ' from ' + D.fmtDate(clash.start) + (clash.end > clash.start ? ' to ' + D.fmtDate(clash.end) : '') + ' (' + clash.status.toLowerCase() + ').';
    if (out.capped && out.days > out.available) out.errors.type = tn + ' has ' + out.available + (out.available === 1 ? ' day' : ' days') + ' available. You asked for ' + out.days + (out.days === 1 ? ' day' : ' days') + '.';
    return out;
  };
  D.phoneProblem = function (s) { /* '' when fine: Indian mobile with or without +91, or international with 8 to 15 digits */
    var c = String(s || '').trim().replace(/[\s().-]/g, '');
    if (!c) return 'Enter a phone number.';
    if (/^(\+91|91|0)?[6-9]\d{9}$/.test(c)) return '';
    if (/^\+[1-9]\d{7,14}$/.test(c) && !/^\+91/.test(c)) return '';
    return 'Enter an Indian mobile number such as +91 98765 43210, or an international number that starts with + and has 8 to 15 digits.';
  };
  D.requestEvent = function (r) { return { type: 'timeoff', date: r.start, end: r.end > r.start ? r.end : undefined, title: D.person[r.person].name, note: 'Time off, ' + r.days + (r.days === 1 ? ' day' : ' days') + (r.status === 'Pending' ? ' · pending' : ''), person: r.person }; };
  D.addRequest = function (r) { D.timeoff.requests.push(r); if (r.person === 'aarav' && D.timeoff.mine[r.type]) D.timeoff.mine[r.type].pending += r.days; D.events.push(D.requestEvent(r)); return r; };
  /* cancel one of my own pending requests; returns a function that puts it back */
  D.cancelRequest = function (id) {
    var r = D.timeoff.requests.filter(function (x) { return x.id === id; })[0]; if (!r) return function () { return { error: 'Nothing to undo.' }; };
    D.setRequestStatus(id, 'Canceled');
    D.events = D.events.filter(function (ev) { return !(ev.type === 'timeoff' && ev.person === r.person && ev.date === r.start); });
    return function () { /* puts it back only if it still fits: no clash with a newer request, enough balance; returns { error } or {} */
      if (r.status !== 'Canceled') return { error: 'This request has changed since. Nothing undone.' };
      var chk = D.leaveCheck({ person: r.person, type: r.type, start: r.start, end: r.end, halfStart: r.halfStart, halfEnd: r.halfEnd }), k = Object.keys(chk.errors)[0];
      if (k) return { error: 'Can’t restore it. ' + chk.errors[k] };
      r.status = 'Pending'; if (r.person === 'aarav' && D.timeoff.mine[r.type]) D.timeoff.mine[r.type].pending += r.days; D.events.push(D.requestEvent(r)); return {}; };
  };
  D.jobLabels = { start: 'Start date', position: 'Position', department: 'Department', location: 'Location', empType: 'Employment type', empStatus: 'Employment status', managerId: 'Manager', division: 'Division' };
  D.jobProblems = function (v) {
    var e = {}, need = { start: 'start date', position: 'position', department: 'department', location: 'location', empType: 'employment type', empStatus: 'employment status' };
    Object.keys(need).forEach(function (k) { if (!String(v[k] == null ? '' : v[k]).trim()) e[k] = 'Enter ' + need[k] + '.'; });
    if (v.start && !/^\d{4}-\d{2}-\d{2}$/.test(v.start)) e.start = 'Enter a valid start date.';
    if (!/^\d{4}-\d{2}-\d{2}$/.test(v.effective || '')) e.effective = 'Enter the date the change takes effect.';
    return e;
  };
  /* While the run is not taking inputs, fields that change who is paid in November or what they are paid can't change. Errors by field. */
  var PAY_KEYS = { start: 1, lastDay: 1, salary: 1, ctc: 1, payMode: 1, ifsc: 1, regime: 1, pf: 1, esi: 1, pt: 1 };
  D.payEditProblems = function (p, v) {
    var e = {}; if (D.run.stage === 'inputs') return e;
    Object.keys(v).forEach(function (k) { if (PAY_KEYS[k] && String(v[k] == null ? '' : v[k]) !== String(p[k] == null ? '' : p[k])) e[k] = 'Run v' + D.run.version + ' is locked. Unlock it on Payroll to change pay for November.'; });
    return e;
  };
  /* Apply a job form. Today or earlier: changes the record now. Later: kept as a scheduled change and the shown values stay. Every change goes to the history log. */
  D.applyJob = function (p, v, who) {
    var shown = function (k, x) { return k === 'managerId' ? (x ? D.person[x].name : 'No manager') : k === 'start' ? D.fmtDate(x) : (x || '—'); };
    var changes = [];
    Object.keys(D.jobLabels).forEach(function (k) { if (v[k] != null && String(v[k]) !== String(p[k] == null ? '' : p[k])) changes.push({ k: k, field: D.jobLabels[k], from: shown(k, p[k]), to: shown(k, v[k]), value: v[k] }); });
    var later = v.effective > D.today;
    if (!changes.length) return { changes: changes, later: later };
    if (later) { (p.scheduled = p.scheduled || []).push({ date: v.effective, changes: changes }); }
    else changes.forEach(function (c) { p[c.k] = c.value; });
    changes.forEach(function (c) { p.history.unshift({ date: D.today, who: who, what: (later ? 'Scheduled for ' + D.fmtDate(v.effective) + ' · ' : '') + c.field + ': ' + c.from + ' → ' + c.to }); });
    return { changes: changes, later: later };
  };

  /* Derive every pay figure from the people list. Call again after any change to people, start dates or salary. */
  D.recompute = function () {
    D.people.forEach(deriveProfile);
    var fnf = D.task['tanvi-fnf'], tv = D.person.tanvi; /* one source: her earned leave balance */
    if (fnf && tv) fnf.records[1].parts[0][0] = D.balancesOf(tv).earned.available + ' days';
    D.people.forEach(function (p) { var s = D.payOf(p); p.pay = s ? s.net : 0; });
    var nov = D.payTotals('2026-11'), oct = D.payTotals('2026-10');
    D.run.people = nov.people; D.run.gross = nov.gross; D.run.ded = nov.ded; D.run.net = nov.net; D.run.prevNet = oct.net;
    D.run.notInRun = D.people.length - nov.people;
    D.run.leaving = D.people.filter(function (p) { return p.lastDay; }).length;
    D.run.netFull = fmtInr(nov.net); D.run.netShort = '₹' + (nov.net / 1e5).toFixed(1) + ' L';
    D.company.people = D.people.length;
    D.company.newJoiners = D.people.filter(function (p) { return p.start.slice(0, 7) === '2026-11'; }).length;
    var joiners = D.people.filter(function (p) { return D.payOf(p) && !D.payOf(p, '2026-10'); });
    D.run.joiners = joiners.length;
    var change = nov.net - oct.net, added = joiners.reduce(function (a, p) { return a + D.payOf(p).net; }, 0), rest = change - added, n = joiners.length;
    var parts = [];
    if (n) parts.push((n === 1 ? 'The new joiner on payroll adds ' : 'The ' + n + ' new joiners on payroll add ') + fmtInr(added));
    if (rest) parts.push((parts.length ? 'other' : 'Other') + ' changes ' + (rest < 0 ? 'take off ' : 'add ') + fmtInr(Math.abs(rest)));
    var text = (change ? 'Net pay is ' + (change < 0 ? 'down ' : 'up ') + fmtInr(Math.abs(change)) + ' from October.' : 'Net pay is the same as October.') + (parts.length ? ' ' + parts.join(', and ') + '.' : '');
    D.chat.answers['What changes from October?'].text = text;
    (D.chat.threads || []).forEach(function (t) { if (t.id === 't2') t.msgs[1].text = text; });
  };
  D.recompute();
  D.sample = { basic: 30000, hra: 15000, special: 5000, epf: 3600, pt: 200, tds: 2200 };

  /* ---------- settings: invented, masked registration IDs (never editable) ---------- */
  D.settings = {
    company: {
      displayName: D.company.name, legalName: 'Meridian India Private Limited',
      ids: [['Company PAN', 'AAB••••41K'], ['TAN', 'BLR••••38E'], ['PF establishment code', 'KN/BNG/••••••/000'], ['ESIC employer code', '53••••••••••01'],
        ['PT registration, Karnataka', 'PTKA••••7712'], ['PT registration, Maharashtra', 'PTMH••••2045']],
      offices: [{ key: 'blr', city: 'Bengaluru', address: '4th floor, 12 Residency Road, Bengaluru 560025' }, { key: 'pune', city: 'Pune', address: 'Plot 8, Baner Road, Pune 411045' }]
    },
    payroll: { cycle: 'Monthly', payday: '25th', cutoff: 21 },
    paydays: ['25th', '28th', 'Last working day'],
    notifications: { deadlines: true, approvals: true, leave: true, joinerDocs: false }
  };
  /* Returns errors by field; saves only when there are none. */
  D.saveCompany = function (v) {
    var c = D.settings.company, err = {}, t = {};
    [['displayName', 'display name'], ['legalName', 'legal name']].concat(c.offices.map(function (o) { return [o.key, o.city + ' office address']; })).forEach(function (f) {
      t[f[0]] = String(v[f[0]] || '').trim(); if (!t[f[0]]) err[f[0]] = 'Enter ' + f[1] + '.'; });
    if (Object.keys(err).length) return err;
    c.displayName = D.company.name = t.displayName; c.legalName = t.legalName;
    D.tasks.forEach(function (x) { if (x.ofCompany) x.related = t.displayName; });
    D.events.forEach(function (e) { if (e.type === 'anniversary') e.note = annNote(e.years); });
    c.offices.forEach(function (o) { o.address = t[o.key]; });
    return err;
  };
  D.savePayroll = function (v) {
    var err = {}, cut = String(v.cutoff).trim();
    if (D.settings.paydays.indexOf(v.payday) < 0) err.payday = 'Choose a payday from the list.';
    if (!/^\d+$/.test(cut) || +cut < 1 || +cut > 28) err.cutoff = 'Enter a whole number from 1 to 28.';
    if (!Object.keys(err).length) { D.settings.payroll.payday = v.payday; D.settings.payroll.cutoff = +cut; }
    return err;
  };
})();

/* ---------- Ask Naya: intents and answers (added 3 Dec 2026) ----------
   D.chat.match(q) -> { intent, person } on loose keywords; D.chat.reply(q) -> { intent, reading, text, sources [{ label, go }],
   follow [questions], card } with every figure read from NayaData when asked. Naya reads and drafts: a card only changes
   records when a person confirms it, through D.chat.commit (the same D.decide the task page uses) and D.chat.undo.
   Source "go" is an app route, optionally with a tab: 'task-kavya', 'person-kavya', 'payroll/runs', 'reports/salary', 'timeoff/requests'. */
(function () {
  var D = window.NayaData, C = D.chat;
  var inr = function (n) { return '₹' + new Intl.NumberFormat('en-IN').format(Math.round(n)); };
  var WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], MO = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  var dd = function (k) { var x = String(k).split('-').map(Number); return new Date(x[0], x[1] - 1, x[2]); };
  var day = function (k) { var d = dd(k); return WD[d.getDay()] + ' ' + d.getDate() + ' ' + MO[d.getMonth()]; };
  var span = function (a, b) { return !b || b === a ? day(a) : day(a) + ' to ' + day(b); };
  var plural = function (n, one, many) { return n + ' ' + (n === 1 ? one : (many || one + 's')); };
  var first = function (p) { return p.first || p.name.split(' ')[0]; };
  var poss = function (s) { return s + '’s'; };
  var typeName = function (id) { var t = D.timeoff.types.filter(function (x) { return x.id === id; })[0]; return t ? t.name.toLowerCase() : id; };
  var open = function (t) { return t.state === 'todo' && D.isOpen(t.id); };
  var taskOf = function (p) { return D.tasks.filter(function (t) { return t.person === p.id && open(t); })[0] || null; };
  var heldTask = function (p) { return D.tasks.filter(function (t) { var d = D.decisions[t.id]; return t.person === p.id && d && d.choice === 'hold'; })[0] || null; };
  var record = function (t, i) { return t.records && t.records[i] ? t.records[i].parts.map(function (x) { return x[0]; }).join('') : ''; };
  var nextStep = function () { var R = D.run; return R.stage === 'inputs' ? 'Lock the run on Payroll next.' : !R.approvals[0].done ? 'The run is locked. Sign it off next.' : 'You signed off. Rohit Sen in Finance approves next and releases pay.'; };
  var T = function (t) { return { label: t.title, go: 'task-' + t.id }; };
  var P = function (p) { return { label: poss(first(p)) + ' profile', go: 'person-' + p.id }; };

  /* who a question is about: a full name first, then a first name (possessives and punctuation ignored) */
  function findPerson(q) {
    var s = ' ' + String(q || '').toLowerCase().replace(/['’]s\b/g, '').replace(/[^a-z\s-]/g, ' ').replace(/\s+/g, ' ') + ' ', hit = null;
    D.people.some(function (p) { if (s.indexOf(' ' + p.name.toLowerCase() + ' ') > -1) hit = p; return !!hit; });
    if (!hit) D.people.some(function (p) { if (s.indexOf(' ' + first(p).toLowerCase() + ' ') > -1) hit = p; return !!hit; });
    /* a possessive typed without the apostrophe: "kavyas pay" */
    if (!hit) D.people.some(function (p) { if (s.indexOf(' ' + first(p).toLowerCase() + 's ') > -1) hit = p; return !!hit; });
    return hit;
  }
  C.findPerson = findPerson;
  C.match = function (q) {
    var s = String(q || '').toLowerCase().replace(/’/g, '\''), p = findPerson(s), has = function (re) { return re.test(s); };
    var I = function (intent) { return { intent: intent, person: p ? p.id : null }; };
    if (has(/\b(export|download)\b/)) return I('export');
    /* "don't hold Kavya", "hold off on Kavya": never drafts a hold. Lifting applies only to someone who is held. */
    if (p && has(/\b(don'?t|do not|never|no need to)\b[^.?!]*\bhold\b|\bhold off\b/)) return I(heldTask(p) ? 'pay' : 'nohold');
    if (p && has(/\bhold\b/) && !has(/\b(release|lift|remove|unhold|undo)\b/)) return I('hold');
    if (p && has(/as usual|as present|\bpay (him|her|them)\b|\b(release|lift|remove)\b.*\bhold\b|\bunhold\b|go ahead and pay/)) return I('pay');
    if (p && has(/\b(remind|nudge|chase|follow up|ping)\b|\bask \w+ (to|for|about)\b/)) return I('remind');
    if (has(/\b(release|disburse|approve|process|run|send out|sign off)\b.*\b(pay|payroll|run|salary|salaries|bank file)\b|\bpay (everyone|everybody|all|the team)\b/) && !has(/\bwho\b/)) return I('release');
    if (has(/\b(prepare|build|create|start|make|draft|generate)\b.*\b(draft|payroll|run)\b|\bpayroll draft\b/)) return I('draft');
    if (has(/\b(documents?|docs|paperwork|kyc|proofs?|form 124|12bb|owe\w*)\b/) && !has(/\bpayslips?\b/)) return I('docs');
    if (has(/\b(leave|time off|holiday|vacation|away|absent|off this week|off today)\b|\bbalance\b/)) return I(p ? 'balance' : 'leave');
    if (!p && has(/\b(approv\w*|sign.?off)\b/)) return I('approvals');
    if (p && has(/\b(pay|paid|payslip|salary|net|gross|ctc|lower|higher|less|more|deduct\w*|tds|pf|esi|earn\w*)\b/)) return I('payslip');
    if (has(/\b(october|last month|change[sd]?|differ\w*|compare\w*|vs|versus)\b/)) return I('changes');
    if (p && has(/\b(block\w*|why|stuck|problem|issue|wrong|flag\w*|mismatch)\b/)) return I('why');
    if (has(/\bblock\w*|\bneeds? me\b|\bneed my\b|\bto.?do\b|\bopen items?\b|\bpending\b|\bstuck\b|\bwhat'?s (left|next)\b|\bdue\b|\burgent\b|\btoday\b|\bmy tasks\b/)) return I('blockers');
    return I('unknown');
  };

  var R = {};
  R.blockers = function () {
    var b = D.blockingTasks(), c = D.counts(), other = c.todo - b.length;
    var more = other ? '\n\nYou also have ' + plural(other, 'other open task') + ' that ' + (other === 1 ? 'doesn’t' : 'don’t') + ' block the run.' : '';
    if (!b.length) return { reading: 'Reading ' + plural(c.todo, 'open task') + ' and the November run', text: 'Nothing blocks the November run. ' + nextStep() + more, sources: [{ label: 'November run', go: 'payroll' }], follow: ['Who still needs to approve?', 'What changes from October?'] };
    var lines = b.map(function (t) { var p = D.person[t.person], d = D.decisionOf(t.id); return p.name + ', due ' + t.due + (d ? ' (' + d.status.toLowerCase() + ')' : '') + '. ' + t.why + (t.risk ? ' ' + t.risk : ''); });
    var p0 = D.person[b[0].person];
    return { reading: 'Reading ' + plural(c.todo, 'open task') + ' and the November run', tag: 'payroll',
      text: plural(b.length, 'person needs', 'people need') + ' a decision before you can lock the run. Pay goes out ' + D.run.paydayLabel + '.\n\n' + lines.join('\n\n') + more,
      sources: b.map(T).concat([{ label: 'November run', go: 'payroll' }]), follow: ['Why is ' + first(p0) + ' blocked?', 'Prepare the payroll draft'] };
  };
  R.why = function (p) {
    var t = taskOf(p);
    if (!t) return R.payslip(p);
    var d = D.decisionOf(t.id), recs = (t.records || []).map(function (r, i) { return r.label + ': ' + record(t, i); }).join('. ');
    var opts = D.optionsOf(t.id), follow = [];
    if (REMIND_Q[t.id]) follow.push(REMIND_Q[t.id]);
    if (opts.some(function (o) { return o.id === 'hold'; })) follow.push('Hold ' + poss(first(p)) + ' pay');
    if (opts.some(function (o) { return o.id === 'pay' || o.id === 'present'; })) follow.push('Pay ' + first(p) + ' as usual');
    follow.push('Show ' + poss(first(p)) + ' payslip');
    return { reading: 'Reading ' + poss(p.name) + ' records and ' + t.source.charAt(0).toLowerCase() + t.source.slice(1), tag: 'payroll',
      text: p.name + ': ' + t.why.charAt(0).toLowerCase() + t.why.slice(1) + (recs ? ' ' + recs + '.' : '') + '\n\n' + t.reason + (t.risk ? ' ' + t.risk : '') + (d ? '\n\nSo far: ' + d.status.toLowerCase() + ', decided by ' + d.by + ', ' + d.at + '.' : ''),
      sources: [T(t), P(p), { label: t.source, go: 'person-' + p.id }], follow: follow.slice(0, 3) };
  };
  R.changes = function () {
    var nov = D.payTotals('2026-11'), oct = D.payTotals('2026-10'), dg = nov.gross - oct.gross, dp = nov.people - oct.people;
    var big = D.payDiffs('2026-10', '2026-11').slice(0, 3), base = (C.answers['What changes from October?'] || {}).text || '';
    return { reading: 'Reading October and November payroll, ' + (oct.people + nov.people) + ' payslips', tag: 'payroll',
      text: base + '\n\nNovember net pay is ' + inr(nov.net) + ' for ' + nov.people + ' people, against ' + inr(oct.net) + ' for ' + oct.people + ' in October. Gross pay is ' + (dg < 0 ? 'down ' : 'up ') + inr(Math.abs(dg)) + ', and ' + (dp ? plural(Math.abs(dp), 'more person is', 'more people are').replace('more', dp > 0 ? 'more' : 'fewer') + ' on payroll.' : 'the same number of people are on payroll.') +
        (big.length ? '\n\nBiggest changes for people paid in both months: ' + big.map(function (x) { return x.p.name + ' ' + (x.diff < 0 ? 'down ' : 'up ') + inr(Math.abs(x.diff)) + (x.reason ? ' (' + x.reason + ')' : ''); }).join(', ') + '.' : ''),
      sources: [{ label: 'Payroll runs, October and November', go: 'payroll/runs' }, { label: 'Salary register', go: 'reports/salary' }, { label: 'Joiners and leavers', go: 'reports/moves' }],
      follow: big.length ? ['Why is ' + poss(first(big[0].p)) + ' net pay different?', 'What blocks the run?'] : ['What blocks the run?'] };
  };
  R.payslip = function (p) {
    var s = D.payOf(p), o = D.payOf(p, '2026-10'), t = taskOf(p), stw = D.payStatusOf(p, D.notReadyIds()), f = first(p), text;
    if (!s) text = p.name + ' is not paid in November' + (p.start && p.start > '2026-11-30' ? '. ' + f + ' starts on ' + day(p.start) + '.' : '. There is no salary on record for this month.');
    else {
      var d = o ? s.net - o.net : 0;
      text = poss(p.name) + ' November net pay is ' + inr(s.net) + ': gross ' + inr(s.gross) + ' less ' + inr(s.ded) + ' in deductions (' + s.lines.map(function (l) { return l.c + ' ' + inr(l.amt); }).join(', ') + ').' + (s.reasons.length ? ' ' + s.reasons.join('. ') + '.' : '') +
        '\n\n' + (!o ? f + ' was not paid in October.' : !d ? 'That is the same as October.' : 'That is ' + inr(Math.abs(d)) + (d < 0 ? ' less' : ' more') + ' than in October, when ' + f + ' was paid ' + inr(o.net) + '. Reason: ' + ((s.reasons.length ? s.reasons : o.reasons).join('; ') || 'deductions changed') + '.') +
        '\n\nPay status: ' + stw + '.' + (t && t.blocks ? ' This payslip stays a draft until someone decides: ' + t.title + ', due ' + t.due + '.' : '');
    }
    var src = [P(p), { label: 'November payslips', go: 'payroll/payslips' }]; if (t) src.push(T(t));
    return { reading: 'Reading ' + poss(p.name) + ' payslips for October and November', tag: 'payroll', text: text, sources: src, follow: t && t.blocks ? ['Why is ' + f + ' blocked?', 'What is ' + poss(f) + ' leave balance?'] : ['What is ' + poss(f) + ' leave balance?'] };
  };
  R.leave = function () {
    var a = D.today, z = (function () { var d = dd(a); d.setDate(d.getDate() + 6); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); })();
    var rs = D.timeoff.requests.filter(function (r) { return (r.status === 'Approved' || r.status === 'Pending') && r.start <= z && r.end >= a && D.person[r.person]; });
    var hol = D.holidays.filter(function (h) { return h.date >= a && h.date <= z; });
    var text = (rs.length ? plural(rs.length, 'person is', 'people are') + ' off this week (' + span(a, z) + ').\n\n' + rs.map(function (r) { return D.person[r.person].name + ', ' + span(r.start, r.end) + ', ' + plural(r.days, 'day') + ' of ' + typeName(r.type) + ', ' + r.status.toLowerCase() + '.'; }).join('\n\n') : 'Nobody has time off booked this week (' + span(a, z) + ').') +
      (hol.length ? '\n\n' + hol.map(function (h) { return day(h.date) + ' is ' + h.title + ' (' + h.note.toLowerCase() + ').'; }).join(' ') : '');
    var n = D.timeoff.requests.length;
    return { reading: 'Reading ' + plural(n, 'leave request') + ' and the holiday calendar', tag: 'people', text: text,
      sources: [{ label: 'Time off requests', go: 'timeoff/requests' }, { label: 'Calendar, this week', go: 'calendar' }],
      follow: rs.length ? ['What is ' + poss(first(D.person[rs[0].person])) + ' leave balance?', 'What blocks the run?'] : ['What blocks the run?'] };
  };
  R.balance = function (p) {
    var b = D.balancesOf(p), f = first(p), keys = ['casual', 'sick', 'earned', 'compoff'];
    var parts = keys.filter(function (k) { return b[k]; }).map(function (k) { return plural(b[k].available, 'day') + ' of ' + typeName(k); });
    var pend = keys.reduce(function (n, k) { return n + (b[k] ? b[k].pending : 0); }, 0);
    var reqs = D.timeoff.requests.filter(function (r) { return r.person === p.id && (r.status === 'Approved' || r.status === 'Pending') && r.end >= D.today; });
    return { reading: 'Reading ' + poss(p.name) + ' leave balances and requests', tag: 'people',
      text: f + ' can take ' + parts.slice(0, -1).join(', ') + ' and ' + parts[parts.length - 1] + '.' + (pend ? ' ' + plural(pend, 'day is', 'days are') + ' waiting for approval.' : '') +
        (reqs.length ? '\n\nBooked: ' + reqs.map(function (r) { return span(r.start, r.end) + ', ' + typeName(r.type) + ', ' + r.status.toLowerCase(); }).join('; ') + '.' : '\n\n' + f + ' has no time off booked from today.'),
      sources: [P(p), { label: 'Time off balances', go: 'timeoff/balances' }], follow: ['Who is on leave this week?', 'Show ' + poss(f) + ' payslip'] };
  };
  R.approvals = function () {
    return { reading: 'Reading the approvals on the November run', tag: 'payroll', text: (C.answers['Who still needs to approve?'] || {}).text + ' Pay goes out ' + D.run.paydayLabel + '.',
      sources: [{ label: 'November run, approvals', go: 'payroll' }], follow: ['What blocks the run?'] };
  };
  /* a reminder: the task's "ask" or "remind" option, drafted as a message the person can edit */
  var DRAFT = {
    kavya: function (t) { return 'Hi Kavya, the name on your bank account (' + record(t, 0) + ') doesn’t match your PAN (' + record(t, 1) + '). Please upload a bank letter or a cancelled cheque with your full name by ' + t.due + ', so you are paid on ' + D.run.paydayLabel + '. Thanks, ' + D.me.name.split(' ')[0]; },
    pooja: function (t) { return 'Hi Rohit, Pooja Nair’s travel claim (' + record(t, 0) + ') is waiting for your approval. If you approve it by ' + t.due + ', it is paid with November pay. Thanks, ' + D.me.name.split(' ')[0]; },
    checkouts: function (t) { var p = D.person[t.person]; return 'Hi Neha, ' + p.name + ' has no check-out on ' + t.records[0].label + ' (' + record(t, 0) + '). Please confirm the hours by ' + t.due + '. Until then ' + first(p) + ' is paid as present. Thanks, ' + D.me.name.split(' ')[0]; },
    form12bb: function (t) { return 'Hi Harsh, we haven’t received your Form 124 (earlier 12BB). Please declare rent and investments by ' + t.due + '. Without it, TDS uses the new regime with no deductions. Thanks, ' + D.me.name.split(' ')[0]; }
  };
  DRAFT['checkouts-sneha'] = function (t) { return 'Hi Neha, Sneha Das was on approved casual leave on Fri 20 Nov but checked in at 09:40 and has no check-out. She says she came in for two hours to hand over a file and left at 11:50. Does her leave day stand? Please reply by ' + t.due + '. Until then she is paid for the day as casual leave. Thanks, ' + D.me.name.split(' ')[0]; };
  var TO = { pooja: 'rohit', checkouts: 'neha', 'checkouts-sneha': 'neha' };
  var REMIND_Q = { kavya: 'Remind Kavya to fix her bank name', pooja: 'Remind Rohit about Pooja’s claim', checkouts: 'Ask Neha about Arjun’s check-out', 'checkouts-sneha': 'Ask Neha about Sneha’s leave day', form12bb: 'Remind Harsh about Form 124' };
  function lockedAnswer(t) { return { reading: 'Reading the November run', tag: 'payroll', text: 'The run is locked, so decisions on ' + t.title.charAt(0).toLowerCase() + t.title.slice(1) + ' can’t change. Unlock the run on Payroll first.', sources: [T(t), { label: 'November run', go: 'payroll' }] }; }
  R.remind = function (p) {
    var t = D.tasks.filter(function (x) { return x.state === 'todo' && D.optionsOf(x.id).some(function (o) { return (o.id === 'ask' || o.id === 'remind') && (x.person === p.id || o.label.indexOf(first(p)) > -1); }); })[0];
    if (!t) return { reading: 'Reading ' + poss(p.name) + ' open items', tag: 'people', text: 'There is no open item for ' + p.name + ' that needs a reminder. ' + poss(first(p)) + ' November pay status is ' + D.payStatusOf(p, D.notReadyIds()).toLowerCase() + '.', sources: [P(p)], follow: ['What blocks the run?'] };
    var o = D.optionsOf(t.id).filter(function (x) { return x.id === 'ask' || x.id === 'remind'; })[0], d = D.decisionOf(t.id), to = D.person[TO[t.id] || t.person] || p, subj = D.person[t.person] || p;
    if (d && d.choice === o.id) return { reading: 'Reading ' + t.title.charAt(0).toLowerCase() + t.title.slice(1), tag: 'payroll', text: 'This reminder already went to ' + to.name + ': ' + d.by + ', ' + d.at + '. ' + t.title + ' is ' + d.status.toLowerCase() + '.', sources: [T(t), P(to)], follow: ['What blocks the run?'] };
    if (D.run.stage !== 'inputs') return lockedAnswer(t);
    var draft = (DRAFT[t.id] || function () { return 'Hi ' + first(to) + ', a reminder about ' + t.title.charAt(0).toLowerCase() + t.title.slice(1) + '. It is due ' + t.due + '. Thanks, ' + D.me.name.split(' ')[0]; })(t);
    var lift = D.liftOf(t.id, o.id); /* the task has a pay decision (a hold, say): sending this replaces it, so it is a pay change */
    var card = { type: 'action', task: t.id, option: o.id, title: 'Send a reminder to ' + to.name, affects: 'Affects ' + poss(subj.name) + ' November pay. ' + (t.risk || ''),
      before: D.taskStatus(t).word, after: first(to) + ' gets the message by email and in Naya', draftLabel: 'Message to ' + to.name, draft: draft,
      sources: [T(t)], confirm: 'Send reminder to ' + first(to), busy: 'Sending…', doneVerb: 'Sent', undoText: 'Undone. The reminder to ' + first(to) + ' was withdrawn.',
      toast: 'Reminder sent to ' + to.name + '. ' + t.title + ' now waits on ' + first(to) + '.' };
    if (lift) {
      card.pay = true; card.need = 'reason'; card.consequence = lift.text; card.after = (lift.hold ? 'Hold lifted. ' : d.status + ' replaced. ') + first(to) + ' gets the message';
      card.reasonLabel = lift.hold ? 'Reason for lifting the hold' : 'Reason for the change'; card.reasonHint = 'Saved with the decision. The earlier decision and its reason stay in the task’s history.';
      card.undoText = 'Undone. ' + d.status + ' again, and the reminder was withdrawn.';
    }
    return { reading: 'Reading ' + t.title.charAt(0).toLowerCase() + t.title.slice(1) + ' and ' + poss(to.name) + ' contact details', tag: 'payroll',
      text: lift ? 'I drafted a reminder to ' + to.name + '. ' + lift.text + ' So it needs your reason. Nothing is sent or changed until you confirm.' : 'I drafted a reminder to ' + to.name + '. Read it and edit it if you need to. Nothing is sent until you confirm.', sources: [T(t), P(to)],
      card: card };
  };
  /* hold or pay: changes pay, so the card needs a reason and shows before and after */
  function payCard(p, want) {
    var t = D.tasks.filter(function (x) { return x.person === p.id && x.blocks && x.state === 'todo'; })[0], f = first(p), s = D.payOf(p), net = s ? s.net : 0, payday = D.run.paydayLabel; /* decided or not: a decision can change until the run is locked */
    if (!t || !t.blocks) return { reading: 'Reading ' + poss(p.name) + ' November pay', tag: 'payroll', text: poss(p.name) + ' November pay is ' + D.payStatusOf(p, D.notReadyIds()).toLowerCase() + ' and has no open decision. Naya only drafts decisions on open payroll items, so there is nothing to ' + (want === 'hold' ? 'hold' : 'release') + ' here.', sources: [P(p), { label: 'November payslips', go: 'payroll/payslips' }], follow: ['Show ' + poss(f) + ' payslip'] };
    var o = D.optionsOf(t.id).filter(function (x) { return want === 'hold' ? x.id === 'hold' : x.id === 'pay' || x.id === 'present'; })[0];
    if (!o) return { reading: 'Reading ' + t.title.charAt(0).toLowerCase() + t.title.slice(1), tag: 'payroll', text: t.title + ' has no ' + (want === 'hold' ? 'hold' : 'pay as usual') + ' choice. The choices are: ' + D.optionsOf(t.id).map(function (x) { return x.label.toLowerCase(); }).join(', or ') + '. Open the task to decide.', sources: [T(t), P(p)], follow: ['Why is ' + f + ' blocked?'] };
    var d = D.decisionOf(t.id);
    if (d && d.choice === o.id) return { reading: 'Reading ' + t.title.charAt(0).toLowerCase() + t.title.slice(1), tag: 'payroll', text: 'Already decided: ' + d.status.toLowerCase() + ', by ' + d.by + ', ' + d.at + '. To change it, open the task.', sources: [T(t)], follow: ['What blocks the run?'] };
    if (D.run.stage !== 'inputs') return lockedAnswer(t);
    var now = d ? d.status : 'Blocked: ' + D.payStatusOf(p, D.notReadyIds()).toLowerCase();
    var hold = want === 'hold';
    return { reading: 'Reading ' + poss(p.name) + ' November payslip and ' + t.title.charAt(0).toLowerCase() + t.title.slice(1), tag: 'payroll',
      text: 'This changes ' + poss(f) + ' pay, so it needs your decision and a reason. ' + poss(p.name) + ' November net pay is ' + inr(net) + '. Check what changes below before you confirm.',
      sources: [T(t), P(p), { label: 'November payslips', go: 'payroll/payslips' }],
      card: { type: 'action', pay: true, need: 'reason', task: t.id, option: o.id, title: hold ? 'Hold ' + poss(p.name) + ' November pay' : 'Pay ' + p.name + o.label.slice(3),
        affects: 'Affects ' + p.name + ', ' + (p.position || p.role) + '. Finance sees the decision and your reason on {run}.', /* {run}: the run version, filled in when the card is shown */
        before: now, after: hold ? '₹0 paid ' + payday + ', ' + inr(net) + ' held' : inr(net) + ' paid ' + payday,
        consequence: (D.liftOf(t.id, o.id) ? D.liftOf(t.id, o.id).text + ' ' : '') + (o.effect || (f + ' is paid ' + inr(net) + ' on ' + payday + '. ' + (o.note || ''))), reasonLabel: hold ? 'Reason for holding pay' : 'Reason for paying as usual',
        reasonHint: 'Saved with the decision. Finance sees it. You can undo until the run is locked.', sources: [T(t)],
        confirm: hold ? 'Confirm hold of ' + poss(f) + ' pay' : 'Confirm ' + f + ' is paid', busy: 'Saving…', doneVerb: hold ? 'Held' : 'Decided',
        undoText: hold ? 'Undone. ' + poss(f) + ' pay is not held.' : 'Undone. ' + poss(f) + ' pay is blocked again.', toast: D.saidOf(t.id, o.id) } };
  }
  R.hold = function (p) { return payCard(p, 'hold'); };
  R.pay = function (p) { return payCard(p, 'pay'); };
  /* "don't hold X" when X is not held: say how X's pay stands, draft nothing */
  R.nohold = function (p) {
    var t = taskOf(p), d = t && D.decisionOf(t.id);
    return { reading: 'Reading ' + poss(p.name) + ' November pay', tag: 'payroll', text: poss(p.name) + ' pay is not on hold, so there is nothing to change. November pay status: ' + D.payStatusOf(p, D.notReadyIds()).toLowerCase() + (d ? ', decided by ' + d.by + ', ' + d.at : '') + '.',
      sources: [P(p)].concat(t ? [T(t)] : []), follow: ['Show ' + poss(first(p)) + ' payslip'] };
  };
  R.release = function () {
    var b = D.blockingTasks(), R0 = D.run, left = b.map(function (t) { return D.person[t.person].name + ': ' + t.title + ', due ' + t.due; });
    if (R0.stage === 'inputs') left.push('Lock run v' + R0.version + ' (you)');
    if (!R0.approvals[0].done) left.push('Sign off run v' + R0.version + ' (you)');
    left.push('Approve and release pay (Rohit Sen, Finance)');
    return { reading: 'Reading the November run and its approvals', tag: 'payroll',
      text: 'I can’t release pay, approve the run or send the bank file. People do that, so every rupee that moves has a name on it. Here is what still has to happen before pay goes out ' + R0.paydayLabel + '.',
      sources: [{ label: 'November run, approvals', go: 'payroll' }].concat(b.map(T)),
      card: { type: 'fail', kind: 'scope', title: 'Naya can’t release pay', what: 'HR (you) resolves the open items, locks the run and signs off. Then Rohit Sen in Finance approves it and releases pay.', notDone: left, open: { label: 'Open Payroll', go: 'payroll' } } };
  };
  R.draft = function () {
    var nov = D.payTotals('2026-11'), b = D.blockingTasks(), leave = D.timeoff.requests.filter(function (r) { return r.status === 'Approved' && r.start.slice(0, 7) === '2026-11'; }).length;
    var exc = D.payDiffs('2026-10', '2026-11').filter(function (x) { return Math.abs(x.pct) > 10; }).length, t = b[0], p = t && D.person[t.person];
    var steps = [{ label: 'Read attendance', note: D.company.people + ' people, 1 to 20 Nov' }, { label: 'Apply leave', note: plural(leave, 'approved request') }, { label: 'Compute pay', note: 'Gross, PF, ESI, PT and TDS for ' + nov.people + ' people' }, { label: 'Flag exceptions', note: 'Changes over 10% from October', doneNote: plural(exc, 'change') + ' over 10% from October' }];
    return { reading: 'Reading attendance, leave and salaries for ' + D.company.people + ' people', tag: 'payroll',
      text: 'I’m preparing the November draft from attendance, leave and salaries. I stop when a person needs to decide, and nothing is saved to the run until you approve it.',
      sources: [{ label: 'Attendance import, 23 Nov', go: 'tasks' }, { label: 'Time off requests', go: 'timeoff/requests' }, { label: 'November run', go: 'payroll' }],
      card: { type: 'run', title: 'Prepare the November payroll draft', meta: 'For ' + D.me.name + ' · nothing changes until a person approves', steps: steps, block: 2,
        wait: t ? { text: p.name + (b.length > 1 ? ' and ' + (b.length - 1) + (b.length === 2 ? ' other person need' : ' other people need') : ' needs') + ' a decision before pay can be computed. ' + t.why + ' Naya carries on once ' + (b.length > 1 ? 'they are' : 'it is') + ' decided.', label: 'Open task: ' + t.title, go: 'task-' + t.id, note: p.name + ' needs a decision', task: t.id } : null,
        doneText: 'Draft ready: ' + nov.people + ' payslips, ' + plural(exc, 'change') + ' over 10% flagged. Nothing changes until a person approves the run.', open: { label: 'Open the November run', go: 'payroll' } } };
  };
  R.export = function () {
    var n = D.payTotals('2026-11').people;
    return { reading: 'Reading ' + n + ' November payslips', tag: 'payroll', text: 'I tried to export all ' + n + ' November payslips as one PDF file.', sources: [{ label: 'November payslips', go: 'payroll/payslips' }],
      card: { type: 'fail', kind: 'retry', title: 'Export of ' + n + ' payslips failed', what: 'The payslip service didn’t answer in time. No file was made and nothing was sent to anyone.', notDone: ['One PDF with ' + n + ' November payslips', 'A download link in Payroll, Payslips'], retryLabel: 'Retry export',
        retryDone: 'Exported ' + n + ' payslips on the second try. The file is in Payroll, Payslips. Nothing was sent to anyone.' } };
  };
  var SUGGEST = ['What blocks the run?', 'What changes from October?', 'Show Kavya’s payslip', 'Who is on leave this week?', 'Who still needs to approve?', 'Prepare the payroll draft', 'Remind Kavya to fix her bank name', 'What is Kavya’s leave balance?'];
  var HINT = { 'What blocks the run?': 'block open task need decide due late problem issue stuck deadline', 'What changes from October?': 'change october month total cost budget spend gross increase decrease trend headcount', 'Show Kavya’s payslip': 'payslip salary pay net bonus deduction tds pf esi tax ctc', 'Who is on leave this week?': 'leave holiday away absent off vacation sick week team attendance', 'Who still needs to approve?': 'approve approval sign finance manager rohit', 'Prepare the payroll draft': 'prepare draft run compute calculate process', 'Remind Kavya to fix her bank name': 'remind message email send bank name ask', 'What is Kavya’s leave balance?': 'balance days left remaining quota policy' };
  C.closest = function (q) {
    var w = String(q || '').toLowerCase().replace(/[^a-z\s]/g, ' ').split(/\s+/).filter(function (x) { return x.length > 2; });
    return SUGGEST.map(function (s, i) { var bag = (s + ' ' + HINT[s]).toLowerCase(); return { s: s, i: i, n: w.filter(function (x) { return bag.indexOf(x) > -1; }).length }; })
      .sort(function (a, b) { return b.n - a.n || a.i - b.i; }).slice(0, 3).map(function (x) { return x.s; });
  };
  /* documents new joiners (or one person) still owe, read from the documents records when that area is loaded, else from each profile */
  R.docs = function (p) {
    var who = p ? [p] : D.people.filter(function (x) { return (x.tags || []).indexOf('new') > -1; });
    var OWED = { 'Not submitted': 'not submitted', 'Needs check': 'needs a check', 'Waiting for signature': 'not signed yet', 'Expired': 'expired' };
    var reqs = D.docs && D.docs.requests ? D.docs.requests() : [], owe = [], done = [], src = [];
    who.forEach(function (x) {
      var list = D.docs && D.docs.ofPerson ? D.docs.ofPerson(x.id) : D.documentsOf ? D.documentsOf(x) : [];
      var bad = list.filter(function (d) { return OWED[d.status]; });
      if (!bad.length) { done.push(x.name); return; }
      owe.push(x.name + ': ' + bad.map(function (d, i) {
        var r = reqs.filter(function (q) { return q.person === x.id && q.status === 'Requested' && q.typeLabel === d.title; })[0];
        return (i ? d.title.charAt(0).toLowerCase() + d.title.slice(1) : d.title) + ' ' + OWED[d.status] + (r ? ' (asked for on ' + D.dueLabel(r.createdAt) + ', due ' + D.dueLabel(r.due) + (r.due < D.today ? ', overdue' : '') + ')' : '');
      }).join('; ') + '.');
      src.push({ label: poss(first(x)) + ' documents', go: 'person-' + x.id });
    });
    var text = !who.length ? 'There are no new joiners right now.' : (owe.length ? owe.join('\n\n') : '') + (done.length ? (owe.length ? '\n\n' : '') + done.join(' and ') + (done.length === 1 ? ' has' : ' have') + ' every document in.' : '');
    if (D.docs && reqs.length) src.push({ label: 'Document requests', go: 'documents-requests' });
    return { reading: 'Reading ' + (p ? poss(first(p)) + ' documents' : 'documents for ' + plural(who.length, 'new joiner')), tag: 'people', text: text, sources: src };
  };
  R.unknown = function (p, q) {
    return { reading: 'Searching payroll, people, tasks and time off', tag: p ? 'people' : 'payroll',
      text: 'I don’t have records for that, so I won’t guess. I can answer from November payroll, open tasks, pay for one person and time off. These are the closest questions I can answer.', sources: [], follow: C.closest(q),
      card: { type: 'fail', kind: 'scope', badge: ['info', 'No records'], title: 'Hand this to Neha Kulkarni (HR)', what: 'Neha can answer questions that Naya has no records for. She gets your question and this chat.', handTo: 'Neha Kulkarni (HR)',
        context: ['Your question: “' + q + '”', 'Asked by ' + D.me.name + ', ' + D.me.role + ', ' + D.clock(), 'Naya searched payroll, people, tasks and time off and found no records', 'A link to this chat'] } };
  };
  C.reply = function (q) {
    var m = C.match(q), p = m.person ? D.person[m.person] : null, a = R[m.intent](p, q);
    a.intent = m.intent; a.person = m.person; a.q = q; a.sources = a.sources || []; a.follow = a.follow || [];
    return a;
  };
  /* a person confirms a card: the same decision path as the task page; returns { error } or { prev } */
  C.commit = function (card, input) {
    input = input || {};
    var r = D.decide(card.task, card.option, { note: String((card.need === 'reason' ? input.reason : input.reason || input.text) || '').trim() }); /* a pay card keeps the typed reason, never the draft */
    if (!r.error) { card.prev = r.prev; card.expected = r.decision; }
    return r;
  };
  /* undoes only the decision this card made: { error: 'changed' } if it has changed since, { error: 'locked' } while the run is locked */
  C.undo = function (card) { var r = D.undoDecision(card.task, card.prev || null, card.expected || null); if (!r.error) { card.prev = null; card.expected = null; } return r; };
  /* the empty state: four prompts that all have scripted answers, about the place chat was opened from */
  C.starters = function (ctx) {
    var id = String(ctx || '').replace(/^(task|person)-/, ''), t = /^task-/.test(ctx || '') ? D.task[id] : null, p = t ? D.person[t.person] : /^person-/.test(ctx || '') ? D.person[id] : null;
    if (p) {
      var f = first(p), tk = taskOf(p), opts = tk ? D.optionsOf(tk.id) : [], list = [];
      if (tk && tk.blocks) list.push('Why is ' + f + ' blocked?');
      list.push('Show ' + poss(f) + ' payslip');
      if (tk && REMIND_Q[tk.id]) list.push(REMIND_Q[tk.id]);
      if (opts.some(function (o) { return o.id === 'hold'; })) list.push('Hold ' + poss(f) + ' pay');
      list.push('What is ' + poss(f) + ' leave balance?', 'Who is on leave this week?', 'What blocks the run?');
      return { title: 'Ask about ' + p.name, sub: t ? 'From the task: ' + t.title + '. Naya reads the records and drafts; you decide.' : 'Naya reads the records and drafts; you decide.', prompts: list.slice(0, 4) };
    }
    return { title: 'Ask about November payroll', sub: 'Naya reads the records and drafts; you decide.', prompts: ['What blocks the run?', 'What changes from October?', 'Who is on leave this week?', 'Prepare the payroll draft'] };
  };

  /* starting threads, in the same message shape as new answers */
  var seq = 0, naya = function (q) { var a = C.reply(q); seq += 1; return { who: 'naya', id: 'seed' + seq, q: q, intent: a.intent, reading: a.reading, text: a.text, sources: a.sources, follow: [], card: null, state: 'done' }; };
  var oct = C.answers['What changes from October?'];
  C.threads = [
    { id: 't1', title: 'Why is Kavya blocked?', when: '09:12', tag: 'payroll', ctx: 'task-kavya', msgs: [{ who: 'me', text: 'Why is Kavya blocked?' }, naya('Why is Kavya blocked?')] },
    { id: 't2', title: 'October vs November', when: 'Fri', tag: 'payroll', msgs: [{ who: 'me', text: 'What changes from October?' }, { who: 'naya', id: 'seed-oct', q: 'What changes from October?', intent: 'changes', reading: 'Reading October and November payroll', text: oct.text, sources: [{ label: 'Payroll runs, October and November', go: 'payroll/runs' }, { label: 'Salary register', go: 'reports/salary' }], follow: [], card: null, state: 'done' }] },
    { id: 't3', title: 'New joiner documents', when: 'Thu', tag: 'people', msgs: [{ who: 'me', text: 'Which new joiners still owe documents?' }, naya('Which new joiners still owe documents?')] }
  ];
})();

/* ---------- "View as": personas for the demo (added 3 Dec 2026) ----------
   D.persona is 'hr' (Aarav Rao, the default: everything as before), 'manager' (Rahul Iyer) or 'employee' (Pooja Nair).
   D.me is the signed-in person and follows the persona, so every action is logged under who took it. History seeded at load
   was written while the persona was HR, and setPersona builds the lazy stores (documents) as HR before it switches.
   D.can(area[, personId]) is the one access check: the shell hides and guards areas with it, the profile gates its tabs,
   and Naya refuses to answer about other people's pay or records outside the HR persona. */
(function () {
  var D = window.NayaData, C = D.chat;
  var LIST = [{ id: 'hr', person: 'aarav', label: 'HR admin' }, { id: 'manager', person: 'rahul', label: 'Manager' }, { id: 'employee', person: 'pooja', label: 'Employee' }];
  var BY = {}; LIST.forEach(function (x) { BY[x.id] = x; });
  var HR_ROLE = D.me.role;
  D.personas = LIST;
  D.persona = 'hr';
  D.me.id = 'aarav';
  D.viewer = function () { return D.person[BY[D.persona].person]; };
  D.personaLabel = function (id) { var x = BY[id || D.persona], p = x && D.person[x.person]; return p ? p.name + ' · ' + x.label : ''; };
  D.setPersona = function (id) {
    if (!BY[id]) return { error: 'unknown' };
    if (D.docs && D.docs.all && D.persona === 'hr') D.docs.all(); /* the documents store is built on first use: build it as HR */
    D.persona = id;
    var v = D.viewer();
    D.me.id = v.id; D.me.name = v.name; D.me.initials = v.name.split(' ').map(function (w) { return w[0]; }).join('').slice(0, 2); D.me.role = id === 'hr' ? HR_ROLE : v.position;
    return { ok: true, persona: id, viewer: v };
  };
  /* what manager and employee may open; every other area (admin areas and areas added later) is HR only */
  var OPEN = { manager: { me: 1, chat: 1, person: 1, settings: 1, 'me.team': 1 }, employee: { me: 1, chat: 1, person: 1, settings: 1 } };
  var PTABS = { self: ['about', 'job', 'timeoff'], report: ['about', 'job', 'timeoff'], directory: ['about'] };
  /* how the signed-in person sees someone's profile: full (HR), self, report (a manager and a direct report) or directory */
  D.profileView = function (pid) {
    var v = D.viewer(), p = D.person[pid];
    if (D.persona === 'hr') return 'full';
    if (p && p.id === v.id) return 'self';
    if (p && D.persona === 'manager' && p.managerId === v.id) return 'report';
    return 'directory';
  };
  D.can = function (area, pid) {
    area = String(area || '');
    if (area === 'me.team') return D.persona === 'manager';
    if (area.indexOf('settings.') === 0) return D.persona === 'hr' || area === 'settings.appearance';
    if (area.indexOf('profile.') === 0) { var view = D.profileView(pid); return view === 'full' || PTABS[view].indexOf(area.slice(8)) > -1; }
    if (D.persona === 'hr') return true;
    return !!OPEN[D.persona][area];
  };
  D.reportsOf = function (pid) { return D.people.filter(function (p) { return p.managerId === (pid || D.viewer().id); }); };

  /* payroll actions belong to HR (and Finance): outside the HR persona they refuse, whatever calls them */
  ['decide', 'undoDecision', 'lockRun', 'unlockRun', 'signOff', 'withdrawApproval', 'sendBack'].forEach(function (k) {
    var f = D[k]; D[k] = function () { if (D.persona !== 'hr') return { error: 'access' }; return f.apply(this, arguments); };
  });
  var canApprove = D.canApproveAs; D.canApproveAs = function (role) { return D.persona === 'hr' && canApprove(role); };

  /* ---------- Naya outside the HR persona: only the person's own records, never anyone else's pay or records ---------- */
  var reply = C.reply, starters = C.starters;
  var inr = function (n) { return '₹' + new Intl.NumberFormat('en-IN').format(Math.round(n)); };
  var MO = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  var WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], M3 = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  var day = function (k) { var x = String(k).split('-').map(Number), d = new Date(x[0], x[1] - 1, x[2]); return WD[d.getDay()] + ' ' + d.getDate() + ' ' + M3[d.getMonth()]; };
  var span = function (a, b) { return !b || b === a ? day(a) : day(a) + ' to ' + day(b); };
  var plural = function (n, one, many) { return n + ' ' + (n === 1 ? one : (many || one + 's')); };
  var first = function (p) { return p.first || p.name.split(' ')[0]; };
  var HR = function () { return D.person.aarav; };
  var MINE = ['Show my payslip', 'What is my leave balance?', 'Who in my team is off this week?', 'Something is wrong with my pay'];
  /* the latest payslip a person can see: November only once the run's payslips are published */
  D.lastPayslipMonth = function () { return D.run.stage === 'published' ? '2026-11' : '2026-10'; };
  function teamOf(v) { return D.persona === 'manager' ? D.reportsOf(v.id) : D.people.filter(function (p) { return p.managerId && p.managerId === v.managerId && p.id !== v.id; }); }
  var A = {};
  A.mypay = function (v) {
    var ym = D.lastPayslipMonth(), s = D.payOf(v, ym), mon = MO[+ym.slice(5) - 1];
    var text = s ? 'Your ' + mon + ' payslip: net pay ' + inr(s.net) + ', from gross ' + inr(s.gross) + ' less ' + inr(s.ded) + ' in deductions (' + s.lines.map(function (l) { return l.c + ' ' + inr(l.amt); }).join(', ') + ').' : 'There is no payslip for you yet.';
    if (ym !== '2026-11') text += '\n\nYour November payslip arrives Thu 26 Nov, once payroll is published. Pay goes out ' + D.run.paydayLabel + '.';
    return { reading: 'Reading your payslips', tag: 'payroll', text: text, sources: [{ label: 'My payslips', go: 'me-pay' }], follow: ['What is my leave balance?', 'Something is wrong with my pay'] };
  };
  A.askhr = function (v, q) {
    var hr = HR();
    return { reading: 'Reading your payslips', tag: 'payroll', text: 'I can’t change pay or say why a figure is wrong. ' + hr.name + ' in HR can check it with you. Hand this over and ' + first(hr) + ' gets your question and this chat.', sources: [{ label: 'My payslips', go: 'me-pay' }],
      card: { type: 'fail', kind: 'scope', badge: ['info', 'For HR'], title: 'Hand this to ' + hr.name + ' (HR)', what: first(hr) + ' checks payslips and pay records. Naya doesn’t change pay.', handTo: hr.name + ' (HR)',
        context: ['Your question: “' + q + '”', 'Asked by ' + v.name + ', ' + v.position + ', ' + D.clock(), 'Your latest payslip: ' + MO[+D.lastPayslipMonth().slice(5) - 1] + ' 2026', 'A link to this chat'] } };
  };
  A.mybalance = function (v, p) {
    var who = p || v, self = who.id === v.id, b = D.balancesOf(who), keys = ['casual', 'sick', 'earned', 'compoff'];
    var names = { casual: 'casual leave', sick: 'sick leave', earned: 'earned leave', compoff: 'comp-off' };
    var parts = keys.map(function (k) { return plural(b[k].available, 'day') + ' of ' + names[k]; });
    var pend = keys.reduce(function (n, k) { return n + b[k].pending; }, 0);
    var reqs = D.timeoff.requests.filter(function (r) { return r.person === who.id && (r.status === 'Approved' || r.status === 'Pending') && r.end >= D.today; });
    return { reading: 'Reading ' + (self ? 'your' : first(who) + '’s') + ' leave balances and requests', tag: 'people',
      text: (self ? 'You can take ' : first(who) + ' can take ') + parts.slice(0, -1).join(', ') + ' and ' + parts[parts.length - 1] + '.' + (pend ? ' ' + plural(pend, 'day is', 'days are') + ' waiting for approval.' : '') +
        (reqs.length ? '\n\nBooked: ' + reqs.map(function (r) { return span(r.start, r.end) + ', ' + r.status.toLowerCase(); }).join('; ') + '.' : '\n\n' + (self ? 'You have' : first(who) + ' has') + ' no time off booked from today.'),
      sources: self ? [{ label: 'My time off', go: 'me-timeoff' }] : [{ label: first(who) + '’s profile', go: 'person-' + who.id }], follow: self ? ['Who in my team is off this week?', 'Show my payslip'] : ['Who in my team is off this week?'] };
  };
  A.teamleave = function (v) {
    var team = teamOf(v), ids = team.map(function (p) { return p.id; }), a = D.today, z = '2026-11-29';
    var rs = D.timeoff.requests.filter(function (r) { return ids.indexOf(r.person) > -1 && (r.status === 'Approved' || r.status === 'Pending') && r.start <= z && r.end >= a; });
    var hol = D.holidays.filter(function (h) { return h.date >= a && h.date <= z; });
    var who = D.persona === 'manager' ? 'your team' : 'your team (people who report to ' + (v.manager || 'your manager') + ')';
    return { reading: 'Reading time off for ' + plural(team.length, 'person', 'people') + ' in your team', tag: 'people',
      text: (rs.length ? plural(rs.length, 'person', 'people') + ' in ' + who + (rs.length === 1 ? ' is' : ' are') + ' off this week (' + span(a, z) + '): ' + rs.map(function (r) { return D.person[r.person].name + ', ' + span(r.start, r.end) + (r.status === 'Pending' ? ' (pending)' : ''); }).join('; ') + '.' : 'Nobody in ' + who + ' is off this week (' + span(a, z) + ').') +
        (hol.length ? '\n\n' + hol.map(function (h) { return day(h.date) + ' is ' + h.title + ' (' + h.note.toLowerCase() + ').'; }).join(' ') : ''),
      sources: [{ label: 'Team calendar', go: D.persona === 'manager' ? 'me-team' : 'me-timeoff' }], follow: ['What is my leave balance?'] };
  };
  A.denied = function (v, p) {
    var hr = HR(), them = p ? first(p) : 'other people';
    return { reading: p ? 'Checking what you can see about ' + p.name : 'Checking what you can see', tag: 'people',
      text: 'I can’t show ' + (p ? p.name + '’s' : 'anyone else’s') + ' pay or records. Pay, bank details, documents and notes are visible only to ' + (p ? first(p) + ', ' : 'the person, ') + 'HR and Finance. If you need something about ' + them + ', ask ' + hr.name + ' in HR.' + (p ? ' You can still open ' + first(p) + '’s profile for directory details.' : ''),
      sources: p ? [{ label: first(p) + '’s profile', go: 'person-' + p.id }] : [], follow: MINE.slice(0, 2),
      card: { type: 'fail', kind: 'permission', title: 'Naya can’t show this to you', what: 'You are signed in as ' + v.name + ' (' + BY[D.persona].label.toLowerCase() + '). Other people’s pay and records stay with HR.', handTo: hr.name + ' (HR)',
        context: ['Your question, asked by ' + v.name, 'Naya did not read ' + (p ? first(p) + '’s' : 'anyone’s') + ' pay or records'] } };
  };
  A.adminonly = function () {
    var hr = HR();
    return { reading: 'Checking what you can see', tag: 'payroll', text: 'That is payroll admin information, so I can’t show it here. ' + hr.name + ' in HR runs payroll. For your own pay, ask about your payslip.', sources: [], follow: MINE.slice(0, 2) };
  };
  var HR_ONLY = { blockers: 1, changes: 1, approvals: 1, release: 1, draft: 1, export: 1 };
  var WRONG = /\b(wrong|incorrect|mistake|error|missing|short|dispute|query)\b/;
  var PAYW = /\b(pay|paid|payslip|salary|deduct\w*|tds|pf|net|gross|ctc|earn\w*)\b/;
  C.reply = function (q) {
    if (D.persona === 'hr') return reply(q);
    var v = D.viewer(), s = String(q || '').toLowerCase().replace(/’/g, '\''), m = C.match(q), p = m.person ? D.person[m.person] : null, a = null, intent = m.intent;
    var selfRef = /\b(my|mine|me|i|i'm|im)\b/.test(s);
    if (p && p.id === v.id) { p = null; selfRef = true; }
    if (p) { /* about someone else: a manager may read a direct report's leave, nothing else */
      if ((intent === 'balance' || intent === 'leave') && D.profileView(p.id) === 'report') { a = A.mybalance(v, p); intent = 'balance'; }
      else { a = A.denied(v, p); intent = 'denied'; }
    } else if (intent === 'leave' && selfRef && /\b(balance|left|remaining|how many)\b/.test(s)) { a = A.mybalance(v); intent = 'balance'; }
    else if (intent === 'leave') { a = A.teamleave(v); intent = 'teamleave'; }
    else if (selfRef || PAYW.test(s)) {
      var mm = C.match(q + ' ' + v.name).intent;
      if (WRONG.test(s) && PAYW.test(s)) { a = A.askhr(v, q); intent = 'askhr'; }
      else if (mm === 'balance') { a = A.mybalance(v); intent = 'balance'; }
      else if (HR_ONLY[mm] || mm === 'hold' || mm === 'remind') { a = A.adminonly(); intent = 'adminonly'; }
      else if (mm === 'payslip' || mm === 'why' || mm === 'pay' || mm === 'nohold' || PAYW.test(s)) { a = A.mypay(v); intent = 'mypay'; }
    } else if (HR_ONLY[intent]) { a = A.adminonly(); intent = 'adminonly'; }
    if (!a) { /* unknown: no guessing; hand it to HR, and offer the person's own questions */
      a = reply(q); a.follow = MINE.slice(0, 3);
      a.text = 'I don’t have records for that, so I won’t guess. I can answer about your own pay, time off and team. For anything else, hand it to HR.';
      if (a.card) { a.card.title = 'Hand this to ' + HR().name + ' (HR)'; a.card.what = first(HR()) + ' can answer questions that Naya has no records for. ' + first(HR()) + ' gets your question and this chat.'; a.card.handTo = HR().name + ' (HR)'; }
      return a;
    }
    a.intent = intent; a.person = p ? p.id : v.id; a.q = q; a.sources = a.sources || []; a.follow = a.follow || [];
    return a;
  };
  C.starters = function (ctx) {
    if (D.persona === 'hr') return starters(ctx);
    return { title: 'Ask about your pay, time off and work', sub: 'Naya reads your own records. It can’t show anyone else’s pay or records.', prompts: MINE };
  };
})();

/* ---------- Persistence: what a person changes survives a reload (added 3 Dec 2026) ----------
   One namespaced key holds the whole demo state as one graph: 'core' (every data key on NayaData that is not a registered
   namespace, so keys other builders add later are kept too) plus each registered namespace. An object that is reachable
   twice (D.person.kavya and D.people[0], a chat card's decision and D.decisions.kavya, a perf log entry in both logs) is
   stored once and comes back as one object. Restore writes into the live objects in place, path by path, so the objects
   modules captured at load time (perf's reviews and goals, the onboarding arrays, D.resolved in the shell) stay the ones in use.
   A namespace registers in one line at the end of its data file:   if (D.persist) D.persist.register('hiring');
   State kept in a closure needs { get, set } (see documents.data.js); set(value) runs after a restore.
   start() runs once, from the app's mount, after every data file has loaded and before the first render: all parts or none.
   Each part carries a fingerprint of its seed (values and function source). A part that differs, corrupt JSON or storage
   that throws keeps the seed and says why in console.warn. render() schedules a save; the unchanged seed is never written. Storage: window.NayaStore ({ get, set, remove }) when present
   (tests), else localStorage, else nothing (plain Node). */
(function () {
  var D = window.NayaData;
  var KEY = 'naya:demo-state', SCHEMA = 1, DELAY = 400;
  var regs = {}, order = [], started = false, restored = false, disabled = false, timer = null, last = null, seedJson = null, fps = {}, pending = {};
  var fresh = null, assigned = null; /* decoded objects, and where each one went */
  var tag = function (v) { return Object.prototype.toString.call(v); };
  var warn = function (msg, e) { var c = window.console || (typeof console !== 'undefined' ? console : null); if (c && c.warn) c.warn('[Naya] ' + msg + (e ? ': ' + ((e && e.message) || e) : '')); };
  /* plain objects from any realm (the tests load each file in its own vm context) */
  var plain = function (v) { if (!v || typeof v !== 'object' || tag(v) !== '[object Object]') return false; var p = Object.getPrototypeOf(v); return p === null || Object.getPrototypeOf(p) === null; };
  var kind = function (v) { return Array.isArray(v) ? 'a' : plain(v) ? 'o' : null; };
  var stopTimer = function () { if (timer && window.clearTimeout) window.clearTimeout(timer); timer = null; };

  function store() {
    if (window.NayaStore) return window.NayaStore;
    try { var ls = window.localStorage; if (ls) return { get: function (k) { return ls.getItem(k); }, set: function (k, v) { ls.setItem(k, v); }, remove: function (k) { ls.removeItem(k); } }; }
    catch (e) { warn('Storage is blocked, so changes are not saved', e); }
    return null;
  }
  function liveOf(name) { var r = regs[name]; return r && r.get ? r.get() : name === 'core' ? D : D[name]; }
  function excluded(k) { return k === 'persist' || (k !== 'core' && !!regs[k]) || !!pending[k]; }

  /* ---------- encode: { name: root } -> { roots: { name: id }, nodes: [{ a: [] } | { o: {} } | { d: time }] } ----------
     a value is JSON, [id] (an object), [] (undefined) or ['n', 'NaN'|'Infinity'|'-Infinity'] */
  function encode(roots, fnSink, stop) {
    var ids = new Map(), nodes = [], queue = [], SKIP = {}, out = { roots: {}, nodes: nodes, ids: ids };
    function val(v) {
      if (v === null || typeof v === 'string' || typeof v === 'boolean') return v;
      if (typeof v === 'number') return isFinite(v) ? v : ['n', String(v)];
      if (v === undefined) return [];
      if (typeof v === 'function') { if (fnSink) fnSink.push(String(v)); return SKIP; }
      if (typeof v !== 'object') return SKIP;
      if (stop && stop.has(v)) return ['core'];
      var id = ids.get(v); if (id === undefined) { id = nodes.length; ids.set(v, id); nodes.push(null); queue.push(v); }
      return [id];
    }
    Object.keys(roots).forEach(function (name) { if (roots[name] && typeof roots[name] === 'object') out.roots[name] = val(roots[name])[0]; });
    for (var q = 0; q < queue.length; q++) {
      var o = queue[q], n;
      if (Array.isArray(o)) { n = { a: [] }; for (var i = 0; i < o.length; i++) { var x = val(o[i]); n.a.push(x === SKIP ? [] : x); } }
      else if (tag(o) === '[object Date]') n = { d: o.getTime() };
      else if (plain(o)) { n = { o: {} }; Object.keys(o).forEach(function (k) { if (o === D && excluded(k)) return; var x = val(o[k]); if (x !== SKIP) n.o[k] = x; }); }
      else throw new Error('cannot store ' + tag(o));
      nodes[ids.get(o)] = n;
    }
    return out;
  }
  /* fingerprint of a seed: its JSON and its functions' source. D.clock() stamps are wall time, so they are masked.
     A namespace's print leaves out core objects it links to (core has its own print), so a namespace registered after a
     restore still matches its seed. */
  var coreObjs = null;
  function hash(s) { var a = 2166136261, b = 5381; for (var i = 0; i < s.length; i++) { var c = s.charCodeAt(i); a = Math.imul(a ^ c, 16777619); b = (Math.imul(b, 33) ^ c) | 0; } return (a >>> 0).toString(36) + '.' + (b >>> 0).toString(36) + '.' + s.length.toString(36); }
  function fingerprint(name) {
    var fns = [], roots = {}; roots[name] = liveOf(name);
    var e = encode(roots, fns, name === 'core' ? null : coreObjs);
    if (name === 'core') coreObjs = e.ids;
    var s = JSON.stringify({ roots: e.roots, nodes: e.nodes }) + '\u0000' + fns.join('\u0000');
    return hash(s.replace(/(Sun|Mon|Tue|Wed|Thu|Fri|Sat) \d{1,2} [A-Z][a-z]{2}, \d{1,2}:\d{2} [ap]m/g, '~'));
  }

  /* ---------- decode: nodes -> new objects; every node and link is checked before anything live is touched ---------- */
  function decode(blob) {
    var nodes = blob.nodes, objs = new Array(nodes.length);
    nodes.forEach(function (n, i) {
      objs[i] = n && Array.isArray(n.a) ? [] : n && n.o && typeof n.o === 'object' && !Array.isArray(n.o) ? {} : n && typeof n.d === 'number' ? new Date(n.d) : null;
      if (!objs[i]) throw new Error('bad node ' + i);
    });
    var val = function (x) {
      if (!Array.isArray(x)) { if (x !== null && typeof x === 'object') throw new Error('bad value'); return x; }
      if (!x.length) return undefined;
      if (x.length === 1) { if (typeof x[0] !== 'number' || !objs[x[0]]) throw new Error('bad link ' + x[0]); return objs[x[0]]; }
      if (x[0] === 'n') return Number(x[1]);
      throw new Error('bad value');
    };
    nodes.forEach(function (n, i) {
      var o = objs[i];
      if (n.a) n.a.forEach(function (x) { o.push(val(x)); });
      else if (n.o) Object.keys(n.o).forEach(function (k) { o[k] = val(n.o[k]); });
    });
    Object.keys(blob.roots).forEach(function (r) { if (!kind(objs[blob.roots[r]])) throw new Error('bad root ' + r); });
    return objs;
  }
  /* ---------- place: pair each decoded object with the live object at the same path (once each), then copy into it ---------- */
  function pair(root, live, used) {
    var stack = [[root, live]], placed = [];
    while (stack.length) {
      var top = stack.pop(), o = top[0], l = top[1];
      if (!fresh.has(o) || assigned.has(o)) continue;
      var k = kind(o), ok = !!k && kind(l) === k && !used.has(l) && !fresh.has(l);
      assigned.set(o, ok ? l : o); if (ok) used.set(l, true); placed.push(o);
      if (k) Object.keys(o).forEach(function (key) { var c = o[key]; if (c && typeof c === 'object') stack.push([c, ok ? l[key] : undefined]); });
    }
    return placed;
  }
  var remap = function (v) { return v && typeof v === 'object' && assigned.has(v) ? assigned.get(v) : v; };
  function fill(o) {
    var t = assigned.get(o), k = kind(o);
    if (k === 'a') { var items = o.map(remap); t.length = 0; items.forEach(function (x) { t.push(x); }); }
    else if (k === 'o') {
      var vals = {}; Object.keys(o).forEach(function (key) { vals[key] = remap(o[key]); });
      /* functions on live objects (D.decide, cycle.stage ...) are code, not state: they stay */
      /* other data keys go, so the keys come back in the saved order (lists and exports read keys in order) */
      if (t !== o) Object.keys(t).forEach(function (key) { if (typeof t[key] !== 'function' && !(t === D && (key in vals || excluded(key)))) delete t[key]; });
      Object.keys(vals).forEach(function (key) { t[key] = vals[key]; });
    }
    fresh.delete(o);
  }
  function place(names, blob, objs) {
    var used = new Map(), placed = [];
    names.forEach(function (name) { placed = placed.concat(pair(objs[blob.roots[name]], liveOf(name), used)); });
    placed.forEach(fill);
    names.forEach(function (name) { var r = regs[name]; if (r.set) r.set(assigned.get(objs[blob.roots[name]])); });
  }

  function read() {
    var s = store(), raw; if (!s) return null;
    try { raw = s.get(KEY); } catch (e) { warn('Could not read saved changes', e); return null; }
    if (raw == null) return null;
    try { var b = JSON.parse(raw); if (!b || b.v !== SCHEMA || !b.roots || !b.fp || !Array.isArray(b.nodes)) throw new Error('older format'); return b; }
    catch (e) { warn('Saved changes are unreadable, using the demo data', e); return null; }
  }
  /* once, after every data file and before the first render: restore every registered part, or none */
  function start() {
    if (started) return { restored: restored };
    var r = begin();
    if (!r.restored && !r.error && store()) { try { seedJson = snapshot(); } catch (e) { seedJson = null; } }
    return r;
  }
  function begin() {
    started = true;
    order.forEach(function (n) { if (liveOf(n)) fps[n] = fingerprint(n); });
    var blob = read(); if (!blob) return { restored: false };
    var names = order.filter(function (n) { return fps[n]; }), bad = names.filter(function (n) { return blob.roots[n] === undefined || blob.fp[n] !== fps[n]; });
    if (bad.length) { warn('Saved changes are from an older version (' + bad.join(', ') + '), using the demo data'); return { restored: false }; }
    var objs;
    try { objs = decode(blob); }
    catch (e) { warn('Saved changes are unreadable, using the demo data', e); return { restored: false }; }
    try {
      fresh = new Map(); assigned = new Map(); objs.forEach(function (o) { fresh.set(o, true); });
      Object.keys(blob.roots).forEach(function (n) { if (names.indexOf(n) < 0) pending[n] = { fp: blob.fp[n], value: objs[blob.roots[n]], blob: blob, objs: objs }; });
      place(names, blob, objs);
      /* objects only a later namespace reaches stay new, but their links to placed objects now point at the live ones */
      fresh.forEach(function (x, o) { if (kind(o) === 'a') { for (var i = 0; i < o.length; i++) o[i] = remap(o[i]); } else if (kind(o) === 'o') Object.keys(o).forEach(function (k) { o[k] = remap(o[k]); }); });
    } catch (e) { /* half placed: start again from the seed */
      warn('Could not restore saved changes, reloading the demo data', e);
      reset();
      if (window.location && window.location.reload) window.location.reload();
      return { restored: false, error: true };
    }
    restored = true;
    return { restored: true };
  }
  function register(name, opts) {
    opts = opts || {};
    if (!regs[name]) order.push(name);
    regs[name] = { get: opts.get || null, set: opts.set || null };
    if (!started) return;
    /* registered after start: restore it now if its saved part matches its seed, else it keeps the seed (registering again keeps the first seed's print) */
    if (!fps[name] && liveOf(name)) fps[name] = fingerprint(name);
    var p = pending[name]; delete pending[name];
    if (!p) return;
    if (!restored || p.fp !== fps[name]) { warn('Saved changes for ' + name + ' are from an older version, using the demo data'); return; }
    try { place([name], p.blob, p.objs); } catch (e) { warn('Could not restore ' + name, e); }
  }
  function snapshot() {
    var roots = {}, fp = {};
    order.forEach(function (n) { var v = liveOf(n); if (v && fps[n]) { roots[n] = v; fp[n] = fps[n]; } });
    Object.keys(pending).forEach(function (n) { roots[n] = pending[n].value; fp[n] = pending[n].fp; });
    var e = encode(roots); return JSON.stringify({ v: SCHEMA, fp: fp, roots: e.roots, nodes: e.nodes });
  }
  /* auto: from the timer or page hide. An unchanged seed is not written, so a load that could not read
     the saved state (seen on file:// pages) never overwrites it with the seed */
  function save(auto) {
    stopTimer();
    if (!started || disabled) return false;
    var s = store(), json; if (!s) return false;
    try { json = snapshot(); }
    catch (e) { warn('Could not save changes', e); return false; }
    if (json === last || (auto === true && json === seedJson)) return true;
    try { s.set(KEY, json); last = json; return true; }
    catch (e) { warn('Could not save changes in this browser (storage full or blocked)', e); return false; }
  }
  /* after a change: save once things settle; render() calls this */
  function schedule() {
    if (!started || disabled) return;
    if (!window.setTimeout) { autosave(); return; }
    stopTimer(); timer = window.setTimeout(autosave, DELAY);
  }
  function autosave() { return save(true); }
  function flush() { if (timer) autosave(); }
  /* forget the saved changes; nothing is saved again until the page reloads */
  function reset() {
    disabled = true; stopTimer();
    var s = store(); if (!s) return false;
    try { s.remove(KEY); return true; } catch (e) { warn('Could not clear saved changes', e); return false; }
  }
  if (window.addEventListener) {
    window.addEventListener('pagehide', flush);
    if (window.document && window.document.addEventListener) window.document.addEventListener('visibilitychange', function () { if (window.document.visibilityState === 'hidden') flush(); });
  }
  D.persist = { KEY: KEY, register: register, start: start, save: save, schedule: schedule, flush: flush, reset: reset,
    restored: function () { return restored; }, available: function () { return !!store(); } };
  register('core');
})();
