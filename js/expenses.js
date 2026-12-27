// ============================================================
// Homey Kids D Shine — expenses.js
// รายจ่ายอื่นนอกจากค่าสอน — ค่าเช่า ค่าน้ำค่าไฟ อุปกรณ์ ฯลฯ
// ============================================================
//
// ตามแบบ Mockup หน้า "รายจ่าย" และกล่อง "บันทึกรายจ่าย"
// ค่าสอนไม่อยู่ในหน้านี้ ระบบคิดให้เองจากคาบที่สอนที่หน้าจ่ายค่าสอน
//
// รายการประจำ (ค่าเช่า ค่าน้ำค่าไฟ) ขึ้นเป็น "รอยืนยัน" ยังไม่นับเป็นรายจ่าย
// จนกว่าจะกดยืนยัน เพราะค่าน้ำค่าไฟไม่เท่ากันทุกเดือน
// ลงให้เองด้วยยอดเดิมแล้วตัวเลขจะเพี้ยนโดยไม่มีอะไรฟ้อง
// ============================================================

const Expenses = {

  data: null,
  cat:  'all',
  q:    '',
  slip: null,        // ไฟล์สลิปที่เลือกไว้ในกล่องบันทึก ส่งหลังบันทึกรายการสำเร็จ

  // ── ทางเข้า ───────────────────────────────────────────────
  // ไม่ใช่หน้าของตัวเองแล้ว เป็นแท็บ "รายจ่าย" ในหน้าการเงินและบัญชี
  // range = ช่วงที่เลือกอยู่บนแถบด้านบนของหน้านั้น {from,to}
  range: null,
  host:  null,

  async mount(box, range) {
    this.host  = box;
    this.range = range;
    // ข้อมูลทุกรายการอ่านครั้งเดียวต่อการเปิดแท็บ เปลี่ยนช่วงวันที่แล้วกรองในเครื่อง ไม่ต้องรอหลังบ้านอีก
    if (!this.data) {
      box.innerHTML = `<div id="exBody">${UI.loading()}</div>`;
      const ok = await this.ensure();
      if (!ok) return;
    }
    box.innerHTML = '<div id="exBody"></div>';
    this.paint(document.getElementById('exBody'));
  },

  // อ่านข้อมูลถ้ายังไม่มี ใช้ทั้งตอนเปิดแท็บและตอนกดปุ่ม "บันทึกรายจ่าย" จากแท็บอื่น
  async ensure() {
    if (this.data) return true;
    const res = await API.call('getExpenses');
    if (!res.ok) {
      if (this.host) this.host.innerHTML =
        `<div class="card"><div class="notice notice--error">${UI.esc(res.message)}</div></div>`;
      else UI.toast(res.message, 'error');
      return false;
    }
    this.data = res.data;
    return true;
  },

  // เปิดกล่องบันทึกจากที่ไหนก็ได้ (ปุ่มบนหัวหน้า) แม้ยังไม่เคยเปิดแท็บรายจ่าย
  async openNew() {
    if (!(await this.ensure())) return;
    this.openForm();
  },

  // หลังเขียนอะไรก็ตาม ตัวเลขในทุกแท็บของหน้าการเงินเปลี่ยนด้วย
  // ล้างแคชทิ้ง ไม่งั้นกลับไปดูแล้วเห็นยอดเก่า
  touched() {
    API.clearCache('getLedger');
    API.clearCache('getAccounting');
    API.clearCache('getFinanceAlerts');
    API.clearCache('getFinanceTax');
  },

  async reload() {
    this.touched();
    this.data = null;
    await Ledger.refresh();
  },

  catName(id) {
    const c = (this.data.cats || []).find(x => x.id === id);
    return c ? c.name : '';
  },

  // ── ตัวหน้า ───────────────────────────────────────────────
  paint(box) {
    const d = this.data;
    const inRange = this.inRows();

    // แท็บหมวดมีเฉพาะหมวดที่มีรายการจริง หมวดว่างเต็มแถบแล้วไม่มีประโยชน์
    const counts = {};
    inRange.forEach(r => { counts[r.categoryId] = (counts[r.categoryId] || 0) + 1; });
    const tabs = d.cats.filter(c => counts[c.id]);
    if (this.cat !== 'all' && !counts[this.cat]) this.cat = 'all';

    box.innerHTML = `
      <div class="ftools">
        <div class="chipbar chipbar--tabs">
          <button class="chipbtn${this.cat === 'all' ? ' is-on' : ''}" data-xcat="all">
            ทั้งหมด <span class="chipbtn__n">${inRange.length}</span></button>
          ${tabs.map(c => `
            <button class="chipbtn${this.cat === c.id ? ' is-on' : ''}" data-xcat="${UI.esc(c.id)}">
              ${UI.esc(c.name)} <span class="chipbtn__n">${counts[c.id]}</span></button>`).join('')}
        </div>
        <div class="ftools__right">
          <input class="field__input ftools__q" type="search" id="exQ"
            placeholder="ค้นหารายการหรือผู้รับ" value="${UI.esc(this.q)}">
        </div>
      </div>

      <div class="lstrip">
        <div class="lstrip__i">
          <span class="lstrip__k">รายจ่ายในช่วงนี้</span>
          <span class="lstrip__v lstrip__v--out">${UI.money(inRange.reduce((n, r) => n + r.amount, 0))}</span>
          <span class="lstrip__n">${inRange.length} รายการ${this.teachNote()}</span>
        </div>
        <div class="lstrip__i">
          <span class="lstrip__k">ประจำทุกเดือน</span>
          <span class="lstrip__v">${UI.money(d.stats.recurring)}</span>
          <span class="lstrip__n">${d.stats.recurringCount
            ? d.stats.recurringCount + ' รายการ · ตั้งไว้ที่แท็บตั้งค่า' : 'ยังไม่ได้ตั้งรายการประจำ'}</span>
        </div>
        <div class="lstrip__i${d.stats.missingSlips ? ' lstrip__i--alert' : ''}">
          <span class="lstrip__k">ยังไม่แนบหลักฐาน</span>
          <span class="lstrip__v${d.stats.missingSlips ? ' lstrip__v--warn' : ''}">${d.stats.missingSlips}</span>
          <span class="lstrip__n">${d.rule === 'none' ? 'ตอนนี้ไม่บังคับแนบ' : 'ต้องมีก่อนปิดเดือน'}</span>
        </div>
      </div>

      ${this.pendingHtml()}

      <div id="exList"></div>

      <p class="fhint fhint--foot">
        หมวดแก้ได้ที่แท็บตั้งค่า รายการที่ตั้งเป็นประจำเดือนจะขึ้นให้ยืนยันทุกเดือน
        ไม่ได้ลงบัญชีเองโดยไม่ถาม ยกเว้นรายการที่ยอดคงที่และตั้งให้ยืนยันอัตโนมัติไว้
      </p>`;

    box.querySelectorAll('[data-xcat]').forEach(b => {
      b.onclick = () => { Expenses.cat = b.dataset.xcat; Expenses.paint(box); };
    });
    document.getElementById('exQ').oninput = (e) => {
      Expenses.q = e.target.value;
      Expenses.paintList();
    };
    box.querySelectorAll('[data-xconfirm]').forEach(b => {
      b.onclick = () => Expenses.openConfirm(Number(b.dataset.xconfirm));
    });

    this.paintList();
  },

  // ── รายการประจำที่รอยืนยัน ────────────────────────────────
  pendingHtml() {
    const list = this.data.pending || [];
    if (!list.length) return '';

    return `
      <section class="panel" style="margin-bottom:var(--sp-4)">
        <div class="panel__h">รอยืนยัน <span>รายการประจำ ยังไม่นับเป็นรายจ่าย</span></div>
        ${list.map((x, i) => `
          <div class="qrow">
            <span style="flex:1;min-width:0">${UI.esc(x.title)}
              <small>${UI.esc(UI.thaiDate(x.date, 'short'))}${
                x.payee ? ' · ' + UI.esc(x.payee) : ''}${
                x.varies ? ' · รอยอดจริง' : ''}${
                x.locked ? ' · เดือนนี้ปิดรอบแล้ว' : ''}</small></span>
            <span class="qrow__n qrow__n--warn">${x.varies ? '—' : UI.money(x.amount)}</span>
            <button class="irow__act irow__act--go" style="margin-left:var(--sp-2)"
              data-xconfirm="${i}"${x.locked ? ' disabled' : ''}>ยืนยัน</button>
          </div>`).join('')}
        <div style="padding:var(--sp-3) var(--sp-4)">
          <p class="fhint">ร่างยังไม่นับเป็นรายจ่ายจนกว่าจะกดยืนยัน
            เพราะค่าน้ำค่าไฟไม่เท่ากันทุกเดือน ถ้าลงให้เองด้วยยอดเดิมตัวเลขจะเพี้ยน</p>
        </div>
      </section>`;
  },

  openConfirm(i) {
    const x = (this.data.pending || [])[i];
    if (!x) return;

    UI.openSheet(`
      <div class="sheet__title">ยืนยัน${UI.esc(x.title)}</div>
      <p class="sheet__sub">${UI.esc(Money.thaiMonth(x.ym))}${x.payee ? ' · ' + UI.esc(x.payee) : ''}</p>

      <div class="frow">
        ${People.finput('c_amount', 'ยอดจริง', x.varies ? '' : x.amount,
          x.varies ? 'ใส่ตามบิล' : '', 'number')}
        ${People.finput('c_date', 'วันที่จ่าย', x.date, '', 'date')}
      </div>
      ${x.method === 'transfer' ? People.finput('c_ref', 'เลขอ้างอิง', '', 'เลขรายการจากสลิป') : ''}
      <p class="fhint">${x.varies
        ? 'รายการนี้ยอดไม่คงที่ ใส่ยอดตามบิลของเดือนนี้'
        : 'ยอดเดิมของรายการประจำ แก้ได้ถ้าเดือนนี้ไม่เท่ากัน'}
        ถ้าเดือนนี้ไม่มีรายการนี้ ใช้ "ข้ามเดือนนี้"</p>

      <div class="sheet__actions">
        <button class="btn btn--ghost" data-act="skip" data-busy="กำลังข้าม">ข้ามเดือนนี้</button>
        <button class="btn btn--ghost" data-act="close">ยกเลิก</button>
        <button class="btn btn--primary" data-act="ok" data-busy="กำลังบันทึก">ยืนยัน</button>
      </div>`);

    People.bindSheet({
      close: () => UI.closeSheet(),
      skip: async () => {
        const res = await API.call('skipRecurring', { recurringId: x.recurringId, ym: x.ym });
        if (!res.ok) return UI.toast(res.message, 'error');
        UI.closeSheet(); UI.toast('ข้ามเดือนนี้แล้ว'); Expenses.reload();
      },
      ok: async () => {
        const res = await API.call('confirmRecurring', {
          recurringId: x.recurringId, ym: x.ym,
          amount: People.val('c_amount'), date: People.val('c_date'),
          reference: People.val('c_ref'),
        });
        if (!res.ok) return UI.toast(res.message, 'error');
        UI.closeSheet(); UI.toast('ลงเป็นรายจ่ายแล้ว'); Expenses.reload();
      },
    });
  },

  // ── รายการ ────────────────────────────────────────────────
  // รายการที่อยู่ในช่วงวันที่ของแถบด้านบน ไม่ได้เลือกช่วง = ทั้งหมด
  inRows() {
    const g = this.range;
    return this.data.rows.filter(r => !g || (r.date >= g.from && r.date <= g.to));
  },

  // ค่าสอนไม่อยู่ในแท็บนี้ แต่ตัวเลขรวมของช่วงมีค่าสอนด้วย บอกไว้ให้ไม่งงว่าทำไมไม่ตรงกับภาพรวม
  teachNote() {
    const t = Ledger.data && Ledger.data.expense ? Ledger.data.expense.teach : 0;
    return t ? ' · ไม่รวมค่าสอน ' + UI.money(t) : '';
  },

  visible() {
    const q = this.q.trim().toLowerCase();
    return this.inRows().filter(r =>
      (this.cat === 'all' || r.categoryId === this.cat) &&
      (!q || (r.title + ' ' + r.payee + ' ' + r.categoryName + ' ' + r.reference)
        .toLowerCase().indexOf(q) >= 0));
  },

  paintList() {
    const box = document.getElementById('exList');
    if (!box) return;
    const rows = this.visible();

    if (!rows.length) {
      box.innerHTML = this.inRows().length
        ? UI.empty('ไม่พบรายการที่ค้นหา', 'ลองเปลี่ยนหมวดหรือคำค้น')
        : UI.empty('ยังไม่มีรายจ่ายในช่วงนี้',
            'กด "บันทึกรายจ่าย" มุมขวาบนเพื่อเริ่ม หรือเลือกช่วงวันที่อื่น ค่าสอนไม่ต้องใส่ที่นี่ ระบบนับให้เองจากหน้าจ่ายค่าสอน');
      return;
    }

    box.innerHTML = '<div class="irows">' + rows.map(r => `
      <div class="irow">
        <div class="irow__open" data-xedit="${UI.esc(r.id)}" role="button" tabindex="0">
          <span class="irow__who">${UI.esc(r.title)}
            <small>${UI.esc(UI.thaiDate(r.date, 'short'))} · ${UI.esc(r.categoryName)} · ${
              UI.esc(Money.methodOf(r.method))}${r.payee ? ' · ' + UI.esc(r.payee) : ''}${
              r.withheld ? ' · หัก ณ ที่จ่าย ' + UI.money(r.withheld) : ''}</small></span>
          <span class="irow__num"><b>${UI.money(r.amount)}</b>
            <small>${r.recurringId ? 'รายการประจำ' : UI.esc(r.reference || '')}</small></span>
        </div>
        ${r.hasSlip
          ? `<button class="irow__act irow__act--ghost" data-xslip="${UI.esc(r.id)}">ดูสลิป</button>`
          : r.slipMissing
            ? `<button class="irow__act" data-xattach="${UI.esc(r.id)}">แนบสลิป</button>`
            : '<span class="irow__tag">ไม่ต้องแนบ</span>'}
      </div>`).join('') + '</div>';

    box.querySelectorAll('[data-xedit]').forEach(el => {
      const open = () => Expenses.openForm(el.dataset.xedit);
      el.onclick = open;
      el.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); } };
    });
    box.querySelectorAll('[data-xslip]').forEach(b => {
      b.onclick = () => Expenses.viewSlip(b.dataset.xslip);
    });
    box.querySelectorAll('[data-xattach]').forEach(b => {
      b.onclick = () => Expenses.pickSlip(b.dataset.xattach);
    });
  },

  // ── สลิป ──────────────────────────────────────────────────
  // เลือกรูปจากแถวโดยตรง ไม่ต้องเปิดกล่องแก้ไข เพราะเป็นงานที่ทำทีหลังบ่อยที่สุด
  // (จ่ายก่อน แล้วค่อยกลับมาแนบตอนมีสลิปในมือ)
  pickSlip(id) {
    const inp = document.createElement('input');
    inp.type = 'file';
    inp.accept = 'image/*';
    inp.onchange = async () => {
      if (!inp.files[0]) return;
      UI.toast('กำลังส่งสลิป…');
      const ok = await Expenses.sendSlip(id, inp.files[0]);
      if (ok) { UI.toast('แนบสลิปแล้ว'); Expenses.reload(); }
    };
    inp.click();
  },

  async sendSlip(id, file) {
    try {
      const img = await Photos.shrink(file);
      const res = await API.call('uploadExpenseSlip', { id: id, full: img.full });
      if (!res.ok) { UI.toast(res.message, 'error'); return false; }
      return true;
    } catch (e) {
      UI.toast(e.message || 'แนบสลิปไม่สำเร็จ', 'error');
      return false;
    }
  },

  async viewSlip(id) {
    UI.openSheet(UI.loading('กำลังเปิดสลิป'));
    const res = await API.call('getExpenseSlip', { id: id });
    if (!res.ok) { UI.closeSheet(); return UI.toast(res.message, 'error'); }

    UI.openSheet(`
      <div class="sheet__title">สลิปหรือใบเสร็จ</div>
      <img src="${res.data.dataUrl}" alt="สลิปรายจ่าย"
        style="max-width:100%;max-height:70vh;display:block;margin:0 auto;border-radius:var(--r-md)">
      <div class="sheet__actions">
        <button class="btn btn--ghost" data-act="rm" data-busy="กำลังถอน">ถอนสลิป</button>
        <button class="btn btn--primary" data-act="close">ปิด</button>
      </div>`);

    People.bindSheet({
      close: () => UI.closeSheet(),
      rm: async () => {
        const r = await API.call('removeExpenseSlip', { id: id });
        if (!r.ok) return UI.toast(r.message, 'error');
        UI.closeSheet(); UI.toast('ถอนสลิปแล้ว'); Expenses.reload();
      },
    });
  },

  // ── กล่องบันทึก / แก้รายจ่าย ──────────────────────────────
  // ห้าช่องที่ใช้ทุกครั้งอยู่ข้างบน ที่ไม่ได้ใช้ทุกครั้ง (หักภาษี รายการประจำ หมายเหตุ) พับเก็บไว้
  openForm(id, keep) {
    const old  = id ? this.data.rows.find(r => r.id === id) : null;
    const k    = keep || {};
    const cats = this.data.cats.filter(c => !c.hidden || (old && old.categoryId === c.id));
    const date = old ? old.date : (k.date || UI.today());
    const catId = old ? old.categoryId : (k.categoryId || (cats[0] && cats[0].id) || '');
    this.slip = null;

    UI.openSheet(`
      <div class="sheet__title">${old ? 'แก้รายจ่าย' : 'บันทึกรายจ่าย'}</div>
      <p class="sheet__sub">${old ? 'แก้ได้จนกว่าเดือนนั้นจะปิดรอบ' : 'กรอกห้าช่องก็พอ'}</p>

      <div class="frow">
        ${People.finput('x_date', 'วันที่จ่าย', date, '', 'date')}
        ${People.fselect('x_cat', 'หมวด', cats.map(c => [c.id, c.name]), catId)}
      </div>
      ${People.finput('x_title', 'รายการ', old ? old.title : '', 'เช่น ค่าเช่าเดือนธันวาคม')}
      <div class="frow">
        ${People.finput('x_amount', 'จำนวนเงิน', old ? old.gross : '', 'บาท', 'number')}
        ${People.fselect('x_method', 'วิธีจ่าย',
          [['transfer', 'โอนเงิน'], ['cash', 'เงินสด'], ['card', 'บัตรเครดิต']],
          old ? old.method : (k.method || 'transfer'))}
      </div>
      ${People.finput('x_payee', 'จ่ายให้ใคร', old ? old.payee : '', 'ร้านหรือชื่อผู้รับเงิน')}
      <div id="x_refbox">${People.finput('x_ref', 'เลขอ้างอิง',
        old ? old.reference : '', 'ขึ้นเฉพาะตอนเลือกโอนเงิน')}</div>

      <div class="field">
        <label class="field__label">สลิปหรือใบเสร็จ</label>
        <div style="display:flex;gap:var(--sp-2);align-items:center;flex-wrap:wrap">
          <button class="btn btn--ghost btn--sm" type="button" id="x_pick">${
            old && old.hasSlip ? 'เปลี่ยนรูป' : 'เลือกรูป'}</button>
          <span class="pchip${old && old.hasSlip ? ' pchip--ok' : ''}" id="x_slipname">${
            old && old.hasSlip ? 'มีสลิปแล้ว' : 'ยังไม่ได้เลือก'}</span>
        </div>
      </div>

      <details class="fold"${old && (old.withheld || old.note) ? ' open' : ''}>
        <summary class="fold__sum">ตัวเลือกที่ไม่ได้ใช้ทุกครั้ง</summary>
        ${old ? '' : People.fselect('x_recur', 'ตั้งเป็นรายการประจำ',
          [['', 'ไม่ตั้ง'], ['day', 'ทุกเดือน ตามวันที่จ่ายนี้']], '')}
        ${old ? '' : '<p class="fhint">ระบบจะสร้างรายการรอยืนยันให้ทุกเดือนตั้งแต่เดือนหน้า ไม่ลงบัญชีเองโดยไม่ถาม</p>'}
        ${People.fselect('x_wht', 'หักภาษี ณ ที่จ่าย',
          [['0', 'ไม่หัก'], ['1', 'หัก 1%'], ['3', 'หัก 3%'], ['5', 'หัก 5%']],
          old ? String(old.withheldPct || 0) : '0')}
        <p class="fhint">ถ้าหัก ยอดที่โอนจริงจะน้อยกว่ายอดรายจ่าย ระบบนับเฉพาะเงินที่ออกจากมือ</p>
        ${People.finput('x_note', 'หมายเหตุ', old ? old.note : '', 'เช่น จ่ายล่วงหน้าสองเดือน')}
      </details>

      <div class="sheet__actions">
        ${old ? '<button class="btn btn--ghost" data-act="del" data-busy="กำลังลบ">ลบ</button>' : ''}
        <button class="btn btn--ghost" data-act="close">ยกเลิก</button>
        ${old ? '' : '<button class="btn btn--ghost" data-act="again" data-busy="กำลังบันทึก">บันทึกแล้วกรอกต่อ</button>'}
        <button class="btn btn--primary" data-act="save" data-busy="กำลังบันทึก">บันทึก</button>
      </div>`);

    // เลขอ้างอิงมีความหมายเฉพาะการโอน เงินสดไม่มีให้จับคู่
    const syncRef = () => {
      const m = document.getElementById('x_method');
      const b = document.getElementById('x_refbox');
      if (m && b) b.hidden = m.value !== 'transfer';
    };
    syncRef();
    document.getElementById('x_method').onchange = syncRef;

    document.getElementById('x_pick').onclick = () => {
      const inp = document.createElement('input');
      inp.type = 'file'; inp.accept = 'image/*';
      inp.onchange = () => {
        Expenses.slip = inp.files[0] || null;
        document.getElementById('x_slipname').textContent =
          Expenses.slip ? Expenses.slip.name : 'ยังไม่ได้เลือก';
        document.getElementById('x_slipname').classList.toggle('pchip--ok', !!Expenses.slip);
      };
      inp.click();
    };

    People.bindSheet({
      close: () => UI.closeSheet(),
      save:  () => Expenses.save(old, false),
      again: () => Expenses.save(old, true),
      del:   () => Expenses.remove(old),
    });
  },

  async save(old, again) {
    const dateVal = People.val('x_date');
    const body = {
      id:          old ? old.id : undefined,
      date:        dateVal,
      categoryId:  People.val('x_cat'),
      title:       People.val('x_title'),
      amount:      People.val('x_amount'),
      method:      People.val('x_method'),
      payee:       People.val('x_payee'),
      reference:   People.val('x_ref'),
      withheldPct: People.val('x_wht'),
      note:        People.val('x_note'),
    };

    const res = await API.call('saveExpense', body);
    if (!res.ok) return UI.toast(res.message, 'error');

    const id = res.data.id;
    let warn = '';

    if (this.slip) {
      const ok = await this.sendSlip(id, this.slip);
      if (!ok) warn = 'บันทึกรายการแล้ว แต่แนบสลิปไม่สำเร็จ แนบใหม่ได้จากแถวของรายการ';
    }

    // ตั้งเป็นรายการประจำ: เริ่มนับจากเดือนหน้า เดือนนี้ลงไปแล้วเมื่อกี้
    const recur = People.val('x_recur');
    if (!old && recur === 'day') {
      const day = Number(dateVal.slice(8, 10));
      const nx  = Money.nextYm(dateVal.slice(0, 7));
      const r = await API.call('saveRecurring', {
        categoryId: body.categoryId, title: body.title, payee: body.payee,
        method: body.method, amount: body.amount, day: day, startYm: nx,
      });
      if (!r.ok) warn = 'บันทึกรายการแล้ว แต่ตั้งเป็นรายการประจำไม่สำเร็จ: ' + r.message;
    }

    this.touched();
    UI.toast(warn || 'บันทึกรายจ่ายแล้ว', warn ? 'error' : 'ok');

    if (again) {
      await this.refreshData();
      this.openForm(null, { date: dateVal, categoryId: body.categoryId, method: body.method });
      return;
    }
    UI.closeSheet();
    this.reload();
  },

  // บันทึกแล้วกรอกต่อ: อ่านข้อมูลใหม่เงียบ ๆ ไม่ปิดกล่อง ไม่งั้นหมวดที่เพิ่งเพิ่มหรือยอดบนหน้าจะเก่า
  async refreshData() {
    const res = await API.call('getExpenses');
    if (res.ok) {
      this.data = res.data;
      const box = document.getElementById('exBody');
      if (box) this.paint(box);
    }
  },

  async remove(old) {
    if (!old) return;
    if (!confirm('ลบ "' + old.title + '" ' + UI.money(old.amount) + ' บาท ใช่หรือไม่ ลบแล้วกู้คืนไม่ได้')) return;
    const res = await API.call('deleteExpense', { id: old.id });
    if (!res.ok) return UI.toast(res.message, 'error');
    UI.closeSheet(); UI.toast('ลบรายการแล้ว'); this.reload();
  },
};

// ทางเข้าเก่า (ลิงก์ที่บันทึกไว้ ปุ่ม data-go="expense") พาไปแท็บรายจ่ายในหน้าการเงินและบัญชี
PAGES.expense = (el) => { Ledger.want = 'out'; return Ledger.render(el); };
