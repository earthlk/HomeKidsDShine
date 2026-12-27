// ============================================================
// Homey Kids D Shine — Auth.gs
// ล็อกอิน / session / สิทธิ์
// ============================================================

// อายุของการล็อกอิน ตั้งได้ที่หน้าตั้งค่าศูนย์
// ค่าใน Config.gs เป็นค่าตั้งต้นเมื่อยังไม่เคยตั้ง
function sessionTtl() {
  return settingNum('sessionTtlHours', SESSION_TTL / 3600) * 3600;
}

// ── เข้ารหัสรหัสผ่าน ────────────────────────────────────────
function hashPassword(pw) {
  const bytes = Utilities.computeDigest(
    Utilities.DigestAlgorithm.SHA_256, String(pw), Utilities.Charset.UTF_8
  );
  return bytes.map(b => ('0' + (b & 0xff).toString(16)).slice(-2)).join('');
}

// ── ล็อกอินด้วยอีเมล + รหัสผ่าน ─────────────────────────────
function login(email, password) {
  if (!email || !password) {
    return { ok: false, message: 'กรอกอีเมลและรหัสผ่านให้ครบก่อน' };
  }

  const target = String(email).trim().toLowerCase();
  const hash   = hashPassword(password);
  const user   = readAll(SHEET.USERS)
    .find(u => String(u.email).trim().toLowerCase() === target);

  if (!user) {
    return { ok: false, message: 'อีเมลหรือรหัสผ่านไม่ถูกต้อง' };
  }

  // บัญชีที่ยังไม่ได้ยืนยันอีเมลจะไม่มีรหัสผ่าน บอกให้ตรงเรื่องไปเลย
  // ไม่งั้นเจ้าตัวจะนั่งลองรหัสที่ไม่มีอยู่จริงแล้วคิดว่าตัวเองพิมพ์ผิด
  if (!String(user.password || '').trim()) {
    return { ok: false, code: 'NOT_VERIFIED',
      message: 'บัญชีนี้ยังไม่ได้ยืนยันอีเมล เปิดลิงก์ในอีเมลที่ศูนย์ส่งให้ ' +
               'เพื่อตั้งรหัสผ่านก่อน ถ้าหาอีเมลไม่เจอให้แจ้งผู้ดูแลศูนย์ส่งใหม่' };
  }

  if (String(user.password).trim() !== hash) {
    return { ok: false, message: 'อีเมลหรือรหัสผ่านไม่ถูกต้อง' };
  }
  if (!isTrue(user.active)) {
    return { ok: false, message: 'บัญชีนี้ถูกปิดใช้งาน ติดต่อผู้ดูแลระบบ' };
  }

  return { ok: true, data: createSession(user) };
}

// ── สร้าง session ───────────────────────────────────────────
// เก็บสองที่: CacheService (เร็ว) + ScriptProperties (ไม่หายกลางคัน)
// CacheService ของ GAS ลบข้อมูลทิ้งได้ตลอดเมื่อหน่วยความจำเต็ม
// ถ้าเก็บที่เดียวผู้ใช้จะโดนเตะออกแบบไม่มีสาเหตุ
function createSession(user) {
  const token = Utilities.getUuid().replace(/-/g, '');
  const sess  = {
    userId:  user.id,
    role:    user.role,
    name:    user.name,
    email:   user.email,
    expires: Date.now() + sessionTtl() * 1000,
  };
  const raw = JSON.stringify(sess);

  CacheService.getScriptCache().put('s_' + token, raw, sessionTtl());
  PropertiesService.getScriptProperties().setProperty('s_' + token, raw);

  // กวาด session ที่หมดอายุทิ้งตรงนี้ เพราะเป็นจุดเดียวที่ของใหม่งอกขึ้นมา
  // ถ้าไม่กวาด แต่ละครั้งที่ล็อกอินจะทิ้งขยะไว้หนึ่งชิ้นตลอดไป
  cleanExpiredSessions();

  // บันทึกเวลาเข้าระบบ ถ้าเขียนไม่สำเร็จก็ต้องไม่ทำให้ล็อกอินล้ม
  try { updateRow(SHEET.USERS, { id: user.id, lastLoginAt: nowTH() }); }
  catch (e) { Logger.log('บันทึก lastLoginAt ไม่สำเร็จ: ' + e); }

  audit(user.id, 'LOGIN', 'user', user.id);
  return { token, role: user.role, name: user.name, userId: user.id };
}

// ── ตรวจ token ──────────────────────────────────────────────
function validateToken(token) {
  if (!token) return null;

  const cache = CacheService.getScriptCache();
  const props = PropertiesService.getScriptProperties();
  let raw = cache.get('s_' + token);

  if (!raw) {
    raw = props.getProperty('s_' + token);
    if (!raw) return null;
    cache.put('s_' + token, raw, sessionTtl());   // ดึงกลับเข้า cache
  }

  const sess = JSON.parse(raw);
  if (Date.now() > sess.expires) {
    cache.remove('s_' + token);
    props.deleteProperty('s_' + token);
    return null;
  }

  // ต่ออายุทุกครั้งที่ใช้งาน
  sess.expires = Date.now() + sessionTtl() * 1000;
  const updated = JSON.stringify(sess);
  cache.put('s_' + token, updated, sessionTtl());
  props.setProperty('s_' + token, updated);

  // ติด token กลับไปด้วย เพื่อให้ฟังก์ชันที่แก้ข้อมูลของตัวเอง
  // เขียนทับ session ของตัวเองได้ ไม่งั้นชื่อที่เก็บไว้ใน session
  // จะเป็นชื่อเก่าไปจนกว่าจะล็อกอินใหม่
  sess.token = token;
  return sess;
}

// ── เขียนทับ session ของตัวเองหลังแก้ข้อมูลส่วนตัว ──────────
// ไม่ได้ออก token ใหม่ ยังเป็น session เดิม แค่อัปเดตค่าที่คัดลอกไว้
function refreshSession(sess, patch) {
  if (!sess.token) return;

  const next = Object.assign({}, sess, patch);
  delete next.token;

  const raw = JSON.stringify(next);
  CacheService.getScriptCache().put('s_' + sess.token, raw, sessionTtl());
  PropertiesService.getScriptProperties().setProperty('s_' + sess.token, raw);
}

function logout(token) {
  CacheService.getScriptCache().remove('s_' + token);
  PropertiesService.getScriptProperties().deleteProperty('s_' + token);
  return { ok: true };
}

// ── เตะทุกเครื่องของบัญชีหนึ่งออกจากระบบ ───────────────────
// ใช้ตอนตั้งรหัสผ่านใหม่ผ่านลิงก์ลืมรหัส เพราะรหัสเดิมอาจรั่วไปแล้ว
// ถ้าไม่ลบ session เดิม คนที่แอบใช้บัญชีอยู่จะใช้ต่อได้อีก 12 ชั่วโมง
function revokeSessions(userId) {
  const props = PropertiesService.getScriptProperties();
  const cache = CacheService.getScriptCache();
  const all   = props.getProperties();
  let killed  = 0;

  Object.keys(all).forEach(key => {
    if (key.indexOf('s_') !== 0) return;
    try {
      if (String(JSON.parse(all[key]).userId) !== String(userId)) return;
    } catch (e) {
      return;   // อ่านไม่ออก ปล่อยให้ cleanExpiredSessions เก็บกวาดเอง
    }
    // cache กับ properties ใช้คีย์เดียวกันคือ 's_' + token
    props.deleteProperty(key);
    cache.remove(key);
    killed++;
  });

  Logger.log('เตะ session ของ ' + userId + ' ออก ' + killed + ' รายการ');
  return killed;
}

// ── ลบ session ที่หมดอายุออกจาก ScriptProperties ────────────
// เรียกจาก createSession() ทุกครั้งที่มีคนล็อกอิน
//
// เดิมฟังก์ชันนี้เขียนไว้ให้ไปตั้ง time-based trigger รันวันละครั้ง
// แล้วไม่มีใครไปตั้ง มันจึงไม่เคยรันเลยสักครั้ง session ค้างสะสมเป็นร้อย
// จนหน้าคุณสมบัติของสคริปต์กลายเป็นอ่านอย่างเดียว (Google แสดงแค่ 50 รายการแรก)
//
// ScriptProperties มีเพดาน 500KB ถ้าปล่อยไว้ วันหนึ่งจะเต็มแล้วล็อกอินไม่ได้
// ทั้งระบบ โดยไม่มีอะไรเตือนล่วงหน้า
//
// การเก็บกวาดจึงต้องเกาะอยู่กับทางที่โค้ดเดินผ่านอยู่แล้ว ไม่ใช่กับสิ่งที่
// ต้องมีคนไปตั้งค่าเพิ่ม เพราะสิ่งที่ต้องตั้งเองคือสิ่งที่ไม่ได้ตั้ง
//
// ล็อกอินไม่ได้ถี่ และการกวาดทำให้จำนวนที่ต้องอ่านรอบหน้าน้อยลงเสมอ
// ต้นทุนจึงไม่โตตามเวลา
function cleanExpiredSessions() {
  const props = PropertiesService.getScriptProperties();
  const all   = props.getProperties();
  const now   = Date.now();
  let removed = 0;

  Object.keys(all).forEach(key => {
    if (key.indexOf('s_') !== 0) return;
    let dead = false;
    try {
      dead = now > JSON.parse(all[key]).expires;
    } catch (e) {
      dead = true;             // อ่านไม่ออกก็ใช้ไม่ได้อยู่ดี
    }
    if (!dead) return;
    props.deleteProperty(key);
    CacheService.getScriptCache().remove(key);
    removed++;
  });

  if (removed) Logger.log('ลบ session หมดอายุ ' + removed + ' รายการ');
  return removed;
}

// นับ session ที่ยังไม่หมดอายุ ใช้ตอนตรวจสุขภาพระบบ
function countSessions() {
  const all = PropertiesService.getScriptProperties().getProperties();
  const now = Date.now();
  let live = 0, dead = 0;
  Object.keys(all).forEach(key => {
    if (key.indexOf('s_') !== 0) return;
    try {
      (now > JSON.parse(all[key]).expires ? dead++ : live++);
    } catch (e) { dead++; }
  });
  return { live: live, dead: dead };
}

// ── เปลี่ยนรหัสผ่านของตัวเอง ────────────────────────────────
function changePassword(sess, p) {
  const user = readOne(SHEET.USERS, sess.userId);
  if (!user) throw new Error('ไม่พบบัญชีผู้ใช้');
  if (String(user.password).trim() !== hashPassword(p.oldPassword)) {
    throw new Error('รหัสผ่านเดิมไม่ถูกต้อง');
  }
  if (!p.newPassword || String(p.newPassword).length < 8) {
    throw new Error('รหัสผ่านใหม่ต้องยาวอย่างน้อย 8 ตัวอักษร');
  }
  updateRow(SHEET.USERS, { id: sess.userId, password: hashPassword(p.newPassword) });
  audit(sess.userId, 'CHANGE_PASSWORD', 'user', sess.userId);
  return { success: true };
}

// ── ข้อมูลผู้ใช้ปัจจุบัน (เรียกตอนเปิดแอป) ──────────────────
function getMe(sess) {
  const user = readOne(SHEET.USERS, sess.userId);
  if (!user) throw new Error('ไม่พบบัญชีผู้ใช้');
  return {
    userId: user.id,
    name:   user.name,
    email:  user.email,
    phone:  user.phone,
    role:   user.role,
  };
}

// ── แก้ข้อมูลส่วนตัวของตัวเอง ───────────────────────────────
// แก้ได้แค่ชื่อกับเบอร์โทร ซึ่งเป็นของที่เจ้าตัวรู้ดีที่สุดและแก้เองได้
//
// สิ่งที่ตั้งใจไม่ให้แก้เอง
//   role    ยกสิทธิ์ตัวเองได้คือช่องโหว่ที่ใหญ่ที่สุดที่จะเปิดได้
//   active  ปิดบัญชีตัวเองแล้วไม่มีใครเปิดคืนให้ได้นอกจากผู้ดูแลระบบ
//   email   เป็นทั้งชื่อผู้ใช้และช่องทางกู้รหัสผ่าน ถ้าพิมพ์ผิดคือล็อกตัวเองออก
//           ถาวร การเปลี่ยนอีเมลต้องยืนยันที่อีเมลใหม่ก่อน ซึ่งทางนั้นมีอยู่แล้ว
//           ที่ฟอร์มผู้ใช้งานของผู้ดูแลระบบ แก้แล้วระบบส่งลิงก์ยืนยันไปให้เอง
function updateMe(sess, p) {
  const user = readOne(SHEET.USERS, sess.userId);
  if (!user) throw new Error('ไม่พบบัญชีผู้ใช้');

  const name = String(p.name || '').trim();
  if (!name) throw new Error('กรอกชื่อด้วย');

  const phone = String(p.phone || '').trim();

  updateRow(SHEET.USERS, { id: sess.userId, name: name, phone: phone });

  // session เก็บชื่อไว้เป็นสำเนา ต้องอัปเดตด้วย ไม่งั้นหน้าอื่นที่อ่านจาก
  // session จะยังเห็นชื่อเก่าไปจนกว่าจะล็อกอินใหม่
  refreshSession(sess, { name: name });

  audit(sess.userId, 'UPDATE_SELF', 'user', sess.userId);
  return { name: name, phone: phone };
}

// ── helper ──────────────────────────────────────────────────
// ค่า TRUE ในชีตอาจมาเป็น boolean, "TRUE", "true" หรือ 1 แล้วแต่ format ของ cell
function isTrue(v) {
  return v === true || v === 'TRUE' || v === 'true' || v === 1 || v === '1';
}
