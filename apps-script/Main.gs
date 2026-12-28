// ============================================================
// Homey Kids D Shine — Main.gs
// จุดรับ request ทั้งหมด + ตารางเส้นทาง action
// ============================================================
//
// รูปแบบผลลัพธ์ที่ส่งกลับ frontend มีแค่สองแบบเท่านั้น:
//   สำเร็จ  → { ok: true,  data: ... }
//   ล้มเหลว → { ok: false, message: 'ข้อความภาษาไทย', code: '...' }
//
// ฝั่ง frontend จึงมีฟังก์ชันเรียก API ตัวเดียว ไม่ต้องมี api()/apiRaw()
// แยกกันแบบเดิมที่ทำให้ error หายไปเงียบ ๆ
// ============================================================

// เปิด URL นี้ในเบราว์เซอร์ได้เลย ใช้ดูว่าเวอร์ชันที่ Deploy ไว้เป็นตัวไหน
// actions บอกว่าโค้ดที่เสิร์ฟอยู่ตอนนี้รู้จักคำสั่งอะไรบ้าง
// ถ้าไม่เห็นคำสั่งที่เพิ่งเพิ่ม แปลว่ายังไม่ได้ Deploy เวอร์ชันใหม่
function doGet(e) {
  return json({ ok: true, data: {
    service: 'Homey Kids D Shine API',
    version: APP_VERSION,
    time:    nowTH(),
    actions: Object.keys(ROUTES).sort(),
  } });
}

function doPost(e) {
  // frontend ส่งมาเป็น text/plain เพื่อเลี่ยง CORS preflight ที่ GAS ไม่รองรับ
  let body;
  try {
    body = JSON.parse(e.postData.contents);
  } catch (err) {
    return json({ ok: false, message: 'รูปแบบข้อมูลไม่ถูกต้อง', code: 'BAD_JSON' });
  }

  try {
    return json(route(body));
  } catch (err) {
    Logger.log('ERROR [' + body.action + '] ' + err.message + '\n' + err.stack);
    return json({ ok: false, message: err.message || 'ระบบขัดข้อง', code: 'SERVER_ERROR' });
  }
}

function json(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

// ── เส้นทางหลัก ─────────────────────────────────────────────
function route(body) {
  // Apps Script สร้าง context ใหม่ทุกคำขออยู่แล้ว แคชจึงว่างเองตั้งแต่ต้น
  // แต่ล้างตรงนี้ด้วย เพราะ harness ที่ใช้ทดสอบรันหลายคำขอใน context เดียว
  // ถ้าไม่ล้าง การทดสอบจะเห็นข้อมูลเก่าแล้วบอกว่าผ่านทั้งที่ของจริงจะพัง
  clearSheetCache();

  const action  = body.action;
  const payload = body.payload || {};

  // action ที่ไม่ต้องล็อกอิน
  if (action === 'login')  return login(body.email, body.password);
  if (action === 'ping')   return { ok: true, data: { time: nowTH() } };

  // ยืนยันอีเมลตั้งรหัสครั้งแรก — ตอนนี้เจ้าตัวยังไม่มีรหัสจึงล็อกอินไม่ได้
  // ตัว token ในลิงก์ทำหน้าที่พิสูจน์ตัวตนแทน ใช้ได้ครั้งเดียวแล้วถูกลบ
  // ใช้ชื่อ invite ไม่ใช้ token เพราะ body.token คือ session ของคนที่ล็อกอินแล้ว
  if (action === 'checkInvite')  return checkInvite(body.invite);
  if (action === 'acceptInvite') return acceptInvite(body.invite, body.password, body.confirm);

  // ลืมรหัสผ่าน — เจ้าตัวกรอกอีเมลเอง ตอบข้อความเดียวกันเสมอ
  // ไม่ว่าจะมีอีเมลนั้นในระบบหรือไม่ เพื่อไม่ให้คนนอกไล่เดารายชื่อสมาชิก
  if (action === 'requestReset') return requestReset(body.email);

  // action ที่เหลือต้องมี token ที่ยังไม่หมดอายุ
  const sess = validateToken(body.token);
  if (!sess) {
    return { ok: false, message: 'เซสชันหมดอายุ เข้าสู่ระบบใหม่อีกครั้ง', code: 'UNAUTHORIZED' };
  }

  const handler = ROUTES[action];
  if (!handler) {
    return { ok: false, message: 'ไม่รู้จักคำสั่ง: ' + action, code: 'UNKNOWN_ACTION' };
  }

  // ตรวจสิทธิ์ตาม role ที่กำหนดไว้ในตาราง
  if (handler.roles && handler.roles.indexOf(sess.role) === -1) {
    return { ok: false, message: 'บัญชีนี้ไม่มีสิทธิ์ใช้งานส่วนนี้', code: 'FORBIDDEN' };
  }

  return { ok: true, data: handler.fn(sess, payload) };
}

// ── ตารางเส้นทาง ────────────────────────────────────────────
// roles ว่าง = ทุก role ที่ล็อกอินแล้วเรียกได้ (ตัว handler กรองข้อมูลตาม role เอง)
// Phase 1 มีแค่ auth + dashboard เปล่า ๆ — Phase ถัดไปค่อยเพิ่มทีละกลุ่ม
const ROUTES = {
  logout:         { fn: (s)    => logout_(s) },
  getMe:          { fn: (s)    => getMe(s) },
  updateMe:       { fn: (s, p) => updateMe(s, p) },
  changePassword: { fn: (s, p) => changePassword(s, p) },
  getDashboard:   { fn: (s)    => getDashboard(s) },

  // Phase 2 — ผู้ปกครองและเด็ก
  getPeople:        { fn: (s)    => getPeople(s) },
  // ผู้ปกครองแก้ข้อมูลของตัวเองและบุตรหลานได้ ตัวฟังก์ชันตรวจความเป็นเจ้าของเอง
  saveParent:       { fn: (s, p) => saveParent(s, p) },
  saveChild:        { fn: (s, p) => saveChild(s, p) },
  createFamily:     { roles: [ROLE.ADMIN], fn: (s, p) => createFamily(s, p) },
  removeParent:     { roles: [ROLE.ADMIN], fn: (s, p) => removeParent(s, p) },
  removeChild:      { roles: [ROLE.ADMIN], fn: (s, p) => removeChild(s, p) },

  // Phase 3 — คอร์สและการลงทะเบียน
  getCourseBoard:       { fn: (s)    => getCourseBoard(s) },
  getMyCourseDetail:    { roles: [ROLE.TRAINER], fn: (s, p) => getMyCourseDetail(s, p) },
  saveCourse:           { roles: [ROLE.ADMIN], fn: (s, p) => saveCourse(s, p) },
  toggleCourse:         { roles: [ROLE.ADMIN], fn: (s, p) => toggleCourse(s, p) },
  removeCourse:         { roles: [ROLE.ADMIN], fn: (s, p) => removeCourse(s, p) },
  saveEnrollment:       { roles: [ROLE.ADMIN], fn: (s, p) => saveEnrollment(s, p) },
  setEnrollmentTrainer: { roles: [ROLE.ADMIN], fn: (s, p) => setEnrollmentTrainer(s, p) },
  closeEnrollment:      { roles: [ROLE.ADMIN], fn: (s, p) => closeEnrollment(s, p) },
  removeEnrollment:     { roles: [ROLE.ADMIN], fn: (s, p) => removeEnrollment(s, p) },

  // Phase 4 — ตารางนัด
  getSchedule:     { fn: (s, p) => getSchedule(s, p) },
  getScheduleMeta: { roles: [ROLE.ADMIN], fn: (s)    => getScheduleMeta(s) },
  saveSession:     { roles: [ROLE.ADMIN], fn: (s, p) => saveSession(s, p) },
  cancelSession:   { roles: [ROLE.ADMIN], fn: (s, p) => cancelSession(s, p) },
  removeSession:   { roles: [ROLE.ADMIN], fn: (s, p) => removeSession(s, p) },

  // Phase 5 — บันทึกกิจกรรม
  getActivityBoard: { fn: (s) => getActivityBoard(s) },   // ตัวฟังก์ชันกรองตามสิทธิ์เอง
  saveActivity:     { roles: [ROLE.ADMIN, ROLE.TRAINER], fn: (s, p) => saveActivity(s, p) },
  removeActivity:   { roles: [ROLE.ADMIN],               fn: (s, p) => removeActivity(s, p) },

  // รูปในบันทึกกิจกรรม — ตัวฟังก์ชันตรวจสิทธิ์รายใบเอง (ผู้ปกครองดูได้เฉพาะรูปของบุตรหลาน)
  uploadActivityPhoto:   { roles: [ROLE.ADMIN, ROLE.TRAINER], fn: (s, p) => uploadActivityPhoto(s, p) },
  deleteActivityPhoto:   { roles: [ROLE.ADMIN, ROLE.TRAINER], fn: (s, p) => deleteActivityPhoto(s, p) },
  setActivityPhotoScope: { roles: [ROLE.ADMIN, ROLE.TRAINER], fn: (s, p) => setActivityPhotoScope(s, p) },
  // รูปประจำตัว — แก้ได้เฉพาะผู้ดูแลกับผู้ปกครอง (ตัวฟังก์ชันตรวจว่าเป็นของครอบครัวตัวเองจริง)
  setPersonPhoto:        { roles: [ROLE.ADMIN, ROLE.PARENT], fn: (s, p) => setPersonPhoto(s, p) },
  removePersonPhoto:     { roles: [ROLE.ADMIN, ROLE.PARENT], fn: (s, p) => removePersonPhoto(s, p) },
  getPhotoThumbs:        { fn: (s, p) => getPhotoThumbs(s, p) },
  getPhoto:              { fn: (s, p) => getPhoto(s, p) },

  // Phase 6 — การเงิน
  // ผู้ฝึกสอนเปิดหน้าการเงินได้ แต่เห็นเฉพาะของตัวเอง ตัวฟังก์ชันกรองเอง
  // เงินออก — ค่าสอนของผู้ฝึกสอน
  getFinanceBoard: { roles: [ROLE.ADMIN, ROLE.TRAINER], fn: (s, p) => getFinanceBoard(s, p) },
  getPayoutDetail: { roles: [ROLE.ADMIN, ROLE.TRAINER], fn: (s, p) => getPayoutDetail(s, p) },
  createPayout:    { roles: [ROLE.ADMIN], fn: (s, p) => createPayout(s, p) },
  markPayoutPaid:  { roles: [ROLE.ADMIN], fn: (s, p) => markPayoutPaid(s, p) },
  cancelPayout:    { roles: [ROLE.ADMIN], fn: (s, p) => cancelPayout(s, p) },

  // เงินเข้า — ค่าคอร์สจากผู้ปกครอง ตัวฟังก์ชันกรองตามสิทธิ์เอง
  getIncomeBoard:  { roles: [ROLE.ADMIN, ROLE.PARENT], fn: (s, p) => getIncomeBoard(s, p) },
  getPayQR:        { roles: [ROLE.ADMIN, ROLE.PARENT], fn: (s, p) => getPayQR(s, p) },
  getSettings:     { roles: [ROLE.ADMIN, ROLE.PARENT], fn: (s)    => getSettings(s) },
  getSystemInfo:   { roles: [ROLE.ADMIN], fn: (s, p) => getSystemInfo(s) },
  saveSettings:    { roles: [ROLE.ADMIN], fn: (s, p) => saveSettings(s, p) },
  recordPayment:   { roles: [ROLE.ADMIN], fn: (s, p) => recordPayment(s, p) },
  recordPayments:  { roles: [ROLE.ADMIN], fn: (s, p) => recordPayments(s, p) },
  removePayment:   { roles: [ROLE.ADMIN], fn: (s, p) => removePayment(s, p) },

  // เริ่มต้นระบบครั้งแรก
  getSetupState:   { roles: [ROLE.ADMIN], fn: (s)    => getSetupState(s) },

  // รอบบัญชี ยอดยกมา และการกระทบยอดธนาคาร — ผู้ดูแลศูนย์เท่านั้น
  getAccounting:   { roles: [ROLE.ADMIN], fn: (s)    => getAccounting(s) },
  closeMonth:      { roles: [ROLE.ADMIN], fn: (s, p) => closeMonth(s, p) },
  reopenMonth:     { roles: [ROLE.ADMIN], fn: (s, p) => reopenMonth(s, p) },
  confirmPayment:  { roles: [ROLE.ADMIN], fn: (s, p) => confirmPayment(s, p) },

  // ใบเสร็จ — ผู้ปกครองเปิดดูใบของตัวเองได้ แต่ออกและยกเลิกเป็นของผู้ดูแล
  listReceipts:    { roles: [ROLE.ADMIN, ROLE.PARENT], fn: (s, p) => listReceipts(s, p) },
  issueReceipt:    { roles: [ROLE.ADMIN], fn: (s, p) => issueReceipt(s, p) },
  voidReceipt:     { roles: [ROLE.ADMIN], fn: (s, p) => voidReceipt(s, p) },

  // รายจ่ายนอกเหนือจากค่าสอน — ผู้ดูแลศูนย์เท่านั้นทุกคำสั่ง
  getExpenses:     { roles: [ROLE.ADMIN], fn: (s)    => getExpenses(s) },
  saveExpense:     { roles: [ROLE.ADMIN], fn: (s, p) => saveExpense(s, p) },
  deleteExpense:   { roles: [ROLE.ADMIN], fn: (s, p) => deleteExpense(s, p) },
  confirmRecurring: { roles: [ROLE.ADMIN], fn: (s, p) => confirmRecurring(s, p) },
  skipRecurring:   { roles: [ROLE.ADMIN], fn: (s, p) => skipRecurring(s, p) },
  uploadExpenseSlip: { roles: [ROLE.ADMIN], fn: (s, p) => uploadExpenseSlip(s, p) },
  removeExpenseSlip: { roles: [ROLE.ADMIN], fn: (s, p) => removeExpenseSlip(s, p) },
  getExpenseSlip:  { roles: [ROLE.ADMIN], fn: (s, p) => getExpenseSlip(s, p) },
  getExpenseSetup: { roles: [ROLE.ADMIN], fn: (s)    => getExpenseSetup(s) },
  saveExpenseCategory:   { roles: [ROLE.ADMIN], fn: (s, p) => saveExpenseCategory(s, p) },
  hideExpenseCategory:   { roles: [ROLE.ADMIN], fn: (s, p) => hideExpenseCategory(s, p) },
  deleteExpenseCategory: { roles: [ROLE.ADMIN], fn: (s, p) => deleteExpenseCategory(s, p) },
  saveRecurring:   { roles: [ROLE.ADMIN], fn: (s, p) => saveRecurring(s, p) },
  deleteRecurring: { roles: [ROLE.ADMIN], fn: (s, p) => deleteRecurring(s, p) },

  // สรุปการเงิน — รวมรายรับรายจ่ายของศูนย์ ผู้ดูแลระบบเท่านั้น
  getLedger:       { roles: [ROLE.ADMIN], fn: (s, p) => getLedger(s, p) },
  getFinanceAlerts:{ roles: [ROLE.ADMIN], fn: (s)    => getFinanceAlerts(s) },
  getFinanceTax:   { roles: [ROLE.ADMIN], fn: (s, p) => getFinanceTax(s, p) },

  // Phase 7 — เช็กชื่อและคาบชดเชย
  // ผู้ฝึกสอนเช็กชื่อคาบของตัวเองได้ แต่ตัดสินคาบที่ขาดเป็นงานของผู้ดูแลระบบ
  getAttendanceBoard: { roles: [ROLE.ADMIN, ROLE.TRAINER], fn: (s, p) => getAttendanceBoard(s, p) },
  getAlerts:          { roles: [ROLE.ADMIN, ROLE.TRAINER], fn: (s)    => getAlerts(s) },
  markAttendance:     { roles: [ROLE.ADMIN, ROLE.TRAINER], fn: (s, p) => markAttendance(s, p) },
  markAttendanceBulk: { roles: [ROLE.ADMIN, ROLE.TRAINER], fn: (s, p) => markAttendanceBulk(s, p) },
  decideMakeup:       { roles: [ROLE.ADMIN], fn: (s, p) => decideMakeup(s, p) },
  undoMakeup:         { roles: [ROLE.ADMIN], fn: (s, p) => undoMakeup(s, p) },

  // ข้อมูลส่วนบุคคล (PDPA) เฉพาะผู้ดูแลระบบ
  getPrivacy:         { roles: [ROLE.ADMIN], fn: (s)    => getPrivacy(s) },
  setConsent:         { roles: [ROLE.ADMIN], fn: (s, p) => setConsent(s, p) },
  savePdpaRequest:    { roles: [ROLE.ADMIN], fn: (s, p) => savePdpaRequest(s, p) },
  processPdpaRequest: { roles: [ROLE.ADMIN], fn: (s, p) => processPdpaRequest(s, p) },
  exportPersonal:     { roles: [ROLE.ADMIN], fn: (s, p) => exportPersonal(s, p) },
  getAuditTrail:      { roles: [ROLE.ADMIN], fn: (s)    => getAuditTrail(s) },

  // ผู้ใช้งานและผู้ฝึกสอน
  getUsers:        { roles: [ROLE.ADMIN], fn: (s)    => getUsers(s) },
  saveUser:        { roles: [ROLE.ADMIN], fn: (s, p) => saveUser(s, p) },
  toggleUser:      { roles: [ROLE.ADMIN], fn: (s, p) => toggleUser(s, p) },
  unlinkAccount:   { roles: [ROLE.ADMIN], fn: (s, p) => unlinkAccount(s, p) },
  getLinkTargets:  { roles: [ROLE.ADMIN], fn: (s)    => getLinkTargets(s) },
  resendInvite:    { roles: [ROLE.ADMIN], fn: (s, p) => resendInvite(s, p) },

  getTrainerBoard: { roles: [ROLE.ADMIN], fn: (s)    => getTrainerBoard(s) },
  saveTrainer:     { roles: [ROLE.ADMIN], fn: (s, p) => saveTrainer(s, p) },
  toggleTrainer:   { roles: [ROLE.ADMIN], fn: (s, p) => toggleTrainer(s, p) },
  removeTrainer:   { roles: [ROLE.ADMIN], fn: (s, p) => removeTrainer(s, p) },
};

// ห่อ logout ให้รับ session แทน token
//
// เดิมฟังก์ชันนี้เขียน audit แล้วตอบ success เฉย ๆ ไม่ได้เรียก logout()
// ที่ลบ session จริง กดออกจากระบบแล้ว token เดิมยังใช้ได้อีก 12 ชั่วโมง
// และค้างอยู่ใน ScriptProperties ตลอดไป
// เครื่องที่ยืมเขามาใช้แล้วกดออกจากระบบ จึงยังเข้าถึงข้อมูลเด็กได้อยู่
function logout_(sess) {
  audit(sess.userId, 'LOGOUT', 'user', sess.userId);
  logout(sess.token);
  return { success: true };
}

// ── Dashboard (Phase 1 ยังเป็นโครงเปล่า) ────────────────────
// Phase ถัดไปจะเติมตัวเลขจริงเมื่อมีข้อมูลนัดหมายและคอร์สแล้ว
// getDashboard ย้ายไปอยู่ Dashboard.gs แล้ว
