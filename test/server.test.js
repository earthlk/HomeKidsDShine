// ============================================================
// Homey Kids D Shine — test/server.test.js
// ชุดทดสอบหลังบ้าน รันก่อน deploy ขึ้น Apps Script ทุกครั้ง
// ============================================================
//
//   node test/server.test.js
//
// ทุกเทสเรียกผ่าน route() ตัวจริง ไม่ลัดไปเรียก handler ตรง ๆ
// การตรวจ token และสิทธิ์ตาม role จึงถูกทดสอบไปด้วยทุกครั้ง
//
// เทสที่อยู่ในนี้เลือกจากของที่เคยพังจริง ไม่ได้ไล่เขียนให้ครบทุกฟังก์ชัน
//   · ชื่อซ้ำข้ามไฟล์ → ทั้งโปรเจกต์พัง (Apps Script รวมทุกไฟล์เป็นขอบเขตเดียว)
//   · เรียกฟังก์ชันที่ยังไม่ได้เขียน → พังตอนกดบันทึกเท่านั้น หน้าอื่นดูปกติ
//   · ตัวเลขหน้าแรกไม่ตรงกับหน้าปลายทาง → ไม่มี error ให้เห็น แต่ผิด
//   · ลืมกรองข้อมูลตาม role → ผู้ปกครองเห็นเด็กบ้านอื่น
// ============================================================

const assert = require('assert');
const { boot } = require('./gasmock');

let pass = 0;
const fails = [];

function test(name, fn) {
  try {
    fn();
    pass++;
  } catch (e) {
    fails.push({ name, e });
  }
}

const admin   = g => g.login('admin@homeykids.com');
const trainer = g => g.login('nan@example.com');     // ครูแนน = T1
const parent  = g => g.login('mali@example.com');    // แม่มะลิ = P1 (C1, C5)

test('ล็อกอินแล้วบันทึกเข้าสู่ระบบล่าสุด และ getUsers ส่งค่านี้มา', () => {
  const g = boot();
  const t = admin(g);
  const me = () => g.call('getUsers', {}, t).data.users.find(u => u.isSelf);
  assert.ok(String(me().lastLoginAt).length >= 10, 'ต้องมีเวลาเข้าล่าสุด');
  const other = g.call('getUsers', {}, t).data.users.find(u => !u.isSelf && u.verified);
  assert.strictEqual(other.lastLoginAt, '');
});

test('PDPA: ความยินยอมเป็นประวัติ สถานะล่าสุดชนะ และเปลี่ยนจำนวนที่ต้องตาม', () => {
  const g = boot();
  const t = admin(g);
  const v0 = g.call('getPrivacy', {}, t).data;
  assert.ok(v0.consents.length > 0);
  assert.ok(v0.consents.every(c => c.status === 'none'));
  const pid = v0.consents[0].parentId;
  g.call('setConsent', { parentId: pid, status: 'granted' }, t);
  let v = g.call('getPrivacy', {}, t).data;
  assert.strictEqual(v.consents.find(c => c.parentId === pid).status, 'granted');
  assert.strictEqual(v.counts.granted, 1);
  g.call('setConsent', { parentId: pid, status: 'revoked' }, t);
  v = g.call('getPrivacy', {}, t).data;
  assert.strictEqual(v.consents.find(c => c.parentId === pid).status, 'revoked');
  assert.strictEqual(v.counts.granted, 0);
  assert.ok(!g.call('setConsent', { parentId: pid, status: 'x' }, t).ok);
});

test('PDPA: คำขอใช้สิทธิ์ นับ 30 วัน ปิดต้องมีหมายเหตุ ถอนความยินยอมตามไปด้วย', () => {
  const g = boot();
  const t = admin(g);
  const pid = g.call('getPrivacy', {}, t).data.consents[0].parentId;
  g.call('setConsent', { parentId: pid, status: 'granted' }, t);
  const mk = g.call('savePdpaRequest', { parentId: pid, requestType: 'revoke', reason: 'ขอถอน',
                                          receivedOn: '2020-01-01' }, t);
  assert.ok(mk.ok, JSON.stringify(mk));
  let v = g.call('getPrivacy', {}, t).data;
  const req = v.requests[0];
  assert.strictEqual(req.overdue, true);
  assert.strictEqual(v.counts.overdue, 1);
  assert.ok(!g.call('processPdpaRequest', { id: req.id, status: 'done', notes: '' }, t).ok);
  assert.ok(g.call('processPdpaRequest', { id: req.id, status: 'done', notes: 'ถอนแล้ว' }, t).ok);
  v = g.call('getPrivacy', {}, t).data;
  assert.strictEqual(v.requests[0].daysLeft, null);
  assert.strictEqual(v.consents.find(c => c.parentId === pid).status, 'revoked');
  assert.ok(!g.call('savePdpaRequest', { parentId: pid, requestType: 'zzz' }, t).ok);
});

test('PDPA: สำเนาข้อมูลไม่มีรหัสผ่าน และเส้นทางทั้งหมดเป็นของแอดมินเท่านั้น', () => {
  const g = boot();
  const t = admin(g);
  const pid = g.call('getPrivacy', {}, t).data.consents[0].parentId;
  const ex = g.call('exportPersonal', { parentId: pid }, t).data;
  assert.ok(ex.parent.name && Array.isArray(ex.children));
  assert.ok(!/password|inviteToken/i.test(JSON.stringify(ex)));
  const tr = trainer(g), pa = parent(g);
  ['getPrivacy', 'setConsent', 'savePdpaRequest', 'processPdpaRequest', 'exportPersonal', 'getAuditTrail']
    .forEach(a => {
      assert.ok(!g.call(a, { parentId: pid }, tr).ok, a + ' ผู้สอนต้องเข้าไม่ได้');
      assert.ok(!g.call(a, { parentId: pid }, pa).ok, a + ' ผู้ปกครองต้องเข้าไม่ได้');
    });
  const au = g.call('getAuditTrail', {}, t).data;
  assert.ok(au.events.length > 0 && au.events.every(e => e.at));
});

// ── โหลดโค้ดได้ ─────────────────────────────────────────────

test('โหลดไฟล์ .gs ทั้งหมดเข้าขอบเขตเดียวได้ ไม่มีชื่อซ้ำ', () => {
  const g = boot();
  assert.ok(g.api.route, 'ไม่พบ route()');
  assert.ok(Object.keys(g.api.SCHEMA).length >= 10, 'SCHEMA น้อยผิดปกติ');
});

test('โหลด Setup.gs รวมด้วยได้ ไม่ชนกับไฟล์อื่น', () => {
  const g = boot({ withSetup: true, seed: false });
  assert.strictEqual(typeof g.api.setupWizard, 'function');
  assert.strictEqual(typeof g.api.repairSheets, 'function');
});

test('รายชื่อไฟล์ใน checkFiles() ครบตามที่มีจริงในโฟลเดอร์', () => {
  // checkFiles() คือเครื่องมือที่ใช้ตรวจว่าวางไฟล์ครบไหมหลัง deploy
  // ถ้าเพิ่มไฟล์ .gs ใหม่แล้วลืมใส่ชื่อลงในนั้น มันจะบอกว่า "ครบ" ทั้งที่ขาด
  // เครื่องมือตรวจที่ตรวจไม่เจออะไรเลยอันตรายกว่าไม่มีเครื่องมือ
  const fs = require('fs');
  const path = require('path');
  const dir = path.join(__dirname, '..', 'apps-script');
  const src = fs.readFileSync(path.join(dir, 'Setup.gs'), 'utf8');
  const listed = (src.match(/'([A-Za-z]+\.gs)':/g) || [])
    .map(s => s.replace(/['":]/g, ''));
  const onDisk = fs.readdirSync(dir).filter(f => f.endsWith('.gs'))
    // Config.gs มีแต่ const ไม่มีฟังก์ชันให้ตรวจ · Setup.gs คือตัวที่ตรวจเอง
    .filter(f => f !== 'Config.gs' && f !== 'Setup.gs');
  const missing = onDisk.filter(f => listed.indexOf(f) < 0);
  assert.strictEqual(missing.length, 0,
    'ไฟล์เหล่านี้ยังไม่ได้ใส่ในรายชื่อของ checkFiles(): ' + missing.join(', '));
});

// ── ID ชีตต้องไม่อยู่ในโค้ด ─────────────────────────────────
// repo นี้เป็นสาธารณะ และ clasp push เขียนทับทุกไฟล์
// เคยเกิดมาแล้ว: push ทับค่าที่พิมพ์ไว้ในคอนโซล ทุกหน้าขึ้น
// "Illegal spreadsheet id" พร้อมกันทั้งระบบ

test('ไม่มี id ชีตเขียนตายตัวอยู่ในไฟล์ .gs', () => {
  const fs = require('fs');
  const path = require('path');
  const dir = path.join(__dirname, '..', 'apps-script');
  const hits = [];
  fs.readdirSync(dir).filter(f => f.endsWith('.gs')).forEach(f => {
    const src = fs.readFileSync(path.join(dir, f), 'utf8');
    // id ของไฟล์ไดรฟ์ยาวอย่างน้อย 30 ตัว เป็นอักษร ตัวเลข ขีด และขีดล่าง
    (src.match(/['"][A-Za-z0-9_-]{30,}['"]/g) || []).forEach(m => {
      hits.push(f + ' → ' + m.slice(0, 20) + '…');
    });
  });
  assert.strictEqual(hits.length, 0,
    'ย้ายค่าพวกนี้ไปไว้ใน Script Properties:\n  ' + hits.join('\n  '));
});

test('ยังไม่ได้ตั้ง SPREADSHEET_ID แล้วบอกเหตุผลให้ชัด ไม่ใช่พังดิบ ๆ', () => {
  const g = boot({ seed: false });
  g.ctx.__props = {};                       // จำลองโปรเจกต์ที่ยังไม่ได้ตั้งค่า
  g.ctx.SHEET_ID_CACHED = '';
  // ต้องเป็น action ที่แตะชีตจริง ไม่งั้นมันตอบกลับก่อนจะไปถึงตรงนั้น
  // login รับ email/password ที่ระดับบนสุด ไม่ได้อยู่ใน payload
  let r;
  try {
    r = g.api.route({ action: 'login', email: 'a@b.c', password: 'x' });
  } catch (e) {
    r = { message: e.message };
  }
  assert.ok(/SPREADSHEET_ID/.test(String(r.message)),
    'ข้อความไม่ได้บอกว่าต้องไปตั้งค่าอะไร: ' + r.message);
});

// ── เข้าสู่ระบบ ─────────────────────────────────────────────

test('ล็อกอินด้วยรหัสถูกได้ token กลับมา', () => {
  const g = boot();
  const r = g.api.route({ action: 'login', email: 'admin@homeykids.com',
    password: 'Admin@1234' });
  assert.ok(r.ok, r.message);
  assert.ok(r.data.token, 'ไม่มี token');
  assert.strictEqual(r.data.role, 'admin');
});

test('รหัสผิดเข้าไม่ได้', () => {
  const g = boot();
  const r = g.api.route({ action: 'login', email: 'admin@homeykids.com',
    password: 'wrong' });
  assert.strictEqual(r.ok, false);
});

test('ไม่มี token เรียก action ที่ต้องล็อกอินไม่ได้', () => {
  const g = boot();
  const r = g.call('getPeople', {}, null);
  assert.strictEqual(r.ok, false);
  assert.strictEqual(r.code, 'UNAUTHORIZED');
});

test('บัญชีที่ยังไม่ได้ตั้งรหัสล็อกอินไม่ได้', () => {
  const g = boot();
  const r = g.api.route({ action: 'login', email: 'new@example.com', password: '' });
  assert.strictEqual(r.ok, false);
});

// ── session ต้องไม่ค้างสะสม ─────────────────────────────────
// ScriptProperties มีเพดาน 500KB ถ้า session ค้างไปเรื่อย ๆ วันหนึ่งจะเต็ม
// แล้วล็อกอินไม่ได้ทั้งระบบ โดยไม่มีอะไรเตือนล่วงหน้า

test('ล็อกอินแล้วกวาด session ที่หมดอายุทิ้งด้วย', () => {
  const g = boot();
  const props = g.ctx.__props || (g.ctx.__props = {});
  // ใส่ของเก่าที่หมดอายุไปแล้วสองรายการ เลียนแบบคนที่ปิดเบราว์เซอร์ไปเฉย ๆ
  props['s_old1'] = JSON.stringify({ userId: 'U4', expires: Date.now() - 1000 });
  props['s_old2'] = JSON.stringify({ userId: 'U5', expires: Date.now() - 99999 });
  props['s_broken'] = 'อ่านไม่ออก';

  admin(g);

  assert.ok(!props['s_old1'] && !props['s_old2'], 'session หมดอายุยังค้างอยู่');
  assert.ok(!props['s_broken'], 'ค่าที่อ่านไม่ออกยังค้างอยู่');
});

test('session ที่ยังไม่หมดอายุไม่ถูกกวาดทิ้งไปด้วย', () => {
  const g = boot();
  const t = parent(g);                       // ล็อกอินค้างไว้
  admin(g);                                  // แล้วมีคนอื่นล็อกอินตาม
  const r = g.call('getPeople', {}, t);
  assert.ok(r.ok, 'คนที่ล็อกอินค้างอยู่โดนเตะออก: ' + r.message);
});

test('ออกจากระบบแล้ว token เดิมใช้ไม่ได้อีก', () => {
  const g = boot();
  const t = admin(g);
  assert.ok(g.call('getPeople', {}, t).ok, 'ยังไม่ได้ออกจากระบบ แต่ใช้ไม่ได้');

  g.call('logout', {}, t);

  const after = g.call('getPeople', {}, t);
  assert.strictEqual(after.ok, false,
    'กดออกจากระบบแล้ว token เดิมยังใช้ได้ — เครื่องที่ยืมเขามาจะยังเปิดข้อมูลเด็กได้');
  assert.strictEqual(after.code, 'UNAUTHORIZED');
});

test('ล็อกอินซ้ำหลายครั้งไม่ทำให้ session ค้างเพิ่มขึ้นเรื่อย ๆ', () => {
  const g = boot();
  const count = () => Object.keys(g.ctx.__props || {})
    .filter(k => k.indexOf('s_') === 0).length;
  for (let i = 0; i < 5; i++) {
    const t = admin(g);
    g.call('logout', {}, t);                 // ออกจากระบบตามปกติ
  }
  assert.ok(count() <= 1, 'ล็อกอินออก 5 รอบแล้วเหลือ session ค้าง ' + count() + ' รายการ');
});

// ── ทุกเส้นทางเรียกได้จริง ──────────────────────────────────
// เทสนี้จับ "เรียกฟังก์ชันที่ยังไม่ได้เขียน" ซึ่งเป็นบั๊กที่หาเจอยากที่สุด
// เพราะไม่พังตอนโหลด พังตอนมีคนกดเท่านั้น

test('ทุก action ที่อ่านข้อมูลตอบ ok ให้ผู้ดูแลระบบ', () => {
  const g = boot();
  const t = admin(g);
  const readers = Object.keys(g.api.ROUTES)
    .filter(a => /^get/.test(a) && a !== 'getPayQR' && a !== 'getPayoutDetail' &&
                 a !== 'getMyCourseDetail' &&
                 a !== 'getExpenseSlip' &&   // ต้องมีรายจ่ายที่แนบสลิปแล้ว มีเทสแยกใน section รายจ่าย
                 a !== 'getPhoto');   // ต้องมี id ของรูปที่มีอยู่จริง มีเทสแยกใน section รูปกิจกรรม
  const bad = [];
  readers.forEach(a => {
    const r = g.call(a, {}, t);
    if (!r.ok) bad.push(a + ' → ' + r.message);
  });
  assert.strictEqual(bad.length, 0, 'เรียกไม่ผ่าน:\n  ' + bad.join('\n  '));
});

test('ทุก action ในตารางมีฟังก์ชันรองรับจริง', () => {
  const g = boot();
  const missing = Object.keys(g.api.ROUTES)
    .filter(a => typeof g.api.ROUTES[a].fn !== 'function');
  assert.strictEqual(missing.length, 0, 'ไม่มี fn: ' + missing.join(', '));
});

// ── สิทธิ์ตาม role ──────────────────────────────────────────

test('ผู้ปกครองเรียก action ของผู้ดูแลระบบไม่ได้', () => {
  const g = boot();
  const t = parent(g);
  ['getUsers', 'saveUser', 'getFinanceBoard', 'saveCourse'].forEach(a => {
    const r = g.call(a, {}, t);
    assert.strictEqual(r.ok, false, a + ' ไม่ควรเรียกได้');
    assert.strictEqual(r.code, 'FORBIDDEN', a + ' ควรตอบ FORBIDDEN ไม่ใช่ ' + r.code);
  });
});

test('ผู้ฝึกสอนเรียก action การเงินของศูนย์ไม่ได้', () => {
  const g = boot();
  const t = trainer(g);
  // getFinanceBoard เรียกได้ แต่เห็นเฉพาะค่าสอนของตัวเอง (เทสถัดไป)
  ['getIncomeBoard', 'recordPayment', 'getLedger', 'getUsers', 'getSettings'].forEach(a => {
    const r = g.call(a, {}, t);
    assert.strictEqual(r.ok, false, a + ' ไม่ควรเรียกได้');
  });
});

test('ผู้ฝึกสอนเห็นค่าสอนเฉพาะของตัวเอง', () => {
  const g = boot();
  const f = g.call('getFinanceBoard', {}, trainer(g));
  assert.ok(f.ok, f.message);
  assert.strictEqual(f.data.isTrainer, true);
  const others = (f.data.classes || []).filter(c => String(c.trainerId) !== 'T1');
  assert.strictEqual(others.length, 0,
    'ครูแนนเห็นคาบของผู้สอนคนอื่น: ' + others.map(c => c.trainerId).join(','));
});

test('ผู้ปกครองเห็นเฉพาะลูกตัวเอง', () => {
  const g = boot();
  const t = parent(g);
  const r = g.call('getPeople', {}, t);
  assert.ok(r.ok, r.message);
  const ids = (r.data.children || []).map(c => c.id).sort();
  assert.deepStrictEqual(ids, ['C1', 'C5'],
    'แม่มะลิควรเห็นแค่ C1 กับ C5 แต่เห็น ' + ids.join(','));
});

test('ผู้ปกครองเห็นเฉพาะยอดเงินของลูกตัวเอง', () => {
  const g = boot();
  const t = parent(g);
  const r = g.call('getIncomeBoard', {}, t);
  assert.ok(r.ok, r.message);
  assert.strictEqual(r.data.isParent, true);
  const kids = new Set(r.data.rows.map(x => x.childId));
  [...kids].forEach(k => assert.ok(['C1', 'C5'].includes(k), 'หลุดมา ' + k));
});

test('ข้อมูลบัญชีธนาคารของผู้สอนไม่หลุดไปถึงผู้ปกครอง', () => {
  const g = boot();
  const body = JSON.stringify(g.call('getDashboard', {}, parent(g)));
  assert.ok(!body.includes('0123456789'), 'เลขบัญชีผู้สอนหลุดไปหน้าผู้ปกครอง');
  assert.ok(!body.includes('4567890123'), 'เลขบัญชีผู้สอนหลุดไปหน้าผู้ปกครอง');
});

// ── ตัวเลขหน้าแรกต้องตรงกับหน้าปลายทาง ──────────────────────
// กดงานค้างจากหน้าแรกแล้วไปเจอคนละจำนวนคือบั๊กที่ไม่มี error ให้เห็น
// ผู้ใช้จะไม่เชื่อตัวเลขทั้งหน้าอีกเลย

const jobOf = (d, id) => d.jobs.find(j => j.id === id);

test('งานค้าง "ยังไม่ได้เช็กชื่อ" ตรงกับหน้าเช็กชื่อ', () => {
  const g = boot();
  const t = admin(g);
  const d = g.call('getDashboard', {}, t).data;
  const a = g.call('getAttendanceBoard', {}, t).data;
  assert.strictEqual(jobOf(d, 'attend-unchecked').n,
    a.unchecked.length + a.todayRows.length);
});

test('งานค้าง "รอตัดสิน" ตรงกับหน้าเช็กชื่อ', () => {
  const g = boot();
  const t = admin(g);
  const d = g.call('getDashboard', {}, t).data;
  const a = g.call('getAttendanceBoard', {}, t).data;
  assert.strictEqual(jobOf(d, 'attend-pending').n, a.pending.length);
});

test('งานค้าง "ยังไม่ตั้งราคา" ตรงกับแท็บในหน้ารับเงิน', () => {
  const g = boot();
  const t = admin(g);
  const d = g.call('getDashboard', {}, t).data;
  const inc = g.call('getIncomeBoard', {}, t).data;
  assert.strictEqual(jobOf(d, 'noprice').n,
    inc.rows.filter(r => r.status === 'noprice').length);
});

test('งานค้าง "เก็บเงินไม่ครบ" ตรงกับแท็บค้างชำระ (รวมรายการที่ยังไม่ตั้งราคา)', () => {
  const g = boot();
  const t = admin(g);
  const d = g.call('getDashboard', {}, t).data;
  const inc = g.call('getIncomeBoard', {}, t).data;
  // แท็บ due ในหน้ารับเงินคัดด้วย status !== 'paid'
  assert.strictEqual(jobOf(d, 'due').n,
    inc.rows.filter(r => r.status !== 'paid').length);
});

test('งานค้าง "ยังไม่บันทึกกิจกรรม" ตรงกับหน้าบันทึกกิจกรรม', () => {
  const g = boot();
  const t = admin(g);
  const d = g.call('getDashboard', {}, t).data;
  const act = g.call('getActivityBoard', {}, t).data;
  // หน้าบันทึกกิจกรรมรวมคาบกลุ่มเป็นบรรทัดเดียว (Activity.groupRows ใน js/activity.js)
  // ตัวเลขหน้าแรกต้องนับแบบเดียวกัน ไม่ใช่นับรายคน
  const seen = new Set();
  act.rows.filter(r => !r.logged).forEach(r =>
    seen.add([r.date, r.startTime, r.endTime, r.courseName, r.trainerId].join('|')));
  assert.strictEqual(jobOf(d, 'activity').n, seen.size);
});

test('งานค้าง "ยังไม่กำหนดผู้สอน" ตรงกับหน้าคอร์ส', () => {
  const g = boot();
  const t = admin(g);
  const d = g.call('getDashboard', {}, t).data;
  const cb = g.call('getCourseBoard', {}, t).data;
  assert.strictEqual(jobOf(d, 'notrainer').n,
    cb.enrollments.filter(e => !e.trainerId && e.state !== 'closed').length);
});

test('งานค้างที่เป็นศูนย์ไม่ขึ้นบนหน้าแรก', () => {
  const g = boot();
  const d = g.call('getDashboard', {}, admin(g)).data;
  const zero = d.jobs.filter(j => !j.n);
  assert.strictEqual(zero.length, 0, 'มีงานค้างเลข 0 โผล่: ' +
    zero.map(j => j.id).join(', '));
});

test('งานค้างทุกชิ้นชี้ไปหน้าที่มีอยู่จริง', () => {
  const g = boot();
  const d = g.call('getDashboard', {}, admin(g)).data;
  const pages = ['attendance', 'activity', 'income', 'payouts', 'courses', 'people',
    'users', 'calendar', 'trainers'];
  d.jobs.forEach(j => assert.ok(pages.includes(j.page),
    j.id + ' ชี้ไปหน้า ' + j.page + ' ซึ่งไม่มีอยู่'));
});

// ── แถบตัวเลขบนหน้าแรก ──────────────────────────────────────

test('แถบตัวเลขของผู้ดูแลมีสี่ช่อง และตัวเลขตรงกับรายการงานค้างข้างล่าง', () => {
  const g = boot();
  const d = g.call('getDashboard', {}, admin(g)).data;
  assert.strictEqual(d.strip.length, 4);

  const cell = (k) => d.strip.find(c => c.k === k);
  const att = jobOf(d, 'attend-unchecked');
  assert.strictEqual(cell('ค้างเช็กชื่อ').v, att ? att.n : 0, 'ค้างเช็กชื่อบนแถบไม่ตรงกับงานค้าง');

  const act = jobOf(d, 'activity');
  assert.strictEqual(cell('ค้างบันทึก').v, act ? act.n : 0, 'ค้างบันทึกบนแถบไม่ตรงกับงานค้าง');

  const due = jobOf(d, 'due');
  assert.strictEqual(cell('ค้างชำระ').fmt, 'money');
  assert.ok(!due || cell('ค้างชำระ').v > 0, 'มีรายการค้างชำระแต่แถบบอกศูนย์');
});

test('แถบตัวเลขของผู้สอนเป็นของตัวเอง ไม่รวมของคนอื่น', () => {
  const g = boot();
  const mine = g.call('getDashboard', {}, trainer(g)).data;
  const all  = g.call('getDashboard', {}, admin(g)).data;
  assert.strictEqual(mine.strip.length, 3);
  const owedMine = mine.strip.find(c => c.k === 'ค่าสอนค้างรับ').v;
  const owedAll  = (jobOf(all, 'payout') || { n: 0 }).n;
  assert.ok(owedMine <= owedAll, 'ค่าสอนค้างรับของครูหนึ่งคนมากกว่ายอดรวมทั้งศูนย์');
});

test('หน้าแรกผู้ปกครองมีตารางวันนี้เฉพาะของลูกตัวเอง และไม่มีงานค้างของศูนย์', () => {
  const g = boot();
  const d = g.call('getDashboard', {}, parent(g)).data;
  assert.strictEqual(d.strip.length, 3);
  assert.ok(Array.isArray(d.classes), 'ไม่มี classes');
  d.classes.forEach(c => c.kids.forEach(k =>
    assert.ok(['มะลิ', 'กันต์'].some(n => String(k).indexOf(n) >= 0), 'เด็กคนอื่นโผล่ในตารางผู้ปกครอง: ' + k)));
  assert.ok(!d.jobs, 'ผู้ปกครองไม่ควรได้รายการงานค้างของศูนย์');
});

// ── คาบของวันนี้ ────────────────────────────────────────────

test('คาบของวันนี้ขึ้นทั้งบนหน้าแรกและหน้าเช็กชื่อ', () => {
  const g = boot();
  const t = admin(g);
  const d = g.call('getDashboard', {}, t).data;
  const a = g.call('getAttendanceBoard', {}, t).data;
  assert.ok(d.classes.length > 0, 'หน้าแรกไม่เห็นคาบวันนี้');
  assert.ok(a.todayRows.length > 0, 'หน้าเช็กชื่อไม่เห็นคาบวันนี้');
  // หน้าแรกนับเป็นคาบ (กลุ่ม) หน้าเช็กชื่อนับเป็นคน จำนวนจึงไม่เท่ากันได้
  // แต่จำนวนเด็กรวมของหน้าแรกต้องเท่ากับจำนวนแถวของหน้าเช็กชื่อ
  const kids = d.classes.reduce((n, c) => n + c.kids.length, 0);
  assert.strictEqual(kids, a.todayRows.length);
});

test('เช็กชื่อล่วงหน้าไม่ได้', () => {
  const g = boot();
  const t = admin(g);
  const future = g.api.readAll('Sessions')
    .find(s => String(s.date) > g.api.todayTH() && s.status === 'scheduled');
  const r = g.call('markAttendance', { id: future.id, attendance: 'present' }, t);
  assert.strictEqual(r.ok, false);
});

// ── บันทึกข้อมูลแล้วไม่พัง ──────────────────────────────────
// เคสนี้เคยพังจริง: saveUser เรียก linkProfile() ที่ยังไม่ได้เขียน
// หน้าอื่นดูปกติหมด พังเฉพาะตอนกดบันทึก

test('บันทึกผู้ใช้ใหม่ได้ แล้วเห็นในรายชื่อ', () => {
  const g = boot();
  const t = admin(g);
  const r = g.call('saveUser',
    { name: 'ครูใหม่', email: 'newtrainer@example.com', role: 'trainer' }, t);
  assert.ok(r.ok, r.message);
  const list = g.call('getUsers', {}, t).data;
  const rows = list.users || list.rows || list;
  assert.ok(JSON.stringify(rows).includes('newtrainer@example.com'),
    'บันทึกแล้วแต่ไม่เห็นในรายชื่อ');
});

test('แก้ชื่อผู้ใช้เดิมได้ ไม่ติดว่าอีเมลซ้ำกับตัวเอง', () => {
  const g = boot();
  const t = admin(g);
  const r = g.call('saveUser',
    { id: 'U2', name: 'ครูแนน (แก้แล้ว)', email: 'nan@example.com', role: 'trainer' }, t);
  assert.ok(r.ok, r.message);
});

test('อีเมลซ้ำกับคนอื่นบันทึกไม่ได้', () => {
  const g = boot();
  const t = admin(g);
  const r = g.call('saveUser',
    { id: 'U2', name: 'ครูแนน', email: 'admin@homeykids.com', role: 'trainer' }, t);
  assert.strictEqual(r.ok, false);
});

test('แก้ข้อมูลส่วนตัวตัวเองได้ แต่เปลี่ยน role ตัวเองไม่ได้', () => {
  const g = boot();
  const t = parent(g);
  const r = g.call('updateMe', { name: 'ชื่อใหม่', phone: '0999999999',
    role: 'admin', active: 'FALSE', email: 'hack@example.com' }, t);
  assert.ok(r.ok, r.message);
  const me = g.call('getMe', {}, t).data;
  assert.strictEqual(me.name, 'ชื่อใหม่');
  assert.strictEqual(me.role, 'parent', 'ยกระดับสิทธิ์ตัวเองได้ — ช่องโหว่');
  assert.notStrictEqual(me.email, 'hack@example.com', 'เปลี่ยนอีเมลตัวเองได้');
});

test('ลบผู้ดูแลระบบคนสุดท้ายไม่ได้', () => {
  const g = boot();
  const t = admin(g);
  const r = g.call('toggleUser', { id: 'U1', active: false }, t);
  assert.strictEqual(r.ok, false, 'ปิดผู้ดูแลระบบคนสุดท้ายได้ — จะไม่มีใครเข้าระบบได้อีก');
});

test('บันทึกผู้ปกครองและเด็กได้', () => {
  const g = boot();
  const t = admin(g);
  const p = g.call('saveParent', { name: 'ผู้ปกครองใหม่', phone: '0811111111' }, t);
  assert.ok(p.ok, p.message);
  const pid = p.data.id || (p.data.parent && p.data.parent.id);
  const c = g.call('saveChild',
    { parentId: pid, name: 'เด็กใหม่', nickname: 'น้องใหม่', dob: '2020-05-05' }, t);
  assert.ok(c.ok, c.message);
});

// ── เช็กชื่อ → ตัดสินคาบ ────────────────────────────────────

test('เช็กว่าขาดแล้วเข้าคิวรอตัดสิน ตัดสินแล้วคิวลดลง', () => {
  const g = boot();
  const t = admin(g);
  const before = g.call('getAttendanceBoard', {}, t).data.pending.length;

  const row = g.call('getAttendanceBoard', {}, t).data.todayRows[0];
  const m = g.call('markAttendance', { id: row.id, attendance: 'absent' }, t);
  assert.ok(m.ok, m.message);

  const mid = g.call('getAttendanceBoard', {}, t).data.pending;
  assert.strictEqual(mid.length, before + 1, 'ขาดแล้วไม่เข้าคิวรอตัดสิน');

  const d = g.call('decideMakeup', { id: row.id, decision: 'credited' }, t);
  assert.ok(d.ok, d.message);
  assert.strictEqual(g.call('getAttendanceBoard', {}, t).data.pending.length, before,
    'ตัดสินแล้วคิวไม่ลด');
});

test('เปลี่ยนจากขาดเป็นมา ล้างผลตัดสินเดิมทิ้ง', () => {
  const g = boot();
  const t = admin(g);
  const row = g.call('getAttendanceBoard', {}, t).data.todayRows[0];
  g.call('markAttendance', { id: row.id, attendance: 'absent' }, t);
  g.call('decideMakeup', { id: row.id, decision: 'credited' }, t);
  g.call('markAttendance', { id: row.id, attendance: 'present' }, t);
  const s = g.api.readAll('Sessions').find(x => String(x.id) === String(row.id));
  assert.ok(!s.makeupStatus, 'ผลตัดสินเดิมยังค้างอยู่ทั้งที่เด็กมาเรียน');
});

test('ผู้ฝึกสอนเช็กชื่อคาบของคนอื่นไม่ได้', () => {
  const g = boot();
  const t = trainer(g);                              // ครูแนน = T1
  const other = g.api.readAll('Sessions').find(s =>
    String(s.trainerId) === 'T2' && String(s.date) <= g.api.todayTH());
  const r = g.call('markAttendance', { id: other.id, attendance: 'present' }, t);
  assert.strictEqual(r.ok, false, 'ครูเช็กชื่อคาบของครูคนอื่นได้');
});

test('เช็กชื่อทั้งคลาสพร้อมกัน ทุกคนถูกบันทึก และสรุปวันนี้นับเช็กแล้วเพิ่ม', () => {
  const g = boot();
  const t = admin(g);
  const b0 = g.call('getAttendanceBoard', {}, t).data;
  const ids = b0.todayRows.map(r => r.id);
  assert.ok(ids.length >= 2, 'ข้อมูลทดสอบต้องมีคาบวันนี้อย่างน้อยสองแถว');

  const r = g.call('markAttendanceBulk', { ids: ids, attendance: 'present' }, t);
  assert.ok(r.ok, r.message);
  assert.strictEqual(r.data.count, ids.length);

  const b1 = g.call('getAttendanceBoard', {}, t).data;
  assert.strictEqual(b1.todayRows.length, 0, 'เช็กแล้วยังค้างอยู่ในรายการของวันนี้');
  assert.strictEqual(b1.todaySummary.checked, b0.todaySummary.checked + ids.length);
  assert.strictEqual(b1.todaySummary.total, b0.todaySummary.total);
});

test('เช็กชื่อพร้อมกันรายคนต่างค่ากันได้ (marks)', () => {
  const g = boot();
  const t = admin(g);
  const rows = g.call('getAttendanceBoard', {}, t).data.todayRows;
  const r = g.call('markAttendanceBulk', { marks: [
    { id: rows[0].id, attendance: 'present' },
    { id: rows[1].id, attendance: 'absent' },
  ] }, t);
  assert.ok(r.ok, r.message);
  const all = g.api.readAll('Sessions');
  assert.strictEqual(all.find(x => String(x.id) === String(rows[0].id)).attendance, 'present');
  assert.strictEqual(all.find(x => String(x.id) === String(rows[1].id)).attendance, 'absent');
});

test('เช็กชื่อพร้อมกัน ถ้ามีแถวเดียวไม่ผ่านจะไม่เขียนเลยสักแถว', () => {
  const g = boot();
  const t = trainer(g);                              // ครูแนน = T1
  const mine = g.call('getAttendanceBoard', {}, t).data.todayRows;
  const other = g.api.readAll('Sessions').find(s =>
    String(s.trainerId) === 'T2' && String(s.date) <= g.api.todayTH());
  assert.ok(mine.length && other);

  const r = g.call('markAttendanceBulk',
    { ids: [mine[0].id, other.id], attendance: 'present' }, t);
  assert.strictEqual(r.ok, false, 'ครูเช็กคาบของคนอื่นผ่านทางเช็กพร้อมกันได้');
  const s = g.api.readAll('Sessions').find(x => String(x.id) === String(mine[0].id));
  assert.ok(!s.attendance, 'แถวที่ผ่านถูกเขียนไปทั้งที่ทั้งชุดไม่ผ่าน');
});

test('เช็กชื่อพร้อมกัน: ค่าไม่ถูกต้อง รายการว่าง และนัดล่วงหน้าถูกปฏิเสธ', () => {
  const g = boot();
  const t = admin(g);
  const row = g.call('getAttendanceBoard', {}, t).data.todayRows[0];
  assert.strictEqual(g.call('markAttendanceBulk', { ids: [row.id], attendance: 'xx' }, t).ok, false);
  assert.strictEqual(g.call('markAttendanceBulk', { ids: [], attendance: 'present' }, t).ok, false);
  const future = g.api.readAll('Sessions').find(s => String(s.date) > g.api.todayTH());
  if (future) {
    assert.strictEqual(
      g.call('markAttendanceBulk', { ids: [future.id], attendance: 'present' }, t).ok, false);
  }
});

test('ผู้ปกครองเช็กชื่อพร้อมกันไม่ได้', () => {
  const g = boot();
  const row = g.call('getAttendanceBoard', {}, admin(g)).data.todayRows[0];
  assert.strictEqual(
    g.call('markAttendanceBulk', { ids: [row.id], attendance: 'present' }, parent(g)).ok, false);
});

// ── บันทึกกิจกรรมต้องเช็กชื่อมาหรือสายก่อน ─────────────────────

function actInput(sessionId, extra) {
  return Object.assign({ summary: 'ฝึกทรงตัว', children: [{ sessionId: sessionId, rating: '4', note: '' }] }, extra);
}
function sessionRow(g, id) {
  return g.api.readAll('Sessions').find(x => String(x.id) === String(id));
}

test('บันทึกกิจกรรมของเด็กที่ยังไม่เช็กชื่อไม่ได้', () => {
  const g = boot();
  const t = admin(g);
  const row = g.api.readAll('Sessions').find(s =>
    !s.attendance && s.status !== 'cancelled' && String(s.date) <= g.api.todayTH());
  assert.ok(row, 'ข้อมูลทดสอบต้องมีนัดที่ยังไม่เช็กชื่อ');
  const r = g.call('saveActivity', actInput(row.id), t);
  assert.strictEqual(r.ok, false);
  assert.ok(String(r.message).indexOf('เช็กชื่อ') >= 0, r.message);
});

test('บันทึกกิจกรรมของเด็กที่ขาดไม่ได้ และเด็กที่ขาดไม่ปนในรายการรอบันทึก', () => {
  const g = boot();
  const t = admin(g);
  const row = g.api.readAll('Sessions').find(s =>
    !s.attendance && s.status !== 'cancelled' && String(s.date) <= g.api.todayTH());
  assert.ok(g.call('markAttendance', { id: row.id, attendance: 'absent' }, t).ok);

  const r = g.call('saveActivity', actInput(row.id), t);
  assert.strictEqual(r.ok, false);
  assert.ok(String(r.message).indexOf('ขาด') >= 0, r.message);

  const b = g.call('getActivityBoard', {}, t).data;
  assert.ok(!b.rows.some(x => String(x.id) === String(row.id)), 'เด็กที่ขาดยังโผล่ในรายการบันทึกกิจกรรม');
});

test('เด็กที่เช็กว่ามาหรือสายบันทึกกิจกรรมได้ และฟอร์มไม่แก้ค่าเช็กชื่อ', () => {
  const g = boot();
  const t = admin(g);
  const rows = g.api.readAll('Sessions').filter(s =>
    !s.attendance && s.status !== 'cancelled' && String(s.date) <= g.api.todayTH());
  assert.ok(g.call('markAttendance', { id: rows[0].id, attendance: 'late' }, t).ok);

  // แม้ส่ง attendance มาในฟอร์มเก่า ก็ต้องไม่ถูกเขียนทับ
  const input = actInput(rows[0].id);
  input.children[0].attendance = 'absent';
  const r = g.call('saveActivity', input, t);
  assert.ok(r.ok, r.message);
  assert.strictEqual(sessionRow(g, rows[0].id).attendance, 'late');
});

test('บันทึกกิจกรรมทั้งคลาส ถ้ามีเด็กคนเดียวไม่ผ่านจะไม่เขียนเลยสักคน', () => {
  const g = boot();
  const t = admin(g);
  const rows = g.api.readAll('Sessions').filter(s =>
    !s.attendance && s.status !== 'cancelled' && String(s.date) <= g.api.todayTH());
  assert.ok(rows.length >= 2);
  assert.ok(g.call('markAttendance', { id: rows[0].id, attendance: 'present' }, t).ok);

  const r = g.call('saveActivity', { summary: 'ฝึกทรงตัว', children: [
    { sessionId: rows[0].id }, { sessionId: rows[1].id } ] }, t);
  assert.strictEqual(r.ok, false);
  const acts = g.api.readAll('Activities');
  assert.ok(!acts.some(a => String(a.sessionId) === String(rows[0].id)), 'คนแรกถูกบันทึกทั้งที่ทั้งชุดไม่ผ่าน');
});

test('กระดานบันทึกกิจกรรมบอกจำนวนเด็กที่ยังไม่ได้เช็กชื่อ', () => {
  const g = boot();
  const b = g.call('getActivityBoard', {}, admin(g)).data;
  assert.ok(typeof b.waitingCheck === 'number' && b.waitingCheck >= 0);
});

// ── การเงิน ─────────────────────────────────────────────────

test('รับเงินแล้วยอดค้างลดลงเท่ากับที่รับมา', () => {
  const g = boot();
  const t = admin(g);
  const before = g.call('getIncomeBoard', {}, t).data.rows.find(r => r.due > 0);
  const r = g.call('recordPayment',
    { enrollmentId: before.id, amount: 100, method: 'cash' }, t);
  assert.ok(r.ok, r.message);
  const after = g.call('getIncomeBoard', {}, t).data.rows.find(x => x.id === before.id);
  assert.strictEqual(after.due, before.due - 100);
  assert.strictEqual(after.paid, before.paid + 100);
});

test('รายการที่ยังไม่ตั้งราคารับเงินไม่ได้', () => {
  const g = boot();
  const t = admin(g);
  const np = g.call('getIncomeBoard', {}, t).data.rows.find(r => r.status === 'noprice');
  const r = g.call('recordPayment', { enrollmentId: np.id, amount: 100, method: 'cash' }, t);
  assert.strictEqual(r.ok, false, 'เก็บเงินรายการที่ยังไม่ตั้งราคาได้');
});

test('จ่ายครบแล้วสถานะเป็น paid และหลุดจากแท็บค้างชำระ', () => {
  const g = boot();
  const t = admin(g);
  const row = g.call('getIncomeBoard', {}, t).data.rows.find(r => r.due > 0);
  g.call('recordPayment', { enrollmentId: row.id, amount: row.due, method: 'cash' }, t);
  const after = g.call('getIncomeBoard', {}, t).data.rows.find(x => x.id === row.id);
  assert.strictEqual(after.status, 'paid');
  assert.strictEqual(after.due, 0);
});

// ── รับเงินรวมหลายรายการ ────────────────────────────────────
// ผู้ปกครองโอนก้อนเดียวแต่มีลูกหลายคน หลายคอร์ส

const famRows = (g, t) => {
  const rows = g.call('getIncomeBoard', {}, t).data.rows
    .filter(r => r.due > 0 && r.status !== 'noprice');
  const by = {};
  rows.forEach(r => { (by[r.parentId] = by[r.parentId] || []).push(r); });
  const k = Object.keys(by).find(x => by[x].length > 1);
  return { all: rows, fam: by[k] || [], by: by };
};

test('ชีตที่หัวคอลัมน์ไม่ครบจะถูกเติมให้เอง ไม่ต้องรอใครไปกดซ่อม', () => {
  const g = boot();
  const sheet = g.book.sheets['FeePayments'];
  const full  = g.api.SCHEMA['FeePayments'].slice();

  // จำลองชีตของจริงที่ยังไม่รู้จักคอลัมน์ที่เพิ่งเพิ่มใน SCHEMA
  sheet.rows[0] = full.slice(0, full.length - 1);
  g.ctx.HEADERS_CHECKED = {};

  const t = admin(g);
  const r = g.call('getIncomeBoard', {}, t);
  assert.ok(r.ok, r.message);
  assert.deepStrictEqual(sheet.rows[0], full, 'หัวคอลัมน์ยังไม่ครบหลังเรียกใช้งาน');
});

test('รับเงินรวมสองรายการของบ้านเดียวกันได้ ยอดค้างลดทั้งคู่', () => {
  const g = boot();
  const t = admin(g);
  const { fam } = famRows(g, t);
  assert.ok(fam.length > 1, 'ข้อมูลตัวอย่างไม่มีบ้านที่ค้างหลายรายการ');

  const items = fam.map(r => ({ enrollmentId: r.id, amount: 100 }));
  const res = g.call('recordPayments',
    { items: items, method: 'cash', note: 'โอนรวม' }, t);
  assert.ok(res.ok, res.message);
  assert.strictEqual(res.data.count, items.length);
  assert.strictEqual(res.data.total, 100 * items.length);

  const after = g.call('getIncomeBoard', {}, t).data.rows;
  fam.forEach(r => {
    const now = after.find(x => x.id === r.id);
    assert.strictEqual(now.due, r.due - 100, r.childName + ' ยอดค้างไม่ลด');
  });
});

test('ทุกรายการในก้อนเดียวกันใช้ batchId เดียวกัน', () => {
  const g = boot();
  const t = admin(g);
  const { fam } = famRows(g, t);
  const res = g.call('recordPayments',
    { items: fam.map(r => ({ enrollmentId: r.id, amount: 50 })), method: 'cash' }, t);
  assert.ok(res.ok, res.message);

  const made = g.api.readAll('FeePayments')
    .filter(x => String(x.batchId) === String(res.data.batchId));
  assert.strictEqual(made.length, fam.length, 'จำนวนแถวที่ผูก batchId ไม่ตรง');
});

test('รับเงินรวมข้ามครอบครัวไม่ได้', () => {
  const g = boot();
  const t = admin(g);
  const { all } = famRows(g, t);
  const a = all[0];
  const b = all.find(r => r.parentId !== a.parentId);
  assert.ok(b, 'ข้อมูลตัวอย่างมีครอบครัวเดียว');

  const res = g.call('recordPayments',
    { items: [a, b].map(r => ({ enrollmentId: r.id, amount: 50 })), method: 'cash' }, t);
  assert.strictEqual(res.ok, false);
  assert.ok(/ครอบครัวเดียวกัน/.test(res.message), res.message);
});

test('รับเกินยอดค้างรายการใดรายการหนึ่งแล้วไม่บันทึกอะไรเลยทั้งก้อน', () => {
  const g = boot();
  const t = admin(g);
  const { fam } = famRows(g, t);
  const before = g.api.readAll('FeePayments').length;

  // รายการแรกพอดี รายการที่สองเกินยอดค้าง
  const items = [
    { enrollmentId: fam[0].id, amount: 100 },
    { enrollmentId: fam[1].id, amount: fam[1].due + 1 },
  ];
  const res = g.call('recordPayments', { items: items, method: 'cash' }, t);
  assert.strictEqual(res.ok, false);
  assert.ok(/รับเกิน/.test(res.message), res.message);
  assert.strictEqual(g.api.readAll('FeePayments').length, before,
    'ตรวจไม่ผ่านแล้วยังมีเงินเข้าไปบางรายการ — ยอดจะไม่ตรงโดยไม่มีอะไรฟ้อง');
});

test('ข้อความบอกด้วยว่ารายการไหนมีปัญหา', () => {
  const g = boot();
  const t = admin(g);
  const { fam } = famRows(g, t);
  const res = g.call('recordPayments', {
    items: [{ enrollmentId: fam[1].id, amount: fam[1].due + 1 }], method: 'cash' }, t);
  assert.ok(res.message.indexOf(fam[1].childName) >= 0,
    'ไม่ได้บอกว่ารายการไหน: ' + res.message);
});

test('ส่งรายการซ้ำในก้อนเดียวกันไม่ได้', () => {
  const g = boot();
  const t = admin(g);
  const { fam } = famRows(g, t);
  const res = g.call('recordPayments', {
    items: [{ enrollmentId: fam[0].id, amount: 50 },
            { enrollmentId: fam[0].id, amount: 50 }], method: 'cash' }, t);
  assert.strictEqual(res.ok, false);
  assert.ok(/ซ้ำ/.test(res.message), res.message);
});

test('โอนเงินต้องมีเลขอ้างอิง เงินสดไม่ต้อง', () => {
  const g = boot();
  const t = admin(g);
  const { fam } = famRows(g, t);
  const items = [{ enrollmentId: fam[0].id, amount: 50 }];

  const noRef = g.call('recordPayments', { items: items, method: 'transfer' }, t);
  assert.strictEqual(noRef.ok, false, 'โอนโดยไม่มีเลขอ้างอิงผ่านไปได้');

  const cash = g.call('recordPayments', { items: items, method: 'cash' }, t);
  assert.ok(cash.ok, cash.message);
});

test('ผู้ปกครองสั่งรับเงินรวมเองไม่ได้', () => {
  const g = boot();
  const r = g.call('recordPayments', { items: [], method: 'cash' }, parent(g));
  assert.strictEqual(r.ok, false);
  assert.strictEqual(r.code, 'FORBIDDEN');
});

test('QR รวมหลายรายการได้ยอดเท่าผลรวมที่ค้าง', () => {
  const g = boot();
  const t = admin(g);
  const { fam } = famRows(g, t);
  const sum = fam.reduce((n, r) => n + r.due, 0);

  const r = g.call('getPayQR', { enrollmentIds: fam.map(x => x.id) }, t);
  assert.ok(r.ok, r.message);
  assert.strictEqual(r.data.due, sum);
  assert.strictEqual(r.data.amount, sum, 'ไม่ได้ขอยอดมา ควรล็อกที่ยอดค้างรวม');

  const over = g.call('getPayQR',
    { enrollmentIds: fam.map(x => x.id), amount: sum + 1 }, t);
  assert.strictEqual(over.ok, false, 'ขอ QR เกินยอดค้างรวมได้');
});

test('QR รายการเดียวยังทำงานเหมือนเดิม', () => {
  const g = boot();
  const t = admin(g);
  const { all } = famRows(g, t);
  const r = g.call('getPayQR', { enrollmentId: all[0].id }, t);
  assert.ok(r.ok, r.message);
  assert.strictEqual(r.data.due, all[0].due);
});

test('สมุดบัญชีบันทึกทั้งเงินเข้าและเงินออก', () => {
  const g = boot();
  const t = admin(g);
  const r = g.call('getLedger', {}, t);
  assert.ok(r.ok, r.message);
  assert.ok(Array.isArray(r.data.inRows), 'ไม่มีรายการเงินเข้า');
  assert.ok(Array.isArray(r.data.outRows), 'ไม่มีรายการเงินออก');
  assert.ok(Array.isArray(r.data.months), 'ไม่มียอดรวมรายเดือน');
  assert.strictEqual(r.data.net, r.data.income.total - r.data.expense.total,
    'ยอดสุทธิไม่ตรงกับเงินเข้าลบเงินออก');
  // ยอดรวมรายเดือนต้องบวกกลับมาได้เท่ายอดรวมทั้งช่วง
  const sum = r.data.months.reduce((n, m) => n + m.income, 0);
  assert.strictEqual(sum, r.data.income.total, 'ยอดรายเดือนรวมแล้วไม่เท่ายอดทั้งช่วง');
});

// ── ผู้สอนประจำการลงทะเบียน (Phase 8) ───────────────────────

test('กำหนดผู้สอนให้การลงทะเบียนแล้วคาบในอนาคตย้ายตาม', () => {
  const g = boot();
  const t = admin(g);
  const e = g.call('getCourseBoard', {}, t).data.enrollments
    .find(x => !x.trainerId && x.state !== 'closed');
  assert.ok(e, 'ไม่มีการลงทะเบียนที่ยังไม่มีผู้สอนไว้ทดสอบ');
  const r = g.call('setEnrollmentTrainer',
    { enrollmentIds: [e.id], trainerId: 'T1', moveFuture: true }, t);
  assert.ok(r.ok, r.message);
  const after = g.call('getCourseBoard', {}, t).data.enrollments
    .find(x => x.id === e.id);
  assert.strictEqual(String(after.trainerId), 'T1');
});

test('ย้ายผู้สอนแล้วคาบที่ชนเวลาถูกข้าม ไม่เงียบ', () => {
  const g = boot();
  const t = admin(g);
  const r = g.call('setEnrollmentTrainer',
    { enrollmentIds: ['E4'], trainerId: 'T1', moveFuture: true }, t);
  assert.ok(r.ok, r.message);
  assert.ok(Array.isArray(r.data.skipped), 'ไม่ได้รายงานคาบที่ข้าม');
});

// ── ตั้งค่าศูนย์ ─────────────────────────────────────────────
// ค่าพวกนี้เคยเป็นค่าคงที่ในโค้ด ย้ายมาอยู่ในชีตแล้วต้องมีคนคอยคุม
// ว่าของเดิมยังทำงานเหมือนเดิมเมื่อยังไม่เคยตั้งค่า

test('ยังไม่เคยตั้งค่า ระบบใช้ค่าตั้งต้นจาก Config.gs', () => {
  const g = boot();
  const t = admin(g);
  const info = g.call('getSystemInfo', {}, t).data;
  assert.strictEqual(info.defaults.inviteTtlHours, 72);
  assert.ok(info.sheetUrl, 'ไม่มีลิงก์ชีต');
  assert.ok(info.counts.children > 0, 'นับเด็กไม่ได้');
  // เทียบเป็นข้อความ เพราะอาร์เรย์ที่มาจากใน VM คนละ realm กับของชุดทดสอบ
  // deepStrictEqual จะไม่ผ่านทั้งที่ค่าเหมือนกันทุกตัว
  assert.strictEqual(info.bands.map(b => b.id).join(','), 'b1,b2,b3,b4,b5');
});

test('ตั้งชื่อศูนย์แล้วอีเมลใช้ชื่อใหม่', () => {
  const g = boot();
  const t = admin(g);
  assert.ok(g.call('saveSettings', { centerName: 'ศูนย์ทดสอบชื่อใหม่' }, t).ok);

  const before = g.mails.length;
  const r = g.call('saveUser',
    { name: 'ครูทดลอง', email: 'try@example.com', role: 'trainer' }, t);
  assert.ok(r.ok, r.message);
  assert.ok(g.mails.length > before, 'ไม่ได้ส่งอีเมลเชิญ');
  assert.ok(g.mails[g.mails.length - 1].subject.indexOf('ศูนย์ทดสอบชื่อใหม่') >= 0,
    'อีเมลยังใช้ชื่อเดิม: ' + g.mails[g.mails.length - 1].subject);
});

test('ตั้งช่วงอายุเองแล้วการจัดกลุ่มเด็กเปลี่ยนตาม', () => {
  const g = boot();
  const t = admin(g);
  const bands = [
    { label: 'เล็ก', min: 0, max: 5 },
    { label: 'โต',  min: 6, max: 99 },
  ];
  assert.ok(g.call('saveSettings', { ageBands: JSON.stringify(bands) }, t).ok);

  const groups = g.call('getPeople', {}, t).data.bands || [];
  const names  = groups.map(b => b.label);
  assert.ok(names.indexOf('เล็ก') >= 0 && names.indexOf('โต') >= 0,
    'หน้าเด็กยังใช้ช่วงเดิม: ' + names.join(', '));
});

test('ช่วงอายุที่เว้นช่องไว้บันทึกไม่ได้', () => {
  const g = boot();
  const t = admin(g);
  const gap = [{ label: 'เล็ก', min: 0, max: 5 }, { label: 'โต', min: 8, max: 99 }];
  const r = g.call('saveSettings', { ageBands: JSON.stringify(gap) }, t);
  assert.strictEqual(r.ok, false, 'เว้นอายุ 6–7 ไว้แล้วยังบันทึกได้');
  assert.ok(/ต่อจากช่วงก่อนหน้า/.test(r.message), r.message);
});

test('ช่วงอายุที่ซ้อนกันบันทึกไม่ได้', () => {
  const g = boot();
  const r = g.call('saveSettings', { ageBands: JSON.stringify(
    [{ label: 'เล็ก', min: 0, max: 6 }, { label: 'โต', min: 5, max: 99 }]) }, admin(g));
  assert.strictEqual(r.ok, false, 'ช่วงซ้อนกันแล้วยังบันทึกได้');
});

test('อายุลิงก์ที่ตั้งนอกช่วงที่ใช้งานได้จริงถูกตีกลับ', () => {
  const g = boot();
  const t = admin(g);
  assert.strictEqual(g.call('saveSettings', { inviteTtlHours: 0 }, t).ok, false);
  assert.strictEqual(g.call('saveSettings', { resetTtlMinutes: 1 }, t).ok, false);
  assert.ok(g.call('saveSettings', { inviteTtlHours: 48 }, t).ok);
});

test('ที่อยู่หน้าเว็บต้องเป็นลิงก์จริง', () => {
  const g = boot();
  const t = admin(g);
  assert.strictEqual(g.call('saveSettings', { siteUrl: 'ศูนย์ของเรา' }, t).ok, false);
  assert.ok(g.call('saveSettings', { siteUrl: 'https://example.com/' }, t).ok);
});

test('ผู้ปกครองดูข้อมูลระบบไม่ได้ และเห็นค่าตั้งค่าแค่พร้อมเพย์', () => {
  const g = boot();
  const t = parent(g);
  assert.strictEqual(g.call('getSystemInfo', {}, t).code, 'FORBIDDEN');

  const s = g.call('getSettings', {}, t).data;
  assert.strictEqual(s.readOnly, true);
  assert.strictEqual(s.taxId, undefined, 'เลขผู้เสียภาษีของศูนย์หลุดไปถึงผู้ปกครอง');
  assert.strictEqual(s.siteUrl, undefined);
});

// ── รอบบัญชี ยอดยกมา และการกระทบยอดธนาคาร ───────────────────
// การปิดเดือนที่ไม่ได้ล็อกอะไรเลยคือป้ายติดไว้เฉย ๆ
// ซึ่งแย่กว่าไม่มี เพราะคนจะเชื่อว่าตัวเลขนิ่งแล้วทั้งที่ยังขยับได้

// เดือนก่อนหน้าเดือนปัจจุบัน ใช้ทดสอบการปิดรอบ
const lastYm = () => {
  const d = new Date();
  d.setDate(1); d.setMonth(d.getMonth() - 1);
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');
};

test('ปิดเดือนแล้วรับเงินย้อนเข้าเดือนนั้นไม่ได้จริง', () => {
  const g  = boot();
  const t  = admin(g);
  const ym = lastYm();

  const r = g.call('getIncomeBoard', {}, t).data.rows
    .find(x => x.due > 0 && x.status !== 'noprice');

  // ก่อนปิด ลงย้อนหลังเข้าเดือนนั้นได้
  const before = g.call('recordPayments',
    { items: [{ enrollmentId: r.id, amount: 50 }], method: 'cash', paidAt: ym + '-15' }, t);
  assert.ok(before.ok, before.message);

  assert.ok(g.call('closeMonth', { ym: ym, anyway: true }, t).ok);

  const after = g.call('recordPayments',
    { items: [{ enrollmentId: r.id, amount: 50 }], method: 'cash', paidAt: ym + '-16' }, t);
  assert.strictEqual(after.ok, false, 'ปิดเดือนแล้วยังลงเงินย้อนหลังได้');
  assert.ok(/ปิดรอบ/.test(after.message), 'ข้อความไม่ได้บอกว่าเพราะปิดรอบ: ' + after.message);

  // เดือนปัจจุบันต้องยังลงได้ตามปกติ
  assert.ok(g.call('recordPayments',
    { items: [{ enrollmentId: r.id, amount: 50 }], method: 'cash' }, t).ok);
});

test('ปิดเดือนแล้วลบรายการของเดือนนั้นไม่ได้', () => {
  const g  = boot();
  const t  = admin(g);
  const ym = lastYm();
  const r  = g.call('getIncomeBoard', {}, t).data.rows
    .find(x => x.due > 0 && x.status !== 'noprice');

  const paid = g.call('recordPayments',
    { items: [{ enrollmentId: r.id, amount: 50 }], method: 'cash', paidAt: ym + '-15' }, t);
  const pid = g.call('getIncomeBoard', {}, t).data.rows
    .find(x => x.id === r.id).payments.slice(-1)[0].id;
  assert.ok(paid.ok);

  assert.ok(g.call('closeMonth', { ym: ym, anyway: true }, t).ok);
  assert.strictEqual(g.call('removePayment', { id: pid }, t).ok, false);
});

test('ปิดเดือนปัจจุบันไม่ได้ และปิดซ้ำไม่ได้', () => {
  const g = boot();
  const t = admin(g);
  const now = g.call('getAccounting', {}, t).data.today.slice(0, 7);

  assert.strictEqual(g.call('closeMonth', { ym: now }, t).ok, false);
  assert.ok(g.call('closeMonth', { ym: lastYm(), anyway: true }, t).ok);
  assert.strictEqual(g.call('closeMonth', { ym: lastYm() }, t).ok, false);
});

test('ปิดเดือนที่ยังมีเงินโอนไม่ได้ยืนยัน จะถามก่อน ไม่ปิดให้เงียบ ๆ', () => {
  const g  = boot();
  const t  = admin(g);
  const ym = lastYm();
  const r  = g.call('getIncomeBoard', {}, t).data.rows
    .find(x => x.due > 0 && x.status !== 'noprice');

  assert.ok(g.call('recordPayments', {
    items: [{ enrollmentId: r.id, amount: 50 }],
    method: 'transfer', reference: 'TRF-1', paidAt: ym + '-10' }, t).ok);

  const ask = g.call('closeMonth', { ym: ym }, t);
  assert.ok(ask.ok, ask.message);
  assert.strictEqual(ask.data.needConfirm, true, 'ปิดให้เลยทั้งที่ยังมีรายการค้างยืนยัน');
  // ข้อมูลตัวอย่างอาจมีเงินโอนของเดือนก่อนอยู่แล้ว ขอแค่รายการที่เพิ่งลงต้องติดมาด้วย
  assert.ok(ask.data.open.some(x => x.paidAt === ym + '-10'),
    'รายการที่เพิ่งลงไม่ได้อยู่ในรายการค้างยืนยัน');

  // ยังไม่ได้ปิดจริง ลงเงินได้อยู่
  assert.ok(g.call('recordPayments',
    { items: [{ enrollmentId: r.id, amount: 10 }], method: 'cash', paidAt: ym + '-11' }, t).ok);
});

test('เปิดเดือนใหม่ต้องมีเหตุผล แล้วลงเงินได้อีกครั้ง', () => {
  const g  = boot();
  const t  = admin(g);
  const ym = lastYm();
  const r  = g.call('getIncomeBoard', {}, t).data.rows
    .find(x => x.due > 0 && x.status !== 'noprice');

  assert.ok(g.call('closeMonth', { ym: ym, anyway: true }, t).ok);
  assert.strictEqual(g.call('reopenMonth', { ym: ym, reason: ' ' }, t).ok, false);
  assert.ok(g.call('reopenMonth', { ym: ym, reason: 'ลงยอดผิดเดือน' }, t).ok);

  assert.ok(g.call('recordPayments',
    { items: [{ enrollmentId: r.id, amount: 50 }], method: 'cash', paidAt: ym + '-20' }, t).ok);
});

test('ยืนยันเงินเข้าแล้วยอดค้างยืนยันลดลง และเงินสดไม่ต้องยืนยัน', () => {
  const g = boot();
  const t = admin(g);
  const r = g.call('getIncomeBoard', {}, t).data.rows
    .find(x => x.due > 0 && x.status !== 'noprice');

  // ข้อมูลตัวอย่างอิงวันที่ปัจจุบัน บางวันมีเงินโอนค้างยืนยันอยู่ในเดือนนี้แล้ว จึงวัดเทียบกับยอดก่อนลงเงิน
  const b0 = g.call('getAccounting', {}, t).data.bank;

  assert.ok(g.call('recordPayments', {
    items: [{ enrollmentId: r.id, amount: 300 }], method: 'transfer', reference: 'TRF-9' }, t).ok);
  assert.ok(g.call('recordPayments',
    { items: [{ enrollmentId: r.id, amount: 100 }], method: 'cash' }, t).ok);

  const b1 = g.call('getAccounting', {}, t).data.bank;
  assert.strictEqual(b1.count, b0.count + 1, 'เงินสดถูกนับเข้ามากระทบยอดด้วย');
  assert.strictEqual(b1.openSum, b0.openSum + 300);

  const mine = b1.open.find(x => x.ref === 'TRF-9');
  assert.ok(mine, 'ไม่พบรายการโอนที่เพิ่งลง');
  assert.ok(g.call('confirmPayment', { id: mine.id, confirmed: true }, t).ok);
  const b2 = g.call('getAccounting', {}, t).data.bank;
  assert.strictEqual(b2.openSum, b0.openSum);
  assert.strictEqual(b2.okSum, b0.okSum + 300);
});

test('ยอดยกมาเข้าไปอยู่ในสรุปการเงิน', () => {
  const g = boot();
  const t = admin(g);
  const today = g.call('getAccounting', {}, t).data.today;

  // ยังไม่ตั้งวันเริ่มใช้ระบบ ไม่เดาเงินคงเหลือให้
  assert.strictEqual(g.call('getLedger', {}, t).data.opening.cashNow, null);

  assert.ok(g.call('saveSettings',
    { systemStart: today.slice(0, 8) + '01', openingCash: '45000' }, t).ok);

  const o = g.call('getLedger', {}, t).data.opening;
  assert.strictEqual(o.cash, 45000);
  assert.ok(o.cashNow !== null && o.cashNow >= 45000,
    'เงินคงเหลือไม่ได้นับยอดยกมาเข้าไปด้วย: ' + o.cashNow);
});

test('วันเริ่มใช้ระบบที่รูปแบบผิดถูกตีกลับ', () => {
  const g = boot();
  const t = admin(g);
  assert.strictEqual(g.call('saveSettings', { systemStart: '1 ส.ค. 69' }, t).ok, false);
  assert.ok(g.call('saveSettings', { systemStart: '2026-08-01' }, t).ok);
});

test('รอบบัญชีเป็นของผู้ดูแลศูนย์เท่านั้น', () => {
  const g = boot();
  assert.strictEqual(g.call('getAccounting', {}, trainer(g)).code, 'FORBIDDEN');
  assert.strictEqual(g.call('closeMonth', { ym: lastYm() }, parent(g)).code, 'FORBIDDEN');
});

// ── เงื่อนไขการจ้างผู้สอน ───────────────────────────────────
// ค่าพวกนี้คิดเงินจริง ตั้งผิดแล้วผู้สอนได้ไม่ครบและไม่มีอะไรฟ้อง
// เพราะตัวเลขที่ออกมาดูสมเหตุสมผล แค่ผิด

// คาบที่สอนแล้วและยังไม่ได้จ่าย เอาไว้ดูว่าค่าสอนคิดออกมาเท่าไร
const oneClass = (g, t) => {
  const rows = g.call('getFinanceBoard', {}, t).data.classes.filter(c => !c.payoutId);
  assert.ok(rows.length, 'ข้อมูลตัวอย่างไม่มีคาบที่ค้างจ่าย');
  return rows[0];
};

test('รายคาบ คิดจากอัตราของคอร์ส ไม่ขึ้นกับจำนวนเด็ก', () => {
  const g = boot();
  const t = admin(g);
  const c = oneClass(g, t);
  assert.strictEqual(c.fee, c.rate, 'รายคาบแต่ยอดไม่เท่าอัตราของคอร์ส');
});

test('รายหัวเด็ก คิดจากจำนวนเด็กที่มาจริง', () => {
  const g = boot();
  const t = admin(g);
  assert.ok(g.call('saveSettings', { hireModel: 'perHead', hirePerHead: '120' }, t).ok);
  const c = oneClass(g, t);
  const came = c.children.length - c.absentCount;
  assert.strictEqual(c.fee, 120 * came,
    `เด็กมา ${came} คน ควรได้ ${120 * came} แต่ได้ ${c.fee}`);
});

test('รายคาบบวกต่อหัว บวกเฉพาะเด็กตั้งแต่คนที่กำหนด', () => {
  const g = boot();
  const t = admin(g);
  assert.ok(g.call('saveSettings',
    { hireModel: 'base+head', hirePerHead: '50', hireHeadFrom: '3' }, t).ok);
  const c = oneClass(g, t);
  const came  = c.children.length - c.absentCount;
  const extra = Math.max(0, came - 2);
  assert.strictEqual(c.fee, c.rate + 50 * extra,
    `เด็กมา ${came} คน ควรบวก ${extra} หัว แต่ได้ ${c.fee} จากฐาน ${c.rate}`);
});

test('รายชั่วโมง คิดจากเวลาจริงของคาบ', () => {
  const g = boot();
  const t = admin(g);
  assert.ok(g.call('saveSettings', { hireModel: 'perHour', hirePerHour: '300' }, t).ok);
  const c = oneClass(g, t);
  const hrs = (Number(c.endTime.slice(0, 2)) * 60 + Number(c.endTime.slice(3, 5))
            - Number(c.startTime.slice(0, 2)) * 60 - Number(c.startTime.slice(3, 5))) / 60;
  assert.strictEqual(c.fee, Math.round(300 * hrs * 100) / 100,
    `คาบยาว ${hrs} ชั่วโมง แต่ได้ ${c.fee}`);
});

test('ค่าเดินทางบวกทุกคาบที่ได้เงิน', () => {
  const g = boot();
  const t = admin(g);
  const before = oneClass(g, t).fee;
  assert.ok(g.call('saveSettings', { travelPerClass: '80' }, t).ok);
  assert.strictEqual(oneClass(g, t).fee, before + 80);
});

test('ค่าตั้งการจ้างที่ไม่อยู่ในตัวเลือก หรือติดลบ ถูกตีกลับ', () => {
  const g = boot();
  const t = admin(g);
  assert.strictEqual(g.call('saveSettings', { hireModel: 'เหมาจ่าย' }, t).ok, false);
  assert.strictEqual(g.call('saveSettings', { absentAllPay: 'บางที' }, t).ok, false);
  assert.strictEqual(g.call('saveSettings', { travelPerClass: '-50' }, t).ok, false);
  assert.strictEqual(g.call('saveSettings', { withholding: '99' }, t).ok, false);
  assert.ok(g.call('saveSettings', { hireModel: 'perHour', withholding: '3' }, t).ok);
});

test('ภาษีหัก ณ ที่จ่าย หักจากยอดรอบ และเก็บที่มาของตัวเลขไว้ในใบจ่าย', () => {
  const g = boot();
  const t = admin(g);
  assert.ok(g.call('saveSettings', { withholding: '3' }, t).ok);

  const c   = oneClass(g, t);
  const res = g.call('createPayout',
    { trainerId: c.trainerId, sessionIds: c.sessionIds, method: 'cash' }, t);
  assert.ok(res.ok, res.message);

  const d = res.data;
  assert.strictEqual(d.gross, c.fee);
  assert.strictEqual(d.withheld, Math.round(c.fee * 3) / 100);
  assert.strictEqual(d.amount, Math.round((c.fee - d.withheld) * 100) / 100);

  // ใบจ่ายต้องตอบได้เองว่ายอดนี้มาจากไหน ไม่ใช่ต้องคิดใหม่จากค่าตั้งปัจจุบัน
  const det = g.call('getPayoutDetail', { id: d.id }, t).data.payout;
  assert.strictEqual(det.withheldPct, 3);
  assert.strictEqual(det.gross, c.fee);
});

test('ขั้นต่ำต่อเดือนเติมให้ถึงก่อน แล้วค่อยหักภาษี', () => {
  const g = boot();
  const t = admin(g);
  const c = oneClass(g, t);
  const min = c.fee + 1000;
  assert.ok(g.call('saveSettings',
    { monthlyMin: String(min), withholding: '3' }, t).ok);

  const d = g.call('createPayout',
    { trainerId: c.trainerId, sessionIds: c.sessionIds, method: 'cash' }, t).data;

  assert.strictEqual(d.topup, 1000, 'ไม่ได้เติมให้ถึงขั้นต่ำ');
  // หักจากยอดหลังเติม ถ้าหักก่อนเติมผู้สอนจะได้ไม่ถึงขั้นต่ำที่ตกลงไว้
  assert.strictEqual(d.withheld, Math.round(min * 3) / 100);
  assert.strictEqual(d.amount, Math.round((min - d.withheld) * 100) / 100);
});

test('ค่าตั้งที่เปลี่ยนทีหลังไม่ย้อนไปแก้ใบจ่ายเก่า', () => {
  const g = boot();
  const t = admin(g);
  const c = oneClass(g, t);
  const d = g.call('createPayout',
    { trainerId: c.trainerId, sessionIds: c.sessionIds, method: 'cash' }, t).data;

  assert.ok(g.call('saveSettings', { withholding: '5', travelPerClass: '500' }, t).ok);
  const det = g.call('getPayoutDetail', { id: d.id }, t).data.payout;
  assert.strictEqual(det.amount, d.amount, 'ใบจ่ายเก่าเปลี่ยนตามค่าตั้งใหม่');
  assert.strictEqual(det.withheldPct, 0);
});

// ── ใบเสร็จและใบกำกับภาษี ───────────────────────────────────
// เลขที่เอกสารเป็นของที่สรรพากรดูเป็นหลัก ห้ามข้ามห้ามซ้ำ
// สองเรื่องนี้พังเงียบ ตรวจเจอตอนถูกเรียกดูย้อนหลังซึ่งแก้ไม่ทันแล้ว

// รับเงินหนึ่งก้อนแล้วคืน batchId มาให้ ใช้เป็นจุดตั้งต้นของเทสใบเสร็จ
const payOnce = (g, t, amount) => {
  const r = g.call('getIncomeBoard', {}, t).data.rows
    .find(x => x.due > 0 && x.status !== 'noprice');
  const res = g.call('recordPayments',
    { items: [{ enrollmentId: r.id, amount: amount || 100 }], method: 'cash' }, t);
  assert.ok(res.ok, res.message);
  return res.data.batchId;
};

test('ออกใบเสร็จแล้วได้เลขที่นับต่อจากเล่มกระดาษเดิม', () => {
  const g = boot();
  const t = admin(g);
  assert.ok(g.call('saveSettings', { receiptLastManual: '0005' }, t).ok);

  const res = g.call('issueReceipt', { batchId: payOnce(g, t) }, t);
  assert.ok(res.ok, res.message);
  assert.strictEqual(res.data.receiptNo, '0006', 'ไม่ได้นับต่อจาก 0005');
  assert.strictEqual(res.data.status, 'issued');
});

test('เลขที่เอกสารไม่ซ้ำและไม่ข้าม แม้ออกหลายใบติดกัน', () => {
  const g = boot();
  const t = admin(g);
  const got = [];
  for (let i = 0; i < 3; i++) {
    const r = g.call('issueReceipt', { batchId: payOnce(g, t, 50) }, t);
    assert.ok(r.ok, r.message);
    got.push(r.data.receiptNo);
  }
  assert.strictEqual(got.join(','), '0001,0002,0003');
});

test('เงินก้อนเดียวออกใบซ้ำไม่ได้', () => {
  const g = boot();
  const t = admin(g);
  const b = payOnce(g, t);
  assert.ok(g.call('issueReceipt', { batchId: b }, t).ok);

  const again = g.call('issueReceipt', { batchId: b }, t);
  assert.strictEqual(again.ok, false, 'ออกใบซ้ำให้เงินก้อนเดิมได้');
});

test('ยกเลิกใบแล้วเลขเดิมยังอยู่ และไม่ถูกนำไปใช้ซ้ำ', () => {
  const g = boot();
  const t = admin(g);
  const first = g.call('issueReceipt', { batchId: payOnce(g, t, 50) }, t).data;

  const v = g.call('voidReceipt', { id: first.id, reason: 'ลงยอดผิด' }, t);
  assert.ok(v.ok, v.message);
  assert.strictEqual(v.data.status, 'void');
  assert.strictEqual(v.data.receiptNo, first.receiptNo, 'ยกเลิกแล้วเลขหาย');

  // ใบถัดไปต้องไม่วนกลับมาใช้เลขของใบที่ยกเลิก
  const next = g.call('issueReceipt', { batchId: payOnce(g, t, 50) }, t).data;
  assert.notStrictEqual(next.receiptNo, first.receiptNo, 'เลขของใบที่ยกเลิกถูกใช้ซ้ำ');

  // และใบที่ยกเลิกต้องยังอยู่ในรายการ ไม่ใช่หายไปจากเล่ม
  const rows = g.call('listReceipts', {}, t).data.rows;
  assert.ok(rows.some(r => r.receiptNo === first.receiptNo), 'ใบที่ยกเลิกหายไปจากเล่ม');
});

test('ยกเลิกต้องบอกเหตุผล', () => {
  const g = boot();
  const t = admin(g);
  const r = g.call('issueReceipt', { batchId: payOnce(g, t, 50) }, t).data;
  assert.strictEqual(g.call('voidReceipt', { id: r.id, reason: '  ' }, t).ok, false);
});

test('ยังไม่จด VAT ใบที่ออกต้องเป็นใบเสร็จ ไม่ใช่ใบกำกับภาษี', () => {
  const g = boot();
  const t = admin(g);
  const a = g.call('issueReceipt', { batchId: payOnce(g, t, 50) }, t).data;
  assert.strictEqual(a.docKind, 'receipt');

  assert.ok(g.call('saveSettings', { vatRegistered: '1' }, t).ok);
  const b = g.call('issueReceipt', { batchId: payOnce(g, t, 50) }, t).data;
  assert.strictEqual(b.docKind, 'tax');
});

test('e-Tax เลือกไม่ได้ถ้ายังไม่จด VAT หรือยังไม่มีเลขที่คำขอ', () => {
  const g = boot();
  const t = admin(g);
  assert.strictEqual(g.call('saveSettings', { receiptDeliver: 'etax' }, t).ok, false);
  assert.strictEqual(
    g.call('saveSettings', { receiptDeliver: 'etax', vatRegistered: '1' }, t).ok, false);
  assert.ok(g.call('saveSettings',
    { receiptDeliver: 'etax', vatRegistered: '1', etaxRequestNo: 'RD-2569-001' }, t).ok);
});

test('ค่าตั้งใบเสร็จที่ไม่อยู่ในตัวเลือกถูกตีกลับ', () => {
  const g = boot();
  const t = admin(g);
  assert.strictEqual(g.call('saveSettings', { receiptNoReset: 'ทุกสัปดาห์' }, t).ok, false);
  assert.strictEqual(g.call('saveSettings', { receiptLastManual: 'A-0005' }, t).ok, false);
  assert.ok(g.call('saveSettings', { receiptNoReset: 'year' }, t).ok);
});

test('รูปแบบเลขที่ที่ไม่มีตัวนับถูกตีกลับ ไม่งั้นทุกใบจะได้เลขเดียวกัน', () => {
  const g = boot();
  const t = admin(g);
  assert.strictEqual(g.call('saveSettings', { receiptNoFormat: 'RC-2569' }, t).ok, false);
  assert.ok(g.call('saveSettings', { receiptNoFormat: 'RC{ปี}-{ลำดับ4หลัก}' }, t).ok);
});

test('รูปแบบเลขที่ใช้ได้จริงตามที่เขียนไว้', () => {
  const g = boot();
  const t = admin(g);
  const be = String(new Date().getFullYear() + 543);

  assert.ok(g.call('saveSettings',
    { receiptNoFormat: 'RC' + '{ปี}' + '-{ลำดับ3หลัก}', receiptLastManual: '41' }, t).ok);
  const r = g.call('issueReceipt', { batchId: payOnce(g, t, 50) }, t);
  assert.ok(r.ok, r.message);
  assert.strictEqual(r.data.receiptNo, 'RC' + be + '-042');

  // ใบถัดไปต้องนับต่อ ไม่ใช่เริ่มใหม่เพราะอ่านเลขจากรูปแบบไม่ออก
  const r2 = g.call('issueReceipt', { batchId: payOnce(g, t, 50) }, t);
  assert.strictEqual(r2.data.receiptNo, 'RC' + be + '-043');
});

test('เริ่มนับใหม่ทุกปีแต่รูปแบบไม่มีปี ระบบเติมตัวแบ่งรอบให้เอง', () => {
  const g = boot();
  const t = admin(g);
  assert.ok(g.call('saveSettings', { receiptNoReset: 'year' }, t).ok);
  const no = g.call('issueReceipt', { batchId: payOnce(g, t, 50) }, t).data.receiptNo;
  // ตัวแบ่งรอบเป็น พ.ศ. เพราะเอกสารไทยนับปีแบบนั้น
  const be = String(new Date().getFullYear() + 543);
  assert.ok(no.indexOf(be) === 0,
    'ตั้งให้เริ่มใหม่ทุกปีแต่เลขไม่มีอะไรแยกปี เลขจะวนมาซ้ำของปีก่อน: ' + no);
});

test('รูปที่ไม่ใช่ภาพ หรือใหญ่เกินช่องในชีต ถูกตีกลับ', () => {
  const g = boot();
  const t = admin(g);
  assert.strictEqual(g.call('saveSettings', { receiptLogo: 'https://x/logo.png' }, t).ok, false);
  assert.strictEqual(
    g.call('saveSettings', { receiptLogo: 'data:image/png;base64,' + 'A'.repeat(50000) }, t).ok,
    false);
  assert.ok(g.call('saveSettings', { receiptLogo: 'data:image/png;base64,AAAA' }, t).ok);
});

test('โลโก้กับลายเซ็นที่ตั้งไว้ไปถึงใบ', () => {
  const g = boot();
  const t = admin(g);
  assert.ok(g.call('saveSettings', {
    receiptLogo: 'data:image/png;base64,LOGO',
    receiptSign: 'data:image/png;base64,SIGN',
  }, t).ok);
  const c = g.call('listReceipts', {}, t).data.center;
  assert.strictEqual(c.logo, 'data:image/png;base64,LOGO');
  assert.strictEqual(c.sign, 'data:image/png;base64,SIGN');
});

test('ผู้ปกครองเห็นเฉพาะใบของตัวเอง และออกใบเองไม่ได้', () => {
  const g = boot();
  const t = admin(g);
  const mine = g.call('issueReceipt', { batchId: payOnce(g, t, 50) }, t).data;

  const p    = parent(g);
  const rows = g.call('listReceipts', {}, p).data.rows;
  rows.forEach(r => assert.strictEqual(r.childName, mine.childName,
    'ผู้ปกครองเห็นใบของบ้านอื่น'));

  assert.strictEqual(g.call('issueReceipt', { batchId: 'x' }, p).code, 'FORBIDDEN');
  assert.strictEqual(g.call('voidReceipt', { id: mine.id }, p).code, 'FORBIDDEN');
});

test('ผู้สอนไม่เกี่ยวกับเอกสารการเงิน', () => {
  const g = boot();
  assert.strictEqual(g.call('listReceipts', {}, trainer(g)).code, 'FORBIDDEN');
});

test('เงินก้อนเดียวที่ลงหลายคอร์สได้ใบเดียวหลายบรรทัด', () => {
  const g = boot();
  const t = admin(g);
  const { fam } = famRows(g, t);
  assert.ok(fam.length > 1, 'ข้อมูลตัวอย่างไม่มีบ้านที่ค้างหลายรายการ');

  const paid = g.call('recordPayments',
    { items: fam.map(r => ({ enrollmentId: r.id, amount: 100 })),
      method: 'transfer', reference: 'TRF-7788' }, t);
  assert.ok(paid.ok, paid.message);
  const b = paid.data.batchId;

  const r = g.call('issueReceipt', { batchId: b }, t).data;
  assert.strictEqual(r.items.length, fam.length, 'บรรทัดในใบไม่เท่ากับรายการที่รับเงิน');
  assert.strictEqual(r.net, 100 * fam.length);
});

test('เงินที่รับแล้วแต่ยังไม่ได้ออกใบขึ้นเตือน และหายไปเมื่อออกใบแล้ว', () => {
  const g = boot();
  const t = admin(g);
  const b = payOnce(g, t, 50);

  const before = g.call('listReceipts', {}, t).data.pending;
  assert.ok(before.some(x => x.batchId === b), 'ไม่ขึ้นเตือนว่ายังไม่ได้ออกใบ');

  g.call('issueReceipt', { batchId: b }, t);
  const after = g.call('listReceipts', {}, t).data.pending;
  assert.ok(!after.some(x => x.batchId === b), 'ออกใบแล้วยังขึ้นเตือนอยู่');
});

// ── ตารางนัด: รายชื่อผู้สอนไว้กรองและกำหนดสี ──────────────────

test('getSchedule ส่งรายชื่อผู้ฝึกสอนให้ผู้ดูแลเท่านั้น และเรียงตามตารางผู้ฝึกสอน', () => {
  const g = boot();
  const w = { from: '2000-01-01', to: '2099-12-31' };

  const a = g.call('getSchedule', w, admin(g));
  assert.ok(a.ok, a.message);
  assert.ok(Array.isArray(a.data.trainers) && a.data.trainers.length >= 2,
    'ผู้ดูแลต้องได้รายชื่อผู้ฝึกสอน');
  assert.strictEqual(a.data.trainers.map(t => t.id).join(','), ['T1', 'T2', 'T3'].slice(0, a.data.trainers.length).join(','),
    'ลำดับต้องคงที่ ไม่งั้นสีประจำผู้สอนสลับกันเวลาเปลี่ยนเดือน');

  const t = g.call('getSchedule', w, trainer(g));
  assert.ok(t.ok, t.message);
  assert.strictEqual(t.data.trainers.length, 0, 'ผู้ฝึกสอนไม่ควรได้รายชื่อเพื่อนร่วมงาน');

  const p = g.call('getSchedule', w, parent(g));
  assert.strictEqual(p.data.trainers.length, 0, 'ผู้ปกครองไม่ควรได้รายชื่อผู้ฝึกสอน');
});

// ── รูปกิจกรรม ──────────────────────────────────────────────

// JPEG เล็ก ๆ ที่ผ่านการตรวจไบต์ (FF D8 FF) ไม่ต้องเป็นรูปจริง เพราะหลังบ้านไม่ถอดรหัสภาพ
function jpegUrl(n, first) {
  const bytes = Buffer.alloc(n || 400, 7);
  (first || [0xFF, 0xD8, 0xFF, 0xE0]).forEach((b, i) => { bytes[i] = b; });
  return 'data:image/jpeg;base64,' + bytes.toString('base64');
}

// นัดที่เกิดขึ้นแล้ว ยังไม่ได้เช็กชื่อ เลือกตามผู้สอน/เด็กได้
function freeSession(g, pick) {
  const enr = g.api.readAll('Enrollments');
  return g.api.readAll('Sessions').filter(s =>
    !s.attendance && s.status !== 'cancelled' && String(s.date) <= g.api.todayTH())
    .filter(s => !pick || pick(s, enr.find(e => String(e.id) === String(s.enrollmentId)) || {}));
}

function presentSession(g, t, pick) {
  const s = freeSession(g, pick)[0];
  assert.ok(s, 'ไม่มีนัดสำหรับทดสอบรูป');
  assert.ok(g.call('markAttendance', { id: s.id, attendance: 'present' }, t).ok);
  return s;
}

function upPhoto(g, t, ids, extra) {
  return g.call('uploadActivityPhoto', Object.assign(
    { sessionIds: [].concat(ids), full: jpegUrl(900), thumb: jpegUrl(400), scope: 'family' }, extra || {}), t);
}

test('รูปกิจกรรม: อัปได้เฉพาะเด็กที่เช็กมา/สาย เก็บเป็นไฟล์ส่วนตัวสองไฟล์ (เต็ม+ย่อ)', () => {
  const g = boot();
  const t = admin(g);
  const s = freeSession(g)[0];

  const no = upPhoto(g, t, s.id);
  assert.strictEqual(no.ok, false, 'เด็กที่ยังไม่เช็กชื่อต้องแนบรูปไม่ได้');
  assert.strictEqual(Object.keys(g.drive.files).length, 0);

  assert.ok(g.call('markAttendance', { id: s.id, attendance: 'late' }, t).ok);
  const r = upPhoto(g, t, s.id);
  assert.ok(r.ok, r.message);
  assert.strictEqual(Object.keys(g.drive.files).length, 2, 'ต้องมีไฟล์รูปเต็มกับรูปย่อ');

  const row = g.api.readAll('Photos')[0];
  assert.strictEqual(row.scope, 'family');
  assert.ok(String(row.linkedId).indexOf(',' + s.id + ',') >= 0);
  assert.ok(!row.fileUrl && !row.thumbUrl, 'ห้ามเก็บ URL ของไดรฟ์ไว้ในชีต');
  assert.ok(String(row.fileName).indexOf('.jpg') > 0);

  const board = g.call('getActivityBoard', {}, t).data.rows.find(x => String(x.id) === String(s.id));
  assert.strictEqual(board.photos.length, 1);
  assert.strictEqual(board.photos[0].id, r.data.photo.id);
});

test('รูปกิจกรรม: ปฏิเสธไฟล์ที่ไม่ใช่ JPEG จริง ใหญ่เกิน ขอบเขตแปลก และเกินหกรูป', () => {
  const g = boot();
  const t = admin(g);
  const s = presentSession(g, t);

  const bad = [
    { full: 'data:image/png;base64,AAAA' },
    { full: jpegUrl(900, [0x89, 0x50, 0x4E, 0x47]) },               // PNG ที่แกล้งใส่ชนิดเป็น jpeg
    { full: jpegUrl(1700000) },
    { thumb: jpegUrl(130000) },
    { full: 'ไม่ใช่รูป' },
    { scope: 'publish' },                                              // ยังไม่มีระบบยินยอม
    { scope: 'everyone' },
  ];
  bad.forEach(x => assert.strictEqual(upPhoto(g, t, s.id, x).ok, false, JSON.stringify(Object.keys(x))));
  assert.strictEqual(g.api.readAll('Photos').length, 0);
  assert.strictEqual(Object.keys(g.drive.files).length, 0, 'รูปที่ไม่ผ่านต้องไม่ถูกสร้างในไดรฟ์');

  for (let i = 0; i < 6; i++) assert.ok(upPhoto(g, t, s.id).ok, 'รูปที่ ' + (i + 1));
  const seventh = upPhoto(g, t, s.id);
  assert.strictEqual(seventh.ok, false);
  assert.ok(String(seventh.message).indexOf('6') >= 0, seventh.message);
});

test('รูปกิจกรรม: ผู้สอนแนบ/ลบ/ดูได้เฉพาะคาบของตัวเอง และผู้ปกครองแนบไม่ได้', () => {
  const g = boot();
  const a = admin(g), tr = trainer(g), pa = parent(g);

  // นัดของผู้สอนคนอื่นที่เช็กมาแล้ว (ข้อมูลตั้งต้นมีให้ ไม่ต้องเช็กเพิ่ม)
  const other = g.api.readAll('Sessions').find(s => String(s.trainerId) !== 'T1' &&
    s.attendance === 'present' && String(s.date) <= g.api.todayTH());
  assert.ok(other);
  assert.strictEqual(upPhoto(g, tr, other.id).ok, false, 'ผู้สอนอัปรูปให้คาบของคนอื่นได้');

  const photo = upPhoto(g, a, other.id).data.photo.id;
  assert.strictEqual(g.call('getPhoto', { id: photo }, tr).ok, false, 'ผู้สอนเห็นรูปของคาบคนอื่น');
  assert.strictEqual(g.call('deleteActivityPhoto', { id: photo }, tr).ok, false);
  assert.strictEqual(Object.keys(g.call('getPhotoThumbs', { ids: [photo] }, tr).data.thumbs).length, 0);

  const mine = freeSession(g, s => String(s.trainerId) === 'T1')[0];
  assert.ok(g.call('markAttendance', { id: mine.id, attendance: 'present' }, tr).ok);
  const own = upPhoto(g, tr, mine.id);
  assert.ok(own.ok, own.message);
  assert.ok(g.call('getPhoto', { id: own.data.photo.id }, tr).ok);

  [['uploadActivityPhoto', { sessionIds: [mine.id], full: jpegUrl(), thumb: jpegUrl() }],
   ['deleteActivityPhoto', { id: own.data.photo.id }],
   ['setActivityPhotoScope', { id: own.data.photo.id, scope: 'internal' }]].forEach(([act, p]) => {
    const r = g.call(act, p, pa);
    assert.strictEqual(r.ok, false, act);
    assert.strictEqual(r.code, 'FORBIDDEN', act);
  });
});

test('รูปกิจกรรม: ผู้ปกครองเห็นเฉพาะรูปที่ส่งถึงผู้ปกครอง ของคาบที่บันทึกแล้ว ของบุตรหลานตัวเอง', () => {
  const g = boot();
  const a = admin(g), pa = parent(g);
  const kids = ['C1', 'C5'];

  const mine  = presentSession(g, a, (s, e) => kids.indexOf(String(e.childId)) >= 0);
  const notMy = presentSession(g, a, (s, e) => kids.indexOf(String(e.childId)) < 0);

  const fam = upPhoto(g, a, mine.id, { scope: 'family' }).data.photo.id;
  const inn = upPhoto(g, a, mine.id, { scope: 'internal' }).data.photo.id;
  const oth = upPhoto(g, a, notMy.id, { scope: 'family' }).data.photo.id;

  // คาบยังไม่บันทึกกิจกรรม ผู้ปกครองต้องยังไม่เห็นอะไร
  assert.strictEqual(g.call('getPhoto', { id: fam }, pa).ok, false, 'เห็นรูปก่อนครูบันทึกกิจกรรม');

  assert.ok(g.call('saveActivity', { summary: 'ฝึกทรงตัว', children: [{ sessionId: mine.id }] }, a).ok);
  assert.ok(g.call('saveActivity', { summary: 'ฝึกทรงตัว', children: [{ sessionId: notMy.id }] }, a).ok);

  const ok = g.call('getPhoto', { id: fam }, pa);
  assert.ok(ok.ok, ok.message);
  assert.ok(ok.data.dataUrl.indexOf('data:image/jpeg;base64,') === 0);
  assert.strictEqual(g.call('getPhoto', { id: inn }, pa).ok, false, 'เห็นรูปที่เก็บไว้ดูในศูนย์เท่านั้น');
  assert.strictEqual(g.call('getPhoto', { id: oth }, pa).ok, false, 'เห็นรูปของบุตรหลานคนอื่น');

  const th = g.call('getPhotoThumbs', { ids: [fam, inn, oth] }, pa).data.thumbs;
  assert.strictEqual(Object.keys(th).join(','), fam);

  const rows = g.call('getActivityBoard', {}, pa).data.rows;
  const row  = rows.find(x => String(x.id) === String(mine.id));
  assert.strictEqual(row.photos.map(x => x.id).join(','), fam, 'บอร์ดของผู้ปกครองต้องมีแต่รูปที่เห็นได้');
  assert.ok(rows.every(x => String(x.id) !== String(notMy.id)));
});

test('รูปกิจกรรม: ลบรูปแล้วไฟล์ในไดรฟ์ถูกทิ้งขยะ และลบบันทึกกิจกรรมแล้วรูปของนัดนั้นไม่ค้าง', () => {
  const g = boot();
  const a = admin(g);
  const s = presentSession(g, a);
  assert.ok(g.call('saveActivity', { summary: 'x', children: [{ sessionId: s.id }] }, a).ok);

  const p1 = upPhoto(g, a, s.id).data.photo.id;
  const p2 = upPhoto(g, a, s.id).data.photo.id;
  assert.strictEqual(Object.keys(g.drive.files).length, 4);

  assert.ok(g.call('setActivityPhotoScope', { id: p1, scope: 'internal' }, a).ok);
  assert.strictEqual(g.api.readAll('Photos').find(x => x.id === p1).scope, 'internal');
  assert.strictEqual(g.call('setActivityPhotoScope', { id: p1, scope: 'publish' }, a).ok, false);

  assert.ok(g.call('deleteActivityPhoto', { id: p1 }, a).ok);
  assert.strictEqual(g.api.readAll('Photos').length, 1);
  assert.strictEqual(Object.values(g.drive.files).filter(f => f.trashed).length, 2);

  assert.ok(g.call('removeActivity', { sessionId: s.id }, a).ok);
  assert.strictEqual(g.api.readAll('Photos').length, 0, 'ลบบันทึกแล้วรูปยังค้างในชีต');
  assert.strictEqual(Object.values(g.drive.files).filter(f => !f.trashed).length, 0,
    'ลบบันทึกแล้วรูปเด็กยังค้างในไดรฟ์');
  assert.strictEqual(g.call('getPhoto', { id: p2 }, a).ok, false);
});

test('รูปกิจกรรม: รูปเดียวผูกหลายนัดในคาบ ถอดทีละคนแล้วรูปอยู่ต่อจนไม่เหลือใคร', () => {
  const g = boot();
  const a = admin(g);
  const [s1, s2] = [presentSession(g, a), presentSession(g, a)];
  [s1, s2].forEach(s => assert.ok(
    g.call('saveActivity', { summary: 'x', children: [{ sessionId: s.id }] }, a).ok));

  const id = upPhoto(g, a, [s1.id, s2.id]).data.photo.id;
  const rows = g.call('getActivityBoard', {}, a).data.rows;
  [s1, s2].forEach(s => assert.strictEqual(
    rows.find(x => String(x.id) === String(s.id)).photos[0].id, id));
  assert.strictEqual(g.api.readAll('Photos').length, 1, 'รูปเดียวต้องมีแถวเดียว');

  g.call('removeActivity', { sessionId: s1.id }, a);
  assert.strictEqual(g.api.readAll('Photos').length, 1, 'ยังมีนัดที่ผูกอยู่ รูปต้องไม่ถูกลบ');
  g.call('removeActivity', { sessionId: s2.id }, a);
  assert.strictEqual(g.api.readAll('Photos').length, 0);
});

test('รูปกิจกรรม: โค้ดหลังบ้านไม่มีคำสั่งแชร์ไฟล์ในไดรฟ์ (รูปเด็กต้องเป็นไฟล์ส่วนตัวเสมอ)', () => {
  const src = require('fs').readFileSync(
    require('path').join(__dirname, '..', 'apps-script', 'Photos.gs'), 'utf8')
    .split('\n').filter(l => !/^\s*\/\//.test(l)).join('\n');
  assert.ok(!/setSharing|addViewer|addEditor|setAnyone|Access\./.test(src), 'พบคำสั่งแชร์ไฟล์');
});

// ── รูปประจำตัว ─────────────────────────────────────────────

function personUp(g, t, kind, id, n) {
  return g.call('setPersonPhoto', { kind: kind, id: id, full: jpegUrl(n || 900), thumb: jpegUrl(300) }, t);
}

test('รูปประจำตัว: ผู้ดูแลอัปรูปเด็ก/ผู้ปกครองได้ อัปใหม่แล้วรูปเก่าถูกแทนที่ (หนึ่งคนหนึ่งรูป)', () => {
  const g = boot(); const a = admin(g);
  const r1 = personUp(g, a, 'child', 'C1');
  assert.ok(r1.ok, r1.message);
  assert.ok(personUp(g, a, 'parent', 'P1').ok);
  const files1 = g.drive.files ? g.drive.files.length : null;
  const r2 = personUp(g, a, 'child', 'C1', 1200);
  assert.ok(r2.ok);
  const rows = g.api.readAll('Photos').filter(x => x.category === 'child' && String(x.linkedId) === 'C1');
  assert.strictEqual(rows.length, 1);
  assert.strictEqual(rows[0].id, r2.data.photoId);
  const ppl = g.call('getPeople', {}, a).data;
  assert.strictEqual(ppl.children.find(c => c.id === 'C1').photoId, r2.data.photoId);
  assert.ok(ppl.parents.find(p => p.id === 'P1').photoId);
  assert.ok(g.call('removePersonPhoto', { kind: 'child', id: 'C1' }, a).ok);
  assert.strictEqual(g.api.readAll('Photos').filter(x => x.category === 'child').length, 0);
  assert.ok(!g.call('removePersonPhoto', { kind: 'child', id: 'C1' }, a).ok);
});

test('รูปประจำตัว: ผู้ปกครองแก้ได้เฉพาะของครอบครัวตัวเอง ผู้ฝึกสอนแก้ไม่ได้', () => {
  const g = boot(); const p = parent(g);
  assert.ok(personUp(g, p, 'child', 'C1').ok);
  assert.ok(personUp(g, p, 'parent', 'P1').ok);
  const other = g.api.readAll('Children').find(c => String(c.parentId) !== 'P1');
  assert.ok(!personUp(g, p, 'child', other.id).ok, 'แก้รูปเด็กครอบครัวอื่นไม่ได้');
  assert.ok(!personUp(g, p, 'parent', 'P2').ok);
  assert.ok(!personUp(g, trainer(g), 'child', 'C1').ok);
  assert.ok(!personUp(g, p, 'user', 'C1').ok, 'ชนิดข้อมูลแปลก');
});

test('รูปประจำตัว: ตรวจไฟล์ (ต้องเป็น JPEG ไม่ใหญ่เกิน)', () => {
  const g = boot(); const a = admin(g);
  const bad = g.call('setPersonPhoto', { kind: 'child', id: 'C1',
    full: jpegUrl(900, [1, 2, 3, 4]), thumb: jpegUrl(300) }, a);
  assert.ok(!bad.ok);
  const big = g.call('setPersonPhoto', { kind: 'child', id: 'C1',
    full: jpegUrl(1700000), thumb: jpegUrl(300) }, a);
  assert.ok(!big.ok);
  assert.strictEqual(g.api.readAll('Photos').length, 0);
});

test('รูปประจำตัว: การมองเห็น — ผู้ปกครองเห็นแค่ของตัวเอง ผู้ฝึกสอนเห็นเฉพาะเด็กที่เคยสอน ไม่เห็นรูปผู้ปกครอง', () => {
  const g = boot(); const a = admin(g);
  const kids = g.api.readAll('Children');
  kids.forEach(c => assert.ok(personUp(g, a, 'child', c.id).ok));
  g.api.readAll('Parents').forEach(x => assert.ok(personUp(g, a, 'parent', x.id).ok));

  const pp = g.call('getPeople', {}, parent(g)).data;
  assert.ok(pp.children.length > 0);
  pp.children.forEach(c => assert.ok(c.photoId, 'ลูกตัวเองต้องเห็น'));
  pp.parents.forEach(x => assert.ok(x.photoId));
  const mine = pp.children.map(c => String(c.id));
  const foreign = kids.find(c => mine.indexOf(String(c.id)) < 0);
  const fid = g.api.readAll('Photos').find(x => x.category === 'child' && String(x.linkedId) === String(foreign.id)).id;
  assert.ok(!g.call('getPhoto', { id: fid }, parent(g)).ok, 'ห้ามเปิดรูปเด็กครอบครัวอื่น');
  assert.strictEqual(Object.keys(g.call('getPhotoThumbs', { ids: [fid] }, parent(g)).data.thumbs).length, 0);

  const tp = g.call('getPeople', {}, trainer(g)).data;
  assert.ok(tp.children.some(c => c.photoId), 'เด็กที่เคยสอนต้องมีรูป');
  assert.ok(tp.children.some(c => !c.photoId), 'เด็กที่ไม่เคยสอนต้องไม่มีรูป');
  tp.parents.forEach(x => assert.ok(!x.photoId, 'ผู้ฝึกสอนไม่เห็นรูปผู้ปกครอง'));
});

test('รูปประจำตัว: ลบเด็ก/ผู้ปกครองแล้วรูปถูกลบตาม และการ์ดเด็กมีสถานะค่าเรียนเฉพาะผู้ดูแล/ผู้ปกครอง', () => {
  const g = boot(); const a = admin(g);
  const c = g.call('getPeople', {}, a).data.children.find(x => x.courses.length);
  assert.ok(c.courses[0].feeStatus, 'ผู้ดูแลต้องเห็นสถานะค่าเรียน');
  assert.ok('due' in c.courses[0]);
  const tc = g.call('getPeople', {}, trainer(g)).data.children.find(x => x.courses.length);
  assert.ok(!('feeStatus' in tc.courses[0]), 'ผู้ฝึกสอนห้ามเห็นข้อมูลเงิน');
  const pc = g.call('getPeople', {}, parent(g)).data.children.find(x => x.courses.length);
  assert.ok(pc.courses[0].feeStatus);

  const nf = g.call('createFamily', { parent: { name: 'ทดสอบ รูป', phone: '0800000000' },
    child: { name: 'น้องรูป', nickname: 'รูป' } }, a);
  assert.ok(nf.ok, nf.message);
  const pid = g.api.readAll('Parents').find(x => x.name === 'ทดสอบ รูป').id;
  const cid = g.api.readAll('Children').find(x => x.name === 'น้องรูป').id;
  assert.ok(personUp(g, a, 'child', cid).ok);
  assert.ok(personUp(g, a, 'parent', pid).ok);
  assert.ok(g.call('removeChild', { id: cid }, a).ok);
  assert.strictEqual(g.api.readAll('Photos').filter(x => x.category === 'child').length, 0);
  assert.ok(g.call('removeParent', { id: pid }, a).ok);
  assert.strictEqual(g.api.readAll('Photos').filter(x => x.category === 'parent').length, 0);
});

test('รูปประจำตัวผู้ฝึกสอน: ผู้ดูแลอัปได้ ผู้ปกครอง/ผู้ฝึกสอนแก้ไม่ได้ และตัวเลขบนการ์ดมาครบ', () => {
  const g = boot(); const a = admin(g);
  assert.ok(personUp(g, a, 'trainer', 'T1').ok);
  assert.ok(!personUp(g, parent(g), 'trainer', 'T1').ok);
  assert.ok(!personUp(g, trainer(g), 'trainer', 'T1').ok);
  const b = g.call('getTrainerBoard', {}, a).data.trainers;
  const t1 = b.find(x => x.id === 'T1');
  assert.ok(t1.photoId);
  ['today', 'kids', 'month', 'owed', 'upcoming', 'pending', 'done', 'total'].forEach(k =>
    assert.strictEqual(typeof t1[k], 'number', k));
  const row = g.api.readAll('Photos').find(x => x.category === 'trainer');
  assert.ok(!g.call('getPhoto', { id: row.id }, parent(g)).ok);
  assert.ok(g.call('getPhoto', { id: row.id }, a).ok);
});

// ── รายจ่ายอื่นนอกจากค่าสอน ─────────────────────────────────

function monthsAgo(today, n) {
  let y = Number(today.slice(0, 4)), m = Number(today.slice(5, 7)) - n;
  while (m < 1) { m += 12; y--; }
  return y + '-' + String(m).padStart(2, '0');
}

// JPEG ปลอมที่ผ่านด่านตรวจไบต์ (FFD8FF นำหน้า ยาวเกิน 200 ไบต์)
function fakeJpeg() {
  const b = Buffer.alloc(400, 7);
  b[0] = 0xFF; b[1] = 0xD8; b[2] = 0xFF;
  return 'data:image/jpeg;base64,' + b.toString('base64');
}

function addExp(g, t, o) {
  const today = g.call('getAccounting', {}, t).data.today;
  return g.call('saveExpense', Object.assign({
    date: today, categoryId: g.call('getExpenses', {}, t).data.cats[0].id,
    title: 'ค่าเช่า', payee: 'บจก.ที่ดิน', method: 'cash', amount: 3000,
  }, o || {}), t);
}

test('ชีตใหม่ที่ยังไม่มีในไฟล์ถูกสร้างให้เอง ไม่ใช่หน้าพังจนกว่าจะมีคนไปรัน repairSheets', () => {
  const g = boot(); const t = admin(g);
  ['Expenses', 'ExpenseCats', 'ExpenseRecurring'].forEach(n => delete g.book.sheets[n]);
  const r = g.call('getLedger', {}, t);
  assert.ok(r.ok, r.message);
  assert.ok(g.book.sheets.Expenses, 'ชีต Expenses ไม่ถูกสร้าง');
  assert.strictEqual(JSON.stringify(g.book.sheets.Expenses.rows[0]), JSON.stringify(g.api.SCHEMA.Expenses));
  // ชื่อที่ไม่ได้อยู่ใน SCHEMA ยังต้องพังเหมือนเดิม เพราะเป็นชื่อที่พิมพ์ผิด
  assert.throws(() => g.api.getSheet('ชีตที่ไม่มีจริง'), /ไม่พบชีต/);
});

test('คำสั่งรายจ่ายทุกตัวเป็นของผู้ดูแลศูนย์เท่านั้น', () => {
  const g = boot();
  const acts = ['getExpenses', 'saveExpense', 'deleteExpense', 'confirmRecurring', 'skipRecurring',
    'uploadExpenseSlip', 'removeExpenseSlip', 'getExpenseSlip', 'getExpenseSetup',
    'saveExpenseCategory', 'hideExpenseCategory', 'deleteExpenseCategory',
    'saveRecurring', 'deleteRecurring'];
  [parent(g), trainer(g)].forEach(who => acts.forEach(a => {
    assert.strictEqual(g.call(a, {}, who).ok, false, a + ' เปิดให้ role อื่นเรียกได้');
  }));
});

test('รายจ่ายอื่นถูกหักออกจากสรุปการเงินและเงินคงเหลือ ไม่นับซ้ำกับค่าสอน', () => {
  const g = boot(); const t = admin(g);
  const today = g.call('getAccounting', {}, t).data.today;
  assert.ok(g.call('saveSettings', { systemStart: today.slice(0, 8) + '01', openingCash: '1000' }, t).ok);
  const before = g.call('getLedger', {}, t).data;

  assert.ok(addExp(g, t, { amount: 3000 }).ok);
  const after = g.call('getLedger', {}, t).data;

  assert.strictEqual(after.expense.other, before.expense.other + 3000);
  assert.strictEqual(after.expense.teach, before.expense.teach, 'ค่าสอนเปลี่ยนทั้งที่ไม่ได้แตะ');
  assert.strictEqual(after.expense.total, after.expense.teach + after.expense.other);
  assert.strictEqual(after.net, after.income.total - after.expense.total);
  assert.strictEqual(after.opening.cashNow, before.opening.cashNow - 3000);
  const m = after.months[after.months.length - 1];
  assert.strictEqual(m.expense, m.teach + m.other);
  assert.strictEqual(m.net, m.income - m.expense);
  assert.ok(after.byCategory.some(c => c.total === 3000 && c.id !== 'teach'));
});

test('ภาษีหัก ณ ที่จ่าย: ยอดที่ออกจากมือคือยอดหลังหัก ยอดก่อนหักเก็บไว้อธิบาย', () => {
  const g = boot(); const t = admin(g);
  assert.ok(addExp(g, t, { amount: 1000, withheldPct: 3 }).ok);
  const row = g.call('getExpenses', {}, t).data.rows[0];
  assert.strictEqual(row.amount, 970);
  assert.strictEqual(row.gross, 1000);
  assert.strictEqual(row.withheld, 30);
});

test('บันทึกรายจ่ายที่ข้อมูลผิดถูกตีกลับ', () => {
  const g = boot(); const t = admin(g);
  const today = g.call('getAccounting', {}, t).data.today;
  const bad = o => assert.strictEqual(addExp(g, t, o).ok, false, JSON.stringify(o));
  bad({ amount: 0 });
  bad({ amount: -5 });
  bad({ title: '  ' });
  bad({ categoryId: 'teach' });          // ค่าสอนบันทึกที่หน้าจ่ายค่าสอน
  bad({ categoryId: 'ไม่มีหมวดนี้' });
  bad({ method: 'bitcoin' });
  bad({ withheldPct: 99 });
  bad({ date: '2999-01-01' });
  bad({ date: 'เมื่อวาน' });
  assert.ok(addExp(g, t, { date: today }).ok);
});

test('รายจ่ายในเดือนที่ปิดแล้ว เพิ่ม แก้ ย้ายออก ลบ ไม่ได้ ทั้งวันเดิมและวันใหม่', () => {
  const g = boot(); const t = admin(g);
  const today = g.call('getAccounting', {}, t).data.today;
  const prev  = monthsAgo(today, 1);
  const id    = addExp(g, t, { date: prev + '-10', amount: 500 }).data.id;
  const cur   = addExp(g, t, { date: today, amount: 600 }).data.id;

  assert.ok(g.call('saveSettings', { expenseSlipRule: 'none' }, t).ok);
  const c = g.call('closeMonth', { ym: prev, anyway: true }, t);
  assert.ok(c.ok, c.message);

  assert.strictEqual(addExp(g, t, { date: prev + '-11' }).ok, false, 'เพิ่มเข้าเดือนที่ปิดได้');
  assert.strictEqual(g.call('deleteExpense', { id }, t).ok, false, 'ลบจากเดือนที่ปิดได้');
  const rows = g.call('getExpenses', {}, t).data.rows;
  const old  = rows.find(r => r.id === id);
  const edit = o => g.call('saveExpense', Object.assign({
    id: old.id, date: old.date, categoryId: old.categoryId, title: old.title,
    method: old.method, amount: old.amount }, o), t);
  assert.strictEqual(edit({ amount: 999 }).ok, false, 'แก้ยอดในเดือนที่ปิดได้');
  // ย้ายรายการของเดือนนี้เข้าไปเดือนที่ปิด และย้ายของเดือนที่ปิดออกมา ต้องกันทั้งสองทาง
  assert.strictEqual(g.call('saveExpense', { id: cur, date: prev + '-12', categoryId: old.categoryId,
    title: 'x', method: 'cash', amount: 600 }, t).ok, false, 'ย้ายเข้าเดือนที่ปิดได้');
  assert.strictEqual(edit({ date: today }).ok, false, 'ย้ายออกจากเดือนที่ปิดได้');
});

test('หมวดรายจ่าย: ใช้แล้วลบไม่ได้ ซ่อนได้ ชื่อซ้ำและชื่อสงวนถูกกัน', () => {
  const g = boot(); const t = admin(g);
  const cats = g.call('getExpenseSetup', {}, t).data.cats;
  assert.ok(cats.length >= 8, 'ไม่มีหมวดมาตรฐาน');
  assert.strictEqual(g.call('getExpenseSetup', {}, t).data.cats.length, cats.length, 'หมวดถูกใส่ซ้ำ');

  const used = cats[0], free = cats[cats.length - 1];
  addExp(g, t, { categoryId: used.id });
  assert.strictEqual(g.call('deleteExpenseCategory', { id: used.id }, t).ok, false);
  assert.ok(g.call('hideExpenseCategory', { id: used.id, hidden: true }, t).ok);
  assert.ok(g.call('getExpenses', {}, t).data.rows[0].categoryName, 'รายการเก่าหมวดหาย');
  assert.ok(g.call('deleteExpenseCategory', { id: free.id }, t).ok);

  assert.strictEqual(g.call('saveExpenseCategory', { name: used.name }, t).ok, false);
  assert.strictEqual(g.call('saveExpenseCategory', { name: 'ค่าสอน' }, t).ok, false);
  const nid = g.call('saveExpenseCategory', { name: 'ค่าประกัน' }, t).data.id;
  assert.ok(g.call('saveExpenseCategory', { id: nid, name: 'ค่าประกันภัย' }, t).ok);
});

test('รายการประจำ: รอยืนยันก่อน ยืนยันได้ครั้งเดียว ข้ามได้ ลงเองเฉพาะยอดคงที่', () => {
  const g = boot(); const t = admin(g);
  const today = g.call('getAccounting', {}, t).data.today;
  const cat = g.call('getExpenseSetup', {}, t).data.cats[1].id;

  // วันที่ 1 ของทุกเดือนผ่านมาแล้วเสมอ ไม่ว่าเทสรันวันไหน
  const rid = g.call('saveRecurring', { categoryId: cat, title: 'ค่าน้ำค่าไฟ', amount: 0, day: 1 }, t).data.id;
  const e1 = g.call('getExpenses', {}, t).data;
  const due = e1.pending.find(x => x.recurringId === rid);
  assert.ok(due && due.varies, 'ไม่ขึ้นรอยืนยัน');
  // ร่างไม่นับเป็นรายจ่าย
  assert.ok(!e1.rows.some(r => r.recurringId === rid));
  assert.strictEqual(g.call('getLedger', {}, t).data.expense.other, 0);

  assert.strictEqual(g.call('confirmRecurring', { recurringId: rid, ym: due.ym, amount: 0 }, t).ok, false);
  assert.ok(g.call('confirmRecurring', { recurringId: rid, ym: due.ym, amount: 720 }, t).ok);
  assert.strictEqual(g.call('confirmRecurring', { recurringId: rid, ym: due.ym, amount: 720 }, t).ok, false,
    'ยืนยันซ้ำแล้วเกิดรายการซ้ำ');
  assert.strictEqual(g.call('getExpenses', {}, t).data.rows.filter(r => r.recurringId === rid).length, 1);

  // ข้ามเดือนนี้
  const rid2 = g.call('saveRecurring', { categoryId: cat, title: 'ค่าเช่า', amount: 3000, day: 1 }, t).data.id;
  assert.ok(g.call('skipRecurring', { recurringId: rid2, ym: today.slice(0, 7) }, t).ok);
  assert.ok(!g.call('getExpenses', {}, t).data.pending.some(x => x.recurringId === rid2));

  // ลงเอง: ยอดไม่คงที่ตั้งไม่ได้ ยอดคงที่ลงให้ครั้งเดียวต่อเดือน
  assert.strictEqual(g.call('saveRecurring', { categoryId: cat, title: 'x', amount: 0, day: 1, auto: true }, t).ok, false);
  const rid3 = g.call('saveRecurring', { categoryId: cat, title: 'อินเทอร์เน็ต', amount: 799, day: 1, auto: true }, t).data.id;
  for (let i = 0; i < 3; i++) g.call('getLedger', {}, t);
  const posted = g.call('getExpenses', {}, t).data.rows.filter(r => r.recurringId === rid3);
  assert.strictEqual(posted.length, 1, 'ลงเองซ้ำ ' + posted.length);
  assert.strictEqual(posted[0].amount, 799);
});

test('วันที่ 31 ในเดือนที่สั้นกว่านั้นถอยเป็นวันสุดท้ายของเดือน', () => {
  const g = boot();
  assert.strictEqual(g.api.expDueDate('2026-02', 31), '2026-02-28');
  assert.strictEqual(g.api.expDueDate('2028-02', 30), '2028-02-29');
  assert.strictEqual(g.api.expDueDate('2026-04', 31), '2026-04-30');
  assert.strictEqual(g.api.expDueDate('2026-05', 31), '2026-05-31');
});

test('สลิป: แนบ ดู ถอนได้ ไฟล์ไม่ใช่รูปถูกตีกลับ และการขาดสลิปขวางการปิดเดือน', () => {
  const g = boot(); const t = admin(g);
  const today = g.call('getAccounting', {}, t).data.today;
  const prev  = monthsAgo(today, 1);
  const id = addExp(g, t, { date: prev + '-10', amount: 2500 }).data.id;

  assert.strictEqual(g.call('getExpenses', {}, t).data.stats.missingSlips, 1);
  const blocked = g.call('closeMonth', { ym: prev, anyway: true }, t);
  assert.strictEqual(blocked.ok, false);
  assert.ok(/สลิป/.test(blocked.message), blocked.message);
  assert.ok(g.call('getAccounting', {}, t).data.months.find(m => m.ym === prev).missingSlips === 1);

  assert.strictEqual(g.call('uploadExpenseSlip', { id, full: 'data:text/plain;base64,AAAA' }, t).ok, false);
  const up = g.call('uploadExpenseSlip', { id, full: fakeJpeg() }, t);
  assert.ok(up.ok, up.message);
  assert.ok(g.call('getExpenseSlip', { id }, t).data.dataUrl.indexOf('data:image/jpeg') === 0);
  assert.strictEqual(g.call('getExpenses', {}, t).data.stats.missingSlips, 0);

  assert.ok(g.call('removeExpenseSlip', { id }, t).ok);
  assert.strictEqual(g.call('getExpenseSlip', { id }, t).ok, false);
  g.call('uploadExpenseSlip', { id, full: fakeJpeg() }, t);

  // เปลี่ยนกฎเป็นไม่บังคับก็ปิดได้ และกฎ 1,000 บาทกันเฉพาะยอดตั้งแต่นั้น
  const ok = g.call('closeMonth', { ym: prev, anyway: true }, t);
  assert.ok(ok.ok, ok.message);
});

test('รายการประจำที่ยังไม่ยืนยันขวางการปิดเดือน', () => {
  const g = boot(); const t = admin(g);
  const today = g.call('getAccounting', {}, t).data.today;
  const prev  = monthsAgo(today, 1);
  const cat = g.call('getExpenseSetup', {}, t).data.cats[0].id;
  g.call('saveSettings', { expenseSlipRule: 'none' }, t);
  g.call('saveRecurring', { categoryId: cat, title: 'ค่าเช่า', amount: 0, day: 5, startYm: prev }, t);
  const r = g.call('closeMonth', { ym: prev, anyway: true }, t);
  assert.strictEqual(r.ok, false);
  assert.ok(/รายการประจำ/.test(r.message), r.message);
});

test('ลูกหนี้ในสรุปการเงินเท่ากับยอดค้างชำระในหน้ารับเงิน และแยกอายุหนี้ครบ', () => {
  const g = boot(); const t = admin(g);
  const owed = g.call('getIncomeBoard', {}, t).data.rows
    .filter(r => r.status !== 'noprice' && r.due > 0);
  const rc = g.call('getLedger', {}, t).data.receivable;
  assert.strictEqual(rc.total, owed.reduce((n, r) => n + r.due, 0));
  assert.strictEqual(rc.count, owed.length);
  assert.strictEqual(rc.buckets.reduce((n, b) => n + b.total, 0), rc.total);
  assert.strictEqual(rc.buckets.reduce((n, b) => n + b.items.length, 0), owed.length);
  assert.strictEqual(rc.buckets.map(b => b.key).join(), 'd30,d60,d60p');
});

test('งานค้างและสรุปภาษีหัก ณ ที่จ่าย: เฉพาะผู้ดูแล และนับตามข้อมูลจริง', () => {
  const g = boot(); const t = admin(g);
  ['getFinanceAlerts', 'getFinanceTax'].forEach(a => {
    [trainer(g), parent(g)].forEach((tok, i) => {
      assert.strictEqual(g.call(a, {}, tok).ok, false, a + ' ต้องปิดไม่ให้ ' + (i ? 'ผู้ปกครอง' : 'ผู้สอน'));
    });
  });

  // ยังไม่มีอะไรหัก
  let tax = g.call('getFinanceTax', { from: '2020-01-01', to: '2099-12-31' }, t).data;
  const base0 = tax.count;

  // รายจ่ายที่หัก 3% จากยอดก่อนหัก 10,000 -> จ่ายจริง 9,700 หัก 300
  assert.ok(addExp(g, t, { title: 'ค่าจ้างออกแบบ', payee: 'ช่างภาพ', amount: 10000, gross: 10000, withheldPct: 3, withheld: 300 }).ok);
  tax = g.call('getFinanceTax', { from: '2020-01-01', to: '2099-12-31' }, t).data;
  assert.strictEqual(tax.count, base0 + 1);
  const row = tax.rows.find(r => r.who === 'ช่างภาพ');
  assert.ok(row, 'ต้องมีแถวของผู้รับเงินที่หักไว้');
  assert.strictEqual(row.source, 'expense');
  assert.strictEqual(row.base, row.withheld + row.net, 'ยอดก่อนหัก = ยอดที่หัก + ยอดจ่ายจริง');
  assert.strictEqual(tax.byPayee.reduce((n, x) => n + x.withheld, 0), tax.total);
  assert.strictEqual(tax.rows.reduce((n, r) => n + r.withheld, 0), tax.total);

  // ช่วงที่ไม่มีรายการ
  assert.strictEqual(g.call('getFinanceTax', { from: '2001-01-01', to: '2001-12-31' }, t).data.count, 0);
  assert.strictEqual(g.call('getFinanceTax', { from: '2026-02-01', to: '2026-01-01' }, t).ok, false);

  // งานค้าง: เป็นตัวเลขล้วน และเท่ากับที่หน้ารายจ่ายเห็น
  const a = g.call('getFinanceAlerts', {}, t).data;
  const ex = g.call('getExpenses', {}, t).data;
  assert.strictEqual(a.missingSlips, ex.stats.missingSlips);
  assert.strictEqual(a.pendingRecurring.count, ex.pending.filter(x => !x.locked).length);
  assert.ok(Array.isArray(a.unclosedMonths));
  assert.strictEqual(a.overdue.count, g.call('getLedger', {}, t).data.receivable.buckets.filter(b => b.key === 'd60p')[0].items.length);
});

test('getLedger แบบ light ส่งเฉพาะของที่ขึ้นกับช่วง และตัวเลขช่วงเท่ากับแบบเต็ม', () => {
  const g = boot(); const t = admin(g);
  const full  = g.call('getLedger', {}, t).data;
  const light = g.call('getLedger', { from: full.from, to: full.to, light: true }, t).data;
  ['receivable', 'deferred', 'opening', 'center'].forEach(k => {
    assert.ok(!(k in light), k + ' ต้องไม่อยู่ใน light');
    assert.ok(k in full, k + ' ต้องอยู่ในแบบเต็ม');
  });
  assert.strictEqual(JSON.stringify(light.income), JSON.stringify(full.income));
  assert.strictEqual(JSON.stringify(light.expense), JSON.stringify(full.expense));
  assert.strictEqual(JSON.stringify(light.months), JSON.stringify(full.months));
  assert.strictEqual(light.net, full.net);
});

test('เงินรับล่วงหน้า = จ่ายแล้ว ลบ ราคา × คาบที่สอนแล้ว ÷ คาบทั้งหมด (ไม่ติดลบ)', () => {
  const g = boot(); const t = admin(g);
  const enr  = g.api.readAll('Enrollments');
  const sess = g.api.readAll('Sessions');
  let want = 0;
  g.call('getIncomeBoard', {}, t).data.rows.forEach(r => {
    const e = enr.find(x => String(x.id) === String(r.id));
    const plan = Number(e.totalSessions) || 0;
    if (!(plan > 0) || !(r.price > 0) || String(e.status) === 'closed') return;
    const done = Math.min(plan, sess.filter(s => String(s.enrollmentId) === String(r.id)
      && s.status === 'completed').length);
    want += Math.max(0, r.paid - r.price * done / plan);
  });
  const d = g.call('getLedger', {}, t).data.deferred;
  assert.ok(Math.abs(d.total - want) < 0.5, d.total + ' vs ' + want);
  assert.strictEqual(d.items.reduce((n, i) => n + i.amount, 0) > 0, d.total > 0);
  d.items.forEach(i => assert.ok(i.amount > 0 && i.done <= i.plan));
});

// ── สรุปผล ──────────────────────────────────────────────────

if (fails.length) {
  console.error('\n✗ ไม่ผ่าน ' + fails.length + ' · ผ่าน ' + pass + '\n');
  fails.forEach(f => {
    console.error('  ✗ ' + f.name);
    console.error('    ' + String(f.e.message).split('\n').join('\n    ') + '\n');
  });
  process.exit(1);
}
console.log('✓ ผ่านทั้งหมด ' + pass + ' เทส');
