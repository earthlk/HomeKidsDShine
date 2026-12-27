// ============================================================
// Homey Kids D Shine — receipts.js
// ใบเสร็จรับเงิน และใบกำกับภาษี
// ============================================================
//
// ฟอร์มกระดาษของศูนย์ถอดแบบมาตรงตัว ไม่ได้ออกแบบใหม่
// ผู้ปกครองจำใบนี้ได้อยู่แล้ว เปลี่ยนหน้าตาแปลว่าเขาต้องมาเรียนรู้ใหม่
// โดยไม่ได้อะไรกลับไป ของเดิมที่เก็บไว้คือตารางที่เว้นบรรทัดให้ครบ
// และช่องลายเซ็นที่ยังเซ็นมือได้
//
// หน้านี้ทำสามอย่าง: บอกว่ายังมีเงินก้อนไหนที่ลืมออกใบ · ออกใบ · เปิดใบเก่า
// ผู้ปกครองเห็นแค่ใบของลูกตัวเอง และไม่มีปุ่มออกใบหรือยกเลิก
// ============================================================

const Receipts = {

  data: null,
  open: null,      // ใบที่กางอยู่
  query: '',

  async render(el) {
    el.innerHTML = UI.loading();
    const res = await API.call('listReceipts');
    if (!res.ok) {
      el.innerHTML = `<div class="card"><div class="notice notice--error">${
        UI.esc(res.message)}</div></div>`;
      return;
    }
    this.data = res.data;
    this.paint(el);
  },

  isAdmin() { return Store.get('role') === 'admin'; },

  paint(el) {
    const d = this.data;
    if (this.open) {
      el.innerHTML = this.tools(this.open) + this.paper(this.open, this.data.center);
      this.bindPaper(el);
      return;
    }

    el.innerHTML = this.bar() + this.pending() + this.listed();
    this.bindList(el);
  },

  // ── หัวหน้า ───────────────────────────────────────────────
  bar() {
    const d = this.data;
    if (!this.isAdmin()) return '';
    return `
      <section class="fam">
        <header class="fam__h">
          <span class="fam__who">ใบถัดไปจะเป็นเลข ${UI.esc(d.next || '—')}
            <small>${d.center.vat
              ? 'ศูนย์จด VAT แล้ว ใบที่ออกเป็นใบเสร็จรับเงิน / ใบกำกับภาษี'
              : 'ศูนย์ยังไม่จด VAT ออกได้เฉพาะใบเสร็จรับเงิน'}</small></span>
          <button class="btn btn--ghost btn--sm" data-fin-set="receipt">ตั้งค่าใบเสร็จ</button>
        </header>
      </section>`;
  },

  // ── เงินที่รับแล้วแต่ยังไม่ได้ออกใบ ───────────────────────
  // ถ้าไม่มีที่ไหนบอก ใบที่ลืมออกจะไม่มีใครรู้จนผู้ปกครองทวง
  pending() {
    const list = (this.data.pending || []);
    if (!this.isAdmin() || !list.length) return '';

    return `
      <section class="fam">
        <header class="fam__h">
          <span class="fam__who">ยังไม่ได้ออกใบ<small>${list.length} ครั้ง</small></span>
        </header>
        <div class="irows">
          ${list.map(p => `
            <div class="irow">
              <span class="irow__open" style="cursor:default">
                <span class="irow__who">${UI.esc(p.child || 'ไม่ทราบชื่อเด็ก')}
                  <small>${UI.esc(UI.thaiDate(p.paidAt, 'short'))} ·
                    ${p.count} รายการ · ${UI.esc(this.payWord(p.method))}</small></span>
                <span class="irow__num"><b>${UI.money(p.total)}</b></span>
              </span>
              <button class="irow__act irow__act--go" data-issue="${UI.esc(p.batchId)}"
                data-busy="กำลังออกใบ">ออกใบ</button>
            </div>`).join('')}
        </div>
        <p class="fhint">เงินก้อนเดียวได้ใบเดียว แม้จะลงหลายคอร์ส
          เพราะผู้ปกครองถือสลิปใบเดียว ถ้าได้ใบเสร็จสี่ใบจะกระทบยอดกับสลิปไม่ได้</p>
      </section>`;
  },

  // ── ใบที่ออกไปแล้ว ────────────────────────────────────────
  listed() {
    const q    = this.query.trim();
    const all  = this.data.rows || [];
    const rows = all.filter(r => !q ||
      (r.receiptNo + ' ' + r.childName + ' ' + r.parentName).indexOf(q) >= 0);

    const head = `
      <header class="fam__h">
        <span class="fam__who">ใบที่ออกแล้ว<small>${rows.length} ใบ</small></span>
        ${all.length >= 6 ? `<input class="field__input field__input--sm" id="rcq"
          type="search" autocomplete="off" placeholder="เลขที่ใบ หรือชื่อเด็ก"
          value="${UI.esc(this.query)}">` : ''}
      </header>`;

    if (!rows.length) {
      return `<section class="fam">${head}
        ${UI.empty(q ? 'ไม่พบใบที่ค้นหา' : 'ยังไม่เคยออกใบเสร็จ',
          q ? 'ลองค้นด้วยเลขที่ใบ หรือชื่อเด็ก'
            : 'ใบจะออกได้เมื่อมีการรับเงินเข้ามาแล้ว')}
      </section>`;
    }

    return `
      <section class="fam">${head}
        <div class="irows">
          ${rows.map(r => `
            <div class="irow${r.status === 'void' ? ' is-dim' : ''}">
              <button class="irow__open" data-open="${UI.esc(r.id)}">
                <span class="irow__who">${UI.esc(r.receiptNo)} ·
                  ${UI.esc(r.childName || '—')}
                  <small>${UI.esc(UI.thaiDate(r.issuedAt, 'short'))}${
                    r.parentName ? ' · ' + UI.esc(r.parentName) : ''}${
                    r.status === 'void' ? ' · ยกเลิกแล้ว'
                      : (r.docKind === 'tax' ? ' · ใบกำกับภาษี' : '')}</small></span>
                <span class="irow__num"><b>${UI.money(r.net)}</b></span>
              </button>
              <span class="irow__act irow__act--off" aria-hidden="true"></span>
            </div>`).join('')}
        </div>
      </section>`;
  },

  payWord(m) {
    return { cash: 'เงินสด', transfer: 'โอนเงิน', promptpay: 'พร้อมเพย์' }[m] || (m || '—');
  },

  // ปุ่มเหนือกระดาษ แยกจากตัวกระดาษ เพราะหน้าตั้งค่าเรียกแค่กระดาษไปโชว์เป็นตัวอย่าง
  // และตอนพิมพ์ปุ่มพวกนี้ต้องไม่ติดลงกระดาษไปด้วย
  tools(r) {
    return `
      <div class="doctools">
        <button class="btn btn--ghost btn--sm" data-back>ย้อนกลับ</button>
        <button class="btn btn--primary btn--sm" data-print>พิมพ์ A4</button>
        ${this.isAdmin() && r.status !== 'void'
          ? `<button class="btn btn--ghost btn--sm" data-void="${UI.esc(r.id)}">ยกเลิกใบนี้</button>
             <span class="fhint">ยกเลิกแล้วเลข ${UI.esc(r.receiptNo)} ยังอยู่
               ออกเป็นใบยกเลิกแทน ไม่ได้ลบทิ้ง</span>`
          : ''}
      </div>

      ${r.status === 'void' ? `<div class="card"><div class="notice notice--warn">
        <b>ใบนี้ยกเลิกแล้ว</b> เมื่อ ${UI.esc(UI.thaiDate(r.voidedAt, 'short'))}
        ${r.voidReason ? ' · ' + UI.esc(r.voidReason) : ''}
        เลขที่ยังอยู่ในเล่มและจะไม่ถูกนำไปใช้ซ้ำ</div></div>` : ''}`;
  },

  // ── ตัวกระดาษ ─────────────────────────────────────────────
  // ของเดิมเป็นฟอร์มเปล่าหกบรรทัดไว้เขียนมือ ตัวนี้คือฟอร์มเดียวกันแต่พิมพ์เอง
  // จึงเติมเท่าที่มีจริงแล้วเว้นบรรทัดที่เหลือไว้ กรอบกระดาษจะได้ไม่ขยับทุกใบ
  //
  // รับหัวกระดาษเข้ามาแทนที่จะอ่านจาก this.data เพราะหน้าตั้งค่าต้องวาดใบตัวอย่าง
  // จากค่าที่กำลังแก้อยู่ ซึ่งยังไม่ได้บันทึกและยังไม่มีใน this.data
  paper(r, c) {
    const tax   = r.docKind === 'tax';
    const items = r.items || [];
    const blank = Math.max(0, (c.rows || 6) - items.length);
    const vatBase = tax ? r.net / 1.07 : 0;

    return `

      <div class="docwrap">
        <div class="doc${r.status === 'void' ? ' doc--void' : ''}">
          <div class="doc__h">
            <div style="min-width:0">
              <div class="doc__co">${UI.esc(c.name || '')}</div>
              <div class="doc__ad">${UI.esc(c.address || '')}${
                c.taxId ? '<br>เลขประจำตัวผู้เสียภาษี: ' + UI.esc(c.taxId) : ''}</div>
            </div>
            ${c.logo ? `<img class="doc__logo" src="${UI.esc(c.logo)}" alt="">` : ''}
          </div>

          <div class="doc__b">
            <div class="doc__t">${tax ? 'ใบเสร็จรับเงิน / ใบกำกับภาษี' : 'ใบเสร็จรับเงิน'}
              <small>${tax ? 'RECEIPT / TAX INVOICE · ต้นฉบับ' : 'RECEIPT'}</small></div>

            <div class="doc__boxes">
              <dl class="doc__box">
                <div><dt>ชื่อ–สกุล</dt><dd>:&nbsp; ${UI.esc(r.childName || '')}</dd></div>
                <div><dt>วันเริ่มฝึก</dt><dd>:&nbsp; ${
                  r.startDate ? UI.esc(UI.thaiDate(r.startDate)) : '—'}</dd></div>
                <div><dt>ชื่อผู้ฝึก</dt><dd>:&nbsp; ${UI.esc(r.trainerName || '—')}</dd></div>
                ${tax ? `<div><dt>ผู้เสียภาษี</dt><dd>:&nbsp; ${
                  UI.esc(r.parentName || '')}</dd></div>` : ''}
              </dl>
              <dl class="doc__box doc__box--r">
                <div><dt>เลขที่เอกสาร</dt><dd>: ${UI.esc(r.receiptNo)}</dd></div>
                <div><dt>วันที่</dt><dd>: ${UI.esc(UI.thaiDate(r.issuedAt, 'short'))}</dd></div>
              </dl>
            </div>

            <div class="doc__tbw"><table class="doc__tb">
              <colgroup><col style="width:11%"><col><col style="width:16%">
                <col style="width:15%"><col style="width:18%"></colgroup>
              <thead><tr><th>รหัส</th><th>รายการ</th><th>จำนวนเงิน</th>
                <th>ส่วนลด</th><th>จำนวนเงินสุทธิ</th></tr></thead>
              <tbody>
                ${items.map((it, i) => `<tr>
                  <td class="c">${i + 1}</td>
                  <td class="it">${UI.esc(it.name)}${
                    it.detail ? `<small>${UI.esc(it.detail)}</small>` : ''}</td>
                  <td class="num">${this.dec(it.amount)}</td>
                  <td class="num">0.00</td>
                  <td class="num">${this.dec(it.amount)}</td></tr>`).join('')}
                ${Array.from({ length: blank }, (_, i) =>
                  `<tr><td class="c">${items.length + i + 1}</td><td></td><td></td>
                    <td></td><td></td></tr>`).join('')}
              </tbody>
              <tfoot>
                <tr><td class="lab" colspan="2">รวมเป็นเงิน</td>
                  <td class="num">${this.dec(r.amount)}</td>
                  <td class="num">${this.dec(r.discount)}</td>
                  <td class="num">${this.dec(r.net)}</td></tr>
              </tfoot>
            </table></div>

            ${tax ? `<div class="doc__tbw"><table class="doc__tb doc__vat">
              <colgroup><col><col style="width:18%"></colgroup>
              <tr><td>ราคาสินค้าและบริการก่อนภาษี</td>
                <td class="num">${this.dec(vatBase)}</td></tr>
              <tr><td>ภาษีมูลค่าเพิ่ม 7%</td>
                <td class="num">${this.dec(r.net - vatBase)}</td></tr>
              <tr><td>จำนวนเงินรวมทั้งสิ้น</td>
                <td class="num">${this.dec(r.net)}</td></tr>
            </table></div>` : ''}

            <div class="doc__baht">( ${UI.esc(this.bahtText(r.net))} )</div>
            <div class="doc__pay">ชำระเงินโดย : ${UI.esc(this.payWord(r.method))}</div>

            <div class="doc__sign">
              <span>ลงชื่อ</span>
              <span class="doc__line">${c.sign
                ? `<img class="doc__signimg" src="${UI.esc(c.sign)}" alt="">` : ''}</span>
              <span>ผู้รับเงิน</span>
            </div>
            <!-- ยังไม่ได้ตั้งชื่อผู้มีอำนาจลงนาม เว้นเป็นเส้นเปล่าไว้ให้เขียนมือ
                 ดีกว่าพิมพ์วงเล็บว่าง ๆ ลงกระดาษ ซึ่งดูเหมือนระบบพัง -->
            ${c.signer ? `<div class="doc__who">(${UI.esc(c.signer)})</div>`
                       : '<div class="doc__who doc__who--blank"></div>'}
          </div>

          <div class="doc__foot">
            ${c.phone ? `<span>${UI.esc(c.phone)}</span>` : ''}
            ${c.email ? `<span>${UI.esc(c.email)}</span>` : ''}
          </div>
        </div>
      </div>`;
  },

  dec(n) {
    return (Math.round((Number(n) || 0) * 100) / 100).toFixed(2)
      .replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  },

  // ── จำนวนเงินเป็นตัวหนังสือ ───────────────────────────────
  // ใบเสร็จไทยต้องมีบรรทัดนี้ ถ้าปล่อยว่างคนจะเติมด้วยมือแล้วอาจไม่ตรงกับตัวเลข
  bahtText(n) {
    const num = Math.round((Number(n) || 0) * 100) / 100;
    const b   = Math.floor(num);
    const s   = Math.round((num - b) * 100);
    if (!b && !s) return 'ศูนย์บาทถ้วน';
    return this.readInt(b) + 'บาท' + (s ? this.readInt(s) + 'สตางค์' : 'ถ้วน');
  },

  readInt(n) {
    if (n === 0) return 'ศูนย์';
    const d = ['', 'หนึ่ง', 'สอง', 'สาม', 'สี่', 'ห้า', 'หก', 'เจ็ด', 'แปด', 'เก้า'];
    const u = ['', 'สิบ', 'ร้อย', 'พัน', 'หมื่น', 'แสน'];
    let out = '';

    // ล้านขึ้นไปอ่านเป็นก้อนล้านซ้อนกัน ตามวิธีอ่านภาษาไทย
    if (n >= 1000000) {
      out = this.readInt(Math.floor(n / 1000000)) + 'ล้าน';
      n = n % 1000000;
      if (!n) return out;
    }

    const s = String(n);
    for (let i = 0; i < s.length; i++) {
      const digit = Number(s[i]);
      const pos   = s.length - i - 1;
      if (!digit) continue;
      if (pos === 1 && digit === 1)      out += 'สิบ';
      else if (pos === 1 && digit === 2) out += 'ยี่สิบ';
      else if (pos === 0 && digit === 1 && s.length > 1) out += 'เอ็ด';
      else out += d[digit] + u[pos];
    }
    return out;
  },

  // ── ผูกปุ่ม ───────────────────────────────────────────────
  bindList(el) {
    el.querySelectorAll('[data-go]').forEach(b => {
      b.onclick = () => App.go(b.dataset.go);
    });
    // ตั้งค่าใบเสร็จอยู่ที่แท็บตั้งค่าในหน้าการเงินและบัญชี ไม่ใช่ตั้งค่าศูนย์แล้ว
    el.querySelectorAll('[data-fin-set]').forEach(b => {
      b.onclick = () => { Settings.tab = b.dataset.finSet; Ledger.want = 'settings'; App.go('ledger'); };
    });
    el.querySelectorAll('[data-open]').forEach(b => {
      b.onclick = () => {
        Receipts.open = (Receipts.data.rows || [])
          .find(r => r.id === b.dataset.open) || null;
        Receipts.paint(el);
        window.scrollTo(0, 0);
      };
    });
    el.querySelectorAll('[data-issue]').forEach(b => {
      b.onclick = (e) => UI.run(e.currentTarget, 'กำลังออกใบ',
        () => Receipts.issue(b.dataset.issue));
    });

    const q = document.getElementById('rcq');
    if (q) q.oninput = () => {
      Receipts.query = q.value;
      const box = document.getElementById('page');
      Receipts.paint(box);
      const again = document.getElementById('rcq');
      if (again) { again.focus(); again.setSelectionRange(again.value.length, again.value.length); }
    };
  },

  bindPaper(el) {
    const back = el.querySelector('[data-back]');
    if (back) back.onclick = () => { Receipts.open = null; Receipts.paint(el); };

    const print = el.querySelector('[data-print]');
    if (print) print.onclick = () => window.print();

    const v = el.querySelector('[data-void]');
    if (v) v.onclick = () => Receipts.askVoid(v.dataset.void);
  },

  async issue(batchId) {
    const res = await API.call('issueReceipt', { batchId: batchId });
    if (!res.ok) return UI.toast(res.message, 'error');

    API.clearCache();
    UI.toast('ออกใบเสร็จเลขที่ ' + res.data.receiptNo + ' แล้ว');
    await this.render(document.getElementById('page'));
    this.open = res.data;
    this.paint(document.getElementById('page'));
  },

  // ยกเลิกต้องมีเหตุผล เพราะใบที่ยกเลิกยังอยู่ในเล่มและต้องอธิบายได้ว่าทำไม
  askVoid(id) {
    UI.openSheet(`
      <div class="sheet__title">ยกเลิกใบเสร็จ</div>
      <p class="sttext">เลขที่ของใบนี้จะยังอยู่ในเล่มและไม่ถูกนำไปใช้ซ้ำ
        ระบบไม่ลบใบทิ้ง เพราะเลขที่ขาดช่วงแล้วอธิบายกับสรรพากรไม่ได้</p>
      <input class="field__input" id="vreason" placeholder="เหตุผลที่ยกเลิก">
      <div class="sheet__actions">
        <button class="btn btn--ghost" data-x>ไม่ยกเลิก</button>
        <button class="btn btn--primary" id="vgo" data-busy="กำลังยกเลิก">ยืนยันยกเลิก</button>
      </div>`);

    document.querySelector('[data-x]').onclick = () => UI.closeSheet();
    document.getElementById('vgo').onclick = (e) => UI.run(e.currentTarget, 'กำลังยกเลิก',
      async () => {
        const reason = document.getElementById('vreason').value.trim();
        const res = await API.call('voidReceipt', { id: id, reason: reason });
        if (!res.ok) return UI.toast(res.message, 'error');

        UI.closeSheet();
        API.clearCache();
        UI.toast('ยกเลิกใบเสร็จแล้ว');
        await Receipts.render(document.getElementById('page'));
      });
  },
};

PAGES.receipt = (el) => Receipts.render(el);
