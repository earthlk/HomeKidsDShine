// ============================================================
// Homey Kids D Shine — settings.js
// ตั้งค่าศูนย์
// ============================================================
//
// รวมค่าตั้งที่เคยกระจายอยู่หลายที่มาไว้ที่เดียว ตามที่วางไว้ใน mockup
// เป็นหน้าศูนย์รวมแบบมีแท็บ ไม่ใช่ฟอร์มยาวเรียงลงมา
// เพราะค่าตั้งมีสิบกว่าเรื่องที่ไม่เกี่ยวกัน คนเปิดมาหาทีละเรื่อง
// ไม่ได้มาอ่านทั้งหมด การเรียงต่อกันลงมาแปลว่าต้องเลื่อนผ่านเรื่องที่ไม่ได้หา
//
// แท็บที่ยังไม่ได้ทำก็ขึ้นในรายการ แต่บอกตรง ๆ ว่ายังไม่ได้ทำและรออะไรอยู่
// ไม่ใส่ช่องกรอกหรือสวิตช์ปลอมไว้ก่อน เพราะสวิตช์ที่กดแล้วไม่มีอะไรเกิดขึ้น
// อันตรายกว่าไม่มีสวิตช์ คนจะเชื่อว่าตั้งไปแล้วทั้งที่ระบบไม่ได้อ่านค่านั้นเลย
//
// ของที่แก้ไว้เก็บใน draft ไม่ใช่ในช่องกรอก สลับแท็บแล้วจึงไม่หาย
// ถ้าอ่านค่าจาก DOM ตอนกดบันทึก จะได้เฉพาะแท็บที่เปิดค้างอยู่
// ============================================================

const Settings = {

  data:     null,
  info:     null,
  draft:    {},
  bands:    [],
  tab:      'center',
  trainers: null,   // อ่านเมื่อเปิดแท็บเงื่อนไขการจ้างเท่านั้น
  acct:     null,   // อ่านเมื่อเปิดแท็บรอบบัญชีเท่านั้น
  exp:      null,   // อ่านเมื่อเปิดแท็บหมวดรายจ่ายเท่านั้น

  // ── รายการแท็บ ────────────────────────────────────────────
  // แบ่งสามกลุ่มตามว่าเป็นเรื่องของอะไร
  //   app     = ตั้งค่าศูนย์ เฉพาะเรื่องของตัวโปรแกรม
  //   finance = ตั้งค่าเรื่องเงินทั้งหมด อยู่ที่แท็บตั้งค่าในหน้าการเงินและบัญชี
  //   acct    = รอบบัญชีและยอดยกมา อยู่ที่แท็บบัญชี ติดกับปุ่มปิดเดือนที่ใช้ค่าชุดเดียวกัน
  // เครื่องมือวาดหน้า บันทึก และแถบบันทึกเป็นชุดเดียวกันทั้งสามที่ จึงใช้ร่วมกันโดยกรองตามกลุ่ม
  scope: 'app',

  TABS: [
    ['center',   'ข้อมูลศูนย์',                  'app'],
    ['rules',    'กฎของศูนย์',                   'app'],
    ['notify',   'การแจ้งเตือน',                 'app'],
    ['security', 'เครื่องและความปลอดภัย',         'app'],
    ['storage',  'ที่เก็บข้อมูลและสำรอง',         'app'],
    ['users',    'ผู้ใช้งาน',                    'app'],
    ['privacy',  'ข้อมูลส่วนบุคคล',               'app'],
    ['money',    'การรับเงิน',                   'finance'],
    ['courses',  'คอร์สและราคา',                 'finance'],
    ['hire',     'เงื่อนไขการจ้างผู้สอน',          'finance'],
    ['expense',  'หมวดรายจ่าย',                  'finance'],
    ['receipt',  'ใบเสร็จและใบกำกับภาษี',          'finance'],
    ['acct',     'รอบบัญชีและยอดยกมา',            'acct'],
  ],

  tabs() {
    return this.TABS.filter(t => t[2] === this.scope).map(t => [t[0], t[1]]);
  },

  async render(el) {
    el.innerHTML = `<div id="stBody">${UI.loading()}</div>`;
    const box = document.getElementById('stBody');

    const [a, b] = await Promise.all([
      API.call('getSettings'),
      API.call('getSystemInfo'),
    ]);
    if (!a.ok || !b.ok) {
      box.innerHTML = `<div class="card"><div class="notice notice--error">${
        UI.esc((a.ok ? b : a).message)}</div></div>`;
      return;
    }

    this.data  = a.data;
    this.info  = b.data;
    this.draft = {};
    this.bands = (b.data.bands || []).slice();
    // แท็บที่จำไว้อาจเป็นของอีกกลุ่ม (เช่นเพิ่งดูแท็บการเงินแล้วมาเปิดตั้งค่าศูนย์)
    if (!this.tabs().some(t => t[0] === this.tab)) this.tab = this.tabs()[0][0];
    this.paint(box);
  },

  paint(box) {
    const tabs = this.tabs();
    box.innerHTML = `
      <div class="set${tabs.length < 2 ? ' set--solo' : ''}">
        ${tabs.length < 2 ? '' : `<nav class="set__nav" aria-label="หัวข้อการตั้งค่า">
          ${tabs.map(([id, label]) => `
            <button class="set__t${this.tab === id ? ' is-on' : ''}"
              data-stab="${id}" aria-current="${this.tab === id ? 'page' : 'false'}">
              ${label}${this.soon(id) ? '<span class="set__soon">ยังไม่ได้ทำ</span>' : ''}
            </button>`).join('')}
        </nav>`}
        <div class="set__body" id="stPanel"></div>
      </div>
      <div class="stbar" id="stBar"></div>`;

    box.querySelectorAll('[data-stab]').forEach(b => {
      b.onclick = () => { Settings.tab = b.dataset.stab; Settings.paint(box); };
    });

    this.paintPanel();
    this.paintBar();

    // รายชื่อผู้ฝึกสอนใช้แค่แท็บเดียว ไม่ต้องดึงมาตั้งแต่เปิดหน้า
    // ทุกแท็บที่ไม่ได้ใช้ก็ไม่ต้องรอ แล้วหลังบ้าน Apps Script คิวงานเดียว
    // ยิงของที่ไม่ได้ใช้ไปคือทำให้ทุกคนที่เหลือรอนานขึ้นโดยเปล่าประโยชน์
    if (this.tab === 'hire' && !this.trainers) this.loadTrainers();
    if (this.tab === 'acct' && !this.acct)     this.loadAcct();
    if (this.tab === 'expense' && !this.exp)   this.loadExp();
  },

  async loadTrainers() {
    const res = await API.call('getTrainerBoard');
    this.trainers = res.ok ? (res.data.trainers || []) : [];
    if (this.tab === 'hire') this.paintPanel();
  },

  async loadAcct(force) {
    if (force) { API.clearCache(); this.acct = null; }
    const res = await API.call('getAccounting');
    this.acct = res.ok ? res.data : { months: [], bank: { open: [] } };
    if (this.tab === 'acct') this.paintPanel();
  },

  // แท็บที่ยังทำไม่เสร็จ ขึ้นป้าย "ยังไม่ได้ทำ" ที่ชื่อแท็บ
  // ตอนนี้ไม่มีแท็บไหนค้างอยู่ในกลุ่มนี้ (หมวดรายจ่ายทำแล้ว)
  soon(id) {
    return false;
  },

  paintPanel() {
    const box = document.getElementById('stPanel');
    if (!box) return;

    const fn = {
      center: () => this.pCenter(), money: () => this.pMoney(),
      rules: () => this.pRules(),   notify: () => this.pNotify(),
      security: () => this.pSecurity(), storage: () => this.pStorage(),
      users: () => this.pLink('ผู้ใช้งานและสิทธิ์', 'users',
        'เปิดบัญชี ปิดบัญชี และเปลี่ยนสิทธิ์ ทำที่หน้าผู้ใช้งาน',
        'เป็นงานที่ทำเรื่อย ๆ ไม่ใช่ค่าที่ตั้งครั้งเดียว จึงอยู่เป็นหน้าของตัวเอง ' +
        'ผู้ดูแลระบบไม่เคยตั้งรหัสผ่านให้ใคร ระบบส่งลิงก์ให้เจ้าตัวตั้งเอง'),
      privacy: () => this.pLink('ข้อมูลส่วนบุคคล', 'privacy',
        'คำขอใช้สิทธิ์ตาม PDPA และบันทึกการเข้าถึงข้อมูล',
        'ดูได้ว่าใครเปิดดูข้อมูลเด็กคนไหนเมื่อไหร่ และจัดการคำขอลบหรือขอสำเนาข้อมูล'),
      courses: () => this.pLink('คอร์สและราคา', 'courses',
        'ราคาคอร์ส จำนวนคาบ และค่าสอนต่อคาบ ตั้งที่หน้าคอร์ส',
        'ค่าสอนเป็นของคอร์ส ไม่ใช่ค่ากลางของศูนย์ เพราะว่ายน้ำกับศิลปะจ่ายไม่เท่ากัน ' +
        'และทับเป็นรายคนได้ที่หน้าผู้ฝึกสอน'),
      hire:    () => this.pHire(),
      expense: () => this.pExpense(),
      receipt: () => this.pReceipt(),
      acct:    () => this.pAcct(),
    }[this.tab];

    box.innerHTML = fn ? fn() : '';
    this.bindPanel(box);
    if (this.tab === 'expense') this.bindExpense(box);
  },

  // ── ตัวช่วยสร้างแถว ───────────────────────────────────────
  // แถวละค่า ชื่อซ้าย ช่องกรอกขวา ตามแบบใน mockup
  val(key) {
    return this.draft[key] !== undefined ? this.draft[key] : (this.data[key] || '');
  },

  frow(key, label, hint, opts) {
    const o = opts || {};
    return `
      <div class="fieldrow">
        <span class="fieldrow__k">${label}${hint ? `<small>${hint}</small>` : ''}</span>
        <input class="field__input" id="${o.id || 'f_' + key}" data-set="${key}"
          type="${o.type || 'text'}" value="${UI.esc(this.val(key))}"
          placeholder="${UI.esc(o.ph || '')}">
      </div>`;
  },

  panel(title, note, body) {
    return `
      <section class="panel">
        <div class="panel__h">${title}${note ? `<span>${note}</span>` : ''}</div>
        <div class="panel__b">${body}</div>
      </section>`;
  },

  bindPanel(box) {
    box.querySelectorAll('[data-set]').forEach(el => {
      el.oninput = () => {
        Settings.draft[el.dataset.set] = el.value;
        Settings.paintBar();
        Settings.paintPreview();   // ใบตัวอย่างขยับตามทุกตัวอักษรที่พิมพ์
      };
    });

    // ค่าบางตัวเป็นตัวตัดสินว่าตัวเลือกอื่นเปิดให้เลือกได้ไหม
    // เช่นจด VAT แล้วหรือยัง เปลี่ยนแล้วต้องวาดใหม่ทันที ไม่งั้นคนจะเห็นตัวเลือก
    // ที่ยังปิดอยู่ทั้งที่เงื่อนไขครบแล้ว แล้วคิดว่าระบบเสีย
    //
    // วาดใหม่ตอน change ไม่ใช่ตอน input เพราะวาดใหม่ทุกตัวอักษรจะทำให้เคอร์เซอร์หลุด
    const redraw = ['vatRegistered', 'etaxRequestNo', 'hireModel', 'withholding'];
    box.querySelectorAll('[data-set]').forEach(el => {
      if (redraw.indexOf(el.dataset.set) < 0) return;
      el.onchange = () => {
        // "กำหนดเอง" ไม่ใช่ค่าที่เก็บได้ มันเป็นแค่การบอกว่าจะพิมพ์เอง
        // จึงเปลี่ยนเป็นตัวเลขตั้งต้นให้ทันที ช่องกรอกจะได้โผล่มาพร้อมค่าที่บันทึกได้
        Settings.draft[el.dataset.set] = el.value === 'custom' ? '1' : el.value;
        Settings.paintPanel();
        Settings.paintBar();
      };
    });
    box.querySelectorAll('[data-go]').forEach(b => {
      b.onclick = () => {
        // แท็บรายจ่ายอยู่ในหน้าการเงินและบัญชี ถ้าอยู่ในหน้านั้นอยู่แล้วแค่สลับแท็บ ไม่โหลดหน้าใหม่
        if (b.dataset.go === 'expense' && document.getElementById('lgBody')) return Ledger.go('out');
        App.go(b.dataset.go);
      };
    });

    this.bindPreview(box);

    // อัตราเฉพาะตัวแก้ที่หน้าผู้ฝึกสอน ที่นี่แค่พาไป พร้อมเปิดคนที่กดไว้ให้เลย
    box.querySelectorAll('[data-trainer]').forEach(b => {
      b.onclick = () => {
        App.pending = { page: 'trainers', q: b.dataset.trainer };
        App.go('trainers');
      };
    });

    box.querySelectorAll('[data-confirm]').forEach(b => {
      b.onclick = (e) => UI.run(e.currentTarget, 'กำลังยืนยัน', async () => {
        const r = await API.call('confirmPayment', { id: b.dataset.confirm, confirmed: true });
        if (!r.ok) return UI.toast(r.message, 'error');
        UI.toast('ยืนยันแล้วว่าเงินเข้า');
        await Settings.loadAcct(true);
      });
    });
    box.querySelectorAll('[data-close]').forEach(b => {
      b.onclick = (e) => UI.run(e.currentTarget, 'กำลังปิด',
        () => Settings.closeMonth(b.dataset.close, false));
    });
    box.querySelectorAll('[data-reopen]').forEach(b => {
      b.onclick = () => Settings.askReopen(b.dataset.reopen);
    });

    box.querySelectorAll('[data-pick]').forEach(b => {
      b.onclick = () => box.querySelector(`[data-file="${b.dataset.pick}"]`).click();
    });
    box.querySelectorAll('[data-clear]').forEach(b => {
      b.onclick = () => {
        Settings.draft[b.dataset.clear] = '';
        Settings.paintPanel();
        Settings.paintBar();
      };
    });
    box.querySelectorAll('[data-file]').forEach(el => {
      el.onchange = () => {
        const f = el.files && el.files[0];
        if (!f) return;
        Settings.shrink(f, (uri) => {
          if (!uri) return UI.toast('รูปนี้ใหญ่เกินไป ลองใช้รูปที่เล็กกว่านี้', 'error');
          Settings.draft[el.dataset.file] = uri;
          Settings.paintPanel();
          Settings.paintBar();
        });
      };
    });

    this.bindAges(box);
  },

  // ── ข้อมูลศูนย์ ───────────────────────────────────────────
  pCenter() {
    const d = this.info.defaults;
    return this.panel('ข้อมูลศูนย์', 'ขึ้นบนอีเมลที่ระบบส่ง ใบเสร็จ และไฟล์สรุปการเงิน',
      this.frow('centerName', 'ชื่อศูนย์', '', { ph: d.centerName }) +
      this.frow('taxId', 'เลขประจำตัวผู้เสียภาษี', '13 หลัก') +
      this.frow('centerPhone', 'โทรศัพท์') +
      this.frow('centerEmail', 'อีเมลติดต่อ', 'ให้ผู้ปกครองตอบกลับมาที่นี่') +
      this.frow('centerAddress', 'ที่อยู่'));
  },

  // ── การรับเงิน ────────────────────────────────────────────
  pMoney() {
    return this.panel('พร้อมเพย์ของศูนย์',
      'ใช้สร้าง QR แบบล็อกยอดให้ผู้ปกครองสแกนจ่าย',
      this.frow('promptpayId', 'เบอร์พร้อมเพย์ หรือเลขผู้เสียภาษี',
        'เบอร์มือถือ 10 หลัก หรือเลขผู้เสียภาษี 13 หลัก') +
      this.frow('promptpayName', 'ชื่อบัญชี', 'ชื่อที่จะขึ้นในแอปธนาคารของผู้โอน') +
      `<p class="fhint">ยอดเงินถูกล็อกมากับ QR ผู้โอนแก้ยอดเองไม่ได้
        และ QR สร้างในเครื่องทั้งหมด เลขบัญชีกับยอดเงินไม่ได้ถูกส่งออกไปข้างนอก</p>`);
  },

  // ── กฎของศูนย์ ────────────────────────────────────────────
  pRules() {
    return this.panel('ช่วงอายุของกลุ่มเด็ก',
      'ใช้จัดกลุ่มในหน้าเด็กและผู้ปกครอง',
      `<div class="ages" id="ageBox">${this.ageRows()}</div>
       <div class="ages__act">
         <button class="btn btn--ghost btn--sm" data-age="add">เพิ่มช่วง</button>
         <button class="btn btn--ghost btn--sm" data-age="reset">คืนค่าตั้งต้น</button>
       </div>
       <p class="fhint">ช่วงต้องต่อกันพอดี อายุเริ่มของช่วงถัดไปคืออายุสิ้นสุดของช่วงก่อนบวกหนึ่ง
         เว้นช่องไว้จะมีเด็กที่ไม่เข้ากลุ่มไหนเลย ซ้อนกันเด็กคนเดียวจะเข้าสองกลุ่ม</p>`)

    + this.panel('การขาดเรียน', 'ตั้งใจไม่ให้ตัดสินอัตโนมัติ',
      `<p class="sttext">เด็กขาดเรียนด้วยเหตุผลที่ต่างกันมาก ป่วย ติดธุระครอบครัว รถติด
        หรือไม่ได้แจ้งล่วงหน้า กฎตายตัวข้อเดียวจะตัดสินผิดเป็นประจำ
        ระบบจึงยกทุกกรณีขึ้นมาให้คนตัดสินเอง ว่าจะให้ชดเชย เลื่อน หรือหักคาบ</p>
       <p class="sttext">รายการที่รอตัดสินอยู่ที่หน้าเช็กชื่อ แท็บ "รอตัดสิน"
         และขึ้นเป็นงานค้างบนหน้าภาพรวมด้วย</p>
       <button class="btn btn--ghost btn--sm" data-go="attendance">ไปหน้าเช็กชื่อ</button>`)

    + this.panel('กฎที่ยังไม่ได้ทำ', 'อยู่ในแผน',
      this.list([
        'เตือนเมื่อคอร์สใกล้หมด ว่าเหลือกี่คาบถึงจะเตือน',
        'อายุของการลงทะเบียน ว่าลงไว้แล้วไม่เริ่มเรียนภายในกี่เดือนถือว่าหมดอายุ',
        'ให้คาบชดเชยอัตโนมัติเมื่อผู้ปกครองแจ้งล่วงหน้าตามเวลาที่กำหนด',
      ]));
  },

  // ── การแจ้งเตือน ──────────────────────────────────────────
  pNotify() {
    const q   = this.info.mailQuota;
    const low = q >= 0 && q < 20;

    return this.panel('อีเมลที่ระบบส่ง', 'ทั้งคู่ปิดไม่ได้ เพราะเป็นทางเข้าใช้งาน',
      `<ul class="stlist">
         <li><b>ลิงก์เชิญ</b> ส่งตอนเปิดบัญชีใหม่ ให้เจ้าตัวตั้งรหัสผ่านเอง</li>
         <li><b>ลิงก์ตั้งรหัสใหม่</b> ส่งตอนมีคนกดลืมรหัสผ่านที่หน้าเข้าสู่ระบบ</li>
       </ul>
       <div class="stfact${low ? ' stfact--warn' : ''}">
         <span class="stfact__k">โควตาอีเมลที่เหลือวันนี้</span>
         <span class="stfact__v">${q < 0 ? 'ดูไม่ได้' : q + ' ฉบับ'}</span>
       </div>
       <p class="fhint">Google จำกัดจำนวนอีเมลต่อวัน ใช้หมดแล้วลิงก์จะส่งไม่ออกเงียบ ๆ
         จนถึงเที่ยงคืน${low ? ' ตอนนี้เหลือน้อยแล้ว ถ้าต้องเปิดบัญชีหลายคนให้รอพรุ่งนี้' : ''}</p>`)

    + this.panel('การแจ้งเตือนที่ยังไม่ได้ทำ', 'อยู่ในแผน',
      this.list([
        'แจ้งผู้ปกครองทาง LINE เมื่อใกล้ถึงวันเรียน หรือเมื่อมีบันทึกกิจกรรมใหม่',
        'แจ้งเตือนยอดค้างชำระเมื่อเลยกำหนด',
        'สรุปงานค้างประจำวันส่งให้ผู้ดูแลศูนย์ตอนเช้า',
      ]));
  },

  // ── เครื่องและความปลอดภัย ─────────────────────────────────
  pSecurity() {
    const d = this.info.defaults;
    return this.panel('ลิงก์ในอีเมลและอายุการใช้งาน',
      'ระบบส่งลิงก์ให้คนตั้งรหัสผ่านเอง ไม่มีใครรู้รหัสของคนอื่น',
      this.frow('siteUrl', 'ที่อยู่หน้าเว็บ',
        'ต้องตรงกับที่หน้าเว็บอยู่จริง ไม่งั้นลิงก์ในอีเมลจะเปิดไม่ขึ้น',
        { ph: d.siteUrl }) +
      this.frow('inviteTtlHours', 'ลิงก์เชิญใช้ได้ (ชั่วโมง)',
        'สั้นไปจะหมดอายุก่อนผู้ปกครองเปิดอีเมลเจอ',
        { type: 'number', ph: String(d.inviteTtlHours) }) +
      this.frow('resetTtlMinutes', 'ลิงก์ตั้งรหัสใหม่ใช้ได้ (นาที)',
        'ควรสั้น เพราะใครที่เปิดอีเมลได้ก็เข้าบัญชีได้',
        { type: 'number', ph: String(d.resetTtlMinutes) }) +
      this.frow('sessionTtlHours', 'ล็อกอินค้างได้ (ชั่วโมง)', '',
        { type: 'number', ph: String(d.sessionTtlHours) }))

    + this.panel('ด่านที่ยังไม่ได้ทำ', 'อยู่ในแผน',
      this.list([
        'ยืนยันเครื่องใหม่ทางอีเมล เข้าจากเครื่องที่ไม่รู้จักต้องใส่รหัสจากอีเมลก่อน',
        'รายชื่อเครื่องที่เชื่อถือแล้ว และถอดออกได้ทุกเมื่อ',
        'ล็อกบัญชีชั่วคราวเมื่อใส่รหัสผิดหลายครั้ง',
      ]) +
      `<div class="notice notice--warn">
        ด่านพวกนี้ป้องกันบัญชีในระบบเท่านั้น <b>ตัวชีตที่เก็บข้อมูลจริงอยู่ใน Google Drive</b>
        ใครเข้าถึงบัญชี Google ที่เป็นเจ้าของชีตได้ก็อ่านได้ทั้งหมดโดยไม่ผ่านระบบนี้เลย
        จึงต้องเปิดการยืนยันสองชั้นของบัญชี Google ด้วย
      </div>`);
  },

  // ── ที่เก็บข้อมูลและสำรอง ─────────────────────────────────
  pStorage() {
    const c = this.info.counts;
    const rows = [
      ['ผู้ใช้งาน', c.users], ['ผู้ปกครอง', c.parents], ['เด็ก', c.children],
      ['ผู้ฝึกสอน', c.trainers], ['คอร์ส', c.courses],
      ['นัดหมาย', c.sessions], ['รายการรับเงิน', c.payments],
    ];

    return this.panel('ข้อมูลอยู่ที่ไหน', UI.esc(this.info.sheetName || ''),
      `<div class="stnums">
         ${rows.map(([k, v]) => `<div class="stnum">
           <span class="stnum__v">${v}</span><span class="stnum__k">${k}</span></div>`).join('')}
       </div>
       <p class="sttext">ข้อมูลทั้งหมดอยู่ในชีตเดียวใน Google Drive ของบัญชีที่รันสคริปต์
         ระบบไม่ได้เก็บสำเนาไว้ที่อื่น</p>
       <a class="btn btn--ghost btn--sm" target="_blank" rel="noopener"
         href="${UI.esc(this.info.sheetUrl)}">เปิดชีตข้อมูล</a>`)

    + this.panel('การสำรองข้อมูล', 'ไม่ต้องกดเอง',
      `<p class="sttext">Google Drive เก็บประวัติทุกการแก้ไขให้อยู่แล้ว
         ย้อนไปดูหรือกู้คืนได้จากเมนู ไฟล์ › ประวัติเวอร์ชัน ในตัวชีตเอง
         ไม่มีปุ่มสำรองในหน้านี้เพราะจะกลายเป็นสำเนาที่เก่ากว่าของจริงเสมอ</p>
       <p class="fhint">ชีตนี้คือข้อมูลจริงทั้งหมด ใครเปิดได้ก็เห็นข้อมูลเด็กและผู้ปกครอง
         ทั้งศูนย์ อย่าแชร์ให้คนนอก และอย่าตั้งเป็นใครมีลิงก์ก็เปิดได้</p>`);
  },

  // ── รอบบัญชีและยอดยกมา ────────────────────────────────────
  // สามอย่างที่ขาดแล้วตัวเลขผิดโดยไม่มีอะไรฟ้อง
  pAcct() {
    // ยอดยกมาเป็นของที่ตั้งครั้งเดียวตอนย้ายเข้าระบบ ไม่ใช่ค่าที่ปรับเรื่อย ๆ
    // จึงอยู่ที่หน้าเริ่มต้นระบบคู่กับขั้นตอนอื่นของการย้ายเข้า
    // ตรงนี้แสดงให้เห็นว่าตอนนี้ตั้งอะไรไว้ แล้วพาไปแก้ที่เดียว
    return this.panel('ยอดยกมา', 'ตั้งที่หน้าเริ่มต้นระบบ', this.acctOpening())

    + this.panel('ปิดเดือน', 'ล็อกแล้วบันทึกย้อนหลังเข้าเดือนนั้นไม่ได้', this.acctMonths())

    + this.panel('กระทบยอดธนาคาร', 'ยืนยันว่าเงินเข้าบัญชีจริง', this.acctBank());
  },

  acctOpening() {
    const a = this.acct;
    if (!a) return '<p class="fhint">กำลังอ่านยอดยกมา…</p>';
    const o = a.opening;

    const row = (k, v) => `
      <div class="fieldrow"><span class="fieldrow__k">${k}</span>
        <span><b>${v}</b></span></div>`;

    return row('เริ่มใช้ระบบวันที่',
        o.start ? UI.esc(UI.thaiDate(o.start)) : 'ยังไม่ได้กำหนด')
      + row('เงินสดและเงินฝากยกมา', UI.money(o.cash))
      + row('ลูกหนี้ยกมา', UI.money(o.receivable))
      + row('ภาระค่าสอนคงค้างยกมา', UI.money(o.deferred))
      + `<button class="btn btn--ghost btn--sm" data-go="setup">ไปหน้าเริ่มต้นระบบ</button>
         ${o.start ? '' : `<p class="fhint">ยังไม่ได้กำหนดวันเริ่มใช้ระบบ
           สรุปการเงินจึงยังคำนวณเงินคงเหลือให้ไม่ได้</p>`}`;
  },

  acctMonths() {
    const a = this.acct;
    if (!a) return '<p class="fhint">กำลังอ่านรอบบัญชี…</p>';
    if (!a.months.length) return UI.empty('ยังไม่มีเดือนให้ปิด', 'ตั้งวันเริ่มใช้ระบบก่อน');

    return `<div class="irows">${a.months.map(m => `
      <div class="irow">
        <span class="irow__open" style="cursor:default">
          <span class="irow__who">${UI.esc(m.label)}
            <small>${m.current ? 'เดือนปัจจุบัน'
              : m.closed ? 'ปิดแล้ว · ' + UI.esc(UI.thaiDate(m.closedAt, 'short'))
              : 'ยังไม่ปิด' + (m.unconfirmed
                  ? ' · มี ' + m.unconfirmed + ' รายการยังไม่ยืนยันเงินเข้า' : '')
                + (m.pendingRecurring ? ' · มีรายการประจำ ' + m.pendingRecurring + ' รายการที่ยังไม่ยืนยัน' : '')
                + (m.missingSlips ? ' · ยังไม่แนบสลิป ' + m.missingSlips + ' รายการ' : '')}</small></span>
        </span>
        ${m.current ? '<span class="irow__tag">กำลังเดิน</span>'
          : m.closed
            ? `<button class="irow__act" data-reopen="${UI.esc(m.ym)}">เปิดใหม่</button>`
            : (m.pendingRecurring || m.missingSlips)
              // หลังบ้านไม่ปิดให้อยู่แล้ว พาไปจัดการที่หน้ารายจ่ายเลย ไม่ต้องกดแล้วเจอข้อความเด้ง
              ? `<button class="irow__act irow__act--go" data-go="expense">ไปจัดการที่แท็บรายจ่าย</button>`
              : `<button class="irow__act${m.unconfirmed ? '' : ' irow__act--go'}"
                 data-close="${UI.esc(m.ym)}" data-busy="กำลังปิด">ปิดเดือน</button>`}
      </div>`).join('')}</div>
    <p class="fhint">ปิดได้เฉพาะเดือนที่ผ่านไปแล้ว ปิดเดือนที่ยังเดินอยู่คือล็อกตัวเอง
      ไม่ให้บันทึกเงินของวันนี้ เปิดใหม่ได้แต่ต้องบอกเหตุผล เพราะตัวเลขที่สรุปไปแล้วจะเปลี่ยน</p>`;
  },

  // ปิดเดือนทั้งที่ยังมีเงินโอนที่ไม่ได้ยืนยัน หลังบ้านจะไม่ปิดให้ทันที
  // แต่ส่งรายการที่ค้างกลับมาถามก่อน ปิดไปเลยเงียบ ๆ แปลว่ารับรองตัวเลข
  // ที่ยังไม่รู้ว่าจริงไหม ซึ่งเป็นสิ่งที่การปิดเดือนมีไว้ป้องกัน
  async closeMonth(ym, anyway) {
    const res = await API.call('closeMonth', { ym: ym, anyway: !!anyway });
    if (!res.ok) return UI.toast(res.message, 'error');

    if (res.data.needConfirm) {
      UI.openSheet(`
        <div class="sheet__title">ปิด ${UI.esc(res.data.label)} เลยหรือไม่</div>
        <p class="sttext">${UI.esc(res.data.message)}</p>
        <div class="irows">${res.data.open.map(x => `
          <div class="irow"><span class="irow__open" style="cursor:default">
            <span class="irow__who">${UI.esc(x.child || 'ไม่ทราบชื่อเด็ก')}
              <small>${UI.esc(UI.thaiDate(x.paidAt, 'short'))}</small></span>
            <span class="irow__num"><b>${UI.money(x.amount)}</b></span></span>
            <span class="irow__act irow__act--off" aria-hidden="true"></span></div>`).join('')}
        </div>
        <p class="sttext">ปิดไปเลยได้ แต่เท่ากับรับรองว่ายอดพวกนี้เข้าบัญชีจริง
          ทั้งที่ยังไม่ได้เปิดแอปธนาคารดู</p>
        <div class="sheet__actions">
          <button class="btn btn--ghost" data-x>กลับไปยืนยันก่อน</button>
          <button class="btn btn--primary" id="closeAnyway" data-busy="กำลังปิด">ปิดเลย</button>
        </div>`);

      document.querySelector('[data-x]').onclick = () => UI.closeSheet();
      document.getElementById('closeAnyway').onclick = (e) =>
        UI.run(e.currentTarget, 'กำลังปิด', async () => {
          UI.closeSheet();
          await Settings.closeMonth(ym, true);
        });
      return;
    }

    UI.toast('ปิด ' + res.data.label + ' แล้ว');
    await this.loadAcct(true);
  },

  askReopen(ym) {
    UI.openSheet(`
      <div class="sheet__title">เปิดเดือนนี้ใหม่</div>
      <p class="sttext">ตัวเลขที่สรุปส่งผู้ทำบัญชีไปแล้วจะเปลี่ยนได้อีก
        ระบบจึงบันทึกไว้ว่าใครเปิดและเพราะอะไร</p>
      <input class="field__input" id="roReason" placeholder="เหตุผลที่ต้องเปิดใหม่">
      <div class="sheet__actions">
        <button class="btn btn--ghost" data-x>ไม่เปิด</button>
        <button class="btn btn--primary" id="roGo" data-busy="กำลังเปิด">ยืนยันเปิดใหม่</button>
      </div>`);

    document.querySelector('[data-x]').onclick = () => UI.closeSheet();
    document.getElementById('roGo').onclick = (e) =>
      UI.run(e.currentTarget, 'กำลังเปิด', async () => {
        const reason = document.getElementById('roReason').value.trim();
        const r = await API.call('reopenMonth', { ym: ym, reason: reason });
        if (!r.ok) return UI.toast(r.message, 'error');
        UI.closeSheet();
        UI.toast('เปิด ' + r.data.label + ' ใหม่แล้ว');
        await Settings.loadAcct(true);
      });
  },

  acctBank() {
    const a = this.acct;
    if (!a) return '<p class="fhint">กำลังอ่านรายการโอน…</p>';
    const b = a.bank;

    return `
      <div class="irows">
        <div class="irow"><span class="irow__open" style="cursor:default">
          <span class="irow__who">ยอดที่บันทึกว่าโอนแล้ว
            <small>${UI.esc(b.label)} · ${b.count} รายการ</small></span>
          <span class="irow__num"><b>${UI.money(b.total)}</b></span></span>
          <span class="irow__act irow__act--off" aria-hidden="true"></span></div>
        <div class="irow"><span class="irow__open" style="cursor:default">
          <span class="irow__who">ยืนยันแล้วว่าเงินเข้า
            <small>${b.okCount} รายการ</small></span>
          <span class="irow__num"><b>${UI.money(b.okSum)}</b></span></span>
          <span class="irow__act irow__act--off" aria-hidden="true"></span></div>
      </div>

      ${b.open.length ? `
        <div class="fieldrow"><span class="fieldrow__k">ยังไม่ได้ยืนยัน
          <small>${b.open.length} รายการ รวม ${UI.money(b.openSum)}</small></span></div>
        <div class="irows">${b.open.map(x => `
          <div class="irow">
            <span class="irow__open" style="cursor:default">
              <span class="irow__who">${UI.esc(x.child || 'ไม่ทราบชื่อเด็ก')}
                <small>${UI.esc(UI.thaiDate(x.paidAt, 'short'))}${
                  x.ref ? ' · อ้างอิง ' + UI.esc(x.ref) : ''}</small></span>
              <span class="irow__num"><b>${UI.money(x.amount)}</b></span>
            </span>
            <button class="irow__act irow__act--go" data-confirm="${UI.esc(x.id)}"
              data-busy="กำลังยืนยัน">เงินเข้าแล้ว</button>
          </div>`).join('')}</div>`
        : '<p class="fhint">เงินโอนของเดือนนี้ยืนยันครบแล้ว</p>'}

      <p class="fhint">ระบบไม่ได้เชื่อมกับบัญชีธนาคาร การยืนยันคือคนเปิดแอปธนาคารดูแล้วติ๊กเอง
        มีไว้กันสลิปปลอมและกรณีโอนไม่สำเร็จแต่สลิปขึ้นแล้ว เงินสดไม่ต้องยืนยันเพราะเงินอยู่ในมือ</p>`;
  },

  // ── เงื่อนไขการจ้างผู้สอน ─────────────────────────────────
  // ค่าพวกนี้คิดเงินจริง ไม่ใช่แค่หน้าตา ตั้งผิดแล้วผู้สอนได้ไม่ครบ
  // ทุกช่องจึงบอกไว้ด้วยว่ามีผลกับอะไร ไม่ได้มีแค่ชื่อช่อง
  pHire() {
    const m    = String(this.val('hireModel') || this.info.defaults.hireModel);
    const rate = { perHead: 'hirePerHead', 'base+head': 'hirePerHead', perHour: 'hirePerHour' }[m];

    return this.panel('รูปแบบการจ้าง', 'ค่ากลางของศูนย์ ทับเป็นรายคนได้ที่ข้างล่าง',
      this.picks('hireModel', [
        { v: 'perClass', t: 'รายคาบ',
          d: 'จ่ายต่อคาบที่สอนจริง ไม่ขึ้นกับจำนวนเด็ก อัตรามาจากคอร์ส' },
        { v: 'perHead', t: 'รายหัวเด็ก',
          d: 'อัตราต่อคน คูณจำนวนเด็กที่มาเรียนในคาบนั้น เด็กขาดไม่นับ' },
        { v: 'base+head', t: 'รายคาบ บวกต่อหัว',
          d: 'ฐานต่อคาบจากคอร์ส แล้วบวกเพิ่มตั้งแต่เด็กคนที่กำหนด' },
        { v: 'perHour', t: 'รายชั่วโมง',
          d: 'คูณจากเวลาจริงของคาบ เหมาะกับคอร์สที่ยาวไม่เท่ากัน' },
        { v: 'salary', t: 'เงินเดือน', off: true, chip: 'ยังไม่ได้ทำ', chipK: 'alert',
          d: 'คงที่ต่อเดือน ไม่ผูกกับจำนวนคาบ · ต้องมีรอบจ่ายรายเดือนก่อน ' +
             'ซึ่งคนละแบบกับตอนนี้ที่เลือกคาบแล้วจ่าย' },
        { v: 'salary+', t: 'เงินเดือน บวกคาบส่วนเกิน', off: true,
          chip: 'ยังไม่ได้ทำ', chipK: 'alert',
          d: 'ฐานเดือนครอบคลุมโควตา เกินแล้วคิดเพิ่มรายคาบ · รอรอบจ่ายรายเดือนเหมือนกัน' },
        { v: 'share', t: 'ส่วนแบ่งรายได้', off: true, chip: 'ยังไม่ได้ทำ', chipK: 'alert',
          d: 'เปอร์เซ็นต์ของค่าคอร์สที่เก็บเงินได้จริง · ต้องผูกค่าสอนกับยอดที่รับเงินมาแล้ว ' +
             'ไม่ใช่กับคาบที่สอน คาบที่สอนไปแล้วแต่ยังไม่ได้เก็บเงินจะยังจ่ายไม่ได้' },
      ]) +
      (rate ? this.frow(rate,
        m === 'perHour' ? 'อัตราต่อชั่วโมง' : 'อัตราต่อเด็กหนึ่งคน',
        m === 'base+head' ? 'บวกเพิ่มจากฐานของคอร์ส' : '',
        { type: 'number' }) : '') +
      (m === 'base+head' ? this.frow('hireHeadFrom', 'เริ่มบวกตั้งแต่เด็กคนที่',
        'คนก่อนหน้านี้ถือว่ารวมอยู่ในฐานแล้ว',
        { type: 'number', ph: String(this.info.defaults.hireHeadFrom) }) : '') +
      (m === 'perClass'
        ? '<p class="fhint">อัตราต่อคาบตั้งที่หน้าคอร์ส เพราะว่ายน้ำกับศิลปะจ่ายไม่เท่ากัน</p>'
        : ''))

    + this.panel('เงื่อนไขเพิ่มเติม', 'ใช้ร่วมกับทุกรูปแบบ',
      this.whRow() +
      this.srow('absentAllPay', 'เด็กไม่มาทั้งคาบ', 'ผู้สอนมารอแล้วไม่มีใครมา', [
        ['full', 'จ่ายเต็ม'], ['half', 'จ่ายครึ่ง'],
        ['none', 'ไม่จ่าย'], ['ask', 'ถามทุกครั้ง'],
      ]) +
      this.srow('substitutePay', 'คาบที่สอนแทน',
        'จ่ายใครระหว่างคนสอนจริงกับผู้สอนประจำ', [
        ['actual',  'จ่ายคนที่สอนจริง'],
        ['regular', 'จ่ายผู้สอนประจำ ให้ไปตกลงกันเอง'],
      ]) +
      this.frow('travelPerClass', 'ค่าเดินทางต่อคาบ',
        'บวกทุกคาบที่ผู้สอนมาจริง', { type: 'number', ph: '0' }) +
      this.frow('monthlyMin', 'ขั้นต่ำต่อเดือน',
        'ได้ไม่ถึงให้เติมให้ถึง เติมก่อนหักภาษี',
        { type: 'number', ph: 'ไม่กำหนด' }) +
      `<p class="fhint">
         ภาษีหักและขั้นต่ำคิดตอนปิดรอบจ่าย ไม่ใช่รายคาบ
         และตัวเลขทุกตัวถูกตรึงไว้ในใบจ่าย เปลี่ยนค่าที่นี่ทีหลังจะไม่ย้อนไปแก้ใบเก่า
       </p>`)

    + this.panel('ทับเป็นรายคน', 'ใครไม่ตั้งใช้ค่ากลาง', this.hireRows());
  },

  // ── ภาษีหัก ณ ที่จ่าย ─────────────────────────────────────
  // สองอัตราที่ใช้จริงเกือบทุกกรณีคือ 3% กับ 5% ให้เลือกจากรายการ
  // พิมพ์เองแล้วใส่ 30 แทน 3 คือเงินหายไปหนึ่งในสามโดยไม่มีอะไรทัก
  //
  // ยังเปิดให้กำหนดเองได้ เพราะกิจการบางแบบไม่ได้อยู่ในสองอัตรานั้น
  // โหมดดูจากค่าที่เก็บไว้ ไม่ได้เก็บแยกอีกช่อง สองที่ที่จำเรื่องเดียวกันจะเพี้ยนกันวันหนึ่ง
  whRow() {
    const v      = String(this.val('withholding') || '');
    const preset = ['', '3', '5'].indexOf(v) >= 0;

    return this.srow('withholding', 'ภาษีหัก ณ ที่จ่าย',
      'ปรึกษาผู้ทำบัญชีก่อนว่ากิจการเข้าเงื่อนไขไหน',
      [['', 'ไม่หัก'], ['3', 'หัก 3%'], ['5', 'หัก 5%'],
       [preset ? 'custom' : v, 'กำหนดเอง']])
    + (preset ? '' : this.frow('withholding', 'หักกี่เปอร์เซ็นต์', '',
        { type: 'number', ph: '0', id: 'f_withholdingNum' }));
  },

  // อัตราเฉพาะตัวแก้ที่หน้าผู้ฝึกสอน ซึ่งมีช่องกรอกรายคอร์สอยู่แล้ว
  // ไม่ทำช่องกรอกซ้ำที่นี่ เพราะสองที่ที่แก้ของเดียวกันจะเพี้ยนกันวันใดวันหนึ่ง
  // ตรงนี้ทำหน้าที่บอกว่าตอนนี้ใครตั้งอะไรไว้ แล้วพาไปแก้ที่เดียว
  hireRows() {
    const list = this.trainers;
    if (!list) return '<p class="fhint">กำลังอ่านรายชื่อผู้ฝึกสอน…</p>';
    if (!list.length) return UI.empty('ยังไม่มีผู้ฝึกสอน', 'เพิ่มได้ที่หน้าผู้ฝึกสอน');

    return `<div class="irows">${list.map(t => {
      const n = Object.keys(t.fees || {}).length;
      return `
        <div class="irow">
          <span class="irow__open" style="cursor:default">
            <span class="irow__who">${UI.esc(t.name)}
              <small>${n ? 'ตั้งอัตราเฉพาะตัวไว้ ' + n + ' คอร์ส' : 'ใช้ค่ากลาง'}</small></span>
          </span>
          <button class="irow__act" data-trainer="${UI.esc(t.name)}">แก้ไข</button>
        </div>`;
    }).join('')}</div>
    <p class="fhint">อัตราเฉพาะตัวตั้งเป็นรายคอร์สที่หน้าผู้ฝึกสอน
      กดแก้ไขแล้วจะพาไปที่นั่น</p>`;
  },

  // ── ใบเสร็จและใบกำกับภาษี ─────────────────────────────────
  // สองอย่างนี้คนละเรื่องกัน ใบเสร็จใครก็ออกได้ ใบกำกับภาษีออกได้เฉพาะคนที่จด VAT
  // ค่าแรกจึงเป็นตัวตัดสินทุกอย่างที่เหลือในแท็บนี้
  // ใบตัวอย่างอยู่คอลัมน์ขวาและหนึบไว้กับจอ ไม่ได้ต่อท้ายให้ต้องเลื่อนลงไปหา
  // ถ้าต้องเลื่อนลงไปดู คนจะตั้งค่าเสร็จแล้วค่อยเลื่อนลงไปดูทีเดียวตอนจบ
  // ซึ่งไม่ต่างจากการกดเปิดดู ประโยชน์ของการเห็นผลทันทีหายไปทั้งหมด
  // อยู่ข้าง ๆ กันถึงจะเห็นได้ด้วยหางตาตอนพิมพ์ โดยไม่ต้องละมือจากช่องที่แก้อยู่
  pReceipt() {
    return `<div class="rcset">
      <div class="rcset__l">${this.pReceiptForm()}</div>
      <aside class="rcset__r">${this.preview()}</aside>
    </div>`;
  },

  pReceiptForm() {
    const d    = this.info.defaults;
    const vat  = String(this.val('vatRegistered')) === '1';
    const etax = String(this.val('etaxRequestNo') || '').trim();

    return this.panel('ศูนย์จดทะเบียนภาษีมูลค่าเพิ่มหรือยัง',
      'ตัวนี้เป็นตัวตัดสินทุกอย่างข้างล่าง',
      this.picks('vatRegistered', [
        { v: '',  t: 'ยังไม่จด VAT',
          d: 'ออกได้เฉพาะใบเสร็จรับเงิน ออกใบกำกับภาษีไม่ได้ตามกฎหมาย' },
        { v: '1', t: 'จด VAT แล้ว',
          d: 'ออกใบเสร็จรับเงินและใบกำกับภาษีในใบเดียวกันได้' },
      ]) +
      `<div class="notice notice--warn">
         รายได้ไม่ถึง 1.8 ล้านบาทต่อปีไม่ต้องจด VAT
         และ<b>ถ้ายังไม่จดแล้วออกใบกำกับภาษีถือว่าผิดกฎหมาย</b>
         ส่วนบริการด้านการศึกษาบางประเภทได้รับยกเว้น VAT ซึ่งขึ้นกับว่าจดทะเบียนแบบไหน
         ผมไม่ใช่ที่ปรึกษาภาษี ข้อนี้ต้องให้ผู้ทำบัญชียืนยันก่อนเปิดใช้
       </div>`)

    + this.panel('เลขที่เอกสาร', 'ต้องเรียงต่อเนื่อง ห้ามข้ามห้ามซ้ำ',
      this.frow('receiptNoFormat', 'รูปแบบเลขที่',
        'ของเดิมในฟอร์มกระดาษคือเลขสี่หลักเปล่า ๆ ตั้งไว้ให้เหมือนเดิม',
        { ph: d.receiptNoFormat }) +
      `<div class="fieldrow">
         <span class="fieldrow__k">ตัวอย่างใบถัดไป</span>
         <span><b id="stNextNo">${UI.esc(this.fmtNo())}</b></span>
       </div>` +
      this.srow('receiptNoReset', 'เริ่มนับใหม่', '', [
        ['never', 'ไม่เริ่มใหม่'], ['year', 'ทุกปี'], ['month', 'ทุกเดือน'],
      ]) +
      this.frow('receiptLastManual', 'ใบล่าสุดที่ออกด้วยมือ',
        'ระบบจะนับต่อจากเลขนี้ ไม่ให้ชนกับเล่มเดิม') +
      `<p class="fhint">
         ช่องที่ใส่ได้: <code>{ลำดับ4หลัก}</code> เปลี่ยนเลขหลักได้
         · <code>{ปี}</code> เป็น พ.ศ. · <code>{ปีค.ศ.}</code> · <code>{เดือน}</code>
         นอกนั้นพิมพ์ติดไปได้เลย เช่น <code>RC{ปี}-{ลำดับ4หลัก}</code>
       </p>
       <p class="fhint">
         ใบที่ยกเลิกจะไม่ถูกลบ ระบบออกเป็นใบยกเลิกแล้วเก็บเลขเดิมไว้
         ถ้าลบทิ้งเลขจะขาดช่วงแล้วอธิบายกับสรรพากรไม่ได้
       </p>`)

    + this.panel('หน้าตาใบเสร็จ', 'ใช้ฟอร์มเดิมของศูนย์ ข้อมูลผู้ออกดึงจากหน้าข้อมูลศูนย์',
      `<div class="fieldrow">
         <span class="fieldrow__k">แบบฟอร์ม</span>
         <span class="frow__pair">
           <span class="pchip pchip--ok">ฟอร์มศูนย์ · แถบฟ้า</span>
         </span>
       </div>` +
      this.imgRow('receiptLogo', 'โลโก้', 'ขึ้นมุมขวาบนของใบ') +
      this.frow('receiptSigner', 'ผู้มีอำนาจลงนาม', 'ขึ้นใต้เส้นลายเซ็น') +
      this.imgRow('receiptSign', 'ลายเซ็นและตราประทับ',
        'ไม่ใส่ก็ได้ ใบจะเว้นเส้นไว้ให้เซ็นมือเหมือนฟอร์มเดิม') +
      this.frow('receiptRows', 'จำนวนบรรทัดในตาราง',
        'ของเดิมหกบรรทัด เว้นไว้ให้ความสูงใบเท่ากันทุกใบ',
        { type: 'number', ph: String(d.receiptRows) }) +
      this.srow('receiptIssue', 'ออกใบเมื่อไหร่', '', [
        ['manual', 'ออกเองเมื่อผู้ปกครองขอ'],
        ['auto',   'ออกอัตโนมัติทุกครั้งที่รับเงิน'],
      ]))

    + this.panel('ส่งเอกสารแบบไหน', 'เลือกค่าตั้งต้น ตอนกดออกใบยังเปลี่ยนรายใบได้',
      this.picks('receiptDeliver', [
        { v: 'email', t: 'ส่ง PDF ทางอีเมล',
          d: 'A4 ไฟล์เดียวกับที่พิมพ์ ส่งเข้าอีเมลผู้ปกครองทันทีที่ออกใบ ' +
             'พร้อมเก็บสำเนาไว้ในไดรฟ์ของศูนย์' },
        { v: 'print', t: 'พิมพ์ A4',
          d: 'เปิดหน้าพิมพ์เลย ไม่ส่งอีเมล เหมาะกับผู้ปกครองที่มารับเด็กเองทุกครั้ง' },
        { v: 'etax',  t: 'e-Tax Invoice by Email',
          off:   !(vat && etax),
          chip:  !vat ? 'ต้องจด VAT ก่อน' : (!etax ? 'ต้องมีเลขที่คำขอก่อน' : ''),
          chipK: 'alert',
          d: 'รูปแบบที่กรมสรรพากรรับรอง ไม่ใช่การแนบ PDF ส่งเมลเอง ' +
             'ต้องยื่นคำขอ แล้วส่งผ่านระบบประทับรับรองเวลาของ ETDA' },
      ]) +
      this.frow('receiptEmail', 'อีเมลที่ใช้ส่ง', '', { ph: this.val('centerEmail') }) +
      this.frow('etaxRequestNo', 'เลขที่คำขอ e-Tax',
        'กรอกแล้วตัวเลือกที่สามถึงจะเปิดใช้ได้', { ph: 'ยังไม่ได้ยื่นคำขอ' }) +
      `<div class="notice notice--warn">
         e-Tax Invoice by Email เป็นระบบของกรมสรรพากร รอเจ้าของยืนยันจะใช้หรือไม่
       </div>
       <p class="fhint">
         ตอนนี้ระบบเก็บค่านี้ไว้แล้ว แต่ยังส่งอีเมลเองไม่ได้
         ออกใบแล้วต้องกดพิมพ์ A4 เอง ส่วนการส่งเมลและเก็บสำเนาในไดรฟ์ยังไม่ได้ทำ
       </p>`);
  },

  // ── ใบตัวอย่าง ────────────────────────────────────────────
  // กางไว้ให้เห็นตลอด ไม่ได้ซ่อนหลังปุ่ม และเปลี่ยนตามทุกครั้งที่พิมพ์
  //
  // ค่าที่ตั้งในแท็บนี้ไม่มีอันไหนที่เดาผลลัพธ์ได้จากชื่อช่อง
  // หกบรรทัดคือสูงแค่ไหน โลโก้ไปอยู่ตรงไหน รูปแบบเลขที่ออกมาหน้าตายังไง
  // ตอบได้ทางเดียวคือเห็นใบ ถ้าต้องกดเปิดก่อนถึงจะเห็น คนจะตั้งแล้วกดบันทึกเลย
  // โดยไม่เคยเห็นผล แล้วไปรู้อีกทีตอนใบจริงพิมพ์ออกมาผิด
  //
  // มีทั้งใบเสร็จและใบกำกับภาษีให้สลับดู เพราะสองใบนี้คนละหน้าตากัน
  // ใบกำกับภาษีมีบล็อกแยกฐานภาษีเพิ่ม ซึ่งเป็นเรื่องที่ควรเห็นก่อนตัดสินใจจด VAT
  previewKind: '',

  // ประกอบเลขที่จากรูปแบบที่กำลังพิมพ์อยู่ โดยใช้ตัวนับจริงจากหลังบ้าน
  // ตัวนับเป็นของจริง ส่วนการประกอบทำที่นี่เพื่อให้เห็นผลทันทีขณะพิมพ์
  // เลขที่ออกจริงยังตัดสินที่หลังบ้านเสมอ ตรงนี้เป็นแค่การแสดงผล
  fmtNo() {
    const d   = UI.today();
    const be  = String(Number(d.slice(0, 4)) + 543);
    const seq = Number(this.info.nextReceiptSeq) || 1;

    let s = String(this.val('receiptNoFormat') || this.info.defaults.receiptNoFormat)
      .split('{ปีค.ศ.}').join(d.slice(0, 4))
      .split('{ปี}').join(be)
      .split('{เดือน}').join(d.slice(5, 7));

    const reset = String(this.val('receiptNoReset') || 'never');
    if (reset === 'year' && s.indexOf(be) < 0 && s.indexOf(d.slice(0, 4)) < 0) {
      s = be + '-' + s;
    }
    if (reset === 'month' && s.indexOf(d.slice(0, 7).replace('-', '')) < 0) {
      s = d.slice(0, 7).replace('-', '') + '-' + s;
    }

    return s.replace(/\{ลำดับ([0-9]+)หลัก\}/, (_, n) => {
      let t = String(seq);
      const want = Math.max(1, Math.min(10, Number(n)));
      while (t.length < want) t = '0' + t;
      return t;
    });
  },

  sampleDoc(kind) {
    const net = 4800;
    return {
      id: 'sample', receiptNo: this.fmtNo(),
      docKind: kind, status: 'issued',
      issuedAt: UI.today(), parentName: 'สุดา รุ่งเรือง', childName: 'กันต์ รุ่งเรือง',
      trainerName: 'ครูบอล', startDate: UI.today(), method: 'transfer',
      items: [{ name: 'เตรียมความพร้อม', detail: '16 คาบ', amount: net }],
      amount: net, discount: 0, net: net,
    };
  },

  sampleCenter() {
    const rows = Number(this.val('receiptRows')) || this.info.defaults.receiptRows;
    return {
      name:    this.val('centerName')    || this.info.defaults.centerName,
      address: this.val('centerAddress') || '',
      taxId:   this.val('taxId')         || '',
      phone:   this.val('centerPhone')   || '',
      email:   this.val('centerEmail')   || '',
      signer:  this.val('receiptSigner') || '',
      logo:    this.val('receiptLogo')   || '',
      sign:    this.val('receiptSign')   || '',
      rows:    Math.max(1, Math.min(30, rows)),
      vat:     String(this.val('vatRegistered')) === '1',
    };
  },

  // ใบที่โชว์อยู่ ถ้ายังไม่ได้เลือกเองให้ตามค่า VAT
  // คนที่ยังไม่จดจะได้ไม่ต้องมาเลือกเองทุกครั้งเพื่อดูใบที่ตัวเองใช้จริง
  kindNow() {
    if (this.previewKind) return this.previewKind;
    return String(this.val('vatRegistered')) === '1' ? 'tax' : 'receipt';
  },

  preview() {
    const kind = this.kindNow();
    const vat  = String(this.val('vatRegistered')) === '1';

    return `
      <div class="stprev">
        <div class="stprev__h">
          <span class="stprev__k">ใบตัวอย่าง<small>เปลี่ยนตามค่าที่ตั้งอยู่ตอนนี้
            รวมถึงที่ยังไม่ได้กดบันทึก</small></span>
          <span class="seg">
            <button class="seg__b${kind === 'receipt' ? ' is-on' : ''}"
              data-kind="receipt">ใบเสร็จรับเงิน</button>
            <button class="seg__b${kind === 'tax' ? ' is-on' : ''}"
              data-kind="tax">ใบกำกับภาษี</button>
          </span>
        </div>
        ${kind === 'tax' && !vat
          ? `<div class="notice notice--warn">นี่คือหน้าตาของใบกำกับภาษี
               แต่ศูนย์ยังไม่ได้จด VAT ออกใบนี้จริงไม่ได้</div>`
          : ''}
        <div class="stprev__p" id="stPrevPaper">
          ${Receipts.paper(this.sampleDoc(kind), this.sampleCenter())}
        </div>
      </div>`;
  },

  // วาดใหม่เฉพาะกล่องตัวอย่าง ไม่ใช่ทั้งแท็บ
  // วาดทั้งแท็บทุกตัวอักษรที่พิมพ์ เคอร์เซอร์จะกระโดดออกจากช่องที่กำลังพิมพ์อยู่
  paintPreview() {
    const box = document.getElementById('stBody');
    if (!box) return;

    const no = box.querySelector('#stNextNo');
    if (no) no.textContent = this.fmtNo();

    const old = box.querySelector('.stprev');
    if (!old) return;
    const wrap = document.createElement('div');
    wrap.innerHTML = this.preview();
    old.replaceWith(wrap.firstElementChild);
    this.bindPreview(box);
  },

  bindPreview(box) {
    box.querySelectorAll('[data-kind]').forEach(b => {
      b.onclick = () => { Settings.previewKind = b.dataset.kind; Settings.paintPreview(); };
    });
    this.fitPaper();
  },

  // วาดใบที่ความกว้าง A4 (794px) แล้วย่อให้พอดีคอลัมน์ ไม่ให้ใบกว้างเกินกระดาษ
  // ขั้นต่ำ 0.55 บนจอแคบ ต่ำกว่านั้นอ่านตัวเลขไม่ออก ให้เลื่อนข้างในกล่องแทน
  fitPaper() {
    const box = document.getElementById('stPrevPaper');
    const doc = box && box.querySelector('.doc');
    if (!doc) return;
    const w = box.clientWidth;
    if (!w) return;
    doc.style.zoom = String(Math.min(1, Math.max(0.55, w / 794)));
  },

  // ── แท็บที่พาไปหน้าอื่น ───────────────────────────────────
  pLink(title, page, note, body) {
    return this.panel(title, note,
      `<p class="sttext">${body}</p>
       <button class="btn btn--primary btn--sm" data-go="${page}">ไปหน้า${title}</button>`);
  },


  // ══════════════════════════════════════════════════════════
  // หมวดรายจ่ายและรายการประจำ
  // ══════════════════════════════════════════════════════════
  async loadExp(force) {
    if (force) this.exp = null;
    const res = await API.call('getExpenseSetup');
    this.exp = res.ok ? res.data : { cats: [], recurring: [], rule: 'all', error: res.message };
    if (this.tab === 'expense') this.paintPanel();
  },

  pExpense() {
    const e = this.exp;
    if (!e) return '<p class="fhint">กำลังอ่านหมวดรายจ่าย…</p>';
    if (e.error) return `<div class="notice notice--error">${UI.esc(e.error)}</div>`;

    const cats = this.panel('หมวดรายจ่าย', 'หมวดเป็นตัวจัดกลุ่มในรายงาน',
      '<div class="irows">' + e.cats.map(c => `
        <div class="qrow">
          <span style="flex:1;min-width:0">${UI.esc(c.name)}${c.hidden ? ' <span class="pchip">ซ่อนอยู่</span>' : ''}
            <small>${c.count ? c.count + ' รายการ · รวม ' + UI.money(c.sum) + ' บาท' : 'ยังไม่เคยใช้'}</small></span>
          <button class="irow__act" data-xcatname="${UI.esc(c.id)}">แก้ชื่อ</button>
          ${c.locked || c.hidden
            ? `<button class="irow__act" style="margin-left:4px"
                 data-xcathide="${UI.esc(c.id)}" data-to="${c.hidden ? '' : '1'}">${c.hidden ? 'แสดง' : 'ซ่อน'}</button>`
            : `<button class="irow__act" style="margin-left:4px" data-xcatdel="${UI.esc(c.id)}">ลบ</button>`}
        </div>`).join('') + '</div>'
      + `<div style="padding:var(--sp-3) 0 0"><button class="btn btn--ghost btn--sm" data-xcatadd>เพิ่มหมวด</button>
         <p class="fhint">หมวดที่เคยใช้แล้วลบไม่ได้ ซ่อนได้อย่างเดียว ไม่งั้นรายการเก่าจะไม่มีหมวด
           และรายงานย้อนหลังจะเปลี่ยนไปเอง</p></div>`);

    const recs = this.panel('รายการประจำ', 'ขึ้นให้ยืนยันทุกเดือน',
      (e.recurring.length ? '<div class="irows">' + e.recurring.map(r => `
        <div class="qrow">
          <span style="flex:1;min-width:0">${UI.esc(r.title)}${r.active ? '' : ' <span class="pchip">หยุดอยู่</span>'}
            <small>${r.amount ? UI.money(r.amount) : 'ยอดไม่คงที่'} · ทุกวันที่ ${r.day}${
              r.payee ? ' · ' + UI.esc(r.payee) : ''} · ${UI.esc(r.categoryName)}</small></span>
          <span class="pchip${r.auto ? ' pchip--ok' : ''}">${r.auto ? 'ยืนยันอัตโนมัติ' : 'ยืนยันเอง'}</span>
          <button class="irow__act" style="margin-left:var(--sp-2)" data-xrec="${UI.esc(r.id)}">แก้ไข</button>
        </div>`).join('') + '</div>'
        : '<p class="fhint">ยังไม่มีรายการประจำ</p>')
      + `<div style="padding:var(--sp-3) 0 0"><button class="btn btn--ghost btn--sm" data-xrecadd>เพิ่มรายการประจำ</button>
         <p class="fhint">ค่าเช่าที่ยอดคงที่ตั้งให้ยืนยันอัตโนมัติได้ แต่ค่าตั้งต้นคือถามก่อนเสมอ
           เพราะค่าน้ำค่าไฟไม่เท่ากันทุกเดือน</p></div>`);

    const slip = this.panel('ที่เก็บสลิป', 'ไฟล์แนบของรายจ่าย',
      `<div class="fieldrow"><span class="fieldrow__k">ที่เก็บใน Drive
          <small>ระบบสร้างและดูแลเอง ไม่แชร์ให้ใคร</small></span>
        <span><b>Homey Kids D Shine - สลิปรายจ่าย</b></span></div>`
      + this.srow('expenseSlipRule', 'บังคับแนบสลิป', 'ตั้งแต่ยอดเท่าไหร่ขึ้นไป', [
          ['all', 'ทุกรายการ'], ['1000', 'ตั้งแต่ 1,000 บาทขึ้นไป'], ['none', 'ไม่บังคับ']])
      + `<p class="fhint">ปิดเดือนไม่ได้ถ้ายังมีรายการที่ยังไม่แนบตามกฎนี้
        สลิปเปิดดูได้เฉพาะผู้ดูแลศูนย์</p>`);

    return cats + recs + slip;
  },

  bindExpense(box) {
    const reload = () => { API.clearCache('getLedger'); return Settings.loadExp(true); };

    box.querySelectorAll('[data-xcatadd]').forEach(b => { b.onclick = () => Settings.catForm(null); });
    box.querySelectorAll('[data-xcatname]').forEach(b => {
      b.onclick = () => Settings.catForm(b.dataset.xcatname);
    });
    box.querySelectorAll('[data-xcathide]').forEach(b => {
      b.onclick = (e) => UI.run(e.currentTarget, 'กำลังบันทึก', async () => {
        const r = await API.call('hideExpenseCategory', { id: b.dataset.xcathide, hidden: !!b.dataset.to });
        if (!r.ok) return UI.toast(r.message, 'error');
        await reload();
      });
    });
    box.querySelectorAll('[data-xcatdel]').forEach(b => {
      b.onclick = (e) => UI.run(e.currentTarget, 'กำลังลบ', async () => {
        const r = await API.call('deleteExpenseCategory', { id: b.dataset.xcatdel });
        if (!r.ok) return UI.toast(r.message, 'error');
        UI.toast('ลบหมวดแล้ว');
        await reload();
      });
    });
    box.querySelectorAll('[data-xrecadd]').forEach(b => { b.onclick = () => Settings.recForm(null); });
    box.querySelectorAll('[data-xrec]').forEach(b => {
      b.onclick = () => Settings.recForm(b.dataset.xrec);
    });
  },

  catForm(id) {
    const c = id ? this.exp.cats.find(x => x.id === id) : null;
    UI.openSheet(`
      <div class="sheet__title">${c ? 'แก้ชื่อหมวด' : 'เพิ่มหมวดรายจ่าย'}</div>
      ${People.finput('cn_name', 'ชื่อหมวด', c ? c.name : '', 'เช่น ค่าประกันภัย')}
      <div class="sheet__actions">
        <button class="btn btn--ghost" data-act="close">ยกเลิก</button>
        <button class="btn btn--primary" data-act="save" data-busy="กำลังบันทึก">บันทึก</button>
      </div>`);
    People.bindSheet({
      close: () => UI.closeSheet(),
      save: async () => {
        const r = await API.call('saveExpenseCategory', { id: id || undefined, name: People.val('cn_name') });
        if (!r.ok) return UI.toast(r.message, 'error');
        UI.closeSheet(); UI.toast('บันทึกหมวดแล้ว');
        API.clearCache('getLedger');
        Settings.loadExp(true);
      },
    });
  },

  recForm(id) {
    const r = id ? this.exp.recurring.find(x => x.id === id) : null;
    const cats = this.exp.cats.filter(c => !c.hidden || (r && r.categoryId === c.id));
    UI.openSheet(`
      <div class="sheet__title">${r ? 'แก้รายการประจำ' : 'เพิ่มรายการประจำ'}</div>
      ${People.finput('rc_title', 'ชื่อรายการ', r ? r.title : '', 'เช่น ค่าเช่าสถานที่')}
      <div class="frow">
        ${People.fselect('rc_cat', 'หมวด', cats.map(c => [c.id, c.name]), r ? r.categoryId : (cats[0] || {}).id)}
        ${People.fselect('rc_method', 'วิธีจ่าย',
          [['transfer', 'โอนเงิน'], ['cash', 'เงินสด'], ['card', 'บัตรเครดิต']], r ? r.method : 'transfer')}
      </div>
      ${People.finput('rc_payee', 'จ่ายให้ใคร', r ? r.payee : '', 'ร้านหรือชื่อผู้รับเงิน')}
      <div class="frow">
        ${People.finput('rc_amount', 'ยอดคงที่', r && r.amount ? r.amount : '', 'เว้นว่างถ้ายอดไม่คงที่', 'number')}
        ${People.finput('rc_day', 'ทุกวันที่', r ? r.day : '25', '1–31', 'number')}
      </div>
      ${People.fselect('rc_auto', 'การยืนยัน',
        [['', 'ยืนยันเอง ถามก่อนทุกเดือน'], ['1', 'ยืนยันอัตโนมัติ (เฉพาะยอดคงที่)']], r && r.auto ? '1' : '')}
      ${r ? People.fselect('rc_active', 'สถานะ', [['1', 'ใช้งานอยู่'], ['0', 'หยุดไว้']], r.active ? '1' : '0') : ''}
      <p class="fhint">วันที่ 29–31 ในเดือนที่สั้นกว่านั้นจะถอยเป็นวันสุดท้ายของเดือน
        รายการที่ลงไปแล้วไม่เปลี่ยนตามที่แก้ตรงนี้</p>
      <div class="sheet__actions">
        ${r ? '<button class="btn btn--ghost" data-act="del" data-busy="กำลังลบ">ลบ</button>' : ''}
        <button class="btn btn--ghost" data-act="close">ยกเลิก</button>
        <button class="btn btn--primary" data-act="save" data-busy="กำลังบันทึก">บันทึก</button>
      </div>`);
    const done = (msg) => { UI.closeSheet(); UI.toast(msg); API.clearCache('getLedger'); Settings.loadExp(true); };
    People.bindSheet({
      close: () => UI.closeSheet(),
      save: async () => {
        const res = await API.call('saveRecurring', {
          id: id || undefined, title: People.val('rc_title'), categoryId: People.val('rc_cat'),
          method: People.val('rc_method'), payee: People.val('rc_payee'),
          amount: People.val('rc_amount'), day: People.val('rc_day'),
          auto: !!People.val('rc_auto'), active: !r || People.val('rc_active') !== '0',
        });
        if (!res.ok) return UI.toast(res.message, 'error');
        done('บันทึกรายการประจำแล้ว');
      },
      del: async () => {
        if (!confirm('ลบรายการประจำนี้? รายจ่ายที่ลงไปแล้วยังอยู่ครบ แต่เดือนต่อไปจะไม่ขึ้นให้ยืนยันอีก')) return;
        const res = await API.call('deleteRecurring', { id: id });
        if (!res.ok) return UI.toast(res.message, 'error');
        done('ลบรายการประจำแล้ว');
      },
    });
  },

  // ── แท็บที่ยังไม่ได้ทำ ────────────────────────────────────
  // บอกว่าตอนนี้ระบบทำยังไงอยู่ แล้วค่อยบอกว่าจะเพิ่มอะไร
  // ถ้าบอกแต่ของที่จะทำ คนอ่านจะไม่รู้ว่าตอนนี้ใช้อะไรอยู่แทน
  pSoon(title, now, plan) {
    return this.panel(title, 'ยังไม่ได้ทำ',
      `<p class="sttext"><b>ตอนนี้:</b> ${now}</p>
       <p class="sttext" style="margin-bottom:var(--sp-2)"><b>ที่วางไว้:</b></p>
       ${this.list(plan)}`);
  },

  list(items) {
    return '<ul class="stlist">' + items.map(t => `<li>${t}</li>`).join('') + '</ul>';
  },

  // ── แถวแบบเลือกจากรายการ ──────────────────────────────────
  // วิทยุกับดรอปดาวน์ส่ง event input เหมือนช่องพิมพ์ ตัวผูก draft เดิมจึงใช้ได้เลย
  srow(key, label, hint, opts) {
    const v = String(this.val(key));
    return `
      <div class="fieldrow">
        <span class="fieldrow__k">${label}${hint ? `<small>${hint}</small>` : ''}</span>
        <select class="field__input" id="f_${key}" data-set="${key}">
          ${opts.map(([val, text]) => `<option value="${UI.esc(val)}"${
            v === String(val) ? ' selected' : ''}>${text}</option>`).join('')}
        </select>
      </div>`;
  },

  // ── แถวเลือกรูป ───────────────────────────────────────────
  // รูปเก็บเป็น data URI ในชีต ไม่ได้เก็บเป็นไฟล์ในไดรฟ์
  // โลโก้กับลายเซ็นมีอย่างละรูปเดียวและเปลี่ยนปีละครั้ง เก็บในชีตจึงไม่ต้องมี
  // ปลายทางให้ดูแล และตอนพิมพ์ใบ ภาพอยู่ในหน้าแล้ว ไม่ต้องยิงขอใหม่
  // ถ้าต้องยิงขอแล้วช้าหรือพลาด ใบจะพิมพ์ออกมาโดยไม่มีโลโก้ ซึ่งแก้ย้อนหลังไม่ได้
  imgRow(key, label, hint) {
    const v = String(this.val(key) || '');
    return `
      <div class="fieldrow">
        <span class="fieldrow__k">${label}${hint ? `<small>${hint}</small>` : ''}</span>
        <span class="frow__pair">
          <button class="btn btn--ghost btn--sm" data-pick="${key}">เลือกรูป</button>
          ${v ? `<img class="imgchip" src="${UI.esc(v)}" alt="">
                 <button class="btn btn--ghost btn--sm" data-clear="${key}">เอาออก</button>`
              : '<span class="pchip">ยังไม่มี</span>'}
          <input type="file" accept="image/*" hidden data-file="${key}">
        </span>
      </div>`;
  },

  // ย่อรูปในเบราว์เซอร์ก่อนส่ง ช่องในชีตเก็บได้ 50,000 ตัวอักษร
  // ย่อที่ฝั่งนี้เพราะ Apps Script แปลงรูปไม่ได้ ถ้าปล่อยให้ส่งรูปเต็มไป
  // จะโดนตีกลับหลังรออัปโหลดเสร็จ ซึ่งเสียเวลาเปล่าและคนจะไม่รู้ว่าต้องทำยังไงต่อ
  shrink(file, done) {
    const fr = new FileReader();
    fr.onload = () => {
      const img = new Image();
      img.onload = () => {
        const max = 360;
        const s   = Math.min(1, max / Math.max(img.width, img.height));
        const cv  = document.createElement('canvas');
        cv.width  = Math.max(1, Math.round(img.width  * s));
        cv.height = Math.max(1, Math.round(img.height * s));
        cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);

        // ลองแบบโปร่งใสก่อน เพราะลายเซ็นกับโลโก้มักต้องการพื้นหลังใส
        // ใหญ่ไปค่อยถอยไปเป็น jpeg ซึ่งเล็กกว่ามากแต่พื้นหลังจะทึบ
        let out = cv.toDataURL('image/png');
        if (out.length > 40000) out = cv.toDataURL('image/jpeg', 0.8);
        if (out.length > 44000) out = cv.toDataURL('image/jpeg', 0.6);
        done(out.length > 44000 ? null : out);
      };
      img.onerror = () => done(null);
      img.src = fr.result;
    };
    fr.onerror = () => done(null);
    fr.readAsDataURL(file);
  },

  // ตัวเลือกที่ต้องอ่านคำอธิบายก่อนเลือกใช้วิทยุ ไม่ใช่ดรอปดาวน์
  // ดรอปดาวน์ซ่อนตัวเลือกที่ไม่ได้เลือกไว้ คนจึงเลือกโดยไม่เคยเห็นว่ามีอะไรให้เลือกบ้าง
  picks(key, opts) {
    const v = String(this.val(key));
    return `<div class="picks">${opts.map(o => `
      <label class="pick${o.off ? ' is-off' : ''}">
        <input type="radio" name="st_${key}" value="${UI.esc(o.v)}" data-set="${key}"
          ${v === String(o.v) ? ' checked' : ''}${o.off ? ' disabled' : ''}>
        <span class="pick__b">
          <span class="pick__t">${o.t}${o.chip
            ? ` <span class="pchip${o.chipK ? ' pchip--' + o.chipK : ''}">${o.chip}</span>` : ''}</span>
          <span class="pick__d">${o.d}</span>
        </span>
      </label>`).join('')}</div>`;
  },

  // ── ช่วงอายุ ──────────────────────────────────────────────
  ageRows() {
    return this.bands.map((b, i) => `
      <div class="ages__r">
        <input class="field__input" data-age-label="${i}" value="${UI.esc(b.label)}"
          placeholder="ชื่อกลุ่ม" aria-label="ชื่อกลุ่มที่ ${i + 1}">
        <input class="field__input" type="number" min="0" data-age-min="${i}"
          value="${b.min}" aria-label="อายุเริ่มของกลุ่มที่ ${i + 1}">
        <span class="ages__dash">ถึง</span>
        <input class="field__input" type="number" min="0" data-age-max="${i}"
          value="${b.max}" aria-label="อายุสิ้นสุดของกลุ่มที่ ${i + 1}">
        <button class="ages__x" data-age-del="${i}"
          aria-label="ลบกลุ่ม ${UI.esc(b.label)}">✕</button>
      </div>`).join('');
  },

  bindAges(box) {
    const touch = () => { Settings.draft.ageBands = true; Settings.paintBar(); };
    const redraw = () => {
      const el = document.getElementById('ageBox');
      if (el) { el.innerHTML = this.ageRows(); this.bindPanel(box); }
    };

    box.querySelectorAll('[data-age-label]').forEach(el => {
      el.oninput = () => { Settings.bands[el.dataset.ageLabel].label = el.value; touch(); };
    });
    box.querySelectorAll('[data-age-min]').forEach(el => {
      el.oninput = () => { Settings.bands[el.dataset.ageMin].min = Number(el.value); touch(); };
    });
    box.querySelectorAll('[data-age-max]').forEach(el => {
      el.oninput = () => { Settings.bands[el.dataset.ageMax].max = Number(el.value); touch(); };
    });
    box.querySelectorAll('[data-age-del]').forEach(el => {
      el.onclick = () => {
        if (Settings.bands.length <= 1) return UI.toast('ต้องเหลืออย่างน้อยหนึ่งช่วง', 'error');
        Settings.bands.splice(Number(el.dataset.ageDel), 1);
        touch(); redraw();
      };
    });

    const add = box.querySelector('[data-age="add"]');
    if (add) add.onclick = () => {
      const last = Settings.bands[Settings.bands.length - 1];
      const from = last ? Number(last.max) + 1 : 0;
      Settings.bands.push({ label: 'กลุ่มใหม่', min: from, max: from + 2 });
      touch(); redraw();
    };

    const reset = box.querySelector('[data-age="reset"]');
    if (reset) reset.onclick = () => {
      Settings.bands = (Settings.info.defaults.ageBands || []).slice();
      touch(); redraw();
    };
  },

  // ── แถบบันทึก ─────────────────────────────────────────────
  // ขึ้นเฉพาะตอนมีของที่ยังไม่ได้บันทึก ไม่ใช่ปุ่มที่คาอยู่ตลอดเวลา
  // ปุ่มที่กดได้ตลอดแม้ไม่ได้แก้อะไร ทำให้ไม่รู้ว่าแก้ไปแล้วหรือยัง
  paintBar() {
    const bar = document.getElementById('stBar');
    if (!bar) return;

    const n = Object.keys(this.draft).length;
    if (!n) { bar.innerHTML = ''; return; }

    bar.innerHTML = `
      <div class="pickbar">
        <div class="pickbar__txt">
          <strong>แก้ไว้ ${n} อย่าง</strong> ยังไม่ได้บันทึก
        </div>
        <div class="pickbar__act">
          <button class="btn btn--ghost btn--sm" data-act="undo">ทิ้งที่แก้</button>
          <button class="btn btn--primary" data-act="save"
            data-busy="กำลังบันทึก">บันทึก</button>
        </div>
      </div>`;

    bar.querySelector('[data-act="undo"]').onclick = () => {
      Settings.draft = {};
      Settings.bands = (Settings.info.bands || []).slice();
      Settings.paint(document.getElementById('stBody'));
    };
    bar.querySelector('[data-act="save"]').onclick = (e) =>
      UI.run(e.currentTarget, 'กำลังบันทึก', () => Settings.save());
  },

  async save() {
    const payload = {};
    Object.keys(this.draft).forEach(k => {
      if (k !== 'ageBands') payload[k] = this.draft[k];
    });
    if (this.draft.ageBands) payload.ageBands = JSON.stringify(this.bands);

    const res = await API.call('saveSettings', payload);
    if (!res.ok) return UI.toast(res.message, 'error');

    this.data  = Object.assign({}, this.data, res.data || {});
    this.draft = {};
    this.info.bands = this.bands.slice();
    API.clearCache();
    UI.toast('บันทึกการตั้งค่าแล้ว');
    this.paint(document.getElementById('stBody'));
  },
};

PAGES.settings = (el) => { Settings.scope = 'app'; return Settings.render(el); };

// ใบตัวอย่างต้องย่อใหม่เมื่อหน้าต่างเปลี่ยนขนาด ไม่งั้นหมุนจอแล้วใบล้นหรือเล็กเกิน
window.addEventListener("resize", () => {
  if (document.getElementById("stPrevPaper")) Settings.fitPaper();
});
