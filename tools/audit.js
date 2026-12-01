// ตรวจโปรเจ็กต์ก่อนวางไฟล์ขึ้น Apps Script และ GitHub
// เน้นเรื่องที่ทำให้พังทั้งระบบ และเรื่องที่ทำซ้ำกับของที่มีอยู่แล้ว
const fs = require('fs');
const path = require('path');

const ROOT = process.argv[2] || '/home/claude/homekidsdshine';
const GS   = path.join(ROOT, 'apps-script');
const JS   = path.join(ROOT, 'js');

let fail = 0, warn = 0;
const bad  = (m) => { fail++; console.log('  ✗ ' + m); };
const note = (m) => { warn++; console.log('  ! ' + m); };
const head = (m) => console.log('\n── ' + m);

const gsFiles = fs.readdirSync(GS).filter(f => f.endsWith('.gs'));
const jsFiles = fs.readdirSync(JS).filter(f => f.endsWith('.js'));
const read = (d, f) => fs.readFileSync(path.join(d, f), 'utf8');
const gsSrc = {}; gsFiles.forEach(f => gsSrc[f] = read(GS, f));
const jsSrc = {}; jsFiles.forEach(f => jsSrc[f] = read(JS, f));
// ตัดคอมเมนต์ออกก่อนตรวจ ไม่งั้นชื่อที่เขียนอธิบายไว้ในคอมเมนต์
// จะถูกนับว่าเป็นการเรียกใช้ฟังก์ชันที่ไม่มีอยู่
const strip = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
const gsCode = {}; gsFiles.forEach(f => gsCode[f] = strip(gsSrc[f]));
const jsCode = {}; jsFiles.forEach(f => jsCode[f] = strip(jsSrc[f]));
const allGs = Object.values(gsCode).join('\n');
const allJs = Object.values(jsCode).join('\n');

// ── 1. ชื่อซ้ำข้ามไฟล์ .gs — พังทั้งโปรเจ็กต์ ────────────────
head('1. ชื่อซ้ำข้ามไฟล์ .gs (Apps Script รวมทุกไฟล์เป็น scope เดียว)');
const owner = {};
const dupFn = [];
gsFiles.forEach(f => {
  const re = /^(?:function\s+([A-Za-z_$][\w$]*)|(?:const|let|var)\s+([A-Za-z_$][\w$]*))/gm;
  let m;
  while ((m = re.exec(gsSrc[f]))) {
    const name = m[1] || m[2];
    if (owner[name] && owner[name] !== f) dupFn.push(`${name} อยู่ทั้ง ${owner[name]} และ ${f}`);
    else owner[name] = f;
  }
});
dupFn.length ? dupFn.forEach(bad) : console.log('  ✓ ไม่ซ้ำ');

// ── 2. syntax ทุกไฟล์ ───────────────────────────────────────
head('2. syntax');
[[GS, gsFiles, gsSrc], [JS, jsFiles, jsSrc]].forEach(([dir, files, src]) => {
  files.forEach(f => {
    try { new Function(src[f]); } catch (e) { bad(`${f}: ${e.message}`); }
  });
});
console.log('  ✓ ตรวจ ' + (gsFiles.length + jsFiles.length) + ' ไฟล์');

// ── 3. route ชี้ไปฟังก์ชันที่ไม่มี ──────────────────────────
head('3. route ใน Main.gs ชี้ไปฟังก์ชันที่มีจริงหรือไม่');
const routeRe = /^\s{2}([A-Za-z]\w*):\s*\{[^}]*?fn:\s*\([^)]*\)\s*=>\s*([A-Za-z_$][\w$]*)\(/gm;
const routes = {};
let r;
while ((r = routeRe.exec(gsSrc['Main.gs']))) routes[r[1]] = r[2];
const gsDefined = new Set(Object.keys(owner));
let miss = 0;
Object.entries(routes).forEach(([act, fn]) => {
  if (!gsDefined.has(fn)) { bad(`route ${act} เรียก ${fn}() ที่ไม่มีอยู่`); miss++; }
});
console.log(`  ✓ ${Object.keys(routes).length} route, ขาด ${miss}`);

// ── 4. action ที่หน้าเว็บเรียก แต่ไม่มี route ───────────────
head('4. action ที่หน้าเว็บเรียก แต่ไม่มี route รองรับ');
// อ่านอาร์กิวเมนต์ตัวแรกทั้งก้อน แล้วค่อยดึงชื่อที่อยู่ในเครื่องหมายคำพูดออกมา
// ไม่ได้จับแค่ API.call('ชื่อ' ตรง ๆ เพราะชื่อ action อยู่หลังเงื่อนไขก็ได้
//   API.call(kind === 'child' ? 'removeChild' : 'removeParent', { id })
// ของเดิมมองแบบนั้นไม่เห็น แล้วไปรายงานว่าสอง route นั้นไม่มีใครเรียก
// ทั้งที่ปุ่มลบในหน้าเด็กและผู้ปกครองเรียกอยู่ — ตัวตรวจที่โกหกอันตรายกว่าไม่มี
const called = new Set();
const dynamic = [];
const callRe = /API\.(?:call|cached|clearCache)\(/g;
let c;
while ((c = callRe.exec(allJs))) {
  let i = c.index + c[0].length, depth = 0, arg = '';
  for (; i < allJs.length; i++) {
    const ch = allJs[i];
    if ('([{'.includes(ch)) depth++;
    else if (')]}'.includes(ch)) { if (!depth) break; depth--; }
    else if (ch === ',' && !depth) break;
    arg += ch;
  }
  // ตัดตามเครื่องหมายของ ternary แล้วเอาเฉพาะชิ้นที่เป็นสตริงล้วน ๆ
  // จะได้ไม่เก็บ 'child' ที่อยู่ในเงื่อนไข kind === 'child' มาเป็นชื่อ action
  const names = arg.split(/[?:]/).map(s => s.trim())
    .filter(s => /^['"][A-Za-z]\w*['"]$/.test(s))
    .map(s => s.slice(1, -1));
  if (names.length) names.forEach(n => called.add(n));
  else if (arg.trim()) dynamic.push(arg.trim().slice(0, 40));
  // ไม่มีอาร์กิวเมนต์เลยคือ API.clearCache() ล้างทั้งก้อน ไม่ใช่ชื่อ action
}
const noRoute = [...called].filter(a => !routes[a] && a !== 'login');
noRoute.length ? noRoute.forEach(a => bad(`หน้าเว็บเรียก ${a} แต่ไม่มี route`))
               : console.log(`  ✓ ${called.size} action มี route ครบ`);
// เรียกด้วยตัวแปรล้วน ตรวจไม่ได้ว่าชื่อถูกหรือเปล่า ต้องบอกให้รู้
// ไม่งั้นมันจะผ่านเงียบ ๆ แล้วเข้าใจว่าตรวจครบแล้ว
dynamic.forEach(a => note(`API.call(${a}…) ชื่อ action มาจากตัวแปร ตรวจให้ไม่ได้`));

// ── 5. route ที่ไม่มีใครเรียก ───────────────────────────────
head('5. route ที่ไม่มีหน้าไหนเรียกใช้');
const unused = Object.keys(routes).filter(a => !called.has(a));
unused.length ? note('ไม่มีใครเรียก: ' + unused.join(', ')) : console.log('  ✓ ถูกใช้ครบ');

// ── 6. index.html กับไฟล์ js จริง ──────────────────────────
head('6. script tag ใน index.html ตรงกับไฟล์ js จริง');
const html = read(ROOT, 'index.html');
// ยอมให้มี ?v=... ต่อท้าย เพราะ workflow ติดรหัสเวอร์ชันให้กันเบราว์เซอร์ใช้ของเก่า
const tags = [...html.matchAll(/src="js\/([\w.-]+\.js)(?:\?[^"]*)?"/g)].map(m => m[1]);
tags.filter(t => !jsFiles.includes(t)).forEach(t => bad(`index.html โหลด js/${t} ที่ไม่มีไฟล์`));
jsFiles.filter(f => !tags.includes(f)).forEach(f => bad(`js/${f} มีไฟล์แต่ไม่ถูกโหลดใน index.html`));
console.log(`  ✓ ${tags.length} script tag`);

// ── 7. โมดูลฝั่งหน้าเว็บที่อ้างถึงแต่ไม่มี ──────────────────
// ต้องกันชื่อที่เป็น property ของ object อื่น เช่น CONFIG.GAS_URL
// และ const ที่ประกาศอยู่ข้างในฟังก์ชัน ไม่ใช่ระดับบนสุด
head('7. โมดูลฝั่งหน้าเว็บที่อ้างถึงแต่ไม่ได้ประกาศ');
const jsTop = new Set();
const jsLocal = new Set();
Object.values(jsSrc).forEach(s => {
  let m;
  const top = /^(?:const|let|var)\s+([A-Za-z_$][\w$]*)/gm;
  while ((m = top.exec(s))) jsTop.add(m[1]);
  const loc = /(?:const|let|var)\s+([A-Za-z_$][\w$]*)/g;
  while ((m = loc.exec(s))) jsLocal.add(m[1]);
  // property ของ object literal และของที่อ่านผ่านจุด
  const prop = /[.\w]\.([A-Za-z_$][\w$]*)/g;
  while ((m = prop.exec(s))) jsLocal.add(m[1]);
  const key = /^\s*([A-Za-z_$][\w$]*)\s*:/gm;
  while ((m = key.exec(s))) jsLocal.add(m[1]);
});
const builtin = new Set(['Math','Date','JSON','Object','Array','String','Number',
  'Boolean','Promise','Error','Set','Map','RegExp','Intl','URL','FormData',
  'FileReader','Image','Blob','App']);
const refs = new Set();
Object.values(jsSrc).forEach(s => {
  const re = /(?:^|[^.\w$])([A-Z][\w$]*)\.[a-zA-Z]/gm;
  let m; while ((m = re.exec(s))) refs.add(m[1]);
});
const ghost = [...refs].filter(x =>
  !jsTop.has(x) && !jsLocal.has(x) && !builtin.has(x));
ghost.length ? ghost.forEach(g => bad(`อ้างถึง ${g}.* แต่ไม่มีที่ไหนประกาศ`))
             : console.log('  ✓ โมดูลระดับบนสุด: ' +
                 [...jsTop].filter(x => /^[A-Z]/.test(x)).sort().join(' '));

// ── 8. ฟังก์ชัน .gs ที่ถูกเรียกแต่ไม่มี ────────────────────
// นับ const/let แบบ arrow ที่อยู่ข้างในฟังก์ชันด้วย ไม่ใช่แค่ระดับบนสุด
head('8. ฟังก์ชันใน .gs ที่ถูกเรียกแต่ไม่ได้ประกาศ');
const gsLocal = new Set(gsDefined);
let gm;
const locRe = /(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=/g;
while ((gm = locRe.exec(allGs))) gsLocal.add(gm[1]);
[/function\s+[\w$]*\s*\(([^)]*)\)/g, /\(([^)]*)\)\s*=>/g].forEach(re => {
  while ((gm = re.exec(allGs))) {
    gm[1].split(',').forEach(a => { const t = a.trim(); if (t) gsLocal.add(t); });
  }
});
// arrow ที่มีพารามิเตอร์ตัวเดียวไม่ต้องมีวงเล็บ
const oneRe = /([A-Za-z_$][\w$]*)\s*=>/g;
while ((gm = oneRe.exec(allGs))) gsLocal.add(gm[1]);
const gsCalls = new Set();
const callRe2 = /(?:^|[^\w.$\n])\s*([a-z_$][\w$]*)\s*\(/gm;
let g2;
const noDot = allGs.replace(/\.\s*[a-zA-Z_$][\w$]*\s*\(/g, '(')   // ตัด .method( ออก
                   .replace(/\n\s*\./g, '.');                      // chain ขึ้นบรรทัดใหม่
while ((g2 = callRe2.exec(noDot))) gsCalls.add(g2[1]);
const kw = new Set(['if','for','while','switch','return','catch','function','typeof',
  'eval','isNaN','parseInt','parseFloat','encodeURIComponent','decodeURIComponent',
  'require','new','delete','void','do','throw']);
const gsGhost = [...gsCalls].filter(n => !gsLocal.has(n) && !kw.has(n));
gsGhost.length ? gsGhost.forEach(n => bad(`เรียก ${n}() แต่ไม่มีใครประกาศไว้`))
               : console.log('  ✓ ครบ');

// ── 9. checkFiles NEED ตรงกับไฟล์จริง ──────────────────────
head('9. checkFiles() ใน Setup.gs ตรงกับไฟล์จริง');
const needRe = /'([\w.]+\.gs)':\s*'([A-Za-z]\w*)'/g;
const need = {};
let n2;
while ((n2 = needRe.exec(gsSrc['Setup.gs']))) need[n2[1]] = n2[2];
Object.entries(need).forEach(([f, fn]) => {
  if (!gsFiles.includes(f)) bad(`checkFiles อ้างไฟล์ ${f} ที่ไม่มี`);
  else if (!gsDefined.has(fn)) bad(`checkFiles เช็ก ${fn}() ของ ${f} ที่ไม่มีอยู่`);
});
gsFiles.filter(f => !need[f] && f !== 'Setup.gs').forEach(f =>
  note(`${f} ไม่อยู่ในรายการ checkFiles — จะไม่ถูกเตือนถ้าลืมวาง`));
console.log(`  ✓ ${Object.keys(need).length} ไฟล์ในรายการ จากทั้งหมด ${gsFiles.length}`);

// ── 10. ของที่ลบไปแล้วแต่ยังมีคนอ้าง ───────────────────────
head('10. ของที่เลิกใช้แล้วแต่ยังมีการอ้างถึง');
const dead = ['OLD_SPREADSHEET_ID', 'migrateFromOldSheet', 'createAdminUser',
              'js/finance.js', 'resetPassword'];
dead.forEach(d => {
  const hits = [];
  Object.entries({ ...gsSrc, ...jsSrc, 'index.html': html }).forEach(([f, s]) => {
    if (s.includes(d)) hits.push(f);
  });
  if (hits.length) note(`${d} ยังโผล่ใน ${hits.join(', ')}`);
});

// ── 11. คลาส CSS ที่หน้าเว็บใช้แต่ไม่มีใน css ──────────────
head('11. คลาส CSS ที่หน้าเว็บใช้แต่ไม่มีใน app.css');
const css = read(path.join(ROOT, 'css'), 'app.css') +
            read(path.join(ROOT, 'css'), 'tokens.css');
// ต้องเป็น selector จริง คือตามด้วย { , : หรือเว้นวรรคแล้วปีกกา
// ไม่ใช่แค่ชื่อโผล่ที่ไหนก็ได้ในไฟล์ ไม่งั้นคลาสที่ไม่เคยมีสไตล์จะหลุดรอด
// เพราะไปตรงกับชื่อที่เป็นส่วนหนึ่งของคลาสอื่น เช่น fieldrow กับ fieldrow__k
const defined = new Set(
  [...css.matchAll(/\.([a-zA-Z][\w-]*)\s*(?=[{,:.\s>+~])/g)].map(m => m[1]));
const used = new Set();
[...allJs.matchAll(/class="([^"${}]+)"/g)].forEach(m =>
  m[1].split(/\s+/).filter(Boolean).forEach(x => used.add(x)));
const noCss = [...used].filter(x => !defined.has(x));
noCss.length ? noCss.forEach(x => note(`.${x} ถูกใช้แต่ไม่มีใน css`))
             : console.log('  ✓ มีครบ');

// ── 12. คีย์ซ้ำใน object เดียวกัน ─────────────────────────
// ต้องดูทีละ object ไม่ใช่ทั้งไฟล์ ไม่งั้น App.start กับ Sync.start จะถูกนับว่าซ้ำ
head('12. เมธอดชื่อซ้ำใน object เดียวกัน (ตัวหลังทับตัวแรกเงียบ ๆ)');
let dupKey = 0;
Object.entries(jsSrc).forEach(([f, src]) => {
  const lines = src.split('\n');
  let cur = null, seen = {};
  lines.forEach((ln, i) => {
    const open = ln.match(/^(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=\s*\{/);
    if (open) { cur = open[1]; seen = {}; return; }
    if (/^\};?/.test(ln)) { cur = null; return; }
    if (!cur) return;
    const k = ln.match(/^  ([a-zA-Z_$][\w$]*)\s*[:(]/);
    if (!k) return;
    if (seen[k[1]]) { bad(`${f}: ${cur}.${k[1]} ประกาศซ้ำ (บรรทัด ${seen[k[1]]} และ ${i + 1})`); dupKey++; }
    else seen[k[1]] = i + 1;
  });
});
if (!dupKey) console.log('  ✓ ไม่ซ้ำ');

// ── 13. SHEET ตรงกับ SCHEMA ────────────────────────────────
head('13. ทุกชีตใน SHEET มี SCHEMA และทุก SCHEMA มีชีต');
const blockOf = (src, name) => {
  const i = src.indexOf('const ' + name + ' =');
  if (i < 0) return '';
  let d = 0, j = src.indexOf('{', i);
  for (let k = j; k < src.length; k++) {
    if (src[k] === '{') d++;
    else if (src[k] === '}') { d--; if (!d) return src.slice(j, k + 1); }
  }
  return '';
};
const shBlock = blockOf(gsSrc['Config.gs'], 'SHEET');
const scBlock = blockOf(gsSrc['Config.gs'], 'SCHEMA');
const sheetNames = [...shBlock.matchAll(/:\s*'([^']+)'/g)].map(m => m[1]);
// SCHEMA ใช้คีย์แบบ [SHEET.USERS] ต้องย้อนกลับไปหาชื่อชีตจาก SHEET ก่อน
const shMap = {};
[...shBlock.matchAll(/([A-Z_]+):\s*'([^']+)'/g)].forEach(m => shMap[m[1]] = m[2]);
const schemaKeys = [...scBlock.matchAll(/^\s{2}\[SHEET\.([A-Z_]+)\]:\s*\[/gm)]
  .map(m => shMap[m[1]])
  .concat([...scBlock.matchAll(/^\s{2}([A-Za-z][\w]*):\s*\[/gm)].map(m => m[1]))
  .filter(Boolean);
sheetNames.filter(n => !schemaKeys.includes(n))
  .forEach(n => bad(`ชีต ${n} ไม่มี SCHEMA`));
schemaKeys.filter(n => !sheetNames.includes(n))
  .forEach(n => note(`SCHEMA ${n} ไม่มีใน SHEET`));
console.log(`  ✓ ${sheetNames.length} ชีต / ${schemaKeys.length} schema`);

// ── 14. ไอคอนที่เมนูอ้างถึงมีอยู่จริงใน ICON ───────────────
// ไอคอนที่หายไปไม่ทำให้อะไรพัง มันแค่พิมพ์คำว่า undefined ลงบนเมนู
// ซึ่งไม่มี error ให้ใครเห็นและหลุดขึ้น production ได้สบาย ๆ
head('14. ไอคอนที่เมนูอ้างถึงมีอยู่จริงใน ICON');
const iconKeys = [...(jsCode['ui.js'] || '').matchAll(/^\s{2}([a-zA-Z][\w]*):\s*'<svg/gm)]
  .map(m => m[1]);
const usedIcons = [...(jsCode['app.js'] || '').matchAll(/icon:\s*'([^']+)'/g)].map(m => m[1]);
[...new Set(usedIcons)].filter(n => !iconKeys.includes(n))
  .forEach(n => bad(`เมนูใช้ไอคอน ${n} แต่ไม่มีใน ICON`));
console.log(`  ✓ ไอคอน ${iconKeys.length} อัน · เมนูใช้ ${new Set(usedIcons).size} อัน`);

console.log(`\n════════════════════════════\nร้ายแรง ${fail} · ควรดู ${warn}\n════════════════════════════`);

// ออกด้วยรหัสไม่เป็นศูนย์เมื่อเจอของร้ายแรง เพื่อให้ GitHub Actions หยุด deploy ให้เอง
// "ควรดู" ไม่หยุด เพราะบางข้อเป็นเรื่องที่ตั้งใจให้เป็นแบบนั้น
if (fail) process.exit(1);
