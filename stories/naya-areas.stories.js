/* Pages / Naya Areas: the HR areas built as modules in app/modules (performance, hiring, onboarding,
   documents, attendance, my space, chat). Every tab and detail page is a route, so each story is just a start route.
   Each story is live: tap through to the next screen. The component catalog is app/library.html. */
export default { title: 'Pages/Naya Areas' };

const screen = (start, opts) => () => {
  const el = document.createElement('div');
  window.NayaApp.mount(el, start, opts);
  return el;
};

export const Performance = { name: 'Performance, overview', render: screen('performance') };
export const PerformanceReviews = { name: 'Performance, reviews', render: screen('performance-reviews') };
export const PerformanceReview = { name: 'Performance, one review', render: screen('performance-review-kavya') };
export const PerformanceGoals = { name: 'Performance, goals', render: screen('performance-goals') };
export const PerformanceOnes = { name: 'Performance, 1:1s', render: screen('performance-ones') };
export const PerformanceCalibration = { name: 'Performance, calibration', render: screen('performance-calibration') };

export const Hiring = { name: 'Hiring, overview', render: screen('hiring') };
export const HiringJobs = { name: 'Hiring, jobs', render: screen('hiring-jobs') };
export const HiringJob = { name: 'Hiring, job board', render: screen('hiring-job-j101') };
export const HiringCandidate = { name: 'Hiring, candidate', render: screen('hiring-candidate-ishaan-verma') };
export const HiringScorecards = { name: 'Hiring, candidate scorecards', render: screen('hiring-candidate-ishaan-verma--scorecards') };
export const HiringInterviews = { name: 'Hiring, interviews', render: screen('hiring-interviews') };

export const Onboarding = { name: 'Onboarding, joiners', render: screen('onboarding') };
export const OnboardingJoiner = { name: 'Onboarding, one joiner', render: screen('onboarding-plan-kavya') };
export const Offboarding = { name: 'Onboarding, offboarding', render: screen('onboarding-offboarding') };
export const OffboardingExit = { name: 'Onboarding, one exit', render: screen('onboarding-exit-gaurav-shah') };

export const Documents = { name: 'Documents, all', render: screen('documents') };
export const DocumentsSignatures = { name: 'Documents, signatures', render: screen('documents-signatures') };
export const DocumentsRequests = { name: 'Documents, requests', render: screen('documents-requests') };
export const DocumentsTemplates = { name: 'Documents, templates and letters', render: screen('documents-templates') };
export const DocumentsPolicies = { name: 'Documents, company policies', render: screen('documents-policies') };

export const Attendance = { name: 'Attendance, today', render: screen('attendance') };
export const AttendanceTimesheets = { name: 'Attendance, timesheets', render: screen('attendance-timesheets') };
export const AttendanceRegularisation = { name: 'Attendance, regularisation', render: screen('attendance-regularisation') };
export const AttendanceShifts = { name: 'Attendance, shifts', render: screen('attendance-shifts') };
export const AttendanceReports = { name: 'Attendance, reports', render: screen('attendance-reports') };
export const AttendancePolicy = { name: 'Attendance, policy', render: screen('attendance-policy') };

/* My space: every person's own home. As HR it is one more area; "View as" a manager or an employee makes it Home. */
export const MySpace = { name: 'My space, home (HR)', render: screen('me') };
export const MyPay = { name: 'My space, pay', render: screen('me-pay') };
export const MyTimeOff = { name: 'My space, time off', render: screen('me-timeoff') };
export const MyAttendance = { name: 'My space, attendance', render: screen('me-attendance') };
export const MyGrowth = { name: 'My space, growth', render: screen('me-growth') };
export const MyDocuments = { name: 'My space, documents', render: screen('me-documents') };
export const MyProfile = { name: 'My space, profile', render: screen('me-profile') };
export const EmployeeHome = { name: 'View as employee, home', render: screen('me', { persona: 'employee' }) };
export const EmployeeNoAccess = { name: 'View as employee, no access to Payroll', render: screen('payroll', { persona: 'employee' }) };
export const ManagerHome = { name: 'View as manager, home', render: screen('me', { persona: 'manager' }) };
export const ManagerTeam = { name: 'View as manager, team', render: screen('me-team', { persona: 'manager' }) };
export const ManagerReview = { name: 'View as manager, writes a review', render: screen('me-review-riya-bhat', { persona: 'manager' }) };
export const EmployeeLetter = { name: 'View as employee, reads a letter to sign', render: screen('me-documents-doc-d30', { persona: 'employee' }) };

export const Chat = { name: 'Chat, conversations', render: screen('chat') };
export const ChatGroup = { name: 'Chat, a group', render: screen('chat-c3') };
export const ChatDirect = { name: 'Chat, message a person', render: screen('chat-with-neha') };
export const ChatNew = { name: 'Chat, new message', render: screen('chat', { state: { mod: { chat: { dialog: 'new' } } } }) };
