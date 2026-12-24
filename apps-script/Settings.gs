// ============================================================
// Homey Kids D Shine — Settings.gs
// ค่าตั้งของศูนย์ และ QR พร้อมเพย์แบบล็อคยอด
// ============================================================
//
// เก็บเป็นคู่ชื่อ-ค่าในชีต Settings ไม่ใช่คอลัมน์ละเรื่อง
// เพิ่มค่าใหม่ทีหลังได้โดยไม่ต้องแตะ schema และคอลัมน์เดิมไม่เลื่อน
// ============================================================

// รายการค่าที่ระบบรู้จัก ค่าที่ไม่อยู่ในนี้จะถูกปฏิเสธ
// กันคนยิงคำสั่งมาเขียนค่าแปลก ๆ ลงชีต
var SETTING_KEYS = {
  promptpayId:   true,   // เบอร์มือถือ หรือเลขประจำตัวผู้เสียภาษี
  promptpayName: true,   // ชื่อที่จะขึ้นในแอปธนาคารของคนโอน
  centerPhone:   true,
  centerAddress: true,
  taxId:         true,

  // ── ค่าที่เคยเป็นค่าคงที่ใน Config.gs ────────────────────
  // ย้ายมาอยู่ที่นี่เพราะเป็นของที่ศูนย์ควรแก้เองได้ ไม่ใช่ของที่ต้องรอ deploy
  // ค่าใน Config.gs ยังอยู่ ทำหน้าที่เป็นค่าตั้งต้นเมื่อยังไม่เคยตั้งในชีต
  centerName:      true,   // ขึ้นหัวอีเมลเชิญและอีเมลตั้งรหัสใหม่
  centerEmail:     true,   // ที่อยู่ให้ผู้ปกครองติดต่อกลับ ขึ้นบนใบเสร็จ
  siteUrl:         true,   // ที่อยู่หน้าเว็บ ใช้ประกอบลิงก์ในอีเมล
  inviteTtlHours:  true,   // ลิงก์เชิญใช้ได้กี่ชั่วโมง
  resetTtlMinutes: true,   // ลิงก์ตั้งรหัสใหม่ใช้ได้กี่นาที
  sessionTtlHours: true,   // ล็อกอินค้างได้กี่ชั่วโมงก่อนต้องเข้าใหม่
  ageBands:        true,   // ช่วงอายุของกลุ่มเด็ก เก็บเป็น JSON

  // ── ใบเสร็จและใบกำกับภาษี ────────────────────────────────
  // ใบเสร็จใครก็ออกได้ ใบกำกับภาษีออกได้เฉพาะคนที่จด VAT
  // vatRegistered จึงเป็นตัวตัดสินว่าใบที่ออกจะเป็นเอกสารชนิดไหน
  vatRegistered:     true,   // '' = ยังไม่จด · '1' = จดแล้ว
  receiptNoFormat:   true,   // รูปแบบเลขที่ เช่น {ลำดับ4หลัก} หรือ RC{ปี}-{ลำดับ4หลัก}
  receiptNoReset:    true,   // never | year | month
  receiptLastManual: true,   // ใบล่าสุดที่ออกด้วยมือ ระบบนับต่อจากเลขนี้
  receiptSigner:     true,   // ชื่อผู้มีอำนาจลงนาม ขึ้นใต้เส้นลายเซ็น
  receiptLogo:       true,   // โลโก้ เก็บเป็น data URI ย่อแล้วจากฝั่งเบราว์เซอร์
  receiptSign:       true,   // ลายเซ็นและตราประทับ เก็บแบบเดียวกับโลโก้
  receiptRows:       true,   // จำนวนบรรทัดในตาราง เว้นว่างไว้ให้ใบสูงเท่ากัน
  receiptIssue:      true,   // manual = ออกเมื่อผู้ปกครองขอ · auto = ทุกครั้งที่รับเงิน
  receiptDeliver:    true,   // email | print | etax
  receiptEmail:      true,   // อีเมลที่ใช้ส่งใบ
  etaxRequestNo:     true,   // เลขที่คำขอ e-Tax ไม่กรอกแล้วเลือก etax ไม่ได้

  // ── เงื่อนไขการจ้างผู้สอน ────────────────────────────────
  // ค่ากลางของศูนย์ ผู้สอนคนไหนมีอัตราเฉพาะตัวจะทับค่าพวกนี้
  hireModel:       true,   // perClass | perHead | base+head | perHour
  hirePerHead:     true,   // บาทต่อเด็กหนึ่งคน ใช้กับ perHead และ base+head
  hireHeadFrom:    true,   // base+head เริ่มบวกต่อหัวตั้งแต่เด็กคนที่เท่าไร
  hirePerHour:     true,   // บาทต่อชั่วโมง ใช้กับ perHour
  withholding:     true,   // ภาษีหัก ณ ที่จ่าย เป็นเปอร์เซ็นต์ '' = ไม่หัก
  absentAllPay:    true,   // full | half | none | ask — เด็กไม่มาทั้งคาบจ่ายเท่าไร
  substitutePay:   true,   // actual | regular — คาบสอนแทนจ่ายใคร
  travelPerClass:  true,   // ค่าเดินทางต่อคาบ บวกทุกคาบที่สอนจริง
  monthlyMin:      true,   // ขั้นต่ำต่อเดือน ได้ไม่ถึงให้เติมให้ถึง '' = ไม่กำหนด

  // ── รอบบัญชีและยอดยกมา ──────────────────────────────────
  // ศูนย์เปิดมาก่อนใช้ระบบนี้ ถ้าไม่ใส่ยอดยกมา ตัวเลขจะเริ่มจากศูนย์
  // ซึ่งไม่ตรงกับความจริงและไม่มีอะไรบอกว่ามันไม่ตรง
  systemStart:      true,   // เริ่มใช้ระบบวันที่ YYYY-MM-DD
  openingCash:      true,   // เงินสดและเงินฝากยกมา
  openingReceivable: true,  // ลูกหนี้ยกมา ค่าคอร์สที่ค้างอยู่ก่อนหน้า
  openingDeferred:  true,   // ภาระค่าสอนคงค้าง เก็บเงินแล้วแต่ยังไม่ได้สอน

  // ── รายจ่ายอื่นนอกจากค่าสอน ──────────────────────────────
  expenseSlipRule:  true,   // all | 1000 | none — ยอดเท่าไรต้องแนบสลิปก่อนปิดเดือน
};

// รูปภาพเก็บเป็น data URI ในชีต ไม่ได้เก็บเป็นไฟล์ในไดรฟ์
//
// โลโก้กับลายเซ็นเป็นส่วนหนึ่งของแบบฟอร์ม ไม่ใช่ของที่ผู้ใช้อัปโหลดเข้ามาเรื่อย ๆ
// มีอย่างละรูปเดียวและเปลี่ยนปีละครั้ง เก็บในชีตจึงไม่ต้องมีปลายทางให้ดูแล
// ไม่ต้องมี endpoint เช็ก token และที่สำคัญคือตอนพิมพ์ใบ ภาพอยู่ในหน้าแล้ว
// ไม่ต้องยิงขอใหม่ ซึ่งถ้ายิงขอแล้วช้าหรือพลาด ใบจะพิมพ์ออกมาโดยไม่มีโลโก้
//
// ช่องในชีตเก็บได้ 50,000 ตัวอักษร เบราว์เซอร์จึงย่อรูปก่อนส่งเสมอ
var SETTING_IMG_MAX = 45000;

// ค่าตัวเลขมีขอบเขตที่ยอมรับได้ ตั้งนอกช่วงนี้แล้วระบบจะใช้งานไม่ได้จริง
// เช่น ลิงก์เชิญอายุ 5 นาทีคือลิงก์ที่หมดอายุก่อนคนเปิดอีเมลเจอ
var SETTING_RANGE = {
  inviteTtlHours:  { min: 1,  max: 720,  unit: 'ชั่วโมง' },
  resetTtlMinutes: { min: 10, max: 1440, unit: 'นาที' },
  sessionTtlHours: { min: 1,  max: 720,  unit: 'ชั่วโมง' },

  receiptRows:     { min: 1,  max: 30,   unit: 'บรรทัด' },

  // เงินทุกช่องห้ามติดลบ ค่าสอนติดลบแปลว่าผู้สอนจ่ายเงินให้ศูนย์
  hirePerHead:     { min: 0,  max: 100000, unit: 'บาท' },
  hireHeadFrom:    { min: 1,  max: 50,     unit: 'คน' },
  hirePerHour:     { min: 0,  max: 100000, unit: 'บาท' },
  withholding:     { min: 0,  max: 30,     unit: '%' },
  travelPerClass:  { min: 0,  max: 100000, unit: 'บาท' },
  monthlyMin:      { min: 0,  max: 1000000, unit: 'บาท' },

  openingCash:       { min: 0, max: 100000000, unit: 'บาท' },
  openingReceivable: { min: 0, max: 100000000, unit: 'บาท' },
  openingDeferred:   { min: 0, max: 100000000, unit: 'บาท' },
};

// ค่าที่รับได้เฉพาะตัวเลือกที่กำหนด พิมพ์อย่างอื่นมาคือตีกลับ
// ไม่ปล่อยผ่านเพราะค่าที่สะกดผิดจะเงียบ แล้วระบบจะใช้ค่าตั้งต้นแทนโดยไม่มีใครรู้
var SETTING_ENUM = {
  vatRegistered:  ['', '1'],
  receiptNoReset: ['never', 'year', 'month'],
  receiptIssue:   ['manual', 'auto'],
  receiptDeliver: ['email', 'print', 'etax'],

  hireModel:      ['perClass', 'perHead', 'base+head', 'perHour'],
  expenseSlipRule: ['', 'all', '1000', 'none'],
  absentAllPay:   ['full', 'half', 'none', 'ask'],
  substitutePay:  ['actual', 'regular'],
};

// ── อ่านค่าเดียว พร้อมค่าตั้งต้น ────────────────────────────
// ใช้แทนการอ้างค่าคงที่ตรง ๆ ทั่วระบบ
// ยังไม่เคยตั้งในชีตก็ได้ค่าเดิมจาก Config.gs ของเก่าจึงไม่พังตอนอัปเดต
function setting(key, fallback) {
  const v = readSettings()[key];
  return (v === '' || v === undefined || v === null) ? fallback : v;
}

function settingNum(key, fallback) {
  const n = Number(setting(key, fallback));
  return (isNaN(n) || n <= 0) ? fallback : n;
}

// ── อ่านค่าทั้งหมด ──────────────────────────────────────────
function readSettings() {
  const out = {};
  Object.keys(SETTING_KEYS).forEach(k => { out[k] = ''; });

  readAll(SHEET.SETTINGS).forEach(row => {
    const k = String(row.id || '').trim();
    if (SETTING_KEYS[k]) out[k] = String(row.value === null || row.value === undefined
      ? '' : row.value);
  });
  return out;
}

function getSettings(sess) {
  const all = readSettings();

  // ผู้ปกครองต้องเห็นพร้อมเพย์เพื่อสแกนจ่าย แต่ไม่ต้องเห็นเลขผู้เสียภาษีของศูนย์
  if (sess.role !== ROLE.ADMIN) {
    return {
      promptpayId:   all.promptpayId,
      promptpayName: all.promptpayName,
      readOnly:      true,
    };
  }
  return Object.assign({ readOnly: false }, all);
}

// ── บันทึกค่า ───────────────────────────────────────────────
function saveSettings(sess, p) {
  const incoming = p || {};
  const current  = indexBy(readAll(SHEET.SETTINGS), 'id');
  let saved = 0;

  Object.keys(incoming).forEach(k => {
    if (!SETTING_KEYS[k]) return;   // ไม่รู้จัก ข้ามไปเงียบ ๆ

    let value = String(incoming[k] === null || incoming[k] === undefined
      ? '' : incoming[k]).trim();

    // พร้อมเพย์รับเฉพาะตัวเลข เบอร์ที่คนกรอกมักมีขีดกับเว้นวรรคปน
    if (k === 'promptpayId' || k === 'taxId' || k === 'centerPhone') {
      value = value.replace(/[^0-9]/g, '');
    }

    if (k === 'promptpayId' && value && !isPromptPayId(value)) {
      throw new Error('พร้อมเพย์ต้องเป็นเบอร์มือถือ 10 หลัก หรือเลขประจำตัวผู้เสียภาษี 13 หลัก');
    }

    // ตัวเลขที่ตั้งนอกช่วงจะทำให้ระบบใช้งานไม่ได้จริง ตีกลับตั้งแต่ตรงนี้
    if (SETTING_RANGE[k] && value) {
      const lim = SETTING_RANGE[k];
      const n   = Number(value);
      if (isNaN(n) || n < lim.min || n > lim.max) {
        throw new Error('ค่านี้ต้องอยู่ระหว่าง ' + lim.min + ' ถึง ' + lim.max + ' ' + lim.unit);
      }
      value = String(n);
    }

    if (k === 'siteUrl' && value && value.indexOf('http') !== 0) {
      throw new Error('ที่อยู่หน้าเว็บต้องขึ้นต้นด้วย http หรือ https');
    }

    if (k === 'ageBands' && value) value = cleanAgeBands(value);

    if (k === 'centerEmail' && value && value.indexOf('@') < 0) {
      throw new Error('อีเมลศูนย์ไม่ถูกต้อง');
    }
    if (k === 'receiptEmail' && value && value.indexOf('@') < 0) {
      throw new Error('อีเมลที่ใช้ส่งใบเสร็จไม่ถูกต้อง');
    }

    if (SETTING_ENUM[k] && SETTING_ENUM[k].indexOf(value) < 0) {
      throw new Error('ค่าของ ' + k + ' ไม่อยู่ในตัวเลือกที่รองรับ');
    }

    // e-Tax Invoice by Email เป็นระบบของกรมสรรพากร ไม่ใช่การแนบ PDF ส่งเมลเอง
    // ต้องจด VAT และยื่นคำขอก่อน ถ้าปล่อยให้เลือกไว้ทั้งที่ยังไม่ครบ
    // ศูนย์จะคิดว่าส่งถูกวิธีแล้วทั้งที่ยังไม่ใช่
    if (k === 'receiptDeliver' && value === 'etax') {
      const vat = incoming.vatRegistered !== undefined
        ? String(incoming.vatRegistered) : setting('vatRegistered', '');
      const req = incoming.etaxRequestNo !== undefined
        ? String(incoming.etaxRequestNo).trim() : setting('etaxRequestNo', '');
      if (vat !== '1') throw new Error('e-Tax Invoice by Email ต้องจด VAT ก่อน');
      if (!req) throw new Error('e-Tax Invoice by Email ต้องกรอกเลขที่คำขอกับกรมสรรพากรก่อน');
    }

    // เลขที่เอกสารห้ามข้ามห้ามซ้ำ เลขเริ่มต้นจึงต้องเป็นตัวเลขล้วน
    if (k === 'systemStart' && value && !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
      throw new Error('วันเริ่มใช้ระบบต้องเป็นรูปแบบ ปี-เดือน-วัน');
    }

    if (k === 'receiptLastManual' && value) {
      if (!/^[0-9]+$/.test(value)) throw new Error('ใบล่าสุดที่ออกด้วยมือต้องเป็นตัวเลขเท่านั้น');
    }

    // รูปแบบที่ไม่มีตัวนับ จะออกใบที่สองแล้วได้เลขซ้ำกับใบแรกทันที
    // เป็นความผิดพลาดที่ไม่มีอะไรฟ้องจนกว่าจะถูกเรียกดูย้อนหลัง จึงกันไว้ตรงนี้
    if (k === 'receiptNoFormat' && value) {
      if (!/\{ลำดับ[0-9]+หลัก\}/.test(value)) {
        throw new Error('รูปแบบเลขที่ต้องมี {ลำดับ4หลัก} อยู่ด้วย ไม่งั้นเลขจะซ้ำกันทุกใบ');
      }
      if (value.length > 40) throw new Error('รูปแบบเลขที่ยาวเกินไป');
    }

    if ((k === 'receiptLogo' || k === 'receiptSign') && value) {
      if (value.indexOf('data:image/') !== 0) throw new Error('ไฟล์ที่เลือกไม่ใช่รูปภาพ');
      if (value.length > SETTING_IMG_MAX) {
        throw new Error('รูปใหญ่เกินไป ลองใช้รูปที่เล็กกว่านี้');
      }
    }

    if (current[k]) updateRow(SHEET.SETTINGS, { id: k, value: value });
    else            insertRow(SHEET.SETTINGS, { id: k, value: value });
    saved++;
  });

  if (!saved) throw new Error('ไม่มีค่าที่บันทึกได้');
  audit(sess.userId, 'SAVE_SETTINGS', 'settings', Object.keys(incoming).join(','));
  return readSettings();
}

// ── ข้อมูลระบบสำหรับหน้าตั้งค่า ─────────────────────────────
// ของจริงที่ตรวจสอบได้ ไม่ใช่สวิตช์ที่ไม่ได้ต่อกับอะไร
//
// โควตาอีเมลสำคัญกว่าที่คิด Google ให้วันละจำนวนจำกัด ใช้หมดแล้ว
// ลิงก์เชิญกับลิงก์ตั้งรหัสใหม่จะส่งไม่ออกเงียบ ๆ จนถึงเที่ยงคืน
// ถ้าไม่มีที่ไหนบอก จะรู้ตัวตอนมีคนบ่นว่าไม่ได้รับอีเมลเท่านั้น
function getSystemInfo(sess) {
  const ss = getSS();
  const n  = name => readAll(name).length;

  let quota = -1;
  try { quota = MailApp.getRemainingDailyQuota(); } catch (e) {}

  return {
    version:    APP_VERSION,
    sheetUrl:   ss.getUrl(),
    sheetName:  ss.getName(),
    mailQuota:  quota,
    counts: {
      users:    n(SHEET.USERS),
      parents:  n(SHEET.PARENTS),
      children: n(SHEET.CHILDREN),
      trainers: n(SHEET.TRAINERS),
      courses:  n(SHEET.COURSES),
      sessions: n(SHEET.SESSIONS),
      payments: n(SHEET.FEEPAYMENTS),
    },
    // ค่าตั้งต้นที่โค้ดใช้เมื่อยังไม่เคยตั้งค่าเอง ให้หน้าเว็บเอาไปขึ้นเป็น placeholder
    defaults: {
      centerName:      CENTER_NAME,
      siteUrl:         SITE_URL,
      inviteTtlHours:  INVITE_TTL_HOURS,
      resetTtlMinutes: RESET_TTL_MINUTES,
      sessionTtlHours: SESSION_TTL / 3600,
      ageBands:        AGE_BANDS_DEFAULT,
      receiptNoFormat: RECEIPT_NO_FORMAT,
      receiptRows:     RECEIPT_ROWS,
      hireModel:       HIRE_MODEL,
      hireHeadFrom:    HIRE_HEAD_FROM,
      absentAllPay:    HIRE_ABSENT_ALL,
      substitutePay:   HIRE_SUBSTITUTE,
    },
    bands: ageBands(),

    // ตัวอย่างเลขใบถัดไป คำนวณจากของจริงในชีตบวกค่าที่ตั้งไว้
    // ถ้าให้หน้าเว็บเดาเอง จะเดาผิดทันทีที่มีคนอื่นออกใบไปแล้ว
    nextReceiptNo: nextReceiptNo(),
    receiptCount:  readAll(SHEET.RECEIPTS).length,

    // ส่งตัวนับดิบไปด้วย หน้าตั้งค่าจะได้ประกอบเลขตามรูปแบบที่กำลังพิมพ์อยู่
    // ให้เห็นผลทันที โดยไม่ต้องบันทึกก่อนแล้วค่อยถามหลังบ้านใหม่
    nextReceiptSeq: nextReceiptSeq(),
  };
}

// ── ช่วงอายุของกลุ่มเด็ก ────────────────────────────────────
// เก็บเป็น JSON ก้อนเดียว เพราะเป็นรายการที่เพิ่มลดจำนวนได้
// แยกเป็นคีย์ละช่วงจะต้องมีคีย์ว่างรออยู่ล่วงหน้า หรือคอยลบคีย์เก่าทิ้ง
//
// ตรวจที่นี่ที่เดียว ถ้าข้อมูลเพี้ยนแล้วหลุดลงชีต หน้าเด็กจะจัดกลุ่มมั่วทั้งหน้า
// โดยไม่มี error ให้ใครเห็น
function cleanAgeBands(raw) {
  let list;
  try { list = JSON.parse(raw); } catch (e) { throw new Error('ช่วงอายุผิดรูปแบบ'); }
  if (!list || !list.length) throw new Error('ต้องมีช่วงอายุอย่างน้อยหนึ่งช่วง');

  const out  = [];
  let   prev = -1;

  list.forEach((b, i) => {
    const label = String(b.label || '').trim();
    const min   = Number(b.min);
    const max   = Number(b.max);

    if (!label) throw new Error('ช่วงที่ ' + (i + 1) + ' ยังไม่ได้ตั้งชื่อ');
    if (isNaN(min) || isNaN(max) || min < 0 || max < min) {
      throw new Error(label + ': อายุเริ่มต้องไม่มากกว่าอายุสิ้นสุด');
    }
    // ช่วงต้องต่อกันพอดี ไม่เว้นและไม่ทับ ไม่งั้นจะมีเด็กที่ไม่เข้ากลุ่มไหนเลย
    // หรือเข้าสองกลุ่มพร้อมกันแล้วแต่ว่าวนเจออันไหนก่อน
    if (min !== prev + 1) {
      throw new Error(label + ': อายุต้องเริ่มที่ ' + (prev + 1) +
        ' เพื่อให้ต่อจากช่วงก่อนหน้าพอดี ไม่มีอายุไหนตกหล่นหรือซ้อนกัน');
    }
    prev = max;
    out.push({ id: 'b' + (i + 1), label: label, min: min, max: max });
  });

  return JSON.stringify(out);
}

function isPromptPayId(value) {
  const v = String(value).replace(/[^0-9]/g, '');
  return v.length === 10 || v.length === 13;
}

// ════════════════════════════════════════════════════════════
// QR พร้อมเพย์แบบล็อคยอด
// ════════════════════════════════════════════════════════════
//
// รูปแบบตามมาตรฐาน EMVCo ที่ธนาคารไทยใช้ร่วมกัน
// สายอักขระประกอบจากบล็อก "รหัส 2 หลัก + ความยาว 2 หลัก + เนื้อหา" ต่อกันไป
// ปิดท้ายด้วย CRC16 ของทุกอย่างก่อนหน้า ถ้า CRC ผิดแอปธนาคารจะไม่ยอมอ่าน
//
// ล็อคยอดคือใส่บล็อก 54 (จำนวนเงิน) ลงไป
// แอปธนาคารจะกรอกยอดให้เองและแก้ไม่ได้ คนโอนจึงโอนผิดยอดไม่ได้
// ============================================================

function tlv(id, value) {
  const v = String(value);
  // ความยาวเป็นเลขสองหลักเสมอ 5 ตัวอักษรต้องเขียนเป็น 05 ไม่ใช่ 5
  const len = ('00' + v.length).slice(-2);
  return String(id) + len + v;
}

// แปลงเลขพร้อมเพย์เป็นรูปแบบที่มาตรฐานกำหนด พร้อมบอกว่าเป็นประเภทไหน
//   เบอร์มือถือ 10 หลัก  → แท็ก 01 · 0812345678 กลายเป็น 0066812345678
//   เลขผู้เสียภาษี 13 หลัก → แท็ก 02 · ใช้ตามนั้น
//
// ⚠️ ต้องดูประเภทจากเลขที่คนกรอก ไม่ใช่จากเลขที่แปลงแล้ว
// เพราะแปลงเสร็จทั้งสองแบบยาว 13 หลักเท่ากัน แยกจากกันไม่ออกอีก
function promptPayTarget(id) {
  const v = String(id).replace(/[^0-9]/g, '');
  if (v.length === 13) return { tag: '02', value: v };
  if (v.length === 10) return { tag: '01', value: '0066' + v.slice(1) };
  throw new Error('เลขพร้อมเพย์ไม่ถูกต้อง');
}

function promptPayPayload(id, amount) {
  const target = promptPayTarget(id);
  const amt    = Number(amount);

  // ── บล็อก 29 ข้อมูลผู้รับเงินของพร้อมเพย์ ──
  // ขึ้นต้นด้วยรหัสประจำระบบพร้อมเพย์ แล้วตามด้วยเลขผู้รับตามประเภท
  const merchant = tlv('00', 'A000000677010111') + tlv(target.tag, target.value);

  // ลำดับฟิลด์ตามที่เครื่องมือสร้าง QR พร้อมเพย์ในไทยใช้กันทั่วไป
  // คือ 00 01 29 58 53 54 — ประเทศมาก่อนสกุลเงิน
  // ตัวอ่านทำงานแบบ TLV จึงไม่ควรสนลำดับ แต่แอปธนาคารถูกทดสอบกับลำดับนี้
  let out = '';
  out += tlv('00', '01');                      // เวอร์ชันของรูปแบบ
  // 11 = QR ใช้ซ้ำได้ 12 = ใช้ครั้งเดียว ล็อคยอดแล้วถือว่าใช้ครั้งเดียว
  out += tlv('01', amt > 0 ? '12' : '11');
  out += tlv('29', merchant);
  out += tlv('58', 'TH');                      // ประเทศ
  out += tlv('53', '764');                     // สกุลเงิน บาท ตาม ISO 4217
  if (amt > 0) out += tlv('54', amt.toFixed(2));

  // CRC คิดจากสายอักขระที่มี "6304" ต่อท้ายแล้ว แต่ยังไม่มีตัวเลข CRC
  out += '6304';
  return out + crc16(out);
}

// CRC-16/CCITT-FALSE — ตัวตั้งต้น 0xFFFF พหุนาม 0x1021
function crc16(str) {
  let crc = 0xFFFF;
  for (let i = 0; i < str.length; i++) {
    crc ^= (str.charCodeAt(i) & 0xFF) << 8;
    for (let b = 0; b < 8; b++) {
      crc = (crc & 0x8000) ? ((crc << 1) ^ 0x1021) : (crc << 1);
      crc &= 0xFFFF;
    }
  }
  return ('000' + crc.toString(16).toUpperCase()).slice(-4);
}

// ── ขอ payload สำหรับรายการหนึ่ง ────────────────────────────
// คิดยอดที่หลังบ้าน ไม่รับยอดจากหน้าเว็บ
// ไม่งั้นใครแก้ค่าที่ส่งมาก็สร้าง QR ยอดเท่าไหร่ก็ได้ในนามศูนย์
function getPayQR(sess, p) {
  const all = readSettings();
  if (!all.promptpayId) {
    throw new Error('ยังไม่ได้ตั้งพร้อมเพย์ของศูนย์ ตั้งที่หน้าการเงิน > ตั้งค่าการรับเงิน');
  }

  // รับได้ทั้งรายการเดียวและหลายรายการ
  // บ้านที่ค้างหลายคอร์สจะได้สแกนทีเดียวจบ ไม่ต้องโอนทีละใบ
  const ids = [].concat(p.enrollmentIds || (p.enrollmentId ? [p.enrollmentId] : []))
    .map(x => String(x));
  if (!ids.length) throw new Error('ไม่พบรายการลงทะเบียน');

  const payments = readAll(SHEET.FEEPAYMENTS);
  const mine = sess.role === ROLE.PARENT
    ? readAll(SHEET.PARENTS).filter(x => String(x.userId) === String(sess.userId))
        .map(x => String(x.id))
    : null;

  let due = 0;
  ids.forEach(id => {
    const enrollment = readOne(SHEET.ENROLLMENTS, id);
    if (!enrollment) throw new Error('ไม่พบรายการลงทะเบียน');

    // ผู้ปกครองขอได้เฉพาะของบุตรหลานตัวเอง
    if (mine) {
      const child = readOne(SHEET.CHILDREN, enrollment.childId) || {};
      if (mine.indexOf(String(child.parentId)) < 0) {
        throw new Error('ดูได้เฉพาะรายการของบุตรหลานตัวเอง');
      }
    }

    const course = readOne(SHEET.COURSES, enrollment.courseId) || {};
    const price  = Number(enrollment.price !== '' && enrollment.price !== null &&
      enrollment.price !== undefined ? enrollment.price : (course.price || 0));
    if (price <= 0) throw new Error('มีรายการที่ยังไม่ได้ตั้งราคา สร้าง QR ไม่ได้');

    const paid = payments
      .filter(x => String(x.enrollmentId) === id)
      .reduce((sum, x) => sum + Number(x.amount || 0), 0);

    due += Math.max(0, price - paid);
  });

  // ยอดที่ขอมาต้องไม่เกินยอดค้าง แบ่งจ่ายได้แต่จ่ายเกินไม่ได้
  if (due <= 0) throw new Error(ids.length > 1
    ? 'รายการที่เลือกชำระครบแล้วทั้งหมด' : 'รายการนี้ชำระครบแล้ว');

  let amount = Number(p.amount);
  if (!amount || isNaN(amount) || amount <= 0) amount = due;
  if (amount > due) throw new Error('ยอดเกินที่ค้างอยู่ ค้างอีก ' + due + ' บาท');

  return {
    payload: promptPayPayload(all.promptpayId, amount),
    amount:  amount,
    due:     due,
    name:    all.promptpayName || '',
    // โชว์แบบปิดบังบางส่วน ให้พอตรวจได้ว่าโอนถูกบัญชี แต่ไม่ประกาศเลขเต็ม
    idMask:  maskPromptPay(all.promptpayId),
  };
}

function maskPromptPay(id) {
  const v = String(id).replace(/[^0-9]/g, '');
  if (v.length < 4) return v;
  return v.slice(0, 3) + 'xxx' + v.slice(-4);
}
