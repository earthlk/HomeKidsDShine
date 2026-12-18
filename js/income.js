// ============================================================
// Homey Kids D Shine — income.js
// รับเงิน — ค่าคอร์สที่ผู้ปกครองจ่ายเข้าศูนย์
// ============================================================
//
// ผู้ดูแลระบบเห็นทุกรายการและบันทึกรับเงินได้
// ผู้ปกครองเห็นแต่ของบุตรหลานตัวเอง ดูยอดและขอ QR ได้ แต่บันทึกไม่ได้
// การกรองทำที่หลังบ้าน หน้านี้ไม่ได้แค่ซ่อนปุ่ม
//
// งานที่ทำบ่อยที่สุดของหน้านี้คือ "รับเงินมาแล้ว บันทึกหน่อย"
// จึงเอาปุ่มรับเงินมาไว้บนแถวเลย กดครั้งเดียวเจอฟอร์ม
// ส่วนการกดที่ตัวแถวเป็นการเปิดดูประวัติ ซึ่งทำนานทีครั้ง
// ============================================================

const Income = {

  board:  null,
  tab:    'due',      // due = ค้างชำระ | paid = ครบแล้ว | all = ทั้งหมด
  query:  '',
  who:    'all',      // ครอบครัวที่กำลังดูอยู่ · ต้องเลือกก่อนถึงจะติ๊กได้
  picked: {},

  // ── ทางเข้าหน้า ───────────────────────────────────────────
  async render(el) {
    el.innerHTML = `<div id="inBody">${UI.loading('กำลังรวมยอด')}</div>`;
    const box = document.getElementById('inBody');

    const res = await API.cached('getIncomeBoard');
    if (!res.ok) {
      box.innerHTML = `<div class="card"><div class="notice notice--error">${UI.esc(res.message)}</div></div>`;
      return;
    }

    this.board = res.data;
    this.paint(box);
  },

  paint(box) {
    const parent = this.board.isParent;
    const rows   = this.board.rows || [];

    // นับจากสถานะ ไม่ใช่จาก due เพราะรายการที่ยังไม่ได้ตั้งราคามี due เป็นศูนย์
    // แต่ไม่ได้แปลว่าจ่ายครบ ถ้านับจาก due มันจะหลุดไปรวมกับพวกที่จ่ายแล้ว
    // การ์ดบนสุดนับจากของทั้งหมด ไม่ใช่จากที่กรองไว้
    //
    // หน้านี้ตอบคำถาม "ยังเก็บเงินไม่ได้เท่าไหร่" ซึ่งคำตอบไม่ควรเปลี่ยน
    // เพราะเผอิญเลือกดูบ้านเดียวอยู่ ยอดของบ้านนั้นมีอยู่บนหัวกลุ่มแล้ว
    //
    // และไม่เอายอดที่รับมาแล้วมาไว้ตรงนี้ หน้านี้มีไว้เก็บเงิน ไม่ได้มีไว้ทบทวน
    // ของที่รับมาแล้วอยู่ในหน้าสรุปการเงิน
    const due  = this.rowsOf('due');
    const nop  = rows.filter(r => r.status === 'noprice');
    const sumD = due.reduce((n, r) => n + r.due, 0);
    const fam  = {};
    due.forEach(r => { fam[String(r.parentId || r.childId)] = true; });

    // ตัวเลขอื่นของงานที่ยังค้าง นอกจากยอดเงิน: รายใหญ่สุด รายที่ค้างนานสุด และจำนวนบ้าน
    const owedRows = due.filter(r => r.status !== 'noprice' && r.due > 0);
    const big      = owedRows.slice().sort((a, b) => b.due - a.due)[0];
    const oldest   = owedRows.slice().sort((a, b) => this.owedDays(b) - this.owedDays(a))[0];

    box.innerHTML = `
      <div class="lstrip">
        <div class="lstrip__i">
          <span class="lstrip__k">ค้างชำระ</span>
          <span class="lstrip__v lstrip__v--warn">${UI.money(sumD)}</span>
          <span class="lstrip__n">${due.length} รายการ</span>
        </div>
        ${parent ? '' : `
        <div class="lstrip__i">
          <span class="lstrip__k">ผู้ปกครองที่ค้าง</span>
          <span class="lstrip__v">${Object.keys(fam).length}</span>
          <span class="lstrip__n">จากเด็ก ${new Set(owedRows.map(r => String(r.childId))).size} คน</span>
        </div>`}
        <div class="lstrip__i">
          <span class="lstrip__k">ค้างมากสุด</span>
          <span class="lstrip__v">${big ? UI.money(big.due) : '—'}</span>
          <span class="lstrip__n">${big ? UI.esc(big.childName) + ' · ' + UI.esc(big.courseName) : 'ไม่มียอดค้าง'}</span>
        </div>
        <div class="lstrip__i">
          <span class="lstrip__k">ค้างนานสุด</span>
          <span class="lstrip__v${oldest && this.owedDays(oldest) > 30 ? ' lstrip__v--warn' : ''}">${
            oldest ? this.owedDays(oldest) : 0}</span>
          <span class="lstrip__n">${oldest ? 'วัน · ' + UI.esc(oldest.childName) : 'วัน'}</span>
        </div>
        ${nop.length ? `
          <div class="lstrip__i lstrip__i--alert">
            <span class="lstrip__k">ยังไม่ได้ตั้งราคา</span>
            <span class="lstrip__v">${nop.length}</span>
            <span class="lstrip__n">ต้องแก้ก่อนเก็บเงิน</span>
          </div>` : ''}
      </div>

      <div class="ftools">
        <div class="chipbar chipbar--tabs">
          ${this.tabList()
            .map(([v, label]) => `<button class="chipbtn${this.tab === v ? ' is-on' : ''}"
              data-itab="${v}">${label}
              <span class="chipbtn__n">${this.rowsOf(v).length}</span></button>`).join('')}
        </div>
        ${parent ? '' : `
          <div class="ftools__right">
            ${this.whoPicker()}
            <input class="field__input ftools__q" id="in_q" type="search"
              placeholder="ค้นหาชื่อเด็ก ผู้ปกครอง หรือคอร์ส" value="${UI.esc(this.query)}">
          </div>`}
      </div>

      <div id="inList"></div>
      <div id="inBar"></div>`;

    if (!parent) {
      UI.suggest(box.querySelector('#in_q'), () =>
        Income.rowsOf(Income.tab).reduce((a, r) => a.concat([r.childName, r.childFull, r.parentName, r.courseName]), []));
      box.querySelector('#in_q').addEventListener('input', e => {
        Income.query = e.target.value;
        Income.paintList();
      });
      box.querySelector('#in_who').onchange = (e) => {
        Income.who = e.target.value;
        Income.picked = {};        // เปลี่ยนบ้านแล้วของที่ติ๊กไว้ใช้ไม่ได้
        Income.paint(box);
      };
    }

    box.querySelectorAll('[data-itab]').forEach(b => {
      b.onclick = () => {
        Income.tab = b.dataset.itab;
        Income.picked = {};
        box.querySelectorAll('[data-itab]').forEach(x =>
          x.classList.toggle('is-on', x.dataset.itab === Income.tab));
        Income.paintList();
      };
    });

    this.paintList();
  },

  // ค้างมากี่วัน นับจากวันที่รับเงินครั้งล่าสุด ถ้ายังไม่เคยรับเลยนับจากวันเริ่มเรียน
  owedDays(r) {
    const from = String((r.payments && r.payments[0] && r.payments[0].paidAt) || r.startDate || '').slice(0, 10);
    if (!from) return 0;
    const a = new Date(from + 'T00:00:00'), b = new Date(UI.today() + 'T00:00:00');
    return Math.max(0, Math.round((b - a) / 86400000));
  },

  // ── ตารางของผู้ดูแล ตามแบบ Mockup ─────────────────────────
  // หนึ่งแถวคือหนึ่งรายการ: เด็ก คอร์ส ผู้ปกครองพร้อมเบอร์ ยอดค้าง แล้วปุ่ม
  // คลิกแถวคือเลือกเพื่อรับเงินรวม ชื่อผู้ปกครองกดเลือกทุกรายการของบ้านนั้นได้
  head() {
    return `<div class="iln iln--head">
      <span></span><span>เด็ก</span><span>คอร์ส</span><span>การชำระ</span>
      <span class="iln__r">${this.tab === 'paid' ? 'ราคา' : 'ค้างชำระ'}</span><span></span></div>`;
  },

  // จัดกลุ่มตามผู้ปกครอง หัวกลุ่มบอกชื่อ เบอร์ จำนวนรายการ ยอดค้างรวม และปุ่มรับเงินทั้งหมด
  groups(list, canPick) {
    const order = [], by = {};
    list.forEach(r => {
      const k = String(r.parentId || '') || ('_' + r.childId);
      if (!by[k]) { by[k] = []; order.push(k); }
      by[k].push(r);
    });
    return order.map(k => {
      const rows = by[k];
      const owed = rows.filter(r => r.status !== 'noprice' && r.due > 0);
      const sum  = owed.reduce((n, r) => n + r.due, 0);
      const f    = rows[0];
      const real = k.charAt(0) !== '_';
      return `<section class="igrp">
        <header class="igrp__h">
          <span class="igrp__who"><b>${UI.esc(f.parentName || 'ไม่ได้ผูกผู้ปกครอง')}</b>${
            f.parentPhone ? `<small>${UI.esc(f.parentPhone)}</small>` : ''}</span>
          <span class="igrp__n">${rows.length} รายการ${sum ? ' · ค้างรวม <b>' + UI.money(sum) + '</b>' : ''}</span>
          ${real && owed.length ? `<button type="button" class="btn btn--primary btn--sm"
            data-pickfam="${UI.esc(k)}">รับเงินทั้งหมด ${UI.money(sum)}</button>` : ''}
        </header>
        ${rows.map(r => this.tline(r, canPick)).join('')}
      </section>`;
    }).join('');
  },

  // ผู้ปกครอง: คอร์สที่จ่ายพร้อมกันในเงินก้อนเดียว (batchId เดียวกัน) รวมเป็นกลุ่ม
  // ส่วนคอร์สที่ยังไม่จ่ายหรือจ่ายเดี่ยวๆ แสดงเป็นแถวธรรมดา ไม่ต้องมีหัวกลุ่ม
  parentRows(list) {
    const lastPay = (r) => {
      const p = (r.payments || []).slice().sort((a, b) =>
        String(a.paidAt).localeCompare(String(b.paidAt))).pop();
      return p || null;
    };
    const batches = {};
    list.forEach(r => {
      const p = r.status === 'paid' ? lastPay(r) : null;
      if (p && p.batchId) (batches[p.batchId] = batches[p.batchId] || []).push(r);
    });
    const done = {};
    return list.map(r => {
      const p = r.status === 'paid' ? lastPay(r) : null;
      const grp = p && p.batchId && batches[p.batchId].length > 1 ? batches[p.batchId] : null;
      if (!grp) return this.tline(r, false, true);
      if (done[p.batchId]) return '';
      done[p.batchId] = true;
      const sum = grp.reduce((n, x) => n + Number(x.price || 0), 0);
      return `<section class="igrp">
        <header class="igrp__h">
          <span class="igrp__who"><b>ชำระรวม ${UI.esc(UI.thaiDate(String(p.paidAt).slice(0, 10), 'short'))}</b></span>
          <span class="igrp__n">${grp.length} คอร์ส · รวม <b>${UI.money(sum)}</b></span>
        </header>
        ${grp.map(x => this.tline(x, false, true)).join('')}
      </section>`;
    }).join('');
  },

  tline(r, canPick, parentView) {
    const noPrice = r.status === 'noprice';
    const owed    = !noPrice && r.due > 0;
    const pick    = canPick && owed;
    const on      = pick && !!this.picked[r.id];
    const sel     = !parentView && this.tab === 'due' && owed && !!String(r.parentId || '');
    const sc      = this.scope();
    const dim     = sc && String(r.parentId || '') !== sc;
    const days    = owed ? this.owedDays(r) : 0;
    const pays    = (r.payments || []).map(x => String(x.paidAt || '').slice(0, 10)).filter(Boolean).sort();
    const last    = pays.length ? pays[pays.length - 1] : '';

    return `
      <div class="iln${noPrice ? ' iln--alert' : ''}${on ? ' is-picked' : ''}${dim ? ' is-dim' : ''}${
        sel ? ' iln--sel' : ''}"${sel ? ` data-isel="${UI.esc(r.id)}"` : ''}>
        <span class="iln__av">${UI.face(r.childName, 32)}</span>
        <span class="iln__c"><b>${UI.esc(r.childName)}</b></span>
        <span class="iln__c"><b>${UI.esc(r.courseName)}</b></span>
        <span class="iln__c iln__pay">${noPrice
          ? '<small>รอตั้งราคาก่อนจึงจะเก็บเงินได้</small>'
          : parentView
          // ผู้ปกครองจ่ายเป็นรายคอร์ส จ่ายแล้วหรือยังไม่จ่าย ไม่มีแบ่งจ่ายบางส่วน จึงไม่ต้องมีแถบความคืบหน้า
          ? `<b>${!owed ? 'ชำระแล้ว' : (r.paid > 0 ? 'ชำระบางส่วน' : 'ยังไม่ชำระ')}</b>
             <small>ราคา ${UI.money(r.price)}${
               r.startDate ? ' · เริ่มเรียน ' + UI.thaiDate(String(r.startDate).slice(0, 10), 'short') : ''}</small>
             ${!owed && last ? `<small>ชำระเมื่อ ${UI.thaiDate(last, 'short')}</small>`
               : (r.paid > 0 ? `<small>ชำระแล้ว ${UI.money(r.paid)}</small>` : '')}`
          : `<span class="iln__bar"><i style="width:${Math.min(100, Math.round((r.paid || 0) * 100 / (r.price || 1)))}%"></i></span>
             <small>ชำระแล้ว ${UI.money(r.paid || 0)} จาก ${UI.money(r.price)}</small>
             <small>${last ? 'รับล่าสุด ' + UI.thaiDate(last, 'short') : 'ยังไม่เคยรับเงิน'}${
               r.startDate ? ' · เริ่ม ' + UI.thaiDate(String(r.startDate).slice(0, 10), 'short') : ''}</small>`}</span>
        <span class="iln__c iln__r">${noPrice
          ? '<b class="irow__dash">—</b><small>ยังไม่ได้ตั้งราคา</small>'
          : owed
          ? `<b class="is-low">${UI.money(r.due)}</b><small>${days ? 'ค้าง ' + days + ' วัน' : 'ค้างชำระ'}</small>`
          : `<b>${UI.money(r.price)}</b><small>ครบแล้ว</small>`}</span>
        <span class="iln__acts">
          <button type="button" class="irow__act irow__act--ghost" data-fee="${UI.esc(r.id)}">ประวัติ</button>
          ${noPrice
            ? (parentView ? '' : `<button type="button" class="irow__tag" data-fee="${UI.esc(r.id)}">ตั้งราคาก่อน</button>`)
            : owed
            ? (parentView
              ? `<button type="button" class="irow__act irow__act--go" data-qr="${UI.esc(r.id)}">QR จ่าย</button>`
              : `<button type="button" class="irow__act irow__act--go" data-pay="${UI.esc(r.id)}">รับเงิน</button>`)
            : ''}
        </span>
      </div>`;
  },

  // คัดจากสถานะที่หลังบ้านคิดมา ไม่ใช่จาก due
  // รายการที่ยังไม่ได้ตั้งราคาถือว่ายังไม่จบ จึงอยู่ในค้างชำระ ไม่ใช่ครบแล้ว
  rowsOf(tab) {
    const rows = (this.board && this.board.rows) || [];
    if (tab === 'due')     return rows.filter(r => r.status !== 'paid');
    if (tab === 'paid')    return rows.filter(r => r.status === 'paid');
    if (tab === 'noprice') return rows.filter(r => r.status === 'noprice');
    return rows;
  },

  // แท็บยังไม่ตั้งราคาโผล่เฉพาะตอนที่มีจริง เพราะเป็นของค้างที่ต้องเคลียร์
  // ไม่ใช่มุมมองถาวรที่ต้องอ่านทิ้งทุกครั้งที่เปิดหน้า
  tabList() {
    const base = [['due', 'ค้างชำระ'], ['paid', 'ครบแล้ว'], ['all', 'ทั้งหมดที่ลงทะเบียน']];
    if (this.rowsOf('noprice').length) base.splice(1, 0, ['noprice', 'ยังไม่ตั้งราคา']);
    return base;
  },

  find(id) {
    return ((this.board && this.board.rows) || []).find(x => String(x.id) === String(id));
  },

  // ── ตัวกรองครอบครัว ───────────────────────────────────────
  // ใช้ช่องเลือกแบบเดียวกับหน้าจ่ายค่าสอน เพราะเป็นงานชนิดเดียวกัน
  // ต้องเลือกบ้านก่อนถึงจะติ๊กรายการได้ เพราะเงินก้อนหนึ่งมาจากคนจ่ายคนเดียว
  //
  // กฎนี้เคยบังคับด้วยการเตือนตอนกดผิด ซึ่งคือกฎที่ต้องชนก่อนถึงจะรู้
  // ให้ตัวกรองเป็นตัวบอกแทน แล้วไม่มีใครมีโอกาสกดผิดตั้งแต่แรก
  whoPicker() {
    const n   = {};
    const nm  = {};
    this.rowsOf('due').forEach(r => {
      const k = String(r.parentId || '');
      if (!k) return;
      n[k] = (n[k] || 0) + 1;
      nm[k] = String(r.parentName || '(ไม่มีชื่อ)');
    });
    const ids = Object.keys(n).sort((a, b) => nm[a].localeCompare(nm[b], 'th'));

    return `
      <label class="whosel">
        <span class="whosel__k">ผู้ปกครอง</span>
        <select class="field__input" id="in_who">
          <option value="all"${this.who === 'all' ? ' selected' : ''}>
            ทุกคน (ค้าง ${this.rowsOf('due').length} รายการ)</option>
          ${ids.map(k => `
            <option value="${UI.esc(k)}"${this.who === k ? ' selected' : ''}>
              ${UI.esc(nm[k])} — ค้าง ${n[k]} รายการ</option>`).join('')}
        </select>
      </label>`;
  },

  // ── ขอบเขตของชุดที่เลือกอยู่ ──────────────────────────────
  // เงินก้อนหนึ่งมาจากคนจ่ายคนเดียว ขอบเขตจึงมาจากแถวแรกที่เลือกไว้
  // ไม่ได้มาจากตัวกรอง ตัวกรองเป็นเรื่องของการหา ไม่ใช่เรื่องของการเลือก
  scope() {
    const ids = Object.keys(this.picked);
    if (!ids.length) return '';
    const r = this.find(ids[0]);
    return r ? String(r.parentId || '') : '';
  },

  // รายการที่ติ๊กเลือกได้ตอนนี้: ค้างชำระ ตั้งราคาแล้ว และอยู่ในขอบเขตเดียวกัน
  pickable() {
    if (this.board.isParent || this.tab !== 'due') return [];
    const sc = this.scope();
    return this.rowsOf('due').filter(r =>
      r.due > 0 && String(r.parentId || '') &&
      (!sc || String(r.parentId) === sc));
  },

  // ── รายการ ────────────────────────────────────────────────
  paintList() {
    const box = document.getElementById('inList');
    if (!box) return;

    const admin = !this.board.isParent;
    const q = this.query.trim().toLowerCase();
    let list = this.rowsOf(this.tab).filter(r => !q ||
      [r.childName, r.childFull, r.parentName, r.courseName]
        .some(v => String(v || '').toLowerCase().indexOf(q) >= 0));

    if (admin && this.who !== 'all') {
      list = list.filter(r => String(r.parentId || '') === String(this.who));
    }

    if (!list.length) {
      box.innerHTML = this.tab === 'due'
        ? UI.empty('ไม่มียอดค้างชำระ', 'ทุกรายการรับเงินครบแล้ว')
        : UI.empty('ไม่พบรายการ', 'ลองเปลี่ยนแท็บด้านบนหรือแก้คำค้นหา');
      this.paintBar();
      return;
    }

    // ดูทุกบ้าน: จัดกลุ่มตามครอบครัวพร้อมปุ่มรับเงินของแต่ละบ้าน
    // เหมือนหน้าจ่ายค่าสอนที่จัดกลุ่มตามครู งานชนิดเดียวกันควรหน้าตาเดียวกัน
    const canPick = this.pickable().length > 0;

    // ผู้ดูแลเห็นเป็นตารางตามแบบ Mockup ส่วนผู้ปกครองใช้แถวเดิมของตัวเอง
    if (admin) {
      box.innerHTML = '<div class="itable">' + this.head() + this.groups(list, canPick) + '</div>';

      box.querySelectorAll('[data-pickfam]').forEach(b => {
        b.onclick = (ev) => {
          ev.stopPropagation();
          const k = b.dataset.pickfam;
          Income.picked = {};
          Income.pickable().filter(r => String(r.parentId) === k)
            .forEach(r => { Income.picked[r.id] = true; });
          Income.paintList();
        };
      });
      this.bindRowActions(box);
      this.paintBar();
      return;
    }

    // ผู้ปกครองเห็นตารางแบบเดียวกัน แต่ไม่มีชื่อผู้ปกครอง ไม่มีการเลือก และมีปุ่ม QR จ่าย
    box.innerHTML = '<div class="itable">' + this.head() + this.parentRows(list) + '</div>';
    box.querySelectorAll('[data-qr]').forEach(b => {
      b.onclick = (ev) => { ev.stopPropagation(); Income.openQR(Income.find(b.dataset.qr), '', 'fee'); };
    });
    this.bindRowActions(box);
    this.paintBar();
    return;

    box.innerHTML = (canPick ? `
      <div class="pickhead">
        <label class="pickall">
          <input type="checkbox" id="inPickAll"
            ${this.pickable().every(r => this.picked[r.id]) ? 'checked' : ''}>
          <span>เลือกทั้งหมด ${this.pickable().length} รายการ</span>
        </label>
      </div>` : '')
      + '<div class="irows">' + list.map(r => this.row(r, admin, false, canPick)).join('') + '</div>';

    const all = box.querySelector('#inPickAll');
    if (all) all.onchange = (e) => {
      Income.picked = {};
      if (e.target.checked) Income.pickable().forEach(r => { Income.picked[r.id] = true; });
      Income.paintList();
    };

    // ช่องติ๊กเดินทางเดียวกับการคลิกแถว ไม่งั้นมันจะข้ามการตรวจขอบเขต
    // แล้วติ๊กข้ามบ้านได้ทั้งที่คลิกแถวทำไม่ได้ — ทางเข้าสองทางต้องให้ผลเดียวกัน
    box.querySelectorAll('[data-ipick]').forEach(el => {
      el.onchange = () => Income.toggleRow(el.dataset.ipick);
    });

    this.bindRowActions(box);
    this.paintBar();
  },

  bindRowActions(box) {
    box.querySelectorAll('[data-pay]').forEach(b => {
      b.onclick = (ev) => { ev.stopPropagation(); Income.openPay(b.dataset.pay); };
    });
    box.querySelectorAll('[data-fee]').forEach(b => {
      b.onclick = (ev) => { ev.stopPropagation(); Income.openFee(b.dataset.fee); };
    });
    box.querySelectorAll('[data-isel]').forEach(b => {
      b.onclick = () => Income.toggleRow(b.dataset.isel);
    });
  },

  // ── คลิกแถวเพื่อเลือก ─────────────────────────────────────
  // กดแถวของบ้านที่ยังไม่ได้เลือกอยู่ = ตั้งตัวกรองให้เองแล้วเริ่มชุดใหม่
  // เพราะเงินก้อนหนึ่งมาจากคนจ่ายคนเดียว ขอบเขตจึงอ่านได้จากแถวที่กด
  // ไม่ต้องให้คนไปตั้งตัวกรองเองก่อนแล้วค่อยกลับมากด
  //
  // ของเดิมที่เลือกไว้ไม่ได้หายไปเฉย ๆ มันรวมกับบ้านใหม่ไม่ได้อยู่แล้ว
  // และตัวกรองด้านบนเปลี่ยนให้เห็นว่าตอนนี้อยู่บ้านไหน
  toggleRow(id) {
    const r = this.find(id);
    if (!r || !(r.due > 0) || r.status === 'noprice') return;

    const mine = String(r.parentId || '');
    if (!mine) return;

    // กดแถวของบ้านอื่น = เริ่มชุดใหม่ เพราะรวมข้ามบ้านไม่ได้อยู่แล้ว
    const sc = this.scope();
    if (sc && mine !== sc) this.picked = {};

    if (this.picked[id]) delete this.picked[id];
    else this.picked[id] = true;
    this.paintList();
  },

  // ── ดูทุกบ้าน จัดกลุ่มตามครอบครัว ─────────────────────────
  // งานจริงของหน้านี้คือ "ใครยังค้างอยู่บ้าง แล้วไล่เก็บ"
  // หน้าจึงเรียงตามคนจ่าย ไม่ใช่ตามเด็ก เพราะเงินโอนมาเป็นรายบ้าน
  //
  // กดปุ่มของบ้านไหนคือเลือกรายการค้างของบ้านนั้นให้ทั้งหมดแล้วสลับไปมุมมองของเขา
  // จากตรงนั้นยังเอารายการออกทีละอันได้ถ้าจะรับไม่ครบ
  paintByFamily(box, list) {
    const order = [];
    const byId  = {};
    list.forEach(r => {
      const k = String(r.parentId || '') || ('_' + r.childId);
      if (!byId[k]) { byId[k] = []; order.push(k); }
      byId[k].push(r);
    });

    box.innerHTML = order.map(k => {
      const rows = byId[k];
      const owed = rows.filter(r => r.due > 0);
      const sum  = owed.reduce((n, r) => n + r.due, 0);
      const name = rows[0].parentName || 'ไม่ได้ผูกผู้ปกครอง';
      const real = k.charAt(0) !== '_' && owed.length > 0;

      return `
        <section class="fam">
          <header class="fam__h">
            <span class="fam__who">${UI.esc(name)}
              <small>${rows.length} รายการ${
                sum ? ' · ค้างรวม ' + UI.money(sum) : ''}</small></span>
            ${real ? `<button class="btn btn--primary btn--sm"
              data-payfam="${UI.esc(k)}">รับเงิน ${UI.money(sum)}</button>` : ''}
          </header>
          <div class="irows">${rows.map(r => this.row(r, true, true, true)).join('')}</div>
        </section>`;
    }).join('');

    box.querySelectorAll('[data-payfam]').forEach(b => {
      b.onclick = () => {
        const k = b.dataset.payfam;
        Income.picked = {};
        (byId[k] || []).filter(r => r.due > 0)
          .forEach(r => { Income.picked[r.id] = true; });
        Income.paintList();
      };
    });

    this.bindRowActions(box);
  },

  // ── แถบสรุปสิ่งที่เลือกไว้ ─────────────────────────────────
  paintBar() {
    const bar = document.getElementById('inBar');
    if (!bar) return;

    // นับจากของทั้งหมด ไม่ใช่จากที่กรองไว้ ไม่งั้นเลือกไว้แล้วไปพิมพ์ค้นหา
    // ยอดบนแถบจะลดลงเองทั้งที่ยังไม่ได้เอาอะไรออก
    const chosen = this.rowsOf('due').filter(r => this.picked[r.id]);
    if (!chosen.length) { bar.innerHTML = ''; return; }

    const total = chosen.reduce((n, r) => n + r.due, 0);
    const name  = chosen[0].parentName || '';

    bar.innerHTML = `
      <div class="pickbar">
        <div class="pickbar__txt">
          <strong>${chosen.length} รายการ</strong> ของ${UI.esc(name)}
          <span class="pickbar__amt">${UI.money(total)} บาท</span>
        </div>
        <div class="pickbar__act">
          <button class="btn btn--ghost btn--sm" data-act="clear">ล้าง</button>
          <button class="btn btn--primary" data-act="open" data-busy="กำลังเปิด">รับเงิน</button>
        </div>
      </div>`;

    // ล้างแล้วคืนตัวกรองด้วย ไม่ใช่แค่เอาที่ติ๊กออก
    // ตัวกรองถูกตั้งให้เองตอนกดปุ่มของคนนั้น มันจึงเป็นส่วนหนึ่งของสิ่งที่เลือกไว้
    // ล้างครึ่งเดียวแล้วเหลือมุมมองที่เห็นคนเดียว คือสภาพที่ไม่มีใครตั้งใจให้เป็น
    bar.querySelector('[data-act="clear"]').onclick = () => {
      Income.picked = {};
      Income.who = 'all';
      const body = document.getElementById('inBody');
      if (body) Income.paint(body); else Income.paintList();
    };
    bar.querySelector('[data-act="open"]').onclick = (e) =>
      UI.run(e.currentTarget, 'กำลังเปิด', () => Income.openBatch(chosen));
  },

  // ── หนึ่งแถว ──────────────────────────────────────────────
  // ตัวเลขฝั่งขวาบอกยอดที่ต้องทำอะไรต่อ บรรทัดเล็กใต้มันบอกที่มา
  // เลิกใส่ป้ายสถานะซ้ำ เพราะตัวเลขกับบรรทัดเล็กบอกครบแล้ว
  // เหลือป้ายไว้เฉพาะกรณียังไม่ได้ตั้งราคา ซึ่งเป็นเรื่องผิดปกติที่ต้องสะดุดตา
  row(r, admin, grouped, canPick) {
    const noPrice = r.status === 'noprice';
    const owed    = !noPrice && r.due > 0;
    const pick    = canPick && owed;
    const on      = pick && !!this.picked[r.id];

    // คลิกทั้งแถวคือเลือก เหมือนหน้าจ่ายค่าสอน
    // เลือกได้แม้ยังไม่ได้ตั้งตัวกรอง เพราะแถวที่กดบอกอยู่แล้วว่าเป็นของบ้านไหน
    // ปุ่มท้ายแถวจึงเป็นทางเดียวที่เปิดรายละเอียด ไม่ใช่ทั้งแถวแบบเดิม
    const selectable = admin && this.tab === 'due' && owed && !!String(r.parentId || '');
    const sc  = admin ? this.scope() : '';
    const dim = sc && String(r.parentId || '') !== sc;

    return `
      <div class="irow${noPrice ? ' irow--alert' : ''}${on ? ' is-picked' : ''}${
        dim ? ' is-dim' : ''}">
        ${canPick ? `<label class="irow__pick">
          <input type="checkbox" data-ipick="${UI.esc(r.id)}"
            ${on ? 'checked' : ''}${pick ? '' : ' disabled'}
            aria-label="เลือก ${UI.esc(r.childName)} ${UI.esc(r.courseName)}">
        </label>` : ''}
        <button class="irow__open"${selectable
          ? ` data-isel="${UI.esc(r.id)}" aria-pressed="${on ? 'true' : 'false'}"`
          : ` data-fee="${UI.esc(r.id)}"`}>
          <span class="irow__who">
            ${UI.esc(r.childName)}
            <small>${UI.esc(r.courseName)}${
              r.parentName && admin && !grouped && this.who === 'all'
                ? ' · ' + UI.esc(r.parentName) : ''}</small>
          </span>
          <span class="irow__num${owed ? ' irow__num--due' : ''}">
            ${noPrice
              ? `<b class="irow__dash">—</b><small>ยังไม่ได้ตั้งราคา</small>`
              : owed
              ? `<b>${UI.money(r.due)}</b><small>ค้าง จาก ${UI.money(r.price)}</small>`
              : `<b>${UI.money(r.price)}</b><small>ครบแล้ว</small>`}
          </span>
        </button>
        ${admin && owed
          ? `<button class="irow__act" data-fee="${UI.esc(r.id)}">รับเงิน</button>`
          : '<span class="irow__act irow__act--off" aria-hidden="true"></span>'}
      </div>`;
  },

  // ══════════════════════════════════════════════════════════
  // บันทึกรับเงิน — กล่องสั้น เห็นฟอร์มทั้งใบไม่ต้องเลื่อน
  // ══════════════════════════════════════════════════════════
  openPay(id) {
    const r = this.find(id);
    if (!r) return;

    UI.openSheet(`
      <div class="sheet__title">รับเงิน</div>
      <p class="sheet__sub">${UI.esc(r.childName)} · ${UI.esc(r.courseName)}</p>

      <div class="duebar">
        <span class="duebar__k">ค้างอยู่</span>
        <span class="duebar__v">${UI.money(r.due)}</span>
        <span class="duebar__u">จาก ${UI.money(r.price)} บาท</span>
      </div>

      <div class="frow">
        ${People.finput('g_amount', 'จำนวนเงิน', r.due, 'รับมาเท่าไหร่', 'number')}
        ${People.finput('g_date', 'วันที่รับ', UI.today(), '', 'date')}
      </div>
      ${People.fselect('g_method', 'วิธีรับเงิน',
        [['transfer', 'โอนเงิน'], ['cash', 'เงินสด']], 'transfer')}
      ${People.finput('g_ref', 'เลขอ้างอิง', '', 'เลขรายการจากสลิป')}
      ${People.finput('g_note', 'หมายเหตุ', '', 'เช่น งวดที่ 1')}
      <p class="fhint">ใส่น้อยกว่ายอดค้างได้ถ้าแบ่งจ่าย รับเกินยอดค้างไม่ได้</p>

      <div class="sheet__actions">
        <button class="btn btn--ghost" data-act="qr" data-busy="กำลังสร้าง">QR พร้อมเพย์</button>
        <button class="btn btn--ghost" data-act="close">ยกเลิก</button>
        <button class="btn btn--primary" data-act="save" data-busy="กำลังบันทึก">บันทึก</button>
      </div>`);

    this.syncRef('g_method', 'g_ref');

    People.bindSheet({
      close: () => UI.closeSheet(),
      save:  () => Income.savePayment(r.id),
      // พิมพ์ยอดไว้เท่าไหร่ให้ QR ล็อคยอดนั้น ไม่ใช่ยอดค้างทั้งก้อน
      qr:    () => Income.openQR(r, People.val('g_amount'), 'pay'),
    });
  },

  // ══════════════════════════════════════════════════════════
  // รับเงินรวมหลายรายการของบ้านเดียวกัน
  // ══════════════════════════════════════════════════════════
  //
  // ใส่ยอดรวมที่โอนมาจริงก้อนเดียว แล้วระบบไล่ลงให้ทีละรายการตามยอดค้าง
  // รายการแรก ๆ เต็มก่อน ที่เหลือตกไปรายการถัดไป
  //
  // ที่ไล่ลงตามลำดับ ไม่ใช่หารเฉลี่ยเท่า ๆ กัน เพราะคนจ่ายไม่ได้คิดแบบหาร
  // เขาจ่ายเพื่อปิดเป็นรายการ ๆ การหารเฉลี่ยจะได้เศษสตางค์ทุกบรรทัด
  // แล้วไม่มีรายการไหนปิดสักรายการ
  //
  // แก้รายตัวได้ เพราะบางบ้านสั่งมาเลยว่าก้อนนี้จ่ายของคนโต
  batch: { rows: [], manual: {} },

  openBatch(rows) {
    if (!rows || !rows.length) return;

    this.batch = { rows: rows, manual: {} };
    const total = rows.reduce((n, r) => n + r.due, 0);
    const who   = rows[0].parentName || '';

    UI.openSheet(`
      <div class="sheet__title">รับเงินรวม</div>
      <p class="sheet__sub">${UI.esc(who)} · ${rows.length} รายการ</p>

      <div class="duebar">
        <span class="duebar__k">ค้างรวมทั้งหมด</span>
        <span class="duebar__v">${UI.money(total)}</span>
        <span class="duebar__u">บาท</span>
      </div>

      <div class="frow">
        ${People.finput('g_amount', 'ยอดที่รับมา', total, 'โอนมาเท่าไหร่', 'number')}
        ${People.finput('g_date', 'วันที่รับ', UI.today(), '', 'date')}
      </div>

      <div class="alloc" id="allocBox"></div>

      ${People.fselect('g_method', 'วิธีรับเงิน',
        [['transfer', 'โอนเงิน'], ['cash', 'เงินสด']], 'transfer')}
      ${People.finput('g_ref', 'เลขอ้างอิง', '', 'เลขรายการจากสลิป')}
      ${People.finput('g_note', 'หมายเหตุ', '', 'เช่น ค่าเทอม 2/2569')}

      <div class="sheet__actions">
        <button class="btn btn--ghost" data-act="qr" data-busy="กำลังสร้าง">QR พร้อมเพย์</button>
        <button class="btn btn--ghost" data-act="close">ยกเลิก</button>
        <button class="btn btn--primary" data-act="save" data-busy="กำลังบันทึก">บันทึก</button>
      </div>`);

    this.syncRef('g_method', 'g_ref');
    this.spread();

    const amt = document.getElementById('g_amount');
    if (amt) amt.addEventListener('input', () => { Income.batch.manual = {}; Income.spread(); });

    People.bindSheet({
      close: () => Income.cancelBatch(),
      save:  () => Income.saveBatch(),
      qr:    () => Income.openBatchQR(),
    });
  },

  // ไล่ยอดลงแต่ละรายการ รายการที่ผู้ใช้พิมพ์เองจะไม่ถูกเขียนทับ
  alloc() {
    const rows = this.batch.rows;
    let left = Math.max(0, Number(People.val('g_amount')) || 0);
    const out = {};

    // หักส่วนที่พิมพ์เองออกก่อน ที่เหลือค่อยไล่ลงรายการอื่น
    rows.forEach(r => {
      const m = this.batch.manual[r.id];
      if (m === undefined) return;
      const v = Math.min(Math.max(0, Number(m) || 0), r.due);
      out[r.id] = v;
      left -= v;
    });

    rows.forEach(r => {
      if (out[r.id] !== undefined) return;
      const take = Math.max(0, Math.min(r.due, left));
      out[r.id] = take;
      left -= take;
    });

    return { map: out, left: left };
  },

  spread() {
    const box = document.getElementById('allocBox');
    if (!box) return;

    const { map, left } = this.alloc();
    const used = Object.keys(map).reduce((n, k) => n + map[k], 0);

    box.innerHTML = `
      <div class="alloc__h">
        <span>ลงยอดให้แต่ละรายการ</span>
        <span class="alloc__sum">รวม ${UI.money(used)}</span>
      </div>
      ${this.batch.rows.map(r => `
        <label class="alloc__r">
          <span class="alloc__who">${UI.esc(r.childName)}
            <small>${UI.esc(r.courseName)} · ค้าง ${UI.money(r.due)}</small></span>
          <input class="field__input alloc__in" type="number" min="0" max="${r.due}"
            data-alloc="${UI.esc(r.id)}" value="${map[r.id] || 0}">
        </label>`).join('')}
      ${left > 0 ? `<p class="fhint fhint--warn">เหลือ ${UI.money(left)} ที่ยังไม่ได้ลงรายการไหน
        ลดยอดที่รับมา หรือแก้ยอดรายตัวให้ครบก่อนบันทึก</p>` : ''}`;

    box.querySelectorAll('[data-alloc]').forEach(el => {
      el.oninput = () => {
        Income.batch.manual[el.dataset.alloc] = el.value;
        // ไม่วาดใหม่ทั้งก้อนระหว่างพิมพ์ ไม่งั้นเคอร์เซอร์จะกระโดด
        // อัปเดตแค่ยอดรวมกับคำเตือน พอให้เห็นผลทันทีโดยไม่ขัดจังหวะ
        const a = Income.alloc();
        const n = Object.keys(a.map).reduce((s, k) => s + a.map[k], 0);
        const sum = box.querySelector('.alloc__sum');
        if (sum) sum.textContent = 'รวม ' + UI.money(n);
      };
    });
  },

  // ยกเลิกแล้วคืนมุมมองเป็นทุกบ้าน
  // ถ้าปล่อยให้ค้างอยู่ที่บ้านเดิม คนจะเห็นรายการแค่บ้านเดียวแล้วนึกว่าของหาย
  // และไม่มีอะไรบอกว่าทำไมถึงเหลือเท่านี้ นอกจากช่องเลือกเล็ก ๆ ที่มุมบน
  cancelBatch() {
    UI.closeSheet();
    this.who = 'all';
    this.picked = {};
    const body = document.getElementById('inBody');
    if (body) this.paint(body);
  },

  // QR ของทั้งบ้าน ยอดรวมหลายรายการจึงต้องส่ง id ไปทุกตัว
  // ไม่งั้นหลังบ้านจะล็อกยอดไว้ที่ค้างของรายการเดียวแล้วตีกลับว่าเกิน
  async openBatchQR() {
    const rows   = this.batch.rows;
    const amount = People.val('g_amount');

    UI.openSheet(UI.loading('กำลังสร้าง QR'));
    const res = await API.call('getPayQR',
      { enrollmentIds: rows.map(r => r.id), amount: amount });
    if (!res.ok) { UI.toast(res.message, 'error'); this.openBatch(rows); return; }

    this.paintQR(res.data, rows[0].parentName || '',
      rows.length + ' รายการ', () => Income.openBatch(rows));
  },

  async saveBatch() {
    const { map, left } = this.alloc();
    const items = this.batch.rows
      .filter(r => (map[r.id] || 0) > 0)
      .map(r => ({ enrollmentId: r.id, amount: map[r.id] }));

    if (!items.length) return UI.toast('ยังไม่ได้ลงยอดให้รายการไหนเลย', 'error');
    if (left > 0) {
      return UI.toast('ยังเหลือ ' + UI.money(left) + ' ที่ไม่ได้ลงรายการไหน', 'error');
    }

    const res = await API.call('recordPayments', {
      items:     items,
      method:    People.val('g_method'),
      reference: People.val('g_ref'),
      paidAt:    People.val('g_date'),
      note:      People.val('g_note'),
    });
    if (!res.ok) return UI.toast(res.message, 'error');

    UI.closeSheet();
    UI.toast('รับเงิน ' + UI.money(res.data.total) + ' ลง ' + res.data.count + ' รายการแล้ว');
    this.who = 'all';
    this.picked = {};
    API.clearCache();
    App.go('income');
  },

  // เลขอ้างอิงมีความหมายกับการโอนเท่านั้น จ่ายเงินสดไม่มีเลขให้กรอก
  syncRef(methodId, refId) {
    const method = document.getElementById(methodId);
    if (!method) return;
    const sync = () => {
      const ref = document.getElementById(refId);
      if (ref) ref.closest('.field').classList.toggle('is-hidden', method.value === 'cash');
    };
    method.onchange = sync;
    sync();
  },

  // ══════════════════════════════════════════════════════════
  // รายละเอียดและประวัติ — เปิดจากการกดที่ตัวแถว
  // ══════════════════════════════════════════════════════════
  openFee(id) {
    const r = this.find(id);
    if (!r) return;

    const admin   = !this.board.isParent;
    const noPrice = r.status === 'noprice';
    const pct     = r.price > 0 ? Math.min(100, Math.round((r.paid / r.price) * 100)) : 0;

    UI.openSheet(`
      <div class="sheet__title">${UI.esc(r.childName)}</div>
      <p class="sheet__sub">${UI.esc(r.courseName)}${
        r.parentName && admin ? ' · ผู้ปกครอง ' + UI.esc(r.parentName) : ''}${
        r.startDate ? ' · เริ่ม ' + UI.esc(UI.thaiDate(r.startDate, 'short')) : ''}</p>

      ${noPrice ? `
        <div class="notice notice--warn">
          รายการนี้ยังไม่ได้ตั้งราคา จึงยังคิดยอดค้างและรับเงินไม่ได้
          ${admin ? 'ไปตั้งราคาที่หน้าคอร์ส แล้วเปิดรายการลงทะเบียนของ' +
            UI.esc(r.childName) + ' เพื่อแก้ราคา' : 'แจ้งผู้ดูแลศูนย์ให้ตั้งราคาก่อน'}
        </div>`
      : `
        <div class="duebar${r.due > 0 ? ' duebar--due' : ''}">
          <span class="duebar__k">${r.due > 0 ? 'ค้างอยู่' : 'ชำระครบแล้ว'}</span>
          <span class="duebar__v">${UI.money(r.due > 0 ? r.due : r.price)}</span>
          <span class="duebar__u">รับมาแล้ว ${UI.money(r.paid)} จาก ${UI.money(r.price)} บาท</span>
          <span class="duebar__g"><i style="width:${pct}%"></i></span>
        </div>`}

      <div class="dsection">
        <h3 class="dsection__title">ประวัติการจ่าย ${r.payments.length} งวด</h3>
        ${r.payments.length ? `<div class="minilist">
          ${r.payments.map(x => `
            <div class="minirow${admin ? ' minirow--drop' : ''}">
              <span class="minirow__d">${UI.esc(UI.thaiDate(x.paidAt, 'short'))}</span>
              <span class="minirow__t">${UI.esc(Money.methodOf(x.method))}
                ${x.reference ? `<span class="minirow__n">${UI.esc(x.reference)}</span>` : ''}
                ${x.note ? `<span class="minirow__n">${UI.esc(x.note)}</span>` : ''}</span>
              <span class="minirow__m">${UI.money(x.amount)}</span>
              ${admin ? `<button class="minirow__x" data-drop="${UI.esc(x.id)}"
                title="ลบงวดนี้">✕</button>` : ''}
            </div>`).join('')}
        </div>` : '<p class="fhint">ยังไม่มีการรับเงินในรายการนี้</p>'}
      </div>

      <div class="sheet__actions">
        <button class="btn btn--ghost" data-act="close">ปิด</button>
        ${r.due > 0 && !noPrice ? `<button class="btn btn--ghost" data-act="qr"
          data-busy="กำลังสร้าง">QR พร้อมเพย์</button>` : ''}
        ${admin && r.due > 0 && !noPrice ? `<button class="btn btn--primary"
          data-act="pay">รับเงิน</button>` : ''}
      </div>`);

    document.querySelectorAll('[data-drop]').forEach(b => {
      b.onclick = (e) => { e.stopPropagation(); Income.dropPayment(b.dataset.drop, r); };
    });

    People.bindSheet({
      close: () => UI.closeSheet(),
      pay:   () => Income.openPay(r.id),
      // ผู้ปกครองไม่มีช่องให้พิมพ์ยอด จึงได้ยอดค้างเต็มจำนวน
      qr:    () => Income.openQR(r, '', 'fee'),
    });
  },

  async savePayment(enrollmentId) {
    const res = await API.call('recordPayment', {
      enrollmentId,
      amount:    People.val('g_amount'),
      paidAt:    People.val('g_date'),
      method:    People.val('g_method'),
      reference: People.val('g_ref'),
      note:      People.val('g_note'),
    });
    if (!res.ok) { UI.toast(res.message, 'error'); return; }

    UI.closeSheet();
    await this.reload();
    UI.toast(res.data.due > 0
      ? 'บันทึกแล้ว ยังค้างอีก ' + UI.money(res.data.due) + ' บาท'
      : 'บันทึกแล้ว ชำระครบ');
  },

  async dropPayment(id, r) {
    if (!confirm('ลบงวดนี้ออกจากประวัติ?\nยอดค้างของ' + r.childName + 'จะเพิ่มกลับมา')) return;

    const res = await API.call('removePayment', { id });
    if (!res.ok) { UI.toast(res.message, 'error'); return; }

    UI.closeSheet();
    await this.reload();
    UI.toast('ลบงวดแล้ว');
  },

  // ── ตั้งค่าการรับเงินของศูนย์ ─────────────────────────────
  // ── QR พร้อมเพย์ล็อคยอด ───────────────────────────────────
  // ยอดคิดที่หลังบ้าน หน้าเว็บแค่ขอมาวาด จะได้ไม่มีใครแก้ยอดจากฝั่งนี้ได้
  async openQR(r, amount, back) {
    UI.openSheet(UI.loading('กำลังสร้าง QR'));

    // พลาดแล้วพากลับไปกล่องที่กดมา ไม่ใช่ปิดทิ้งทั้งใบ
    // ไม่งั้นคนกดจะหลุดออกมาที่รายการแล้วต้องไล่หารายการเดิมใหม่
    const home = () => (back === 'pay' ? Income.openPay(r.id) : Income.openFee(r.id));
    const fail = (msg) => { UI.toast(msg, 'error'); home(); };

    const res = await API.call('getPayQR', { enrollmentId: r.id, amount: amount });
    if (!res.ok) { fail(res.message); return; }

    this.paintQR(res.data, r.childName, r.courseName, home);
  },

  // วาดใบ QR ใช้ร่วมกันทั้งรับรายการเดียวและรับรวมทั้งบ้าน
  // แยกออกมาเพราะเนื้อในใบเดียวกันเป๊ะ ต่างแค่หัวเรื่องกับทางกลับ
  paintQR(q, title, sub, home) {
    let svg;
    try {
      svg = QR.svg(q.payload);
    } catch (err) {
      UI.toast('สร้าง QR ไม่สำเร็จ: ' + err.message, 'error');
      home();
      return;
    }

    UI.fillSheet(`
      <div class="sheet__title">สแกนจ่าย</div>
      <p class="sheet__sub">${UI.esc(title)} · ${UI.esc(sub)}</p>

      <div class="qrbox">
        <div class="qrbox__img">${svg}</div>
        <div class="qrbox__amt">${UI.money(q.amount)} <span>บาท</span></div>
        <p class="qrbox__to">
          ${q.name ? UI.esc(q.name) + ' · ' : ''}พร้อมเพย์ ${UI.esc(q.idMask)}
        </p>
      </div>

      <div class="notice notice--info">
        ยอดถูกล็อคมากับ QR แล้ว ผู้โอนแก้ยอดเองไม่ได้
        ${q.amount < q.due
          ? 'ยอดนี้เป็นการแบ่งจ่าย จ่ายแล้วยังค้างอีก ' + UI.money(q.due - q.amount) + ' บาท'
          : 'โอนแล้วตัดยอดค้างหมดพอดี'}
      </div>

      <p class="fhint">
        โอนเสร็จแล้วยังต้องกดบันทึกรับเงินเอง ระบบไม่ได้เชื่อมกับบัญชีธนาคาร
      </p>

      <div class="sheet__actions">
        <button class="btn btn--ghost" data-act="back">ย้อนกลับ</button>
        <button class="btn btn--primary" data-act="close">เสร็จแล้ว</button>
      </div>`);

    People.bindSheet({
      close: () => UI.closeSheet(),
      back:  () => home(),
    });
  },

  async reload() {
    API.clearCache('getIncomeBoard');
    await this.render(document.getElementById('page'));
  },
};

PAGES.income = (el) => Income.render(el);
