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
// คนที่หาจะไม่รู้ว่าต้องไปเปิดหน้าไหน ส่วนคนที่ไม่ได้หาก็เจอปุ่มที่ไม่เกี่ยวกับงาน
// คาอยู่ข้างช่องค้นหาทุกวัน
//
// ค่าพวกนี้ไปโผล่ที่ใบเสร็จ ใบกำกับภาษี QR พร้อมเพย์ และไฟล์สรุปการเงิน
// จึงเขียนบอกไว้ใต้แต่ละกลุ่มว่าไปโผล่ที่ไหน คนกรอกจะได้รู้ว่ากรอกไปทำไม
// ============================================================

const Settings = {

  data: null,

  async render(el) {
    el.innerHTML = `<div id="stBody">${UI.loading()}</div>`;
    const box = document.getElementById('stBody');

    const res = await API.call('getSettings');
    if (!res.ok) {
      box.innerHTML = `<div class="card">
        <div class="notice notice--error">${UI.esc(res.message)}</div></div>`;
      return;
    }

    this.data = res.data;
    this.paint(box);
  },

  paint(box) {
    const s = this.data;

    box.innerHTML = `
      <div class="stwrap">
        <section class="card stcard">
          ${People.fgroup('พร้อมเพย์ของศูนย์',
            'ใช้สร้าง QR แบบล็อกยอดให้ผู้ปกครองสแกนจ่ายจากหน้ารับเงิน')}
          ${People.finput('s_pp', 'เบอร์พร้อมเพย์ หรือเลขผู้เสียภาษี', s.promptpayId,
            'เบอร์มือถือ 10 หลัก หรือเลขผู้เสียภาษี 13 หลัก')}
          ${People.finput('s_ppname', 'ชื่อบัญชี', s.promptpayName,
            'ชื่อที่จะขึ้นในแอปธนาคารของผู้โอน')}
          <p class="fhint">
            ยอดเงินถูกล็อกมากับ QR ผู้โอนแก้ยอดเองไม่ได้
            และ QR สร้างในเครื่องทั้งหมด เลขบัญชีกับยอดเงินไม่ได้ถูกส่งออกไปข้างนอก
          </p>
        </section>

        <section class="card stcard">
          ${People.fgroup('ข้อมูลศูนย์', 'ไปโผล่บนใบเสร็จ ใบกำกับภาษี และไฟล์สรุปการเงิน')}
          ${People.finput('s_tax', 'เลขประจำตัวผู้เสียภาษี', s.taxId, '13 หลัก')}
          ${People.finput('s_phone', 'โทรศัพท์', s.centerPhone, '')}
          ${People.finput('s_addr', 'ที่อยู่', s.centerAddress, '')}
        </section>

        <div class="stbar">
          <button class="btn btn--primary" data-act="save"
            data-busy="กำลังบันทึก">บันทึกการตั้งค่า</button>
        </div>
      </div>`;

    box.querySelector('[data-act="save"]').onclick = (e) =>
      UI.run(e.currentTarget, 'กำลังบันทึก', () => Settings.save());
  },

  async save() {
    const res = await API.call('saveSettings', {
      promptpayId:   People.val('s_pp'),
      promptpayName: People.val('s_ppname'),
      taxId:         People.val('s_tax'),
      centerPhone:   People.val('s_phone'),
      centerAddress: People.val('s_addr'),
    });
    if (!res.ok) return UI.toast(res.message, 'error');

    this.data = Object.assign({}, this.data, res.data || {});
    API.clearCache();
    UI.toast('บันทึกการตั้งค่าแล้ว');
  },
};

PAGES.settings = (el) => Settings.render(el);
