// ============================================================
// Homey Kids D Shine — tools/stamp.js
// ติดรหัสเวอร์ชันท้ายชื่อไฟล์ css/js ใน index.html
// ============================================================
//
//   node tools/stamp.js <รหัส>
//
// GitHub Pages บอกเบราว์เซอร์ให้เก็บไฟล์ไว้ใช้ซ้ำได้ 10 นาที
// ช่วงนั้นถ้าเราอัปเดตเว็บ คนที่เคยเปิดแล้วจะได้ index.html ตัวใหม่
// แต่ยังใช้ app.js ตัวเก่าที่ค้างในเครื่อง — หน้าเว็บใหม่คุยกับโค้ดเก่า
// อาการจะเป็นปุ่มกดไม่ติดหรือหน้าว่าง โดยไม่มี error ให้ใครเห็น
//
// ติดรหัสท้ายชื่อไฟล์แล้วเบราว์เซอร์จะถือว่าเป็นคนละไฟล์ จึงโหลดใหม่ทันที
// ============================================================

const fs = require('fs');
const path = require('path');

const ver = (process.argv[2] || '').trim();
if (!ver) {
  console.error('ต้องส่งรหัสเวอร์ชันมาด้วย เช่น  node tools/stamp.js a1b2c3d');
  process.exit(1);
}

const file = path.join(__dirname, '..', 'index.html');
const before = fs.readFileSync(file, 'utf8');

// แตะเฉพาะไฟล์ในโปรเจกต์เรา ไฟล์จากที่อื่น (ฟอนต์ Google) ปล่อยไว้
// เพราะเขาจัดการเวอร์ชันของเขาเองอยู่แล้ว และเราไปยุ่งไม่ได้
const after = before.replace(
  /((?:src|href)=")((?:js|css)\/[A-Za-z0-9._-]+\.(?:js|css))(?:\?v=[^"]*)?(")/g,
  (_, head, p, tail) => head + p + '?v=' + ver + tail
);

if (after === before) {
  console.log('ไม่มีอะไรต้องเปลี่ยน');
  process.exit(0);
}

fs.writeFileSync(file, after);
const n = (after.match(/\?v=/g) || []).length;
console.log('ติดรหัส ' + ver + ' ให้ ' + n + ' ไฟล์แล้ว');
