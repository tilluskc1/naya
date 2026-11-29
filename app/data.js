/* Naya shared mock data. Every screen reads from here so the numbers always agree.
   All people, amounts and records are fictional. */
(function () {
  var people = [
    { id: 'kavya', name: 'Kavya Menon', role: 'Support specialist', office: 'Bengaluru', status: 'decision', tags: ['new', 'attention'], joined: '16 Nov 2026', manager: 'Divya Rao', pay: 24475, pan: '••••• 218K', bank: 'HDFC ••••4821', task: 'kavya' },
    { id: 'arjun', name: 'Arjun Rao', role: 'Operations lead', office: 'Pune', status: 'decision', tags: ['attention'], joined: '12 Jul 2022', manager: 'Neha Kulkarni', pay: 61200, pan: '••••• 904L', bank: 'ICICI ••••1170', task: 'checkouts' },
    { id: 'sneha', name: 'Sneha Das', role: 'Operations associate', office: 'Pune', status: 'decision', tags: ['attention'], joined: '1 Feb 2025', manager: 'Neha Kulkarni', pay: 38900, pan: '••••• 551D', bank: 'SBI ••••7702', task: 'checkouts' },
    { id: 'pooja', name: 'Pooja Nair', role: 'Engineer', office: 'Bengaluru', status: 'decision', tags: ['attention'], joined: '3 Mar 2024', manager: 'Rahul Iyer', pay: 84300, pan: '••••• 316P', bank: 'Axis ••••2290', task: 'pooja' },
    { id: 'ishita', name: 'Ishita Rao', role: 'Sales associate', office: 'Bengaluru', status: 'ready', tags: ['new'], joined: '2 Nov 2026', manager: 'Aman Shah', pay: 41800, pan: '••••• 772R', bank: 'HDFC ••••0154' },
    { id: 'harsh', name: 'Harsh Iyer', role: 'Designer', office: 'Bengaluru', status: 'ready', tags: ['new'], joined: '9 Nov 2026', manager: 'Rahul Iyer', pay: 52600, pan: '••••• 108H', bank: 'Kotak ••••3381' },
    { id: 'tanvi', name: 'Tanvi Joshi', role: 'Operations associate', office: 'Pune', status: 'ready', tags: ['leaving'], joined: '4 Aug 2023', manager: 'Neha Kulkarni', pay: 37400, pan: '••••• 663T', bank: 'SBI ••••9045', lastDay: '4 Dec 2026' },
    { id: 'rohit', name: 'Rohit Sen', role: 'Head of finance', office: 'Bengaluru', status: 'ready', tags: [], joined: '18 Jan 2021', manager: 'Leela Kapoor', pay: 182000, pan: '••••• 427S', bank: 'HDFC ••••6612' }
  ];
  var byId = {}; people.forEach(function (p) { byId[p.id] = p; });

  var tasks = [
    { id: 'kavya', state: 'todo', group: 'today', title: 'Fix Kavya’s bank name', hero: 'Kavya Menon’s pay is blocked', why: 'The name on her bank account doesn’t match her PAN.', cta: 'Fix Kavya', mins: 2, due: 'Tue 6 pm', dueISO: '2026-11-24T18:00', person: 'kavya', owner: 'You',
      records: [{ label: 'Bank account holder', parts: [['K', true], [' MENON', false]] }, { label: 'Name on PAN', parts: [['KAVYA', false], [' R', true], [' MENON', false]] }],
      reason: 'Bank names must match PAN for the bank file. Only the first name and middle initial differ, so this may be the same person.', source: 'Bank proof uploaded 17 Nov', alt: 'Hold payment' },
    { id: 'pooja', state: 'todo', group: 'today', title: 'Remind Rohit about Pooja', why: 'Pooja’s travel claim of ₹4,210 is waiting for Rohit’s approval.', cta: 'Remind Rohit', mins: 1, due: 'Tue 6 pm', dueISO: '2026-11-24T18:00', person: 'pooja', owner: 'You',
      records: [{ label: 'Claim', parts: [['EXP-221 · ₹4,210', false]] }, { label: 'Waiting on', parts: [['Rohit Sen', false]] }],
      reason: 'Without approval the claim moves to December and her pay looks lower this month.', source: 'Expense EXP-221', alt: 'Move to December' },
    { id: 'checkouts', state: 'todo', group: 'week', title: 'Confirm Arjun and Sneha’s check-outs', why: 'Neither has a check-out on Fri 20 Nov.', cta: 'Ask Neha', mins: 2, due: 'Tue 12 pm', dueISO: '2026-11-24T12:00', person: 'arjun', owner: 'Neha Kulkarni',
      records: [{ label: 'Arjun Rao', parts: [['In 09:12 · no out', false]] }, { label: 'Sneha Das', parts: [['In 09:40 · no out', false]] }],
      reason: 'Missing check-outs are paid as present. Their manager confirms later, so nobody loses pay by default.', source: 'Attendance import 20 Nov', alt: 'Pay as present' },
    { id: 'december', state: 'todo', group: 'later', title: 'Open December inputs', why: 'December attendance and changes open on 1 Dec.', cta: 'Open inputs', mins: 1, due: 'Tue 1 Dec', dueISO: '2026-12-01T09:00', owner: 'You',
      records: [{ label: 'Opens', parts: [['Tue 1 Dec', false]] }, { label: 'Cut-off', parts: [['Mon 21 Dec', false]] }],
      reason: 'December payroll needs inputs opened before the 21 Dec cut-off.', source: 'Payroll calendar', alt: 'Snooze a day' },
    { id: 'rohit-claim', state: 'waiting', group: 'today', title: 'Rohit to approve Pooja’s claim', due: 'Tue 6 pm', owner: 'Rohit Sen' },
    { id: 'rohit-run', state: 'waiting', group: 'week', title: 'Rohit to approve the run', due: 'After you', owner: 'Rohit Sen' },
    { id: 'import', state: 'done', group: 'today', title: 'Attendance imported', due: '06:00', owner: 'Naya' },
    { id: 'cheque', state: 'done', group: 'week', title: 'Kavya’s cheque received', due: 'Sun 22', owner: 'Kavya Menon' }
  ];
  var taskById = {}; tasks.forEach(function (t) { taskById[t.id] = t; });

  window.NayaData = {
    company: { name: 'Meridian India', people: 72, ready: 68, notReady: 4, newJoiners: 3 },
    me: { name: 'Aarav Rao', initials: 'AR', role: 'Payroll admin' },
    today: '2026-11-23',
    todayLabel: 'Mon, 23 Nov',
    run: {
      name: 'November payroll', status: 'provisional', net: 4860000, netShort: '₹48.6 L', netFull: '₹48,60,000',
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
      prompts: ['Why is Kavya blocked?', 'What changes from October?', 'Who still needs to approve?'],
      answers: {
        'What changes from October?': { text: 'Net pay is up ₹1.1 L. Most of it is three new joiners and Kavya’s part month.', source: { label: 'October run', go: 'payroll' } },
        'Who still needs to approve?': { text: 'You first, then Rohit Sen in Finance. Nothing is approved yet, and 4 people still need a decision.', source: { label: 'Approvals', go: 'payroll' } }
      },
      thread: [
        { who: 'me', text: 'Why is Kavya blocked?' },
        { who: 'naya', text: 'Her bank account name is “K MENON” but her PAN says “KAVYA R MENON”. The bank file needs them to match before Wed 25 Nov.', source: { label: 'Kavya’s record', go: 'person-kavya' }, actions: [{ label: 'Fix Kavya', go: 'task-kavya' }, { label: 'Remind Rohit', go: 'task-pooja' }] }
      ]
    }
  };
})();
