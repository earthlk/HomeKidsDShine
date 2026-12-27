// ============================================================
// Homey Kids D Shine — Ledger.gs
// สรุปการเงิน — รายรับรายจ่ายของศูนย์ตามช่วงเวลา
// ============================================================
//
// ไฟล์นี้ไม่สร้างข้อมูลใหม่เลย อ่านจากของที่มีอยู่แล้วสองที่
//   รายรับ  — FeePayments  คือเงินค่าคอร์สที่รับจากผู้ปกครอง
//   รายจ่าย — Payouts      คือค่าสอนที่จ่ายให้ผู้ฝึกสอน
//
// ตั้งใจให้เพิ่มหมวดรายจ่ายอื่นทีหลังได้โดยไม่ต้องรื้อ
// ทุกแถวที่ส่งออกไปมีรูปร่างเดียวกันคือ { date, kind, who, what, amount, ... }
// ถ้าวันหนึ่งมีชีตค่าเช่าหรือค่าอุปกรณ์ ก็แค่แปลงให้เป็นรูปนี้แล้วต่อเข้า expense
//
// ไม่มีการคำนวณภาษีในนี้ และจะไม่มี เพราะอัตราและสิทธิลดหย่อนเปลี่ยนตามปี
// และขึ้นกับรูปแบบกิจการ หน้าที่ของไฟล์นี้คือรวมตัวเลขให้ถูกและส่งออกได้
// ส่วนการยื่นให้คนที่รู้เรื่องภาษีตัดสิน
// ============================================================

// ── ตัวช่วยเรื่องเดือน ──────────────────────────────────────
// คีย์เดือนเป็น YYYY-MM ตัดมาจากวันที่ตรง ๆ ไม่แปลงผ่าน Date
// เพราะ new Date('2026-01-05') ให้เวลา UTC แล้วบางเครื่องเลื่อนเป็นเดือนก่อน
function monthKey(iso) {
  return String(iso || '').slice(0, 7);
}

// ไล่เดือนจาก from ถึง to ให้ครบทุกเดือน รวมเดือนที่ไม่มีรายการเลย
// ต้องมีเดือนว่างด้วย ไม่งั้นตารางจะข้ามเดือนแล้วอ่านแนวโน้มผิด
function monthsBetween(from, to) {
  const out = [];
  let y = Number(String(from).slice(0, 4));
  let m = Number(String(from).slice(5, 7));
  const ey = Number(String(to).slice(0, 4));
  const em = Number(String(to).slice(5, 7));

  if (!y || !m || !ey || !em) return out;

  let guard = 0;
  while ((y < ey || (y === ey && m <= em)) && guard++ < 240) {
    out.push(y + '-' + String(m).padStart(2, '0'));
    m += 1;
    if (m > 12) { m = 1; y += 1; }
  }
  return out;
}

function inRange(iso, from, to) {
  const d = String(iso || '').slice(0, 10);
  if (!d) return false;
  return d >= from && d <= to;
}

// ── สรุปการเงิน ─────────────────────────────────────────────
function getLedger(sess, p) {
  // light = เปลี่ยนช่วงวันที่ในหน้าที่เปิดอยู่แล้ว ส่งเฉพาะของที่ขึ้นกับช่วงนั้น
  // ลูกหนี้ เงินรับล่วงหน้า และยอดยกมาเป็นภาพ ณ วันนี้ หน้าเว็บถือไว้จากครั้งแรกแล้ว
  // ไม่ต้องคิดซ้ำทุกครั้งที่กดเลื่อนเดือน (สองก้อนนั้นอ่านชีตใหญ่ที่สุดของหน้านี้)
  const light = !!(p && p.light);

  // รายการประจำที่ตั้งให้ลงเองต้องลงก่อนอ่าน ไม่งั้นยอดรอบนี้ขาดไปจนกว่าจะมีใครเปิดหน้ารายจ่าย
  // ครั้งแรกที่เปิดหน้าลงให้แล้ว การเลื่อนช่วงทีหลังไม่มีอะไรใหม่ให้ลง
  if (!light) autoPostRecurring();

  const today = todayTH();
  const from  = String(p && p.from ? p.from : today.slice(0, 8) + '01').slice(0, 10);
  const to    = String(p && p.to   ? p.to   : today).slice(0, 10);

  if (to < from) throw new Error('วันสิ้นสุดต้องไม่ก่อนวันเริ่ม');

  const inRows  = ledgerIncomeRows(from, to);
  const outRows = ledgerExpenseRows(from, to);

  // รวมยอดรายเดือน เดือนที่ไม่มีรายการก็ต้องมีแถวเป็นศูนย์
  // รายจ่ายแยกสองก้อนคือค่าสอน (ระบบคิดให้) กับอื่น ๆ (ที่คนบันทึก)
  const blank = k => ({ ym: k, income: 0, teach: 0, other: 0 });
  const bucket = {};
  monthsBetween(from, to).forEach(k => { bucket[k] = blank(k); });

  inRows.forEach(r => {
    const k = monthKey(r.date);
    if (!bucket[k]) bucket[k] = blank(k);
    bucket[k].income += r.amount;
  });
  outRows.forEach(r => {
    const k = monthKey(r.date);
    if (!bucket[k]) bucket[k] = blank(k);
    bucket[k][r.categoryId === TEACH_CATEGORY.id ? 'teach' : 'other'] += r.amount;
  });

  const months = Object.keys(bucket).sort().map(k => {
    const b = bucket[k];
    return {
      ym:      b.ym,
      income:  expRound(b.income),
      teach:   expRound(b.teach),
      other:   expRound(b.other),
      expense: expRound(b.teach + b.other),
      net:     expRound(b.income - b.teach - b.other),
    };
  });

  const sumIn    = expRound(inRows.reduce((n, r) => n + r.amount, 0));
  const sumTeach = expRound(outRows.filter(r => r.categoryId === TEACH_CATEGORY.id)
    .reduce((n, r) => n + r.amount, 0));
  const sumOut   = expRound(outRows.reduce((n, r) => n + r.amount, 0));

  const out = {
    from:  from,
    to:    to,
    today: today,
    income:  { total: sumIn,  count: inRows.length },
    expense: {
      total: sumOut, count: outRows.length,
      teach: sumTeach, other: expRound(sumOut - sumTeach),
      otherCount: outRows.filter(r => r.categoryId !== TEACH_CATEGORY.id).length,
    },
    net:     expRound(sumIn - sumOut),
    months:  months,
    byCategory: ledgerByCategory(outRows),
    inRows:  inRows,
    outRows: outRows,
  };
  if (light) return out;

  const settings = readAll(SHEET.SETTINGS);
  const sMap = {};
  settings.forEach(r => { sMap[String(r.id)] = r.value; });

  // สามก้อนนี้เป็นภาพ ณ วันนี้ ไม่ขึ้นกับช่วงวันที่ที่เลือกดู
  // หนี้ที่ค้างอยู่กับเงินที่รับมาล่วงหน้าเป็นของที่มีอยู่ตอนนี้ ไม่ใช่ของที่เกิดในช่วงนั้น
  out.receivable = ledgerReceivable();
  out.deferred   = ledgerDeferred();
  out.center = { name: CENTER_NAME, taxId: sMap.taxId || '' };

  // ยอดยกมาจากก่อนใช้ระบบ ถ้าไม่ใส่ เงินสดในลิ้นชักจริงจะมีอยู่
  // แต่ระบบบอกว่าไม่มี และไม่มีอะไรบอกว่ามันไม่ตรง
  //
  // cashNow คิดจากทุกรายการตั้งแต่วันเริ่มใช้ระบบ ไม่ใช่เฉพาะช่วงที่กรองดูอยู่
  // เพราะ "ตอนนี้มีเงินเท่าไร" ไม่ได้ขึ้นกับว่ากำลังเปิดดูเดือนไหน
  out.opening = ledgerOpening();
  return out;
}

// ── รายจ่ายแยกหมวด ──────────────────────────────────────────
function ledgerByCategory(outRows) {
  const m = {};
  outRows.forEach(r => {
    const k = String(r.categoryId);
    if (!m[k]) m[k] = { id: k, name: r.category, count: 0, total: 0 };
    m[k].count++;
    m[k].total += r.amount;
  });
  const list = Object.keys(m).map(k => {
    m[k].total = expRound(m[k].total);
    return m[k];
  });
  // ค่าสอนขึ้นก่อนเสมอ เพราะเป็นก้อนที่ระบบคิดให้ ที่เหลือเรียงตามยอดมากไปน้อย
  list.sort((a, b) =>
    (a.id === TEACH_CATEGORY.id ? -1 : 0) - (b.id === TEACH_CATEGORY.id ? -1 : 0) ||
    b.total - a.total);
  return list;
}

// ── ลูกหนี้คงค้าง แยกตามอายุหนี้ ────────────────────────────
// ใช้แถวชุดเดียวกับหน้ารับเงินและนับอายุแบบเดียวกัน (จากการรับเงินครั้งล่าสุด
// ถ้ายังไม่เคยรับเลยนับจากวันเริ่มเรียน) ยอดรวมจึงต้องเท่ากับ "ค้างชำระ" ในหน้ารับเงิน
// รายการที่ยังไม่ได้ตั้งราคาไม่นับ เพราะยังไม่รู้ว่าค้างเท่าไร
function ledgerDaysBetween(fromIso, toIso) {
  const a = new Date(String(fromIso).slice(0, 10) + 'T00:00:00');
  const b = new Date(String(toIso).slice(0, 10) + 'T00:00:00');
  return Math.max(0, Math.round((b - a) / 86400000));
}

function ledgerReceivable() {
  const today = todayTH();
  const rows  = getIncomeBoard({ role: ROLE.ADMIN }, {}).rows
    .filter(r => r.status !== FEE_STATUS.NOPRICE && r.due > 0);

  const buckets = [
    { key: 'd30',  label: 'ไม่เกิน 30 วัน', tone: 'ok',   items: [], total: 0 },
    { key: 'd60',  label: '31–60 วัน',      tone: 'warn', items: [], total: 0 },
    { key: 'd60p', label: 'เกิน 60 วัน',    tone: 'bad',  items: [], total: 0 },
  ];

  rows.forEach(r => {
    const from = String((r.payments[0] && r.payments[0].paidAt) || r.startDate || '').slice(0, 10);
    const days = from ? ledgerDaysBetween(from, today) : 0;
    const b = days <= 30 ? buckets[0] : (days <= 60 ? buckets[1] : buckets[2]);
    b.items.push({ childName: r.childName, due: r.due, days: days });
    b.total += r.due;
  });

  buckets.forEach(b => {
    b.total = expRound(b.total);
    b.items.sort((x, y) => y.due - x.due);
  });

  return {
    asOf:    today,
    total:   expRound(buckets.reduce((n, b) => n + b.total, 0)),
    count:   rows.length,
    buckets: buckets,
  };
}

// ── เงินรับล่วงหน้า (รับมาแล้วแต่ยังไม่ได้สอน) ──────────────
// รับเงินครบหรือบางส่วนแล้ว แต่สอนไปไม่ถึงสัดส่วนนั้น ส่วนที่เกินคือภาระที่ยังต้องสอนให้
//   ล่วงหน้า = มากกว่าศูนย์ ของ (จ่ายแล้ว − ราคา × คาบที่สอนแล้ว ÷ คาบทั้งหมด)
// นับคาบสอนแล้วจากสถานะ completed ตัวเดียวกับที่หน้าคอร์สแสดง "เรียนแล้ว n/12"
// ไม่เขียนกฎนับขึ้นใหม่ ไม่งั้นสองหน้าจะบอกคาบที่สอนแล้วไม่ตรงกัน
//
// รายการที่ปิดไปแล้วกลางคันไม่รวมในยอดนี้ ส่วนเกินของมันคือเรื่องคืนเงินหรือไม่คืน
// ที่ผู้ดูแลต้องตัดสินใจเอง ไม่ใช่ภาระที่ระบบรู้ได้ว่าต้องสอนให้อีก จึงแยกบอกต่างหาก
function ledgerDeferred() {
  const enrolls = indexBy(readAll(SHEET.ENROLLMENTS), 'id');
  const doneBy  = {};
  readAll(SHEET.SESSIONS).forEach(s => {
    if (s.status === SESSION_STATUS.COMPLETED) {
      const k = String(s.enrollmentId);
      doneBy[k] = (doneBy[k] || 0) + 1;
    }
  });

  const items = [];
  let total = 0, closedSum = 0, closedCount = 0;

  getIncomeBoard({ role: ROLE.ADMIN }, {}).rows.forEach(r => {
    const e     = enrolls[String(r.id)] || {};
    const plan  = Number(e.totalSessions) || 0;
    if (!(plan > 0) || !(r.price > 0) || !(r.paid > 0)) return;

    const done   = Math.min(plan, doneBy[String(r.id)] || 0);
    const earned = r.price * done / plan;
    const left   = expRound(Math.max(0, r.paid - earned));
    if (left <= 0) return;

    if (String(e.status) === 'closed') { closedSum += left; closedCount++; return; }

    items.push({
      childName: r.childName, courseName: r.courseName,
      paid: r.paid, price: r.price, done: done, plan: plan,
      full: r.paid >= r.price, amount: left,
    });
    total += left;
  });

  items.sort((a, b) => b.amount - a.amount);

  return {
    asOf:  todayTH(),
    total: expRound(total),
    count: items.length,
    items: items,
    closed: { count: closedCount, total: expRound(closedSum) },
  };
}

// ── ยอดยกมาและเงินคงเหลือตอนนี้ ────────────────────────────
function ledgerOpening() {
  const start = String(setting('systemStart', '') || '').slice(0, 10);
  const cash  = settingNum('openingCash', 0);

  const all   = start ? todayTH() : '';
  const inAll  = start ? ledgerIncomeRows(start, all).reduce((n, r) => n + r.amount, 0) : 0;
  const outAll = start ? ledgerExpenseRows(start, all).reduce((n, r) => n + r.amount, 0) : 0;

  return {
    start:      start,
    cash:       cash,
    receivable: settingNum('openingReceivable', 0),
    deferred:   settingNum('openingDeferred', 0),
    // ไม่ได้ตั้งวันเริ่มใช้ระบบก็คำนวณเงินคงเหลือไม่ได้ ส่งค่าว่างไปแทนการเดา
    // ตัวเลขที่เดามาจะดูเหมือนจริงจนไม่มีใครสงสัย ซึ่งแย่กว่าไม่มีตัวเลข
    cashNow:    start ? Math.round((cash + inAll - outAll) * 100) / 100 : null,
  };
}

// ── รายรับ — ค่าคอร์สที่รับจากผู้ปกครอง ─────────────────────
function ledgerIncomeRows(from, to) {
  const payments    = readAll(SHEET.FEEPAYMENTS);
  const enrollments = readAll(SHEET.ENROLLMENTS);
  const children    = readAll(SHEET.CHILDREN);
  const parents     = readAll(SHEET.PARENTS);
  const courses     = readAll(SHEET.COURSES);

  const enrollMap = indexBy(enrollments, 'id');
  const childMap  = indexBy(children, 'id');
  const parentMap = indexBy(parents, 'id');
  const courseMap = indexBy(courses, 'id');

  const rows = payments
    .filter(x => inRange(x.paidAt, from, to))
    .map(x => {
      const e      = enrollMap[String(x.enrollmentId)] || {};
      const child  = childMap[String(e.childId)]       || {};
      const parent = parentMap[String(child.parentId)] || {};
      const course = courseMap[String(e.courseId)]     || {};

      return {
        id:        x.id,
        date:      String(x.paidAt || '').slice(0, 10),
        kind:      'income',
        who:       parent.name || child.name || '',
        childName: child.nickname || child.name || '',
        what:      course.name || '',
        amount:    Number(x.amount || 0),
        method:    x.method || '',
        reference: x.reference || '',
        note:      x.note || '',
      };
    });

  rows.sort((a, b) => String(b.date).localeCompare(String(a.date)));
  return rows;
}

// ── รายจ่าย — ค่าสอนที่จ่ายให้ผู้ฝึกสอน ─────────────────────
function ledgerExpenseRows(from, to) {
  const payouts  = readAll(SHEET.PAYOUTS);
  const trainers = readAll(SHEET.TRAINERS);
  const trainerMap = indexBy(trainers, 'id');

  // นับเฉพาะรายการที่จ่ายแล้วจริง รายการที่ถูกยกเลิกถูกลบออกจากชีตไปแล้ว
  // ใช้วันที่จ่ายเป็นหลัก ถ้าไม่มีให้ถอยไปใช้วันที่สร้างรายการ
  const rows = payouts
    .filter(r => String(r.status) === PAYOUT_STATUS.PAID)
    .map(r => {
      const t = trainerMap[String(r.trainerId)] || {};
      return {
        id:         r.id,
        date:       String(r.paidAt || r.createdAt || '').slice(0, 10),
        kind:       'expense',
        categoryId: TEACH_CATEGORY.id,
        category:   TEACH_CATEGORY.name,
        who:        t.name || '',
        what:       'ค่าสอน ' + Number(r.classCount || 0) + ' คาบ',
        classCount: Number(r.classCount || 0),
        amount:     Number(r.amount || 0),
        method:     r.method || '',
        reference:  r.reference || '',
        note:       r.note || '',
        periodStart: r.periodStart,
        periodEnd:   r.periodEnd,
      };
    })
    .filter(r => inRange(r.date, from, to))
    // รายจ่ายอื่นที่คนบันทึกเอง (ค่าเช่า ค่าน้ำค่าไฟ ฯลฯ) อยู่คนละชีตกับค่าสอน
    .concat(ledgerOtherExpenseRows(from, to));

  rows.sort((a, b) => String(b.date).localeCompare(String(a.date)));
  return rows;
}


// ── งานค้างบนแท็บภาพรวม ─────────────────────────────────────
// ส่งเป็นตัวเลขล้วน ให้หน้าจอเขียนข้อความและพาไปทำต่อเอง
// ทุกตัวนับจากข้อมูลจริง ไม่ใช่ค่าที่ใครติ๊กไว้ จึงหายไปเองเมื่อทำเสร็จ
function getFinanceAlerts(sess) {
  if (sess.role !== ROLE.ADMIN) throw new Error('ดูได้เฉพาะผู้ดูแลศูนย์');

  const acct = getAccounting(sess);
  const pend = pendingRecurring().filter(x => !x.locked);
  const rule = expSlipRule();
  const missing = readAll(SHEET.EXPENSES).filter(e =>
    expSlipRequired(Number(e.amount || 0), rule) && !String(e.slipFileId || '')).length;

  // เดือนที่ผ่านมาแล้วแต่ยังไม่ปิด นับเฉพาะเดือนที่มีรายการจริง
  // เดือนว่างไม่มีอะไรให้ปิด ไม่ควรขึ้นเป็นงานค้าง
  const nowYm = todayTH().slice(0, 7);
  const unclosed = acct.months.filter(m => !m.closed && m.ym < nowYm && ledgerMonthHasActivity(m.ym));

  const rc  = ledgerReceivable();
  const old = rc.buckets.filter(b => b.key === 'd60p')[0] || { items: [], total: 0 };

  return {
    pendingRecurring: { count: pend.length, total: expRound(pend.reduce((n, x) => n + Number(x.amount || 0), 0)) },
    missingSlips:     missing,
    unclosedMonths:   unclosed.map(m => ({ ym: m.ym, label: m.label })),
    unconfirmed:      acct.months.reduce((n, m) => n + Number(m.unconfirmed || 0), 0),
    overdue:          { count: old.items.length, total: expRound(old.total) },
  };
}

function ledgerMonthHasActivity(ym) {
  const from = ym + '-01', to = ym + '-31';
  return readAll(SHEET.FEEPAYMENTS).some(x => inRange(String(x.paidAt || '').slice(0, 10), from, to)) ||
         readAll(SHEET.EXPENSES).some(x => inRange(String(x.date || '').slice(0, 10), from, to)) ||
         readAll(SHEET.PAYOUTS).some(x => String(x.status) === PAYOUT_STATUS.PAID &&
           inRange(String(x.paidAt || '').slice(0, 10), from, to));
}

// ── ภาษีหัก ณ ที่จ่าย ───────────────────────────────────────
// สรุปเฉพาะที่ระบบมีข้อมูลจริง คือยอดที่หักไว้ตอนจ่ายค่าสอนกับรายจ่ายอื่น
// ไม่คำนวณภาษีของศูนย์ เพราะอัตราและสิทธิลดหย่อนเปลี่ยนทุกปีและขึ้นกับรูปแบบกิจการ
// ฐานภาษีคือยอดก่อนหัก = เงินที่จ่ายจริง + ยอดที่หักไว้
function getFinanceTax(sess, p) {
  if (sess.role !== ROLE.ADMIN) throw new Error('ดูได้เฉพาะผู้ดูแลศูนย์');
  p = p || {};
  const today = todayTH();
  const to   = String(p.to   || today).slice(0, 10);
  const from = String(p.from || to.slice(0, 4) + '-01-01').slice(0, 10);
  if (from > to) throw new Error('วันเริ่มต้องไม่เกินวันสิ้นสุด');

  const trainers = indexBy(readAll(SHEET.TRAINERS), 'id');
  const cats = expCatMap();
  const rows = [];

  readAll(SHEET.PAYOUTS).forEach(r => {
    const w = Number(r.withheld || 0);
    if (String(r.status) !== PAYOUT_STATUS.PAID || !(w > 0)) return;
    const date = String(r.paidAt || '').slice(0, 10);
    if (!inRange(date, from, to)) return;
    const net = Number(r.amount || 0);
    rows.push({
      date: date, source: 'teach', who: (trainers[String(r.trainerId)] || {}).name || '',
      what: 'ค่าสอน ' + Number(r.classCount || 0) + ' คาบ',
      base: expRound(net + w), pct: Number(r.withheldPct || 0), withheld: expRound(w),
      net: expRound(net), reference: String(r.reference || ''),
    });
  });

  readAll(SHEET.EXPENSES).forEach(e => {
    const w = Number(e.withheld || 0);
    if (!(w > 0)) return;
    const date = String(e.date || '').slice(0, 10);
    if (!inRange(date, from, to)) return;
    const net = Number(e.amount || 0);
    rows.push({
      date: date, source: 'expense', who: String(e.payee || ''),
      what: String(e.title || '') + ' (' + (cats[String(e.categoryId)] || 'ไม่มีหมวด') + ')',
      base: expRound(net + w), pct: Number(e.withheldPct || 0), withheld: expRound(w),
      net: expRound(net), reference: String(e.reference || ''),
    });
  });

  rows.sort((a, b) => String(b.date).localeCompare(String(a.date)));

  const by = {};
  rows.forEach(r => {
    const k = r.who || '(ไม่ระบุผู้รับ)';
    const x = by[k] || (by[k] = { who: k, count: 0, base: 0, withheld: 0 });
    x.count++; x.base += r.base; x.withheld += r.withheld;
  });
  const byPayee = Object.keys(by).map(k => ({
    who: k, count: by[k].count, base: expRound(by[k].base), withheld: expRound(by[k].withheld),
  })).sort((a, b) => b.withheld - a.withheld);

  return {
    from: from, to: to,
    total:    expRound(rows.reduce((n, r) => n + r.withheld, 0)),
    base:     expRound(rows.reduce((n, r) => n + r.base, 0)),
    count:    rows.length,
    rate:     settingNum('withholding', 0),
    vat:      setting('vatRegistered', '') === '1',
    byPayee:  byPayee,
    rows:     rows,
  };
}
