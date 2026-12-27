// ============================================================
// ข้อมูลตัวอย่าง + ตัวประกอบหน้าจอที่ใช้ร่วมกันทุก artboard
// ใช้ชุดเดียวกับที่ทดสอบหลังบ้านจริง
// ============================================================

const esc = s => String(s == null ? '' : s)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

// สีประจำตัวของแต่ละคน ใช้ตอนยังไม่มีรูป
// คิดจากชื่อ คนเดิมจะได้สีเดิมทุกหน้า ไม่กระโดดไปมา
const HUES = ['#A96246', '#6F8C5D', '#C9902F', '#C05A52', '#7A6AA0', '#4E8A8A'];
function hueOf(name) {
  let n = 0;
  for (let i = 0; i < name.length; i++) n = (n + name.charCodeAt(i)) % 997;
  return HUES[n % HUES.length];
}

// รูปคน — ตอนนี้เป็นตัวอักษรบนพื้นสี พอมีรูปจริงค่อยเปลี่ยน <span> เป็น <img>
// ขนาดส่งเป็นพิกเซล เพราะใช้ทั้งการ์ด 44 แถว 28 และบอร์ด 64
function face(name, size = 40, ring = '') {
  const ch = String(name).replace(/^น้อง|^ครู|^คุณ(พ่อ|แม่)?/, '').charAt(0) || '?';
  const c = hueOf(name);
  return `<span class="face${ring ? ' face--' + ring : ''}"
    style="--fs:${size}px;--fc:${c}" title="${esc(name)}">${esc(ch)}</span>`;
}

// แถบความคืบหน้า — ตอบคำถาม "ถึงไหนแล้ว" ได้โดยไม่ต้องเอาตัวเลขมาลบกันเอง
// done = สอนแล้ว booked = นัดไว้แล้วยังไม่ถึงวัน total = ที่ซื้อไว้
function bar(done, booked, total, tone) {
  const p = n => total > 0 ? Math.round((n / total) * 100) : 0;
  return `<span class="bar${tone ? ' bar--' + tone : ''}">
    <i class="bar__a" style="width:${p(done)}%"></i>
    <i class="bar__b" style="width:${p(booked)}%"></i>
  </span>`;
}

// ============================================================
const KIDS = [
  { n: 'น้องมะลิ', full: 'มะลิวัลย์ รุ่งเรือง', sex: 'ญ', age: '7 ปี 7 ด.', y: 7,
    par: 'สุดา รุ่งเรือง', tel: '084-567-8901', warn: 'แพ้นมวัว',
    courses: [
      { c: 'ว่ายน้ำเบื้องต้น', done: 8, booked: 3, total: 12, due: 1800 },
      { c: 'ยิมนาสติกพื้นฐาน', done: 0, booked: 0, total: 8, price: 0 },
    ] },
  { n: 'น้องปอ', full: 'ปวริศ ทองดี', sex: 'ช', age: '8 ปี 2 ด.', y: 8,
    par: 'วิทยา ทองดี', tel: '085-678-9012', warn: 'แพ้เพนนิซิลลิน',
    courses: [{ c: 'ว่ายน้ำเบื้องต้น', done: 8, booked: 3, total: 12, due: 0 }] },
  { n: 'น้องฟาง', full: 'ข้าวฟ่าง แสงทอง', sex: 'ญ', age: '6 ปี 10 ด.', y: 6,
    par: 'ณิชา แสงทอง', tel: '086-789-0123', warn: '',
    courses: [{ c: 'ยิมนาสติกพื้นฐาน', done: 5, booked: 2, total: 8, due: 2400 }] },
  { n: 'น้องพายุ', full: 'พายุ ใจงาม', sex: 'ช', age: '9 ปี 4 ด.', y: 9,
    par: 'กมล ใจงาม', tel: '088-901-2345', warn: 'หอบหืด · แพ้อาหารทะเล',
    courses: [{ c: 'ศิลปะบำบัด', done: 4, booked: 1, total: 10, price: 0 }] },
  { n: 'น้องกันต์', full: 'กันต์ รุ่งเรือง', sex: 'ช', age: '5 ปี 8 ด.', y: 5,
    par: 'สุดา รุ่งเรือง', tel: '084-567-8901', warn: '',
    courses: [{ c: 'เตรียมความพร้อม', done: 2, booked: 2, total: 16, due: 4800 }] },
  { n: 'น้องพิม', full: 'พิมพ์ลดา แสงทอง', sex: 'ญ', age: '10 ปี 0 ด.', y: 10,
    par: 'ณิชา แสงทอง', tel: '086-789-0123', warn: '', closed: true,
    courses: [{ c: 'ว่ายน้ำเบื้องต้น', done: 3, booked: 0, total: 12, due: 0, closed: true }] },
  { n: 'น้องเดช', full: 'ธีรเดช ทองดี', sex: 'ช', age: '4 ปี 4 ด.', y: 4,
    par: 'วิทยา ทองดี', tel: '085-678-9012', warn: '',
    courses: [{ c: 'เตรียมความพร้อม', done: 2, booked: 2, total: 16, due: 8000 }] },
];

const COURSES = [
  { c: 'ว่ายน้ำเบื้องต้น', cat: 'กีฬา', price: '7,200', total: 12, fee: 500,
    trainer: 'ครูแนน', sub: ['ครูมิ้นท์'] },
  { c: 'ยิมนาสติกพื้นฐาน', cat: 'กีฬา', price: '4,800', total: 8, fee: 600,
    trainer: 'ครูแนน', sub: [] },
  { c: 'ศิลปะบำบัด', cat: 'ศิลปะ', price: 'ยังไม่ตั้งราคา', total: 10, fee: 450,
    trainer: 'ครูบอล', sub: [] },
  { c: 'เตรียมความพร้อม', cat: 'พัฒนาการ', price: '9,600', total: 16, fee: 550,
    trainer: 'ครูบอล', sub: ['ครูแนน'] },
];

// รายจ่ายนอกเหนือจากค่าสอน ซึ่งตอนนี้ระบบยังไม่รู้จักเลย
const EXPENSES = [
  ['25 พ.ย. 69', 'ค่าเช่าสถานที่', 'ค่าเช่าเดือน พ.ย.', 'โอนเงิน', 'บจก.ที่ดินสุขุมวิท', 3000],
  ['18 พ.ย. 69', 'อุปกรณ์และสื่อ', 'ลูกบอลโยคะ 6 ลูก', 'เงินสด', 'ร้านกีฬาพระราม 4', 1800],
  ['08 พ.ย. 69', 'ค่าน้ำค่าไฟ', 'บิลเดือน ต.ค.', 'โอนเงิน', 'การไฟฟ้านครหลวง', 720],
  ['25 ต.ค. 69', 'ค่าเช่าสถานที่', 'ค่าเช่าเดือน ต.ค.', 'โอนเงิน', 'บจก.ที่ดินสุขุมวิท', 3000],
  ['12 ต.ค. 69', 'อุปกรณ์และสื่อ', 'สีไม้และกระดาษ', 'เงินสด', 'ร้านเครื่องเขียน', 1400],
  ['08 ต.ค. 69', 'ค่าน้ำค่าไฟ', 'บิลเดือน ก.ย.', 'โอนเงิน', 'การไฟฟ้านครหลวง', 680],
];

// รูปแบบการจ้างผู้สอน ให้เลือกได้ตามจริง ไม่ได้มีแบบเดียว
//
// สี่แบบแรกคิดจากคาบที่สอน ทำแล้วและใช้ได้จริง
// สามแบบหลังคิดจากรอบเดือนหรือจากเงินที่เก็บได้ ซึ่งเป็นคนละวิธีกับตอนนี้
// ที่เลือกคาบแล้วกดจ่าย จึงยังเลือกไม่ได้ และติดป้ายบอกไว้ว่าเพราะอะไร
const HIRE = [
  ['perClass', 'รายคาบ', 'จ่ายต่อคาบที่สอนจริง ไม่ขึ้นกับจำนวนเด็ก อัตรามาจากคอร์ส', '', ''],
  ['perHead', 'รายหัวเด็ก', 'อัตราต่อคน คูณจำนวนเด็กที่มาเรียนในคาบนั้น เด็กขาดไม่นับ', '', ''],
  ['base+head', 'รายคาบ บวกต่อหัว', 'ฐานต่อคาบจากคอร์ส แล้วบวกเพิ่มตั้งแต่เด็กคนที่กำหนด', '', ''],
  ['perHour', 'รายชั่วโมง', 'คูณจากเวลาจริงของคาบ เหมาะกับคอร์สที่ยาวไม่เท่ากัน', '', ''],
  ['salary', 'เงินเดือน',
   'คงที่ต่อเดือน ไม่ผูกกับจำนวนคาบ · ต้องมีรอบจ่ายรายเดือนก่อน ' +
   'ซึ่งคนละแบบกับตอนนี้ที่เลือกคาบแล้วจ่าย', 'ยังไม่ได้ทำ', 'off'],
  ['salary+', 'เงินเดือน บวกคาบส่วนเกิน',
   'ฐานเดือนครอบคลุมโควตา เกินแล้วคิดเพิ่มรายคาบ · รอรอบจ่ายรายเดือนเหมือนกัน',
   'ยังไม่ได้ทำ', 'off'],
  ['share', 'ส่วนแบ่งรายได้',
   'เปอร์เซ็นต์ของค่าคอร์สที่เก็บเงินได้จริง · ต้องผูกค่าสอนกับยอดที่รับเงินมาแล้ว ' +
   'ไม่ใช่กับคาบที่สอน คาบที่สอนไปแล้วแต่ยังไม่ได้เก็บเงินจะยังจ่ายไม่ได้',
   'ยังไม่ได้ทำ', 'off'],
];

const TRAINERS = [
  { n: 'ครูแนน', spec: 'ว่ายน้ำ ยิมนาสติก', done: 38, up: 9, today: 2, kids: 6, all: 54, month: 12, late: 7, owed: '4,600',
    bank: 'กสิกรไทย ····6789', acct: 'ใช้งานได้',
    teaches: ['ว่ายน้ำเบื้องต้น', 'ยิมนาสติกพื้นฐาน', 'เตรียมความพร้อม'] },
  { n: 'ครูบอล', spec: 'ศิลปะ พัฒนาการเด็ก', done: 21, up: 6, today: 2, kids: 4, all: 29, month: 8, late: 2, owed: '2,900',
    bank: '', acct: 'ใช้งานได้', teaches: ['ศิลปะบำบัด', 'เตรียมความพร้อม'] },
  { n: 'ครูมิ้นท์', spec: 'ว่ายน้ำ', done: 3, up: 0, today: 0, kids: 0, all: 4, month: 0, late: 1, owed: '0',
    bank: 'ไทยพาณิชย์ ····0123', acct: 'ยังไม่มีบัญชี', teaches: ['ว่ายน้ำเบื้องต้น'] },
];

const TODAY = [
  { t: '09:00–10:00', c: 'ว่ายน้ำเบื้องต้น', tr: 'ครูแนน',
    kids: ['น้องมะลิ', 'น้องปอ'], loc: 'สระว่ายน้ำ', st: 'ok', stt: 'เช็กแล้ว' },
  { t: '10:30–12:00', c: 'เตรียมความพร้อม', tr: 'ครูบอล',
    kids: ['น้องกันต์', 'น้องเดช'], loc: 'ห้องกิจกรรม', st: 'warn', stt: 'ยังไม่เช็ก' },
  { t: '13:00–13:45', c: 'ยิมนาสติกพื้นฐาน', tr: 'ครูแนน',
    kids: ['น้องฟาง'], loc: 'ห้องยิม', st: 'warn', stt: 'ยังไม่เช็ก' },
  { t: '15:30–16:30', c: 'ศิลปะบำบัด', tr: 'ครูบอล',
    kids: ['น้องพายุ'], loc: 'ห้องศิลปะ', st: 'warn', stt: 'ยังไม่เช็ก',
    alert: 'หอบหืด ต้องพักทุก 15 นาที' },
];

// ── ไอคอนเมนู ยกมาจาก ui.js ตัวจริง ────────────────────────
const ICO = {
  home: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 10l9-7 9 7v9a2 2 0 01-2 2H5a2 2 0 01-2-2z"/><path d="M9 21v-7h6v7"/></svg>',
  calendar: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/></svg>',
  note: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M5 3h9l5 5v13a1 1 0 01-1 1H5a1 1 0 01-1-1V4a1 1 0 011-1z"/><path d="M14 3v5h5M8 13h8M8 17h5"/></svg>',
  check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M9 4H6a2 2 0 00-2 2v13a2 2 0 002 2h12a2 2 0 002-2V6a2 2 0 00-2-2h-3"/><rect x="9" y="2.5" width="6" height="3.5" rx="1"/><path d="M8.5 13l2.4 2.4 4.6-4.8"/></svg>',
  people: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="9" cy="8" r="3.2"/><path d="M2.5 20a6.5 6.5 0 0113 0"/><path d="M16 5.5a3 3 0 010 5.6M17.5 20a6.4 6.4 0 00-2-4.6"/></svg>',
  whistle: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="6.5" r="3.4"/><path d="M2.5 20.5a6.5 6.5 0 0113 0"/><path d="M17 4.5h5M19.5 2v5"/><path d="M15.5 14.5h6a1 1 0 011 1v1.5a3.5 3.5 0 01-3.5 3.5h-1"/></svg>',
  book: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 4.5A2.5 2.5 0 016.5 2H20v18H6.5A2.5 2.5 0 004 22z"/><path d="M4 17.5A2.5 2.5 0 016.5 15H20"/></svg>',
  wallet: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><rect x="3" y="6" width="18" height="13" rx="2"/><path d="M3 10h18"/><circle cx="17" cy="14.5" r="1.2" fill="currentColor" stroke="none"/></svg>',
  payout: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7.5A1.5 1.5 0 014.5 6h10A1.5 1.5 0 0116 7.5v7A1.5 1.5 0 0114.5 16h-10A1.5 1.5 0 013 14.5z"/><circle cx="9.5" cy="11" r="2.1"/><path d="M19 11.5V5.5h-6M19 5.5l-4.5 4.5"/></svg>',
  expense: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M5 8h14l-1 12H6z"/><path d="M9 8V6a3 3 0 016 0v2"/></svg>',
  ledger: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 17v-3M12 17v-6M16 17v-4"/><path d="M8 7h8"/></svg>',
  gear: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.6 1.6 0 00.3 1.8l.1.1a2 2 0 11-2.8 2.8l-.1-.1a1.6 1.6 0 00-2.7 1.1v.2a2 2 0 11-4 0v-.1a1.6 1.6 0 00-2.7-1.2l-.1.1a2 2 0 11-2.8-2.8l.1-.1A1.6 1.6 0 003.6 15a2 2 0 110-4 1.6 1.6 0 001.1-2.7l-.1-.1a2 2 0 112.8-2.8l.1.1A1.6 1.6 0 0010.2 4a2 2 0 114 0 1.6 1.6 0 002.7 1.1l.1-.1a2 2 0 112.8 2.8l-.1.1a1.6 1.6 0 001.1 2.7 2 2 0 110 4z"/></svg>',
  menu: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M4 7h16"/><path d="M4 12h16"/><path d="M4 17h16"/></svg>',
  brand: '<svg viewBox="0 0 28 24" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"><path d="M2.6 14.6L14 4l11.4 10.6"/><g fill="currentColor" stroke="none"><rect x="10.5" y="11.2" width="3.1" height="3.1" rx="0.9"/><rect x="14.4" y="11.2" width="3.1" height="3.1" rx="0.9"/><rect x="10.5" y="15.1" width="3.1" height="3.1" rx="0.9"/><rect x="14.4" y="15.1" width="3.1" height="3.1" rx="0.9"/></g></svg>',
};

// ── เมนูของแต่ละสิทธิ์ ──────────────────────────────────────
const NAV = {
  admin: [
    ['home', 'ภาพรวม', 'home'], ['cal', 'ตารางนัด', 'calendar'],
    ['att', 'เช็กชื่อ', 'check', 3], ['act', 'บันทึกกิจกรรม', 'note'],
    ['kids', 'เด็กและผู้ปกครอง', 'people'], ['trainer', 'ผู้ฝึกสอน', 'whistle'],
    ['course', 'คอร์ส', 'book'], ['income', 'รับเงิน', 'wallet'],
    ['payout', 'จ่ายค่าสอน', 'payout'],
    ['ledger', 'การเงินและบัญชี', 'ledger'],
    ['set', 'ตั้งค่า', 'gear'],
  ],
  trainer: [
    ['home', 'ภาพรวม', 'home'], ['cal', 'ตารางสอน', 'calendar'],
    ['att', 'เช็กชื่อ', 'check', 1], ['act', 'บันทึกกิจกรรม', 'note'],
    ['course', 'คอร์ส', 'book'], ['payout', 'ค่าสอนของฉัน', 'wallet'],
  ],
  parent: [
    ['home', 'ภาพรวม', 'home'], ['cal', 'ตารางเรียน', 'calendar'],
    ['course', 'คอร์สของเรา', 'book'], ['act', 'บันทึกการเรียน', 'note'],
    ['kids', 'ข้อมูลบุตรหลาน', 'people'], ['income', 'ค่าเรียน', 'wallet'],
  ],
};

const WHO = {
  admin: ['ผู้ดูแลศูนย์', 'ผู้ดูแลระบบ'],
  trainer: ['ครูแนน', 'ผู้ฝึกสอน'],
  parent: ['คุณแม่สุดา', 'ผู้ปกครอง'],
};

// ── โครงแอป ────────────────────────────────────────────────
// desktop = แถบเมนูซ้าย · mobile = หัวบน + แท็บล่าง เหมือนของจริง
// หน้าที่เป็นแท็บหรือหน้าย่อยของหน้าการเงินและบัญชี ไฮไลต์เมนูการเงินไว้
const NAV_PARENT = { ledgerin: 'ledger', owed: 'ledger', tax: 'ledger', expense: 'ledger',
  acct: 'ledger', hire: 'ledger', expset: 'ledger', receiptset: 'ledger', expform: 'ledger' };

function shell(role, dev, pid, title, body) {
  pid = NAV_PARENT[pid] || pid;
  const items = NAV[role];
  const [name, label] = WHO[role];

  if (dev === 'm') {
    const extra = items.length > 4;
    let shown = extra ? items.slice(0, 3) : items;
    if (extra && !shown.some(i => i[0] === pid)) {
      const cur = items.find(i => i[0] === pid);
      if (cur) shown = shown.slice(0, 2).concat([cur]);
    }
    return `<div class="mshell">
      <header class="topbar">
        <div class="topbar__mark">${ICO.brand}</div>
        <h1 class="topbar__title">${esc(title)}</h1>
        <button class="topbar__account">${esc(name.charAt(0))}</button>
      </header>
      <main class="page">${body}</main>
      <nav class="tabbar">
        ${shown.map(i => `<button class="tabbar__item${i[0] === pid ? ' is-on' : ''}">
          ${ICO[i[2]]}<span>${esc(i[1])}</span>
          ${i[3] ? `<span class="navlink__n">${i[3]}</span>` : ''}</button>`).join('')}
        ${extra ? `<button class="tabbar__item">${ICO.menu}<span>เพิ่มเติม</span></button>` : ''}
      </nav>
    </div>`;
  }

  return `<div class="shell">
    <aside class="rail">
      <div class="rail__brand">
        <div class="rail__mark">${ICO.brand}</div>
        <div><div class="rail__name">Homey Kids D<span class="rail__shine">Shine</span></div>
          <div class="rail__role">ศูนย์ฝึกเด็กเล็ก</div></div>
      </div>
      <nav class="rail__nav">
        ${items.map(i => `<button class="navlink${i[0] === pid ? ' is-on' : ''}">
          ${ICO[i[2]]}<span>${esc(i[1])}</span>
          ${i[3] ? `<span class="navlink__n">${i[3]}</span>` : ''}</button>`).join('')}
      </nav>
    </aside>
    <div class="main">
      <!-- ชื่อ วันที่ และปุ่มบัญชี อยู่มุมขวาบนด้วยกัน เพราะตอบคำถามเดียวกันว่า
           ตอนนี้ใครใช้อยู่ วันที่เท่าไร เดิมปุ่มบัญชีอยู่ท้ายแถบซ้าย คนละมุมกับวันที่ -->
      <header class="topbar">
        <h1 class="topbar__title">${esc(title)}</h1>
        <span class="topbar__date">26 พฤศจิกายน 2569</span>
        <button class="topbar__account">
          <span class="topbar__av">${esc(name.charAt(0))}</span>
          <span class="topbar__who">${esc(name)}<small>${esc(label)}</small></span>
        </button>
      </header>
      <main class="page">${body}</main>
    </div>
  </div>`;
}
