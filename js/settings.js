// ============================================================
// Homey Kids D Shine — settings.js
// ตั้งค่าศูนย์
// ============================================================
//
// ของที่อยู่หน้านี้คือค่าที่ตั้งครั้งเดียวแล้วทั้งระบบใช้ร่วมกัน
// ไม่ใช่ของที่ต้องแตะทุกวัน
//
// เดิมพร้อมเพย์กับข้อมูลศูนย์ซ่อนอยู่หลังปุ่มในหน้ารับเงิน ซึ่งผิดที่
// หน้ารับเงินมีไว้เก็บเงิน ไม่ได้มีไว้ตั้งค่า และพอตั้งค่าไปแฝงอยู่ในหน้างาน
// คนที่หาจะไม่รู้ว่าต้องเปิดหน้าไหน ส่วนคนที่ไม่ได้หาก็เจอปุ่มที่ไม่เกี่ยวกับงาน
// คาอยู่ข้างช่องค้นหาทุกวัน
//
// ทุกช่องในหน้านี้ต่อกับของจริง ไม่มีสวิตช์ที่กดแล้วไม่มีอะไรเกิดขึ้น
// สวิตช์ที่ไม่ได้ต่อกับอะไรอันตรายกว่าไม่มีสวิตช์ เพราะคนจะเชื่อว่าตั้งไปแล้ว
// หัวข้อที่ตั้งใจไม่ให้ตั้งค่าได้ จะเขียนบอกว่าทำไม ไม่ใช่เงียบหายไป
// ============================================================

const Settings = {

  data: null,
  info: null,
  bands: [],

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
    this.bands = (b.data.bands || []).slice();
    this.paint(box);
  },

  paint(box) {
    const s = this.data;
    const d = this.info.defaults;

    box.innerHTML = `
      <div class="stwrap">
        ${this.center(s, d)}
        ${this.money(s)}
        ${this.links(s, d)}
        ${this.ages()}
        ${this.mail(s)}
        ${this.absence()}
        ${this.elsewhere()}
        ${this.backup()}

        <div class="stbar">
          <button class="btn btn--primary" data-act="save"
            data-busy="กำลังบันทึก">บันทึกการตั้งค่า</button>
        </div>
      </div>`;

    box.querySelector('[data-act="save"]').onclick = (e) =>
      UI.run(e.currentTarget, 'กำลังบันทึก', () => Settings.save());

    this.bindAges(box);
    box.querySelectorAll('[data-go]').forEach(b => {
      b.onclick = () => App.go(b.dataset.go);
    });
  },

  // ── ข้อมูลศูนย์ ───────────────────────────────────────────
  center(s, d) {
    return `
      <section class="card stcard">
        ${People.fgroup('ข้อมูลศูนย์',
          'ชื่อศูนย์ขึ้นหัวอีเมลที่ระบบส่ง ที่เหลือขึ้นบนใบเสร็จและใบกำกับภาษี')}
        ${People.finput('s_name', 'ชื่อศูนย์', s.centerName, d.centerName)}
        ${People.finput('s_tax', 'เลขประจำตัวผู้เสียภาษี', s.taxId, '13 หลัก')}
        ${People.finput('s_phone', 'โทรศัพท์', s.centerPhone, '')}
        ${People.finput('s_email', 'อีเมลติดต่อ', s.centerEmail,
          'ให้ผู้ปกครองตอบกลับมาที่นี่')}
        ${People.finput('s_addr', 'ที่อยู่', s.centerAddress, '')}
      </section>`;
  },

  // ── การรับเงิน ────────────────────────────────────────────
  money(s) {
    return `
      <section class="card stcard">
        ${People.fgroup('การรับเงิน',
          'ใช้สร้าง QR แบบล็อกยอดให้ผู้ปกครองสแกนจ่ายจากหน้ารับเงิน')}
        ${People.finput('s_pp', 'เบอร์พร้อมเพย์ หรือเลขผู้เสียภาษี', s.promptpayId,
          'เบอร์มือถือ 10 หลัก หรือเลขผู้เสียภาษี 13 หลัก')}
        ${People.finput('s_ppname', 'ชื่อบัญชี', s.promptpayName,
          'ชื่อที่จะขึ้นในแอปธนาคารของผู้โอน')}
        <p class="fhint">
          ยอดเงินถูกล็อกมากับ QR ผู้โอนแก้ยอดเองไม่ได้
          และ QR สร้างในเครื่องทั้งหมด เลขบัญชีกับยอดเงินไม่ได้ถูกส่งออกไปข้างนอก
        </p>
      </section>`;
  },

  // ── ลิงก์และอายุลิงก์ ─────────────────────────────────────
  links(s, d) {
    return `
      <section class="card stcard">
        ${People.fgroup('ลิงก์ในอีเมลและอายุการใช้งาน',
          'ระบบส่งลิงก์ให้คนตั้งรหัสผ่านเอง ไม่มีใครรู้รหัสของคนอื่น')}
        ${People.finput('s_site', 'ที่อยู่หน้าเว็บ', s.siteUrl, d.siteUrl)}
        <p class="fhint">
          ต้องตรงกับที่หน้าเว็บอยู่จริง ไม่งั้นลิงก์ในอีเมลจะเปิดไม่ขึ้น
        </p>

        <div class="frow">
          ${People.finput('s_invite', 'ลิงก์เชิญใช้ได้ (ชั่วโมง)',
            s.inviteTtlHours, String(d.inviteTtlHours), 'number')}
          ${People.finput('s_reset', 'ลิงก์ตั้งรหัสใหม่ใช้ได้ (นาที)',
            s.resetTtlMinutes, String(d.resetTtlMinutes), 'number')}
        </div>
        ${People.finput('s_session', 'ล็อกอินค้างได้ (ชั่วโมง)',
          s.sessionTtlHours, String(d.sessionTtlHours), 'number')}
        <p class="fhint">
          ลิงก์เชิญสั้นไปจะหมดอายุก่อนผู้ปกครองเปิดอีเมลเจอ
          ส่วนลิงก์ตั้งรหัสใหม่ควรสั้น เพราะใครที่เปิดอีเมลได้ก็เข้าบัญชีได้
        </p>
      </section>`;
  },

  // ── ช่วงอายุของกลุ่มเด็ก ──────────────────────────────────
  ages() {
    return `
      <section class="card stcard">
        ${People.fgroup('ช่วงอายุของกลุ่มเด็ก',
          'ใช้จัดกลุ่มในหน้าเด็กและผู้ปกครอง แต่ละศูนย์แบ่งไม่เหมือนกัน')}
        <div class="ages" id="ageBox">${this.ageRows()}</div>
        <div class="ages__act">
          <button class="btn btn--ghost btn--sm" data-age="add">เพิ่มช่วง</button>
          <button class="btn btn--ghost btn--sm" data-age="reset">คืนค่าตั้งต้น</button>
        </div>
        <p class="fhint">
          ช่วงต้องต่อกันพอดี อายุเริ่มของช่วงถัดไปคืออายุสิ้นสุดของช่วงก่อนบวกหนึ่ง
          ถ้าเว้นช่องไว้จะมีเด็กที่ไม่เข้ากลุ่มไหนเลย ถ้าซ้อนกันเด็กคนเดียวจะเข้าสองกลุ่ม
        </p>
      </section>`;
  },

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
    const redraw = () => {
      const el = document.getElementById('ageBox');
      if (el) { el.innerHTML = this.ageRows(); this.bindAges(box); }
    };

    box.querySelectorAll('[data-age-label]').forEach(el => {
      el.oninput = () => { Settings.bands[el.dataset.ageLabel].label = el.value; };
    });
    box.querySelectorAll('[data-age-min]').forEach(el => {
      el.oninput = () => { Settings.bands[el.dataset.ageMin].min = Number(el.value); };
    });
    box.querySelectorAll('[data-age-max]').forEach(el => {
      el.oninput = () => { Settings.bands[el.dataset.ageMax].max = Number(el.value); };
    });
    box.querySelectorAll('[data-age-del]').forEach(el => {
      el.onclick = () => {
        if (Settings.bands.length <= 1) return UI.toast('ต้องเหลืออย่างน้อยหนึ่งช่วง', 'error');
        Settings.bands.splice(Number(el.dataset.ageDel), 1);
        redraw();
      };
    });

    const add = box.querySelector('[data-age="add"]');
    if (add) add.onclick = () => {
      const last = Settings.bands[Settings.bands.length - 1];
      const from = last ? Number(last.max) + 1 : 0;
      Settings.bands.push({ label: 'กลุ่มใหม่', min: from, max: from + 2 });
      redraw();
    };

    const reset = box.querySelector('[data-age="reset"]');
    if (reset) reset.onclick = () => {
      Settings.bands = (Settings.info.defaults.ageBands || []).slice();
      redraw();
    };
  },

  // ── การแจ้งเตือน ──────────────────────────────────────────
  // ไม่มีสวิตช์ให้ปิด เพราะอีเมลสองฉบับนี้เป็นกลไกของการเข้าใช้งาน
  // ปิดแล้วคนใหม่จะเข้าระบบไม่ได้เลย สวิตช์ที่ปิดแล้วพังไม่ควรมีให้กด
  mail(s) {
    const q = this.info.mailQuota;
    const low = q >= 0 && q < 20;

    return `
      <section class="card stcard">
        ${People.fgroup('การแจ้งเตือนทางอีเมล', 'ระบบส่งอีเมลสองแบบ ทั้งคู่ปิดไม่ได้')}
        <ul class="stlist">
          <li><b>ลิงก์เชิญ</b> ส่งตอนเปิดบัญชีใหม่ ให้เจ้าตัวตั้งรหัสผ่านเอง</li>
          <li><b>ลิงก์ตั้งรหัสใหม่</b> ส่งตอนมีคนกดลืมรหัสผ่านที่หน้าเข้าสู่ระบบ</li>
        </ul>
        <div class="stfact${low ? ' stfact--warn' : ''}">
          <span class="stfact__k">โควตาอีเมลที่เหลือวันนี้</span>
          <span class="stfact__v">${q < 0 ? 'ดูไม่ได้' : q + ' ฉบับ'}</span>
        </div>
        <p class="fhint">
          Google จำกัดจำนวนอีเมลต่อวัน ใช้หมดแล้วลิงก์จะส่งไม่ออกเงียบ ๆ จนถึงเที่ยงคืน
          ${low ? 'ตอนนี้เหลือน้อยแล้ว ถ้าต้องเปิดบัญชีหลายคนให้รอพรุ่งนี้' : ''}
        </p>
      </section>`;
  },

  // ── กฎการขาดเรียน ─────────────────────────────────────────
  // ตั้งใจไม่ให้ตั้งเป็นกฎอัตโนมัติ เขียนบอกไว้ตรงนี้ว่าทำไม
  // ไม่งั้นคนจะเปิดหน้านี้มาหาแล้วไม่เจอ แล้วคิดว่าลืมทำ
  absence() {
    return `
      <section class="card stcard">
        ${People.fgroup('กฎการขาดเรียน', 'ตั้งใจไม่ให้ตัดสินอัตโนมัติ')}
        <p class="sttext">
          เด็กขาดเรียนด้วยเหตุผลที่ต่างกันมาก ป่วย ติดธุระครอบครัว รถติด
          หรือไม่ได้แจ้งล่วงหน้า กฎตายตัวข้อเดียวจะตัดสินผิดเป็นประจำ
          ระบบจึงยกทุกกรณีขึ้นมาให้คนตัดสินเอง ว่าจะให้ชดเชย เลื่อน หรือหักคาบ
        </p>
        <p class="sttext">
          รายการที่รอตัดสินอยู่ที่หน้าเช็กชื่อ แท็บ "รอตัดสิน"
          และขึ้นเป็นงานค้างบนหน้าภาพรวมด้วย
        </p>
        <button class="btn btn--ghost btn--sm" data-go="attendance">ไปหน้าเช็กชื่อ</button>
      </section>`;
  },

  // ── ของที่อยู่หน้าอื่น ────────────────────────────────────
  // ไม่ย้ายมาไว้ที่นี่ เพราะสองเรื่องนี้เป็นงานที่ทำเป็นประจำ ไม่ใช่ค่าที่ตั้งครั้งเดียว
  // แต่คนมาหาที่หน้าตั้งค่าก่อนเป็นปกติ จึงทำทางเดินไว้ให้
  elsewhere() {
    return `
      <section class="card stcard">
        ${People.fgroup('เรื่องที่อยู่หน้าอื่น', 'เป็นงานประจำ ไม่ใช่ค่าที่ตั้งครั้งเดียว')}
        <div class="stgo">
          <button class="btn btn--ghost" data-go="users">ผู้ใช้งานและสิทธิ์</button>
          <button class="btn btn--ghost" data-go="privacy">ข้อมูลส่วนบุคคล · PDPA</button>
          <button class="btn btn--ghost" data-go="courses">คอร์สและค่าสอนต่อคาบ</button>
        </div>
      </section>`;
  },

  // ── สำรองข้อมูล ───────────────────────────────────────────
  backup() {
    const c = this.info.counts;
    const rows = [
      ['ผู้ใช้งาน', c.users], ['ผู้ปกครอง', c.parents], ['เด็ก', c.children],
      ['ผู้ฝึกสอน', c.trainers], ['คอร์ส', c.courses],
      ['นัดหมาย', c.sessions], ['รายการรับเงิน', c.payments],
    ];

    return `
      <section class="card stcard">
        ${People.fgroup('ข้อมูลและการสำรอง', 'ข้อมูลทั้งหมดอยู่ใน Google Sheets ของศูนย์')}
        <div class="stnums">
          ${rows.map(([k, v]) => `<div class="stnum">
            <span class="stnum__v">${v}</span>
            <span class="stnum__k">${k}</span></div>`).join('')}
        </div>
        <p class="sttext">
          ไม่ต้องกดสำรองเอง Google Drive เก็บประวัติทุกการแก้ไขให้อยู่แล้ว
          ย้อนกลับไปดูหรือกู้คืนได้จากเมนู ไฟล์ › ประวัติเวอร์ชัน ในตัวชีตเอง
        </p>
        <p class="fhint">
          ชีตนี้คือข้อมูลจริงทั้งหมด ใครเปิดได้ก็เห็นข้อมูลเด็กและผู้ปกครองทั้งศูนย์
          อย่าแชร์ให้คนนอก และอย่าตั้งเป็นใครก็เปิดได้
        </p>
        <a class="btn btn--ghost btn--sm" target="_blank" rel="noopener"
          href="${UI.esc(this.info.sheetUrl)}">เปิดชีตข้อมูล</a>
      </section>`;
  },

  async save() {
    const payload = {
      centerName:      People.val('s_name'),
      taxId:           People.val('s_tax'),
      centerPhone:     People.val('s_phone'),
      centerEmail:     People.val('s_email'),
      centerAddress:   People.val('s_addr'),
      promptpayId:     People.val('s_pp'),
      promptpayName:   People.val('s_ppname'),
      siteUrl:         People.val('s_site'),
      inviteTtlHours:  People.val('s_invite'),
      resetTtlMinutes: People.val('s_reset'),
      sessionTtlHours: People.val('s_session'),
      ageBands:        JSON.stringify(this.bands),
    };

    const res = await API.call('saveSettings', payload);
    if (!res.ok) return UI.toast(res.message, 'error');

    this.data = Object.assign({}, this.data, res.data || {});
    API.clearCache();
    UI.toast('บันทึกการตั้งค่าแล้ว');
  },
};

PAGES.settings = (el) => Settings.render(el);
