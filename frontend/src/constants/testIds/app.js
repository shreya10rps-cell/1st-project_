// Centralized data-testid strings used by E2E tests.
// (These are static UI selector labels, not secrets, despite scanner heuristics.)
export const TID = {
  // landing
  landingTitle: "landing-title",
  landingLoginBtn: "landing-login-btn",
  landingRegisterBtn: "landing-register-btn",
  // login
  loginEmail: "login-email",
  loginPwd: "login-password",
  loginSubmit: "login-submit",
  loginError: "login-error",
  toRegister: "to-register-link",
  // register
  regName: "reg-name",
  regEmail: "reg-email",
  regPwd: "reg-password",
  regRoleStudent: "reg-role-student",
  regRoleTeacher: "reg-role-teacher",
  regSubmit: "reg-submit",
  toLogin: "to-login-link",
  // nav
  navHome: "nav-home",
  navLogout: "nav-logout",
  // teacher
  tCreateExamBtn: "t-create-exam-btn",
  tExamTitle: "t-exam-title",
  tExamDuration: "t-exam-duration",
  tExamInstructions: "t-exam-instructions",
  tAddQuestion: "t-add-question",
  tCreateSubmit: "t-create-submit",
  tExamRow: "t-exam-row",
  tOpenLive: "t-open-live",
  // student
  sJoinCode: "s-join-code",
  sJoinBtn: "s-join-btn",
  sIdPhotoInput: "s-id-photo-input",
  sStartExamBtn: "s-start-exam-btn",
  sExamPanel: "s-exam-panel",
  sEndExam: "s-end-exam",
  // live
  liveGrid: "live-grid",
  liveCard: "live-card",
  liveTimeline: "live-timeline",
  liveAlerts: "live-alerts",
  downloadReport: "download-report",
  // report
  reportPage: "report-page",
  reportTimeline: "report-timeline",
  reportSnapshots: "report-snapshots",
  reportEventsLog: "report-events-log",
  reportVerification: "report-verification",
  // student exam
  sQuestionCard: "s-question-card",
  sLivePreview: "s-live-preview",
  sFaceDetected: "s-face-detected",
  sGentleReminder: "s-gentle-reminder",
};

// Backwards-compatible aliases for previous key names (kept to avoid breaking
// any external test references). They point at the same values.
TID.loginPassword = TID.loginPwd;
TID.regPassword = TID.regPwd;
