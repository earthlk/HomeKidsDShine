// ============================================================
// หน้าจอแต่ละหน้า แยกตามสิทธิ์
// หลักที่ใช้ตัดสินว่าอะไรเป็นการ์ดอะไรเป็นแถว
//   การ์ด + รูป + แถบความคืบหน้า → หน้าที่ใช้ "ดูคน" และ "ดูว่าถึงไหนแล้ว"
//   แถว                          → หน้าที่ใช้ "เคลียร์งานค้าง" ซึ่งต้องเห็นเยอะ ๆ
// ============================================================

// ── การ์ดเด็ก ───────────────────────────────────────────────
// รูปอยู่ซ้าย ชื่อกับอายุอยู่ขวาของรูป
// ใต้ลงมาเป็นคอร์สที่เรียนอยู่ หนึ่งคอร์สหนึ่งแถบ
// ผู้ปกครองอยู่ล่างสุดเพราะใช้ตอนจะโทร ไม่ใช่ตอนกวาดตาหา
function kidCard(k, opt) {
  opt = opt || {};
  const money = k.courses.reduce((n, c) => n + (c.due || 0), 0);
  const noPrice = k.courses.some(c => c.price === 0);

  return `<article class="kcard${k.closed ? ' is-closed' : ''}">
    <div class="kcard__top">
      ${face(k.n, 44)}
      <div class="kcard__id">
        <b>${esc(k.n)}</b>
        <small>${esc(k.full)}</small>
        <small>${k.sex === 'ญ' ? 'หญิง' : 'ชาย'} · ${esc(k.age)}</small>
      </div>
      ${k.warn ? `<span class="kcard__warn" title="${esc(k.warn)}">!</span>` : ''}
    </div>

    <div class="kcard__courses">
      ${k.courses.map(c => {
        const left = c.total - c.done - c.booked;
        return `<div class="prog">
          <div class="prog__h"><span>${esc(c.c)}</span>
            <b class="${left <= 1 && !c.closed ? 'is-low' : ''}">${
              c.closed ? 'ปิดรายการ' : left <= 0 ? 'ครบแล้ว' : 'เหลือ ' + left + ' คาบ'}</b></div>
          ${bar(c.done, c.done + c.booked, c.total, c.closed ? 'off' : '')}
          <div class="prog__f">สอนแล้ว ${c.done} · นัดไว้ ${c.booked} · ทั้งหมด ${c.total}</div>
        </div>`;
      }).join('')}
    </div>

    <div class="kcard__foot">
      <span>${esc(k.par)} · ${esc(k.tel)}</span>
      ${noPrice ? '<span class="pchip pchip--alert">ยังไม่ตั้งราคา</span>'
        : money ? `<span class="pchip pchip--warn">ค้าง ${money.toLocaleString()}</span>`
        : '<span class="pchip pchip--ok">ชำระครบ</span>'}
    </div>
  </article>`;
}

// ── การ์ดคอร์ส มองจากฝั่งคอร์ส ──────────────────────────────
// หนึ่งคอร์สมีเด็กกี่คน และแต่ละคนไปถึงไหนแล้ว
function courseCard(co) {
  const kids = KIDS.filter(k => k.courses.some(c => c.c === co.c));
  const act = kids.filter(k => !k.courses.find(c => c.c === co.c).closed);
  const sum = kids.reduce((a, k) => {
    const c = k.courses.find(x => x.c === co.c);
    return { d: a.d + c.done, b: a.b + c.done + c.booked, t: a.t + c.total };
  }, { d: 0, b: 0, t: 0 });

  return `<article class="kcard">
    <div class="kcard__top kcard__top--course">
      <div class="kcard__id">
        <b>${esc(co.c)}</b>
        <small>${esc(co.cat)} · ${co.total} คาบ · ${esc(co.price)}${
          co.price === 'ยังไม่ตั้งราคา' ? '' : ' บาท'}</small>
      </div>
      <span class="pchip">${act.length} คนกำลังเรียน</span>
    </div>

    <div class="kcard__who">
      <span class="kcard__wk">ผู้สอนประจำ</span>
      ${face(co.trainer, 24)}<b>${esc(co.trainer)}</b>
      ${co.sub.length ? `<span class="kcard__sub">สอนแทน ${
        co.sub.map(n => face(n, 20)).join('')}</span>` : ''}
      <button class="irow__act kcard__chg">เปลี่ยน</button>
    </div>

    <div class="kcard__faces">${kids.map(k => face(k.n, 28)).join('')}</div>

    <div class="prog prog--sum">
      <div class="prog__h"><span>ความคืบหน้ารวม</span>
        <b>${sum.t ? Math.round(sum.d / sum.t * 100) : 0}%</b></div>
      ${bar(sum.d, sum.b, sum.t)}
    </div>

    <div class="kcard__mini">
      ${kids.map(k => {
        const c = k.courses.find(x => x.c === co.c);
        const left = c.total - c.done - c.booked;
        return `<div class="mini">
          ${face(k.n, 22)}<span class="mini__n">${esc(k.n)}</span>
          ${bar(c.done, c.done + c.booked, c.total, c.closed ? 'off' : '')}
          <span class="mini__r${left <= 1 && !c.closed ? ' is-low' : ''}">${
            c.closed ? 'ปิด' : left <= 0 ? 'ครบ' : left}</span>
        </div>`;
      }).join('')}
    </div>

    <div class="kcard__foot">
      <span>${co.price === 'ยังไม่ตั้งราคา' ? 'ยังไม่ตั้งราคา' :
        'เหลือให้ศูนย์ ' + (Number(co.price.replace(/,/g, '')) - co.fee * co.total).toLocaleString('th-TH') +
        ' บาท/คอร์ส'} · ค่าสอน ${co.fee}/ครั้ง</span>
      <span><button class="btn btn--ghost btn--sm">ปิดการขาย</button>
        <button class="btn btn--ghost btn--sm">แก้ไข</button></span>
    </div>
    <div class="kcard__acts">
      ${kids.length > 5 ? '<button class="linkbtn xbtn"><span>ดูเด็กทั้งหมด ' + kids.length + ' คน</span><i></i></button>' : ''}
      <button class="linkbtn">รายละเอียดคอร์ส</button>
      <button class="linkbtn">ลงทะเบียนเด็ก</button>
    </div>
  </article>`;
}


// ── การ์ดคอร์ส มองจากฝั่งผู้สอน ─────────────────────────────
// ผู้ดูแลต้องตอบให้ได้ว่าใครถือกี่คอร์ส แต่ละคอร์สมีเด็กกี่คน และงานกระจายกันดีไหม
function loadCard(t) {
  const mine = COURSES.filter(c => t.teaches.indexOf(c.c) >= 0);
  let totalKids = 0;

  const rows = mine.map(co => {
    const kids = KIDS.filter(k => k.courses.some(c => c.c === co.c && !c.closed));
    totalKids += kids.length;
    const sum = kids.reduce((a, k) => {
      const c = k.courses.find(x => x.c === co.c);
      return { d: a.d + c.done, b: a.b + c.done + c.booked, t: a.t + c.total };
    }, { d: 0, b: 0, t: 0 });

    return `<div class="load">
      <div class="load__h"><span>${esc(co.c)}</span>
        <b>${kids.length} คน</b></div>
      ${bar(sum.d, sum.b, sum.t)}
      <div class="load__f">${kids.map(k => face(k.n, 20)).join('') ||
        '<span class="is-low">ยังไม่มีเด็กลงทะเบียน</span>'}</div>
    </div>`;
  }).join('');

  return `<article class="kcard">
    <div class="kcard__top">
      ${face(t.n, 44)}
      <div class="kcard__id"><b>${esc(t.n)}</b><small>${esc(t.spec)}</small></div>
      <span class="pchip">${t.month} คาบ/เดือน</span>
    </div>
    <div class="kcard__courses">${rows}</div>
    <div class="kcard__foot">
      <span>ถือ ${mine.length} คอร์ส · เด็ก ${totalKids} คน</span>
      ${t.late ? `<span class="pchip pchip--warn">ค้างบันทึก ${t.late}</span>`
        : '<span class="pchip pchip--ok">ไม่มีงานค้าง</span>'}
    </div>
    <div class="kcard__acts">
      <button class="linkbtn xbtn"><span>ดูเด็กในความดูแล ${totalKids} คน</span><i></i></button>
      <button class="linkbtn">รายละเอียดผู้สอน</button>
    </div>
  </article>`;
}

// ── การ์ดผู้ฝึกสอน ──────────────────────────────────────────
function trainerCard(t) {
  return `<article class="kcard">
    <div class="kcard__top">
      ${face(t.n, 44)}
      <div class="kcard__id"><b>${esc(t.n)}</b><small>${esc(t.spec)}</small></div>
      ${t.acct === 'ใช้งานได้' ? '<span class="pchip pchip--ok">เข้าระบบได้</span>'
        : '<span class="pchip pchip--warn">ยังไม่มีบัญชี</span>'}
    </div>
    <div class="tstats">
      <span class="tstats__g tstats__g--due"><em>ต้องจัดการ</em>
        <span class="tstats__r">
          <span><b class="${t.late ? 'is-low' : ''}">${t.late}</b>ค้างบันทึก</span>
          <span><b class="${t.owed !== '0' ? 'is-warn' : ''}">${t.owed}</b>ค้างจ่าย (บาท)</span>
        </span></span>
      <span class="tstats__g"><em>งานข้างหน้า</em>
        <span class="tstats__r">
          <span><b class="${t.today ? '' : 'is-none'}">${t.today}</b>วันนี้</span>
          <span><b class="${t.up ? '' : 'is-none'}">${t.up}</b>นัดข้างหน้า</span>
          <span><b>${t.kids}</b>เด็กที่ดูแล</span>
        </span></span>
    </div>
    <p class="kcard__meta">สอนแล้วทั้งหมด ${t.done} · เดือนนี้ ${t.month} · นัดทั้งหมด ${t.all}</p>
    <div class="kcard__foot">
      <span>${t.teaches.map(esc).join(' · ')}</span>
      ${t.bank ? `<span class="pchip">${esc(t.bank)}</span>`
        : '<span class="pchip pchip--alert">ยังไม่กรอกบัญชี</span>'}
    </div>
  </article>`;
}

// ── แถวคิวงาน ───────────────────────────────────────────────
// คอลัมน์จริง ไม่ใช่ 1fr auto ซึ่งจะทำให้คอลัมน์ชื่อกินที่ที่เหลือทั้งหมด
// ชื่อยาวหกสิบพิกเซลแต่ช่องกว้างพันกว่า กลางแถวเลยเป็นที่ว่างเปล่า
// เอาข้อมูลที่ต้องใช้จริงมาเติมแทน ผู้สอน คอร์ส เบอร์โทร
// cells = [[หัวข้อ, บรรทัดบน, บรรทัดล่าง, คลาสเสริม], ...]
function qline(name, cells, action, cls) {
  return `<div class="qln${cls ? ' ' + cls : ''}">
    ${name ? `<span class="qln__av">${face(name, 32)}</span>` : ''}
    ${cells.map(c => `<span class="qln__c${c[3] ? ' ' + c[3] : ''}">
      <b>${c[1]}</b>${c[2] ? `<small>${c[2]}</small>` : ''}</span>`).join('')}
    ${action || ''}
  </div>`;
}

// หัวคอลัมน์ เขียนครั้งเดียวแทนการเขียนคำกำกับซ้ำทุกแถว
function qhead(labels, cls) {
  return `<div class="qln qln--head${cls ? ' ' + cls : ''}">
    <span class="qln__av"></span>
    ${labels.map(l => `<span class="qln__c">${l}</span>`).join('')}
    <span class="qln__sp"></span>
  </div>`;
}

const STRIP = {
  admin: `<div class="lstrip">
    <div class="lstrip__i"><span class="lstrip__k">คาบวันนี้</span>
      <span class="lstrip__v">4</span><span class="lstrip__n">ครูแนน 2 · ครูบอล 2</span></div>
    <div class="lstrip__i lstrip__i--alert"><span class="lstrip__k">ค้างเช็กชื่อ</span>
      <span class="lstrip__v">3</span><span class="lstrip__n">เก่าสุด 110 วัน</span></div>
    <div class="lstrip__i"><span class="lstrip__k">ค้างบันทึก</span>
      <span class="lstrip__v lstrip__v--warn">10</span><span class="lstrip__n">ครูแนน 7</span></div>
    <div class="lstrip__i"><span class="lstrip__k">ค้างชำระ</span>
      <span class="lstrip__v lstrip__v--warn">17,000</span><span class="lstrip__n">6 รายการ</span></div>
  </div>`,
  trainer: `<div class="lstrip">
    <div class="lstrip__i"><span class="lstrip__k">คาบวันนี้ของฉัน</span>
      <span class="lstrip__v">2</span><span class="lstrip__n">09:00 · 13:00</span></div>
    <div class="lstrip__i lstrip__i--alert"><span class="lstrip__k">ค้างบันทึก</span>
      <span class="lstrip__v">7</span><span class="lstrip__n">เก่าสุด 49 วัน</span></div>
    <div class="lstrip__i"><span class="lstrip__k">ค่าสอนค้างรับ</span>
      <span class="lstrip__v">4,600</span><span class="lstrip__n">7 คาบ</span></div>
  </div>`,
  parent: `<div class="lstrip">
    <div class="lstrip__i"><span class="lstrip__k">คาบถัดไป</span>
      <span class="lstrip__v">พฤ. 09:00</span><span class="lstrip__n">น้องมะลิ · ว่ายน้ำ</span></div>
    <div class="lstrip__i"><span class="lstrip__k">บันทึกใหม่</span>
      <span class="lstrip__v">2</span><span class="lstrip__n">ยังไม่ได้อ่าน</span></div>
    <div class="lstrip__i"><span class="lstrip__k">ค้างชำระ</span>
      <span class="lstrip__v lstrip__v--warn">1,800</span><span class="lstrip__n">ว่ายน้ำ งวดที่ 3</span></div>
  </div>`,
};

function todayPanel(role) {
  const list = role === 'trainer' ? TODAY.filter(t => t.tr === 'ครูแนน')
             : role === 'parent' ? TODAY.filter(t => t.kids.includes('น้องมะลิ'))
             : TODAY;
  return `<div class="panel">
    <div class="panel__h">${role === 'parent' ? 'ตารางเรียนวันนี้' : 'ตารางวันนี้'} ·
      พฤหัสบดี 26 พ.ย. <span>${list.length} คาบ</span></div>
    ${list.map(s => `<div class="qrow">
      <span><b>${s.t}</b> ${esc(s.c)}
        <small>${role === 'trainer' ? '' : esc(s.tr) + ' · '}${
          s.kids.map(esc).join(' ')} · ${esc(s.loc)}${
          s.alert ? ` <span style="color:var(--coral)">${esc(s.alert)}</span>` : ''}</small></span>
      <span class="qface">${s.kids.map(k => face(k, 24)).join('')}</span>
    </div>`).join('')}
  </div>`;
}

const QUEUE = `<div class="panel">
  <div class="panel__h">ต้องจัดการ <span>เรียงตามความเร่ง</span></div>
  ${[['ขาดเรียนรอตัดสิน', 'น้องปอ 22 ต.ค. · น้องพายุ 8 พ.ย.', '2', 'bad'],
     ['คอร์สใกล้หมด', 'น้องมะลิ น้องปอ น้องฟาง เหลือคนละ 1 คาบ', '3', 'bad'],
     ['ยังไม่ได้ตั้งราคา', 'น้องพายุ ศิลปะบำบัด · น้องมะลิ ยิมนาสติก', '2', 'bad'],
     ['ค้างชำระเกิน 30 วัน', 'น้องมะลิ 1,800 · น้องฟาง 2,400', '2', 'warn'],
     ['ค้างจ่ายค่าสอน', 'ครูแนน 4,600 · ครูบอล 2,900', '7,500', 'warn'],
     ['บัญชียังไม่ยืนยันอีเมล', 'คุณแม่ปัทมา · ส่งลิงก์แล้ว 2 วัน', '1', 'warn']]
    .map(([a, b, n, k]) => `<div class="qrow"><span>${a}<small>${b}</small></span>
      <span class="qrow__n qrow__n--${k}">${n}</span></div>`).join('')}
</div>`;

// ============================================================
const SCREENS = [];
const add = (role, id, title, note, build) => SCREENS.push({ role, id, title, note, build });

// ── หน้าการเงินและบัญชี: แท็บหัวข้อ + ตัวกรองช่วงวันที่ + ปุ่มบันทึกรายจ่าย ──
// ตัวกรองช่วงวันที่โชว์เฉพาะแท็บที่ผลขึ้นกับช่วง (ภาพรวม รายรับ รายจ่าย ภาษี)
// ค้างเป็นภาพ ณ วันนี้ บัญชีทำเป็นรายเดือน ตั้งค่าไม่เกี่ยวกับช่วง จึงไม่โชว์ตัวกรองให้เข้าใจผิด
const HUB = [['overview', 'ภาพรวม'], ['in', 'รายรับ'], ['out', 'รายจ่าย', 3], ['owed', 'ค้าง'],
             ['acct', 'บัญชี', 5], ['tax', 'ภาษี'], ['settings', 'ตั้งค่า']];
const PERIOD_BAR = `<div class="pbar">
    <div class="pseg">
      ${['เดือน', 'ไตรมาส', 'ครึ่งปี', 'ทั้งปี', 'กำหนดเอง'].map(t =>
        `<button class="pseg__b${t === 'ทั้งปี' ? ' is-on' : ''}">${t}</button>`).join('')}
    </div>
    <div class="pstep">
      <button class="pstep__b">‹</button>
      <span class="pstep__t">ปี 2569</span>
      <button class="pstep__b" disabled>›</button>
    </div>
  </div>`;
const hubHead = (on, period) => `<div class="fhub__head">
  <nav class="fhub__tabs">
    ${HUB.map(([id, t, n]) => `<button class="fhub__t${id === on ? ' is-on' : ''}">${t}${
      n ? `<span class="fhub__n">${n}</span>` : ''}</button>`).join('')}
  </nav>
  <div class="fhub__tools">
    ${period ? PERIOD_BAR : ''}
    <button class="btn btn--primary btn--sm">บันทึกรายจ่าย</button>
  </div>
</div>`;

// ── ตั้งค่า แยกสองที่ ──
// ตั้งค่าศูนย์ = เรื่องของตัวโปรแกรมอย่างเดียว
// ตั้งค่าเรื่องเงินทั้งหมดไปอยู่ที่แท็บตั้งค่าในหน้าการเงินและบัญชี
// รอบบัญชีและยอดยกมาอยู่ที่แท็บบัญชี ติดกับปุ่มปิดเดือนที่ใช้ค่าชุดเดียวกัน
const SET_APP = ['ข้อมูลศูนย์', 'กฎของศูนย์', 'การแจ้งเตือน', 'เครื่องและความปลอดภัย',
                 'ที่เก็บข้อมูลและสำรอง', 'ผู้ใช้งาน', 'ข้อมูลส่วนบุคคล'];
const SET_FIN = ['การรับเงิน', 'เงื่อนไขการจ้างผู้สอน', 'หมวดรายจ่าย',
                 'ใบเสร็จและใบกำกับภาษี'];
const setNav = (list, on) => `<div class="set__nav">
      ${list.map(t => `<button class="set__t${t === on ? ' is-on' : ''}">${t}</button>`).join('')}
    </div>`;


// ─────────────────────────────── ภาพรวม
['admin', 'trainer', 'parent'].forEach(role => {
  add(role, 'home', 'ภาพรวม',
    role === 'admin' ? 'ของเดิมว่างเปล่า แบบใหม่ตอบว่าวันนี้ต้องทำอะไร'
    : role === 'trainer' ? 'ผู้สอนเห็นเฉพาะคาบของตัวเองกับงานค้างของตัวเอง'
    : 'ผู้ปกครองเห็นคาบถัดไป บันทึกใหม่ และยอดค้าง',
    () => STRIP[role] + `<div class="two">${todayPanel(role)}${
      role === 'admin' ? QUEUE : role === 'trainer' ? `<div class="panel">
        <div class="panel__h">งานค้างของฉัน</div>
        ${[['ค้างบันทึกกิจกรรม', 'เก่าสุด 8 ต.ค. · 49 วัน', '7', 'bad'],
           ['ค้างเช็กชื่อ', 'น้องฟาง 16 พ.ย.', '1', 'warn'],
           ['คาบสัปดาห์หน้า', 'จ. 13:00 · พฤ. 09:00 · ส. 10:30', '3', 'ok']]
          .map(([a, b, n, k]) => `<div class="qrow"><span>${a}<small>${b}</small></span>
            <span class="qrow__n qrow__n--${k}">${n}</span></div>`).join('')}
      </div>` : `<div class="panel">
        <div class="panel__h">บุตรหลานของฉัน</div>
        ${KIDS.filter(k => k.par === 'สุดา รุ่งเรือง').map(k => `<div class="qrow">
          <span class="qface">${face(k.n, 28)}</span>
          <span style="margin-left:var(--sp-2)">${esc(k.n)}
            <small>${esc(k.courses[0].c)} · เหลือ ${
              k.courses[0].total - k.courses[0].done - k.courses[0].booked} คาบ</small></span>
        </div>`).join('')}
      </div>`}</div>`);
});

// ─────────────────────────────── ตารางนัด
const CALEV = {
  1: [['15:30 ศิลปะบำบัด', 't2']], 2: [['13:00 ยิมนาสติก', 't1']],
  5: [['09:00 ว่ายน้ำ ×2', 't1']], 8: [['15:30 ศิลปะบำบัด', 't2']],
  12: [['09:00 ว่ายน้ำ ×2', 't1']], 14: [['10:30 เตรียมพร้อม ×2', 't2']],
  15: [['15:30 ศิลปะบำบัด', 't2']], 16: [['13:00 ยิมนาสติก', 't1']],
  19: [['09:00 ว่ายน้ำ ×2', 't1']], 21: [['10:30 เตรียมพร้อม ×2', 't2']],
  22: [['15:30 ศิลปะบำบัด', 't2']], 23: [['13:00 ยิมนาสติก', 't1']],
  26: [['09:00 ว่ายน้ำ ×2', 't1'], ['10:30 เตรียมพร้อม ×2', 't2'],
       ['13:00 ยิมนาสติก', 't1'], ['15:30 ศิลปะบำบัด', 't2']],
  28: [['10:30 เตรียมพร้อม ×2', 't2']], 29: [['15:30 ศิลปะบำบัด', 't2']],
  30: [['09:00 ว่ายน้ำ ×2', 't1']],
};

function calGrid(role) {
  let h = ['อา.', 'จ.', 'อ.', 'พ.', 'พฤ.', 'ศ.', 'ส.']
    .map(d => `<div class="cal__hd">${d}</div>`).join('');
  for (let d = 1; d <= 30; d++) {
    let ev = CALEV[d] || [];
    if (role === 'trainer') ev = ev.filter(e => e[1] === 't1');
    if (role === 'parent') ev = ev.filter(e => e[0].indexOf('ว่ายน้ำ') >= 0 ||
                                               e[0].indexOf('ยิมนาสติก') >= 0);
    h += `<div class="cal__d${d === 26 ? ' is-today' : ''}"><span class="cal__n">${d}</span>` +
      ev.map(([t, c]) => `<span class="ev ev--${c}">${t}</span>`).join('') + '</div>';
  }
  return `<div class="cal">${h}</div>`;
}

// มุมมองรายการของตารางนัด: แถวใหญ่ ข้อมูลเต็มแถว และนับถอยหลังท้ายแถว
(function () {
  const row = (time, to, name, grp, who, tc, loc, kids, par, chip, cd, tone, alert) => `
    <button class="lrow">
      <span class="lrow__time"><span class="lrow__from">${time}</span><span class="lrow__to">ถึง ${to}</span></span>
      <span class="lrow__main"><span class="lrow__name">${name}${grp ? `<span class="pchip pchip--slot">${grp}</span>` : ''}</span>
        <span class="lrow__sub"><span class="tdot tcol--${tc}"></span>${who} <i>·</i> ${loc}</span></span>
      <span class="lrow__kids"><span class="lrow__kidnames">${kids}</span><span class="lrow__sub">${par}</span></span>
      <span class="lrow__end">${chip}<span class="lrow__cd lrow__cd--${tone}">${cd}</span></span>
      ${alert ? `<span class="lrow__foot"><span class="lrow__alert">${alert}</span></span>` : ''}
    </button>`;
  const head = (n, d, extra) => `<div class="agroup__head"><span class="agroup__num">${n}</span>
    <span class="agroup__day">${d}</span><span class="agroup__mon">ธันวาคม</span>${extra || ''}
    <span class="agroup__n">1 คาบ</span></div>`;
  add('admin', 'callist', 'ตารางนัด · มุมมองรายการ',
    'แถวใหญ่ขึ้น ข้อมูลเต็มแถว มีนับถอยหลังท้ายแถว และคาบที่สอนเสร็จแล้วแยกเป็นส่วนสีเทาไว้ท้ายหน้า (เรียงจากล่าสุด กดซ่อนได้) ใช้เหมือนกันในมุมมองการ์ด',
    () => `<div class="agroup">${head(10, 'พ.', '<span class="pchip pchip--ok">วันนี้</span>')}
      ${row('13:00', '14:00', 'ยิมนาสติกพื้นฐาน', '', 'ครูแนน', 1, 'ห้องยิม', 'น้องฟาง', 'ผู้ปกครอง ณิชา แสงทอง <i>·</i> 086-789-0123', '<span class="pchip">นัดแล้ว</span>', 'วันนี้ อีก 2 ชม. 10 นาที', 'now')}</div>
      <div class="agroup">${head(11, 'พฤ.')}
      ${row('09:00', '10:00', 'ว่ายน้ำเบื้องต้น', 'กลุ่ม 2 คน', 'ครูแนน', 1, 'สระว่ายน้ำ', 'น้องมะลิ, น้องปอ', 'ผู้ปกครอง 2 ครอบครัว · กดเพื่อดูรายชื่อ', '<span class="pchip">นัดแล้ว</span>', 'พรุ่งนี้', 'soon', 'แพ้อาหาร แพ้นมวัว · แพ้ยา แพ้ยาเพนนิซิลิน')}</div>
      <div class="agroup">${head(7, 'จ.')}
      ${row('10:30', '12:00', 'เตรียมความพร้อม', '', 'ครูบอล', 2, 'ห้องกิจกรรม', 'น้องกันต์', 'ผู้ปกครอง สุดา รุ่งเรือง <i>·</i> 084-567-8901', '<span class="pchip pchip--warn">รอบันทึก</span>', 'เลยมา 3 วัน', 'late')}</div>
      <section class="donesec is-open">
        <button class="donesec__head"><span class="donesec__t">เสร็จสิ้นแล้ว</span>
          <span class="donesec__n">2 คาบ</span><span class="donesec__chev">ซ่อน</span></button>
        <div class="donesec__body">
          <div class="agroup">${head(5, 'พฤ.')}
          ${row('09:00', '10:00', 'ว่ายน้ำเบื้องต้น', 'กลุ่ม 2 คน', 'ครูแนน', 1, 'สระว่ายน้ำ', 'น้องมะลิ, น้องปอ', 'ผู้ปกครอง 2 ครอบครัว · กดเพื่อดูรายชื่อ', '<span class="pchip pchip--ok">สอนแล้ว</span>', 'เมื่อ 7 วันก่อน', 'muted')}</div>
          <div class="agroup">${head(3, 'อ.')}
          ${row('13:00', '13:45', 'ยิมนาสติกพื้นฐาน', '', 'ครูแนน', 1, 'ห้องยิม', 'น้องฟาง', 'ผู้ปกครอง ณิชา แสงทอง <i>·</i> 086-789-0123', '<span class="pchip pchip--ok">สอนแล้ว</span>', 'เมื่อ 9 วันก่อน', 'muted')}</div>
        </div>
      </section>`);
})();

['admin', 'trainer', 'parent'].forEach(role => {
  add(role, 'cal', role === 'admin' ? 'ตารางนัด' : role === 'trainer' ? 'ตารางสอน' : 'ตารางเรียน',
    role === 'admin' ? 'เพิ่มสีประจำผู้สอนสิบสีและตัวกรอง ของเดิมอ่านไม่ออกว่าใครสอน'
      : 'เห็นเฉพาะของตัวเอง ไม่มีตัวกรองผู้สอนเพราะไม่จำเป็น',
    () => `<div class="ftools">
      <div style="display:flex;gap:var(--sp-2);align-items:center">
        <button class="btn btn--ghost btn--sm">‹</button>
        <b style="font-family:var(--font-head)">พฤศจิกายน 2569</b>
        <button class="btn btn--ghost btn--sm">›</button>
        <button class="btn btn--ghost btn--sm">วันนี้</button>
      </div>
      <div class="ftools__right">
        ${role === 'admin' ? `<label class="whosel"><span class="whosel__k">ผู้สอน</span>
          <select class="field__input"><option>ทุกคน</option></select></label>` : ''}
        <div class="segbar"><button class="segbar__btn is-on">เดือน</button>
          <button class="segbar__btn">สัปดาห์</button><button class="segbar__btn">รายการ</button></div>
      </div>
    </div>
    ${role === 'admin' ? `<p class="fhint" style="margin:0 0 var(--sp-2)">
      <span class="dot ev--t1"></span> ครูแนน <span class="dot ev--t2"></span> ครูบอล
      <span class="dot ev--t3"></span> ครูมิ้นท์
      <span class="dot ev--t4"></span> ครูฟ้า <span class="dot ev--t5"></span> ครูม่วง
      <span class="dot ev--t6"></span> ครูเต้ย <span class="dot ev--t7"></span> ครูพิม
      <span class="dot ev--t8"></span> ครูแดง <span class="dot ev--t9"></span> ครูมะนาว
      <span class="dot ev--t10"></span> ครูส้ม · ครูคนที่ 11 ขึ้นไปใช้สีวนซ้ำ</p>` : ''}
    ${calGrid(role)}`);
});

// ─────────────────────────────── เช็กชื่อ
// เช็กเป็นคลาส เพราะเด็กในห้องเดียวกันเรียนเวลาเดียวกัน ผู้สอนไม่ต้องกดทีละแถวทีละคน
// เลือก มา สาย ขาด ให้ครบทั้งห้องก่อน แล้วกด "บันทึกการเช็กชื่อ" ที่หัวคลาสครั้งเดียว
// "ทุกคนมา" เติมให้เฉพาะคนที่ยังไม่ได้เลือก ป้ายสีเหลืองคือยังไม่ได้บันทึก
// แผงขวาบอกความคืบหน้าของวันนี้และเด็กที่ต้องระวัง ใช้พื้นที่ที่เดิมว่างบนจอใหญ่
['admin', 'trainer'].forEach(role => {
  add(role, 'att', 'เช็กชื่อ',
    role === 'admin' ? 'เช็กเป็นคลาส เลือกให้ครบทั้งห้องแล้วกดบันทึกที่หัวคลาสครั้งเดียว แผงขวาสรุปวันนี้'
      : 'ผู้สอนเห็นเฉพาะคลาสของตัวเอง และมีแท็บเดียวที่ต้องใช้',
    (dv) => {
      const adm = role === 'admin';
      // คลาส: [เวลา, คอร์ส, ผู้สอน, วันที่, ป้ายค้าง, [[ชื่อ, ชื่อเต็ม, ข้อควรระวัง, มาร์ก, ข้อมูลประกอบ, ยังไม่บันทึก]]]
      const CLASSES = [
        ['09:00–10:00', 'ว่ายน้ำเบื้องต้น', 'ครูแนน', '26 พ.ย. 69', '', [
          ['น้องมะลิ', 'มะลิวัลย์ รุ่งเรือง', 'แพ้นมวัว', 'present', 'อายุ 7 ปี 7 เดือน · เรียนแล้ว 8/12 คาบ', 1],
          ['น้องปอ', 'ปวริศ ทองดี', 'แพ้เพนนิซิลลิน', 'absent', 'อายุ 8 ปี 3 เดือน · เรียนแล้ว 8/12 คาบ · ขาดสะสม 1 ครั้ง', 1],
          ['น้องฟาง', 'ข้าวฟ่าง แสงทอง', '', 'late', 'อายุ 6 ปี 10 เดือน · เรียนแล้ว 5/8 คาบ', 1]]],
        ['13:00–13:45', 'ยิมนาสติกพื้นฐาน', 'ครูแนน', '16 พ.ย. 69', 'ค้าง 10 วัน', [
          ['น้องฟาง', 'ข้าวฟ่าง แสงทอง', '', '', 'อายุ 6 ปี 10 เดือน · เรียนแล้ว 5/8 คาบ', 0]]],
        ['15:30–16:30', 'ศิลปะบำบัด', 'ครูบอล', '22 พ.ย. 69', 'ค้าง 4 วัน', [
          ['น้องพายุ', 'พายุ ใจงาม', 'หอบหืด · พักทุก 15 นาที', '', 'อายุ 9 ปี 5 เดือน · เรียนแล้ว 4/10 คาบ · ขาดสะสม 1 ครั้ง', 0],
          ['น้องกันต์', 'กันต์ รุ่งเรือง', '', '', 'อายุ 5 ปี 8 เดือน · เรียนแล้ว 2/16 คาบ', 0]]],
      ].filter(c => adm || c[2] === 'ครูแนน');

      const mk = (v) => ['present', 'late', 'absent'].map(k =>
        `<button class="markbtn markbtn--${k}${v === k ? ' is-on' : ''}">${
          {present: 'มา', late: 'สาย', absent: 'ขาด'}[k]}</button>`).join('');

      const cls = CLASSES.map(c => {
        const dirty = c[5].filter(r => r[5]).length;
        const saved = c[5].filter(r => r[3] && !r[5]).length;
        return `<section class="cls">
          <header class="cls__h">
            <div class="cls__t"><b>${c[0]} · ${esc(c[1])}</b>
              <small>${adm ? c[2] + ' · ' : ''}${c[3]}${c[4] ? ' · <span class="is-late">' + c[4] + '</span>' : ' · วันนี้'} · ${c[5].length} คน</small></div>
            ${dirty ? `<span class="cls__prog cls__prog--dirty">ยังไม่ได้บันทึก ${dirty} คน</span>`
                    : `<span class="cls__prog">บันทึกแล้ว ${saved}/${c[5].length}</span>`}
            <button class="btn btn--ghost btn--sm cls__all"${c[5].every(r => r[3]) ? ' disabled' : ''}>ทุกคนมา</button>
            <button class="btn btn--primary btn--sm cls__save"${dirty ? '' : ' disabled'}>บันทึกการเช็กชื่อ</button>
          </header>
          ${c[5].map(r => `<div class="crow${r[5] ? ' is-dirty' : ''}">
            ${face(r[0], 36)}
            <span class="crow__who"><b>${esc(r[0])} <em>${esc(r[1])}</em></b>
              <small>${esc(r[4])}</small>
              ${r[2] ? '<small class="warn">' + esc(r[2]) + '</small>' : ''}</span>
            <span class="markset">${mk(r[3])}</span>
          </div>`).join('')}
        </section>`;
      }).join('');

      return `<div class="lstrip">
        <div class="lstrip__i"><span class="lstrip__k">วันนี้</span>
          <span class="lstrip__v">2</span><span class="lstrip__n">คาบที่ยังไม่ได้เช็ก</span></div>
        <div class="lstrip__i lstrip__i--alert"><span class="lstrip__k">ค้างมาจากวันก่อน</span>
          <span class="lstrip__v">${adm ? 4 : 3}</span><span class="lstrip__n">ผ่านวันไปแล้วยังไม่เช็ก</span></div>
        ${adm ? `<div class="lstrip__i"><span class="lstrip__k">รอตัดสิน</span>
          <span class="lstrip__v lstrip__v--warn">2</span>
          <span class="lstrip__n">ขาดแล้วยังไม่ตัดสิน</span></div>` : ''}
      </div>
      <div class="ftools">
        <div class="chipbar chipbar--tabs">
          <button class="chipbtn is-on">ค้างเช็ก <span class="chipbtn__n">${adm ? 6 : 5}</span></button>
          ${adm ? `<button class="chipbtn">รอตัดสิน <span class="chipbtn__n">2</span></button>
          <button class="chipbtn">ตัดสินแล้ว <span class="chipbtn__n">0</span></button>` : `<button class="chipbtn">ประวัติ <span class="chipbtn__n">2</span></button>`}
        </div>
        ${adm ? `<div class="ftools__right">
          <input class="field__input ftools__q" type="search" placeholder="ค้นหาเด็ก คอร์ส ผู้สอน"></div>` : ''}
      </div>
      <div class="attgrid">
        <div class="attmain">
          ${cls}
        </div>
        <aside class="attside">
          <div class="panel">
            <div class="panel__h">เช็กชื่อวันนี้ <span>26 พ.ย. 69</span></div>
            <div class="attside__big">${adm ? '2/3' : '2/3'}<small>คาบที่เช็กแล้ว</small></div>
            <span class="bar"><span class="bar__done" style="width:66%"></span></span>
            ${adm ? `<div class="attside__t"><span>ครูแนน</span><b>2/3</b></div>` : ''}
          </div>
          <div class="panel">
            <div class="panel__h">ต้องระวังวันนี้ <span>2 คน</span></div>
            ${[['น้องมะลิ', 'แพ้นมวัว', '09:00 · ว่ายน้ำเบื้องต้น'],
               ['น้องปอ', 'แพ้เพนนิซิลลิน', '09:00 · ว่ายน้ำเบื้องต้น']].map(k => `
              <div class="attside__care">${face(k[0], 28)}
                <span class="qrow__b"><b>${k[0]}</b><small class="warn">${k[1]}</small><small>${k[2]}</small></span>
              </div>`).join('')}
          </div>
        </aside>
      </div>`;
    });
});

// ─────────────────────────────── บันทึกกิจกรรม
['admin', 'trainer', 'parent'].forEach(role => {
  if (role === 'parent') {
    add(role, 'act', 'บันทึกการเรียน', 'ผู้ปกครองอ่านอย่างเดียว ไม่มีหน้าต่างซ้อน การ์ดแสดงรายละเอียดเต็ม แยกหมวดตามคอร์ส (คอร์สที่มีบันทึกมากสุดขึ้นก่อน) กรองตามคอร์สและเด็กได้',
      () => {
        const card = (d, t, sum, goal, n, r, note) => `<article class="kcard actcard">
          <div class="kcard__top kcard__top--course"><div class="kcard__id"><b>${d}</b>
            <small>${t} · ผู้สอน ${n}</small></div></div>
          <div><p class="actcard__k">สิ่งที่ฝึกในคาบนี้</p><p class="actcard__t">${sum}</p></div>
          <div class="actcard__chips"><span class="pchip">การทรงตัว</span><span class="pchip">ความมั่นใจ</span><span class="pchip">การฟังคำสั่ง</span></div>
          <div><p class="actcard__k">เป้าหมายครั้งหน้า</p><p class="actcard__t">${goal}</p></div>
          <div class="actcard__kid"><p class="actcard__k">ผลของ น้องมะลิ <span class="hrow__stars">${'★'.repeat(r)}</span></p>
            <p class="actcard__t">${note}</p></div></article>`;
        return `<div class="lstrip">
          <div class="lstrip__i"><span class="lstrip__k">บันทึกทั้งหมด</span><span class="lstrip__v">7</span><span class="lstrip__n">คาบที่ผู้สอนเขียนไว้</span></div>
          <div class="lstrip__i"><span class="lstrip__k">คะแนนเฉลี่ย</span><span class="lstrip__v">3.7</span><span class="lstrip__n">จาก 5 ดาว</span></div>
          <div class="lstrip__i"><span class="lstrip__k">ล่าสุด</span><span class="lstrip__v lstrip__v--sm">21 พ.ย. 69</span><span class="lstrip__n">เตรียมความพร้อม</span></div>
          <div class="lstrip__i"><span class="lstrip__k">รูปกิจกรรม</span><span class="lstrip__v">6</span><span class="lstrip__n">รูป</span></div></div>
        <div class="ftools"><div class="chipbar chipbar--tabs">
          <button class="chipbtn is-on">ทุกคอร์ส <span class="chipbtn__n">7</span></button>
          <button class="chipbtn">ว่ายน้ำเบื้องต้น <span class="chipbtn__n">6</span></button>
          <button class="chipbtn">เตรียมความพร้อม <span class="chipbtn__n">1</span></button></div>
          <div class="ftools__right"><label class="whosel"><span class="whosel__k">เด็ก</span>
            <select class="field__input"><option>ทุกคน</option></select></label></div></div>
        <section class="actsec"><div class="actsec__h"><h3>ว่ายน้ำเบื้องต้น</h3><span>6 บันทึก</span></div>
          <div class="kgrid">${card('19 พฤศจิกายน 2569', '09:00 – 10:00', 'ฝึกท่าพื้นฐานและทบทวนของสัปดาห์ก่อน เด็กให้ความร่วมมือดี', 'เพิ่มระยะเวลาการฝึกต่อเนื่องเป็น 10 นาที', 'ครูแนน', 4, 'วันนี้กล้าลงน้ำเองโดยไม่ต้องจับมือ')}
            ${card('5 พฤศจิกายน 2569', '09:00 – 10:00', 'ฝึกท่าพื้นฐานและทบทวนของสัปดาห์ก่อน', 'เพิ่มระยะเวลาการฝึกต่อเนื่องเป็น 10 นาที', 'ครูแนน', 3, 'ผู้ฝึกสอนไม่ได้เขียนหมายเหตุเพิ่มเติม')}</div></section>
        <section class="actsec"><div class="actsec__h"><h3>เตรียมความพร้อม</h3><span>1 บันทึก</span></div>
          <div class="kgrid">${card('21 พฤศจิกายน 2569', '10:30 – 12:00', 'เล่นกลุ่มกับเพื่อน ทำตามคำสั่งได้ดีขึ้น', 'ฝึกรอคิวและแบ่งปันของเล่น', 'ครูบอล', 4, 'ทำตามคำสั่งได้ดี')}</div></section>`;
      });
    return;
  }
  // หน้าตาเดียวกับเช็กชื่อ: แถบตัวเลข แท็บ แบ่งเป็นคลาส แผงขวา
  // งานสองหน้านี้ผู้สอนทำต่อเนื่องกันหลังสอนเสร็จ จึงใช้ท่าเดียวกัน
  add(role, 'act', 'บันทึกกิจกรรม',
    'แบ่งเป็นคลาสเหมือนหน้าเช็กชื่อ แสดงเฉพาะเด็กที่เช็กว่ามาหรือสาย คนที่ยังไม่เช็กแจ้งเตือนข้างบน คนที่ขาดไม่โผล่',
    () => {
      const adm = role === 'admin';
      // [เวลา, คอร์ส, ผู้สอน, วันที่, ค้างกี่วัน, [[ชื่อ, ชื่อเต็ม, ข้อควรระวัง, ข้อมูลประกอบ, เช็กชื่อ]]]
      const ALL = [
        ['16:00–17:00', 'ว่ายน้ำเบื้องต้น', 'ครูมิ้นท์', '8 ส.ค. 69', 110, [
          ['น้องพิม', 'พิมพ์ลดา แสงทอง', '', 'อายุ 10 ปี 0 เดือน · เรียนแล้ว 3/12 คาบ', 'present']]],
        ['09:00–10:00', 'ว่ายน้ำเบื้องต้น', 'ครูแนน', '8 ต.ค. 69', 49, [
          ['น้องปอ', 'ปวริศ ทองดี', 'แพ้เพนนิซิลลิน', 'อายุ 8 ปี 3 เดือน · เรียนแล้ว 8/12 คาบ', 'present']]],
        ['09:00–10:00', 'ว่ายน้ำเบื้องต้น', 'ครูแนน', '29 ต.ค. 69', 28, [
          ['น้องมะลิ', 'มะลิวัลย์ รุ่งเรือง', 'แพ้นมวัว', 'อายุ 7 ปี 7 เดือน · เรียนแล้ว 8/12 คาบ', 'present'],
          ['น้องฟาง', 'ข้าวฟ่าง แสงทอง', '', 'อายุ 6 ปี 10 เดือน · เรียนแล้ว 5/8 คาบ', 'late']]],
        ['10:30–12:00', 'เตรียมความพร้อม', 'ครูบอล', '14 พ.ย. 69', 12, [
          ['น้องกันต์', 'กันต์ รุ่งเรือง', '', 'อายุ 5 ปี 8 เดือน · เรียนแล้ว 2/16 คาบ', 'present']]],
      ].filter(c => adm || c[2] === 'ครูแนน');
      const T = { present: 'มา', late: 'สาย', absent: 'ขาด' };
      const n = ALL.reduce((t, c) => t + c[5].length, 0);

      const cls = ALL.map(c => `<section class="cls">
        <header class="cls__h">
          <div class="cls__t"><b>${c[0]} · ${esc(c[1])}</b>
            <small>${adm ? c[2] + ' · ' : ''}${c[3]} · <span class="is-late">ค้าง ${c[4]} วัน</span> · ${c[5].length} คน</small></div>
          <button class="btn btn--primary btn--sm">บันทึกกิจกรรม</button>
        </header>
        ${c[5].map(r => `<div class="crow crow--act">
          ${face(r[0], 36)}
          <span class="crow__who"><b>${esc(r[0])} <em>${esc(r[1])}</em></b>
            <small>${esc(r[3])}</small>
            ${r[2] ? '<small class="warn">' + esc(r[2]) + '</small>' : ''}</span>
          <span class="crow__st">${r[4]
            ? `<span class="atag atag--${r[4]}">${T[r[4]]}</span>`
            : '<span class="atag atag--none">ยังไม่ได้เช็กชื่อ</span>'}</span>
        </div>`).join('')}
      </section>`).join('') + `<p class="fhint" style="margin:var(--sp-4) 0 var(--sp-2)">แท็บ "บันทึกแล้ว": การ์ดคาบที่มีรูปจะแสดงภาพย่อใต้สรุป กดดูเต็มจอได้</p>
        <section class="cls"><header class="cls__h"><div class="cls__t"><b>09:00–10:00 · ว่ายน้ำเบื้องต้น</b>
          <small>${adm ? 'ครูแนน · ' : ''}19 พ.ย. 69 · 2 คน · รูป 4</small></div>
          <button class="btn btn--ghost btn--sm">แก้ไข</button></header>
          <p class="cls__note">ฝึกท่าพื้นฐานและทบทวนของสัปดาห์ก่อน เด็กให้ความร่วมมือดี</p>
          <div class="cls__ph"><div class="pho">${['#3a7ca5', '#6b9e5b', '#3a7ca5', '#6b9e5b'].map(c =>
            `<span class="pho__t" style="background:${c}"></span>`).join('')}</div></div>
          <div class="crow crow--act">${face('น้องมะลิ', 36)}<span class="crow__who"><b>น้องมะลิ <em>มะลิวัลย์ รุ่งเรือง</em></b>
            <small>อายุ 7 ปี 8 เดือน · เรียนแล้ว 8/12 คาบ</small></span>
            <span class="crow__st"><span class="qln__stars">★★★★</span><span class="atag atag--present">มา</span></span></div></section>`;

      return `<div class="lstrip">
        <div class="lstrip__i lstrip__i--alert"><span class="lstrip__k">ค้างบันทึก</span>
          <span class="lstrip__v">${n}</span><span class="lstrip__n">นัดที่สอนแล้วยังไม่ได้บันทึก</span></div>
        <div class="lstrip__i"><span class="lstrip__k">ค้างนานสุด</span>
          <span class="lstrip__v lstrip__v--warn">${adm ? 110 : 49}</span><span class="lstrip__n">วัน</span></div>
        <div class="lstrip__i"><span class="lstrip__k">บันทึกแล้ว</span>
          <span class="lstrip__v">23</span><span class="lstrip__n">นัดที่เขียนบันทึกไว้แล้ว</span></div>
      </div>
      <div class="ftools">
        <div class="chipbar chipbar--tabs">
          <button class="chipbtn is-on">รอบันทึก <span class="chipbtn__n">${n}</span></button>
          <button class="chipbtn">บันทึกแล้ว <span class="chipbtn__n">23</span></button>
        </div>
        ${adm ? `<div class="ftools__right">
          <label class="whosel"><span class="whosel__k">ผู้สอน</span>
            <select class="field__input"><option>ทุกคน</option></select></label></div>` : ''}
      </div>
      <div class="notice notice--warn actwait">
        <span>มี ${adm ? 3 : 2} คนที่สอนแล้วแต่ยังไม่ได้เช็กชื่อ
          บันทึกกิจกรรมได้หลังเช็กชื่อว่ามาหรือสายแล้วเท่านั้น
          ส่วนเด็กที่ขาดจะไม่มีบันทึกกิจกรรม</span>
        <button class="btn btn--ghost btn--sm">ไปหน้าเช็กชื่อ</button>
      </div>
      <div class="attgrid">
        <div class="attmain">${cls}</div>
        <aside class="attside">
          <div class="panel">
            <div class="panel__h">ค้างบันทึก <span>${ALL.length} คาบ</span></div>
            <div class="attside__big">${n}<small>นัดที่รอบันทึก</small></div>
            ${adm ? `<div class="attside__t"><span>ครูแนน<small>ตั้งแต่ 8 ต.ค. 69</small></span><b>3</b></div>
            <div class="attside__t"><span>ครูบอล<small>ตั้งแต่ 14 พ.ย. 69</small></span><b>1</b></div>
            <div class="attside__t"><span>ครูมิ้นท์<small>ตั้งแต่ 8 ส.ค. 69</small></span><b>1</b></div>` : ''}
          </div>
          <div class="panel">
            <div class="panel__h">ค้างนานสุด <span>กดเพื่อบันทึก</span></div>
            ${ALL.slice(0, 3).map(c => `<button class="attside__care attside__go">
              ${face(c[5][0][0], 28)}
              <span class="qrow__b"><b>${esc(c[1])}</b>
                <small>${c[3]} · ${c[0].slice(0, 5)} · ${c[5].length} คน</small>
                <small class="${c[4] > 14 ? 'warn' : ''}">ค้าง ${c[4]} วัน</small></span>
            </button>`).join('')}
          </div>
        </aside>
      </div>`;
    });
});

// ─────────────────────────────── เด็กและผู้ปกครอง
['admin', 'parent'].forEach(role => {
  const list = role === 'parent' ? KIDS.filter(k => k.par === 'สุดา รุ่งเรือง') : KIDS;
  add(role, 'kids', role === 'admin' ? 'เด็กและผู้ปกครอง' : 'ข้อมูลบุตรหลาน',
    role === 'admin'
      ? 'การ์ดกะทัดรัดมีรูป สูง 150px แทนของเดิม 215px และได้แถบความคืบหน้าเพิ่มมา'
      : 'ผู้ปกครองเห็นเฉพาะบุตรหลานของตัวเอง แก้ไขข้อมูลได้',
    () => `${role === 'admin' ? `<div class="ftools">
      <div class="ftools__right" style="margin-right:auto">
        <input class="field__input ftools__q" type="search" placeholder="ค้นหาชื่อ ชื่อเล่น หรือเบอร์โทร">
      </div>
      <div class="ftools__right">
        <label class="whosel"><span class="whosel__k">จัดกลุ่ม</span>
          <select class="field__input"><option>ช่วงอายุ</option><option>คอร์สที่เรียน</option>
          <option>ผู้ปกครอง</option><option>เพศ</option><option>ไม่จัดกลุ่ม</option></select></label>
        <button class="btn btn--ghost btn--sm">เพิ่มเด็ก</button>
      </div>
    </div>
    <div class="ftools">
      <div class="chipbar chipbar--tabs">
        <button class="chipbtn is-on">เด็ก <span class="chipbtn__n">7</span></button>
        <button class="chipbtn">ผู้ปกครอง <span class="chipbtn__n">4</span></button>
      </div>
    </div>
    <div class="ghead"><b>อนุบาล</b><span>อายุ 5–6 ปี · 2 คน</span></div>
    <div class="kgrid">${KIDS.filter(k => k.y <= 6).map(k => kidCard(k)).join('')}</div>
    <div class="ghead"><b>ประถมต้น</b><span>อายุ 7–9 ปี · 3 คน</span></div>
    <div class="kgrid">${KIDS.filter(k => k.y >= 7 && k.y <= 9).map(k => kidCard(k)).join('')}</div>`
    : `<div class="kgrid">${list.map(k => kidCard(k)).join('')}</div>`}`);
});

// ─────────────────────────────── คอร์ส
add('admin', 'course', 'คอร์ส',
  'สองมุมมอง ตามเด็กกับตามคอร์ส ทั้งคู่มีแถบความคืบหน้า ตัวกรองกับปุ่มสร้างรายการอยู่แถวเดียวกัน แท็บชิดซ้าย ที่เหลือชิดขวา การ์ดคอร์สมีค่าสอนและปุ่มแก้ไข/ปิดการขายท้ายการ์ด',
  () => `<div class="ftools">
    <div class="segbar"><button class="segbar__btn is-on">ตามคอร์ส</button>
      <button class="segbar__btn">ตามเด็ก</button><button class="segbar__btn">ตามผู้สอน</button></div>
    <div class="ftools__right">
      <input class="field__input ftools__q" type="search" placeholder="ค้นหาเด็กหรือคอร์ส">
      <label class="whosel"><span class="whosel__k">หมวด</span>
        <select class="field__input"><option>ทั้งหมด (4)</option>
        <option>กีฬา (2)</option></select></label>
      <button class="btn btn--ghost btn--sm">เพิ่มคอร์ส</button>
      <button class="btn btn--primary btn--sm">ลงทะเบียน</button>
    </div>
  </div>
  <div class="kgrid">${COURSES.map(courseCard).join('')}</div>`);

add('admin', 'course2', 'คอร์ส — ตามเด็ก',
  'มุมมองเดียวกันแต่มองจากฝั่งเด็ก หนึ่งเด็กเห็นทุกคอร์สที่เรียนอยู่ หนึ่งคอร์สหนึ่งแถบ ในแอปมีลิงก์ เปลี่ยนผู้สอน/ลงนัด ต่อท้ายทุกคอร์ส และคอร์สเป็นค่าเริ่มต้นของหน้านี้',
  () => `<div class="ftools">
    <div class="segbar"><button class="segbar__btn">ตามคอร์ส</button>
      <button class="segbar__btn is-on">ตามเด็ก</button></div>
  </div>
  <div class="kgrid">${KIDS.slice(0, 6).map(k => kidCard(k)).join('')}</div>`);

add('admin', 'course3', 'คอร์ส — ตามผู้สอน',
  'มิติที่สาม ตอบว่าใครถือกี่คอร์ส แต่ละคอร์สมีเด็กกี่คน และงานกระจายกันดีไหม',
  () => {
    const max = Math.max.apply(null, TRAINERS.map(t => t.month)) || 1;
    return `<div class="ftools">
      <div class="segbar"><button class="segbar__btn">ตามคอร์ส</button>
        <button class="segbar__btn">ตามเด็ก</button>
        <button class="segbar__btn is-on">ตามผู้สอน</button></div>
      <div class="ftools__right">
        <label class="whosel"><span class="whosel__k">ช่วงเวลา</span>
          <select class="field__input"><option>เดือนนี้</option>
          <option>เดือนก่อน</option></select></label>
      </div>
    </div>

    <div class="panel" style="margin-bottom:var(--sp-4)">
      <div class="panel__h">ภาระงานเดือนนี้ <span>ใครว่างพอจะรับคอร์สใหม่</span></div>
      <div style="padding:var(--sp-3) var(--sp-4);display:flex;flex-direction:column;gap:var(--sp-3)">
        ${TRAINERS.map(t => `<div class="loadbar">
          ${face(t.n, 26)}
          <span class="loadbar__n">${esc(t.n)}</span>
          <span class="loadbar__t"><i style="width:${Math.round(t.month / max * 100)}%"></i></span>
          <span class="loadbar__v">${t.month} คาบ</span>
          <span class="loadbar__k">${
            t.month === 0 ? 'ว่างทั้งเดือน' : t.month >= max ? 'หนักสุด' : 'รับเพิ่มได้'}</span>
        </div>`).join('')}
      </div>
    </div>

    <div class="kgrid">${TRAINERS.map(loadCard).join('')}</div>`;
  });

// การ์ดของผู้ฝึกสอนกับผู้ปกครองแยกจากของผู้ดูแล เพราะเห็นแค่ส่วนของตัวเอง ที่ว่างเหลือจึงใส่รายละเอียดเต็ม
function trainerCourseCard(co, kids, mine, open) {
  return `<article class="kcard${open ? ' is-open' : ''}">
    <div class="kcard__top kcard__top--course"><div class="kcard__id"><b>${esc(co.c)}</b>
      <small>${esc(co.cat)} · ${co.total} ครั้ง · ครั้งละ 60 นาที</small></div>
      <span class="pchip pchip--ok">สอนอยู่</span></div>
    <p class="ccard__desc">คอร์สสำหรับเด็กเล็ก เน้นพื้นฐานและความปลอดภัย</p>
    <div class="tstats"><span class="tstats__g"><em>งานของฉัน</em><span class="tstats__r">
      <span><b>${mine.done}</b>สอนแล้ว</span><span><b>${mine.up}</b>นัดข้างหน้า</span>
      <span><b class="${mine.pend ? 'is-low' : 'is-none'}">${mine.pend}</b>รอบันทึก</span>
      <span><b>${kids.length}</b>เด็กทั้งคอร์ส</span></span></span></div>
    <div class="kcard__mini kcard__mini--roomy">
      <p class="tkid__h">เด็กที่ฉันสอนในคอร์สนี้ ${kids.length} คน</p>
      ${kids.map(k => `<div class="tkid"><div class="mini">${face(k.n, 22)}<span class="mini__n">${esc(k.n)}</span>
        ${bar(k.d, k.d + k.b, k.t)}<span class="mini__r${k.t - k.d - k.b <= 1 ? ' is-low' : ''}">${k.t - k.d - k.b}</span></div>
        <p class="tkid__m">เรียนไป ${k.d} จาก ${k.t} · ฉันสอน ${k.d}${k.pend ? ` · <span class="is-low">รอบันทึก ${k.pend}</span>` : ''} · นัดถัดไป ${k.next}</p>
        ${k.warn ? `<p class="acard__alert">${esc(k.warn)}</p>` : ''}
        <div class="xmore tkid__d"><dl class="fcourse__facts"><div><dt>ชื่อเต็ม</dt><dd>${esc(k.n.replace('น้อง', ''))} รุ่งเรือง</dd></div>
          <div><dt>อายุ</dt><dd>7 ปี</dd></div><div><dt>เริ่มเรียน</dt><dd>7 ก.ย. 69</dd></div>
          <div><dt>คอร์สเหลือ</dt><dd>${k.t - k.d - k.b} คาบ</dd></div></dl>
          <p class="tkid__h">คาบข้างหน้าของฉัน</p>
          <ul class="xlist"><li><span>14 ธ.ค. 69 09:00</span><span>สระว่ายน้ำ</span></li></ul>
          <p class="fcourse__last"><b>บันทึกล่าสุด 19 พ.ย. 69</b><br>ฝึกท่าพื้นฐานและทบทวนของสัปดาห์ก่อน เด็กให้ความร่วมมือดี<br><small>ทักษะ: การทรงตัว, ความมั่นใจ</small><br><small>เป้าหมายคาบหน้า: เพิ่มระยะเวลาการฝึกต่อเนื่องเป็น 10 นาที</small></p></div></div>`).join('')}
    </div>
    <div class="kcard__acts">
      <button class="linkbtn xbtn"><span>ดูรายละเอียดเด็ก</span><i></i></button>
    </div></article>`;
}

// ผู้ปกครอง: หนึ่งคอร์สต่อหนึ่งการ์ด ปิดไว้เห็นสรุป กดขยายเห็นวันเริ่ม ราคา บันทึกล่าสุด และรายการคาบ
function familyCourseCard(k, c, open) {
  const left = c.total - c.done - c.booked;
  return `<article class="kcard kcard--family${open ? ' is-open' : ''}">
    <div class="kcard__top kcard__top--course"><div class="kcard__id"><b>${esc(c.c)}</b>
      <small>${esc(k.n)} · ผู้สอน ครูแนน</small></div>
      <b class="${left <= 1 ? 'is-low' : ''}">เหลือ ${left} คาบ</b></div>
    ${bar(c.done, c.done + c.booked, c.total)}
    <div class="prog__f">สอนแล้ว ${c.done} · นัดไว้ ${c.booked} · ทั้งหมด ${c.total}</div>
    <div class="fnext"><span>นัดถัดไป</span><b>14 ธ.ค. 69 09:00</b></div>
    <div class="xmore">
      <dl class="fcourse__facts"><div><dt>เริ่มเรียน</dt><dd>7 ก.ย. 69</dd></div>
        <div><dt>ราคา</dt><dd>7,200 บาท</dd></div><div><dt>สถานะ</dt><dd>กำลังเรียน</dd></div></dl>
      <p class="kcard__more">ผลการฝึกและบันทึกรายคาบดูได้ที่ "ประวัติทั้งหมด"</p>
    </div>
    <div class="kcard__acts"><button class="linkbtn xbtn"><span>${open ? 'ย่อ' : 'ดูรายละเอียด'}</span><i></i></button>
      <button class="linkbtn">ประวัติทั้งหมด</button></div>
  </article>`;
}

// คอร์สที่ศูนย์เปิดสอนแต่ลูกยังไม่ได้ลงทะเบียน ให้ผู้ปกครองเห็นว่ามีอะไรให้เรียนบ้าง
function openCourseCard(co) {
  return `<article class="kcard kcard--family kcard--open">
    <div class="kcard__top kcard__top--course"><div class="kcard__id"><b>${esc(co.c)}</b>
      <small>${esc(co.cat)} · ${co.total} ครั้ง · ครั้งละ 60 นาที</small></div>
      <span class="pchip">ยังไม่ได้ลงทะเบียน</span></div>
    <p class="ccard__desc ccard__desc--clip">คอร์สสำหรับเด็กเล็ก เน้นพื้นฐานและความปลอดภัย</p>
    <div class="fnext"><span>ผู้สอน</span><b>${esc(co.trainer)}</b></div>
    <div class="kcard__acts"><button class="linkbtn xbtn"><span>ดูรายละเอียด</span><i></i></button></div>
  </article>`;
}

function familyCard(k) {
  return `<article class="kcard kcard--family">
    <div class="kcard__top">${face(k.n, 52)}<div class="kcard__id"><b>${esc(k.n)}</b>
      <small>${esc(k.full)}</small><small>เรียนอยู่ ${k.courses.length} คอร์ส</small></div>
      <span class="pchip pchip--warn">ค้าง 2,400</span></div>
    ${k.courses.map(c => `<section class="fcourse">
      <div class="prog__h"><span><b>${esc(c.c)}</b></span><b class="${c.total - c.done - c.booked <= 1 ? 'is-low' : ''}">เหลือ ${c.total - c.done - c.booked} คาบ</b></div>
      ${bar(c.done, c.done + c.booked, c.total)}
      <div class="prog__f">สอนแล้ว ${c.done} · นัดไว้ ${c.booked} · ทั้งหมด ${c.total}</div>
      <dl class="fcourse__facts"><div><dt>ผู้สอนประจำ</dt><dd>ครูแนน</dd></div>
        <div><dt>นัดถัดไป</dt><dd>14 ธ.ค. 69 09:00</dd></div>
        <div><dt>เริ่มเรียน</dt><dd>7 ก.ย. 69</dd></div></dl>
      <p class="fcourse__last"><b>คาบล่าสุด 19 พ.ย. 69</b> <span class="hrow__stars">★★★★</span><br>ฝึกท่าพื้นฐานและทบทวนของสัปดาห์ก่อน เด็กให้ความร่วมมือดี</p>
      <button class="linkbtn">ดูประวัติทั้งหมด</button></section>`).join('')}
  </article>`;
}

add('trainer', 'course', 'คอร์ส',
  'การ์ดของผู้ฝึกสอนแยกจากของผู้ดูแล เห็นรายชื่อเด็กทุกคนที่ตัวเองสอนในคอร์ส ความคืบหน้า นัดถัดไป และข้อควรระวังของเด็ก',
  () => `<div class="kgrid">${[
    trainerCourseCard(COURSES[0], [
      { n: 'น้องมะลิ', d: 8, b: 3, t: 12, pend: 2, next: '14 ธ.ค. 69 09:00', warn: 'แพ้อาหาร แพ้นมวัว' },
      { n: 'น้องปอ', d: 8, b: 3, t: 12, pend: 2, next: '14 ธ.ค. 69 09:00', warn: 'แพ้ยา แพ้ยาเพนนิซิลิน' }],
      { done: 16, up: 6, pend: 4 }, true),
    trainerCourseCard(COURSES[1], [
      { n: 'น้องฟาง', d: 5, b: 2, t: 8, pend: 2, next: 'ยังไม่มีนัดถัดไป' }],
      { done: 5, up: 2, pend: 2 })].join('')}</div>`);

add('parent', 'course', 'คอร์สของเรา',
  'หนึ่งคอร์สหนึ่งการ์ด เรียงคอร์สที่เรียนมากสุดขึ้นก่อน ปิดไว้เห็นสรุป กด ดูรายละเอียด เพื่อขยาย (การ์ดแรกแสดงตอนขยาย) ท้ายหน้ามีคอร์สอื่นที่เปิดสอนแต่ยังไม่ได้ลงทะเบียน พร้อมผู้สอน',
  () => `${KIDS.filter(k => k.par === 'สุดา รุ่งเรือง').map((k, i) => `
    <section class="xgroup"><div class="xhead">${face(k.n, 36)}<div><b>${esc(k.n)}</b>
      <small>${esc(k.full)} · เรียนอยู่ ${k.courses.length} คอร์ส</small></div></div>
      <div class="kgrid">${k.courses.slice().sort((a, b) => b.done - a.done)
        .map((c, j) => familyCourseCard(k, c, i === 0 && j === 0)).join('')}</div></section>`).join('')}
    <section class="xgroup"><div class="xhead xhead--plain"><div><b>คอร์สอื่นที่เปิดสอน</b>
      <small>1 คอร์ส · ยังไม่ได้ลงทะเบียน สนใจแจ้งศูนย์ได้เลย</small></div></div>
      <div class="kgrid">${openCourseCard(COURSES[2])}</div></section>`);

// ─────────────────────────────── ผู้ฝึกสอน
add('admin', 'trainer', 'ผู้ฝึกสอน',
  'แยกเป็นสองกลุ่ม: ต้องจัดการ (ค้างบันทึก ค้างจ่าย) กับงานข้างหน้า (วันนี้ นัดข้างหน้า เด็กที่ดูแล) สถิติสะสมเป็นบรรทัดรอง รูปผู้ฝึกสอนเพิ่ม/เปลี่ยนได้ในหน้ารายละเอียด',
  () => `<div class="ftools">
    <div class="chipbar chipbar--tabs">
      <button class="chipbtn is-on">ทำงานอยู่ <span class="chipbtn__n">3</span></button>
      <button class="chipbtn">พักงาน <span class="chipbtn__n">0</span></button>
    </div>
    <div class="ftools__right"><button class="btn btn--ghost btn--sm">เพิ่มผู้ฝึกสอน</button></div>
  </div>
  <div class="kgrid">${TRAINERS.map(trainerCard).join('')}</div>`);

// ─────────────────────────────── การเงิน
['admin', 'parent'].forEach(role => {
  add(role, 'income', role === 'admin' ? 'รับเงิน' : 'ค่าเรียน',
    'คิวงาน จึงเป็นแถว ปุ่มรับเงินอยู่บนแถวเลย',
    () => `<div class="lstrip">
      <div class="lstrip__i"><span class="lstrip__k">ค้างชำระ</span>
        <span class="lstrip__v lstrip__v--warn">${role === 'admin' ? '17,000' : '6,600'}</span>
        <span class="lstrip__n">${role === 'admin' ? '6 รายการ' : '3 รายการ'}</span></div>
      ${role === 'admin' ? `<div class="lstrip__i"><span class="lstrip__k">ผู้ปกครองที่ค้าง</span>
        <span class="lstrip__v">4</span><span class="lstrip__n">จากเด็ก 4 คน</span></div>` : ''}
      <div class="lstrip__i"><span class="lstrip__k">ค้างมากสุด</span>
        <span class="lstrip__v">${role === 'admin' ? '8,000' : '4,800'}</span>
        <span class="lstrip__n">${role === 'admin' ? 'น้องเดช · เตรียมความพร้อม' : 'น้องกันต์ · เตรียมความพร้อม'}</span></div>
      <div class="lstrip__i"><span class="lstrip__k">ค้างนานสุด</span>
        <span class="lstrip__v lstrip__v--warn">${role === 'admin' ? '68' : '58'}</span>
        <span class="lstrip__n">${role === 'admin' ? 'วัน · น้องฟาง' : 'วัน · น้องมะลิ'}</span></div>
      <div class="lstrip__i lstrip__i--alert"><span class="lstrip__k">ยังไม่ได้ตั้งราคา</span>
        <span class="lstrip__v">${role === 'admin' ? '2' : '1'}</span>
        <span class="lstrip__n">ต้องแก้ก่อนเก็บเงิน</span></div>
    </div>
    <div class="irows irows--wide">
      ${role === 'admin' ? `
      ${qhead(['เด็ก', 'คอร์ส', 'การชำระ', 'ค้างชำระ'], 'qln--inc')}
      ${[['สุดา รุ่งเรือง', '084-567-8901', '3 รายการ · ค้างรวม <b>6,600</b>', '<button class="btn btn--primary btn--sm">รับเงินทั้งหมด 6,600</button>',
          [['น้องกันต์', 'เตรียมความพร้อม', 50, 'ชำระแล้ว 4,800 จาก 9,600', 'รับล่าสุด 14 พ.ย. · เริ่ม 12 พ.ย.', '4,800', 'ค้าง 30 วัน'],
           ['น้องมะลิ', 'ว่ายน้ำเบื้องต้น', 75, 'ชำระแล้ว 5,400 จาก 7,200', 'รับล่าสุด 17 ต.ค. · เริ่ม 7 ก.ย.', '1,800', 'ค้าง 58 วัน']]],
         ['วิทยา ทองดี', '085-678-9012', '1 รายการ · ค้างรวม <b>8,000</b>', '<button class="btn btn--primary btn--sm">รับเงินทั้งหมด 8,000</button>',
          [['น้องเดช', 'เตรียมความพร้อม', 0, 'ชำระแล้ว 0 จาก 8,000', 'ยังไม่เคยรับเงิน · เริ่ม 19 พ.ย.', '8,000', 'ค้าง 25 วัน']]]]
        .map(g => `<section class="igrp"><header class="igrp__h">
          <span class="igrp__who"><b>${g[0]}</b><small>${g[1]}</small></span>
          <span class="igrp__n">${g[2]}</span>${g[3]}</header>
          ${g[4].map(r => qline(r[0], [[0, esc(r[0]), ''], [0, esc(r[1]), ''],
            [0, '<span class="iln__bar"><i style="width:' + r[2] + '%"></i></span>', r[3]],
            [0, '<span class="is-low">' + r[5] + '</span>', r[6], 'qln__c--n']],
            '<span class="iln__acts"><button class="irow__act irow__act--ghost">ประวัติ</button><button class="irow__act irow__act--go">รับเงิน</button></span>', 'qln--inc')).join('')}
        </section>`).join('')}` : `
      ${qhead(['เด็ก', 'คอร์ส', 'การชำระ', 'ค้างชำระ'], 'qln--inc')}
      ${[['น้องกันต์', 'เตรียมความพร้อม', 50, 'ชำระแล้ว 4,800 จาก 9,600', '4,800', 'ค้าง 34 วัน'],
         ['น้องมะลิ', 'ว่ายน้ำเบื้องต้น', 75, 'ชำระแล้ว 5,400 จาก 7,200', '1,800', 'ค้าง 62 วัน']]
        .map(r => qline(r[0], [[0, esc(r[0]), ''], [0, esc(r[1]), ''],
          [0, '<span class="iln__bar"><i style="width:' + r[2] + '%"></i></span>', r[3]],
          [0, '<span class="is-low">' + r[4] + '</span>', r[5], 'qln__c--n']],
          '<span class="iln__acts"><button class="irow__act irow__act--ghost">ประวัติ</button><button class="irow__act irow__act--go">QR จ่าย</button></span>', 'qln--inc')).join('')}`}
    </div>`);
});

['admin', 'trainer'].forEach(role => {
  add(role, 'payout', role === 'admin' ? 'จ่ายค่าสอน' : 'ค่าสอนของฉัน',
    role === 'admin' ? 'ติ๊กเลือกคาบแล้วจ่ายเป็นรอบ' : 'ผู้สอนดูอย่างเดียว ติ๊กเลือกไม่ได้',
    () => `<div class="lstrip">
      <div class="lstrip__i"><span class="lstrip__k">ค้างจ่าย</span>
        <span class="lstrip__v lstrip__v--warn">${role === 'admin' ? '7,500' : '4,600'}</span>
        <span class="lstrip__n">${role === 'admin' ? '13 คาบ' : '7 คาบ'}</span></div>
      ${role === 'admin' ? `<div class="lstrip__i"><span class="lstrip__k">ผู้สอนที่รอจ่าย</span>
        <span class="lstrip__v">2</span><span class="lstrip__n">คน</span></div>
      <div class="lstrip__i"><span class="lstrip__k">ค้างมากสุด</span>
        <span class="lstrip__v">4,600</span><span class="lstrip__n">ครูแนน</span></div>` : ''}
      <div class="lstrip__i"><span class="lstrip__k">ค้างนานสุด</span>
        <span class="lstrip__v lstrip__v--warn">49</span>
        <span class="lstrip__n">วัน${role === 'admin' ? ' · ครูแนน' : ''}</span></div>
      <div class="lstrip__i lstrip__i--alert"><span class="lstrip__k">คาบที่มีเด็กขาด</span>
        <span class="lstrip__v">1</span><span class="lstrip__n">ตรวจก่อนจ่าย</span></div>
    </div>
    <div class="ftools">
      <div class="chipbar chipbar--tabs">
        <button class="chipbtn is-on">ค้างจ่าย <span class="chipbtn__n">${role === 'admin' ? 13 : 7}</span></button>
        <button class="chipbtn">จ่ายแล้ว <span class="chipbtn__n">2</span></button>
      </div>
      ${role === 'admin' ? `<div class="ftools__right"><label class="whosel">
        <span class="whosel__k">ผู้ฝึกสอน</span><select class="field__input">
        <option>ครูแนน — ค้าง 7 คาบ</option></select></label></div>` : ''}
    </div>
    <div class="irows irows--wide">
      ${qhead(['วันเวลา', 'คอร์ส', 'เด็กในคาบ', 'สถานะ', 'ค่าสอน'],
        role === 'admin' ? 'qln--pay qln--pick' : 'qln--pay')}
      ${role === 'admin' ? `<section class="igrp"><header class="igrp__h">
        <span class="igrp__who"><b>ครูแนน</b></span>
        <span class="igrp__n">3 คาบ · ค้างรวม <b>2,000</b></span>
        <button class="btn btn--primary btn--sm">จ่ายทั้งหมด 2,000</button></header>` : ''}
      ${[['26 พ.ย. 69', '09:00–10:00', 'ว่ายน้ำเบื้องต้น', ['น้องมะลิ', 'น้องปอ'], 'มาครบ', '700'],
         ['23 พ.ย. 69', '13:00–13:45', 'ยิมนาสติกพื้นฐาน', ['น้องฟาง'], 'มาครบ', '600'],
         ['19 พ.ย. 69', '09:00–10:00', 'ว่ายน้ำเบื้องต้น', ['น้องมะลิ', 'น้องปอ'], 'ขาด 1 คน', '700']]
        .map(r => `<div class="qln qln--pay${role === 'admin' ? ' qln--pick' : ''}">
          <span class="qln__c"><b>${r[0]}</b><small>${r[1]}</small></span>
          <span class="qln__c"><b>${r[2]}</b><small>ครูแนน</small></span>
          <span class="qln__c qln__c--f">${r[3].map(k => face(k, 24)).join('')}
            <small>${r[3].join(' ')}</small></span>
          <span class="qln__c"><b class="${r[4].indexOf('ขาด') === 0 ? 'is-low' : ''}">${r[4]}</b>
            <small>เด็ก ${r[3].length} คน</small></span>
          <span class="qln__c qln__c--n"><b>${r[5]}</b><small>รายคาบ</small></span>
          ${role === 'admin' ? '<span class="iln__acts"><button class="irow__act irow__act--ghost">ประวัติ</button><button class="irow__act irow__act--go">จ่าย</button></span>' : ''}
        </div>`).join('')}
      ${role === 'admin' ? '</section>' : ''}
    </div>`);
});

add('admin', 'ledger', 'การเงินและบัญชี',
  'ของเดิมรู้จักรายจ่ายแค่ค่าสอน ตัวเลขคงเหลือจึงสูงเกินจริง และไม่แยกเงินที่รับมาแล้วแต่ยังไม่ได้สอน',
  () => hubHead('overview', true) + `
  <section class="panel alerts">
    <div class="panel__h">งานค้าง <span>4 เรื่องที่รอทำ</span></div>
    ${[['รายการประจำรอยืนยัน 1 รายการ', 'ค่าเช่า ค่าน้ำค่าไฟ ฯลฯ ยังไม่นับเป็นรายจ่ายจนกว่าจะยืนยัน', 'ไปยืนยัน'],
       ['รายจ่ายยังไม่แนบสลิป 2 รายการ', 'ต้องแนบให้ครบก่อนปิดเดือน', 'ไปแนบสลิป'],
       ['เงินโอนยังไม่ยืนยันว่าเข้าบัญชี 5 รายการ', 'เปิดแอปธนาคารดูแล้วติ๊กยืนยันที่แท็บบัญชี', 'ไปกระทบยอด'],
       ['เดือนที่ยังไม่ปิด 4 เดือน', 'พ.ย. 69 · ต.ค. 69 · ก.ย. 69 · ส.ค. 69', 'ไปปิดเดือน']]
      .map(([a, b, g]) => `<div class="qrow"><span style="flex:1;min-width:0">${a}<small>${b}</small></span>
        <button class="irow__act irow__act--go">${g}</button></div>`).join('')}
  </section>

  <div class="lstrip">
    <div class="lstrip__i"><span class="lstrip__k">รายรับ</span>
      <span class="lstrip__v lstrip__v--in">28,800</span><span class="lstrip__n">6 รายการ</span></div>
    <div class="lstrip__i"><span class="lstrip__k">รายจ่าย</span>
      <span class="lstrip__v lstrip__v--out">23,700</span><span class="lstrip__n">ค่าสอน 5,700 · อื่น 18,000</span></div>
    <div class="lstrip__i lstrip__i--net"><span class="lstrip__k">เงินสดคงเหลือ</span>
      <span class="lstrip__v">5,100</span><span class="lstrip__n">ตั้งแต่เริ่มใช้ระบบ 1 ส.ค. 69</span></div>
    <div class="lstrip__i lstrip__i--alert"><span class="lstrip__k">เงินรับล่วงหน้า</span>
      <span class="lstrip__v">12,000</span><span class="lstrip__n">ยังไม่ได้สอน ยังใช้ไม่ได้ · ณ วันนี้</span></div>
  </div>

  <div class="two" style="margin-bottom:var(--sp-4)">
    <div class="ltable"><table class="ltable__t">
      <caption class="ltable__cap">รายรับรายจ่ายแยกรายเดือน</caption>
      <thead><tr><th>เดือน</th><th class="num">รายรับ</th><th class="num">ค่าสอน</th>
        <th class="num">อื่น ๆ</th><th class="num">คงเหลือ</th></tr></thead>
      <tbody>
        <tr class="is-zero"><th>ม.ค. – ก.ค. 69</th><td class="num">–</td><td class="num">–</td>
          <td class="num">–</td><td class="num">–</td></tr>
        <tr><th>ส.ค. 69</th><td class="num">7,200</td><td class="num">1,500</td>
          <td class="num">4,500</td><td class="num">1,200</td></tr>
        <tr><th>ก.ย. 69</th><td class="num">10,800</td><td class="num">4,200</td>
          <td class="num">4,500</td><td class="num">2,100</td></tr>
        <tr><th>ต.ค. 69</th><td class="num">2,400</td><td class="num">–</td>
          <td class="num">4,500</td><td class="num is-neg">−2,100</td></tr>
        <tr><th>พ.ย. 69</th><td class="num">8,400</td><td class="num">–</td>
          <td class="num">4,500</td><td class="num">3,900</td></tr>
      </tbody>
      <tfoot><tr><th>รวม</th><td class="num">28,800</td><td class="num">5,700</td>
        <td class="num">18,000</td><td class="num">5,100</td></tr></tfoot>
    </table></div>

    <div class="panel">
      <div class="panel__h">ลูกหนี้คงค้าง <span>ณ วันนี้ แยกตามอายุหนี้</span></div>
      <div class="qrow"><span>ไม่เกิน 30 วัน<small>น้องเดช 8,000</small></span>
        <span class="qrow__n qrow__n--ok">8,000</span></div>
      <div class="qrow"><span>31–60 วัน<small>น้องกันต์ 4,800</small></span>
        <span class="qrow__n qrow__n--warn">4,800</span></div>
      <div class="qrow"><span>เกิน 60 วัน<small>น้องมะลิ 1,800 · น้องฟาง 2,400</small></span>
        <span class="qrow__n qrow__n--bad">4,200</span></div>
      <div class="qrow"><span><b>รวมลูกหนี้</b><small>6 รายการ</small></span>
        <span class="qrow__n qrow__n--bad">17,000</span></div>
      <div style="padding:var(--sp-2) var(--sp-4) var(--sp-3)">
        <button class="btn btn--ghost btn--sm">ไปหน้ารับเงิน</button></div>
    </div>
  </div>

  <div class="two">
    <div class="panel">
      <div class="panel__h">รายจ่ายแยกหมวด <span>ในช่วงที่เลือก</span></div>
      ${[['ค่าสอน', 'จ่ายให้ผู้ฝึกสอน 2 รอบ', '5,700', 'ok'],
         ['ค่าเช่าสถานที่', 'เดือนละ 3,000 · 4 เดือน', '12,000', 'warn'],
         ['ค่าน้ำค่าไฟ', 'เฉลี่ยเดือนละ 700', '2,800', 'warn'],
         ['อุปกรณ์และสื่อการสอน', 'ลูกบอล เสื่อ สีไม้', '3,200', 'warn']]
        .map(([a, b, n, k]) => `<div class="qrow"><span>${a}<small>${b}</small></span>
          <span class="qrow__n qrow__n--${k}">${n}</span></div>`).join('')}
      <div class="qrow"><span><b>รวมรายจ่าย</b></span>
        <span class="qrow__n qrow__n--bad">23,700</span></div>
    </div>

    <div class="panel">
      <div class="panel__h">เงินรับล่วงหน้า <span>รับมาแล้วแต่ยังไม่ได้สอน · ณ วันนี้</span></div>
      ${[['น้องพิม', 'ว่ายน้ำ · จ่ายครบ สอนไป 3 จาก 12 คาบ', '5,400'],
         ['น้องกันต์', 'เตรียมความพร้อม · สอนไป 2 จาก 16 คาบ', '3,600'],
         ['น้องปอ', 'ว่ายน้ำ · จ่ายครบ สอนไป 8 จาก 12 คาบ', '2,400'],
         ['น้องมะลิ', 'ว่ายน้ำ · สอนไป 8 จาก 12 คาบ', '600']]
        .map(([a, b, n]) => `<div class="qrow"><span>${a}<small>${b}</small></span>
          <span class="qrow__n qrow__n--warn">${n}</span></div>`).join('')}
      <div class="qrow"><span><b>รวมภาระค่าสอนคงค้าง</b>
        <small>ถ้าเลิกกิจการวันนี้ ต้องคืนหรือสอนให้ครบ</small></span>
        <span class="qrow__n qrow__n--bad">12,000</span></div>
      <div style="padding:var(--sp-2) var(--sp-4) var(--sp-3)">
        <p class="fhint">ไม่รวม 1 รายการที่ปิดไปกลางคัน (5,400 บาท)
          ผู้ดูแลต้องตัดสินใจเองว่าคืนหรือไม่</p></div>
    </div>
  </div>

  <p class="fhint fhint--foot">
    ลูกหนี้กับเงินรับล่วงหน้าเป็นภาพ ณ วันนี้ ไม่เปลี่ยนตามช่วงที่เลือก
    รายการละเอียดอยู่ในแท็บรายรับ รายจ่าย และค้าง ไฟล์ส่งออกอยู่ในแท็บภาษี
  </p>`);


// ─────────────────────────────── รายจ่าย
add('admin', 'ledgerin', 'การเงิน › รายรับ',
  'รายการที่รับแล้วตามช่วงที่เลือก แก้หรือรับเพิ่มทำที่หน้ารับเงิน แท็บนี้ไว้ดูและส่งออก',
  () => hubHead('in', true) + `
  <div class="lstrip lstrip--two">
    <div class="lstrip__i"><span class="lstrip__k">รายรับในช่วงนี้</span>
      <span class="lstrip__v lstrip__v--in">28,800</span><span class="lstrip__n">6 รายการ</span></div>
    <div class="lstrip__i"><span class="lstrip__k">ยังค้างชำระ ณ วันนี้</span>
      <span class="lstrip__v lstrip__v--warn">17,000</span><span class="lstrip__n">6 รายการ · ดูที่แท็บค้าง</span></div>
  </div>
  <div class="ftools ftools--tight">
    <p class="fhint" style="margin:0">รายการที่รับแล้ว แก้หรือรับเพิ่มทำที่หน้ารับเงิน</p>
    <div class="ftools__right"><button class="btn btn--ghost btn--sm">ไปหน้ารับเงิน</button></div>
  </div>
  <div class="irows">
    ${[['12 ธ.ค. 69', 'โอนเงิน', 'สุดา รุ่งเรือง', 'เตรียมความพร้อม · น้องกันต์ · อ้างอิง TRF-1201', '+4,800'],
       ['14 พ.ย. 69', 'โอนเงิน', 'สุดา รุ่งเรือง', 'ว่ายน้ำเบื้องต้น · น้องมะลิ · อ้างอิง TRF-1033', '+1,800'],
       ['17 ต.ค. 69', 'เงินสด', 'วิทยา ทองดี', 'ว่ายน้ำเบื้องต้น · น้องปอ · จ่ายครบทีเดียว', '+7,200']]
      .map(r => `<div class="crow crow--flat">
        <span class="crow__when"><b>${r[0]}</b><small>${r[1]}</small></span>
        <span class="crow__main"><b>${r[2]}</b><small>${r[3]}</small></span>
        <span class="crow__fee crow__fee--in">${r[4]}</span></div>`).join('')}
  </div>`);

add('admin', 'owed', 'การเงิน › ค้าง',
  'ลูกหนี้กับเงินรับล่วงหน้าเป็นภาพ ณ วันนี้ จึงไม่มีตัวกรองช่วงวันที่ในแท็บนี้ แจกแจงทีละคน',
  () => hubHead('owed', false) + `
  <div class="lstrip lstrip--two">
    <div class="lstrip__i"><span class="lstrip__k">ลูกหนี้คงค้าง</span>
      <span class="lstrip__v lstrip__v--out">17,000</span><span class="lstrip__n">6 รายการ · ณ 26 พ.ย. 69</span></div>
    <div class="lstrip__i"><span class="lstrip__k">เงินรับล่วงหน้า</span>
      <span class="lstrip__v">12,000</span><span class="lstrip__n">4 รายการ · ยังไม่ได้สอน</span></div>
  </div>
  <div class="two" style="margin-bottom:var(--sp-4)">
    <section class="panel">
      <div class="panel__h">ลูกหนี้ แยกตามอายุหนี้ <span>นับจากวันจ่ายครั้งล่าสุด หรือวันเริ่มเรียน</span></div>
      ${[['ไม่เกิน 30 วัน', 'ok', '8,000', [['น้องเดช', 12, '8,000']]],
         ['31–60 วัน', 'warn', '4,800', [['น้องกันต์', 41, '4,800']]],
         ['เกิน 60 วัน', 'bad', '4,200', [['น้องมะลิ', 74, '1,800'], ['น้องฟาง', 66, '2,400']]]]
        .map(([l, k, tot, items]) => `<div class="qrow qrow--head"><span><b>${l}</b>
            <small>${items.length} ราย</small></span><span class="qrow__n qrow__n--${k}">${tot}</span></div>
          ${items.map(([n, d, a]) => `<div class="qrow qrow--sub"><span>${n}<small>ค้างมา ${d} วัน</small></span>
            <span class="qrow__n">${a}</span></div>`).join('')}`).join('')}
      <div style="padding:var(--sp-2) var(--sp-4) var(--sp-3)">
        <button class="btn btn--ghost btn--sm">ไปหน้ารับเงิน</button></div>
    </section>
    <section class="panel">
      <div class="panel__h">เงินรับล่วงหน้า <span>รับมาแล้วแต่ยังไม่ได้สอน</span></div>
      ${[['น้องพิม', 'ว่ายน้ำ · จ่ายครบ สอนไป 3 จาก 12 คาบ', '5,400'],
         ['น้องกันต์', 'เตรียมความพร้อม · จ่ายบางส่วน สอนไป 2 จาก 16 คาบ', '3,600'],
         ['น้องปอ', 'ว่ายน้ำ · จ่ายครบ สอนไป 8 จาก 12 คาบ', '2,400'],
         ['น้องมะลิ', 'ว่ายน้ำ · จ่ายบางส่วน สอนไป 8 จาก 12 คาบ', '600']]
        .map(([a, b, n]) => `<div class="qrow"><span>${a}<small>${b}</small></span>
          <span class="qrow__n qrow__n--warn">${n}</span></div>`).join('')}
      <div class="qrow"><span><b>รวมภาระค่าสอนคงค้าง</b>
        <small>ถ้าเลิกกิจการวันนี้ ต้องคืนหรือสอนให้ครบ</small></span>
        <span class="qrow__n qrow__n--bad">12,000</span></div>
    </section>
  </div>`);

add('admin', 'tax', 'การเงิน › ภาษีและส่งออก',
  'สรุปเฉพาะที่ระบบมีข้อมูลจริง คือยอดหัก ณ ที่จ่ายของค่าสอนกับรายจ่าย ไม่คำนวณภาษีของศูนย์ เพราะอัตราและสิทธิลดหย่อนเปลี่ยนทุกปี',
  () => hubHead('tax', true) + `
  <div class="lstrip lstrip--three">
    <div class="lstrip__i"><span class="lstrip__k">ภาษีหัก ณ ที่จ่ายในช่วงนี้</span>
      <span class="lstrip__v">540</span><span class="lstrip__n">3 รายการ · ผู้รับ 2 ราย</span></div>
    <div class="lstrip__i"><span class="lstrip__k">ยอดก่อนหักที่เกี่ยวข้อง</span>
      <span class="lstrip__v">18,000</span><span class="lstrip__n">ฐานที่ใช้คิดภาษี</span></div>
    <div class="lstrip__i"><span class="lstrip__k">อัตราที่ตั้งไว้กับค่าสอน</span>
      <span class="lstrip__v">3%</span><span class="lstrip__n">ไม่ได้จด VAT</span></div>
  </div>
  <div class="two" style="margin-bottom:var(--sp-4)">
    <section class="panel">
      <div class="panel__h">แยกตามผู้รับเงิน <span>เอาไปทำใบรับรองหัก ณ ที่จ่าย</span></div>
      ${[['ครูแนน', '2 ครั้ง · ก่อนหัก 12,000', '360'], ['ช่างภาพ', '1 ครั้ง · ก่อนหัก 6,000', '180']]
        .map(([a, b, n]) => `<div class="qrow"><span>${a}<small>${b}</small></span>
          <span class="qrow__n qrow__n--warn">${n}</span></div>`).join('')}
      <div class="qrow"><span><b>รวมที่หักไว้</b></span><span class="qrow__n qrow__n--bad">540</span></div>
    </section>
    <section class="panel">
      <div class="panel__h">ส่งออกไฟล์ <span>CSV เปิดด้วย Excel ได้</span></div>
      ${[['รายการหัก ณ ที่จ่าย', 'วันที่ ผู้รับ ยอดก่อนหัก อัตรา ยอดที่หัก ยอดที่จ่ายจริง'],
         ['รายรับและรายจ่ายทั้งหมด', 'ทุกรายการในช่วงที่เลือก เรียงตามวันที่'],
         ['สรุปรายเดือน', 'รายรับ ค่าสอน รายจ่ายอื่น คงเหลือ']]
        .map(([a, b]) => `<div class="qrow"><span>${a}<small>${b}</small></span>
          <button class="btn btn--ghost btn--sm">ส่งออก</button></div>`).join('')}
      <div style="padding:var(--sp-2) var(--sp-4) var(--sp-3)">
        <p class="fhint">ระบบไม่คิดภาษีของศูนย์ให้ เพราะอัตราและสิทธิลดหย่อนเปลี่ยนทุกปีและขึ้นกับรูปแบบกิจการ
          ตั้งอัตราหัก ณ ที่จ่ายได้ที่แท็บตั้งค่า &gt; เงื่อนไขการจ้างผู้สอน</p>
      </div>
    </section>
  </div>`);

add('admin', 'expense', 'การเงิน › รายจ่าย',
  'ของใหม่ทั้งหน้า ตอนนี้ระบบรู้จักรายจ่ายแค่ค่าสอน ทำให้ตัวเลขคงเหลือสูงเกินจริงสี่เท่า',
  () => hubHead('out', true) + `
  <div class="notice notice--info" style="margin-bottom:var(--sp-3)">
    ค่าสอนที่จ่ายแล้วในช่วงนี้ 5,700 บาท ไม่ได้อยู่ในรายการข้างล่าง ระบบนับให้เองจากหน้าจ่ายค่าสอน
    <button class="btn btn--ghost btn--sm" style="margin-left:var(--sp-2)">ไปหน้าจ่ายค่าสอน</button>
  </div>
  <div class="ftools">
    <div class="chipbar chipbar--tabs">
      <button class="chipbtn is-on">ทั้งหมด <span class="chipbtn__n">6</span></button>
      <button class="chipbtn">ค่าเช่า <span class="chipbtn__n">2</span></button>
      <button class="chipbtn">อุปกรณ์ <span class="chipbtn__n">2</span></button>
      <button class="chipbtn">สาธารณูปโภค <span class="chipbtn__n">2</span></button>
    </div>
    <div class="ftools__right">
      <input class="field__input ftools__q" type="search" placeholder="ค้นหารายการหรือผู้รับ">
    </div>
  </div>

  <div class="lstrip">
    <div class="lstrip__i"><span class="lstrip__k">รายจ่ายเดือนนี้</span>
      <span class="lstrip__v lstrip__v--out">5,520</span><span class="lstrip__n">3 รายการ</span></div>
    <div class="lstrip__i"><span class="lstrip__k">ประจำทุกเดือน</span>
      <span class="lstrip__v">3,799</span><span class="lstrip__n">3 รายการ · ตั้งไว้ที่แท็บตั้งค่า</span></div>
    <div class="lstrip__i"><span class="lstrip__k">ยังไม่แนบหลักฐาน</span>
      <span class="lstrip__v lstrip__v--warn">2</span><span class="lstrip__n">ต้องมีก่อนปิดเดือน</span></div>
  </div>

  <section class="panel" style="margin-bottom:var(--sp-4)">
    <div class="panel__h">รอยืนยัน <span>รายการประจำ ยังไม่นับเป็นรายจ่าย</span></div>
    ${[['ค่าเช่าสถานที่', '5 ธ.ค. 69 · บจก.ที่ดินสุขุมวิท', '3,000'],
       ['ค่าน้ำค่าไฟ', '8 ธ.ค. 69 · การไฟฟ้านครหลวง · รอยอดจริง', '—']]
      .map(([a, b, n]) => `<div class="qrow">
        <span style="flex:1;min-width:0">${a}<small>${b}</small></span>
        <span class="qrow__n qrow__n--warn">${n}</span>
        <button class="irow__act irow__act--go" style="margin-left:var(--sp-2)">ยืนยัน</button>
      </div>`).join('')}
    <div style="padding:var(--sp-3) var(--sp-4)">
      <p class="fhint">ร่างยังไม่นับเป็นรายจ่ายจนกว่าจะกดยืนยัน
        เพราะค่าน้ำค่าไฟไม่เท่ากันทุกเดือน ถ้าลงให้เองด้วยยอดเดิมตัวเลขจะเพี้ยน</p>
    </div>
  </section>

  <div class="irows">
    ${EXPENSES.map((e, i) => `<div class="irow">
      <div class="irow__open irow__open--flat">
        <span class="irow__who">${esc(e[1])}
          <small>${esc(e[2])} · ${esc(e[4])} · ${esc(e[3])}</small></span>
        <span class="irow__num"><b>${e[5].toLocaleString()}</b>
          <small>${esc(e[0])}</small></span>
      </div>
      ${i < 2 ? '<button class="irow__act">แนบสลิป</button>'
        : '<button class="irow__act irow__act--ghost">ดูสลิป</button>'}
    </div>`).join('')}
  </div>

  <p class="fhint fhint--foot">
    หมวดแก้ได้ที่แท็บตั้งค่า รายการที่ตั้งเป็นประจำเดือนจะขึ้นให้ยืนยันทุกเดือน
    ไม่ได้ลงบัญชีเองโดยไม่ถาม ยกเว้นรายการที่ยอดคงที่และตั้งให้ยืนยันอัตโนมัติไว้
  </p>`);

// ─────────────────────────────── ตั้งค่า
add('admin', 'set', 'ตั้งค่า',
  'รวมค่าตั้งที่กระจายอยู่สามที่มาไว้ที่เดียว ผู้ใช้งานย้ายมาเป็นแท็บหนึ่ง',
  () => `<div class="set">
    ${setNav(SET_APP, 'กฎของศูนย์')}
    <div class="panel">
      <div class="panel__h">กฎของศูนย์ <span>ของใหม่ ตอนนี้ยังไม่มีที่ตั้ง</span></div>
      <div style="padding:var(--sp-3) var(--sp-4)">
        <div class="fieldrow"><span class="fieldrow__k">เด็กขาดเรียน
          <small>ขาดแล้วทำยังไงกับคาบนั้น</small></span>
          <select class="field__input"><option>ถามทุกครั้ง ให้ผู้ดูแลระบบตัดสิน</option>
          <option>แจ้งล่วงหน้าได้คาบชดเชยอัตโนมัติ</option><option>ตัดคาบเสมอ</option></select></div>
        <div class="fieldrow"><span class="fieldrow__k">เด็กไม่มาทั้งคาบ
          <small>จ่ายค่าสอนให้ผู้สอนหรือไม่</small></span>
          <select class="field__input"><option>จ่ายตามปกติ</option><option>ไม่จ่าย</option>
          <option>ถามทุกครั้ง</option></select></div>
        <div class="fieldrow"><span class="fieldrow__k">เตือนคอร์สใกล้หมด
          <small>เหลือกี่คาบถึงจะเตือน</small></span>
          <select class="field__input"><option>เหลือ 2 คาบ</option><option>เหลือ 1 คาบ</option></select></div>
        <div class="fieldrow"><span class="fieldrow__k">อายุของการลงทะเบียน
          <small>ตอนนี้เก็บไว้แต่ยังไม่มีใครอ่าน</small></span>
          <select class="field__input"><option>ไม่จำกัด</option><option>6 เดือน</option>
          <option>1 ปี</option></select></div>
      </div>
    </div>
  </div>`);

add('admin', 'hire', 'การเงิน › ตั้งค่า › เงื่อนไขการจ้างผู้สอน',
  'เลือกรูปแบบได้ตามจริง ตั้งเป็นค่ากลางของศูนย์แล้วทับเป็นรายคนได้',
  () => hubHead('settings', false) + `<div class="set">
    ${setNav(SET_FIN, 'เงื่อนไขการจ้างผู้สอน')}
    <div style="display:flex;flex-direction:column;gap:var(--sp-4);min-width:0">
      <div class="panel">
        <div class="panel__h">รูปแบบการจ้าง <span>ค่ากลางของศูนย์</span></div>
        <div class="picks" style="padding:var(--sp-3) var(--sp-4);margin:0">
          ${HIRE.map((h, i) => `<label class="pick${h[4] === 'off' ? ' is-off' : ''}">
            <input type="radio" name="hire"${i === 0 ? ' checked' : ''}${
              h[4] === 'off' ? ' disabled' : ''}>
            <span class="pick__b"><span class="pick__t">${h[1]}
              ${h[3] ? `<span class="pchip pchip--${h[4] === 'off' ? 'alert' : 'ok'}">${
                h[3]}</span>` : ''}</span>
              <span class="pick__d">${h[2]}</span></span>
          </label>`).join('')}
        </div>
      </div>

      <div class="panel">
        <div class="panel__h">เงื่อนไขเพิ่มเติม <span>ใช้ร่วมกับทุกรูปแบบ</span></div>
        <div style="padding:var(--sp-3) var(--sp-4)">
          <div class="fieldrow"><span class="fieldrow__k">ภาษีหัก ณ ที่จ่าย
            <small>ปรึกษาผู้ทำบัญชีก่อนว่ากิจการเข้าเงื่อนไขไหม</small></span>
            <select class="field__input"><option>ไม่หัก</option><option>หัก 3%</option>
            <option>หัก 5%</option><option>กำหนดเอง</option></select></div>
          <div class="fieldrow"><span class="fieldrow__k">เด็กไม่มาทั้งคาบ
            <small>ผู้สอนมารอแล้วไม่มีใครมา</small></span>
            <select class="field__input"><option>จ่ายเต็ม</option><option>จ่ายครึ่ง</option>
            <option>ไม่จ่าย</option><option>ถามทุกครั้ง</option></select></div>
          <div class="fieldrow"><span class="fieldrow__k">คาบที่สอนแทน
            <small>จ่ายใครระหว่างคนสอนจริงกับผู้สอนประจำ</small></span>
            <select class="field__input"><option>จ่ายคนที่สอนจริง</option>
            <option>จ่ายผู้สอนประจำ ให้ไปตกลงกันเอง</option></select></div>
          <div class="fieldrow"><span class="fieldrow__k">ค่าเดินทางต่อคาบ</span>
            <input class="field__input" value="0"></div>
          <div class="fieldrow"><span class="fieldrow__k">ขั้นต่ำต่อเดือน
            <small>ได้ไม่ถึงให้เติมให้ถึง</small></span>
            <input class="field__input" value="ไม่กำหนด"></div>
        </div>
      </div>

      <div class="panel">
        <div class="panel__h">ทับเป็นรายคน <span>ใครไม่ตั้งใช้ค่ากลาง</span></div>
        ${[['ครูแนน', 'รายคาบ · ว่ายน้ำ 700 แทน 500 · หัก 3%'],
           ['ครูบอล', 'ใช้ค่ากลาง'],
           ['ครูมิ้นท์', 'เงินเดือน 12,000 + คาบเกิน 20 คาบละ 400']]
          .map(([n, d]) => `<div class="qrow">
            <span class="qface">${face(n, 26)}</span>
            <span style="flex:1;margin-left:var(--sp-2);min-width:0">${n}<small>${d}</small></span>
            <button class="irow__act">แก้ไข</button></div>`).join('')}
      </div>
    </div>
  </div>`);

add('admin', 'acct', 'การเงิน › บัญชี (ปิดเดือน กระทบยอด ยอดยกมา)',
  'สามอย่างที่ขาดแล้วทำให้ตัวเลขผิด ยอดตั้งต้น การล็อกเดือน และการยืนยันว่าเงินเข้าจริง',
  () => hubHead('acct', false) + `<div class="set set--solo">
    <div style="display:flex;flex-direction:column;gap:var(--sp-4);min-width:0">
      <!-- ยอดยกมาตั้งที่หน้าเริ่มต้นระบบ ไม่ได้ตั้งซ้ำที่นี่
           มันเป็นของที่ใส่ครั้งเดียวตอนย้ายเข้าระบบ ไม่ใช่ค่าที่ปรับเรื่อย ๆ
           จึงควรอยู่คู่กับขั้นตอนอื่นของการย้ายเข้า ตรงนี้แค่แสดงว่าตั้งอะไรไว้
           ช่องกรอกสองที่สำหรับค่าเดียวกันจะเพี้ยนกันวันใดวันหนึ่ง -->
      <div class="panel">
        <div class="panel__h">ยอดยกมา <span>ตั้งที่หน้าเริ่มต้นระบบ</span></div>
        <div style="padding:var(--sp-3) var(--sp-4)">
          <div class="fieldrow"><span class="fieldrow__k">เริ่มใช้ระบบวันที่</span>
            <span><b>1 ส.ค. 2569</b></span></div>
          <div class="fieldrow"><span class="fieldrow__k">เงินสดและเงินฝากยกมา</span>
            <span><b>45,000</b></span></div>
          <div class="fieldrow"><span class="fieldrow__k">ลูกหนี้ยกมา</span>
            <span><b>8,200</b></span></div>
          <div class="fieldrow"><span class="fieldrow__k">ภาระค่าสอนคงค้างยกมา</span>
            <span><b>16,400</b></span></div>
          <button class="btn btn--ghost btn--sm">ไปหน้าเริ่มต้นระบบ</button>
        </div>
      </div>

      <!-- เดือนล่าสุดอยู่บน คนดูเดือนที่เพิ่งผ่านบ่อยที่สุด
           เดือนที่ปิดแล้วปุ่มเป็น "เปิดใหม่" ไม่ใช่ "ล็อก" เพราะปุ่มควรบอกว่า
           กดแล้วจะเกิดอะไร ไม่ใช่บอกว่าตอนนี้เป็นสถานะอะไร สถานะอยู่ในบรรทัดเล็กแล้ว -->
      <div class="panel">
        <div class="panel__h">ปิดเดือน <span>ล็อกแล้วบันทึกย้อนหลังเข้าเดือนนั้นไม่ได้</span></div>
        ${[['ธ.ค. 69', 'เดือนปัจจุบัน', ''],
           ['พ.ย. 69', 'ยังไม่ปิด · มี 2 รายการยังไม่ยืนยันเงินเข้า · ยังไม่แนบสลิป 3 รายการ',
            'ไปจัดการที่แท็บรายจ่าย'],
           ['ต.ค. 69', 'ยังไม่ปิด', 'ปิดเดือน'],
           ['ก.ย. 69', 'ปิดแล้ว · 31 ต.ค. 69', 'เปิดใหม่']]
          .map(([m, d, b]) => `<div class="qrow"><span>${m}<small>${d}</small></span>
            ${b ? `<button class="irow__act${b === 'เปิดใหม่' || (b === 'ปิดเดือน' && /ยืนยัน/.test(d))
                      ? '' : ' irow__act--go'}">${b}</button>`
                : '<span class="irow__tag">กำลังเดิน</span>'}</div>`).join('')}
        <p class="fhint" style="padding:var(--sp-2) var(--sp-4) var(--sp-3)">
          ปิดได้เฉพาะเดือนที่ผ่านไปแล้ว ปิดเดือนที่ยังเดินอยู่คือล็อกตัวเองไม่ให้บันทึกเงินของวันนี้
          เปิดใหม่ได้แต่ต้องบอกเหตุผล เพราะตัวเลขที่สรุปไปแล้วจะเปลี่ยน
        </p>
      </div>

      <div class="panel">
        <div class="panel__h">กระทบยอดธนาคาร <span>ยืนยันว่าเงินเข้าบัญชีจริง</span></div>
        <div class="qrow"><span>ยอดที่บันทึกว่าโอนแล้ว<small>พ.ย. 69 · 5 รายการ</small></span>
          <span class="qrow__n">8,400</span></div>
        <div class="qrow"><span>ยืนยันแล้วว่าเงินเข้า<small>3 รายการ</small></span>
          <span class="qrow__n qrow__n--ok">6,000</span></div>
        <!-- รายการที่ยังไม่ยืนยันแจกแจงทีละรายการพร้อมปุ่มติ๊ก
             บอกแค่ยอดรวมแล้วไม่มีที่ให้ติ๊ก คนจะรู้ว่ามีปัญหาแต่ทำอะไรต่อไม่ได้ -->
        <div class="qrow"><span>ยังไม่ได้ยืนยัน<small>2 รายการ</small></span>
          <span class="qrow__n qrow__n--warn">2,400</span></div>
        ${[['น้องกันต์', '3 ธ.ค. 69 · อ้างอิง TRF-2201', 1800],
           ['น้องฟาง', '4 ธ.ค. 69 · อ้างอิง TRF-2208', 600]]
          .map(([n, d, a]) => `<div class="qrow">
            <span style="flex:1;min-width:0">${n}<small>${d}</small></span>
            <span class="qrow__n">${a.toLocaleString()}</span>
            <button class="irow__act irow__act--go"
              style="margin-left:var(--sp-2)">เงินเข้าแล้ว</button></div>`).join('')}
        <p class="fhint" style="padding:var(--sp-2) var(--sp-4) var(--sp-3)">
          ระบบไม่ได้เชื่อมกับบัญชีธนาคาร การยืนยันคือคนเปิดแอปธนาคารดูแล้วติ๊กเอง
          มีไว้กันสลิปปลอมและกรณีโอนไม่สำเร็จแต่สลิปขึ้นแล้ว
          เงินสดไม่ต้องยืนยันเพราะเงินอยู่ในมือ</p>
      </div>
    </div>
  </div>`);

add('admin', 'subst', 'เปลี่ยนผู้สอน และสอนแทน',
  'สองเรื่องคนละแบบ สอนแทนคือครั้งเดียว เปลี่ยนผู้สอนคือทั้งคอร์สตั้งแต่วันที่กำหนด',
  () => `<div class="two">
    <div class="panel">
      <div class="panel__h">สอนแทนครั้งเดียว <span>เปิดจากคาบในตารางนัด</span></div>
      <div style="padding:var(--sp-3) var(--sp-4)">
        <div class="duebar">
          <span class="duebar__k">คาบที่จะเปลี่ยน</span>
          <span class="duebar__v" style="font-size:var(--t-base)">ว่ายน้ำเบื้องต้น</span>
          <span class="duebar__u">พฤ. 26 พ.ย. 09:00–10:00 · เด็ก 2 คน</span>
        </div>
        <div class="fieldrow"><span class="fieldrow__k">ผู้สอนประจำ</span>
          <span style="display:flex;align-items:center;gap:var(--sp-2)">
            ${face('ครูแนน', 26)}<b>ครูแนน</b>
            <span class="pchip pchip--warn">ลาป่วย</span></span></div>
        <div class="fieldrow"><span class="fieldrow__k">ให้ใครสอนแทน
          <small>ขึ้นเฉพาะคนที่สอนคอร์สนี้ได้และเวลาว่าง</small></span>
          <select class="field__input"><option>ครูมิ้นท์ — ว่างทั้งวัน</option>
          <option>ครูบอล — ชนกับคาบ 10:30</option></select></div>
        <div class="fieldrow"><span class="fieldrow__k">เหตุผล</span>
          <input class="field__input" value="ครูแนนลาป่วย"></div>
        <div class="fieldrow"><span class="fieldrow__k">ค่าสอนคาบนี้จ่ายใคร</span>
          <select class="field__input"><option>ครูมิ้นท์ คนที่สอนจริง</option>
          <option>ครูแนน ผู้สอนประจำ</option></select></div>
        <p class="fhint">บันทึกไว้ว่าเป็นคาบสอนแทน ประวัติของคาบยังเห็นว่าเดิมเป็นของครูแนน
          ค่าสอนไปตามที่เลือก ไม่ได้เดาให้</p>
      </div>
    </div>

    <div class="panel">
      <div class="panel__h">เปลี่ยนผู้สอนทั้งคอร์ส <span>เปิดจากการ์ดคอร์ส</span></div>
      <div style="padding:var(--sp-3) var(--sp-4)">
        <div class="duebar">
          <span class="duebar__k">คอร์ส</span>
          <span class="duebar__v" style="font-size:var(--t-base)">เตรียมความพร้อม</span>
          <span class="duebar__u">เด็ก 2 คน · เหลืออีก 4 คาบ</span>
        </div>
        <div class="fieldrow"><span class="fieldrow__k">จาก</span>
          <span style="display:flex;align-items:center;gap:var(--sp-2)">
            ${face('ครูบอล', 26)}<b>ครูบอล</b></span></div>
        <div class="fieldrow"><span class="fieldrow__k">เป็น</span>
          <select class="field__input"><option>ครูแนน — สอนคอร์สนี้ได้</option>
          <option>ครูมิ้นท์ — ไม่ได้ลงทะเบียนสอนคอร์สนี้</option></select></div>
        <div class="fieldrow"><span class="fieldrow__k">มีผลกับคาบไหน</span>
          <select class="field__input"><option>คาบในอนาคตทั้งหมด (4 คาบ)</option>
          <option>ตั้งแต่วันที่กำหนด</option><option>เฉพาะคาบที่เลือกเอง</option></select></div>
        <div class="notice notice--warn" style="margin-top:var(--sp-3)">
          ไม่แตะคาบที่สอนไปแล้ว เพราะเป็นประวัติจริงและผูกกับค่าสอนที่จ่ายไปแล้ว
          <br>ตรวจแล้วพบว่า <b>2 คาบชนกับตารางของครูแนน</b> ต้องย้ายเวลาก่อนถึงจะเปลี่ยนได้
        </div>
        <p class="fhint">อัตราค่าสอนจะใช้ของครูแนนตั้งแต่คาบที่เปลี่ยน คาบเก่าคงอัตราเดิมไว้</p>
      </div>
    </div>
  </div>`);


// ─────────────────────────────── ติดตั้งครั้งแรก
add('admin', 'setup', 'ตัวช่วยติดตั้งครั้งแรก',
  'ศูนย์เปิดมาก่อนแล้ว ของค้างกลางคันต้องยกเข้ามาให้ครบ ไม่งั้นตัวเลขผิดตั้งแต่วันแรก',
  () => `<div class="two">
    <div class="panel">
      <div class="panel__h">ขั้นตอน <span>ทำไม่ครบก็เริ่มใช้ได้ แต่ตัวเลขจะยังไม่ตรง</span></div>
      ${[['ข้อมูลศูนย์และที่เก็บข้อมูล', 'ชื่อ เลขผู้เสียภาษี ชีตที่จะใช้', 'done'],
         ['บัญชีผู้ใช้งาน', 'ผู้ดูแล 1 · ผู้สอน 3 · ผู้ปกครอง 4', 'done'],
         ['ผู้ปกครองและเด็ก', 'นำเข้า 4 ครอบครัว เด็ก 7 คน', 'done'],
         ['คอร์สของศูนย์', 'สร้าง 4 คอร์ส ตั้งราคาและค่าสอน', 'done'],
         ['ลงทะเบียนเด็กเข้าคอร์ส', 'เหลืออีก 2 รายการที่ยังไม่ใส่คาบที่เรียนไปแล้ว', 'now'],
         ['นัดที่นัดไว้แล้ว', 'ยังไม่ได้ลง 11 คาบของเดือนหน้า', 'todo'],
         ['ยอดยกมาทางการเงิน', 'เงินสด ลูกหนี้ ภาระค่าสอนคงค้าง', 'todo'],
         ['ตรวจและเริ่มใช้จริง', 'กำหนดวันเริ่มใช้ระบบ', 'todo']]
        .map(([t, d, st], i) => `<div class="qrow">
          <span class="step__n step__n--${st}">${st === 'done' ? '✓' : i + 1}</span>
          <span style="flex:1;margin-left:var(--sp-2);min-width:0">${t}<small>${d}</small></span>
          ${st === 'now' ? '<button class="irow__act irow__act--go">ทำต่อ</button>'
            : st === 'todo' ? '<span class="irow__tag">รอ</span>' : ''}
        </div>`).join('')}
    </div>

    <div class="panel">
      <div class="panel__h">ขั้นที่ 5 · ลงทะเบียนเด็กเข้าคอร์ส <span>จุดที่คนพลาดบ่อยที่สุด</span></div>
      <div style="padding:var(--sp-3) var(--sp-4)">
        <div class="fieldrow"><span class="fieldrow__k">เด็ก</span>
          <span style="display:flex;align-items:center;gap:var(--sp-2)">
            ${face('น้องมะลิ', 26)}<b>น้องมะลิ</b></span></div>
        <div class="fieldrow"><span class="fieldrow__k">คอร์ส</span>
          <select class="field__input"><option>ว่ายน้ำเบื้องต้น — 12 คาบ 7,200 บาท</option></select></div>
        <div class="fieldrow"><span class="fieldrow__k">เริ่มเรียนเมื่อ</span>
          <input class="field__input" type="date" value="2026-09-07"></div>
        <div class="fieldrow"><span class="fieldrow__k">เรียนไปแล้วกี่คาบ
          <small>ก่อนเริ่มใช้ระบบ ไม่ต้องลงนัดย้อนหลัง</small></span>
          <input class="field__input" value="5"></div>
        <div class="fieldrow"><span class="fieldrow__k">จ่ายมาแล้วเท่าไหร่
          <small>ยกมาเป็นยอด ไม่นับเป็นรายรับใหม่</small></span>
          <input class="field__input" value="3,600"></div>

        <div class="notice notice--info" style="margin-top:var(--sp-3)">
          ระบบจะคิดให้ว่า <b>เหลือ 7 คาบ</b> และ <b>ค้างชำระ 3,600</b>
          โดยไม่ต้องสร้างนัดย้อนหลังปลอม ๆ
        </div>
        <p class="fhint">
          ถ้าสร้างนัดย้อนหลังแทน จะกลายเป็นคาบที่ยังไม่ได้จ่ายค่าสอน
          แล้วหน้าจ่ายค่าสอนจะขึ้นยอดค้างให้ครูทั้งที่จ่ายไปนานแล้ว
        </p>
      </div>
    </div>
  </div>

  <div class="panel" style="margin-top:var(--sp-4)">
    <div class="panel__h">วันเริ่มใช้ระบบ <span>เส้นแบ่งระหว่างของยกมากับของจริง</span></div>
    <div style="padding:var(--sp-3) var(--sp-4)">
      <div class="fieldrow"><span class="fieldrow__k">กำหนดเป็นวันที่</span>
        <input class="field__input" type="date" value="2026-12-01"></div>
      <p class="fhint">
        ก่อนวันนี้ถือเป็นยอดยกมาทั้งหมด ไม่ขึ้นในรายงานรายรับรายจ่าย
        และคาบก่อนวันนี้จะไม่ถูกนับเป็นงานค้างเช็กชื่อ
        ซึ่งแก้ปัญหาที่ไม่งั้นวันแรกจะมีคาบค้างเป็นร้อยรายการ
      </p>
    </div>
  </div>`);

// ─────────────────────────────── ข้อมูลส่วนบุคคล (PDPA)
add('admin', 'privacy', 'ตั้งค่า — ข้อมูลส่วนบุคคล',
  'ความยินยอมของผู้ปกครอง คำขอใช้สิทธิ์ที่นับกำหนด 30 วัน สำเนาข้อมูล และประวัติการใช้งานระบบ',
  () => {
    const row = (n, sub, chip, cls, acts) => `<div class="pvrow">
      <div class="pvrow__main"><div class="pvrow__name">${n}</div><div class="pvrow__sub">${sub}</div></div>
      <span class="pchip ${cls}">${chip}</span>
      <span class="pvrow__act">${acts}</span></div>`;
    const btn = t => `<button class="btn btn--ghost btn--sm">${t}</button>`;
    return `<div class="set">
    ${setNav(SET_APP, 'ข้อมูลส่วนบุคคล')}
    <div class="set__body"><div class="uhost"><div class="pgrid">
      <div class="pgrid__col">
        <div class="panel">
          <div class="panel__h">ความยินยอมของผู้ปกครอง <span>ประกาศฉบับ 1.0 · ยินยอมแล้ว 2 · ต้องตาม 2</span></div>
          <div class="panel__b"><div class="pvrows">
            ${row('วิทยา ทองดี', '2 คน', 'ยังไม่มีบันทึก', 'pchip--muted', btn('บันทึกว่ายินยอม') + btn('สำเนา'))}
            ${row('สุดา รุ่งเรือง', '2 คน', 'ยังไม่มีบันทึก', 'pchip--muted', btn('บันทึกว่ายินยอม') + btn('สำเนา'))}
            ${row('กมล ใจงาม', '1 คน · 28 ธ.ค. 69', 'ยินยอมแล้ว', 'pchip--ok', btn('ถอน') + btn('สำเนา'))}
            ${row('ณิชา แสงทอง', '2 คน · 28 ธ.ค. 69', 'ยินยอมแล้ว', 'pchip--ok', btn('ถอน') + btn('สำเนา'))}
          </div></div>
        </div>
      </div>
      <div class="pgrid__col">
        <div class="panel">
          <div class="panel__h">คำขอใช้สิทธิ์ <span>ค้าง 1 · เลยกำหนด 1</span></div>
          <div class="panel__b">
            <div class="pvrow__bar"><button class="btn btn--primary btn--sm">บันทึกคำขอใหม่</button></div>
            <div class="pvrows"><div class="pvrow">
              <div class="pvrow__main"><div class="pvrow__name">ขอสำเนาข้อมูล · ณิชา แสงทอง</div>
              <div class="pvrow__sub">รับเมื่อ 1 พ.ย. 69</div></div>
              <span class="pchip pchip--danger">เลยกำหนด 27 วัน</span>
              <span class="pchip pchip--warn">รอดำเนินการ</span></div></div>
          </div>
        </div>
        <div class="panel">
          <div class="panel__h">ประวัติการใช้งานระบบ <span>ล่าสุด 200 รายการ</span></div>
          <div class="panel__b">
            <div class="chipbar"><button class="chipbtn is-on">ทั้งหมด</button><button class="chipbtn">เข้าสู่ระบบ</button>
              <button class="chipbtn">รูปภาพ</button><button class="chipbtn">PDPA</button><button class="chipbtn">ลบข้อมูล</button></div>
            <div class="pvrows">
              ${[['รับคำขอใช้สิทธิ์', 'ผู้ดูแลศูนย์ · 2026-12-28 12:32'],
                 ['บันทึกความยินยอม', 'ผู้ดูแลศูนย์ · 2026-12-28 12:31'],
                 ['เข้าสู่ระบบ', 'ผู้ดูแลศูนย์ · 2026-12-28 12:31']]
                .map(([a, b]) => `<div class="pvrow"><div class="pvrow__main">
                  <div class="pvrow__name">${a}</div><div class="pvrow__sub">${b}</div></div></div>`).join('')}
            </div>
          </div>
        </div>
      </div>
    </div></div></div></div>`;
  });

// ─────────────────────────────── เครื่องและความปลอดภัย
add('admin', 'devices', 'ตั้งค่า — เครื่องและความปลอดภัย',
  'เว็บเปิดสาธารณะอยู่แล้ว ด่านจริงคือรหัสผ่าน จึงเพิ่มการยืนยันเครื่องใหม่ทางอีเมล',
  () => `<div class="set">
    ${setNav(SET_APP, 'เครื่องและความปลอดภัย')}
    <div style="display:flex;flex-direction:column;gap:var(--sp-4);min-width:0">
      <div class="panel">
        <div class="panel__h">ยืนยันเครื่องใหม่ <span>เข้าจากเครื่องที่ไม่รู้จักต้องใส่รหัสจากอีเมล</span></div>
        <div style="padding:var(--sp-3) var(--sp-4)">
          <div class="fieldrow"><span class="fieldrow__k">ผู้ดูแลระบบ
            <small>เห็นข้อมูลทุกคนและการเงินทั้งหมด</small></span>
            <select class="field__input"><option>บังคับทุกเครื่องใหม่</option>
            <option>ไม่บังคับ</option></select></div>
          <div class="fieldrow"><span class="fieldrow__k">ผู้ฝึกสอน
            <small>เห็นข้อมูลสุขภาพของเด็กในคาบตัวเอง</small></span>
            <select class="field__input"><option>บังคับทุกเครื่องใหม่</option>
            <option>ไม่บังคับ</option></select></div>
          <div class="fieldrow"><span class="fieldrow__k">ผู้ปกครอง
            <small>เห็นเฉพาะบุตรหลานตัวเอง</small></span>
            <select class="field__input"><option>ไม่บังคับ</option>
            <option>บังคับทุกเครื่องใหม่</option></select></div>
          <div class="fieldrow"><span class="fieldrow__k">จำเครื่องนานแค่ไหน</span>
            <select class="field__input"><option>30 วัน</option><option>90 วัน</option>
            <option>จนกว่าจะออกจากระบบ</option></select></div>
          <div class="fieldrow"><span class="fieldrow__k">ล็อกบัญชีเมื่อใส่รหัสผิด</span>
            <select class="field__input"><option>ผิด 5 ครั้ง พัก 15 นาที</option>
            <option>ผิด 10 ครั้ง พัก 1 ชั่วโมง</option></select></div>
        </div>
      </div>

      <div class="panel">
        <div class="panel__h">เครื่องที่เชื่อถือแล้ว <span>ถอดได้ทุกเมื่อ</span></div>
        ${[['คอมพิวเตอร์ที่ศูนย์', 'Chrome บน Windows · ใช้ล่าสุดเมื่อครู่', 'ผู้ดูแลศูนย์', 'now'],
           ['มือถือผู้จัดการ', 'Safari บน iPhone · ใช้ล่าสุด 2 ชม.ที่แล้ว', 'ผู้ดูแลศูนย์', ''],
           ['มือถือครูแนน', 'Chrome บน Android · ใช้ล่าสุดเมื่อวาน', 'ครูแนน', ''],
           ['เครื่องไม่รู้จัก', 'Chrome บน Windows · พยายามเข้า 3 ครั้ง เมื่อ 06:12', 'ครูบอล', 'bad']]
          .map(([n, d, who, k]) => `<div class="qrow">
            <span style="flex:1;min-width:0">${n}
              ${k === 'now' ? '<span class="pchip pchip--ok">เครื่องนี้</span>' : ''}
              ${k === 'bad' ? '<span class="pchip pchip--alert">ยังไม่ได้ยืนยัน</span>' : ''}
              <small>${d} · ${who}</small></span>
            <button class="irow__act">${k === 'bad' ? 'บล็อก' : 'ถอด'}</button></div>`).join('')}
      </div>

      <div class="notice notice--warn">
        ด่านนี้ป้องกันบัญชีในระบบเท่านั้น <b>ตัวชีตที่เก็บข้อมูลจริงอยู่ใน Google Drive</b>
        ใครเข้าถึงบัญชี Google ที่เป็นเจ้าของชีตได้ก็อ่านได้ทั้งหมดโดยไม่ผ่านระบบนี้เลย
        จึงต้องเปิดการยืนยันสองชั้นของบัญชี Google ด้วย และอย่าแชร์ชีตแบบใครมีลิงก์ก็เปิดได้
      </div>
    </div>
  </div>`);

// ─────────────────────────────── ที่เก็บข้อมูล
add('admin', 'storage', 'ที่เก็บข้อมูล',
  'ไม่ต้องตั้งค่าอะไรเลย ระบบสร้างให้ทั้งหมดในไดรฟ์ของบัญชีที่รันสคริปต์ หน้านี้แค่บอกว่าของอยู่ไหน',
  () => `<div class="two">
    <div class="panel">
      <div class="panel__h">โครงสร้างที่ระบบสร้างให้ <span>สร้างครั้งเดียวตอนติดตั้ง</span></div>
      <div style="padding:var(--sp-3) var(--sp-4)">
        <pre class="code">📁 Homey Kids D Shine
   📄 ฐานข้อมูล
   📁 สลิปรายจ่าย
   📁 รูปเด็กและผู้สอน
   📁 สำรองข้อมูล
      📄 สำรอง 27 พ.ย. 2569
      📄 สำรอง 26 พ.ย. 2569</pre>
        <p class="fhint" style="margin-top:var(--sp-3)">
          ทุกอย่างอยู่ในโฟลเดอร์เดียวกัน ไม่ได้วางกระจัดกระจายในไดรฟ์
          วันไหนจะย้ายไปไดรฟ์ร่วมก็ลากโฟลเดอร์เดียวจบ
        </p>
      </div>
    </div>

    <div class="panel">
      <div class="panel__h">ตอนนี้อยู่ที่ไหน <span>อ่านอย่างเดียว</span></div>
      <div class="qrow"><span>บัญชีที่สคริปต์ทำงานในนาม
        <small>คนเดียวกับผู้ดูแลคนแรก</small></span>
        <span class="qrow__n qrow__n--ok">owner@homeykids.com</span></div>
      <div class="qrow"><span>ที่อยู่ของโฟลเดอร์<small>ไดรฟ์ของฉัน</small></span>
        <button class="irow__act">เปิดใน Drive</button></div>
      <div class="qrow"><span>ขนาดฐานข้อมูล<small>1,284 แถว · 14 แผ่นงาน</small></span>
        <span class="qrow__n">ปกติ</span></div>
      <div class="qrow"><span>สำรองล่าสุด<small>เมื่อคืน 02:00 · เก็บย้อนหลัง 30 ชุด</small></span>
        <span class="qrow__n qrow__n--ok">สำเร็จ</span></div>
      <div style="padding:var(--sp-3) var(--sp-4)">
        <div class="notice notice--warn">
          ตอนนี้ทุกอย่างอยู่ใน<b>ไดรฟ์ส่วนตัวของบัญชีเดียว</b>
          ถ้าวันหนึ่งบัญชีนั้นถูกปิดหรือเจ้าของออกจากองค์กร ข้อมูลจะหายไปด้วย
          ถ้าศูนย์จดทะเบียนเป็นนิติบุคคล ควรย้ายไปไดรฟ์ร่วมตั้งแต่ตอนนี้
        </div>
      </div>
    </div>
  </div>

  <details class="fold" style="margin-top:var(--sp-4)">
    <summary class="fold__sum">ขั้นสูง — ใช้ชีตที่มีอยู่แล้ว หรือย้ายที่เก็บ</summary>
    <div class="panel" style="margin-top:var(--sp-2)">
      <div class="panel__h">กรณีที่ยังต้องกรอกเอง <span>ไม่ใช่การใช้งานปกติ</span></div>
      ${[['สร้างโปรเจกต์ Apps Script ใหม่แต่มีชีตเดิมอยู่แล้ว',
          'ไม่กรอกจะได้ชีตเปล่าใบใหม่ แล้วนึกว่าข้อมูลหาย'],
         ['ย้ายไปไดรฟ์ร่วมขององค์กร',
          'คัดลอกแล้วตรวจก่อนสลับ ดูขั้นตอนในหน้าย้ายที่เก็บข้อมูล'],
         ['กู้คืนจากไฟล์สำรอง',
          'ชี้ไปที่สำเนา แล้วระบบตรวจโครงสร้างให้ก่อน']]
        .map(([a2, b2]) => `<div class="qrow"><span>${a2}<small>${b2}</small></span>
          <button class="irow__act">ทำ</button></div>`).join('')}
      <div style="padding:var(--sp-3) var(--sp-4)">
        <div class="fieldrow" style="border:none;padding-top:0">
          <span class="fieldrow__k">วาง ID หรือลิงก์ของชีต</span>
          <input class="field__input" placeholder="https://docs.google.com/spreadsheets/d/…"></div>
        <p class="fhint">
          ระบบจะตรวจสิทธิ์ หัวตาราง และว่ามีผู้ดูแลที่ใช้งานได้ ก่อนยอมสลับให้
        </p>
      </div>
    </div>
  </details>`);

// ─────────────────────────────── เริ่มต้นระบบครั้งแรก
add('admin', 'boot', 'เริ่มต้นระบบครั้งแรก',
  'ปัญหาไก่กับไข่ — ผู้ใช้อยู่ในชีต จะรู้ว่าชีตไหนต้องตั้งค่า จะตั้งค่าต้องล็อกอิน จะล็อกอินต้องมีผู้ใช้',
  () => `<div class="panel" style="margin-bottom:var(--sp-4)">
    <div class="panel__h">ทางออก <span>ออกจากวงกลมด้วยสิ่งที่อยู่นอกระบบ</span></div>
    <div style="padding:var(--sp-3) var(--sp-4)">
      <p style="font-size:var(--t-sm);line-height:1.7;margin:0 0 var(--sp-3)">
        มีอยู่ทางเดียวที่ไม่ต้องผ่านการล็อกอินของแอป คือ
        <b>รันฟังก์ชันในตัวแก้ไข Apps Script</b> ซึ่งเปิดได้เฉพาะเจ้าของบัญชี Google
        ที่เป็นเจ้าของสคริปต์ นั่นคือหลักฐานตัวตนที่แข็งแรงที่สุดที่มีอยู่
        และได้อีเมลจริงมาฟรีโดยไม่ต้องสมมติขึ้นเอง
      </p>
      <pre class="code">function setupWizard() {
  // อีเมลนี้ไม่ได้พิมพ์เอง Google บอกมาว่าใครกำลังรัน
  const email = Session.getEffectiveUser().getEmail();
  ...
}</pre>
    </div>
  </div>

  <div class="two">
    <div class="panel">
      <div class="panel__h">สิ่งที่ setupWizard ทำให้ <span>รันครั้งเดียว</span></div>
      ${[['อ่านอีเมลของคนที่กำลังรัน', 'owner@homeykids.com · ยืนยันแล้วโดย Google'],
         ['สร้างโฟลเดอร์และชีตในไดรฟ์ของบัญชีนั้น', 'ไม่ต้องกรอก ID ไม่ต้องตั้งค่าโฟลเดอร์'],
         ['สร้างแผ่นงานครบทุกแผ่น', '14 แผ่น พร้อมหัวตาราง'],
         ['สร้างบัญชีผู้ดูแลคนแรกด้วยอีเมลนั้น', 'ไม่มีรหัสผ่านตั้งต้น'],
         ['ส่งลิงก์ตั้งรหัสผ่านไปที่อีเมล', 'ใช้กลไกเดียวกับการเชิญสมาชิก'],
         ['แสดง URL ของเว็บแอป', 'เปิดแล้วตั้งรหัสผ่านเองจบ']]
        .map(([a, b], i) => `<div class="qrow">
          <span class="step__n step__n--done">${i + 1}</span>
          <span style="flex:1;margin-left:var(--sp-2);min-width:0">${a}<small>${b}</small></span>
        </div>`).join('')}
    </div>

    <div class="panel">
      <div class="panel__h">ผลที่ได้ <span>ไม่มี admin@homey แล้ว</span></div>
      <div style="padding:var(--sp-3) var(--sp-4)">
        <pre class="code">✅ สร้างโฟลเดอร์แล้ว
   Homey Kids D Shine
✅ สร้างชีตและแผ่นงาน 14 แผ่น
✅ สร้างโฟลเดอร์สลิป รูป สำรอง
✅ สร้างผู้ดูแลระบบ
   owner@homeykids.com
✅ ส่งลิงก์ตั้งรหัสผ่านแล้ว
   หมดอายุใน 72 ชั่วโมง

เปิดเว็บแล้วตั้งรหัสผ่านได้เลย
https://earthlk.github.io/…</pre>
        <div class="notice notice--info" style="margin-top:var(--sp-3)">
          อีเมลผู้ดูแลคนแรก<b>ยืนยันตัวตนมาแล้วในตัว</b> เพราะคนที่รันได้ต้องเปิดสคริปต์ได้
          ซึ่งแปลว่าเป็นเจ้าของบัญชี Google อยู่แล้ว ไม่ต้องตั้งรหัสตั้งต้นให้ใครเดา
        </div>
      </div>
    </div>
  </div>

  <div class="panel" style="margin-top:var(--sp-4)">
    <div class="panel__h">ทางกลับเมื่อเข้าไม่ได้ <span>ใช้ประตูบานเดียวกัน</span></div>
    ${[['ลืมรหัสผ่าน', 'กดลืมรหัสผ่านที่หน้าเข้าสู่ระบบ ระบบส่งลิงก์ไปที่อีเมล', 'ok'],
       ['อีเมลผู้ดูแลเข้าไม่ได้แล้ว', 'รัน addAdmin("อีเมลใหม่") ในตัวแก้ไข Apps Script', 'warn'],
       ['ผู้ดูแลคนเดียวลาออก', 'เจ้าของบัญชี Google รันเพิ่มผู้ดูแลคนใหม่ได้เสมอ', 'warn'],
       ['เข้าบัญชี Google ไม่ได้', 'จบ กู้ไม่ได้ จึงต้องเปิดยืนยันสองชั้นของบัญชี Google', 'bad']]
      .map(([a, b, k]) => `<div class="qrow"><span>${a}<small>${b}</small></span>
        <span class="qrow__n qrow__n--${k}">${
          k === 'ok' ? 'ผู้ใช้ทำเอง' : k === 'warn' ? 'เจ้าของสคริปต์' : 'กู้ไม่ได้'}</span></div>`).join('')}
  </div>`);

// ─────────────────────────────── ล้างข้อมูลทดสอบ
add('admin', 'clean', 'ล้างข้อมูลทดสอบ',
  'เลือกลบเป็นส่วน ๆ ได้ สำรองอัตโนมัติก่อนลบเสมอ และหายไปหลังกำหนดวันเริ่มใช้จริง',
  () => `<div class="notice notice--warn" style="margin-bottom:var(--sp-4)">
    หน้านี้ขึ้นเฉพาะตอนที่ยังไม่ได้กำหนดวันเริ่มใช้จริง
    <b>พอกดเริ่มใช้จริงแล้วเมนูนี้จะหายไป</b>
    ถ้าหลังจากนั้นจำเป็นต้องล้างข้อมูลจริง ๆ ต้องไปรันในตัวแก้ไข Apps Script
    ซึ่งทำได้เฉพาะเจ้าของบัญชี Google
  </div>

  <div class="two">
    <div class="panel">
      <div class="panel__h">เลือกสิ่งที่จะลบ <span>ติ๊กเฉพาะส่วนที่ต้องการ</span></div>
      ${[['นัดหมายและการเช็กชื่อ', 42, 1, ''],
         ['บันทึกกิจกรรม', 23, 1, 'ผูกกับนัดหมาย ลบนัดแล้วต้องลบตัวนี้ด้วย'],
         ['การรับเงินจากผู้ปกครอง', 6, 1, ''],
         ['รอบจ่ายค่าสอน', 2, 1, ''],
         ['รายจ่ายอื่น', 6, 1, ''],
         ['การลงทะเบียนเข้าคอร์ส', 8, 0, 'ลบแล้วนัดหมายกับการรับเงินจะไม่มีต้นทาง'],
         ['เด็กและผู้ปกครอง', 11, 0, ''],
         ['คอร์ส', 4, 0, ''],
         ['ผู้ฝึกสอน', 3, 0, ''],
         ['บัญชีผู้ใช้งาน', 7, 0, 'บัญชีของคุณจะไม่ถูกลบไม่ว่ากรณีใด'],
         ['บันทึกการใช้งาน', 318, 1, '']]
        .map(([t, n, on, w]) => `<div class="qrow">
          <span class="crow__box${on ? ' is-on' : ''}"></span>
          <span style="flex:1;margin-left:var(--sp-2);min-width:0">${t}
            ${w ? `<small class="is-low">${w}</small>` : '<small>&nbsp;</small>'}</span>
          <span class="qrow__n">${n} แถว</span></div>`).join('')}
    </div>

    <div class="panel">
      <div class="panel__h">ก่อนลบ <span>ตรวจแล้วค่อยกด</span></div>
      <div style="padding:var(--sp-3) var(--sp-4)">
        <div class="duebar duebar--due">
          <span class="duebar__k">จะลบทั้งหมด</span>
          <span class="duebar__v">397</span>
          <span class="duebar__u">แถว จาก 6 แผ่นงาน</span>
        </div>

        <div class="notice notice--warn">
          ตรวจเจอความเกี่ยวโยง — จะลบ<b>นัดหมาย</b>แต่ไม่ลบ<b>รอบจ่ายค่าสอน</b>
          รอบจ่ายจะอ้างถึงคาบที่ไม่มีอยู่แล้ว
          <br><br>
          <label style="display:flex;gap:8px;align-items:center">
            <input type="checkbox" checked> ลบรอบจ่ายค่าสอนไปด้วย</label>
        </div>

        <div class="fieldrow"><span class="fieldrow__k">สำรองก่อนลบ
          <small>คัดลอกทั้งชีตเก็บไว้ในไดรฟ์</small></span>
          <select class="field__input"><option>สำรองก่อนเสมอ</option>
          <option>ไม่ต้องสำรอง</option></select></div>

        <div class="fieldrow"><span class="fieldrow__k">พิมพ์คำว่า ลบข้อมูล เพื่อยืนยัน</span>
          <input class="field__input" placeholder="ลบข้อมูล"></div>

        <div style="display:flex;gap:var(--sp-2);padding-top:var(--sp-2)">
          <button class="btn btn--ghost btn--sm">ยกเลิก</button>
          <button class="btn btn--primary btn--sm">สำรองแล้วลบ</button>
        </div>

        <p class="fhint">
          สำเนาจะชื่อ สำรองก่อนล้างข้อมูล 27 พ.ย. 2569 07:12 เก็บไว้ในโฟลเดอร์เดียวกับชีตหลัก
          ถ้าลบผิดเปิดสำเนาแล้วคัดลอกกลับได้
        </p>
      </div>
    </div>
  </div>`);

// ─────────────────────────────── ย้ายที่เก็บข้อมูล
add('admin', 'move', 'ย้ายที่เก็บข้อมูล',
  'ย้ายไม่ใช่แค่ชี้ไปชีตใหม่ ต้องคัดลอกข้อมูลไปด้วย ไม่งั้นผู้ใช้หายแล้วล็อกอินไม่ได้อีกเลย',
  () => `<div class="notice notice--warn" style="margin-bottom:var(--sp-4)">
    บัญชีผู้ใช้เก็บอยู่ในชีต ถ้าเปลี่ยนไปชี้ชีตเปล่าทันที
    <b>จะไม่มีผู้ใช้ให้ล็อกอินและเข้าระบบไม่ได้อีกเลย</b>
    ขั้นตอนนี้จึงคัดลอกก่อน ตรวจก่อน แล้วค่อยสลับ และยังเปิดชีตเก่าทิ้งไว้ให้ถอยกลับได้
  </div>

  <div class="panel" style="margin-bottom:var(--sp-4)">
    <div class="panel__h">ขั้นตอนการย้าย <span>สลับเป็นขั้นสุดท้ายเสมอ</span></div>
    ${[['เลือกปลายทาง', 'ชีตใหม่ในไดรฟ์ร่วม Homey Kids Ops', 'done'],
       ['ตรวจสิทธิ์การเข้าถึง', 'owner@homeykids.com แก้ไขได้', 'done'],
       ['สร้างแผ่นงานครบ 14 แผ่น', 'หัวตารางตรงกับเวอร์ชัน phase7.0', 'done'],
       ['คัดลอกข้อมูลทั้งหมด', '1,284 แถว จาก 14 แผ่น', 'done'],
       ['ตรวจจำนวนแถวให้ตรงกัน', 'ต้นทาง 1,284 ปลายทาง 1,284 ตรงกัน', 'done'],
       ['ตรวจว่ามีผู้ดูแลที่ใช้งานได้', 'พบ 1 บัญชี owner@homeykids.com', 'done'],
       ['สลับไปใช้ชีตใหม่', 'เปลี่ยนค่าใน ScriptProperties', 'now'],
       ['ชีตเก่ายังอยู่', 'ไม่ลบให้ เผื่อต้องถอยกลับ', 'todo']]
      .map(([t, d, st], i) => `<div class="qrow">
        <span class="step__n step__n--${st}">${st === 'done' ? '✓' : i + 1}</span>
        <span style="flex:1;margin-left:var(--sp-2);min-width:0">${t}<small>${d}</small></span>
        ${st === 'now' ? '<button class="irow__act irow__act--go">สลับเลย</button>' : ''}
      </div>`).join('')}
  </div>

  <div class="two">
    <div class="panel">
      <div class="panel__h">กฎกันล็อกตัวเอง <span>ระบบปฏิเสธถ้าไม่ผ่าน</span></div>
      ${[['ปลายทางต้องมีผู้ดูแลอย่างน้อยหนึ่งคน', 'ที่ยืนยันอีเมลแล้วและยังใช้งานอยู่'],
         ['จำนวนแถวต้องตรงกันทุกแผ่น', 'ไม่ตรงแปลว่าคัดลอกไม่ครบ'],
         ['หัวตารางต้องตรงกับเวอร์ชันโค้ด', 'ไม่ตรงแล้วเขียนผิดคอลัมน์ทั้งแถว'],
         ['บัญชีที่สคริปต์ทำงานในนามต้องแก้ไขปลายทางได้', 'ไม่ใช่บัญชีคนที่กำลังล็อกอิน'],
         ['ชี้ไปชีตเปล่าต้องยืนยันซ้ำ', 'ตั้งใจเริ่มใหม่หมดเท่านั้น']]
        .map(([a, b]) => `<div class="qrow"><span>${a}<small>${b}</small></span>
          <span class="qrow__n qrow__n--ok">ผ่าน</span></div>`).join('')}
    </div>

    <div class="panel">
      <div class="panel__h">ถ้าย้ายแล้วพัง <span>ถอยกลับได้</span></div>
      <div style="padding:var(--sp-3) var(--sp-4)">
        <p style="font-size:var(--t-sm);line-height:1.7;margin:0 0 var(--sp-3)">
          การสลับคือการเปลี่ยนค่าเดียวใน ScriptProperties
          ถอยกลับก็แค่เปลี่ยนค่ากลับ ข้อมูลในชีตเก่ายังครบเหมือนเดิมเพราะไม่ได้ลบ
        </p>
        <pre class="code">// รันในตัวแก้ไข Apps Script
function rollbackSheet() {
  setSheetId('ID ชีตเก่า');
}</pre>
        <div class="notice notice--info" style="margin-top:var(--sp-3)">
          ถ้าเข้าเว็บไม่ได้แล้วก็ยังรันอันนี้ได้
          เพราะตัวแก้ไข Apps Script ไม่ได้ผ่านการล็อกอินของแอป
        </div>
      </div>
    </div>
  </div>`);

// ─────────────────────────────── กล่องบันทึกรายจ่าย
add('admin', 'expform', 'บันทึกรายจ่าย',
  'ฟอร์มที่ค้างไว้ สั้นพอให้กรอกจบในจอเดียว ส่วนที่ไม่ได้ใช้ทุกครั้งพับเก็บไว้',
  () => `<div class="two">
    <div class="panel">
      <div class="panel__h">รายจ่ายใหม่ <span>กรอกห้าช่องก็พอ</span></div>
      <div style="padding:var(--sp-3) var(--sp-4)">
        <div class="frow">
          <div class="fieldrow" style="border:none;padding-top:0">
            <span class="fieldrow__k">วันที่จ่าย</span>
            <input class="field__input" type="date" value="2026-11-27"></div>
        </div>
        <div class="fieldrow"><span class="fieldrow__k">หมวด</span>
          <select class="field__input"><option>ค่าเช่าสถานที่</option><option>ค่าน้ำค่าไฟ</option>
          <option>อุปกรณ์และสื่อการสอน</option><option>ค่าจ้างธุรการ</option>
          <option>การตลาดและโฆษณา</option><option>ค่าธรรมเนียมธนาคาร</option>
          <option>ซ่อมบำรุง</option><option>อื่น ๆ</option></select></div>
        <div class="fieldrow"><span class="fieldrow__k">รายการ</span>
          <input class="field__input" value="ค่าเช่าเดือนธันวาคม"></div>
        <div class="fieldrow"><span class="fieldrow__k">จำนวนเงิน</span>
          <input class="field__input" value="3,000"></div>
        <div class="fieldrow"><span class="fieldrow__k">วิธีจ่าย</span>
          <select class="field__input"><option>โอนเงิน</option><option>เงินสด</option>
          <option>บัตรเครดิต</option></select></div>
        <div class="fieldrow"><span class="fieldrow__k">จ่ายให้ใคร</span>
          <input class="field__input" value="บจก.ที่ดินสุขุมวิท"></div>
        <div class="fieldrow"><span class="fieldrow__k">เลขอ้างอิง
          <small>ขึ้นเฉพาะตอนเลือกโอนเงิน</small></span>
          <input class="field__input" value="TRF-20261127-01"></div>
        <div class="fieldrow"><span class="fieldrow__k">สลิปหรือใบเสร็จ</span>
          <span style="display:flex;gap:var(--sp-2);align-items:center;flex-wrap:wrap">
            <button class="btn btn--ghost btn--sm">เลือกรูป</button>
            <span class="pchip pchip--ok">slip-1127.jpg</span></span></div>

        <details class="fold" open>
          <summary class="fold__sum">ตัวเลือกที่ไม่ได้ใช้ทุกครั้ง</summary>
          <div class="fieldrow"><span class="fieldrow__k">ตั้งเป็นรายการประจำ
            <small>ขึ้นให้ยืนยันทุกเดือนตั้งแต่เดือนหน้า</small></span>
            <select class="field__input"><option>ไม่ตั้ง</option>
            <option>ทุกเดือน ตามวันที่จ่ายนี้</option></select></div>
          <div class="fieldrow"><span class="fieldrow__k">หักภาษี ณ ที่จ่าย
            <small>ถ้าหัก ยอดที่โอนจริงจะน้อยกว่ายอดรายจ่าย</small></span>
            <select class="field__input"><option>ไม่หัก</option><option>หัก 1%</option><option>หัก 3%</option>
            <option>หัก 5%</option></select></div>
          <div class="fieldrow"><span class="fieldrow__k">หมายเหตุ</span>
            <input class="field__input" placeholder="เช่น จ่ายล่วงหน้าสองเดือน"></div>
        </details>

        <div style="display:flex;gap:var(--sp-2);padding-top:var(--sp-3)">
          <button class="btn btn--ghost btn--sm">ยกเลิก</button>
          <button class="btn btn--ghost btn--sm">บันทึกแล้วกรอกต่อ</button>
          <button class="btn btn--primary btn--sm">บันทึก</button>
        </div>
      </div>
    </div>

    <div class="panel">
      <div class="panel__h">รายการประจำที่รอยืนยัน <span>ระบบสร้างร่างให้ ยังไม่ลงบัญชี</span></div>
      ${[['ค่าเช่าสถานที่', '25 พ.ย. 69 · บจก.ที่ดินสุขุมวิท', '3,000', 'warn'],
         ['ค่าน้ำค่าไฟ', 'รอบิลเดือน พ.ย. ยังไม่มา', '—', 'warn']]
        .map(([a, b, n, k]) => `<div class="qrow">
          <span style="flex:1;min-width:0">${a}<small>${b}</small></span>
          <span class="qrow__n qrow__n--${k}">${n}</span>
          <button class="irow__act irow__act--go" style="margin-left:var(--sp-2)">ยืนยัน</button>
        </div>`).join('')}
      <div style="padding:var(--sp-3) var(--sp-4)">
        <div class="notice notice--info">
          ร่างยังไม่นับเป็นรายจ่ายจนกว่าจะกดยืนยัน
          เพราะค่าน้ำค่าไฟไม่เท่ากันทุกเดือน ถ้าลงให้เองด้วยยอดเดิมตัวเลขจะเพี้ยน
        </div>
        <p class="fhint">
          ค่าเช่าที่ยอดคงที่ทุกเดือนตั้งให้ยืนยันอัตโนมัติได้ แต่ค่าตั้งต้นคือถามก่อนเสมอ
        </p>
      </div>
    </div>
  </div>`);

// ─────────────────────────────── ตั้งค่าหมวดรายจ่าย
add('admin', 'expset', 'การเงิน › ตั้งค่า › หมวดรายจ่ายและรายการประจำ',
  'หมวดเป็นตัวจัดกลุ่มในรายงาน แก้ชื่อได้แต่ลบไม่ได้ถ้ามีรายการใช้อยู่',
  () => hubHead('settings', false) + `<div class="set">
    ${setNav(SET_FIN, 'หมวดรายจ่าย')}
    <div style="display:flex;flex-direction:column;gap:var(--sp-4);min-width:0">
      <div class="panel">
        <div class="panel__h">หมวดรายจ่าย <span>หมวดเป็นตัวจัดกลุ่มในรายงาน</span></div>
        ${[['ค่าเช่าสถานที่', 2, 12000], ['ค่าน้ำค่าไฟ', 2, 2800],
           ['อุปกรณ์และสื่อการสอน', 2, 3200], ['ค่าจ้างธุรการ', 0, 0],
           ['การตลาดและโฆษณา', 0, 0], ['ค่าธรรมเนียมธนาคาร', 0, 0],
           ['ซ่อมบำรุง', 0, 0], ['อื่น ๆ', 0, 0]]
          .map(([n, c, sum]) => `<div class="qrow">
            <span style="flex:1;min-width:0">${n}
              <small>${c ? c + ' รายการ · รวม ' + sum.toLocaleString() + ' บาท'
                           : 'ยังไม่เคยใช้'}</small></span>
            <button class="irow__act">แก้ชื่อ</button>
            <button class="irow__act" style="margin-left:4px">${c ? 'ซ่อน' : 'ลบ'}</button>
          </div>`).join('')}
        <div style="padding:var(--sp-3) var(--sp-4)">
          <button class="btn btn--ghost btn--sm">เพิ่มหมวด</button>
          <p class="fhint">
            หมวดที่เคยใช้แล้วลบไม่ได้ ซ่อนได้อย่างเดียว ไม่งั้นรายการเก่าจะไม่มีหมวด
            และรายงานย้อนหลังจะเปลี่ยนไปเอง
          </p>
        </div>
      </div>

      <div class="panel">
        <div class="panel__h">รายการประจำ <span>ขึ้นให้ยืนยันทุกเดือน</span></div>
        ${[['ค่าเช่าสถานที่', '3,000 · ทุกวันที่ 25 · โอนให้ บจก.ที่ดินสุขุมวิท', 'ยืนยันเอง'],
           ['ค่าน้ำค่าไฟ', 'ยอดไม่คงที่ · ทุกวันที่ 8 · การไฟฟ้านครหลวง', 'ยืนยันเอง'],
           ['ค่าอินเทอร์เน็ต', '799 · ทุกวันที่ 1 · ตัดบัตรอัตโนมัติ', 'ยืนยันอัตโนมัติ']]
          .map(([a, b, k]) => `<div class="qrow">
            <span style="flex:1;min-width:0">${a}<small>${b}</small></span>
            <span class="pchip${k === 'ยืนยันอัตโนมัติ' ? ' pchip--ok' : ''}">${k}</span>
            <button class="irow__act" style="margin-left:var(--sp-2)">แก้ไข</button>
          </div>`).join('')}
        <div style="padding:var(--sp-3) var(--sp-4)">
          <button class="btn btn--ghost btn--sm">เพิ่มรายการประจำ</button>
        </div>
      </div>

      <div class="panel">
        <div class="panel__h">ที่เก็บสลิป <span>ไฟล์แนบของรายจ่าย</span></div>
        <div style="padding:var(--sp-3) var(--sp-4)">
          <div class="fieldrow"><span class="fieldrow__k">ที่เก็บใน Drive
            <small>ระบบสร้างและดูแลเอง ไม่แชร์ให้ใคร</small></span>
            <span><b>Homey Kids D Shine - สลิปรายจ่าย</b></span></div>
          <div class="fieldrow"><span class="fieldrow__k">บังคับแนบสลิป
            <small>ตั้งแต่ยอดเท่าไหร่ขึ้นไป</small></span>
            <select class="field__input"><option>ทุกรายการ</option>
            <option>ตั้งแต่ 1,000 บาทขึ้นไป</option><option>ไม่บังคับ</option></select></div>
          <p class="fhint">
            สลิปอยู่คนละที่กับชีต ใช้สิทธิ์ของบัญชีที่สคริปต์ทำงานในนามเหมือนกัน
            ปิดเดือนไม่ได้ถ้ายังมีรายการที่ยังไม่แนบตามกฎนี้ สลิปเปิดดูได้เฉพาะผู้ดูแลศูนย์
          </p>
        </div>
      </div>
    </div>
  </div>`);

// ─────────────────────────────── ฟอร์มบันทึกกิจกรรม
['admin', 'trainer'].forEach(role => {
  add(role, 'actform', 'บันทึกกิจกรรม — คาบกลุ่ม',
    'ของที่ใช้ร่วมกันอยู่บน ของรายคนอยู่ล่าง รูปอัปครั้งเดียวใช้ได้ทุกคนในคาบ เช็กชื่อเป็นแค่แท็กให้ดู',
    () => `<div class="two">
      <div class="panel">
        <div class="panel__h">ของทั้งคาบ <span>เขียนครั้งเดียว ใช้กับเด็กทุกคน</span></div>
        <div style="padding:var(--sp-3) var(--sp-4)">
          <div class="duebar">
            <span class="duebar__k">คาบที่บันทึก</span>
            <span class="duebar__v" style="font-size:var(--t-base)">ว่ายน้ำเบื้องต้น</span>
            <span class="duebar__u">พฤ. 26 พ.ย. 09:00–10:00 · ครูแนน · เด็ก 2 คน</span>
          </div>

          <div class="fieldrow"><span class="fieldrow__k">สรุปกิจกรรม</span>
            <input class="field__input"
              value="ฝึกท่าพื้นฐานและทบทวนของสัปดาห์ก่อน เด็กให้ความร่วมมือดี"></div>
          <div class="fieldrow"><span class="fieldrow__k">ทักษะที่ฝึก</span>
            <input class="field__input" value="การทรงตัว, ความมั่นใจ, การฟังคำสั่ง"></div>
          <div class="fieldrow"><span class="fieldrow__k">เป้าหมายครั้งถัดไป</span>
            <input class="field__input" value="เพิ่มระยะเวลาการฝึกต่อเนื่องเป็น 10 นาที"></div>

          <div class="fieldrow"><span class="fieldrow__k">รูปกิจกรรม
            <small>สูงสุด 6 รูป อัปครั้งเดียวทุกคนในคาบเห็น</small></span>
            <div>
              <div class="pho">
                ${[1, 2, 3].map(i => `<button class="pho__t" aria-label="ดูรูปที่ ${i}"
                  style="background:linear-gradient(135deg,var(--sage-tint),var(--honey-tint))">
                  <span class="shot__i">${i}</span>
                  ${i === 3 ? '<span class="pho__tag">ภายในศูนย์</span>' : ''}</button>`).join('')}
                <label class="pho__t pho__add">＋<small>เพิ่มรูป</small></label>
              </div>
              <p class="pho__n">3/6 รูป · ย่อขนาดอัตโนมัติก่อนส่ง และตัดข้อมูลตำแหน่งออก</p>
            </div>
          </div>
        </div>
      </div>

      <div class="panel">
        <div class="panel__h">ของรายคน <span>คะแนน ความเห็น แยกกัน</span></div>
        ${[['น้องมะลิ', 'แพ้นมวัว', 5, 'วันนี้กล้าลงน้ำเองโดยไม่ต้องจับมือ', 'present'],
           ['น้องปอ', 'แพ้เพนนิซิลลิน', 3, 'ยังกลัวน้ำลึก ต้องค่อย ๆ ไป', 'late']]
          .map(([n, w, r, note, att]) => `<div class="kid">
            <div class="kid__h">${face(n, 32)}
              <div class="kcard__id"><b>${n}</b>
                <small><span class="warn">${w}</span></small></div>
              <span class="atag atag--${att}">${att === 'present' ? 'มา' : 'สาย'}</span>
            </div>
            <div class="kid__r">
              <span class="kid__k">คะแนน</span>
              <span class="rate">${[1, 2, 3, 4, 5].map(i =>
                `<button class="rate__s${i <= r ? ' is-on' : ''}">★</button>`).join('')}</span>
            </div>
            <input class="field__input" value="${note}">
          </div>`).join('')}
        <div style="padding:var(--sp-3) var(--sp-4);display:flex;gap:var(--sp-2)">
          <button class="btn btn--ghost btn--sm">ยกเลิก</button>
          <button class="btn btn--primary btn--sm">บันทึกทั้งคาบ</button>
        </div>
        <p class="fhint" style="padding:0 var(--sp-4) var(--sp-3)">
          ผลเช็กชื่อแสดงให้ดูอย่างเดียว เช็กที่หน้าเช็กชื่อ
          บันทึกกิจกรรมได้เฉพาะเด็กที่เช็กว่ามาหรือสาย เด็กที่ขาดหรือยังไม่ได้เช็กชื่อ
          จะไม่อยู่ในคาบนี้ และไม่ถูกบันทึกรวมกับเด็กคนอื่น
        </p>
      </div>
    </div>`);
});

// ─────────────────────────────── ดูรูปกิจกรรมเต็มจอ
// กดรูปย่อในฟอร์มหรือในรายละเอียดของผู้ปกครอง จะขึ้นรูปย่อก่อนทันที แล้วสลับเป็นรูปเต็มเมื่อโหลดเสร็จ
// ผู้สอนกับผู้ดูแลมีปุ่มเปลี่ยนขอบเขตและลบ ผู้ปกครองดูได้อย่างเดียว
['admin', 'trainer', 'parent'].forEach(role => {
  const manage = role !== 'parent';
  add(role, 'photoview', 'ดูรูปกิจกรรมเต็มจอ',
    manage ? 'ลูกศรหรือปัดนิ้วเลื่อนรูป Esc ปิด ลบต้องกดสองครั้ง (ไม่ใช้กล่องยืนยันของเบราว์เซอร์)'
           : 'ผู้ปกครองเห็นเฉพาะรูปที่ส่งถึงผู้ปกครอง ไม่มีปุ่มแก้ไขหรือลบ',
    () => `<div class="lbx" style="position:relative;inset:auto;height:560px;border-radius:var(--r-lg);overflow:hidden">
      <div class="lbx__bar">
        <span class="lbx__n">2 / ${manage ? 3 : 2}</span>
        <span class="lbx__sc">ส่งถึงผู้ปกครอง</span>
        <button class="lbx__x" aria-label="ปิด">✕</button>
      </div>
      <div class="lbx__stage">
        <button class="lbx__nav lbx__nav--p" aria-label="รูปก่อนหน้า">‹</button>
        <div style="width:min(520px,80%);height:100%;border-radius:var(--r-sm);
          background:linear-gradient(135deg,#97B285,#FBF0D8 55%,#C9902F)"></div>
        <button class="lbx__nav lbx__nav--n" aria-label="รูปถัดไป">›</button>
      </div>
      ${manage ? `<div class="lbx__foot">
        <button class="btn btn--ghost btn--sm">เปลี่ยนเป็น ดูในศูนย์เท่านั้น</button>
        <button class="btn btn--danger btn--sm">ลบรูปนี้</button>
      </div>` : '<div class="lbx__foot"></div>'}
    </div>`);
});

// ─────────────────────────────── ตั้งค่าใบเสร็จและใบกำกับภาษี
add('admin', 'receiptset', 'การเงิน › ตั้งค่า › ใบเสร็จและใบกำกับภาษี',
  'สองอย่างนี้คนละเรื่องกัน ใบเสร็จใครก็ออกได้ ใบกำกับภาษีออกได้เฉพาะคนที่จด VAT',
  () => hubHead('settings', false) + `<div class="set">
    ${setNav(SET_FIN, 'ใบเสร็จและใบกำกับภาษี')}
    <!-- ใบตัวอย่างอยู่ซ้ายและหนึบไว้กับจอ ค่าที่ตั้งอยู่ขวา
         ตาอ่านจากซ้ายไปขวา เห็นใบก่อนแล้วค่อยมองหาช่องที่จะแก้ และช่องกรอกที่ชิดขวา
         อยู่ใกล้มือที่ใช้เมาส์ ใบเป็นสัดส่วน A4 จริง ไม่ยืดเต็มคอลัมน์จนกว้างกว่าสูง
         ถ้าใบต่อท้ายอยู่ข้างล่าง คนจะตั้งค่าจนเสร็จแล้วค่อยเลื่อนลงไปดูทีเดียว
         ซึ่งไม่ต่างจากการกดเปิดดู ประโยชน์ของการเห็นผลทันทีหายไปหมด -->
    <div class="rcset">
    <div class="rcset__l" style="display:flex;flex-direction:column;gap:var(--sp-4)">

      <div class="panel">
        <div class="panel__h">ศูนย์จดทะเบียนภาษีมูลค่าเพิ่มหรือยัง
          <span>ตัวนี้เป็นตัวตัดสินทุกอย่างข้างล่าง</span></div>
        <div class="picks" style="padding:var(--sp-3) var(--sp-4);margin:0">
          <label class="pick"><input type="radio" name="vat" checked>
            <span class="pick__b"><span class="pick__t">ยังไม่จด VAT</span>
            <span class="pick__d">ออกได้เฉพาะใบเสร็จรับเงิน
              ออกใบกำกับภาษีไม่ได้ตามกฎหมาย</span></span></label>
          <label class="pick"><input type="radio" name="vat">
            <span class="pick__b"><span class="pick__t">จด VAT แล้ว</span>
            <span class="pick__d">ออกใบเสร็จรับเงินและใบกำกับภาษีในใบเดียวกันได้</span></span></label>
        </div>
        <div style="padding:0 var(--sp-4) var(--sp-3)">
          <div class="notice notice--warn">
            รายได้ไม่ถึง 1.8 ล้านบาทต่อปีไม่ต้องจด VAT
            และ<b>ถ้ายังไม่จดแล้วออกใบกำกับภาษีถือว่าผิดกฎหมาย</b>
            ส่วนบริการด้านการศึกษาบางประเภทได้รับยกเว้น VAT ซึ่งขึ้นกับว่าจดทะเบียนแบบไหน
            ผมไม่ใช่ที่ปรึกษาภาษี ข้อนี้ต้องให้ผู้ทำบัญชียืนยันก่อนเปิดใช้
          </div>
        </div>
      </div>

      <div class="panel">
        <div class="panel__h">เลขที่เอกสาร <span>ต้องเรียงต่อเนื่อง ห้ามข้ามห้ามซ้ำ</span></div>
        <div style="padding:var(--sp-3) var(--sp-4)">
          <div class="fieldrow"><span class="fieldrow__k">รูปแบบเลขที่
            <small>ของเดิมในฟอร์มกระดาษคือเลขสี่หลักเปล่า ๆ ตั้งไว้ให้เหมือนเดิม</small></span>
            <input class="field__input" value="{ลำดับ4หลัก}"></div>
          <div class="fieldrow"><span class="fieldrow__k">ตัวอย่างใบถัดไป</span>
            <span><b>0006</b></span></div>
          <div class="fieldrow"><span class="fieldrow__k">เริ่มนับใหม่</span>
            <select class="field__input"><option>ไม่เริ่มใหม่</option><option>ทุกปี</option>
            <option>ทุกเดือน</option></select></div>
          <div class="fieldrow"><span class="fieldrow__k">ใบล่าสุดที่ออกด้วยมือ
            <small>ระบบจะนับต่อจากเลขนี้ ไม่ให้ชนกับเล่มเดิม</small></span>
            <input class="field__input" value="0005"></div>
          <p class="fhint">
            ช่องที่ใส่ได้: <code>{ลำดับ4หลัก}</code> เปลี่ยนเลขหลักได้
            · <code>{ปี}</code> เป็น พ.ศ. · <code>{ปีค.ศ.}</code> · <code>{เดือน}</code>
            นอกนั้นพิมพ์ติดไปได้เลย เช่น <code>RC{ปี}-{ลำดับ4หลัก}</code>
          </p>
          <p class="fhint">
            ใบที่ยกเลิกจะไม่ถูกลบ ระบบออกเป็นใบยกเลิกแล้วเก็บเลขเดิมไว้
            ถ้าลบทิ้งเลขจะขาดช่วงแล้วอธิบายกับสรรพากรไม่ได้
          </p>
        </div>
      </div>

      <div class="panel">
        <div class="panel__h">หน้าตาใบเสร็จ <span>ใช้ฟอร์มเดิมของศูนย์ ข้อมูลผู้ออกดึงจากหน้าข้อมูลศูนย์</span></div>
        <div style="padding:var(--sp-3) var(--sp-4)">
          <div class="fieldrow"><span class="fieldrow__k">แบบฟอร์ม</span>
            <span style="display:flex;gap:var(--sp-2);align-items:center;flex-wrap:wrap">
              <span class="pchip pchip--ok">ฟอร์มศูนย์ · แถบฟ้า</span></span></div>
          <div class="fieldrow"><span class="fieldrow__k">โลโก้</span>
            <span style="display:flex;gap:var(--sp-2);align-items:center">
              <button class="btn btn--ghost btn--sm">เลือกรูป</button>
              <span class="pchip pchip--ok">logo.png</span></span></div>
          <div class="fieldrow"><span class="fieldrow__k">ผู้มีอำนาจลงนาม</span>
            <input class="field__input" value="ฐานวีร์ ธนชัยบุบผารมย์"></div>
          <div class="fieldrow"><span class="fieldrow__k">ลายเซ็นและตราประทับ
            <small>ไม่ใส่ก็ได้ ใบจะเว้นเส้นไว้ให้เซ็นมือเหมือนฟอร์มเดิม</small></span>
            <span style="display:flex;gap:var(--sp-2);align-items:center">
              <button class="btn btn--ghost btn--sm">เลือกรูป</button>
              <span class="pchip">ยังไม่มี</span></span></div>
          <div class="fieldrow"><span class="fieldrow__k">จำนวนบรรทัดในตาราง
            <small>ของเดิมหกบรรทัด เว้นไว้ให้ความสูงใบเท่ากันทุกใบ</small></span>
            <input class="field__input" value="6"></div>
          <div class="fieldrow"><span class="fieldrow__k">ออกใบเมื่อไหร่</span>
            <select class="field__input"><option>ออกเองเมื่อผู้ปกครองขอ</option>
            <option>ออกอัตโนมัติทุกครั้งที่รับเงิน</option></select></div>
        </div>
      </div>

      <div class="panel">
        <div class="panel__h">ส่งเอกสารแบบไหน <span>เลือกค่าตั้งต้น ตอนกดออกใบยังเปลี่ยนรายใบได้</span></div>
        <div class="picks" style="padding:var(--sp-3) var(--sp-4);margin:0">
          <label class="pick"><input type="radio" name="deliver" checked>
            <span class="pick__b"><span class="pick__t">ส่ง PDF ทางอีเมล</span>
            <span class="pick__d">A4 ไฟล์เดียวกับที่พิมพ์ ส่งเข้าอีเมลผู้ปกครองทันทีที่ออกใบ
              พร้อมเก็บสำเนาไว้ในไดรฟ์ของศูนย์</span></span></label>
          <label class="pick"><input type="radio" name="deliver">
            <span class="pick__b"><span class="pick__t">พิมพ์ A4</span>
            <span class="pick__d">เปิดหน้าพิมพ์เลย ไม่ส่งอีเมล
              เหมาะกับผู้ปกครองที่มารับเด็กเองทุกครั้ง</span></span></label>
          <label class="pick"><input type="radio" name="deliver">
            <span class="pick__b"><span class="pick__t" style="display:flex;align-items:center;gap:6px;flex-wrap:wrap">e-Tax Invoice by Email
              <span class="pchip pchip--alert">ต้องจด VAT ก่อน</span></span>
            <span class="pick__d">รูปแบบที่กรมสรรพากรรับรอง ไม่ใช่การแนบ PDF ส่งเมลเอง
              ต้องยื่นคำขอ แล้วส่งผ่านระบบประทับรับรองเวลาของ ETDA</span></span></label>
        </div>
        <div style="padding:0 var(--sp-4) var(--sp-3)">
          <div class="fieldrow"><span class="fieldrow__k">อีเมลที่ใช้ส่ง</span>
            <input class="field__input" value="homeykidsdshine@gmail.com"></div>
          <div class="fieldrow"><span class="fieldrow__k">เลขที่คำขอ e-Tax
            <small>กรอกแล้วตัวเลือกที่สามถึงจะเปิดใช้ได้</small></span>
            <input class="field__input" placeholder="ยังไม่ได้ยื่นคำขอ"></div>
          <div class="notice notice--warn" style="margin-top:var(--sp-3)">
            e-Tax Invoice by Email เป็นระบบของกรมสรรพากร รอเจ้าของยืนยันจะใช้หรือไม่
          </div>
          <p class="fhint">
            ตอนนี้ระบบเก็บค่านี้ไว้แล้ว แต่ยังส่งอีเมลเองไม่ได้
            ออกใบแล้วต้องกดพิมพ์ A4 เอง ส่วนการส่งเมลและเก็บสำเนาในไดรฟ์ยังไม่ได้ทำ
          </p>
        </div>
      </div>
    </div>

    <!-- ใบตัวอย่างกางไว้ให้เห็นตลอด ไม่ได้ซ่อนหลังปุ่ม
         ค่าในแท็บนี้ไม่มีอันไหนที่เดาผลลัพธ์ได้จากชื่อช่อง หกบรรทัดคือสูงแค่ไหน
         โลโก้ไปอยู่ตรงไหน รูปแบบเลขที่ออกมาหน้าตายังไง ตอบได้ทางเดียวคือเห็นใบ
         สลับดูได้สองชนิด เพราะใบกำกับภาษีมีบล็อกแยกฐานภาษีเพิ่มเข้ามา -->
    <aside class="rcset__r">
      <div class="stprev">
        <div class="stprev__h">
          <span class="stprev__k">ใบตัวอย่าง<small>เปลี่ยนตามค่าที่ตั้งอยู่ตอนนี้
            รวมถึงที่ยังไม่ได้กดบันทึก</small></span>
          <span class="seg">
            <button class="seg__b is-on">ใบเสร็จรับเงิน</button>
            <button class="seg__b">ใบกำกับภาษี</button>
          </span>
        </div>
        <div class="stprev__p">[ ใบ A4 แนวตั้ง 210×297 · ดูหน้า P12 และ P13 ]</div>
      </div>
    </aside>
    </div>
  </div>`);

// ─────────────────────────────── เอกสารจริงของศูนย์
// ถอดแบบจากฟอร์มที่ส่งมา ไม่ได้ออกแบบใหม่
// ของเดิมเป็นฟอร์มเปล่าหกบรรทัดไว้เขียนมือ ตัวนี้เป็นฟอร์มเดียวกันแต่พิมพ์เอง
// จึงเติมเท่าที่มีจริงแล้วเว้นบรรทัดที่เหลือไว้ กรอบกระดาษจะได้ไม่ขยับทุกใบ

const DOCLOGO = `<svg class="doc__logo" viewBox="0 0 72 72" aria-hidden="true">
  <circle cx="36" cy="36" r="35" fill="#FFFFFF"/>
  <circle cx="51" cy="27" r="7" fill="#FFC94D"/>
  <path d="M44 27h14M51 20v14" stroke="#FFC94D" stroke-width="2.4" stroke-linecap="round"/>
  <path d="M13 32L25 21l12 11v13a2 2 0 01-2 2H15a2 2 0 01-2-2z" fill="#F4845F"/>
  <path d="M10 32.5L25 19l15 13.5" stroke="#E2673F" stroke-width="3.2"
        stroke-linecap="round" stroke-linejoin="round" fill="none"/>
  <rect x="21" y="34" width="8" height="8" rx="1.5" fill="#FFFFFF"/>
  <text x="36" y="58" text-anchor="middle" font-size="9.5" font-weight="700"
        fill="#1B96BE" font-family="sans-serif">Homey Kids</text>
  <text x="36" y="67" text-anchor="middle" font-size="9.5" font-weight="700"
        fill="#1B96BE" font-family="sans-serif">D Shine</text>
</svg>`;

const DOCFOOT = `<div class="doc__foot">
  <span><i class="doc__fi"><svg viewBox="0 0 24 24" fill="currentColor"><path d="M6.6 2.5a2 2 0 012.7.9l1.3 2.6a2 2 0 01-.4 2.3l-1 1a13 13 0 005.5 5.5l1-1a2 2 0 012.3-.4l2.6 1.3a2 2 0 01.9 2.7l-.9 1.8a2.4 2.4 0 01-2.6 1.3C11.4 20.6 3.4 12.6 2.4 5.1A2.4 2.4 0 013.7 2.5z"/></svg></i>087-465-9059</span>
  <span><i class="doc__fi"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><rect x="2.5" y="5" width="19" height="14" rx="2.5"/><path d="M3 7l9 6 9-6"/></svg></i>homeykidsdshine@gmail.com</span>
  <span><i class="doc__fi"><svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 3C6.8 3 2.5 6.4 2.5 10.6c0 3.8 3.4 7 8 7.6.3.1.8.2.9.5.1.3.1.7 0 1l-.1.9c0 .3-.2 1 .9.6s5.9-3.5 8-6c1.4-1.5 2.1-3 2.1-4.6C22.3 6.4 18 3 12 3z"/></svg></i>@homeykidsdshine</span>
</div>`;

// ฟอร์มเดียว ใช้ได้สองแบบ สลับที่ตัวแปร vat ตัวเดียว
function docPaper(vat) {
  const rows = [
    ['ค่าคอร์สว่ายน้ำเบื้องต้น งวดที่ 2', '12 คาบ · เริ่ม 7 ก.ย. 2569', '1,800.00', '0.00', '1,800.00'],
    ['ค่าชุดว่ายน้ำและหมวก', 'ไซส์ 6–7 ขวบ', '450.00', '50.00', '400.00']
  ];
  const blank = 4;

  return `<div class="doc">
    <div class="doc__h">
      <div style="min-width:0">
        <div class="doc__co">โฮมมี่คิดส์ดีไซน์ กรุ๊ป จำกัด
          <small>Homey Kids D Shine Group Co.,LTD</small></div>
        <div class="doc__ad">126/9 หมู่ 9 ต.บางกร่าง อ.เมืองนนทบุรี จ.นนทบุรี<br>
          เลขประจำตัวผู้เสียภาษี: 0125569031056</div>
      </div>
      ${DOCLOGO}
    </div>

    <div class="doc__b">
      <div class="doc__t">${vat ? 'ใบเสร็จรับเงิน / ใบกำกับภาษี' : 'ใบเสร็จรับเงิน'}
        <small>${vat ? 'RECEIPT / TAX INVOICE · ต้นฉบับ' : 'RECEIPT'}</small></div>

      <div class="doc__boxes">
        <dl class="doc__box">
          <div><dt>ชื่อ–สกุล</dt><dd>:&nbsp; ด.ญ. มะลิวัลย์ รุ่งเรือง</dd></div>
          <div><dt>วันเริ่มฝึก</dt><dd>:&nbsp; 7 กันยายน 2569</dd></div>
          <div><dt>ชื่อผู้ฝึก</dt><dd>:&nbsp; ฐานวีร์ ธนชัยบุบผารมย์</dd></div>
          ${vat ? `<div><dt>ผู้เสียภาษี</dt><dd>:&nbsp; สุดา รุ่งเรือง · 3 1012 00987 65 4</dd></div>
          <div><dt>ที่อยู่</dt><dd>:&nbsp; 45/12 ถ.ติวานนท์ ต.ท่าทราย อ.เมืองนนทบุรี</dd></div>` : ''}
        </dl>
        <dl class="doc__box doc__box--r">
          <div><dt>เลขที่เอกสาร</dt><dd>: 0005</dd></div>
          <div><dt>วันที่</dt><dd>: 03/11/2569&nbsp;&nbsp; 17.20 น.</dd></div>
        </dl>
      </div>

      <div class="doc__tbw"><table class="doc__tb">
        <colgroup><col style="width:11%"><col><col style="width:16%">
          <col style="width:15%"><col style="width:18%"></colgroup>
        <thead><tr><th>รหัส</th><th>รายการ</th><th>จำนวนเงิน</th>
          <th>ส่วนลด</th><th>จำนวนเงินสุทธิ</th></tr></thead>
        <tbody>
          ${rows.map((r, i) => `<tr>
            <td class="c">${i + 1}</td>
            <td class="it">${esc(r[0])}<small>${esc(r[1])}</small></td>
            <td class="num">${r[2]}</td><td class="num">${r[3]}</td>
            <td class="num">${r[4]}</td></tr>`).join('')}
          ${Array.from({ length: blank }, (_, i) =>
            `<tr><td class="c">${rows.length + i + 1}</td><td></td><td></td>
              <td></td><td></td></tr>`).join('')}
        </tbody>
        <tfoot>
          <tr><td class="lab" colspan="2">รวมเป็นเงิน</td>
            <td class="num">2,250.00</td><td class="num">50.00</td>
            <td class="num">2,200.00</td></tr>
        </tfoot>
      </table></div>

      ${vat ? `<div class="doc__tbw"><table class="doc__tb doc__vat" style="margin-top:6px">
        <colgroup><col><col style="width:18%"></colgroup>
        <tr><td>ราคาสินค้าและบริการก่อนภาษี</td><td class="num">2,056.07</td></tr>
        <tr><td>ภาษีมูลค่าเพิ่ม 7%</td><td class="num">143.93</td></tr>
        <tr><td>จำนวนเงินรวมทั้งสิ้น</td><td class="num">2,200.00</td></tr>
      </table></div>` : ''}

      <div class="doc__baht">( สองพันสองร้อยบาทถ้วน )</div>
      <div class="doc__pay">ชำระเงินโดย : โอนเงิน</div>

      <div class="doc__sign">
        <span>ลงชื่อ</span>
        <span class="doc__line"><span class="doc__hand">ฐานวีร์</span></span>
        <span>ผู้รับเงิน</span>
      </div>
      <div class="doc__who">(ฐานวีร์ ธนชัยบุบผารมย์)</div>
    </div>

    ${DOCFOOT}
  </div>`;
}

add('admin', 'receiptdoc', 'ใบเสร็จรับเงิน',
  'ฟอร์มจริงของศูนย์ ระบบกรอกให้เองจากรายการที่รับเงิน ไม่ต้องพิมพ์ซ้ำ',
  () => `<div class="two">
    <div class="docwrap">
      <div class="doctools">
        <button class="btn btn--primary btn--sm">ส่งอีเมลให้ผู้ปกครอง</button>
        <button class="btn btn--ghost btn--sm">พิมพ์ A4</button>
        <button class="btn btn--ghost btn--sm">ดาวน์โหลด PDF</button>
        <button class="btn btn--ghost btn--sm">ยกเลิกใบนี้</button>
        <span class="fhint">ยกเลิกแล้วเลข 0005 ยังอยู่ ออกเป็นใบยกเลิกแทน</span>
      </div>
      ${docPaper(false)}
    </div>

    <div style="display:flex;flex-direction:column;gap:var(--sp-4);min-width:0">
      <div class="panel">
        <div class="panel__h">ส่งใบนี้ยังไง <span>เลือกตอนกดออกใบ ค่าตั้งต้นตั้งไว้ในหน้าตั้งค่า</span></div>
        <div class="picks" style="padding:var(--sp-3) var(--sp-4);margin:0">
          <label class="pick"><input type="radio" name="send" checked>
            <span class="pick__b"><span class="pick__t">ส่งไฟล์ PDF ทางอีเมล</span>
            <span class="pick__d">ขนาด A4 ไฟล์เดียวกับที่พิมพ์
              ผู้ปกครองเปิดอ่านและเก็บไว้ได้เลย ไม่ต้องรอรับกระดาษ</span></span></label>
          <label class="pick"><input type="radio" name="send">
            <span class="pick__b"><span class="pick__t">พิมพ์ A4 ให้ที่ศูนย์</span>
            <span class="pick__d">เปิดหน้าพิมพ์ทันที หนึ่งใบต่อหนึ่งแผ่น
              เซ็นแล้วยื่นให้ตอนมารับเด็ก</span></span></label>
          <label class="pick"><input type="radio" name="send">
            <span class="pick__b"><span class="pick__t" style="display:flex;align-items:center;gap:6px;flex-wrap:wrap">e-Tax Invoice by Email
              <span class="pchip pchip--alert">ยังเปิดใช้ไม่ได้</span></span>
            <span class="pick__d">แบบที่กรมสรรพากรรับรอง ต้องจด VAT
              ยื่นคำขอกับกรมสรรพากร และส่งผ่านระบบประทับรับรองเวลาของ ETDA ก่อน
              ไม่ใช่การแนบ PDF ส่งเมลเอง</span></span></label>
        </div>
        <p class="fhint" style="padding:0 var(--sp-4) var(--sp-3)">
          สองแบบแรกใช้ได้เลยวันนี้ ไฟล์เดียวกันทั้งคู่ ต่างกันแค่ปลายทาง
          ส่วนแบบที่สามปลดล็อกให้อัตโนมัติเมื่อกรอกเลขที่คำขอ e-Tax ในหน้าตั้งค่า
        </p>
      </div>

      <div class="panel">
        <div class="panel__h">ระบบกรอกช่องไหนให้บ้าง <span>ที่เหลือคือของตายในฟอร์ม</span></div>
        ${[['ชื่อ–สกุล · วันเริ่มฝึก · ชื่อผู้ฝึก', 'ดึงจากใบลงทะเบียนและคอร์สที่เด็กเรียนอยู่'],
           ['เลขที่เอกสาร', 'นับต่อจากเล่มเดิม ใบนี้คือ 0005 ใบถัดไป 0006 อัตโนมัติ'],
           ['รหัส · รายการ · จำนวนเงิน', 'มาจากรายการที่กดรับเงิน รวมค่าของเช่นชุดว่ายน้ำด้วย'],
           ['ส่วนลด', 'ถ้าไม่มีลงศูนย์ ไม่ปล่อยว่าง เพราะช่องว่างเติมทีหลังด้วยมือได้'],
           ['ตัวหนังสือจำนวนเงิน', 'แปลงจากยอดสุทธิ ไม่ต้องพิมพ์เอง'],
           ['ลายเซ็นและชื่อผู้รับเงิน', 'ใช้รูปลายเซ็นที่อัปโหลดไว้ในหน้าตั้งค่า']]
          .map(([a, b]) => `<div class="qrow"><span>${a}<small>${b}</small></span></div>`).join('')}
      </div>
    </div>
  </div>`);

add('admin', 'taxdoc', 'ใบกำกับภาษี',
  'ฟอร์มเดียวกัน เปลี่ยนแค่สามจุดที่กฎหมายบังคับ เปิดได้เมื่อจด VAT แล้วเท่านั้น',
  () => `<div class="two">
    ${docPaper(true)}

    <div style="display:flex;flex-direction:column;gap:var(--sp-4);min-width:0">
      <div class="panel">
        <div class="panel__h">ต่างจากใบเสร็จตรงไหน <span>เทียบกับใบซ้ายมือของหน้าที่แล้ว</span></div>
        ${[['ชื่อเอกสาร', 'ต้องมีคำว่า ใบกำกับภาษี และคำว่า ต้นฉบับ หรือ สำเนา'],
           ['ข้อมูลผู้ซื้อ', 'เพิ่มชื่อ ที่อยู่ และเลขผู้เสียภาษีของผู้ปกครองสองบรรทัดในกล่องซ้าย'],
           ['การแสดงยอด', 'เพิ่มสามบรรทัดใต้ตาราง ราคาก่อนภาษี · VAT 7% · รวมทั้งสิ้น'],
           ['การยกเลิก', 'ออกใบลดหนี้ ไม่ลบใบเดิม เลขที่ต้องไม่ขาดช่วง']]
          .map(([a, b]) => `<div class="qrow"><span>${a}<small>${b}</small></span></div>`).join('')}
        <div style="padding:var(--sp-3) var(--sp-4)">
          <div class="notice notice--warn">
            ตอนนี้ตั้งค่าไว้ว่า<b>ยังไม่จด VAT</b> หน้านี้จึงยังเป็นตัวอย่างอย่างเดียว
            ออกจริงไม่ได้ ถ้ายังไม่จดแล้วออกใบกำกับภาษีถือว่าผิดกฎหมาย
            ผมไม่ใช่ผู้ทำบัญชี เรื่องนี้ต้องให้ผู้ทำบัญชีของศูนย์ยืนยันก่อนเปิดใช้
          </div>
        </div>
      </div>

      <div class="panel">
        <div class="panel__h">ของเดิมในฟอร์มกระดาษที่ยังเก็บไว้
          <span>เปลี่ยนแล้วผู้ปกครองจะจำใบไม่ได้</span></div>
        ${[['หกบรรทัดในตาราง', 'กรอกจริงกี่บรรทัดก็ได้ ที่เหลือเว้นไว้ ความสูงใบจะได้เท่ากันทุกใบ'],
           ['แถบฟ้าหัวท้าย', 'คงสีเดิมของฟอร์ม ไม่ใช่สีของแอป เพราะนี่คือหน้าตาของศูนย์'],
           ['ช่องลายเซ็น', 'ยังมีเส้นให้เซ็นมือได้ ถ้าใบไหนอยากเซ็นสดแทนรูปลายเซ็น']]
          .map(([a, b]) => `<div class="qrow"><span>${a}<small>${b}</small></span></div>`).join('')}
      </div>
    </div>
  </div>`);
