// ============================================================
// Homey Kids D Shine — Accounting.gs
// รอบบัญชี ยอดยกมา และการกระทบยอดธนาคาร
// ============================================================
//
// สามอย่างนี้คือสิ่งที่ขาดแล้วตัวเลขผิดโดยไม่มีอะไรฟ้อง
//
// 1. ยอดยกมา — ศูนย์เปิดมาก่อนใช้ระบบนี้ ถ้าไม่ใส่ ตัวเลขจะเริ่มจากศูนย์
//    เงินสดในลิ้นชักจริงมีอยู่ แต่ระบบบอกว่าไม่มี แล้วไม่มีอะไรบอกว่ามันไม่ตรง
//
// 2. ปิดเดือน — ถ้าไม่ล็อก ตัวเลขที่สรุปส่งผู้ทำบัญชีไปแล้วจะเปลี่ยนเองทีหลัง
//    เพราะมีคนบันทึกเงินย้อนเข้าไปในเดือนที่ปิดไปแล้ว โดยไม่มีใครรู้ว่าเปลี่ยนตอนไหน
//
// 3. กระทบยอดธนาคาร — สลิปไม่ใช่หลักฐานว่าเงินเข้า สลิปปลอมมีจริง
//    และการโอนที่ขึ้นสลิปแล้วแต่ไม่สำเร็จก็มีจริง ระบบไม่ได้เชื่อมกับธนาคาร
//    การยืนยันจึงคือคนเปิดแอปธนาคารดูแล้วติ๊กเอง ซึ่งตรงไปตรงมากว่าการเดา
// ============================================================

// ── เดือนที่ปิดแล้ว ─────────────────────────────────────────
// เปิดใหม่แล้วถือว่าไม่ปิด แต่แถวยังอยู่ เพราะต้องตอบได้ว่าใครเปิดและเพราะอะไร
function closedMonths() {
  const out = {};
  readAll(SHEET.CLOSES).forEach(r => {
    if (String(r.reopenedAt || '')) return;
    if (String(r.closedAt || ''))   out[String(r.ym)] = r;
  });
  return out;
}

function isMonthClosed(iso) {
  return !!closedMonths()[String(iso || '').slice(0, 7)];
}

// ด่านที่ทุกการบันทึกเงินต้องผ่าน
// วางไว้ที่หลังบ้าน ไม่ใช่ที่หน้าจอ เพราะการซ่อนปุ่มไม่ได้กันการยิงตรงเข้ามา
function guardClosedMonth(iso, what) {
  const ym = String(iso || '').slice(0, 7);
  if (!ym) return;
  if (isMonthClosed(ym)) {
    throw new Error('เดือน ' + thaiMonthLabel(ym) + ' ปิดรอบไปแล้ว ' +
      (what || 'บันทึกรายการ') + 'ย้อนหลังเข้าเดือนนั้นไม่ได้ ' +
      'ถ้าจำเป็นต้องแก้จริง ให้เปิดเดือนนั้นใหม่ที่แท็บบัญชี ในหน้าการเงินและบัญชี');
  }
}

function thaiMonthLabel(ym) {
  const mon = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.',
               'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
  const y = Number(String(ym).slice(0, 4));
  const m = Number(String(ym).slice(5, 7)) - 1;
  if (!y || m < 0) return String(ym);
  return (mon[m] || '') + ' ' + String(y + 543).slice(2);
}

// ── หน้ารอบบัญชี ────────────────────────────────────────────
function getAccounting(sess) {
  if (sess.role !== ROLE.ADMIN) throw new Error('ดูได้เฉพาะผู้ดูแลศูนย์');

  const today = todayTH();
  const start = String(setting('systemStart', '') || '').slice(0, 10);
  const closed = closedMonths();

  // เดือนที่มีให้ปิด เริ่มจากวันเริ่มใช้ระบบถึงเดือนปัจจุบัน
  // ไม่ใส่วันเริ่ม ก็ไล่จากรายการเงินที่เก่าที่สุดที่มีจริง
  const pays = readAll(SHEET.FEEPAYMENTS);
  // รายจ่ายกับค่าสอนที่จ่ายแล้วก็นับเป็นเดือนที่มีรายการเหมือนกัน
  // ไม่งั้นศูนย์ที่เริ่มบันทึกจากรายจ่ายก่อนจะไม่เห็นเดือนนั้นในรายการให้ปิด
  let first = start.slice(0, 7);
  if (!first) {
    const seen = k => { if (k && (!first || k < first)) first = k; };
    pays.forEach(x => seen(String(x.paidAt || '').slice(0, 7)));
    readAll(SHEET.EXPENSES).forEach(x => seen(String(x.date || '').slice(0, 7)));
    readAll(SHEET.PAYOUTS).forEach(x => {
      if (String(x.status) === PAYOUT_STATUS.PAID) seen(String(x.paidAt || '').slice(0, 7));
    });
  }
  const nowYm = today.slice(0, 7);
  if (!first) first = nowYm;

  const months = [];
  let y = Number(first.slice(0, 4));
  let m = Number(first.slice(5, 7));
  for (let i = 0; i < 120; i++) {
    const ym = y + '-' + (m < 10 ? '0' + m : m);
    if (ym > nowYm) break;

    const rec = closed[ym];
    const blockers = expenseBlockers(ym);
    const unconfirmed = pays.filter(x =>
      String(x.paidAt || '').slice(0, 7) === ym &&
      String(x.method) === 'transfer' &&
      !String(x.confirmedAt || '')).length;

    months.push({
      ym:       ym,
      label:    thaiMonthLabel(ym),
      closed:   !!rec,
      closedAt: rec ? String(rec.closedAt || '') : '',
      current:  ym === nowYm,
      unconfirmed: unconfirmed,
      // สิ่งที่ขวางการปิดเดือนนี้ บอกล่วงหน้าให้หน้าจอปิดปุ่มพร้อมเหตุผล
      // ไม่ต้องรอให้กดแล้วค่อยเด้งข้อผิดพลาด
      missingSlips:     blockers.missingSlips,
      pendingRecurring: blockers.pending,
    });

    m++;
    if (m > 12) { m = 1; y++; }
  }
  months.reverse();   // เดือนล่าสุดอยู่บน คนดูเดือนที่เพิ่งผ่านบ่อยที่สุด

  return {
    today:  today,
    opening: {
      start:      start,
      cash:       settingNum('openingCash', 0),
      receivable: settingNum('openingReceivable', 0),
      deferred:   settingNum('openingDeferred', 0),
    },
    months: months,
    bank:   bankRecon(nowYm, pays),
  };
}

// ── กระทบยอดธนาคารของเดือนหนึ่ง ────────────────────────────
// เฉพาะเงินโอน เงินสดไม่ต้องกระทบเพราะเงินอยู่ในมือแล้ว
function bankRecon(ym, pays) {
  const rows = (pays || readAll(SHEET.FEEPAYMENTS)).filter(x =>
    String(x.method) === 'transfer' && String(x.paidAt || '').slice(0, 7) === ym);

  const enrolls  = indexBy(readAll(SHEET.ENROLLMENTS), 'id');
  const children = indexBy(readAll(SHEET.CHILDREN), 'id');

  const open = [];
  let total = 0, okSum = 0;

  rows.forEach(x => {
    const amt = Number(x.amount) || 0;
    total += amt;
    if (String(x.confirmedAt || '')) { okSum += amt; return; }

    const en = enrolls[String(x.enrollmentId)] || {};
    const c  = children[String(en.childId)] || {};
    open.push({
      id:     String(x.id),
      child:  String(c.nickname || c.name || ''),
      amount: amt,
      paidAt: String(x.paidAt || ''),
      ref:    String(x.reference || ''),
    });
  });

  open.sort((a, b) => String(a.paidAt).localeCompare(String(b.paidAt)));

  return {
    ym:      ym,
    label:   thaiMonthLabel(ym),
    count:   rows.length,
    total:   Math.round(total * 100) / 100,
    okCount: rows.length - open.length,
    okSum:   Math.round(okSum * 100) / 100,
    openSum: Math.round((total - okSum) * 100) / 100,
    open:    open,
  };
}

function confirmPayment(sess, p) {
  if (sess.role !== ROLE.ADMIN) throw new Error('ยืนยันได้เฉพาะผู้ดูแลศูนย์');

  const row = readOne(SHEET.FEEPAYMENTS, String(p.id || ''));
  if (!row) throw new Error('ไม่พบรายการรับเงินนี้');

  const on = !!p.confirmed;
  updateRow(SHEET.FEEPAYMENTS, {
    id:          row.id,
    confirmedAt: on ? nowTH() : '',
    confirmedBy: on ? String(sess.userId) : '',
  });

  audit(sess.userId, on ? 'CONFIRM_PAYMENT' : 'UNCONFIRM_PAYMENT',
    'payment', String(row.id));
  return bankRecon(String(row.paidAt || todayTH()).slice(0, 7));
}

// ── ปิดเดือน ────────────────────────────────────────────────
// ปิดได้เฉพาะเดือนที่ผ่านไปแล้ว ปิดเดือนที่ยังเดินอยู่คือล็อกตัวเอง
// ไม่ให้บันทึกเงินของวันนี้ ซึ่งไม่มีใครตั้งใจจะทำ
function closeMonth(sess, p) {
  if (sess.role !== ROLE.ADMIN) throw new Error('ปิดรอบได้เฉพาะผู้ดูแลศูนย์');

  const ym = String(p.ym || '').slice(0, 7);
  if (!/^\d{4}-\d{2}$/.test(ym)) throw new Error('ระบุเดือนที่จะปิดให้ถูกต้อง');
  if (ym >= todayTH().slice(0, 7)) {
    throw new Error('ปิดได้เฉพาะเดือนที่ผ่านไปแล้ว เดือนปัจจุบันยังมีรายการเข้ามาได้อีก');
  }
  if (isMonthClosed(ym)) throw new Error('เดือนนี้ปิดไปแล้ว');

  // สองอย่างนี้ห้ามจริง ไม่ใช่เตือน เพราะแก้ทีหลังไม่ได้อีกแล้วเมื่อปิดไปแล้ว
  //   รายการประจำที่ยังไม่ได้ยืนยันหรือข้าม = รายจ่ายของเดือนนั้นยังไม่ครบ
  //   รายจ่ายที่ยังไม่แนบสลิปตามกฎที่ตั้งไว้ = ปิดแล้วหลักฐานไม่ครบ
  const bl = expenseBlockers(ym);
  if (bl.pending) {
    throw new Error('เดือน ' + thaiMonthLabel(ym) + ' ยังมีรายการประจำ ' + bl.pending +
      ' รายการที่ไม่ได้ยืนยันหรือข้าม ไปที่แท็บรายจ่ายในหน้าการเงินและบัญชีจัดการให้เสร็จก่อน');
  }
  if (bl.missingSlips) {
    throw new Error('เดือน ' + thaiMonthLabel(ym) + ' ยังมีรายจ่าย ' + bl.missingSlips +
      ' รายการที่ยังไม่แนบสลิปหรือใบเสร็จ แนบที่แท็บรายจ่ายก่อน ' +
      'หรือเปลี่ยนกฎการแนบสลิปที่แท็บตั้งค่า ในหน้าการเงินและบัญชี');
  }

  // เตือนก่อน ไม่ใช่ห้าม เพราะบางศูนย์รับเงินสดเป็นหลักและไม่มีอะไรให้ยืนยัน
  // แต่ปิดทั้งที่ยังมีรายการค้างยืนยัน แปลว่ารับรองตัวเลขที่ยังไม่รู้ว่าจริงไหม
  const recon = bankRecon(ym);
  if (recon.open.length && !p.anyway) {
    return {
      needConfirm: true,
      ym:    ym,
      label: thaiMonthLabel(ym),
      open:  recon.open,
      message: 'เดือนนี้ยังมีเงินโอน ' + recon.open.length +
        ' รายการที่ยังไม่ได้ยืนยันว่าเงินเข้าจริง รวม ' + recon.openSum + ' บาท',
    };
  }

  const row = insertRow(SHEET.CLOSES, {
    ym:       ym,
    closedAt: nowTH(),
    closedBy: String(sess.userId),
    note:     String(p.note || '').trim(),
  });

  audit(sess.userId, 'CLOSE_MONTH', 'month', ym);
  return { ok: true, ym: ym, label: thaiMonthLabel(ym), id: String(row.id) };
}

// เปิดใหม่ได้ แต่ต้องมีเหตุผลและทิ้งร่องรอยไว้
// เดือนที่เปิดใหม่ได้เงียบ ๆ คือเดือนที่ไม่เคยปิดจริง
function reopenMonth(sess, p) {
  if (sess.role !== ROLE.ADMIN) throw new Error('เปิดรอบใหม่ได้เฉพาะผู้ดูแลศูนย์');

  const ym  = String(p.ym || '').slice(0, 7);
  const rec = closedMonths()[ym];
  if (!rec) throw new Error('เดือนนี้ยังไม่ได้ปิด');

  const reason = String(p.reason || '').trim();
  if (!reason) throw new Error('ใส่เหตุผลที่เปิดใหม่ด้วย เพราะตัวเลขที่สรุปไปแล้วจะเปลี่ยน');

  updateRow(SHEET.CLOSES, {
    id:           rec.id,
    reopenedAt:   nowTH(),
    reopenedBy:   String(sess.userId),
    reopenReason: reason,
  });

  audit(sess.userId, 'REOPEN_MONTH', 'month', ym);
  return { ok: true, ym: ym, label: thaiMonthLabel(ym) };
}
