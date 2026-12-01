// ============================================================
// Homey Kids D Shine — Receipts.gs
// ใบเสร็จรับเงิน และใบกำกับภาษี
// ============================================================
//
// สองอย่างนี้คนละเรื่องกัน ใบเสร็จใครก็ออกได้ ใบกำกับภาษีออกได้เฉพาะคนที่จด VAT
// ค่า vatRegistered จึงเป็นตัวตัดสินชนิดเอกสาร ไม่ใช่ให้คนกดเลือกตอนออกใบ
// ถ้าให้เลือกเอง วันหนึ่งจะมีคนเผลอออกใบกำกับภาษีทั้งที่ศูนย์ยังไม่จด ซึ่งผิดกฎหมาย
//
// หลักสามข้อที่คุมทุกอย่างในไฟล์นี้
//
// 1. เลขที่เอกสารห้ามข้ามห้ามซ้ำ สรรพากรดูเลขที่เรียงเป็นหลัก
//    เลขจึงจองใน LockService และนับจากเลขที่เคยออกจริง ไม่ใช่จากจำนวนแถว
//    เพราะแถวที่ถูกลบจะทำให้การนับแถวเลื่อนไปทั้งเล่ม
//
// 2. ใบที่ออกแล้วยกเลิกได้ แต่ลบไม่ได้ ยกเลิกคือเปลี่ยนสถานะ เลขเดิมยังอยู่
//    ลบแล้วเลขจะขาดช่วง แล้วอธิบายกับสรรพากรไม่ได้ว่าใบนั้นหายไปไหน
//
// 3. ใบเก็บเนื้อหาที่พิมพ์ลงกระดาษวันนั้นไว้ในตัวเอง ไม่ได้อ้างอิงไปอ่านสด
//    ผู้ปกครองย้ายบ้าน คอร์สขึ้นราคา หรือศูนย์เปลี่ยนชื่อ ใบเก่าต้องไม่เปลี่ยนตาม
// ============================================================

// ── เลขที่เอกสาร ────────────────────────────────────────────
// นับจากเลขที่สูงสุดที่เคยออก ไม่ใช่จากจำนวนใบ
// ใบที่ยกเลิกยังนับ เพราะเลขของมันถูกใช้ไปแล้วและต้องไม่ถูกใช้ซ้ำ
function receiptNoParts() {
  const digits = Math.max(3, Math.min(10, Number(setting('receiptNoDigits', RECEIPT_NO_DIGITS))));
  const prefix = String(setting('receiptNoPrefix', '') || '');
  const reset  = String(setting('receiptNoReset', 'never') || 'never');
  return { digits: digits, prefix: prefix, reset: reset };
}

// คำนำหน้าของรอบปัจจุบัน ใช้แยกว่าเลขไหนอยู่รอบเดียวกับที่กำลังจะออก
// เริ่มนับใหม่ทุกปีแปลว่าเลข 0001 ของปีนี้กับของปีที่แล้วเป็นคนละใบ
// ถ้าไม่มีอะไรแยก สองใบนั้นจะกลายเป็นใบเดียวกันในสายตาระบบ
function receiptCycle(dateStr) {
  const p = receiptNoParts();
  const d = String(dateStr || todayTH());
  if (p.reset === 'year')  return p.prefix + d.slice(0, 4) + '-';
  if (p.reset === 'month') return p.prefix + d.slice(0, 7).replace('-', '') + '-';
  return p.prefix;
}

function nextReceiptNo(dateStr) {
  const p     = receiptNoParts();
  const cycle = receiptCycle(dateStr);

  // ใบล่าสุดที่ศูนย์ออกด้วยมือจากเล่มกระดาษ ระบบต้องนับต่อ ไม่ใช่เริ่มที่หนึ่ง
  // ไม่งั้นใบแรกที่ออกจากระบบจะชนกับใบที่มีอยู่แล้วในแฟ้ม
  let top = Number(String(setting('receiptLastManual', '0')).replace(/[^0-9]/g, '')) || 0;

  readAll(SHEET.RECEIPTS).forEach(r => {
    const no = String(r.receiptNo || '');
    if (no.indexOf(cycle) !== 0) return;          // คนละรอบ ไม่เกี่ยวกัน
    const n = Number(no.slice(cycle.length).replace(/[^0-9]/g, ''));
    if (n > top) top = n;
  });

  return cycle + padNum(top + 1, p.digits);
}

function padNum(n, digits) {
  let s = String(n);
  while (s.length < digits) s = '0' + s;
  return s;
}

// ── ออกใบ ───────────────────────────────────────────────────
// ออกจาก batchId ของการรับเงิน ไม่ใช่จากงวดเดียว
// เงินโอนครั้งเดียวที่ลงสี่รายการควรได้ใบเดียวสี่บรรทัด ไม่ใช่สี่ใบ
// ผู้ปกครองถือสลิปใบเดียว ถ้าได้ใบเสร็จสี่ใบจะกระทบยอดกับสลิปไม่ได้
function issueReceipt(sess, p) {
  if (sess.role !== ROLE.ADMIN) throw new Error('ออกใบเสร็จได้เฉพาะผู้ดูแลศูนย์');

  const batchId = String(p.batchId || '').trim();
  if (!batchId) throw new Error('ไม่รู้ว่าจะออกใบจากการรับเงินครั้งไหน');

  const existing = readAll(SHEET.RECEIPTS)
    .find(r => String(r.batchId) === batchId && String(r.status) !== 'void');
  if (existing) throw new Error('การรับเงินครั้งนี้ออกใบเสร็จไปแล้ว เลขที่ ' + existing.receiptNo);

  const pays = readAll(SHEET.FEEPAYMENTS).filter(x => String(x.batchId) === batchId);
  if (!pays.length) throw new Error('ไม่พบรายการรับเงินของครั้งนี้');

  const enrolls = indexBy(readAll(SHEET.ENROLLMENTS), 'id');
  const children = indexBy(readAll(SHEET.CHILDREN), 'id');
  const parents  = indexBy(readAll(SHEET.PARENTS), 'id');
  const courses  = indexBy(readAll(SHEET.COURSES), 'id');
  const trainers = indexBy(readAll(SHEET.TRAINERS), 'id');

  const items = [];
  let total = 0, child = {}, parent = {}, trainerName = '', startDate = '';

  pays.forEach(x => {
    const en = enrolls[String(x.enrollmentId)] || {};
    const c  = children[String(en.childId)] || {};
    const co = courses[String(en.courseId)]  || {};
    // ผู้สอนผูกกับการลงทะเบียน ไม่ได้ผูกกับคอร์ส เพราะคอร์สเดียวกันเด็กคนละคนอาจคนละครู
    const tr = trainers[String(en.trainerId)] || {};

    if (!child.id && c.id) { child = c; parent = parents[String(c.parentId)] || {}; }
    if (!trainerName) trainerName = String(tr.name || '');
    if (!startDate)   startDate   = String(en.startDate || '');

    const amt = Number(x.amount) || 0;
    total += amt;
    items.push({
      name:   String(co.name || 'ค่าเรียน'),
      detail: (en.totalSessions ? en.totalSessions + ' คาบ' : '') +
              (en.startDate ? (en.totalSessions ? ' · ' : '') + 'เริ่ม ' + thaiShort(en.startDate) : ''),
      amount: amt,
    });
  });

  // ล็อกทั้งการอ่านเลขและการเขียนแถวไว้ด้วยกัน
  // ถ้าล็อกแค่ตอนเขียน สองคนที่กดพร้อมกันจะอ่านได้เลขเดียวกันแล้วเขียนทับความหมายกัน
  const lock = LockService.getScriptLock();
  try { lock.waitLock(20000); }
  catch (e) { throw new Error('มีคนกำลังออกใบเสร็จอยู่ ลองใหม่อีกครั้ง'); }

  let row;
  try {
    const no = nextReceiptNo();
    row = insertRow(SHEET.RECEIPTS, {
      enrollmentId: String(pays[0].enrollmentId || ''),
      receiptNo:    no,
      amount:       total,
      issuedAt:     nowTH(),
      issuedBy:     String(sess.userId),
      batchId:      batchId,
      parentId:     String(child.parentId || ''),
      parentName:   String(parent.name || ''),
      childName:    String(child.name || child.nickname || ''),
      trainerName:  trainerName,
      startDate:    startDate,
      items:        JSON.stringify(items),
      discount:     0,
      net:          total,
      method:       String(pays[0].method || ''),
      docKind:      setting('vatRegistered', '') === '1' ? 'tax' : 'receipt',
      status:       'issued',
    });
  } finally {
    lock.releaseLock();
  }

  audit(sess.userId, 'ISSUE_RECEIPT', 'receipt', String(row && row.id || ''));
  return receiptView(row);
}

// ── ยกเลิกใบ ────────────────────────────────────────────────
// เปลี่ยนสถานะอย่างเดียว เลขเดิมยังอยู่ในเล่มและไม่ถูกใช้ซ้ำ
// ของที่ลบได้คือของที่พิสูจน์ย้อนหลังไม่ได้
function voidReceipt(sess, p) {
  if (sess.role !== ROLE.ADMIN) throw new Error('ยกเลิกใบเสร็จได้เฉพาะผู้ดูแลศูนย์');

  const row = readOne(SHEET.RECEIPTS, String(p.id || ''));
  if (!row)                          throw new Error('ไม่พบใบเสร็จใบนี้');
  if (String(row.status) === 'void') throw new Error('ใบนี้ยกเลิกไปแล้ว');

  const reason = String(p.reason || '').trim();
  if (!reason) throw new Error('ใส่เหตุผลที่ยกเลิกด้วย เพราะใบที่ยกเลิกยังอยู่ในเล่มและต้องอธิบายได้');

  updateRow(SHEET.RECEIPTS, {
    id:         row.id,
    status:     'void',
    voidedAt:   nowTH(),
    voidedBy:   String(sess.userId),
    voidReason: reason,
  });

  audit(sess.userId, 'VOID_RECEIPT', 'receipt', String(row.id));
  return receiptView(readOne(SHEET.RECEIPTS, String(row.id)));
}

// ── อ่านรายการ ──────────────────────────────────────────────
// ผู้ปกครองเห็นเฉพาะใบของตัวเอง ผู้สอนไม่เกี่ยวกับเอกสารการเงินเลย
function listReceipts(sess, p) {
  const all = readAll(SHEET.RECEIPTS);
  let rows = all;

  if (sess.role === ROLE.PARENT) {
    const me = readAll(SHEET.PARENTS).find(x => String(x.userId) === String(sess.userId));
    const id = me ? String(me.id) : '\u0000';
    rows = all.filter(r => String(r.parentId) === id && String(r.status) !== 'void');
  } else if (sess.role !== ROLE.ADMIN) {
    throw new Error('ดูใบเสร็จได้เฉพาะผู้ดูแลศูนย์และผู้ปกครอง');
  }

  const one = String((p || {}).batchId || '');
  if (one) rows = rows.filter(r => String(r.batchId) === one);

  rows = rows.slice().sort((a, b) =>
    String(b.issuedAt || '').localeCompare(String(a.issuedAt || '')));

  return {
    rows:    rows.map(receiptView),
    center:  receiptCenter(),
    next:    sess.role === ROLE.ADMIN ? nextReceiptNo() : '',
    pending: sess.role === ROLE.ADMIN ? pendingReceipts(all) : [],
  };
}

// ── เงินที่รับแล้วแต่ยังไม่ได้ออกใบ ─────────────────────────
// ถ้าไม่มีที่ไหนบอก ใบที่ลืมออกจะไม่มีใครรู้จนผู้ปกครองทวง
// รวมตาม batchId เพราะเงินก้อนเดียวควรได้ใบเดียว ไม่ใช่ใบต่อหนึ่งคอร์ส
function pendingReceipts(receipts) {
  const done = {};
  receipts.forEach(r => {
    if (String(r.status) !== 'void') done[String(r.batchId)] = true;
  });

  const enrolls  = indexBy(readAll(SHEET.ENROLLMENTS), 'id');
  const children = indexBy(readAll(SHEET.CHILDREN), 'id');
  const groups   = {};

  readAll(SHEET.FEEPAYMENTS).forEach(x => {
    const b = String(x.batchId || '');
    if (!b || done[b]) return;

    if (!groups[b]) {
      const en = enrolls[String(x.enrollmentId)] || {};
      const c  = children[String(en.childId)] || {};
      groups[b] = {
        batchId: b, total: 0, count: 0,
        paidAt:  String(x.paidAt || ''),
        method:  String(x.method || ''),
        child:   String(c.nickname || c.name || ''),
      };
    }
    groups[b].total += Number(x.amount) || 0;
    groups[b].count += 1;
  });

  return Object.keys(groups).map(k => groups[k])
    .sort((a, b) => String(b.paidAt).localeCompare(String(a.paidAt)));
}

// หัวกระดาษมาจากค่าตั้งของศูนย์ ไม่ได้ฝังไว้ในโค้ด
// ศูนย์ย้ายที่อยู่หรือเปลี่ยนผู้มีอำนาจลงนามแล้วต้องแก้ได้เองโดยไม่ต้อง deploy
function receiptCenter() {
  return {
    name:    setting('centerName', CENTER_NAME),
    address: setting('centerAddress', ''),
    taxId:   setting('taxId', ''),
    phone:   setting('centerPhone', ''),
    email:   setting('centerEmail', ''),
    signer:  setting('receiptSigner', ''),
    rows:    Math.max(1, Math.min(30, Number(setting('receiptRows', RECEIPT_ROWS)))),
    vat:     setting('vatRegistered', '') === '1',
    deliver: setting('receiptDeliver', 'email'),
  };
}

function receiptView(r) {
  if (!r) return null;
  let items = [];
  try { items = JSON.parse(r.items || '[]'); } catch (e) { items = []; }

  return {
    id:          String(r.id),
    receiptNo:   String(r.receiptNo || ''),
    docKind:     String(r.docKind || 'receipt'),
    status:      String(r.status || 'issued'),
    issuedAt:    String(r.issuedAt || ''),
    batchId:     String(r.batchId || ''),
    parentName:  String(r.parentName || ''),
    childName:   String(r.childName || ''),
    trainerName: String(r.trainerName || ''),
    startDate:   String(r.startDate || ''),
    method:      String(r.method || ''),
    items:       items,
    amount:      Number(r.amount) || 0,
    discount:    Number(r.discount) || 0,
    net:         Number(r.net) || Number(r.amount) || 0,
    voidedAt:    String(r.voidedAt || ''),
    voidReason:  String(r.voidReason || ''),
  };
}

// ── วันที่แบบไทยสั้น ────────────────────────────────────────
// ใช้ในรายละเอียดบรรทัดของใบ ไม่ได้เอาไปคำนวณต่อ
function thaiShort(iso) {
  const s = String(iso || '');
  if (s.length < 10) return s;
  const mon = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.',
               'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
  const y = Number(s.slice(0, 4)) + 543;
  const m = Number(s.slice(5, 7)) - 1;
  const d = Number(s.slice(8, 10));
  return d + ' ' + (mon[m] || '') + ' ' + String(y).slice(2);
}
