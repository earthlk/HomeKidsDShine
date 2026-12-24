// ============================================================
// Homey Kids D Shine — test/gasmock.js
// รันโค้ด Apps Script ตัวจริงใน Node
// ============================================================
//
// ไม่ได้เขียน mock เลียนแบบ handler แต่ละตัว แต่แทนเฉพาะของที่ Google ให้มา
// (SpreadsheetApp, Utilities, CacheService, ...) ด้วยของปลอมในหน่วยความจำ
// แล้วรันไฟล์ .gs ตัวจริงทับลงไป ชุดทดสอบจึงเห็นพฤติกรรมเดียวกับของจริง
// ถ้า mock เลียนแบบ logic เอง ชุดทดสอบจะทดสอบ mock ไม่ได้ทดสอบระบบ
//
// ต่อทุกไฟล์เป็นสคริปต์เดียวก่อนรัน ไม่รันทีละไฟล์
// เพราะ const/let อยู่ใน scope ของสคริปต์ ไม่ได้ไปเกาะ global object
// รันทีละไฟล์แล้ว SCHEMA ใน Config.gs จะมองไม่เห็นจากไฟล์อื่น
// ต่อก้อนเดียวจึงตรงกับของจริง เพราะ Apps Script รวมทุกไฟล์เป็นขอบเขตเดียวอยู่แล้ว
// — และนี่คือเหตุผลที่ชื่อฟังก์ชันซ้ำกันข้ามไฟล์ทำให้ทั้งโปรเจกต์พัง
// ============================================================

const fs = require('fs');
const path = require('path');
const vm = require('vm');
const crypto = require('crypto');

const ROOT = path.join(__dirname, '..');
const GS = path.join(ROOT, 'apps-script');

// ── ชีตในหน่วยความจำ ────────────────────────────────────────
class Range {
  constructor(sheet, r, c, nr, nc) { Object.assign(this, { sheet, r, c, nr, nc }); }
  getValues() {
    const out = [];
    for (let i = 0; i < this.nr; i++) {
      const row = this.sheet.rows[this.r - 1 + i] || [];
      const line = [];
      for (let j = 0; j < this.nc; j++) {
        const v = row[this.c - 1 + j];
        line.push(v === undefined ? '' : v);
      }
      out.push(line);
    }
    return out;
  }
  setValues(vals) {
    vals.forEach((line, i) => {
      const ri = this.r - 1 + i;
      if (!this.sheet.rows[ri]) this.sheet.rows[ri] = [];
      line.forEach((v, j) => { this.sheet.rows[ri][this.c - 1 + j] = v; });
    });
    return this;
  }
  setNumberFormat() { return this; }
  setFontWeight()   { return this; }
  setFontColor()    { return this; }
  setBackground()   { return this; }
}

class Sheet {
  constructor(name) { this.name = name; this.rows = []; }
  getName() { return this.name; }
  getLastRow() {
    let n = 0;
    this.rows.forEach((r, i) => {
      if (r && r.some(c => c !== '' && c !== null && c !== undefined)) n = i + 1;
    });
    return n;
  }
  getLastColumn() {
    let n = 0;
    this.rows.forEach(r => { if (r && r.length > n) n = r.length; });
    return n;
  }
  getMaxRows()    { return Math.max(1000, this.rows.length); }
  getMaxColumns() { return Math.max(26, this.getLastColumn()); }
  getRange(r, c, nr, nc) { return new Range(this, r, c, nr || 1, nc || 1); }
  appendRow(row)  { this.rows.push(row.slice()); return this; }
  deleteRow(i)    { this.rows.splice(i - 1, 1); return this; }
  deleteColumns() { return this; }
  setFrozenRows() { return this; }
}

class Book {
  constructor() { this.sheets = {}; }
  getSheetByName(n) { return this.sheets[n] || null; }
  insertSheet(n) { this.sheets[n] = new Sheet(n); return this.sheets[n]; }
  getId()   { return 'MEM'; }
  getUrl()  { return 'about:blank'; }
  getName() { return 'ชีตในหน่วยความจำ'; }
}

const pad = n => String(n).padStart(2, '0');

// ── ติดตั้งสภาพแวดล้อมแล้วโหลดโค้ดจริง ──────────────────────
// withSetup: โหลด Setup.gs ด้วย — ปกติไม่โหลด เพราะเป็นงานติดตั้งครั้งเดียว
//            ไม่เกี่ยวกับการเสิร์ฟ และ repairSheets() จะไปยุ่งกับชีตตัวอย่าง
function boot(opts) {
  const o = opts || {};
  const book = new Book();
  const mails = [];
  const ctx_drive = { n: 0, files: {}, folders: {} };

  const ctx = {
    console,
    SpreadsheetApp: { openById: () => book, create: () => book },
    Utilities: {
      formatDate(d, tz, fmt) {
        // ชุดทดสอบตรึงเวลาไว้ที่โซนไทยอยู่แล้ว ไม่ต้องแปลงโซนจริง
        const s = {
          'yyyy-MM-dd': `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`,
          'HH:mm': `${pad(d.getHours())}:${pad(d.getMinutes())}`,
        };
        if (s[fmt]) return s[fmt];
        return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ` +
               `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
      },
      getUuid: () => crypto.randomUUID(),
      // ไบต์ของ Apps Script เป็นเลขมีเครื่องหมาย (-128..127) ทำให้เหมือนของจริง
      // โค้ดที่ตรวจไบต์ต้องไม่ลืมแปลงด้วย & 255 ไม่งั้นผ่านในเทสแต่พังบนของจริง
      base64Decode: b64 => Array.from(Buffer.from(String(b64), 'base64'), b => (b << 24) >> 24),
      base64Encode: bytes => Buffer.from(bytes.map(b => b & 255)).toString('base64'),
      newBlob: (bytes, type, name) => ({
        getBytes: () => bytes, getContentType: () => type, getName: () => name,
      }),
      computeDigest: (alg, text) =>
        Array.from(crypto.createHash('sha256').update(String(text)).digest()),
      DigestAlgorithm: { SHA_256: 'SHA_256' },
      Charset: { UTF_8: 'UTF_8' },
    },
    CacheService: {
      getScriptCache: () => {
        if (!ctx.__cache) ctx.__cache = {};
        const m = ctx.__cache;
        return {
          get: k => (k in m ? m[k] : null),
          put: (k, v) => { m[k] = v; },
          remove: k => { delete m[k]; },
        };
      },
    },
    PropertiesService: {
      getScriptProperties: () => {
        if (!ctx.__props) ctx.__props = {};
        const m = ctx.__props;
        return {
          getProperty: k => (k in m ? m[k] : null),
          setProperty: (k, v) => { m[k] = v; },
          deleteProperty: k => { delete m[k]; },
          getProperties: () => Object.assign({}, m),
        };
      },
    },
    // Node รันทีละงานอยู่แล้ว ไม่มีอะไรให้ล็อกจริง
    // แต่โค้ดฝั่ง Apps Script เรียกใช้ ถ้าไม่มีของปลอมไว้จะพังตั้งแต่บรรทัดแรก
    // นับจำนวนครั้งไว้ด้วย เทสจะได้ยืนยันได้ว่าของที่ต้องล็อกถูกล็อกจริง
    LockService: {
      getScriptLock: () => ({
        waitLock:    () => { ctx.__locks = (ctx.__locks || 0) + 1; },
        releaseLock: () => {},
      }),
    },
    // ไดรฟ์ในหน่วยความจำ เก็บไบต์จริง เทสจึงตรวจได้ว่าไฟล์ถูกสร้างและถูกทิ้งขยะจริง
    // ไม่มีคำสั่งแชร์เลยโดยเจตนา โค้ดที่พยายามแชร์ไฟล์จะพังในเทสทันที
    DriveApp: (() => {
      const store = ctx_drive;
      const mkFile = (id) => ({
        getId: () => id,
        getBlob: () => ({ getBytes: () => store.files[id].bytes }),
        setTrashed: t => { store.files[id].trashed = !!t; return mkFile(id); },
      });
      const mkFolder = (id) => ({
        getId: () => id,
        getUrl: () => 'https://drive.test/' + id,
        createFile: blob => {
          const fid = 'file-' + (++store.n);
          store.files[fid] = { bytes: blob.getBytes(), name: blob.getName(), folder: id, trashed: false };
          return mkFile(fid);
        },
      });
      return {
        createFolder: name => {
          const id = 'folder-' + (++store.n);
          store.folders[id] = { name };
          return mkFolder(id);
        },
        getFolderById: id => {
          if (!store.folders[id]) throw new Error('ไม่พบโฟลเดอร์');
          return mkFolder(id);
        },
        getFileById: id => {
          if (!store.files[id]) throw new Error('ไม่พบไฟล์');
          return mkFile(id);
        },
      };
    })(),
    Logger: { log: (...a) => { if (process.env.GAS_LOG) console.error('[gas]', ...a); } },
    ContentService: {
      createTextOutput: t => ({ setMimeType: () => t }),
      MimeType: { JSON: 'JSON' },
    },
    MailApp: {
      sendEmail: m => { mails.push(m); },
      getRemainingDailyQuota: () => 100,
    },
    Session: {
      getActiveUser:    () => ({ getEmail: () => 'test@local' }),
      getEffectiveUser: () => ({ getEmail: () => process.env.GAS_USER || 'owner@gmail.com' }),
    },
  };
  // ของจริงเก็บ id ชีตไว้ใน Script Properties ไม่ได้อยู่ในโค้ด
  // ตั้งไว้ตั้งแต่ต้นให้เหมือนกัน ค่าเป็นอะไรก็ได้เพราะ openById ถูกแทนไว้แล้ว
  // และ session ก็อยู่ในก้อนเดียวกันนี้ ชุดทดสอบจึงอ่านได้จาก ctx.__props
  ctx.__props = { SPREADSHEET_ID: 'sheet-in-memory' };
  ctx.global = ctx;
  vm.createContext(ctx);

  const files = fs.readdirSync(GS)
    .filter(f => f.endsWith('.gs') && (o.withSetup || f !== 'Setup.gs'));
  // Config.gs ต้องมาก่อน เพราะไฟล์อื่นอ้าง SHEET/SCHEMA ตอนประกาศ const ระดับบนสุด
  files.sort((a, b) => (a === 'Config.gs' ? -1 : b === 'Config.gs' ? 1 : 0));

  const src = files
    .map(f => `//# ${f}\n` + fs.readFileSync(path.join(GS, f), 'utf8'))
    .join('\n;\n')
    + '\n;globalThis.__api = { route: route, SCHEMA: SCHEMA, ROUTES: ROUTES,'
    + '\n  readAll: readAll, SHEET: SHEET, todayTH: todayTH, nowTH: nowTH,'
    + '\n  getSheet: getSheet, expDueDate: expDueDate };'
    + '\n;["setupWizard","removeDefaultAdmin","repairSheets","checkFiles","issueInvite"]'
    + '\n  .forEach(function (n) {'
    + '\n    if (typeof globalThis[n] === "function") globalThis.__api[n] = globalThis[n];'
    + '\n    else { try { globalThis.__api[n] = eval(n); } catch (e) {} }'
    + '\n  });\n';

  vm.runInContext(src, ctx, { filename: 'bundle.gs' });
  const api = ctx.__api;

  // สร้างชีตตาม SCHEMA ตัวจริง ไม่ได้เขียนหัวตารางซ้ำไว้ในชุดทดสอบ
  // เพิ่มคอลัมน์ใน Config.gs แล้วชุดทดสอบเห็นเองทันที
  Object.keys(api.SCHEMA).forEach(name => {
    book.insertSheet(name).rows.push(api.SCHEMA[name].slice());
  });

  if (o.seed !== false) {
    const seed = o.seed || require('./seed').buildSeed(o.today);
    Object.keys(seed).forEach(name => {
      const headers = api.SCHEMA[name];
      if (!headers) throw new Error('ไม่รู้จักชีต ' + name);
      seed[name].forEach(obj => {
        book.sheets[name].appendRow(headers.map(h => (obj[h] === undefined ? '' : obj[h])));
      });
    });
  }

  // เรียก route() ตัวจริงเสมอ ไม่ลัดไปเรียก handler ตรง ๆ
  // การตรวจ token และการตรวจสิทธิ์ตาม role จึงทำงานเหมือนของจริงทุกประการ
  //
  // handler ที่ throw จะทะลุ route() ออกมา เพราะ doPost เป็นคนดักเอง
  // ตรงนี้จึงต้องดักแบบเดียวกับ doPost ไม่งั้นชุดทดสอบจะเห็นเป็น exception
  // ทั้งที่ของจริงผู้ใช้เห็นเป็นข้อความบอกเหตุผลตามปกติ
  const call = (action, payload, token) => {
    try {
      return api.route({ action, payload: payload || {}, token: token || null });
    } catch (e) {
      return { ok: false, message: e.message || 'ระบบขัดข้อง', code: 'SERVER_ERROR' };
    }
  };

  const login = (email, password) => {
    const r = api.route({ action: 'login', email,
      password: password || require('./seed').PASSWORD });
    if (!r.ok) throw new Error('ล็อกอินไม่ผ่าน ' + email + ': ' + r.message);
    return r.data.token;
  };

  return { api, book, mails, call, login, ctx, drive: ctx_drive };
}

module.exports = { boot, Book, Sheet };
