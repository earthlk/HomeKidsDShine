// ============================================================
// Homey Kids D Shine — test/serve.js
// เปิดเว็บทั้งระบบในเครื่องตัวเอง ไม่ต้องแตะ Apps Script
// ============================================================
//
//   node test/serve.js            แล้วเปิด http://localhost:8810
//   node test/serve.js 9000       เปลี่ยนพอร์ต
//
// เสิร์ฟไฟล์หน้าเว็บจากโฟลเดอร์โปรเจกต์ และรับ POST ด้วย route() ตัวจริง
// เข้าระบบด้วย admin@homeykids.com / Admin@1234 (ดูบัญชีอื่นใน test/seed.js)
//
// ข้อมูลอยู่ในหน่วยความจำ ปิดเซิร์ฟเวอร์แล้วหายหมด ตั้งใจให้เป็นแบบนั้น
// จะได้ทดลองกดลบกดแก้ได้โดยไม่ต้องกลัวพังของจริง
// ============================================================

const fs = require('fs');
const path = require('path');
const http = require('http');
const { boot } = require('./gasmock');

const PORT = Number(process.argv[2] || 8810);
const ROOT = path.join(__dirname, '..');

const g = boot({ withSetup: true });

const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',   '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon',
};

http.createServer((req, res) => {
  if (req.method === 'POST') {
    let raw = '';
    req.on('data', c => { raw += c; });
    req.on('end', () => {
      let out;
      try {
        out = g.api.route(JSON.parse(raw || '{}'));
      } catch (e) {
        out = { ok: false, message: e.message || 'ระบบขัดข้อง', code: 'SERVER_ERROR' };
        console.error('[err]', e.message, '\n', e.stack);
      }
      const body = Buffer.from(JSON.stringify(out), 'utf8');
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8',
                           'Content-Length': body.length });
      res.end(body);
    });
    return;
  }

  let p = decodeURIComponent(req.url.split('?')[0]);
  if (p === '/') p = '/index.html';
  const file = path.join(ROOT, p);
  if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
    res.writeHead(404); res.end('ไม่พบไฟล์'); return;
  }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'text/plain' });
  res.end(fs.readFileSync(file));
}).listen(PORT, '127.0.0.1', () => {
  console.log('เปิดที่ http://localhost:' + PORT);
  console.log('เข้าระบบ admin@homeykids.com / Admin@1234');
  console.log('js/config.js จะชี้ API มาที่นี่เองเมื่อเปิดจาก localhost');
});
