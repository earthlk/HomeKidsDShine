// ============================================================
// Homey Kids D Shine — setup.js
// เริ่มต้นระบบครั้งแรก
// ============================================================
//
// ศูนย์เปิดมาก่อนแล้ว ไม่ได้เริ่มจากศูนย์พร้อมกับระบบ
// ของที่ค้างกลางคันจึงต้องยกเข้ามาให้ครบ ไม่งั้นตัวเลขผิดตั้งแต่วันแรก
// และผิดแบบที่ไม่มีอะไรฟ้อง เพราะทุกหน้าจะดูปกติดี แค่ไม่ตรงกับของจริง
//
// สถานะของแต่ละขั้นอ่านจากข้อมูลจริง ไม่ได้ให้คนติ๊กเองว่าทำแล้ว
// ช่องติ๊กที่คนติ๊กเองจะถูกติ๊กครบตั้งแต่ก่อนลงมือ เพราะใคร ๆ ก็อยากให้มันขึ้นเขียว
// ============================================================

const Setup = {

  data:  null,
  draft: {},

  async render(el) {
    el.innerHTML = UI.loading();
    const [a, b] = await Promise.all([
      API.call('getSetupState'),
      API.call('getSettings'),
    ]);
    if (!a.ok) {
      el.innerHTML = `<div class="card"><div class="notice notice--error">${
        UI.esc(a.message)}</div></div>`;
      return;
    }
    this.data  = a.data;
    this.sett  = b.ok ? b.data : {};
    this.draft = {};
    this.paint(el);
  },

  val(k) {
    return this.draft[k] !== undefined ? this.draft[k] : (this.sett[k] || '');
  },

  paint(el) {
    const d = this.data;

    el.innerHTML = `
      <section class="fam">
        <header class="fam__h">
          <span class="fam__who">ทำไปแล้ว ${d.doneCount} จาก ${d.steps.length} ขั้น
            <small>ทำไม่ครบก็เริ่มใช้ได้ แต่ตัวเลขจะยังไม่ตรง</small></span>
        </header>
        <div class="srows">
          ${d.steps.map((s, i) => `
            <div class="srow${s.done ? ' is-done' : ''}">
              <span class="step__n step__n--${s.done ? 'done' : 'todo'}">${
                s.done ? '✓' : i + 1}</span>
              <span class="srow__b">${UI.esc(s.t)}<small>${UI.esc(s.d)}</small></span>
              ${s.go ? `<button class="irow__act${s.done ? '' : ' irow__act--go'}"
                 data-go="${UI.esc(s.go)}">${s.done ? 'ดู' : 'ทำต่อ'}</button>`
                : `<span class="pchip${s.done ? ' pchip--ok' : ''}">${
                    s.done ? 'ใส่แล้ว' : 'อยู่ข้างล่าง'}</span>`}
            </div>`).join('')}
        </div>
      </section>

      <section class="panel">
        <div class="panel__h">ขั้นที่ 7 · ยอดยกมาทางการเงิน
          <span>ของที่ค้างอยู่ก่อนเริ่มใช้ระบบ</span></div>
        <div class="panel__b">
          ${this.frow('openingCash', 'เงินสดและเงินฝากยกมา',
            'เงินที่มีอยู่จริงในลิ้นชักและในบัญชี ณ วันเริ่มใช้ระบบ')}
          ${this.frow('openingReceivable', 'ลูกหนี้ยกมา',
            'ค่าคอร์สที่ผู้ปกครองค้างอยู่ก่อนหน้า')}
          ${this.frow('openingDeferred', 'ภาระค่าสอนคงค้างยกมา',
            'คาบที่เก็บเงินไปแล้วแต่ยังไม่ได้สอน')}
          <p class="fhint">
            ไม่ใส่ก็เริ่มใช้ได้ แต่สรุปการเงินจะเริ่มจากศูนย์
            เงินในลิ้นชักมีอยู่จริงแต่ระบบจะบอกว่าไม่มี และไม่มีอะไรบอกว่ามันไม่ตรง
          </p>
        </div>
      </section>

      <section class="panel">
        <div class="panel__h">ขั้นที่ 8 · วันเริ่มใช้ระบบ
          <span>เส้นแบ่งระหว่างของยกมากับของจริง</span></div>
        <div class="panel__b">
          ${this.frow('systemStart', 'กำหนดเป็นวันที่', '', 'date')}
          <p class="fhint">
            ก่อนวันนี้ถือเป็นยอดยกมาทั้งหมด ไม่ขึ้นในรายงานรายรับรายจ่าย
            และคาบก่อนวันนี้จะไม่ถูกนับเป็นงานค้างเช็กชื่อ
            ซึ่งแก้ปัญหาที่ไม่งั้นวันแรกจะมีคาบค้างเป็นร้อยรายการ
          </p>
        </div>
      </section>

      <section class="panel">
        <div class="panel__h">ยังทำไม่ได้ <span>อยู่ในแผน</span></div>
        <div class="panel__b">
          <p class="sttext">
            ยกยอดรายคน — เด็กคนนี้เรียนไปแล้วกี่คาบและจ่ายมาแล้วเท่าไหร่ก่อนเริ่มใช้ระบบ
            ตอนนี้ยังไม่มีช่องให้ใส่ ต้องรอเพิ่มสองคอลัมน์ในตารางลงทะเบียนก่อน
            และต้องแก้วิธีคิดคาบคงเหลือกับยอดค้างทุกหน้าให้หักของยกมาออกด้วย
          </p>
          <p class="fhint">
            ระหว่างนี้อย่าสร้างนัดย้อนหลังแทน เพราะมันจะกลายเป็นคาบที่ยังไม่ได้จ่ายค่าสอน
            แล้วหน้าจ่ายค่าสอนจะขึ้นยอดค้างให้ครูทั้งที่จ่ายไปนานแล้ว
          </p>
        </div>
      </section>

      <div class="stbar" id="suBar"></div>`;

    this.bind(el);
    this.paintBar();
  },

  frow(key, label, hint, type) {
    return `
      <div class="fieldrow">
        <span class="fieldrow__k">${label}${hint ? `<small>${hint}</small>` : ''}</span>
        <input class="field__input" id="su_${key}" data-set="${key}"
          type="${type || 'number'}" value="${UI.esc(this.val(key))}"
          placeholder="${type === 'date' ? '' : '0'}">
      </div>`;
  },

  bind(el) {
    el.querySelectorAll('[data-go]').forEach(b => {
      b.onclick = () => App.go(b.dataset.go);
    });
    el.querySelectorAll('[data-set]').forEach(x => {
      x.oninput = () => { Setup.draft[x.dataset.set] = x.value; Setup.paintBar(); };
    });
  },

  // แถบบันทึกโผล่เฉพาะตอนมีของที่ยังไม่ได้บันทึก
  // โผล่ตลอดเวลาแล้วคนจะเลิกมองมัน แล้ววันที่มีของค้างจริงก็จะไม่เห็นเหมือนกัน
  paintBar() {
    const bar = document.getElementById('suBar');
    if (!bar) return;
    const n = Object.keys(this.draft).length;
    if (!n) { bar.innerHTML = ''; return; }

    // ใช้โครงเดียวกับแถบบันทึกของหน้าตั้งค่า ไม่ได้ทำแบบของตัวเอง
    // สองหน้าที่ทำเรื่องเดียวกันแต่หน้าตาคนละแบบ คนต้องเรียนรู้ใหม่ทั้งที่เป็นของเดิม
    bar.innerHTML = `
      <div class="pickbar">
        <div class="pickbar__txt">
          <strong>แก้ไว้ ${n} อย่าง</strong> ยังไม่ได้บันทึก
        </div>
        <div class="pickbar__act">
          <button class="btn btn--ghost btn--sm" id="suUndo">ทิ้งที่แก้</button>
          <button class="btn btn--primary" id="suSave"
            data-busy="กำลังบันทึก">บันทึก</button>
        </div>
      </div>`;

    document.getElementById('suUndo').onclick = () => {
      Setup.draft = {};
      Setup.paint(document.getElementById('page'));
    };
    document.getElementById('suSave').onclick = (e) =>
      UI.run(e.currentTarget, 'กำลังบันทึก', () => Setup.save());
  },

  async save() {
    const res = await API.call('saveSettings', this.draft);
    if (!res.ok) return UI.toast(res.message, 'error');

    API.clearCache();
    UI.toast('บันทึกแล้ว');
    this.draft = {};
    await this.render(document.getElementById('page'));
  },
};

PAGES.setup = (el) => Setup.render(el);
