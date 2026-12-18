// ============================================================
// Homey Kids D Shine — payouts.js
// จ่ายค่าสอน — ค่าสอนที่ศูนย์จ่ายให้ผู้ฝึกสอน
// ============================================================
//
// คิดเป็นรายคาบ ไม่ใช่รายหัวเด็ก คาบที่สอนพร้อมกันหลายคนนับเป็นคาบเดียว
// ติ๊กเลือกคาบแล้วกดจ่าย จบในขั้นตอนเดียว ไม่มีสถานะรอโอนคั่นกลาง
// จ่ายผิดให้ยกเลิกรายการ คาบจะกลับไปอยู่ในยอดค้างจ่าย
//
// ยอดค้างจ่ายไม่กรองตามวันที่เลย ต้องเห็นทั้งหมดเสมอ
// เพราะถ้ากรองแล้วคาบเก่าที่ลืมจ่ายจะหายไปจากสายตา
// ช่องวันที่มีผลกับแท็บจ่ายแล้วเท่านั้น
//
// ผู้ดูแลระบบเห็นทุกคน ผู้ฝึกสอนเห็นแต่ของตัวเองและดูอย่างเดียว
// ============================================================

const Payouts = {

  board:  null,
  tab:    'due',      // due = ค้างจ่าย | paid = จ่ายแล้ว
  from:   '',
  to:     '',
  who:    'all',      // กรองตามผู้ฝึกสอน
  picked: {},         // คาบที่ติ๊กเลือกไว้ key = คาบ
  query:  '',

  // ── ทางเข้าหน้า ───────────────────────────────────────────
  async render(el) {
    if (!this.from) {
      const r = Money.thisMonth();
      this.from = r.from;
      this.to   = r.to;
    }

    el.innerHTML = `<div id="poBody">${UI.loading('กำลังรวมยอด')}</div>`;
    const box = document.getElementById('poBody');

    const res = await API.cached('getFinanceBoard', { from: this.from, to: this.to });
    if (!res.ok) {
      box.innerHTML = `<div class="card"><div class="notice notice--error">${UI.esc(res.message)}</div></div>`;
      return;
    }
    this.board = res.data;

    if (this.board.noProfile) {
      box.innerHTML = UI.empty('ยังไม่ผูกข้อมูลผู้ฝึกสอน',
        'บัญชีนี้ยังไม่ได้ผูกกับข้อมูลผู้ฝึกสอน จึงยังไม่มีค่าสอนของตัวเอง แจ้งผู้ดูแลศูนย์ให้ผูกให้');
      return;
    }

    this.paint(box);
  },

  paint(box) {
    const admin = !this.board.isTrainer;

    // การ์ดบนสุดนับจากของทั้งหมด ไม่ใช่จากที่กรองไว้
    //
    // หน้านี้ตอบคำถาม "ยังค้างจ่ายเท่าไหร่" ซึ่งคำตอบไม่ควรเปลี่ยน
    // เพราะเผอิญเลือกดูครูคนเดียวอยู่ ยอดของคนที่เลือกมีอยู่บนหัวกลุ่มแล้ว
    // ถ้าเลขบนสุดขยับตามตัวกรอง มันจะกลายเป็นเลขที่เชื่อไม่ได้ว่าหมายถึงอะไร
    //
    // และไม่เอายอดที่จ่ายไปแล้วมาไว้ตรงนี้ หน้านี้มีไว้จ่าย ไม่ได้มีไว้ทบทวน
    // ของที่จ่ายไปแล้วอยู่ในหน้าสรุปการเงิน
    const all  = (this.board && this.board.classes) || [];
    const sumD = all.reduce((n, c) => n + Number(c.fee || 0), 0);
    const who  = {};
    all.forEach(c => { who[String(c.trainerId)] = true; });
    const heads = Object.keys(who).length;

    // ตัวเลขอื่นของคาบที่ค้างจ่าย นอกจากยอดเงิน
    const tot = {};
    all.forEach(c => {
      const k = String(c.trainerId);
      if (!tot[k]) tot[k] = { name: c.trainerName || 'ไม่พบผู้สอน', sum: 0 };
      tot[k].sum += Number(c.fee || 0);
    });
    const top    = Object.keys(tot).map(k => tot[k]).sort((a, b) => b.sum - a.sum)[0];
    const oldest = all.slice().sort((a, b) => String(a.date).localeCompare(String(b.date)))[0];
    const oldDays = oldest ? Math.max(0, Math.round((new Date(UI.today() + 'T00:00:00') -
      new Date(String(oldest.date).slice(0, 10) + 'T00:00:00')) / 86400000)) : 0;
    const absent = all.filter(c => Number(c.absentCount || 0) > 0).length;

    box.innerHTML = `
      <div class="lstrip">
        <div class="lstrip__i">
          <span class="lstrip__k">ค้างจ่าย</span>
          <span class="lstrip__v lstrip__v--warn">${UI.money(sumD)}</span>
          <span class="lstrip__n">${all.length} คาบ</span>
        </div>
        ${admin ? `<div class="lstrip__i">
          <span class="lstrip__k">ผู้สอนที่รอจ่าย</span>
          <span class="lstrip__v">${heads}</span>
          <span class="lstrip__n">คน</span>
        </div>
        <div class="lstrip__i">
          <span class="lstrip__k">ค้างมากสุด</span>
          <span class="lstrip__v">${top ? UI.money(top.sum) : '—'}</span>
          <span class="lstrip__n">${top ? UI.esc(top.name) : 'ไม่มียอดค้าง'}</span>
        </div>` : ''}
        <div class="lstrip__i">
          <span class="lstrip__k">ค้างนานสุด</span>
          <span class="lstrip__v${oldDays > 30 ? ' lstrip__v--warn' : ''}">${oldest ? oldDays : 0}</span>
          <span class="lstrip__n">วัน${oldest && admin ? ' · ' + UI.esc(oldest.trainerName || '') : ''}</span>
        </div>
        <div class="lstrip__i${absent ? ' lstrip__i--alert' : ''}">
          <span class="lstrip__k">คาบที่มีเด็กขาด</span>
          <span class="lstrip__v">${absent}</span>
          <span class="lstrip__n">ตรวจก่อนจ่าย</span>
        </div>
      </div>

      <div class="ftools">
        <div class="chipbar chipbar--tabs">
          ${[['due', 'ค้างจ่าย'], ['paid', 'จ่ายแล้ว']]
            .map(([v, label]) => `<button class="chipbtn${this.tab === v ? ' is-on' : ''}"
              data-ptab="${v}">${label}
              <span class="chipbtn__n">${this.countOf(v)}</span></button>`).join('')}
        </div>
        <div class="ftools__right">
          ${admin ? this.whoPicker() : ''}
          ${admin ? `<input class="field__input ftools__q" id="po_q" type="search"
            placeholder="ค้นหาคอร์สหรือชื่อเด็ก" value="${UI.esc(this.query)}">` : ''}
        </div>
      </div>

      <div id="poRange">${this.tab === 'paid' ? Money.rangeHtml(this.from, this.to, 'po') : ''}</div>

      <div id="poList"></div>
      <div id="poBar"></div>`;

    if (admin) {
      UI.suggest(box.querySelector('#po_q'), () =>
        Payouts.classes().reduce((a, c) => a.concat([c.trainerName, c.courseName], c.children || []), []));
      box.querySelector('#po_q').addEventListener('input', e => {
        Payouts.query = e.target.value;
        Payouts.paintList();
      });
      box.querySelector('#po_who').onchange = (e) => {
        Payouts.who = e.target.value;
        Payouts.picked = {};          // เปลี่ยนคนแล้วของที่ติ๊กไว้ใช้ไม่ได้
        Payouts.paint(box);
      };
    }

    if (this.tab === 'paid') {
      Money.bindRange(box, 'po', this, (from, to) => {
        Payouts.from = from;
        Payouts.to   = to;
        Payouts.picked = {};
        Payouts.reload();
      });
    }

    box.querySelectorAll('[data-ptab]').forEach(b => {
      b.onclick = () => {
        Payouts.tab = b.dataset.ptab;
        Payouts.picked = {};
        Payouts.paint(box);          // วาดใหม่ เพราะช่องวันที่ต้องซ่อนหรือโผล่ตามแท็บ
      };
    });

    this.paintList();
  },

  // ── หนึ่งแถว ──────────────────────────────────────────────
  // คลิกทั้งแถวคือเลือก ส่วนปุ่มท้ายแถวคือจ่ายเฉพาะคาบนั้น
  // เหมือนหน้ารับเงินทุกประการ งานชนิดเดียวกันควรกดเหมือนกัน
  //
  // เลือกได้แม้อยู่ในมุมมองทุกคน เพราะแถวที่กดบอกอยู่แล้วว่าเป็นของครูคนไหน
  // ไม่ต้องให้คนไปตั้งตัวกรองเองก่อนแล้วค่อยกลับมากด
  classRow(c, canPick) {
    const admin = !this.board.isTrainer;
    const on    = !!this.picked[c.key];
    const sc    = this.scope();
    const dim   = admin && sc && String(c.trainerId || '') !== sc;

    const kids = c.children || [];
    const ab   = Number(c.absentCount || 0);
    return `
      <div class="pln${admin ? ' pln--pick' : ''}${on ? ' is-picked' : ''}${
        dim ? ' is-dim' : ''}"${admin ? ` data-pick="${UI.esc(c.key)}"` : ''}>
        <span class="pln__c"><b>${UI.esc(UI.thaiDate(c.date, 'short'))}</b>
          <small>${UI.esc(c.startTime)}${c.endTime ? '–' + UI.esc(c.endTime) : ''}</small></span>
        <span class="pln__c"><b>${UI.esc(c.courseName || 'ไม่พบคอร์ส')}</b>
          <small>${admin ? UI.esc(c.trainerName || '') : (kids.length > 1 ? 'คาบกลุ่ม' : 'ตัวต่อตัว')}</small></span>
        ${admin
          ? `<span class="pln__c pln__f">${kids.slice(0, 4).map(k => UI.face(k, 24)).join('')}
              <small>${UI.esc(kids.join(' '))}</small></span>`
          // ผู้สอนรู้อยู่แล้วว่าสอนใคร ชื่อเด็กจึงไม่ช่วยอะไร ที่เขาต้องใช้คือจำนวนเด็กที่มา
          // เพราะค่าสอนบางรูปแบบคิดตามหัว กับสถานที่ไว้เทียบกับตารางสอนของตัวเอง
          : `<span class="pln__c"><b>เด็กมา ${kids.length - ab} จาก ${kids.length} คน</b>
              <small>${UI.esc(c.location || 'ไม่ระบุสถานที่')}</small></span>`}
        <span class="pln__c"><b class="${ab ? 'is-low' : ''}">${ab ? 'ขาด ' + ab + ' คน' : 'มาครบ'}</b>
          <small>${admin ? 'เด็ก ' + kids.length + ' คน' : 'รอศูนย์จ่าย'}</small></span>
        <span class="pln__c pln__r"><b>${UI.money(c.fee)}</b><small>รายคาบ</small></span>
        ${admin ? `<span class="iln__acts">
          <button type="button" class="irow__act irow__act--ghost" data-hist="${UI.esc(c.trainerId)}">ประวัติ</button>
          <button type="button" class="irow__act irow__act--go" data-payone="${UI.esc(c.key)}">จ่าย</button></span>` : ''}
      </div>`;
  },

  head() {
    const admin = !this.board.isTrainer;
    return `<div class="pln pln--head${admin ? ' pln--pick' : ''}">
      <span>วันเวลา</span><span>คอร์ส</span><span>${admin ? 'เด็กในคาบ' : 'เด็กที่มา'}</span><span>สถานะ</span>
      <span class="pln__r">ค่าสอน</span>${admin ? '<span></span>' : ''}</div>`;
  },

  // ── มุมมองทุกคน จัดกลุ่มตามครู ────────────────────────────
  // งานจริงของหน้านี้คือ "สิ้นเดือนแล้ว จ่ายครูให้ครบ"
  // หน้าจึงควรเรียงตามคน ไม่ใช่เรียงตามคาบ เพราะเงินโอนเป็นรายคน
  //
  // กดปุ่มของครูคนไหนคือเลือกคาบของคนนั้นให้ทั้งหมดแล้วสลับไปมุมมองของเขา
  // จากตรงนั้นยังเอาคาบออกทีละอันได้ถ้าจะจ่ายไม่ครบรอบ
  paintByTrainer(box, list) {
    const order = [];
    const byId  = {};
    list.forEach(c => {
      const k = String(c.trainerId || '');
      if (!byId[k]) { byId[k] = []; order.push(k); }
      byId[k].push(c);
    });

    box.innerHTML = order.map(k => {
      const rows = byId[k];
      const sum  = rows.reduce((n, c) => n + Number(c.fee || 0), 0);
      return `
        <section class="igrp">
          <header class="igrp__h">
            <span class="igrp__who"><b>${UI.esc(rows[0].trainerName || 'ไม่พบผู้สอน')}</b></span>
            <span class="igrp__n">${rows.length} คาบ · ค้างรวม <b>${UI.money(sum)}</b></span>
            <button class="btn btn--primary btn--sm" data-paytr="${UI.esc(k)}">
              จ่ายทั้งหมด ${UI.money(sum)}</button>
          </header>
          ${rows.map(c => this.classRow(c, false)).join('')}
        </section>`;
    }).join('');
    box.innerHTML = '<div class="ptable">' + this.head() + box.innerHTML + '</div>';

    box.querySelectorAll('[data-paytr]').forEach(b => {
      b.onclick = () => {
        const id = b.dataset.paytr;
        Payouts.picked = {};
        (byId[id] || []).forEach(c => { Payouts.picked[c.key] = true; });
        Payouts.paintList();
      };
    });

    this.bindRows(box);
  },

  // ── ผูกคลิกแถวและปุ่มจ่ายรายคาบ ───────────────────────────
  // ใช้ร่วมกันทั้งมุมมองทุกคนและมุมมองรายคน
  bindRows(box) {
    box.querySelectorAll('[data-pick]').forEach(el => {
      el.onclick = (e) => {
        if (e.target.closest('[data-payone]')) return;   // ปุ่มท้ายแถวมีงานของมันเอง
        Payouts.toggleRow(el.dataset.pick);
      };
    });

    // ประวัติ = เปิดแผ่นรายละเอียดของผู้สอนคนนี้ เหมือนปุ่มประวัติของหน้ารับเงิน
    box.querySelectorAll('[data-hist]').forEach(b => {
      b.onclick = (e) => { e.stopPropagation(); Payouts.openHistory(b.dataset.hist); };
    });

    box.querySelectorAll('[data-payone]').forEach(b => {
      b.onclick = (e) => {
        e.stopPropagation();
        const c = Payouts.byKey(b.dataset.payone);
        if (!c) return;
        Payouts.picked = {};
        Payouts.picked[c.key] = true;
        UI.run(b, 'กำลังเปิด',
          () => Payouts.confirm([c], Number(c.fee || 0), c.trainerName || ''));
      };
    });
  },

  byKey(key) {
    return ((this.board && this.board.classes) || [])
      .find(c => String(c.key) === String(key));
  },

  // ── ขอบเขตของชุดที่เลือกอยู่ ──────────────────────────────
  // หนึ่งรอบจ่ายเป็นของครูคนเดียว ขอบเขตจึงมาจากแถวแรกที่เลือกไว้
  // ไม่ได้มาจากตัวกรอง ตัวกรองเป็นเรื่องของการหา ไม่ใช่เรื่องของการเลือก
  scope() {
    const keys = Object.keys(this.picked);
    if (keys.length) {
      const c = this.byKey(keys[0]);
      if (c) return String(c.trainerId || '');
    }
    return '';
  },

  // ── คลิกแถวเพื่อเลือก ─────────────────────────────────────
  // ไม่ไปยุ่งกับตัวกรอง แถวที่รวมกันไม่ได้แค่จางลง ยังเห็นอยู่ทั้งหน้า
  // ถ้ากรองออกไปเลย ของที่เหลือจะดูเหมือนหายไปโดยไม่มีอะไรบอกว่าทำไม
  toggleRow(key) {
    const c = this.byKey(key);
    if (!c) return;

    // กดแถวของครูคนอื่น = เริ่มชุดใหม่ เพราะรวมข้ามคนไม่ได้อยู่แล้ว
    const sc = this.scope();
    if (sc && String(c.trainerId || '') !== sc) this.picked = {};

    if (this.picked[key]) delete this.picked[key];
    else this.picked[key] = true;
    this.paintList();
  },

  // ── ตัวกรองผู้ฝึกสอน ──────────────────────────────────────
  // ใช้ช่องเลือกไม่ใช่ปุ่มเรียงกัน เพราะศูนย์ที่มีครูสิบกว่าคนปุ่มจะล้นหลายบรรทัด
  // ต้องเลือกคนก่อนถึงจะติ๊กเลือกคาบได้ เพราะการจ่ายหนึ่งครั้งเป็นของคนเดียว
  whoPicker() {
    const all = this.board.trainers || [];
    const due = this.classes();

    const n = {};
    ((this.board && this.board.classes) || []).forEach(c => {
      n[c.trainerId] = (n[c.trainerId] || 0) + 1;
    });

    return `
      <label class="whosel">
        <span class="whosel__k">ผู้ฝึกสอน</span>
        <select class="field__input" id="po_who">
          <option value="all"${this.who === 'all' ? ' selected' : ''}>
            ทุกคน (ค้าง ${due.length} คาบ)</option>
          ${all.map(t => `
            <option value="${UI.esc(t.id)}"${this.who === String(t.id) ? ' selected' : ''}>
              ${UI.esc(t.name)}${n[t.id] ? ' — ค้าง ' + n[t.id] + ' คาบ' : ''}
            </option>`).join('')}
        </select>
      </label>`;
  },

  // คาบที่หลังบ้านส่งมาคือคาบที่ยังไม่ได้จ่ายทั้งหมดอยู่แล้ว ไม่ตัดตามช่วงวัน
  // ที่นี่เหลือแค่กรองตามผู้ฝึกสอนที่เลือกไว้
  classes() {
    const all = (this.board && this.board.classes) || [];
    if (this.who === 'all') return all;
    return all.filter(c => String(c.trainerId) === String(this.who));
  },

  // รายการที่จ่ายแล้วในช่วงวันที่เลือก
  rounds() {
    const all = (this.board && this.board.payouts) || [];
    if (this.who === 'all') return all;
    return all.filter(r => String(r.trainerId) === String(this.who));
  },

  countOf(tab) {
    return tab === 'paid' ? this.rounds().length : this.classes().length;
  },

  // ── รายการ ────────────────────────────────────────────────
  paintList() {
    const box = document.getElementById('poList');
    if (!box) return;

    if (this.tab === 'paid') { this.paintRounds(box); this.paintBar(); return; }

    const q = this.query.trim().toLowerCase();
    const list = this.classes().filter(c => !q ||
      [c.trainerName, c.courseName, (c.children || []).join(' ')]
        .some(v => String(v || '').toLowerCase().indexOf(q) >= 0));

    if (!list.length) {
      box.innerHTML = UI.empty('ไม่มีคาบค้างจ่าย',
        'จ่ายครบทุกคาบแล้ว หรือยังไม่มีคาบที่บันทึกกิจกรรมเรียบร้อย');
      this.paintBar();
      return;
    }

    // ติ๊กเลือกได้เฉพาะตอนดูคาบค้างจ่ายของผู้สอนคนเดียว
    const canPick = !this.board.isTrainer && this.who !== 'all';

    // มุมมองทุกคน: จัดกลุ่มตามครูพร้อมปุ่มจ่ายของแต่ละคน
    //
    // เดิมตรงนี้เป็นข้อความตัวเล็กบอกว่า "เลือกผู้ฝึกสอนด้านบนก่อน"
    // ซึ่งบอกว่าต้องทำอะไร แต่ไม่ได้ทำให้ทำง่ายขึ้น และจางจนไม่มีใครอ่าน
    // ผลคือเปิดหน้ามาเห็นแต่ยอด แล้วเข้าใจว่าหน้านี้จ่ายเงินไม่ได้
    //
    // กฎที่ว่าหนึ่งรอบจ่ายให้ครูคนเดียวยังอยู่เหมือนเดิม
    // แต่ให้โครงหน้าเป็นตัวบอกแทนคำอธิบาย
    if (!canPick && !this.board.isTrainer) {
      this.paintByTrainer(box, list);
      this.paintBar();
      return;
    }

    box.innerHTML = (canPick ? `
      <div class="pickhead">
        <label class="pickall">
          <input type="checkbox" id="pickAll"
            ${list.every(c => this.picked[c.key]) ? 'checked' : ''}>
          <span>เลือกทั้งหมด ${list.length} คาบ</span>
        </label>
      </div>` : '')
      + '<div class="ptable">' + this.head() + list.map(c => this.classRow(c, canPick)).join('') + '</div>';

    this.bindRows(box);

    const all = box.querySelector('#pickAll');
    if (all) all.onclick = (e) => {
      e.stopPropagation();
      const on = all.checked;
      list.forEach(c => {
        if (on) Payouts.picked[c.key] = true;
        else delete Payouts.picked[c.key];
      });
      Payouts.paintList();
    };

    this.paintBar();
  },

  // ── แถบล่างบอกยอดที่เลือกไว้ ──────────────────────────────
  paintBar() {
    const bar = document.getElementById('poBar');
    if (!bar) return;

    const keys = Object.keys(this.picked);
    if (!keys.length || this.tab !== 'due') { bar.innerHTML = ''; return; }

    // นับจากของทั้งหมด ไม่ใช่จากที่กรองไว้ ไม่งั้นเลือกไว้แล้วไปพิมพ์ค้นหา
    // ยอดบนแถบจะลดลงเองทั้งที่ยังไม่ได้เอาอะไรออก
    const all    = (this.board && this.board.classes) || [];
    const chosen = all.filter(c => this.picked[c.key]);
    if (!chosen.length) { bar.innerHTML = ''; return; }

    const total = chosen.reduce((n, c) => n + Number(c.fee || 0), 0);
    const name  = chosen[0].trainerName || '';

    bar.innerHTML = `
      <div class="pickbar">
        <div class="pickbar__txt">
          <strong>${chosen.length} คาบ</strong> ของ${UI.esc(name)}
          <span class="pickbar__amt">${UI.money(total)} บาท</span>
        </div>
        <div class="pickbar__act">
          <button class="btn btn--ghost btn--sm" data-act="clear">ล้าง</button>
          <button class="btn btn--primary" data-act="open" data-busy="กำลังเปิด">จ่ายค่าสอน</button>
        </div>
      </div>`;

    // ล้างแล้วคืนตัวกรองด้วย ไม่ใช่แค่เอาที่ติ๊กออก
    // ตัวกรองถูกตั้งให้เองตอนกดปุ่มของคนนั้น มันจึงเป็นส่วนหนึ่งของสิ่งที่เลือกไว้
    // ล้างครึ่งเดียวแล้วเหลือมุมมองที่เห็นคนเดียว คือสภาพที่ไม่มีใครตั้งใจให้เป็น
    bar.querySelector('[data-act="clear"]').onclick = () => {
      Payouts.picked = {};
      Payouts.who = 'all';
      const body = document.getElementById('poBody');
      if (body) Payouts.paint(body); else Payouts.paintList();
    };
    bar.querySelector('[data-act="open"]').onclick = (e) =>
      UI.run(e.currentTarget, 'กำลังเปิด', () => Payouts.confirm(chosen, total, name));
  },

  // ยกเลิกแล้วคืนมุมมองเป็นทุกคน
  // ถ้าปล่อยให้ค้างอยู่ที่ครูคนเดิม คนจะเห็นคาบแค่ของคนเดียวแล้วนึกว่าของหาย
  // และไม่มีอะไรบอกว่าทำไมถึงเหลือเท่านี้ นอกจากช่องเลือกเล็ก ๆ ที่มุมบน
  cancel() {
    UI.closeSheet();
    this.who = 'all';
    this.picked = {};
    const body = document.getElementById('poBody');
    if (body) this.paint(body);
  },

  // ── จ่ายค่าสอน ────────────────────────────────────────────
  // คาบที่เลือกพับเก็บไว้ เพราะตรวจมาแล้วจากแถบล่างว่ากี่คาบกี่บาท
  // ฟอร์มที่ต้องกรอกจึงอยู่บนสุด ไม่ต้องเลื่อนผ่านรายการยาว ๆ ก่อน
  confirm(chosen, total, name) {
    UI.openSheet(`
      <div class="sheet__title">จ่ายค่าสอน</div>
      <p class="sheet__sub">${UI.esc(name)}</p>

      <div class="duebar duebar--due">
        <span class="duebar__k">ยอดที่จะจ่าย</span>
        <span class="duebar__v">${UI.money(total)}</span>
        <span class="duebar__u">${chosen.length} คาบ</span>
      </div>

      ${People.fselect('p_method', 'วิธีจ่าย',
        [['transfer', 'โอนเงิน'], ['cash', 'เงินสด']], 'transfer')}
      ${People.finput('p_ref', 'เลขอ้างอิง', '', 'เลขรายการจากสลิป')}
      ${People.finput('p_note', 'หมายเหตุ', '', 'เช่น ค่าสอนครึ่งเดือนแรก')}

      <details class="fold">
        <summary class="fold__sum">ดูคาบที่เลือกไว้ ${chosen.length} คาบ</summary>
        <div class="minilist">
          ${chosen.map(c => `
            <div class="minirow">
              <span class="minirow__d">${UI.esc(UI.thaiDate(c.date, 'short'))} ${UI.esc(c.startTime)}</span>
              <span class="minirow__t">${UI.esc(c.courseName)}
                <span class="minirow__n">เด็ก ${c.children.length} คน</span></span>
              <span class="minirow__m">${UI.money(c.fee)}</span>
            </div>`).join('')}
        </div>
      </details>

      <p class="fhint">
        บันทึกแล้วยอดจะถูกตรึงไว้ ถ้าแก้อัตราค่าสอนทีหลัง ยอดรายการนี้จะไม่เปลี่ยนตาม
        ถ้าจ่ายผิดให้ยกเลิกรายการ คาบจะกลับไปอยู่ในยอดค้างจ่าย
      </p>

      <div class="sheet__actions">
        <button class="btn btn--ghost" data-act="close">ยกเลิก</button>
        <button class="btn btn--primary" data-act="save" data-busy="กำลังบันทึก">บันทึกการจ่าย</button>
      </div>`);

    Income.syncRef('p_method', 'p_ref');

    People.bindSheet({
      close: () => Payouts.cancel(),
      save:  () => Payouts.create(chosen),
    });
  },

  async create(chosen) {
    // ส่งแถวของเด็กทุกคนในคาบที่เลือก หลังบ้านตรวจซ้ำทุกแถวอีกที
    const sessionIds = [];
    chosen.forEach(c => { (c.sessionIds || []).forEach(id => sessionIds.push(id)); });

    const res = await API.call('createPayout', {
      trainerId:  this.scope(),
      sessionIds: sessionIds,
      method:     People.val('p_method'),
      reference:  People.val('p_ref'),
      note:       People.val('p_note'),
    });
    if (!res.ok) { UI.toast(res.message, 'error'); return; }

    UI.closeSheet();
    this.picked = {};
    this.tab = 'paid';
    // จ่ายคนนี้จบแล้ว คืนมุมมองเป็นทุกคนเพื่อไปต่อกับคนถัดไป
    // ข้อความแจ้งผลบอกไปแล้วว่าจ่ายใครกี่คาบกี่บาท ไม่ต้องใช้ตัวกรองยืนยันซ้ำ
    this.who = 'all';
    await this.reload();
    UI.toast('จ่ายค่าสอนให้' + res.data.trainerName + ' แล้ว ' +
             res.data.classCount + ' คาบ ' + UI.money(res.data.amount) + ' บาท');
  },

  // ── รายการที่จ่ายแล้ว ─────────────────────────────────────
  paintRounds(box) {
    const rounds = this.rounds();

    if (!rounds.length) {
      box.innerHTML = UI.empty('ยังไม่มีการจ่ายในช่วงวันที่นี้',
        this.board.isTrainer
          ? 'เมื่อศูนย์จ่ายค่าสอนแล้ว รายการจะขึ้นที่นี่ ลองขยายช่วงวันที่ด้านบน'
          : 'เลือกผู้ฝึกสอนแล้วติ๊กคาบที่จะจ่าย จากแท็บค้างจ่าย');
      return;
    }

    box.innerHTML = '<div class="irows">' + rounds.map(r => `
      <button class="crow crow--done" data-payout="${UI.esc(r.id)}">
        <span class="crow__when">
          <b>${UI.esc(UI.thaiDate(r.paidAt || r.periodStart, 'short'))}</b>
          <small>${UI.esc(Money.methodOf(r.method))}</small>
        </span>
        <span class="crow__main">
          <b>${this.board.isTrainer ? 'ค่าสอน ' + r.classCount + ' คาบ'
            : UI.esc(r.trainerName) + ' · ' + r.classCount + ' คาบ'}</b>
          <small>${UI.esc(UI.thaiDate(r.periodStart, 'short'))}${
            r.periodStart === r.periodEnd ? ''
              : ' – ' + UI.esc(UI.thaiDate(r.periodEnd, 'short'))}${
            r.reference ? ' · อ้างอิง ' + UI.esc(r.reference) : ''}</small>
        </span>
        <span class="crow__fee">${UI.money(r.amount)}</span>
      </button>`).join('') + '</div>';

    box.querySelectorAll('[data-payout]').forEach(b => {
      b.onclick = () => Payouts.openRound(b.dataset.payout);
    });
  },

  // ── ประวัติการจ่ายของผู้สอนหนึ่งคน ────────────────────────
  // ดึงทุกช่วงเวลา ไม่ผูกกับช่วงวันที่ของแท็บจ่ายแล้ว เพราะคนกดอยากรู้ว่าเคยจ่ายอะไรไปบ้าง
  async openHistory(trainerId) {
    UI.openSheet(UI.loading());
    const res = await API.call('getFinanceBoard', { from: '2000-01-01', to: '2100-12-31' });
    if (!res.ok) { UI.closeSheet(); UI.toast(res.message, 'error'); return; }

    const list = (res.data.payouts || []).filter(x => String(x.trainerId) === String(trainerId));
    const open = (this.board.classes || []).filter(c => String(c.trainerId) === String(trainerId));
    const name = (list[0] && list[0].trainerName) || (open[0] && open[0].trainerName) || 'ผู้สอน';
    const paid = list.reduce((n, x) => n + Number(x.amount || 0), 0);
    const due  = open.reduce((n, c) => n + Number(c.fee || 0), 0);

    UI.fillSheet(`
      <div class="sheet__title">${UI.esc(name)}</div>
      <p class="sheet__sub">ค่าสอน</p>

      <div class="duebar${due > 0 ? ' duebar--due' : ''}">
        <span class="duebar__k">${due > 0 ? 'ค้างจ่าย' : 'ไม่มีคาบค้างจ่าย'}</span>
        <span class="duebar__v">${UI.money(due)}</span>
        <span class="duebar__u">จ่ายไปแล้ว ${UI.money(paid)} บาท · ${list.length} รอบ</span>
      </div>

      <div class="dsection">
        <h3 class="dsection__title">ประวัติการจ่าย ${list.length} รอบ</h3>
        ${list.length ? `<div class="minilist">
          ${list.map(x => `
            <div class="minirow" data-round="${UI.esc(x.id)}" style="cursor:pointer">
              <span class="minirow__d">${UI.esc(UI.thaiDate(x.paidAt || x.periodEnd, 'short'))}</span>
              <span class="minirow__t">${UI.esc(Money.methodOf(x.method))}
                <span class="minirow__n">${x.classCount} คาบ${
                  x.reference ? ' · ' + UI.esc(x.reference) : ''}</span></span>
              <span class="minirow__m">${UI.money(x.amount)}</span>
            </div>`).join('')}
        </div>` : '<p class="fhint">ยังไม่เคยจ่ายค่าสอนให้ผู้สอนคนนี้</p>'}
      </div>

      <div class="sheet__actions">
        <button class="btn btn--ghost" data-act="close">ปิด</button>
      </div>`);

    document.querySelectorAll('[data-round]').forEach(el => {
      el.onclick = () => Payouts.openRound(el.dataset.round);
    });
    People.bindSheet({ close: () => UI.closeSheet() });
  },

  // ── รายละเอียดรอบจ่าย ─────────────────────────────────────
  async openRound(id) {
    UI.openSheet(UI.loading());

    const res = await API.call('getPayoutDetail', { id });
    if (!res.ok) { UI.closeSheet(); UI.toast(res.message, 'error'); return; }

    const r     = res.data.payout;
    const list  = res.data.classes || [];
    const admin = !this.board.isTrainer;

    UI.fillSheet(`
      <div class="sheet__title">จ่ายค่าสอนแล้ว</div>
      <p class="sheet__sub">
        ${UI.esc(r.trainerName)} ·
        ${UI.esc(UI.thaiDate(r.periodStart))}${
        r.periodStart === r.periodEnd ? '' : ' ถึง ' + UI.esc(UI.thaiDate(r.periodEnd))}
      </p>

      <div class="duebar">
        <span class="duebar__k">จ่ายไปแล้ว</span>
        <span class="duebar__v">${UI.money(r.amount)}</span>
        <span class="duebar__u">${r.classCount} คาบ · ${UI.esc(Money.methodOf(r.method))}${
          r.paidAt ? ' · ' + UI.esc(UI.thaiDate(r.paidAt, 'short')) : ''}${
          r.reference ? ' · อ้างอิง ' + UI.esc(r.reference) : ''}</span>
      </div>

      ${r.note ? `<p class="fhint">หมายเหตุ ${UI.esc(r.note)}</p>` : ''}

      ${r.bank && (r.bank.no || r.bank.name) ? People.section('บัญชีรับเงิน', [
        ['ธนาคาร', r.bank.name],
        ['เลขบัญชี', r.bank.no],
        ['ชื่อบัญชี', r.bank.accName],
      ]) : (admin ? `<div class="notice notice--warn">
        ผู้สอนคนนี้ยังไม่ได้กรอกบัญชีรับค่าสอน เพิ่มได้ที่หน้าผู้ฝึกสอน
      </div>` : '')}

      <details class="fold">
        <summary class="fold__sum">ดูคาบในรอบนี้ ${list.length} คาบ</summary>
        <div class="minilist">
          ${list.map(c => `
            <div class="minirow">
              <span class="minirow__d">${UI.esc(UI.thaiDate(c.date, 'short'))}
                ${UI.esc(c.startTime)}</span>
              <span class="minirow__t">${UI.esc(c.courseName)}
                <span class="minirow__n">เด็ก ${c.children.length} คน</span></span>
              <span class="minirow__m">${UI.money(c.fee)}</span>
            </div>`).join('')}
        </div>
      </details>

      ${admin ? `
        <details class="fold">
          <summary class="fold__sum">แก้ไขรายละเอียดการจ่าย</summary>
          ${People.fselect('y_method', 'วิธีจ่าย',
            [['transfer', 'โอนเงิน'], ['cash', 'เงินสด']], r.method || 'transfer')}
          ${People.finput('y_ref', 'เลขอ้างอิง', r.reference, 'เลขรายการจากสลิป')}
          ${People.finput('y_note', 'หมายเหตุ', r.note, '')}
          <p class="fhint">แก้ได้เฉพาะรายละเอียด ถ้าจ่ายผิดคนหรือผิดคาบให้ยกเลิกรายการแล้วทำใหม่</p>
          <button class="btn btn--ghost btn--sm" data-act="pay"
            data-busy="กำลังบันทึก">บันทึกการแก้ไข</button>
        </details>` : ''}

      <div class="sheet__actions">
        ${admin ? `<button class="btn btn--ghost" data-act="cancel"
          data-busy="กำลังยกเลิก">ยกเลิกรายการ</button>` : ''}
        <button class="btn btn--primary" data-act="close">ปิด</button>
      </div>`);

    Income.syncRef('y_method', 'y_ref');

    People.bindSheet({
      close:  () => UI.closeSheet(),
      pay:    () => Payouts.saveEdit(id),
      cancel: () => Payouts.cancel(id, r),
    });
  },

  async saveEdit(id) {
    const res = await API.call('markPayoutPaid', {
      id,
      method:    People.val('y_method'),
      reference: People.val('y_ref'),
      note:      People.val('y_note'),
    });
    if (!res.ok) { UI.toast(res.message, 'error'); return; }

    UI.closeSheet();
    await this.reload();
    UI.toast('แก้ไขรายละเอียดแล้ว');
  },

  async cancel(id, r) {
    if (!confirm('ยกเลิกรายการจ่ายนี้ของ' + r.trainerName + '?\n' +
      r.classCount + ' คาบ ' + UI.money(r.amount) + ' บาท จะกลับไปอยู่ในยอดค้างจ่าย')) return;

    const res = await API.call('cancelPayout', { id });
    if (!res.ok) { UI.toast(res.message, 'error'); return; }

    UI.closeSheet();
    this.tab = 'due';
    await this.reload();
    UI.toast('ยกเลิกแล้ว คาบกลับไปอยู่ในยอดค้างจ่าย');
  },

  async reload() {
    API.clearCache('getFinanceBoard');
    await this.render(document.getElementById('page'));
  },
};

PAGES.payouts = (el) => Payouts.render(el);
