// ============================================================
// Homey Kids D Shine — Pdpa.gs
// ข้อมูลส่วนบุคคล: ความยินยอม · คำขอใช้สิทธิ์ · ประวัติการใช้งานระบบ
// ============================================================
//
// ทุกคำสั่งในไฟล์นี้เป็นของผู้ดูแลระบบเท่านั้น (บังคับที่ ROUTES ใน Main.gs)
//
// ความยินยอมเก็บเป็นประวัติ ไม่แก้แถวเดิม ให้ใหม่หรือถอนก็เพิ่มแถวใหม่
// สถานะปัจจุบันคือแถวล่าสุดของคนนั้น ย้อนดูได้เสมอว่าใครยินยอมเมื่อไหร่
// คอลัมน์ userId ในชีต PdpaConsent เก็บ id ของ "ผู้ปกครอง" (ชีต Parents)
// ไม่ใช่ id บัญชีผู้ใช้ เพราะความยินยอมมักเก็บเป็นกระดาษตอนสมัคร
// ก่อนที่ผู้ปกครองจะมีบัญชีเข้าระบบ
//
// ระบบไม่ลบข้อมูลให้อัตโนมัติ แม้เป็นคำขอลบ เพราะใบเสร็จและบัญชีการเงิน
// ต้องเก็บตามกฎหมายภาษี ผู้ดูแลตัดสินเป็นรายเคสแล้วบันทึกผลในคำขอ
// ============================================================

var PDPA_NOTICE_VERSION = '1.0';
var PDPA_DEADLINE_DAYS  = 30;     // ต้องตอบคำขอภายใน 30 วัน
var PDPA_AUDIT_LIMIT    = 200;

var PDPA_REQUEST_TYPES = {
  copy:    'ขอสำเนาข้อมูล',
  correct: 'ขอแก้ไขข้อมูล',
  delete:  'ขอลบข้อมูล',
  revoke:  'ถอนความยินยอม',
  object:  'คัดค้านการใช้ข้อมูล',
};
var PDPA_REQUEST_STATUS = ['pending', 'working', 'done', 'rejected'];

// ── วันที่ ───────────────────────────────────────────────────
function pdpaDaysBetween(fromYmd, toYmd) {
  const a = new Date(String(fromYmd).slice(0, 10) + 'T00:00:00Z').getTime();
  const b = new Date(String(toYmd).slice(0, 10) + 'T00:00:00Z').getTime();
  return Math.round((b - a) / 86400000);
}

// ความยินยอมล่าสุดของผู้ปกครองแต่ละคน
function pdpaLatestConsent() {
  const by = {};
  readAll(SHEET.CONSENT).forEach(c => {
    const k = String(c.userId);
    if (!by[k] || String(c.grantedAt) >= String(by[k].grantedAt)) by[k] = c;
  });
  return by;
}

// ── ภาพรวมหน้าข้อมูลส่วนบุคคล ───────────────────────────────
function getPrivacy(sess) {
  const parents  = readAll(SHEET.PARENTS);
  const children = readAll(SHEET.CHILDREN);
  const latest   = pdpaLatestConsent();
  const today    = todayTH();

  const kids = {};
  children.forEach(c => { kids[String(c.parentId)] = (kids[String(c.parentId)] || 0) + 1; });

  const consents = parents.map(p => {
    const c = latest[String(p.id)];
    let status = 'none';
    if (c) status = String(c.status) === 'granted' ? 'granted' : 'revoked';
    return {
      parentId: p.id, name: p.name, phone: p.phone,
      children: kids[String(p.id)] || 0,
      status:   status,
      version:  c ? String(c.version || '') : '',
      at:       c ? String(status === 'revoked' ? (c.revokedAt || c.grantedAt) : c.grantedAt) : '',
      outdated: !!c && status === 'granted' && String(c.version) !== PDPA_NOTICE_VERSION,
    };
  });
  // ที่ต้องตามก่อน: ยังไม่เคยให้ ถอนแล้ว ใช้ฉบับเก่า
  const rank = { none: 0, revoked: 1, granted: 2 };
  consents.sort((a, b) => (rank[a.status] - rank[b.status]) ||
    (Number(b.outdated) - Number(a.outdated)) ||
    String(a.name).localeCompare(String(b.name), 'th'));

  const requests = readAll(SHEET.REQUESTS).map(r => {
    const open = r.status === 'pending' || r.status === 'working';
    const left = PDPA_DEADLINE_DAYS - pdpaDaysBetween(String(r.requestedAt).slice(0, 10), today);
    return {
      id: r.id, parentId: r.userId, name: r.userName,
      type: r.requestType, typeLabel: PDPA_REQUEST_TYPES[r.requestType] || r.requestType,
      reason: r.reason, status: r.status,
      requestedAt: String(r.requestedAt), processedAt: String(r.processedAt || ''),
      notes: r.notes || '',
      daysLeft: open ? left : null,
      overdue:  open && left < 0,
    };
  }).sort((a, b) => {
    const oa = a.daysLeft !== null, ob = b.daysLeft !== null;
    if (oa !== ob) return oa ? -1 : 1;
    return oa ? a.daysLeft - b.daysLeft : String(b.requestedAt).localeCompare(String(a.requestedAt));
  });

  return {
    noticeVersion: PDPA_NOTICE_VERSION,
    deadlineDays:  PDPA_DEADLINE_DAYS,
    types:         PDPA_REQUEST_TYPES,
    consents:      consents,
    requests:      requests,
    counts: {
      granted: consents.filter(c => c.status === 'granted' && !c.outdated).length,
      todo:    consents.filter(c => c.status !== 'granted' || c.outdated).length,
      open:    requests.filter(r => r.daysLeft !== null).length,
      overdue: requests.filter(r => r.overdue).length,
    },
  };
}

// ── บันทึกความยินยอมแทนผู้ปกครอง ────────────────────────────
function setConsent(sess, p) {
  const parent = readOne(SHEET.PARENTS, p.parentId);
  if (!parent) throw new Error('ไม่พบผู้ปกครอง');
  if (['granted', 'revoked'].indexOf(p.status) < 0) throw new Error('สถานะความยินยอมไม่ถูกต้อง');

  const now = nowTH();
  insertRow(SHEET.CONSENT, {
    userId:    parent.id,
    userName:  parent.name,
    status:    p.status,
    version:   PDPA_NOTICE_VERSION,
    userAgent: 'บันทึกโดยผู้ดูแล ' + sess.name,
    grantedAt: now,
    revokedAt: p.status === 'revoked' ? now : '',
  });
  audit(sess.userId, p.status === 'granted' ? 'PDPA_CONSENT' : 'PDPA_REVOKE', 'parent', parent.id);
  return { parentId: parent.id, status: p.status };
}

// ── คำขอใช้สิทธิ์ ───────────────────────────────────────────
function savePdpaRequest(sess, p) {
  const parent = readOne(SHEET.PARENTS, p.parentId);
  if (!parent) throw new Error('เลือกผู้ปกครองก่อน');
  if (!PDPA_REQUEST_TYPES[p.requestType]) throw new Error('เลือกประเภทคำขอก่อน');

  const reason = String(p.reason || '').trim();
  const at = nowTH();
  const row = insertRow(SHEET.REQUESTS, {
    userId: parent.id, userName: parent.name,
    requestType: p.requestType, reason: reason,
    status: 'pending',
    // วันที่รับคำขอจริงอาจก่อนวันที่คีย์ ใช้นับ 30 วันจากวันที่รับ
    requestedAt: /^\d{4}-\d{2}-\d{2}$/.test(String(p.receivedOn || ''))
      ? p.receivedOn + ' 00:00:00' : at,
  });
  audit(sess.userId, 'PDPA_REQUEST', 'parent', parent.id);
  return { id: row && row.id };
}

function processPdpaRequest(sess, p) {
  const r = readOne(SHEET.REQUESTS, p.id);
  if (!r) throw new Error('ไม่พบคำขอ');
  if (PDPA_REQUEST_STATUS.indexOf(p.status) < 0) throw new Error('สถานะไม่ถูกต้อง');

  const notes = String(p.notes || '').trim();
  // ปิดคำขอต้องบอกผลไว้ ไม่งั้นย้อนมาดูภายหลังไม่รู้ว่าทำอะไรไป
  if ((p.status === 'done' || p.status === 'rejected') && !notes) {
    throw new Error('ใส่หมายเหตุผลการดำเนินการก่อนปิดคำขอ');
  }
  const closed = p.status === 'done' || p.status === 'rejected';
  updateRow(SHEET.REQUESTS, {
    id: r.id, status: p.status, notes: notes,
    processedAt: closed ? nowTH() : '',
    processedBy: closed ? sess.name : '',
  });
  // ถอนความยินยอมที่ทำเสร็จแล้วให้ลงทะเบียนความยินยอมตามไปด้วย
  if (p.status === 'done' && r.requestType === 'revoke') {
    setConsent(sess, { parentId: r.userId, status: 'revoked' });
  }
  audit(sess.userId, 'PDPA_PROCESS', 'request', r.id);
  return { id: r.id, status: p.status };
}

// ── สำเนาข้อมูลของผู้ปกครองหนึ่งคนกับบุตรหลาน ───────────────
// ไม่รวมข้อมูลภายในศูนย์ (ใบเสร็จ บัญชี ค่าสอนผู้สอน) และไม่รวมรหัสผ่าน
function exportPersonal(sess, p) {
  const parent = readOne(SHEET.PARENTS, p.parentId);
  if (!parent) throw new Error('ไม่พบผู้ปกครอง');

  const kids  = readAll(SHEET.CHILDREN).filter(c => String(c.parentId) === String(parent.id));
  const ids   = {}; kids.forEach(c => { ids[String(c.id)] = c.name; });
  const courses = indexBy(readAll(SHEET.COURSES), 'id');
  const enrolls = readAll(SHEET.ENROLLMENTS).filter(e => ids[String(e.childId)] !== undefined)
    .map(e => ({
      child: ids[String(e.childId)],
      course: (courses[String(e.courseId)] || {}).name || '',
      totalSessions: e.totalSessions, startDate: e.startDate, status: e.status,
    }));
  const consents = readAll(SHEET.CONSENT).filter(c => String(c.userId) === String(parent.id))
    .map(c => ({ status: c.status, version: c.version, grantedAt: c.grantedAt, revokedAt: c.revokedAt }));

  audit(sess.userId, 'PDPA_EXPORT', 'parent', parent.id);
  const pick = (o, keys) => { const r = {}; keys.forEach(k => { r[k] = o[k] === undefined ? '' : o[k]; }); return r; };
  return {
    exportedAt: nowTH(),
    parent: pick(parent, ['name', 'nickname', 'phone', 'phoneAlt', 'email', 'lineId',
                          'address', 'receiptName', 'taxId', 'createdAt']),
    children: kids.map(c => pick(c, [
      'name', 'nickname', 'dob', 'gender', 'weight', 'height', 'bloodType',
      'medicalConditions', 'foodAllergy', 'drugAllergy', 'medications', 'physicalLimitation',
      'emergencyName', 'emergencyPhone', 'emergencyRelation',
      'doctorName', 'doctorPhone', 'school', 'trainingGoal', 'notes', 'createdAt'])),
    enrollments: enrolls,
    consents: consents,
  };
}

// ── ประวัติการใช้งานระบบ (อ่านอย่างเดียว) ───────────────────
function getAuditTrail(sess) {
  const users = indexBy(readAll(SHEET.USERS), 'id');
  const rows = readAll(SHEET.AUDIT);
  rows.sort((a, b) => String(b.at).localeCompare(String(a.at)));
  return {
    events: rows.slice(0, PDPA_AUDIT_LIMIT).map(a => ({
      at: String(a.at), action: a.action, target: a.target, targetId: a.targetId,
      who: (users[String(a.userId)] || {}).name || '',
    })),
    limit: PDPA_AUDIT_LIMIT,
  };
}
