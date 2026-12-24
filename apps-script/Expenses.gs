// ============================================================
// Homey Kids D Shine — Expenses.gs
// รายจ่ายอื่นนอกจากค่าสอน — ค่าเช่า ค่าน้ำค่าไฟ อุปกรณ์ ฯลฯ
// ============================================================
//
// ระบบเดิมรู้จักรายจ่ายแค่ค่าสอน เงินคงเหลือจึงสูงเกินจริงมาก
// ค่าเช่าสถานที่เดือนละหลักพันไม่เคยถูกหักออกจากตัวเลขเลย
//
// ค่าสอนไม่ได้อยู่ในชีตนี้ มาจาก Payouts อยู่แล้ว ใส่ซ้ำจะนับสองรอบ
// ทุกฟังก์ชันในไฟล์นี้เป็นของผู้ดูแลศูนย์เท่านั้น (ตั้งไว้ที่ route ใน Main.gs)
//
// รายการประจำ (ค่าเช่า ค่าน้ำค่าไฟ) ไม่ได้เขียนร่างลงชีต
// ชีต RECURRING เก็บแต่แม่แบบ ส่วน "รายการที่รอยืนยันของเดือนนี้" คำนวณสดจาก
// แม่แบบ ลบด้วยรายการจริงที่มี recurringId + recurringYm ตรงกันแล้ว
// ร่างจึงไม่มีทางหลุดเข้าไปนับในยอดรวม และกดยืนยันซ้ำก็ไม่เกิดรายการซ้ำ
// ============================================================

var EXPENSE_METHODS     = ['transfer', 'cash', 'card'];
var EXPENSE_SLIP_PROP   = 'EXPENSE_SLIP_FOLDER_ID';
var EXPENSE_AMOUNT_MAX  = 10000000;
var TEACH_CATEGORY      = { id: 'teach', name: 'ค่าสอน' };

var DEFAULT_EXPENSE_CATS = [
  'ค่าเช่าสถานที่', 'ค่าน้ำค่าไฟ', 'อุปกรณ์และสื่อการสอน', 'ค่าจ้างธุรการ',
  'การตลาดและโฆษณา', 'ค่าธรรมเนียมธนาคาร', 'ซ่อมบำรุง', 'อื่น ๆ',
];

function expAdminOnly(sess) {
  if (!sess || sess.role !== ROLE.ADMIN) throw new Error('เฉพาะผู้ดูแลศูนย์');
}

function expRound(n) {
  return Math.round(Number(n || 0) * 100) / 100;
}

// ── หมวดรายจ่าย ─────────────────────────────────────────────
// ชีตว่างอยู่ = ยังไม่เคยตั้ง ใส่หมวดมาตรฐานให้ครั้งเดียว
// ล็อกก่อน สองคำขอที่เปิดหน้าพร้อมกันครั้งแรกจะได้ไม่ใส่หมวดซ้ำสองชุด
function expCats() {
  let rows = readAll(SHEET.EXPCATS);

  if (!rows.length) {
    const lock = LockService.getScriptLock();
    try { lock.waitLock(15000); }
    catch (e) { throw new Error('ระบบกำลังตั้งหมวดรายจ่ายอยู่ ลองใหม่อีกครั้ง'); }
    try {
      clearSheetCache(SHEET.EXPCATS);
      if (!readAll(SHEET.EXPCATS).length) {
        DEFAULT_EXPENSE_CATS.forEach((name, i) => {
          insertRow(SHEET.EXPCATS, { name: name, sort: i + 1, hidden: '' });
        });
      }
    } finally {
      lock.releaseLock();
    }
    rows = readAll(SHEET.EXPCATS);
  }

  return rows.slice().sort((a, b) => Number(a.sort || 0) - Number(b.sort || 0));
}

function expCatMap() {
  const m = {};
  m[TEACH_CATEGORY.id] = TEACH_CATEGORY.name;
  expCats().forEach(c => { m[String(c.id)] = String(c.name); });
  return m;
}

function expCleanName(raw, what) {
  const name = String(raw || '').replace(/\s+/g, ' ').trim();
  if (!name) throw new Error('ใส่' + what + 'ด้วย');
  if (name.length > 40) throw new Error(what + 'ยาวเกินไป ไม่เกิน 40 ตัวอักษร');
  return name;
}

// ── กฎการแนบสลิป ────────────────────────────────────────────
// all = ทุกรายการ · 1000 = ตั้งแต่ 1,000 บาท · none = ไม่บังคับ
function expSlipRule() {
  const r = String(setting('expenseSlipRule', 'all'));
  return (r === '1000' || r === 'none') ? r : 'all';
}

function expSlipRequired(amount, rule) {
  const r = rule || expSlipRule();
  if (r === 'none') return false;
  if (r === '1000') return Number(amount || 0) >= 1000;
  return true;
}

// ── รายการประจำ: คำนวณรายการที่รอยืนยัน ─────────────────────
function expYm(iso) { return String(iso || '').slice(0, 7); }

function expNextYm(ym) {
  let y = Number(ym.slice(0, 4));
  let m = Number(ym.slice(5, 7)) + 1;
  if (m > 12) { m = 1; y++; }
  return y + '-' + String(m).padStart(2, '0');
}

// วันที่ 29-31 ในเดือนที่สั้นกว่านั้นถอยมาเป็นวันสุดท้ายของเดือน
// ไม่ปล่อยให้ล้นไปเดือนถัดไป ไม่งั้นค่าเช่าเดือนกุมภาพันธ์จะไปลงเดือนมีนาคม
function expDueDate(ym, day) {
  const y = Number(ym.slice(0, 4));
  const m = Number(ym.slice(5, 7));
  const last = new Date(y, m, 0).getDate();
  const d = Math.min(Math.max(1, Number(day) || 1), last);
  return ym + '-' + String(d).padStart(2, '0');
}

function expSkipList(rec) {
  return String(rec.skipYms || '').split(',').map(s => s.trim()).filter(Boolean);
}

function pendingRecurring() {
  const today  = todayTH();
  const nowYm  = expYm(today);
  const recs   = readAll(SHEET.RECURRING).filter(r => String(r.active) !== '0' && String(r.active) !== 'false');
  if (!recs.length) return [];

  const made = {};
  readAll(SHEET.EXPENSES).forEach(e => {
    if (e.recurringId && e.recurringYm) made[e.recurringId + '|' + e.recurringYm] = true;
  });

  const cats   = expCatMap();
  const closed = closedMonths();
  const out    = [];

  recs.forEach(r => {
    const start = String(r.startYm || '').slice(0, 7) || expYm(r.createdAt) || nowYm;
    const skips = expSkipList(r);
    let ym = start;
    let guard = 0;

    while (ym <= nowYm && guard++ < 60) {
      const date = expDueDate(ym, r.day);
      // ยังไม่ถึงกำหนดของเดือนนี้ ยังไม่ต้องเตือน
      if (date <= today && skips.indexOf(ym) < 0 && !made[r.id + '|' + ym]) {
        out.push({
          recurringId: String(r.id),
          ym:          ym,
          date:        date,
          title:       String(r.title || ''),
          payee:       String(r.payee || ''),
          method:      String(r.method || 'transfer'),
          categoryId:  String(r.categoryId || ''),
          categoryName: cats[String(r.categoryId)] || '',
          amount:      Number(r.amount || 0),
          varies:      !(Number(r.amount || 0) > 0),
          auto:        String(r.auto) === '1',
          locked:      !!closed[ym],
        });
      }
      ym = expNextYm(ym);
    }
  });

  out.sort((a, b) => String(a.date).localeCompare(String(b.date)));
  return out;
}

// รายการประจำที่ตั้งให้ยืนยันอัตโนมัติและมียอดคงที่ ลงบัญชีให้เองเมื่อถึงกำหนด
// เรียกก่อนอ่านทุกครั้ง ทำซ้ำกี่รอบก็ได้ผลเท่าเดิม เพราะเช็กกุญแจ recurringId + เดือน
// เดือนที่ปิดรอบไปแล้วไม่แตะ การลงบัญชีย้อนเข้าเดือนที่ปิดคือสิ่งที่การปิดรอบมีไว้กัน
function autoPostRecurring() {
  const todo = pendingRecurring().filter(x => x.auto && !x.varies && !x.locked);
  if (!todo.length) return 0;

  const lock = LockService.getScriptLock();
  try { lock.waitLock(15000); }
  catch (e) { return 0; }   // อ่านหน้าได้ต่อ รอบหน้าค่อยลงให้

  let n = 0;
  try {
    clearSheetCache(SHEET.EXPENSES);
    const made = {};
    readAll(SHEET.EXPENSES).forEach(e => {
      if (e.recurringId && e.recurringYm) made[e.recurringId + '|' + e.recurringYm] = true;
    });

    todo.forEach(x => {
      if (made[x.recurringId + '|' + x.ym]) return;
      expInsert({
        date: x.date, categoryId: x.categoryId, title: x.title, payee: x.payee,
        method: x.method, reference: '', gross: x.amount, withheldPct: 0,
        recurringId: x.recurringId, recurringYm: x.ym, note: 'ลงให้อัตโนมัติ',
      }, 'auto');
      n++;
    });
  } finally {
    lock.releaseLock();
  }
  return n;
}

// ── ตรวจและเขียนรายการ ──────────────────────────────────────
function expClean(p, cats) {
  const date = String(p.date || '').slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error('ใส่วันที่จ่ายให้ถูกต้อง');
  if (date > todayTH()) throw new Error('วันที่จ่ายอยู่ในอนาคตไม่ได้ ระบบนับเฉพาะเงินที่จ่ายออกไปแล้ว');

  const categoryId = String(p.categoryId || '');
  if (categoryId === TEACH_CATEGORY.id) {
    throw new Error('ค่าสอนบันทึกที่หน้าจ่ายค่าสอน ไม่ใช่ที่นี่');
  }
  if (!cats[categoryId]) throw new Error('เลือกหมวดรายจ่ายด้วย');

  const title = String(p.title || '').replace(/\s+/g, ' ').trim();
  if (!title) throw new Error('ใส่รายการด้วย');
  if (title.length > 120) throw new Error('ชื่อรายการยาวเกินไป');

  const method = String(p.method || 'transfer');
  if (EXPENSE_METHODS.indexOf(method) < 0) throw new Error('วิธีจ่ายไม่ถูกต้อง');

  const gross = expRound(p.gross !== undefined ? p.gross : p.amount);
  if (!(gross > 0)) throw new Error('จำนวนเงินต้องมากกว่าศูนย์');
  if (gross > EXPENSE_AMOUNT_MAX) throw new Error('จำนวนเงินสูงเกินไป ตรวจตัวเลขอีกครั้ง');

  const pct = Number(p.withheldPct || 0);
  if (isNaN(pct) || pct < 0 || pct > 30) throw new Error('ภาษีหัก ณ ที่จ่ายต้องอยู่ระหว่าง 0 ถึง 30%');
  const withheld = expRound(gross * pct / 100);

  return {
    date: date,
    categoryId: categoryId,
    title: title,
    payee: String(p.payee || '').replace(/\s+/g, ' ').trim().slice(0, 120),
    method: method,
    // เลขอ้างอิงมีความหมายเฉพาะการโอน เงินสดไม่มีให้จับคู่
    reference: method === 'transfer' ? String(p.reference || '').trim().slice(0, 60) : '',
    gross: gross,
    withheldPct: pct || '',
    withheld: withheld || '',
    // amount คือเงินที่ออกจากมือจริง ภาษีที่หักไว้ยังไม่ได้จ่ายใคร จึงไม่นับเป็นเงินออก
    amount: expRound(gross - withheld),
    note: String(p.note || '').trim().slice(0, 200),
  };
}

function expInsert(p, who) {
  const clean = expClean(p, expCatMap());
  guardClosedMonth(clean.date, 'บันทึกรายจ่าย');
  clean.recurringId = String(p.recurringId || '');
  clean.recurringYm = String(p.recurringYm || '');
  clean.createdBy   = String(who || '');
  return insertRow(SHEET.EXPENSES, clean);
}

function expShape(e, cats, rule) {
  const amount = Number(e.amount || 0);
  const need   = expSlipRequired(amount, rule);
  return {
    id:          String(e.id),
    date:        String(e.date || '').slice(0, 10),
    categoryId:  String(e.categoryId || ''),
    categoryName: cats[String(e.categoryId)] || 'ไม่มีหมวด',
    title:       String(e.title || ''),
    payee:       String(e.payee || ''),
    method:      String(e.method || ''),
    reference:   String(e.reference || ''),
    gross:       Number(e.gross || amount),
    withheldPct: Number(e.withheldPct || 0),
    withheld:    Number(e.withheld || 0),
    amount:      amount,
    hasSlip:     !!String(e.slipFileId || ''),
    slipMissing: need && !String(e.slipFileId || ''),
    recurringId: String(e.recurringId || ''),
    note:        String(e.note || ''),
  };
}

// ── หน้ารายจ่าย ─────────────────────────────────────────────
function getExpenses(sess) {
  expAdminOnly(sess);
  autoPostRecurring();

  const cats  = expCatMap();
  const rule  = expSlipRule();
  const today = todayTH();
  const nowYm = expYm(today);

  const rows = readAll(SHEET.EXPENSES)
    .map(e => expShape(e, cats, rule))
    .sort((a, b) => String(b.date).localeCompare(String(a.date)) ||
                    String(b.id).localeCompare(String(a.id)));

  const pending = pendingRecurring();
  const month   = rows.filter(r => expYm(r.date) === nowYm);

  const recurring = readAll(SHEET.RECURRING)
    .filter(r => String(r.active) !== '0' && String(r.active) !== 'false');
  const monthly = recurring.reduce((n, r) => n + Number(r.amount || 0), 0);

  return {
    today:   today,
    rule:    rule,
    rows:    rows,
    pending: pending,
    cats:    expCats().map(c => ({
      id: String(c.id), name: String(c.name), hidden: !!String(c.hidden || ''),
    })),
    stats: {
      monthTotal:  expRound(month.reduce((n, r) => n + r.amount, 0)),
      monthCount:  month.length,
      recurring:   expRound(monthly),
      recurringCount: recurring.length,
      missingSlips: rows.filter(r => r.slipMissing).length,
    },
  };
}

function saveExpense(sess, p) {
  expAdminOnly(sess);
  const cats  = expCatMap();
  const clean = expClean(p || {}, cats);

  if (p.id) {
    const old = readOne(SHEET.EXPENSES, p.id);
    if (!old) throw new Error('ไม่พบรายการนี้');
    // ตรวจทั้งวันเดิมและวันใหม่ ไม่งั้นย้ายรายการออกจากเดือนที่ปิดแล้วได้
    guardClosedMonth(old.date, 'แก้รายจ่าย');
    guardClosedMonth(clean.date, 'แก้รายจ่าย');
    clean.id = old.id;
    updateRow(SHEET.EXPENSES, clean);
    audit(sess.userId, 'UPDATE', 'expense', old.id);
    return { id: String(old.id) };
  }

  guardClosedMonth(clean.date, 'บันทึกรายจ่าย');
  clean.createdBy = String(sess.userId);
  const row = insertRow(SHEET.EXPENSES, clean);
  audit(sess.userId, 'CREATE', 'expense', row.id);
  return { id: String(row.id) };
}

function deleteExpense(sess, p) {
  expAdminOnly(sess);
  const row = readOne(SHEET.EXPENSES, p && p.id);
  if (!row) throw new Error('ไม่พบรายการนี้');
  guardClosedMonth(row.date, 'ลบรายจ่าย');

  expSlipTrash(row.slipFileId);
  deleteRow(SHEET.EXPENSES, row.id);
  audit(sess.userId, 'DELETE', 'expense', row.id);
  return { success: true };
}

// ยืนยันรายการประจำของเดือนหนึ่ง ใส่ยอดจริงได้ (ค่าน้ำค่าไฟไม่เท่ากันทุกเดือน)
function confirmRecurring(sess, p) {
  expAdminOnly(sess);
  const rec = readOne(SHEET.RECURRING, p && p.recurringId);
  if (!rec) throw new Error('ไม่พบรายการประจำนี้');

  const ym = String(p.ym || '').slice(0, 7);
  const due = pendingRecurring().find(x => x.recurringId === String(rec.id) && x.ym === ym);

  const lock = LockService.getScriptLock();
  try { lock.waitLock(15000); }
  catch (e) { throw new Error('ระบบกำลังบันทึกรายการอื่นอยู่ ลองใหม่อีกครั้ง'); }

  try {
    clearSheetCache(SHEET.EXPENSES);
    const dup = readAll(SHEET.EXPENSES).some(e =>
      String(e.recurringId) === String(rec.id) && String(e.recurringYm) === ym);
    if (dup) throw new Error('รายการนี้ของเดือนนั้นยืนยันไปแล้ว');
    if (!due) throw new Error('รายการนี้ยังไม่ถึงกำหนด หรือถูกข้ามไปแล้ว');

    const amount = p.amount !== undefined && p.amount !== '' ? p.amount : due.amount;
    const row = expInsert({
      date: String(p.date || due.date).slice(0, 10),
      categoryId: due.categoryId, title: due.title, payee: due.payee,
      method: due.method, reference: p.reference || '',
      gross: amount, withheldPct: p.withheldPct || 0,
      recurringId: String(rec.id), recurringYm: ym, note: p.note || '',
    }, sess.userId);

    audit(sess.userId, 'CONFIRM_RECURRING', 'expense', row.id);
    return { id: String(row.id) };
  } finally {
    lock.releaseLock();
  }
}

// ข้ามเดือนนี้ เช่น ค่าเช่าที่เจ้าของลดให้ ไม่มีรายการให้ยืนยัน
function skipRecurring(sess, p) {
  expAdminOnly(sess);
  const rec = readOne(SHEET.RECURRING, p && p.recurringId);
  if (!rec) throw new Error('ไม่พบรายการประจำนี้');

  const ym = String(p.ym || '').slice(0, 7);
  if (!/^\d{4}-\d{2}$/.test(ym)) throw new Error('ระบุเดือนที่จะข้ามให้ถูกต้อง');
  guardClosedMonth(ym + '-01', 'ข้ามรายการประจำ');

  const skips = expSkipList(rec);
  if (skips.indexOf(ym) < 0) skips.push(ym);
  updateRow(SHEET.RECURRING, { id: rec.id, skipYms: skips.join(',') });
  audit(sess.userId, 'SKIP_RECURRING', 'recurring', rec.id);
  return { success: true };
}

// ── สลิป ────────────────────────────────────────────────────
// โฟลเดอร์แยกจากรูปกิจกรรม และไม่ผ่านชีต Photos
// กฎการดูของรูปกิจกรรมเปิดให้ผู้สอนกับผู้ปกครอง สลิปค่าเช่าไม่ควรไปอยู่ใต้กฎนั้น
function expSlipRoot() {
  const props = PropertiesService.getScriptProperties();
  const saved = props.getProperty(EXPENSE_SLIP_PROP);
  if (saved) {
    try { return DriveApp.getFolderById(saved); } catch (e) { /* ถูกลบหรือย้ายไป สร้างใหม่ */ }
  }
  const folder = DriveApp.createFolder('Homey Kids D Shine - สลิปรายจ่าย (ห้ามแชร์)');
  props.setProperty(EXPENSE_SLIP_PROP, folder.getId());
  return folder;
}

function expSlipTrash(fileId) {
  if (!fileId) return;
  try { DriveApp.getFileById(String(fileId)).setTrashed(true); } catch (e) { /* ไม่มีไฟล์แล้วก็จบ */ }
}

function uploadExpenseSlip(sess, p) {
  expAdminOnly(sess);
  const row = readOne(SHEET.EXPENSES, p && p.id);
  if (!row) throw new Error('ไม่พบรายการนี้');
  guardClosedMonth(row.date, 'แนบสลิป');

  const bytes = photoDecode(p.full, PHOTO_FULL_MAX, 'สลิป');

  const lock = LockService.getScriptLock();
  try { lock.waitLock(15000); }
  catch (e) { throw new Error('ระบบกำลังรับไฟล์อื่นอยู่ ลองใหม่อีกครั้ง'); }

  let fileId = '';
  try {
    fileId = expSlipRoot()
      .createFile(Utilities.newBlob(bytes, 'image/jpeg', 'slip-' + row.id + '.jpg')).getId();
    const old = String(row.slipFileId || '');
    updateRow(SHEET.EXPENSES, { id: row.id, slipFileId: fileId });
    expSlipTrash(old);
    audit(sess.userId, 'UPLOAD_SLIP', 'expense', row.id);
    return { id: String(row.id), hasSlip: true };
  } catch (e) {
    // เขียนแถวไม่สำเร็จแล้วปล่อยไฟล์ค้างในไดรฟ์ จะเป็นสลิปที่ไม่มีใครรู้ว่ามีอยู่
    expSlipTrash(fileId);
    throw e;
  } finally {
    lock.releaseLock();
  }
}

function removeExpenseSlip(sess, p) {
  expAdminOnly(sess);
  const row = readOne(SHEET.EXPENSES, p && p.id);
  if (!row) throw new Error('ไม่พบรายการนี้');
  guardClosedMonth(row.date, 'ถอนสลิป');

  expSlipTrash(row.slipFileId);
  updateRow(SHEET.EXPENSES, { id: row.id, slipFileId: '' });
  audit(sess.userId, 'REMOVE_SLIP', 'expense', row.id);
  return { id: String(row.id), hasSlip: false };
}

function getExpenseSlip(sess, p) {
  expAdminOnly(sess);
  const row = readOne(SHEET.EXPENSES, p && p.id);
  if (!row || !row.slipFileId) throw new Error('รายการนี้ยังไม่มีสลิป');
  try { return { id: String(row.id), dataUrl: photoBlobUrl(String(row.slipFileId)) }; }
  catch (e) { throw new Error('เปิดไฟล์สลิปไม่ได้ อาจถูกลบออกจากไดรฟ์'); }
}

// ── ตั้งค่าหมวดและรายการประจำ ───────────────────────────────
function getExpenseSetup(sess) {
  expAdminOnly(sess);

  const use = {};
  readAll(SHEET.EXPENSES).forEach(e => {
    const k = String(e.categoryId);
    if (!use[k]) use[k] = { count: 0, sum: 0 };
    use[k].count++;
    use[k].sum += Number(e.amount || 0);
  });
  const recUse = {};
  const recs = readAll(SHEET.RECURRING);
  recs.forEach(r => { recUse[String(r.categoryId)] = (recUse[String(r.categoryId)] || 0) + 1; });

  const cats = expCats();
  const names = expCatMap();

  return {
    rule: expSlipRule(),
    cats: cats.map(c => {
      const u = use[String(c.id)] || { count: 0, sum: 0 };
      return {
        id: String(c.id), name: String(c.name), hidden: !!String(c.hidden || ''),
        count: u.count, sum: expRound(u.sum),
        // ใช้ไปแล้วหรือมีรายการประจำอ้างอยู่ = ลบไม่ได้ ซ่อนได้อย่างเดียว
        locked: u.count > 0 || !!recUse[String(c.id)],
      };
    }),
    recurring: recs.map(r => ({
      id: String(r.id), categoryId: String(r.categoryId),
      categoryName: names[String(r.categoryId)] || '',
      title: String(r.title || ''), payee: String(r.payee || ''),
      method: String(r.method || 'transfer'),
      amount: Number(r.amount || 0), day: Number(r.day || 1),
      auto: String(r.auto) === '1',
      active: String(r.active) !== '0' && String(r.active) !== 'false',
      startYm: String(r.startYm || ''),
    })),
  };
}

function saveExpenseCategory(sess, p) {
  expAdminOnly(sess);
  const name = expCleanName(p && p.name, 'ชื่อหมวด');

  // ชื่อซ้ำกันแล้วแยกไม่ออกในรายงาน และ "ค่าสอน" เป็นชื่อสงวนของยอดที่ระบบคิดเอง
  if (name === TEACH_CATEGORY.name) throw new Error('ชื่อนี้ระบบใช้กับค่าสอน ใช้ชื่ออื่น');
  const dup = expCats().find(c =>
    String(c.name).toLowerCase() === name.toLowerCase() && String(c.id) !== String(p.id || ''));
  if (dup) throw new Error('มีหมวดชื่อนี้อยู่แล้ว');

  if (p.id) {
    if (!readOne(SHEET.EXPCATS, p.id)) throw new Error('ไม่พบหมวดนี้');
    updateRow(SHEET.EXPCATS, { id: p.id, name: name });
    audit(sess.userId, 'UPDATE', 'expenseCat', p.id);
    return { id: String(p.id) };
  }

  const sort = expCats().reduce((n, c) => Math.max(n, Number(c.sort || 0)), 0) + 1;
  const row = insertRow(SHEET.EXPCATS, { name: name, sort: sort, hidden: '' });
  audit(sess.userId, 'CREATE', 'expenseCat', row.id);
  return { id: String(row.id) };
}

function hideExpenseCategory(sess, p) {
  expAdminOnly(sess);
  const row = readOne(SHEET.EXPCATS, p && p.id);
  if (!row) throw new Error('ไม่พบหมวดนี้');
  updateRow(SHEET.EXPCATS, { id: row.id, hidden: p.hidden ? '1' : '' });
  audit(sess.userId, p.hidden ? 'HIDE' : 'SHOW', 'expenseCat', row.id);
  return { id: String(row.id), hidden: !!p.hidden };
}

function deleteExpenseCategory(sess, p) {
  expAdminOnly(sess);
  const row = readOne(SHEET.EXPCATS, p && p.id);
  if (!row) throw new Error('ไม่พบหมวดนี้');

  const used = readAll(SHEET.EXPENSES).some(e => String(e.categoryId) === String(row.id)) ||
               readAll(SHEET.RECURRING).some(r => String(r.categoryId) === String(row.id));
  if (used) {
    throw new Error('หมวดนี้เคยใช้แล้ว ลบไม่ได้ เพราะรายการเก่าจะไม่มีหมวด ' +
      'และรายงานย้อนหลังจะเปลี่ยนเอง ใช้ซ่อนแทน');
  }
  deleteRow(SHEET.EXPCATS, row.id);
  audit(sess.userId, 'DELETE', 'expenseCat', row.id);
  return { success: true };
}

function saveRecurring(sess, p) {
  expAdminOnly(sess);
  const q = p || {};

  if (!expCatMap()[String(q.categoryId)] || String(q.categoryId) === TEACH_CATEGORY.id) {
    throw new Error('เลือกหมวดรายจ่ายด้วย');
  }
  const title = expCleanName(q.title, 'ชื่อรายการ');
  const method = String(q.method || 'transfer');
  if (EXPENSE_METHODS.indexOf(method) < 0) throw new Error('วิธีจ่ายไม่ถูกต้อง');

  const day = Math.round(Number(q.day));
  if (!(day >= 1 && day <= 31)) throw new Error('วันที่ของเดือนต้องอยู่ระหว่าง 1 ถึง 31');

  const amount = expRound(q.amount || 0);
  if (amount < 0 || amount > EXPENSE_AMOUNT_MAX) throw new Error('จำนวนเงินไม่ถูกต้อง');

  // ลงบัญชีเองได้เฉพาะยอดคงที่ ยอดที่ไม่คงที่ต้องให้คนกรอกยอดจริงเสมอ
  const auto = !!q.auto;
  if (auto && !(amount > 0)) {
    throw new Error('ตั้งให้ยืนยันอัตโนมัติได้เฉพาะรายการที่ยอดคงที่ ใส่ยอดก่อน');
  }

  const fields = {
    categoryId: String(q.categoryId), title: title,
    payee: String(q.payee || '').trim().slice(0, 120),
    method: method, amount: amount, day: day,
    auto: auto ? '1' : '', active: q.active === false ? '0' : '1',
  };

  if (q.id) {
    if (!readOne(SHEET.RECURRING, q.id)) throw new Error('ไม่พบรายการประจำนี้');
    fields.id = q.id;
    updateRow(SHEET.RECURRING, fields);
    audit(sess.userId, 'UPDATE', 'recurring', q.id);
    return { id: String(q.id) };
  }

  // เริ่มนับจากเดือนนี้ ไม่ย้อนไปสร้างรายการค้างของเดือนที่ผ่านมาทั้งหมดให้ยืนยัน
  fields.startYm = /^\d{4}-\d{2}$/.test(String(q.startYm || '')) ? q.startYm : expYm(todayTH());
  const row = insertRow(SHEET.RECURRING, fields);
  audit(sess.userId, 'CREATE', 'recurring', row.id);
  return { id: String(row.id) };
}

function deleteRecurring(sess, p) {
  expAdminOnly(sess);
  const row = readOne(SHEET.RECURRING, p && p.id);
  if (!row) throw new Error('ไม่พบรายการประจำนี้');
  // รายการจริงที่เคยลงไปแล้วยังอยู่ครบ ลบแค่แม่แบบที่จะสร้างเดือนต่อไป
  deleteRow(SHEET.RECURRING, row.id);
  audit(sess.userId, 'DELETE', 'recurring', row.id);
  return { success: true };
}

// ── ตัวช่วยของ Ledger / ปิดเดือน ────────────────────────────
// แถวรายจ่ายอื่นในรูปเดียวกับแถวค่าสอน เพื่อให้ Ledger ต่อเข้าได้โดยไม่ต้องแยกกรณี
function ledgerOtherExpenseRows(from, to) {
  const cats = expCatMap();
  return readAll(SHEET.EXPENSES)
    .filter(e => inRange(e.date, from, to))
    .map(e => ({
      id:         e.id,
      date:       String(e.date || '').slice(0, 10),
      kind:       'expense',
      categoryId: String(e.categoryId || ''),
      category:   cats[String(e.categoryId)] || 'ไม่มีหมวด',
      who:        String(e.payee || ''),
      what:       String(e.title || ''),
      amount:     Number(e.amount || 0),
      method:     String(e.method || ''),
      reference:  String(e.reference || ''),
      note:       String(e.note || ''),
    }));
}

// สิ่งที่ขวางการปิดเดือน นับจากข้อมูลจริง ไม่ใช่ให้คนติ๊กว่าครบแล้ว
function expenseBlockers(ym) {
  const rule = expSlipRule();
  const missing = readAll(SHEET.EXPENSES).filter(e =>
    expYm(e.date) === ym && expSlipRequired(Number(e.amount || 0), rule) &&
    !String(e.slipFileId || ''));
  const pending = pendingRecurring().filter(x => x.ym === ym);
  return { missingSlips: missing.length, pending: pending.length };
}
