// ============================================================
// Homey Kids D Shine — Config.gs
// ค่าคงที่ทั้งหมดของระบบ รวมไว้ที่เดียว
// ============================================================

// ── Spreadsheet ─────────────────────────────────────────────
// ID ของชีตไม่ได้เขียนไว้ในโค้ด แต่เก็บใน Script Properties
//
// เพราะสองเหตุผล
//   1. repo นี้เป็นสาธารณะ ไม่ควรประกาศว่าข้อมูลเด็กอยู่ไฟล์ไหน
//   2. ตอนนี้ deploy ด้วย clasp push จาก GitHub ซึ่งเขียนทับทุกไฟล์
//      ค่าที่พิมพ์ไว้ในคอนโซลจะหายทุกครั้งที่ push — เคยหายมาแล้วจริง
//   Script Properties ไม่ถูก push ทับ จึงเป็นที่ที่ถูกต้องของค่าแบบนี้
//
// ตั้งค่าครั้งเดียวที่ ⚙️ การตั้งค่าโครงการ › คุณสมบัติของสคริปต์
//   ชื่อ SPREADSHEET_ID   ค่า คือ id ที่อยู่กลาง URL ของชีต
// ถ้าหน้านั้นขึ้นว่าแก้ไม่ได้เพราะมี property เกิน 50 ตัว ให้รัน setSheetId()
// ใน Setup.gs แทน
var SHEET_ID_CACHED = '';
function sheetId() {
  if (SHEET_ID_CACHED) return SHEET_ID_CACHED;
  const id = PropertiesService.getScriptProperties().getProperty('SPREADSHEET_ID');
  if (id) SHEET_ID_CACHED = id;
  if (!id) {
    throw new Error('ยังไม่ได้ตั้งค่า SPREADSHEET_ID ใน Script Properties ' +
      'ของโปรเจกต์ Apps Script — ดูวิธีในหัวเรื่อง Spreadsheet ของ Config.gs');
  }
  return id;
}

// ── เวอร์ชันของโค้ดหลังบ้าน ─────────────────────────────────
// เปิด URL ที่ลงท้ายด้วย /exec ในเบราว์เซอร์แล้วจะเห็นค่านี้
// ใช้ตอบคำถามว่า "วางโค้ดแล้วแต่ Deploy เวอร์ชันใหม่หรือยัง"
// เพราะ Apps Script ยังเสิร์ฟโค้ดเวอร์ชันเดิมจนกว่าจะกด Deploy ใหม่
// เพิ่มเลขนี้ทุกครั้งที่แก้โค้ดหลังบ้าน
const APP_VERSION = 'phase10.2';

// ── Timezone ────────────────────────────────────────────────
// ทุกวันที่ในระบบต้องอ้างอิงเวลาไทย ห้ามใช้ toISOString() ตรง ๆ
const TZ = 'Asia/Bangkok';

// ── ชื่อชีต ─────────────────────────────────────────────────
const SHEET = {
  USERS:        'Users',
  PARENTS:      'Parents',
  CHILDREN:     'Children',
  TRAINERS:     'Trainers',
  COURSES:      'Courses',
  ENROLLMENTS:  'Enrollments',
  SESSIONS:     'Sessions',
  ACTIVITIES:   'Activities',
  PAYMENTS:     'Payments',
  PAYOUTS:      'Payouts',
  FEEPAYMENTS:  'FeePayments',
  SETTINGS:     'Settings',
  RECEIPTS:     'Receipts',
  PHOTOS:       'Photos',
  CONSENT:      'PdpaConsent',
  REQUESTS:     'PdpaRequests',
  CLOSES:       'MonthCloses',
  EXPENSES:     'Expenses',
  EXPCATS:      'ExpenseCats',
  RECURRING:    'ExpenseRecurring',
  AUDIT:        'AuditLog',
};

// ── โครงสร้างคอลัมน์ของแต่ละชีต ─────────────────────────────
// ลำดับในนี้คือลำดับคอลัมน์จริงในชีต
const SCHEMA = {
  [SHEET.USERS]: [
    'id', 'email', 'password', 'role', 'name', 'phone',
    'active', 'lineUserId', 'googleId', 'createdAt', 'updatedAt',
    // การยืนยันตัวตนทางอีเมล — ผู้ดูแลระบบไม่ได้ตั้งรหัสผ่านให้แล้ว
    // สร้างบัญชีแล้วระบบส่งลิงก์ไปที่อีเมล เจ้าตัวเปิดลิงก์แล้วตั้งรหัสเอง
    // inviteToken เก็บเป็นค่าที่ผ่านการ hash แล้ว ของจริงอยู่ในอีเมลเท่านั้น
    'verified', 'inviteToken', 'inviteExpires',
    // เข้าสู่ระบบล่าสุด ไว้ดูว่าบัญชีไหนส่งลิงก์ไปแล้วยังไม่เคยเปิดใช้
    'lastLoginAt',
  ],
  [SHEET.PARENTS]: [
    'id', 'userId', 'name', 'nickname', 'phone', 'phoneAlt',
    'email', 'lineId', 'address', 'receiptName', 'taxId',
    'createdAt', 'updatedAt',
  ],
  [SHEET.CHILDREN]: [
    'id', 'parentId', 'parentRelation', 'name', 'nickname', 'dob', 'gender',
    'weight', 'height', 'bloodType', 'medicalConditions',
    'foodAllergy', 'drugAllergy', 'medications', 'physicalLimitation',
    'emergencyName', 'emergencyPhone', 'emergencyRelation',
    'doctorName', 'doctorPhone',
    'school', 'trainingGoal', 'notes',
    'createdAt', 'updatedAt',
  ],
  [SHEET.TRAINERS]: [
    'id', 'userId', 'name', 'phone', 'specialization', 'active',
    'createdAt', 'updatedAt',
    // คอร์สที่ผู้ฝึกสอนคนนี้รับสอน เก็บเป็นรายการ id คั่นด้วยจุลภาค
    // ลงนัดได้เฉพาะผู้ฝึกสอนที่มีคอร์สนั้นอยู่ในรายการ
    'courseIds',
    // บัญชีรับค่าสอน ใช้ในหน้าการเงิน
    'bankName', 'bankAccountNo', 'bankAccountName',
    // อัตราค่าสอนเฉพาะของคนนี้ เก็บเป็น courseId:จำนวนเงิน คั่นด้วยจุลภาค
    // คอร์สไหนไม่ได้ระบุไว้ ใช้ trainerFee ของคอร์สนั้นเป็นค่าตั้งต้น
    'feeOverrides',
  ],
  [SHEET.COURSES]: [
    'id', 'name', 'description', 'category',
    'totalSessions', 'price', 'trainerFee', 'durationMin', 'active',
    'createdAt', 'updatedAt',
  ],
  [SHEET.ENROLLMENTS]: [
    'id', 'childId', 'courseId', 'totalSessions',
    'startDate', 'expireDate', 'status', 'notes',
    'createdAt', 'updatedAt',
    // ราคาที่ตกลงกันจริงของรายการนี้ อาจต่างจากราคาตั้งของคอร์ส
    // เช่น ลดให้พี่น้อง หรือซื้อจำนวนครั้งไม่เท่าแพ็กเกจมาตรฐาน
    'price',
    // ── ผู้สอนประจำ (Phase 8) ──────────────────────────────
    // ผู้สอนไม่ได้ผูกกับคอร์ส เพราะคอร์สเดียวกันเด็กคนละคนอาจคนละครู
    // แต่ผูกกับการลงทะเบียน คือเด็กคนนี้ในคอร์สนี้ใครสอน
    // คาบไหนที่ trainerId ไม่ตรงกับตรงนี้ คือคาบที่มีคนสอนแทน
    // ว่าง = ยังไม่ได้กำหนด ให้อนุมานจากผู้สอนที่ลงคาบให้มากที่สุด
    'trainerId',
  ],
  [SHEET.SESSIONS]: [
    'id', 'enrollmentId', 'trainerId', 'date', 'startTime', 'endTime',
    'status', 'location', 'notes', 'cancelReason',
    'createdAt', 'updatedAt',
    // รอบจ่ายค่าสอนที่คาบนี้ถูกรวมเข้าไปแล้ว ว่าง = ยังไม่ได้จ่าย
    // เด็กหลายคนในคาบเดียวกันจะได้ payoutId เดียวกันทุกแถว
    'payoutId',
    // ── การเช็กชื่อ (Phase 7) ──────────────────────────────
    // หนึ่งแถวในชีตนี้คือเด็กหนึ่งคนในคาบหนึ่งคาบอยู่แล้ว
    // การมาเรียนจึงเก็บเป็นคอลัมน์ตรงนี้ได้เลย ไม่ต้องมีชีตแยก
    //
    // attendance ว่าง = ยังไม่มีใครเช็ก ซึ่งต่างจากขาดเรียน
    // คาบที่ผ่านวันไปแล้วแต่ยังว่างอยู่จะขึ้นในรายการค้างเช็ก
    'attendance', 'attendanceNote', 'attendanceAt',
    // ขาดเรียนแล้วจะได้ makeupStatus เป็น pending รอผู้ดูแลระบบตัดสิน
    // ระบบไม่ตัดสินเอง เพราะแต่ละเคสเงื่อนไขไม่เหมือนกัน
    'makeupStatus', 'makeupOfId', 'decidedAt', 'decidedBy',
  ],
  [SHEET.ACTIVITIES]: [
    // summary, skills, nextGoal เป็นบันทึกของคาบ ทุกคนในคาบได้ค่าเดียวกัน
    // rating กับ note เป็นผลรายคน เพราะเด็กแต่ละคนตอบสนองไม่เหมือนกัน
    'id', 'sessionId', 'trainerId', 'summary', 'skills', 'rating',
    'nextGoal', 'createdAt', 'updatedAt',
    'note',
  ],
  // ชีตเดิมจากตอนออกแบบครั้งแรก คิดเป็นรายนัด ไม่ได้ใช้งานจริง
  // ของจริงใช้ Payouts ข้างล่างแทน เพราะจ่ายเป็นรอบและคิดเป็นรายคาบ ไม่ใช่รายเด็ก
  // ไม่ลบทิ้งเพื่อไม่ให้คอลัมน์ของชีตอื่นเลื่อน
  [SHEET.PAYMENTS]: [
    'id', 'sessionId', 'trainerId', 'amount', 'status',
    'method', 'proofPhotoId', 'paidAt', 'note',
    'createdAt', 'updatedAt',
  ],

  // รอบจ่ายค่าสอน หนึ่งแถวคือการจ่ายหนึ่งครั้งให้ผู้สอนหนึ่งคน
  // amount เก็บยอดที่คิดได้ตอนปิดรอบ ไม่คำนวณใหม่ตอนเปิดดู
  // เพราะอัตราค่าสอนอาจถูกแก้ทีหลัง แล้วยอดที่จ่ายไปแล้วจะเพี้ยน
  // amount คือยอดที่จ่ายออกจริง ส่วน gross withheld topup เก็บไว้อธิบายว่า
  // ยอดนั้นมาจากไหน ผู้สอนถามย้อนหลังว่าทำไมได้เท่านี้ ต้องตอบได้จากแถวเดียว
  // ไม่ใช่ต้องไปคำนวณใหม่จากค่าตั้งปัจจุบัน ซึ่งอาจเปลี่ยนไปแล้วตั้งแต่วันนั้น
  [SHEET.PAYOUTS]: [
    'id', 'trainerId', 'periodStart', 'periodEnd',
    'classCount', 'amount', 'status',
    'method', 'reference', 'note',
    'paidAt', 'paidBy', 'createdAt', 'updatedAt',
    'gross', 'withheldPct', 'withheld', 'topup',
  ],

  // เงินที่รับจากผู้ปกครอง หนึ่งแถวคือรับเงินหนึ่งครั้ง
  // ผูกกับรายการลงทะเบียน เพราะราคาตกลงกันที่ระดับนั้น ไม่ใช่ระดับคอร์ส
  // แบ่งจ่ายได้ไม่จำกัดงวด ยอดค้างคำนวณจาก price ลบผลรวมของแถวในชีตนี้
  // ไม่เก็บสถานะไว้ในคอลัมน์ เพราะสถานะที่เก็บไว้จะไม่ตรงกับยอดจริงทันทีที่มีการรับเงินเพิ่ม
  [SHEET.FEEPAYMENTS]: [
    'id', 'enrollmentId', 'amount', 'method', 'reference', 'note',
    'paidAt', 'recordedBy', 'createdAt', 'updatedAt',
    // รับเงินก้อนเดียวที่ลงหลายรายการจะใช้ batchId ร่วมกัน
    // เก็บไว้เพราะเงินโอนครั้งเดียวควรออกใบเสร็จใบเดียว ไม่ใช่สี่ใบ
    // เงินสดไม่มีเลขอ้างอิงให้จับคู่ย้อนหลัง ต้องมีตัวผูกของมันเอง
    'batchId',
    // ยืนยันว่าเงินเข้าบัญชีจริง ไม่ใช่แค่มีสลิป
    // ระบบไม่ได้เชื่อมกับธนาคาร คนเปิดแอปธนาคารดูแล้วติ๊กเอง
    // มีไว้กันสลิปปลอมและกรณีโอนไม่สำเร็จแต่สลิปขึ้นแล้ว
    'confirmedAt', 'confirmedBy',
  ],

  // ปิดเดือนแล้วล็อก ไม่ให้บันทึกเงินย้อนเข้าไปในเดือนที่ปิดไปแล้ว
  // ถ้าไม่ล็อก ตัวเลขที่เคยสรุปส่งผู้ทำบัญชีไปแล้วจะเปลี่ยนเองทีหลัง
  // โดยไม่มีใครรู้ว่าเปลี่ยนตอนไหนและเพราะอะไร
  [SHEET.CLOSES]: [
    'id', 'ym', 'closedAt', 'closedBy', 'note',
    'reopenedAt', 'reopenedBy', 'reopenReason',
    'createdAt', 'updatedAt',
  ],

  // รายจ่ายนอกเหนือจากค่าสอน (ค่าเช่า ค่าน้ำค่าไฟ อุปกรณ์ ฯลฯ)
  // ค่าสอนไม่อยู่ในชีตนี้ เพราะมาจาก Payouts อยู่แล้ว ใส่ซ้ำจะนับสองรอบ
  // amount คือเงินที่จ่ายออกจริง เหมือน Payouts.amount
  // gross คือยอดก่อนหัก ภาษีหัก ณ ที่จ่ายเก็บไว้อธิบายว่ายอดที่โอนน้อยกว่าบิลเพราะอะไร
  // หมวดอ้างด้วย categoryId ไม่ใช่ชื่อ แก้ชื่อหมวดแล้วรายการเก่าจะไม่หลุดหมวด
  // recurringId + recurringYm คือกุญแจกันรายการประจำถูกสร้างซ้ำในเดือนเดียวกัน
  [SHEET.EXPENSES]: [
    'id', 'date', 'categoryId', 'title', 'payee', 'method', 'reference',
    'gross', 'withheldPct', 'withheld', 'amount',
    'slipFileId', 'recurringId', 'recurringYm', 'note',
    'createdBy', 'createdAt', 'updatedAt',
  ],

  // หมวดรายจ่าย หมวดที่เคยมีรายการใช้แล้วลบไม่ได้ ซ่อนได้อย่างเดียว
  [SHEET.EXPCATS]: [
    'id', 'name', 'sort', 'hidden', 'createdAt', 'updatedAt',
  ],

  // แม่แบบรายการประจำ ไม่ใช่รายการจริง ตัวรายการของแต่ละเดือนคำนวณเอาจากแม่แบบนี้
  // amount เป็นศูนย์ = ยอดไม่คงที่ (ค่าน้ำค่าไฟ) ต้องให้คนกรอกยอดจริงตอนยืนยัน
  // skipYms คือเดือนที่ข้าม คั่นด้วยจุลภาค เช่น 2026-03,2026-04
  [SHEET.RECURRING]: [
    'id', 'categoryId', 'title', 'payee', 'method', 'amount',
    'day', 'auto', 'active', 'startYm', 'skipYms',
    'createdAt', 'updatedAt',
  ],

  // ค่าตั้งของศูนย์ เก็บเป็นคู่ชื่อ-ค่า ไม่ใช่คอลัมน์ละเรื่อง
  // เพิ่มค่าใหม่ได้โดยไม่ต้องแตะ schema และไม่ทำให้คอลัมน์เดิมเลื่อน
  // ใช้ id เป็นชื่อค่า เช่น promptpayId จะได้ readOne/updateRow ได้เลย
  [SHEET.SETTINGS]: [
    'id', 'value', 'updatedAt',
  ],
  // ใบเสร็จที่ออกแล้วต้องเก็บ "ค่าที่พิมพ์ลงกระดาษวันนั้น" ไม่ใช่อ้างอิงไปอ่านสด
  // ผู้ปกครองย้ายบ้าน ศูนย์เปลี่ยนชื่อ หรือคอร์สขึ้นราคา ใบเก่าต้องไม่เปลี่ยนตาม
  // เอกสารที่เนื้อหาเปลี่ยนย้อนหลังได้คือเอกสารที่ใช้ยืนยันอะไรไม่ได้เลย
  //
  // คอลัมน์ใหม่ต่อท้ายของเดิมเสมอ ชีตที่มีอยู่แล้วจะได้ไม่ต้องย้ายข้อมูล
  [SHEET.RECEIPTS]: [
    'id', 'enrollmentId', 'receiptNo', 'amount', 'issuedAt', 'issuedBy',
    'createdAt', 'updatedAt',
    'batchId', 'parentId', 'parentName', 'childName', 'trainerName', 'startDate',
    'items', 'discount', 'net', 'method', 'docKind',
    'status', 'voidedAt', 'voidedBy', 'voidReason',
  ],
  [SHEET.PHOTOS]: [
    'id', 'fileId', 'fileUrl', 'thumbUrl', 'fileName', 'mimeType',
    'category', 'linkedId', 'uploadedBy', 'uploadedAt', 'deleted',
    // รูปกิจกรรม (Photos.gs) เพิ่มต่อท้ายเสมอ
    // thumbFileId รูปย่อ · scope family=ส่งถึงผู้ปกครอง internal=ดูในศูนย์เท่านั้น · bytes ขนาดรูปเต็ม
    'thumbFileId', 'scope', 'bytes',
  ],
  [SHEET.CONSENT]: [
    'id', 'userId', 'userName', 'status', 'version',
    'userAgent', 'grantedAt', 'revokedAt',
  ],
  [SHEET.REQUESTS]: [
    'id', 'userId', 'userName', 'requestType', 'reason', 'status',
    'requestedAt', 'processedAt', 'processedBy', 'notes',
  ],
  [SHEET.AUDIT]: [
    'id', 'userId', 'action', 'target', 'targetId', 'at',
  ],
};

// ── สถานะที่ใช้ในระบบ ───────────────────────────────────────
const SESSION_STATUS = {
  SCHEDULED: 'scheduled',   // นัดแล้ว ยังไม่ถึงวัน หรือถึงแล้วแต่ยังไม่บันทึก
  COMPLETED: 'completed',   // สอนแล้ว + บันทึกกิจกรรมแล้ว
  CANCELLED: 'cancelled',   // ยกเลิก
};

// สถานะของรอบจ่ายค่าสอน
// ปิดรอบแล้วยอดจะถูกตรึงไว้ ยกเลิกได้เฉพาะรอบที่ยังไม่ได้โอน
const PAYOUT_STATUS = {
  PENDING: 'pending',   // ปิดรอบแล้ว รอโอน
  PAID:    'paid',      // โอนแล้ว มีเลขอ้างอิง
};

// สถานะการชำระค่าคอร์สของผู้ปกครอง คำนวณจากยอดที่รับมาแล้วเทียบกับราคา
// ไม่ได้เก็บเป็นคอลัมน์ เพราะต้องเปลี่ยนตามทุกครั้งที่รับเงินเพิ่ม
const FEE_STATUS = {
  NOPRICE: 'noprice',   // ยังไม่ได้ตั้งราคา คิดยอดค้างไม่ได้
  UNPAID:  'unpaid',    // ตั้งราคาแล้ว แต่ยังไม่ได้รับเงินเลย
  PARTIAL: 'partial',   // รับมาบางส่วน
  PAID:    'paid',      // ครบแล้ว
};

// ── การมาเรียนของเด็กรายคน ──────────────────────────────────
// ค่าว่างแปลว่ายังไม่มีใครเช็ก ไม่ใช่ขาดเรียน สองอย่างนี้ต้องแยกให้ขาด
const ATTENDANCE = {
  PRESENT: 'present',   // มาเรียน
  LATE:    'late',      // มาสาย แต่ได้เรียน นับว่าใช้คาบ
  ABSENT:  'absent',    // ไม่มา
};

// ── ผลการตัดสินของคาบที่ขาด ─────────────────────────────────
// ระบบไม่ตัดสินเอง ขาดแล้วเข้าคิว pending ให้ผู้ดูแลระบบเลือกเป็นเคส ๆ
// ศูนย์เล็กแต่ละเคสเงื่อนไขไม่เหมือนกัน กฎเดียวจะผิดเสมอกับอีกครึ่งหนึ่งของเคส
const MAKEUP = {
  PENDING:     'pending',       // ขาดแล้ว ยังไม่ตัดสิน
  CREDITED:    'credited',      // คืนคาบให้ ยังไม่ได้นัดใหม่
  RESCHEDULED: 'rescheduled',   // คืนคาบและนัดใหม่ให้แล้ว
  CHARGED:     'charged',       // ตัดคาบไปเลย
};

const ROLE = { ADMIN: 'admin', TRAINER: 'trainer', PARENT: 'parent' };

// ── อายุ session token (วินาที) ─────────────────────────────
const SESSION_TTL = 12 * 60 * 60;   // 12 ชั่วโมง

// ── การยืนยันตัวตนทางอีเมล ──────────────────────────────────
// ชื่อศูนย์และที่อยู่หน้าเว็บ ใช้ประกอบลิงก์และหัวจดหมายในอีเมลยืนยัน
//
// ⚠️ SITE_URL คือที่อยู่ของ "หน้าเว็บ" ที่ index.html วางอยู่
//    ไม่ใช่ URL ที่ลงท้ายด้วย /exec ของ Apps Script
//    เพราะ /exec ตอบกลับเป็น JSON ของ API คนที่กดลิงก์ในอีเมลจะเห็นแค่ตัวหนังสือ
//    ไม่ใช่ฟอร์มตั้งรหัสผ่าน ค่านี้ต้องตรงกับค่า SITE_URL ใน js/config.js
const CENTER_NAME = 'Homey Kids D Shine';
const SITE_URL    = 'https://earthlk.github.io/HomeKidsDShine/';

// ลิงก์ยืนยันมีอายุ 72 ชั่วโมง หมดแล้วให้ผู้ดูแลระบบกดส่งใหม่
const INVITE_TTL_HOURS = 72;

// ลิงก์ลืมรหัสผ่านอายุสั้นกว่ามาก เพราะเจ้าตัวเป็นคนกดขอเองและกดแล้วเปิดเลย
// ยิ่งอายุสั้น ยิ่งเหลือเวลาให้คนอื่นที่บังเอิญเห็นอีเมลเอาไปใช้น้อยลง
const RESET_TTL_MINUTES = 60;

// ขอลิงก์ลืมรหัสผ่านซ้ำได้ทุกกี่วินาที กันคนยิงถล่มอีเมลคนอื่นเล่น
const RESET_COOLDOWN_SEC = 120;

// ── ใบเสร็จ ─────────────────────────────────────────────────
// ค่าตั้งต้นถอดจากฟอร์มกระดาษที่ศูนย์ใช้อยู่จริง ไม่ได้ตั้งขึ้นเอง
// เลขสี่หลักเปล่า ๆ และตารางหกบรรทัด เปลี่ยนได้ในหน้าตั้งค่า
// ── เงื่อนไขการจ้างผู้สอน ───────────────────────────────────
// ศูนย์จ่ายรายคาบอยู่แล้วตอนเริ่มใช้ระบบ ค่าตั้งต้นจึงเป็นแบบนั้น
// เด็กไม่มาทั้งคาบตั้งต้นเป็นจ่ายเต็ม เพราะผู้สอนมารอตามนัดแล้ว
// การไม่จ่ายเป็นการตัดสินใจที่ต้องเลือกเอง ไม่ใช่สิ่งที่ระบบทำให้เงียบ ๆ
const HIRE_MODEL      = 'perClass';
const HIRE_ABSENT_ALL = 'full';
const HIRE_SUBSTITUTE = 'actual';
const HIRE_HEAD_FROM  = 1;

const RECEIPT_NO_FORMAT = '{ลำดับ4หลัก}';
const RECEIPT_NO_DIGITS = 4;
const RECEIPT_ROWS      = 6;

// ── OAuth (ยังไม่เปิดใช้ใน Phase 1 — เก็บไว้ต่อ Phase หลัง) ──
const LINE_LOGIN_CLIENT_ID     = '2010560028';
const LINE_LOGIN_CLIENT_SECRET = '';   // เติมตอนเปิดใช้ LINE Login
const LINE_OA_ACCESS_TOKEN     = '';   // เติมตอนเปิดใช้แจ้งเตือน
const GOOGLE_CLIENT_ID         = '95133922597-jdq0a4i4jc19thdjf32nrtjl2g2qlvbj.apps.googleusercontent.com';
