// ============================================================
// Homey Kids D Shine — Utils.gs
// helper กลาง ใช้ร่วมกันทุก module
// ============================================================

// ── เปิด Spreadsheet ────────────────────────────────────────
// สคริปต์นี้เป็น Standalone ต้องเปิดด้วย ID เสมอ
function getSS() {
  return SpreadsheetApp.openById(sheetId());
}

function getSheet(name) {
  let sheet = getSS().getSheetByName(name);
  if (!sheet) sheet = createMissingSheet(name);
  ensureHeaders(sheet, name);
  return sheet;
}

// ── สร้างชีตที่ SCHEMA มีแต่ไฟล์จริงยังไม่มี ─────────────────
// ชีตใหม่ที่เพิ่มทีหลัง (เช่น Expenses) ถ้าต้องรอคนไปรัน repairSheets()
// หน้าที่เปิดชีตนั้นจะพังทันทีที่ deploy จนกว่าจะมีคนไปกด
// ชีตที่ไม่อยู่ใน SCHEMA ยังคืนข้อผิดพลาดเดิม เพราะนั่นคือชื่อที่พิมพ์ผิด ไม่ใช่ชีตที่ลืมสร้าง
// ล็อกก่อนสร้าง สองคำขอที่มาพร้อมกันจะได้ไม่สร้างแท็บซ้ำ
function createMissingSheet(name) {
  const headers = SCHEMA[name];
  if (!headers) throw new Error('ไม่พบชีต: ' + name);

  const lock = LockService.getScriptLock();
  try { lock.waitLock(15000); }
  catch (e) { throw new Error('ระบบกำลังเตรียมชีต ' + name + ' อยู่ ลองใหม่อีกครั้ง'); }

  try {
    const ss = getSS();
    let sheet = ss.getSheetByName(name);   // อาจมีคนสร้างไปแล้วระหว่างรอล็อก
    if (sheet) return sheet;

    sheet = ss.insertSheet(name);
    sheet.getRange(1, 1, 1, headers.length)
      .setValues([headers])
      .setFontWeight('bold')
      .setFontColor('#FFFFFF')
      .setBackground('#A96246');
    sheet.setFrozenRows(1);
    HEADERS_CHECKED[name] = true;
    Logger.log('สร้างชีตใหม่ให้อัตโนมัติ: ' + name);
    return sheet;
  } finally {
    lock.releaseLock();
  }
}

// ── เติมหัวคอลัมน์ที่ SCHEMA มีแต่ชีตยังไม่มี ───────────────
//
// insertRow เขียนตามจำนวนคอลัมน์ของ SCHEMA เสมอ ถ้าชีตมีหัวไม่ครบ
// ค่าจะลงไปอยู่ในคอลัมน์ที่ไม่มีชื่อ แล้วอ่านกลับไม่เจอ
// ข้อมูลไม่ได้หาย แต่มองไม่เห็น ซึ่งแย่กว่าหาย เพราะไม่มีใครรู้ว่าต้องไปตามหา
//
// repairSheets() ทำงานนี้อยู่แล้ว แต่ต้องมีคนไปกดรันหลังแก้ SCHEMA ทุกครั้ง
// และสิ่งที่ต้องมีคนไปกดคือสิ่งที่ไม่ได้กด
//
// ตรวจครั้งเดียวต่อหนึ่งคำขอ ถ้าหัวครบอยู่แล้วก็ไม่เขียนอะไรเลย
var HEADERS_CHECKED = {};

function ensureHeaders(sheet, name) {
  if (HEADERS_CHECKED[name]) return;
  HEADERS_CHECKED[name] = true;

  const want = SCHEMA[name];
  if (!want) return;

  const lastCol = sheet.getLastColumn();
  const have = lastCol
    ? sheet.getRange(1, 1, 1, lastCol).getValues()[0].map(h => String(h).trim())
    : [];

  const missing = want.filter(h => h && have.indexOf(h) < 0);
  if (!missing.length) return;

  // ต่อท้ายคอลัมน์สุดท้ายที่มีชื่อจริง ไม่ใช่ท้ายสุดของชีต
  // ชีตที่เคยมีคอลัมน์ว่างต่อท้ายจะได้ไม่เกิดช่องโหว่คั่นกลาง
  let end = 0;
  have.forEach((h, i) => { if (h) end = i + 1; });

  sheet.getRange(1, end + 1, 1, missing.length).setValues([missing]);
  Logger.log('เติมหัวคอลัมน์ให้ ' + name + ': ' + missing.join(', '));
}

// ── วันที่/เวลา (อ้างอิงเวลาไทยเสมอ) ────────────────────────

// วันนี้ตามเวลาไทย รูปแบบ YYYY-MM-DD
function todayTH() {
  return Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd');
}

// timestamp ปัจจุบันตามเวลาไทย รูปแบบ YYYY-MM-DD HH:mm:ss
// ใช้รูปแบบนี้แทน ISO เพราะเรียงลำดับด้วยการเทียบ string ได้ตรง
function nowTH() {
  return Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH:mm:ss');
}

// แปลงค่าจาก cell ให้เป็น string ที่ frontend ใช้ได้
// Google Sheets เก็บเวลาล้วนเป็น Date ของวันที่ 1899-12-30 ต้องแยกเคสนี้
function cellToValue(val) {
  if (val === null || val === undefined) return '';
  if (val instanceof Date) {
    const y = val.getFullYear();
    if (y === 1899) {
      // เป็นเวลาล้วน → HH:mm
      return Utilities.formatDate(val, TZ, 'HH:mm');
    }
    // มีทั้งวันและเวลา → คืนพร้อมเวลา, ถ้าเที่ยงคืนพอดีคืนแค่วันที่
    const hasTime = val.getHours() || val.getMinutes() || val.getSeconds();
    return Utilities.formatDate(val, TZ, hasTime ? 'yyyy-MM-dd HH:mm:ss' : 'yyyy-MM-dd');
  }
  return val;
}

// ── ซ่อมค่าที่ Google Sheets แปลงเป็นตัวเลขจนเลขศูนย์หน้าหาย ──
// เบอร์โทรไทยขึ้นต้นด้วยศูนย์เสมอ แต่ถ้าเขียนลงชีตโดยไม่ตั้งรูปแบบเป็นข้อความ
// ชีตจะมองว่าเป็นตัวเลขแล้วตัดศูนย์หน้าทิ้ง 0812345678 กลายเป็น 812345678
function isTextyField(header) {
  const h = String(header).toLowerCase();
  // เลขบัญชีธนาคารบางธนาคารขึ้นต้นด้วยศูนย์ ถ้าชีตแปลงเป็นตัวเลขจะหายเหมือนเบอร์โทร
  return h.indexOf('phone') >= 0 || h === 'taxid' || h === 'bankaccountno';
}

function fixTexty(header, value) {
  if (value === '' || value === null || value === undefined) return '';
  if (typeof value !== 'number') return value;

  let text = String(value);
  const key = String(header).toLowerCase();
  if (key === 'taxid') {
    while (text.length < 13) text = '0' + text;   // เลขผู้เสียภาษีมี 13 หลัก
    return text;
  }
  // เลขบัญชีเดาจำนวนศูนย์ที่หายไม่ได้ เพราะแต่ละธนาคารยาวไม่เท่ากัน
  // คืนค่าตามที่อ่านได้ แล้วให้ repairPhoneNumbers ตั้งรูปแบบคอลัมน์กันเสียซ้ำ
  if (key === 'bankaccountno') return text;
  return '0' + text;                              // เบอร์โทรไทยขึ้นต้นด้วยศูนย์
}

// ── สร้าง id ────────────────────────────────────────────────
function newId() {
  return Utilities.getUuid().split('-')[0].toUpperCase();
}

// ── อ่านทั้งชีตเป็น array ของ object ────────────────────────
// ── แคชภายในคำขอเดียว ───────────────────────────────────────
// หน้าภาพรวมเรียกฟังก์ชันของหลายหน้ามารวมกัน เพื่อให้ตัวเลขตรงกับ
// หน้าจริงเป๊ะ ๆ แทนที่จะคำนวณใหม่เองแล้วเสี่ยงให้สองที่ตอบไม่ตรงกัน
// แลกมาด้วยการอ่านชีตเดิมซ้ำหลายรอบในคำขอเดียว ซึ่งช้ามากบน Apps Script
//
// ภายในคำขอเดียวชีตเปลี่ยนเองไม่ได้ จึงจำผลไว้ได้อย่างปลอดภัย
// ขอแค่ล้างทิ้งทุกครั้งที่มีการเขียน ซึ่งทำไว้ใน insertRow/updateRow/deleteRow แล้ว
// แคชอยู่แค่ในหน่วยความจำของคำขอนี้ จบคำขอก็หายไปพร้อมกัน
var SHEET_CACHE = {};

function clearSheetCache(name) {
  if (name) delete SHEET_CACHE[name];
  else SHEET_CACHE = {};
}

function readAll(sheetName) {
  if (SHEET_CACHE[sheetName]) {
    // คืนสำเนาตื้น ๆ ของอาร์เรย์ กันคนเรียกไป sort ทับของเดิม
    // ตัวแถวยังเป็นก้อนเดียวกัน คนที่แก้ object จึงยังกระทบกัน
    // แต่โค้ดในโปรเจ็กต์นี้อ่านอย่างเดียว ไม่แก้แถวที่อ่านมา
    return SHEET_CACHE[sheetName].slice();
  }

  const rows = readSheetRows(sheetName);
  SHEET_CACHE[sheetName] = rows;
  return rows.slice();
}

function readSheetRows(sheetName) {
  const sheet = getSheet(sheetName);
  const lastRow = sheet.getLastRow();
  const lastCol = sheet.getLastColumn();
  if (lastRow < 2 || lastCol < 1) return [];

  const values  = sheet.getRange(1, 1, lastRow, lastCol).getValues();
  const headers = values[0].map(h => String(h).trim());

  return values.slice(1)
    .filter(row => row.some(c => c !== '' && c !== null))
    .map(row => {
      const obj = {};
      headers.forEach((h, i) => {
        const val = cellToValue(row[i]);
        obj[h] = isTextyField(h) ? fixTexty(h, val) : val;
      });
      return obj;
    });
}

// อ่านแถวเดียวตาม id
function readOne(sheetName, id) {
  return readAll(sheetName).find(r => String(r.id) === String(id)) || null;
}

// ── เขียนแถวใหม่ ────────────────────────────────────────────
// เขียนตามลำดับคอลัมน์ใน SCHEMA ไม่ใช่ตามลำดับ key ของ object
function insertRow(sheetName, obj) {
  const sheet   = getSheet(sheetName);
  const headers = SCHEMA[sheetName];
  if (!headers) throw new Error('ไม่มี schema ของชีต: ' + sheetName);

  const record = Object.assign({}, obj);
  if (!record.id) record.id = newId();
  if (headers.indexOf('createdAt') >= 0 && !record.createdAt) record.createdAt = nowTH();

  const row = headers.map(h => (record[h] === undefined || record[h] === null) ? '' : record[h]);
  sheet.appendRow(row);
  clearSheetCache(sheetName);

  // ตั้งรูปแบบเซลล์เบอร์โทรเป็นข้อความ กันชีตแปลงเป็นตัวเลขแล้วตัดศูนย์หน้า
  const last = sheet.getLastRow();
  headers.forEach((h, i) => {
    if (isTextyField(h)) sheet.getRange(last, i + 1).setNumberFormat('@');
  });

  return record;
}

// ── แก้ไขแถวตาม id ──────────────────────────────────────────
// เขียนทั้งแถวครั้งเดียวด้วย setValues() ไม่วนเขียนทีละ cell
// (เดิมวนทีละ cell = 20 คอลัมน์ก็ 20 request ช้ามาก)
function updateRow(sheetName, obj) {
  if (!obj || !obj.id) throw new Error('updateRow ต้องมี id');

  const sheet   = getSheet(sheetName);
  const headers = SCHEMA[sheetName];
  const lastRow = sheet.getLastRow();
  if (lastRow < 2) throw new Error('ไม่พบข้อมูลในชีต: ' + sheetName);

  const idCol = headers.indexOf('id') + 1;
  const ids   = sheet.getRange(2, idCol, lastRow - 1, 1).getValues();

  let rowIndex = -1;
  for (let i = 0; i < ids.length; i++) {
    if (String(ids[i][0]) === String(obj.id)) { rowIndex = i + 2; break; }
  }
  if (rowIndex === -1) throw new Error('ไม่พบข้อมูล id: ' + obj.id);

  // อ่านแถวเดิมมาก่อน แล้วทับเฉพาะ field ที่ส่งมา
  const current = sheet.getRange(rowIndex, 1, 1, headers.length).getValues()[0];
  const merged  = headers.map((h, i) => {
    if (h === 'updatedAt') return nowTH();
    return obj[h] !== undefined ? obj[h] : current[i];
  });

  headers.forEach((h, i) => {
    if (isTextyField(h)) sheet.getRange(rowIndex, i + 1).setNumberFormat('@');
  });

  sheet.getRange(rowIndex, 1, 1, headers.length).setValues([merged]);
  clearSheetCache(sheetName);
  return { success: true, id: obj.id };
}

// ── ลบแถวตาม id ─────────────────────────────────────────────
function deleteRow(sheetName, id) {
  const sheet   = getSheet(sheetName);
  const headers = SCHEMA[sheetName];
  const lastRow = sheet.getLastRow();
  if (lastRow < 2) return { success: false };

  const idCol = headers.indexOf('id') + 1;
  const ids   = sheet.getRange(2, idCol, lastRow - 1, 1).getValues();

  for (let i = 0; i < ids.length; i++) {
    if (String(ids[i][0]) === String(id)) {
      sheet.deleteRow(i + 2);
      clearSheetCache(sheetName);
      return { success: true };
    }
  }
  return { success: false, message: 'ไม่พบข้อมูล' };
}

// ── บันทึก audit log ────────────────────────────────────────
// บันทึกเฉพาะการกระทำที่เปลี่ยนแปลงข้อมูล ไม่บันทึกการอ่าน
// (ของเดิมบันทึกทุกครั้งที่อ่านรูป ทำให้ log บวมเป็นพันแถว)
function audit(userId, action, target, targetId) {
  try {
    insertRow(SHEET.AUDIT, {
      id: newId(), userId, action, target,
      targetId: String(targetId || ''), at: nowTH(),
    });
  } catch (e) {
    Logger.log('audit error: ' + e.message);
  }
}

// ── แปลง array เป็น map ตาม key เพื่อ join เร็ว ──────────────
function indexBy(rows, key) {
  const map = {};
  rows.forEach(r => { map[String(r[key])] = r; });
  return map;
}

// จัดกลุ่มหลายแถวตาม key
function groupBy(rows, key) {
  const map = {};
  rows.forEach(r => {
    const k = String(r[key]);
    if (!map[k]) map[k] = [];
    map[k].push(r);
  });
  return map;
}
