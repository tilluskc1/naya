/* =====================================================================
   NAYA v8 · FICTIONAL DATA (Meridian India, November 2026 run)
   All people, amounts and records are invented. Statutory amounts are
   simulated with simplified rules; see STATUTORY below.
   ===================================================================== */
const CLOCK = { today: '2026-11-24', time: '10:30', cutoff: '2026-11-25', payday: '2026-11-30' };
const ORG = { name: 'Meridian', ws: 'India workspace', run: 'PAY-NOV-26', month: 'November 2026', budget: 4000000 };

const USERS = {
  hr:  { id: 'hr',  name: 'Anika Sharma',  role: 'HR admin',        first: 'Anika' },
  fin: { id: 'fin', name: 'Karan Malhotra', role: 'Finance approver', first: 'Karan' }
};
const MANAGERS = { neha: 'Neha Kulkarni', rahul: 'Rahul Iyer', divya: 'Divya Rao', hr: 'Anika Sharma', fin: 'Karan Malhotra' };

/* 60 generated employees: [name, id, team, city, monthly gross]. Unchanged from October. */
const GEN = [["Aditi Kulkarni","EMP-001","Engineering","Bengaluru",52500],["Rohan Menon","EMP-002","Operations","Pune",46700],["Sneha Rao","EMP-003","Finance","Bengaluru",40200],["Karthik Ghosh","EMP-004","Customer Success","Bengaluru",61400],["Pooja Mishra","EMP-005","Design","Pune",57300],["Vikram Desai","EMP-006","People Operations","Pune",37700],["Ananya Chatterjee","EMP-007","Sales","Bengaluru",52000],["Siddharth Nair","EMP-008","Engineering","Bengaluru",49800],["Neha Chawla","EMP-010","Operations","Bengaluru",64800],["Rahul Pillai","EMP-011","Finance","Bengaluru",58600],["Priya Hegde","EMP-012","Customer Success","Bengaluru",39700],["Imran Sheikh","EMP-013","Design","Bengaluru",69300],["Arnav Sinha","EMP-015","People Operations","Bengaluru",32400],["Isha Verma","EMP-016","Sales","Bengaluru",45200],["Manish Iyer","EMP-017","Engineering","Pune",59800],["Divya Patil","EMP-018","Operations","Pune",33800],["Harsh Bansal","EMP-020","Finance","Bengaluru",48300],["Meghna Bhatt","EMP-021","Customer Success","Bengaluru",29000],["Varun Sharma","EMP-023","Design","Bengaluru",56000],["Shreya Gupta","EMP-024","People Operations","Pune",60100],["Akash Naidu","EMP-025","Sales","Bengaluru",51900],["Nandini Kamath","EMP-026","Engineering","Bengaluru",64800],["Gaurav Krishnan","EMP-028","Operations","Bengaluru",40800],["Ritika Joshi","EMP-029","Finance","Pune",57100],["Abhishek Kapoor","EMP-030","Customer Success","Pune",52800],["Tara Mehta","EMP-032","Design","Pune",52200],["Kunal Agarwal","EMP-034","People Operations","Pune",46900],["Lakshmi Reddy","EMP-035","Sales","Pune",63400],["Suresh Shetty","EMP-036","Engineering","Bengaluru",67900],["Bhavna Pandey","EMP-037","Operations","Bengaluru",47700],["Yash Saxena","EMP-039","Finance","Bengaluru",55800],["Anjali Kulkarni","EMP-040","Customer Success","Bengaluru",29900],["Deepak Menon","EMP-041","Design","Pune",57400],["Swati Rao","EMP-042","People Operations","Bengaluru",55100],["Ravi Ghosh","EMP-043","Sales","Bengaluru",69900],["Kavitha Mishra","EMP-044","Engineering","Bengaluru",62600],["Omkar Desai","EMP-046","Operations","Pune",39500],["Farah Chatterjee","EMP-047","Finance","Pune",43900],["Ajay Nair","EMP-048","Customer Success","Bengaluru",56000],["Mira Chawla","EMP-049","Design","Pune",28300],["Sameer Pillai","EMP-050","People Operations","Bengaluru",47100],["Rekha Hegde","EMP-051","Sales","Pune",34500],["Pranav Sinha","EMP-053","Engineering","Bengaluru",32400],["Zoya Verma","EMP-054","Operations","Bengaluru",29800],["Naveen Iyer","EMP-055","Finance","Bengaluru",60300],["Asmita Patil","EMP-056","Customer Success","Bengaluru",32900],["Tejas Bansal","EMP-057","Design","Bengaluru",37900],["Fatima Bhatt","EMP-058","People Operations","Bengaluru",44100],["Girish Sharma","EMP-059","Sales","Pune",64600],["Shalini Gupta","EMP-060","Engineering","Bengaluru",30700],["Vivek Naidu","EMP-061","Operations","Bengaluru",46600],["Jaya Kamath","EMP-062","Finance","Bengaluru",50900],["Hrithik Krishnan","EMP-063","Customer Success","Bengaluru",65200],["Ishita Joshi","EMP-064","Design","Pune",62400],["Mohan Kapoor","EMP-065","People Operations","Bengaluru",64300],["Radhika Mehta","EMP-066","Sales","Bengaluru",39300],["Arvind Agarwal","EMP-067","Engineering","Pune",45100],["Sunita Reddy","EMP-068","Operations","Bengaluru",42700],["Kabir Shetty","EMP-069","Finance","Bengaluru",65200],["Prakash Pandey","EMP-070","Customer Success","Bengaluru",68000]];

/* 12 people with something happening this month */
const NAMED = [
  { key:'asha',   name:'Asha Rao',      eid:'EMP-014', team:'Operations',        city:'Bengaluru', monthly:78000,  oct:78000, mgr:'neha',  bank:'6612', reimb:1000 },
  { key:'dev',    name:'Dev Shah',      eid:'EMP-027', team:'Finance',           city:'Pune',      monthly:82000,  oct:82000, mgr:'rahul', bank:'2093', bankOld:'7310', phone:'7781' },
  { key:'meera',  name:'Meera Das',     eid:'EMP-038', team:'Customer Success',  city:'Bengaluru', monthly:41000,  oct:41000, mgr:'divya', bank:'8830' },
  { key:'kavya',  name:'Kavya Menon',   eid:'EMP-071', team:'Design',            city:'Bengaluru', monthly:83000,  oct:0,     mgr:'hr',    bank:'4821', joined:'2026-11-16' },
  { key:'arjun',  name:'Arjun Nair',    eid:'EMP-072', team:'Engineering',       city:'Pune',      monthly:76000,  oct:0,     mgr:'hr',    bank:'5517', joined:'2026-11-16' },
  { key:'tanvi',  name:'Tanvi Joshi',   eid:'EMP-019', team:'Customer Success',  city:'Bengaluru', monthly:58000,  oct:58000, mgr:'divya', bank:'3390' },
  { key:'ishaan', name:'Ishaan Bose',   eid:'EMP-033', team:'Engineering',       city:'Pune',      monthly:118000, oct:118000,mgr:'hr',    bank:'7702' },
  { key:'leena',  name:'Leena George',  eid:'EMP-009', team:'People Operations', city:'Bengaluru', monthly:98000,  oct:92000, mgr:'hr',    bank:'1408', change:'Salary revision REV-112, effective 1 Nov' },
  { key:'sana',   name:'Sana Qureshi',  eid:'EMP-022', team:'Operations',        city:'Bengaluru', monthly:54000,  oct:54000, mgr:'neha',  bank:'9041' },
  { key:'rohit',  name:'Rohit Nambiar', eid:'EMP-031', team:'Finance',           city:'Pune',      monthly:51600,  oct:55200, mgr:'rahul', bank:'5120', ot:{ hours:26, policy:20, rate:400, octHours:9 } },
  { key:'aarav',  name:'Aarav Bhat',    eid:'EMP-045', team:'People Operations', city:'Bengaluru', monthly:47000,  oct:47000, mgr:'hr',    bank:'6630' },
  { key:'nikhil', name:'Nikhil Rao',    eid:'EMP-052', team:'Customer Success',  city:'Bengaluru', monthly:36800,  oct:36800, mgr:'divya', bank:'2251', incentive:14000 }
];
/* Imran Sheikh's new bank account matches Sana's (shared-account anomaly). */
const IMRAN_BANK = '9041';

/* ---------- Checks: everything that can stop or change pay before lock ---------- */
/* sev: critical blocks lock · review should be looked at · info explained by a record */
const CHECKS = [
  { id:'import', sev:'critical', kind:'Attendance import', icon:'clock', title:'Pune attendance import failed',
    sub:'23 Pune records missing. Bengaluru is complete.', ref:'IMP-1123', owner:'hr', due:'2026-11-25', people:[],
    what:'The 06:00 import read 49 of 72 records. The Pune biometric export file was missing from the shared folder.',
    evidence:[['Bengaluru','49 of 49 records'],['Pune','0 of 23 records'],['Last good import','23 Nov, 06:00']],
    options:[{ id:'retry', label:'Retry the Pune import', help:'Reads the file again. Use after IT confirms the export is in place.', effect:'import' }] },
  { id:'asha', sev:'critical', kind:'Attendance', icon:'clock', title:'Missing clock-out on 18 Nov', person:'asha',
    sub:'Hours can’t be confirmed without a clock-out.', ref:'ATT-1048', owner:'neha', due:'2026-11-25', people:['asha'],
    what:'Clock-in 09:12 at the Bengaluru office. No clock-out. Asha says she left at 18:10 after a client call.',
    evidence:[['Clock-in','09:12, biometric'],['Clock-out','No punch'],['Requested correction','18:10']],
    options:[{ id:'accept', label:'Accept 18:10 clock-out', help:'Full day paid.', lop:0 },
             { id:'half', label:'Mark half day unpaid', help:'Deducts ₹2,600 loss of pay.', lop:2600 }] },
  { id:'devatt', sev:'critical', kind:'Attendance', icon:'clock', title:'Missing clock-in on 19 Nov', person:'dev',
    sub:'Hours can’t be confirmed without a clock-in.', ref:'ATT-1061', owner:'rahul', due:'2026-11-25', people:['dev'],
    what:'Clock-out 18:42 at the Pune office. No clock-in. The entrance reader was reported down that morning.',
    evidence:[['Clock-in','No punch'],['Clock-out','18:42, biometric'],['Requested correction','09:05']],
    options:[{ id:'accept', label:'Accept 09:05 clock-in', help:'Full day paid.', lop:0 },
             { id:'lop', label:'Mark day unpaid', help:'Deducts ₹3,100 loss of pay.', lop:3100 }] },
  { id:'meera', sev:'critical', kind:'Leave', icon:'calendar', title:'Unpaid leave waiting for a decision', person:'meera',
    sub:'Payroll can’t tell whether to deduct a day.', ref:'LV-2207', owner:'divya', due:'2026-11-25', people:['meera'],
    what:'Absent on 18 Nov with no punches. Leave request LV-2207 asks for 1 day of unpaid leave. Earned leave balance is 0.',
    evidence:[['Request','Loss of pay, 1 day'],['Earned leave balance','0 days'],['Attendance','Absent']],
    options:[{ id:'approve', label:'Approve unpaid leave', help:'Deducts ₹2,900 for 1 day.', lop:2900 },
             { id:'reject', label:'Reject and mark absent', help:'Same deduction, recorded as unapproved absence.', lop:2900 }] },
  { id:'kavya', sev:'critical', kind:'Onboarding', icon:'onboard', title:'New joiner’s bank account not verified', person:'kavya',
    sub:'Salary can’t go to an unverified account.', ref:'ONB-318', owner:'hr', due:'2026-11-25', people:['kavya'],
    what:'Kavya joined 16 Nov. Account ending 4821 was added in onboarding. The ₹1 test transfer has not been confirmed.',
    evidence:[['Account','Ending 4821'],['Test transfer','Sent 17 Nov, not confirmed'],['Name match','Not checked']],
    options:[{ id:'verify', label:'Mark account verified', help:'Use after the test transfer and name match are confirmed.' },
             { id:'hold', label:'Hold Kavya’s pay', help:'Pays her in an off-cycle run once verified.', hold:'kavya' }] },
  { id:'devbank', sev:'critical', kind:'Pay anomaly', icon:'bank', title:'Bank account changed 18 days before payday', person:'dev',
    sub:'Account ending 7310 → 2093, changed in self-service.', ref:'BNK-0412', owner:'hr', due:'2026-11-25', people:['dev'], needsNote:true,
    what:'Dev changed his salary account in self-service on 12 Nov. Pay is unchanged. Recent bank changes are a common fraud pattern.',
    compare:['Account ending 7310','Account ending 2093'],
    todo:'Call Dev on the number already on file, ending 7781. Don’t use contact details from the change request.',
    options:[{ id:'confirm', label:'Call-back confirmed, keep new account', help:'Finance sees your note.' },
             { id:'hold', label:'Hold Dev’s pay until confirmed', help:'Removed from the bank batch.', hold:'dev' }] },
  { id:'dup', sev:'critical', kind:'Pay anomaly', icon:'bank', title:'Same bank account on two employees', person:'sana',
    sub:'Sana Qureshi and Imran Sheikh, account ending 9041.', ref:'BNK-0418', owner:'hr', due:'2026-11-25', people:['sana','gEMP-013'], needsNote:true,
    what:'Imran Sheikh added account ending 9041 on 14 Nov. Sana Qureshi has been paid into it since April 2023.',
    compare:['1 employee on 9041','2 employees on 9041'],
    todo:'Confirm with each employee which account is theirs before lock.',
    options:[{ id:'fix', label:'Imran corrected to his own account', help:'Imran supplied account ending 3317.' },
             { id:'hold', label:'Hold Imran’s pay', help:'Sana is paid as usual.', hold:'gEMP-013' }] },
  { id:'gross', sev:'review', kind:'Pay anomaly', icon:'chart', title:'Gross pay up 38% on October', person:'nikhil',
    sub:'One-time incentive INC-0911, ₹14,000.', ref:'INC-0911', owner:'hr', due:'2026-11-26', people:['nikhil'], needsNote:true,
    what:'One-time incentive of ₹14,000 approved by Divya Rao on 13 Nov.', compare:['₹36,800','₹50,800'],
    options:[{ id:'ok', label:'Reviewed, amount matches INC-0911', help:'Marked one-time. Won’t repeat in December.' }] },
  { id:'ot', sev:'review', kind:'Pay anomaly', icon:'clock', title:'Overtime above the 20-hour policy', person:'rohit',
    sub:'26 hours during month-end close.', ref:'OT-552', owner:'rahul', due:'2026-11-26', people:['rohit'], needsNote:true,
    what:'26 hours logged and approved by Rahul Iyer on 19 Nov. October had 9 hours. Policy cap is 20 hours a month.',
    compare:['9 h overtime','26 h overtime'],
    options:[{ id:'ok', label:'Exception approved, pay 26 hours', help:'Pays ₹10,400 overtime at ₹400 an hour.' },
             { id:'cap', label:'Pay 20 hours, carry 6 to December', help:'Reduces this month by ₹2,400.', otCap:true }] }
];

const EVENTS = [
  { date:'2026-11-25', title:'Input cutoff', sub:'Attendance, leave and changes freeze' },
  { date:'2026-11-30', title:'November payday', sub:'Bank batch must be released by 28 Nov' },
  { date:'2026-12-01', title:'Riya Patil joins', sub:'Support · Pune' },
  { date:'2026-12-04', title:'Tanvi Joshi’s last day', sub:'Final wages owned by Karan Malhotra' }
];
/* Statutory due dates shown as reminders. Verify against EPFO, ESIC and income-tax rules before launch. */
const DUES = [
  { date:'2026-12-07', title:'TDS deposit', sub:'Tax deducted in November' },
  { date:'2026-12-15', title:'PF and ESIC', sub:'Contributions for November' },
  { date:'2026-12-20', title:'Professional tax', sub:'Karnataka · Maharashtra' }
];
const PAST = [['Jun',34.2],['Jul',34.9],['Aug',35.6],['Sep',36.4],['Oct',37.3]];

/* ---------- People directory (fictional) ---------- */
const ROLES_BY_TEAM = {
  Engineering:['Engineer I','Engineer II','Senior engineer','Staff engineer'], Operations:['Operations associate','Associate II','Operations lead'],
  Finance:['Finance analyst','Senior analyst','Accounts lead'], 'Customer Success':['CS associate','Associate I','CS manager'],
  Design:['Product designer','Designer','Senior designer'], 'People Operations':['HR generalist','People partner','HR lead'],
  Sales:['Account executive','Sales associate','Senior account executive']
};
const PEOPLE_EXTRA = {
  asha:{ start:'2023-03-12', role:'Associate II' }, dev:{ start:'2022-07-03', role:'Senior analyst', regime:'Old' },
  meera:{ start:'2024-01-09', role:'Associate I' }, kavya:{ start:'2026-11-16', role:'Product designer' },
  arjun:{ start:'2026-11-16', role:'Engineer II', regime:'Old' }, tanvi:{ start:'2022-02-14', role:'CS manager', lwd:'2026-12-04' },
  ishaan:{ start:'2023-06-06', role:'Senior engineer', lwd:'2027-01-15' }, leena:{ start:'2021-08-01', role:'HR lead' },
  sana:{ start:'2023-04-04', role:'Operations associate' }, rohit:{ start:'2022-09-18', role:'Finance analyst' },
  aarav:{ start:'2024-05-02', role:'People partner' }, nikhil:{ start:'2024-11-11', role:'CS associate' }
};
const JOINING_SOON = [{ name:'Riya Patil', role:'Support specialist', city:'Pune', date:'2026-12-01' }];

