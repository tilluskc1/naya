/* Pages / Naya App: every screen of the phone flow, rendered from app/screens.js
   with the shared data in app/data.js. Story ids: pages-naya-app--today, --tasks,
   --task-detail, --calendar, --chat, --ask-naya, --ask-naya-empty, --people, --person-drawer,
   --payroll, --flow. Each story is live: tap through to the next screen. */
export default { title: 'Pages/Naya App' };

const screen = (start, opts) => () => {
  const el = document.createElement('div');
  window.NayaApp.mount(el, start, opts);
  return el;
};

export const Today = { render: screen('today') };
export const Tasks = { render: screen('tasks') };
export const TaskDetail = { name: 'Task detail', render: screen('task-kavya') };
export const Calendar = { render: screen('calendar') };
export const Chat = { render: screen('chat') };
/* Chat is people talking to people (app/modules/chat.js). Naya, the assistant, is the side panel on every page. */
export const AskNaya = { name: 'Ask Naya, side panel', render: screen('today', { naya: true }) };
export const AskNayaEmpty = { name: 'Ask Naya, new chat', render: screen('payroll', { naya: true, chatEmpty: true }) };
export const People = { render: screen('people') };
export const PersonDrawer = { name: 'Person drawer', render: screen('person-kavya') };
export const Payroll = { render: screen('payroll') };
export const PeopleDirectory = { name: 'People, directory', render: screen('people', { state: { peopleView: 'directory' } }) };
export const OrgChart = { name: 'People, org chart', render: screen('people', { state: { peopleView: 'org' } }) };
export const PersonPayroll = { name: 'Person, payroll tab', render: screen('person-kavya', { state: { ptab: 'payroll' } }) };
export const PersonEdit = { name: 'Person, edit job', render: screen('person-kavya', { state: { ptab: 'job', edit: 'job' } }) };
export const PersonCompensation = { name: 'Person, compensation tab', render: screen('person-pooja', { state: { ptab: 'comp' } }) };
export const PersonTimeOff = { name: 'Person, time off tab', render: screen('person-harsh', { state: { ptab: 'timeoff' } }) };
export const PersonDocuments = { name: 'Person, documents tab', render: screen('person-kavya', { state: { ptab: 'documents' } }) };
export const PersonTimeline = { name: 'Person, timeline with notes', render: screen('person-pooja', { state: { ptab: 'timeline' } }) };
export const PersonEmergency = { name: 'Person, emergency empty', render: screen('person-harsh', { state: { ptab: 'emergency' } }) };
export const CalendarMonth = { name: 'Calendar, month', render: screen('calendar', { state: { calView: 'month' } }) };
export const CalendarAbsence = { name: 'Calendar, absence tracking', render: screen('calendar', { state: { calTab: 'absence' } }) };
export const AddEvent = { name: 'Calendar, add event', render: screen('calendar', { state: { dialog: 'event' } }) };
export const TimeOff = { name: 'Time off', render: screen('timeoff') };
export const TimeOffRequests = { name: 'Time off, requests', render: screen('timeoff', { state: { toTab: 'requests' } }) };
export const TimeOffBalances = { name: 'Time off, balances', render: screen('timeoff', { state: { toTab: 'balances' } }) };
export const TimeOffPolicies = { name: 'Time off, policies', render: screen('timeoff', { state: { toTab: 'policies' } }) };
export const PayrollOverview = { name: 'Payroll, overview', render: screen('payroll', { state: { payTab: 'overview' } }) };
export const PayrollRuns = { name: 'Payroll, runs', render: screen('payroll', { state: { payTab: 'runs' } }) };
export const Payslips = { name: 'Payroll, payslips', render: screen('payroll', { state: { payTab: 'payslips' } }) };
export const SalaryStructure = { name: 'Payroll, salary structure', render: screen('payroll', { state: { payTab: 'salary' } }) };
export const TableLoading = { name: 'Table, loading', render: screen('payroll', { state: { payTab: 'payslips', tbStatus: { slips: 'loading' } } }) };
export const TableError = { name: 'Table, error', render: screen('payroll', { state: { payTab: 'payslips', tbStatus: { slips: 'error' } } }) };
export const Deductions = { name: 'Payroll, deductions', render: screen('payroll', { state: { payTab: 'deductions' } }) };
export const AllAreas = { name: 'Today, all areas sheet', render: screen('today', { state: { dialog: 'areas' } }) };
export const Reports = { name: 'Reports, overview', render: screen('reports') };
export const ReportsAll = { name: 'Reports, all reports', render: screen('reports', { state: { repTab: 'all' } }) };
export const ReportSalary = { name: 'Reports, salary register', render: screen('reports', { state: { repTab: 'all', report: 'salary' } }) };
export const ReportPF = { name: 'Reports, provident fund', render: screen('reports', { state: { repTab: 'all', report: 'pf' } }) };
export const ReportESI = { name: 'Reports, ESI', render: screen('reports', { state: { repTab: 'all', report: 'esi' } }) };
export const ReportPT = { name: 'Reports, professional tax', render: screen('reports', { state: { repTab: 'all', report: 'pt' } }) };
export const ReportTDS = { name: 'Reports, TDS', render: screen('reports', { state: { repTab: 'all', report: 'tds' } }) };
export const ReportBank = { name: 'Reports, bank payment advice', render: screen('reports', { state: { repTab: 'all', report: 'bank' } }) };
export const ReportHeadcount = { name: 'Reports, headcount', render: screen('reports', { state: { repTab: 'all', report: 'headcount' } }) };
export const ReportMoves = { name: 'Reports, joiners and leavers', render: screen('reports', { state: { repTab: 'all', report: 'moves' } }) };
export const ReportLeave = { name: 'Reports, leave balances', render: screen('reports', { state: { repTab: 'all', report: 'leave' } }) };

/* ---------- flow map: every screen as a small phone frame, arrows labelled with the tap target ---------- */
const FRAMES = [
  ['today', 'Today'], ['task-kavya', 'Task detail'], ['payroll', 'Payroll detail'], ['tasks', 'Tasks'],
  ['calendar', 'Calendar'], ['people', 'People'], ['person-kavya', 'Person drawer'], ['chat', 'Chat'],
];
// [from, to, tap target, arc level]
const EDGES = [
  [0, 1, 'Fix Kavya', 1], [1, 0, 'Back', 2], [0, 2, 'Back card', 3], [3, 1, 'Task row', 1],
  [4, 1, 'Agenda row', 4], [2, 3, 'See them', 2], [5, 6, 'Person card', 1], [6, 2, 'Open pay', 5],
];
const K = 0.34, FW = 390 * K, FH = 844 * K, GAP = 26, TOP = 170;
const cx = (i) => i * (FW + GAP) + FW / 2;

function flow() {
  const width = FRAMES.length * FW + (FRAMES.length - 1) * GAP;
  const height = TOP + FH + 150;
  const el = document.createElement('div');
  el.className = 'flow';
  const levels = [0, 34, 62, 90, 118, 146];
  let arrows = '';
  EDGES.forEach(([a, b, label, lv], n) => {
    const x1 = cx(a) + (a < b ? 10 : -10), x2 = cx(b) + (a < b ? -10 : 10), h = levels[lv], y = TOP - 6;
    const mx = (x1 + x2) / 2, my = y - h * 0.75 - 2, w = label.length * 6.6 + 18;
    arrows += `<path class="flow__arc" d="M${x1},${y} C${x1},${y - h} ${x2},${y - h} ${x2},${y}" marker-end="url(#flow-head)"/>` +
      `<rect class="flow__pill" x="${mx - w / 2}" y="${my - 11}" width="${w}" height="22" rx="11"/><text class="flow__label" x="${mx}" y="${my + 4}" text-anchor="middle">${label}</text>`;
  });
  // any screen to Chat: bracket under frames 0-6, arrow into Chat
  const by = TOP + FH + 70, last = FRAMES.length - 1;
  arrows += `<path class="flow__arc flow__arc--dash" d="M${cx(0)},${by - 16} V${by} H${cx(last)} V${TOP + FH + 6}" marker-end="url(#flow-head)"/>` +
    FRAMES.slice(0, last).map((_, i) => `<path class="flow__arc flow__arc--dash" d="M${cx(i)},${TOP + FH + 46} V${by}"/>`).join('') +
    `<rect class="flow__pill" x="${(cx(0) + cx(last)) / 2 - 120}" y="${by - 11}" width="240" height="22" rx="11"/><text class="flow__label" x="${(cx(0) + cx(last)) / 2}" y="${by + 4}" text-anchor="middle">Chat in the dock, from any screen</text>`;

  el.innerHTML =
    '<header class="flow__head"><h1 class="title">Flow map<span>Naya phone app · November payroll</span></h1>' +
    '<p class="flow__note">Every arrow is labelled with what you tap. The dock (Today, Tasks, Calendar, People, Chat) links every tab to every other tab.</p></header>' +
    `<div class="flow__scroll" tabindex="0" role="region" aria-label="Flow map, scrolls sideways"><div class="flow__map" style="width:${width}px;height:${height}px">` +
    `<svg class="flow__svg" width="${width}" height="${height}" aria-hidden="true"><defs><marker id="flow-head" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" class="flow__headfill"/></marker></defs>${arrows}</svg>` +
    FRAMES.map(([route, label], i) => `<figure class="flow__fig" style="left:${i * (FW + GAP)}px;top:${TOP}px;width:${FW}px"><div class="flow__frame" style="height:${FH}px" data-route="${route}"></div><figcaption>${label}</figcaption></figure>`).join('') +
    '</div></div>';
  el.querySelectorAll('.flow__frame').forEach((f) => {
    const inner = document.createElement('div');
    inner.className = 'frame'; inner.style.setProperty('--k', K);
    f.appendChild(inner);
    f.inert = true; f.setAttribute('aria-hidden', 'true');
    window.NayaApp.mount(inner, f.getAttribute('data-route'), { inert: true });
  });
  return el;
}
export const Flow = { name: 'Flow map', render: flow };
export const SettingsCompany = { name: 'Settings, company', render: screen('settings') };
export const SettingsPayroll = { name: 'Settings, payroll', render: screen('settings', { state: { setTab: 'payroll' } }) };
export const SettingsLeave = { name: 'Settings, leave and holidays', render: screen('settings', { state: { setTab: 'leave' } }) };
export const SettingsRoles = { name: 'Settings, roles', render: screen('settings', { state: { setTab: 'roles' } }) };
export const SettingsAppearance = { name: 'Settings, appearance', render: screen('settings', { state: { setTab: 'appearance' } }) };
export const SettingsNotifications = { name: 'Settings, notifications', render: screen('settings', { state: { setTab: 'notifications' } }) };
