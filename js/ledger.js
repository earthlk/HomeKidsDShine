// ============================================================
// Homey Kids D Shine — ledger.js
// สรุปการเงิน — รายรับรายจ่ายของศูนย์
// ============================================================
//
// หน้าเดียวรวมเรื่องเงินทั้งหมดของศูนย์ แบ่งเป็นแท็บ
//   ภาพรวม  ตัวเลขสรุป + งานค้างที่ต้องทำต่อ
//   รายรับ  รายการที่รับเงินแล้ว (ทำงานที่หน้ารับเงิน)
//   รายจ่าย บันทึก แก้ แนบสลิป ยืนยันรายการประจำ (js/expenses.js)
//   ค้าง    ลูกหนี้ เงินรับล่วงหน้า (ภาพ ณ วันนี้)
//   บัญชี   ปิดเดือน กระทบยอดธนาคาร ยอดยกมา (ใช้ชุดเดียวกับตั้งค่า js/settings.js)
//   ภาษี    ยอดหัก ณ ที่จ่ายกับไฟล์ส่งออก
//   ตั้งค่า ตั้งค่าเรื่องเงินทั้งหมด (พร้อมเพย์ เงื่อนไขการจ้าง หมวดรายจ่าย ใบเสร็จ)
//
// ลูกหนี้และเงินรับล่วงหน้าเป็นภาพ ณ วันนี้ ไม่ขึ้นกับช่วงวันที่ที่เลือก
// หนี้ที่ค้างอยู่กับเงินที่รับมาล่วงหน้าคือของที่มีอยู่ตอนนี้ ไม่ใช่ของที่เกิดในช่วงนั้น
// ตัวกรองช่วงวันที่จึงโชว์เฉพาะแท็บที่ใช้ช่วงนั้นจริง
//
// ไม่มีการคำนวณภาษีของศูนย์ ตั้งใจไม่ใส่
// อัตราภาษีและสิทธิลดหย่อนเปลี่ยนตามปีและขึ้นกับรูปแบบกิจการ
// สิ่งที่หน้านี้ทำได้ดีกว่าคือรวมตัวเลขให้ถูกและส่งออกเป็นไฟล์
// ให้เอาไปยื่นเองหรือส่งต่อให้คนทำบัญชี
// ============================================================

const Ledger = {

  data: null,
  stat: null,        // ลูกหนี้ เงินรับล่วงหน้า ยอดยกมา: ภาพ ณ วันนี้ ได้มาครั้งเดียวตอนเปิดหน้า
  from: '',
  to:   '',
  view: 'overview',  // แท็บที่เปิดอยู่
  want: null,        // แท็บที่คนอื่นขอให้เปิดตอนเข้าหน้า (เช่นลิงก์เก่าไปหน้ารายจ่าย)
  alerts: null,      // งานค้าง อ่านแยกหลังหน้าขึ้นแล้ว ไม่ให้ขวางตัวเลข
  tax: null,
  mode: 'year',      // month | quarter | half | year | custom
  anchor: '',        // วันใดก็ได้ในช่วงที่ดูอยู่ ใช้หาว่าเดือน/ไตรมาส/ปีไหน
  seq: 0,            // เลขคำขอ ถ้ากดรัว ๆ ใช้เฉพาะคำตอบล่าสุด

  // ── ช่วงเวลา ──────────────────────────────────────────────
  // เดือน ไตรมาส ครึ่งปี ทั้งปี นับตามปฏิทิน (ไตรมาส 1 = ม.ค.–มี.ค.)
  // ช่วงที่ยังไม่จบ (มีวันนี้อยู่ข้างใน) นับถึงวันนี้ ไม่ดึงเดือนอนาคตที่ว่างมาแสดง
  MODES: [['month', 'เดือน'], ['quarter', 'ไตรมาส'], ['half', 'ครึ่งปี'],
          ['year', 'ทั้งปี'], ['custom', 'กำหนดเอง']],
  SPAN:  { month: 1, quarter: 3, half: 6, year: 12 },
  MONTHS_FULL: ['มกราคม','กุมภาพันธ์','มีนาคม','เมษายน','พฤษภาคม','มิถุนายน',
                'กรกฎาคม','สิงหาคม','กันยายน','ตุลาคม','พฤศจิกายน','ธันวาคม'],

  bounds(mode, anchor) {
    const y = Number(anchor.slice(0, 4)), m = Number(anchor.slice(5, 7));
    const n  = this.SPAN[mode];
    const sm = mode === 'month' ? m : mode === 'quarter' ? 3 * Math.floor((m - 1) / 3) + 1
             : mode === 'half' ? (m <= 6 ? 1 : 7) : 1;
    const em = sm + n - 1;
    const pad = v => String(v).padStart(2, '0');
    const end = `${y}-${pad(em)}-${pad(new Date(y, em, 0).getDate())}`;
    const t = UI.today();

    let label;
    if (mode === 'month')        label = this.MONTHS_FULL[sm - 1] + ' ' + (y + 543);
    else if (mode === 'quarter') label = 'ไตรมาส ' + ((sm - 1) / 3 + 1) + ' / ' + (y + 543);
    else if (mode === 'half')    label = (sm === 1 ? 'ครึ่งปีแรก ' : 'ครึ่งปีหลัง ') + (y + 543);
    else                         label = 'ปี ' + (y + 543);

    return { from: `${y}-${pad(sm)}-01`, to: end > t ? t : end, end, label };
  },

  // ขยับไปช่วงก่อน/ถัดไป คิดจากเลขเดือนตรง ๆ ไม่ผ่าน Date กันเดือนเลื่อน
  shift(anchor, dir) {
    const idx = Number(anchor.slice(0, 4)) * 12 + Number(anchor.slice(5, 7)) - 1
              + dir * this.SPAN[this.mode];
    return Math.floor(idx / 12) + '-' + String(idx % 12 + 1).padStart(2, '0') + '-01';
  },

  applyPeriod() {
    const b = this.bounds(this.mode, this.anchor);
    this.from = b.from;
    this.to   = b.to;
  },

  // ── แท็บ ──────────────────────────────────────────────────
  VIEWS: [['overview', 'ภาพรวม'], ['in', 'รายรับ'], ['out', 'รายจ่าย'], ['owed', 'ค้าง'],
          ['acct', 'บัญชี'], ['tax', 'ภาษี'], ['settings', 'ตั้งค่า']],

  // แท็บที่ผลขึ้นกับช่วงวันที่ แท็บอื่นเป็นภาพ ณ วันนี้หรือรายเดือน ไม่โชว์ตัวกรองให้เข้าใจผิด
  PERIOD_VIEWS: ['overview', 'in', 'out', 'tax'],

  // ── ทางเข้าหน้า ───────────────────────────────────────────
  // โครงหน้า (แท็บ + ตัวกรอง + เนื้อหา) วาดครั้งเดียว สลับแท็บหรือเปลี่ยนช่วงแล้วเปลี่ยนแค่เนื้อหา
  async render(el) {
    // ค่าตั้งต้นเป็นปีนี้ ไม่ใช่เดือนนี้
    // เพราะคนเปิดหน้าสรุปมักอยากเห็นภาพรวมยาว ไม่ใช่แค่เดือนที่กำลังเดิน
    if (!this.anchor) this.anchor = UI.today().slice(0, 7) + '-01';
    if (this.mode !== 'custom' || !this.from) this.applyPeriod();

    this.view = this.want || 'overview';
    this.want = null;
    this.stat = null; this.data = null; this.alerts = null; this.tax = null;
    Expenses.data = null;       // ข้อมูลรายจ่ายอ่านใหม่ทุกครั้งที่เข้าหน้า ไม่ใช้ของเก่าค้าง
    Settings.acct = null; Settings.exp = null; Settings.trainers = null;

    el.innerHTML = `
      <div class="fhub">
        <div class="fhub__head">
          <nav class="fhub__tabs" id="lgTabs" role="tablist" aria-label="หัวข้อการเงิน"></nav>
          <div class="fhub__tools">
            <div id="lgBar"></div>
            <button class="btn btn--primary btn--sm" id="lgNew">บันทึกรายจ่าย</button>
          </div>
        </div>
        <div id="lgBody"></div>
      </div>`;
    document.getElementById('lgNew').onclick = () => Expenses.openNew();

    this.loadAlerts();
    await this.show();
  },

  // ไปแท็บอื่นในหน้าเดียวกัน (ใช้จากปุ่มลัดในแท็บต่าง ๆ และจากตั้งค่า)
  go(view) {
    if (!document.getElementById('lgBody')) { this.want = view; return App.go('ledger'); }
    this.view = view;
    this.show();
  },

  // ล้างแคชแล้ววาดแท็บที่เปิดอยู่ใหม่ ใช้หลังมีการเขียนข้อมูล
  async refresh() {
    API.clearCache('getLedger');
    API.clearCache('getFinanceAlerts');
    API.clearCache('getFinanceTax');
    this.stat = null; this.data = null; this.tax = null;
    Settings.acct = null; Settings.exp = null;
    this.loadAlerts(true);
    await this.show();
  },

  // วาดแถบแท็บ แถบช่วงวันที่ และเนื้อหาของแท็บที่เลือก
  async show() {
    const seq = ++this.seq;
    this.paintTabs();
    this.paintBar();

    const box = document.getElementById('lgBody');
    if (!box) return;
    box.classList.remove('is-busy');
    box.removeAttribute('aria-busy');
    box.innerHTML = UI.loading('กำลังรวมยอด');
    await this.fill(box, seq);
  },

  // เติมเนื้อหาของแท็บ ตัวเลขช่วงวันที่ที่ใช้ร่วมกันหลายแท็บอ่านครั้งเดียว
  async fill(box, seq) {
    const v = this.view;

    if (v === 'acct' || v === 'settings') {
      // สองแท็บนี้ใช้เครื่องมือเดียวกับหน้าตั้งค่า ต่างกันแค่ชุดแท็บที่โชว์
      Settings.scope = v === 'acct' ? 'acct' : 'finance';
      box.innerHTML = '';
      await Settings.render(box);
      return;
    }

    if (v === 'tax') {
      const [lg, tx] = await Promise.all([this.loadLedger(), this.loadTax()]);
      if (seq !== this.seq) return;
      if (!lg.ok || !tx.ok) { this.fail(box, (lg.ok ? tx : lg).message); return; }
      this.paintTax(box);
      return;
    }

    const lg = await this.loadLedger();
    if (seq !== this.seq) return;
    if (!lg.ok) { this.fail(box, lg.message); return; }

    if (v === 'overview') this.paintOverview(box);
    else if (v === 'in')  this.paintIn(box);
    else if (v === 'out') { this.paintOutHead(box); await Expenses.mount(document.getElementById('lgOut'), { from: this.from, to: this.to }); }
    else if (v === 'owed') this.paintOwed(box);
    this.prefetch();
  },

  fail(box, msg) {
    box.innerHTML = `<div class="card"><div class="notice notice--error">${UI.esc(msg)}</div></div>`;
  },

  // อ่านตัวเลขช่วงวันที่ ครั้งแรกอ่านเต็ม (ได้ของ ณ วันนี้มาด้วย เก็บไว้) หลังจากนั้นอ่านเฉพาะส่วนของช่วง
  async loadLedger() {
    const full = !this.stat;
    const res = await API.cached('getLedger', full
      ? { from: this.from, to: this.to }
      : { from: this.from, to: this.to, light: true });
    if (!res.ok) return res;
    if (full) {
      this.stat = {
        receivable: res.data.receivable, deferred: res.data.deferred,
        opening: res.data.opening, center: res.data.center,
      };
    }
    this.data = Object.assign({}, this.stat, res.data);
    return res;
  },

  async loadTax() {
    const res = await API.cached('getFinanceTax', { from: this.from, to: this.to });
    if (res.ok) this.tax = res.data;
    return res;
  },

  // งานค้างอ่านแยก ไม่ขวางตัวเลข ขึ้นช้ากว่าก็ไม่เป็นไร พอมาถึงก็เติมลงกล่อง และใส่ตัวเลขบนแท็บ
  async loadAlerts(force) {
    if (this.alerts && !force) return;
    const res = await API.cached('getFinanceAlerts', {});
    if (!res.ok) { this.alerts = { error: res.message }; }
    else this.alerts = res.data;
    this.paintTabs();
    this.paintAlerts();
  },

  // เปลี่ยนช่วง: ของเดิมค้างไว้จางลงระหว่างรอ แล้วสลับเป็นตัวเลขใหม่ทีเดียว ไม่ล้างหน้า
  async change() {
    this.paintBar();
    const box = document.getElementById('lgBody');
    if (!box) return;

    // แท็บรายจ่ายอ่านทุกรายการมาแล้ว กรองช่วงในเครื่อง ไม่ต้องรอหลังบ้านอีก
    if (this.view === 'out' && Expenses.data) {
      Expenses.range = { from: this.from, to: this.to };
      const sec = document.getElementById('exBody');
      if (sec) Expenses.paint(sec);
    }

    box.classList.add('is-busy');
    box.setAttribute('aria-busy', 'true');
    const seq = ++this.seq;
    await this.fill(box, seq);
    if (seq === this.seq) { box.classList.remove('is-busy'); box.removeAttribute('aria-busy'); }
  },

  // โหลดช่วงก่อนหน้า/ถัดไปรอไว้เงียบ ๆ กดลูกศรแล้วขึ้นทันที
  prefetch() {
    if (this.mode === 'custom' || this.PERIOD_VIEWS.indexOf(this.view) < 0) return;
    clearTimeout(this._pf);
    this._pf = setTimeout(() => {
      [-1, 1].forEach(dir => {
        const a = this.shift(this.anchor, dir);
        const b = this.bounds(this.mode, a);
        if (b.from > UI.today()) return;
        API.cached('getLedger', { from: b.from, to: b.to, light: true });
      });
    }, 400);
  },

  // ── แถบแท็บ ───────────────────────────────────────────────
  // ตัวเลขบนแท็บมาจากงานค้างที่อ่านแยก ขึ้นเมื่อมีของให้ทำจริงเท่านั้น
  badge(id) {
    const a = this.alerts;
    if (!a || a.error) return 0;
    if (id === 'out')  return a.pendingRecurring.count + a.missingSlips;
    if (id === 'owed') return a.overdue.count;
    if (id === 'acct') return a.unclosedMonths.length + (a.unconfirmed ? 1 : 0);
    return 0;
  },

  paintTabs() {
    const nav = document.getElementById('lgTabs');
    if (!nav) return;
    nav.innerHTML = this.VIEWS.map(([id, label]) => {
      const n = this.badge(id);
      return `<button class="fhub__t${this.view === id ? ' is-on' : ''}" role="tab"
        aria-selected="${this.view === id}" data-view="${id}">${label}${
        n ? `<span class="fhub__n" title="มีงานค้าง">${n}</span>` : ''}</button>`;
    }).join('');
    nav.querySelectorAll('[data-view]').forEach(b => {
      b.onclick = () => { if (b.dataset.view !== Ledger.view) Ledger.go(b.dataset.view); };
    });
  },

  // ── แถบช่วงวันที่ ─────────────────────────────────────────
  paintBar() {
    const bar = document.getElementById('lgBar');
    if (!bar) return;
    if (this.PERIOD_VIEWS.indexOf(this.view) < 0) { bar.innerHTML = ''; return; }

    const custom = this.mode === 'custom';
    const b = custom ? null : this.bounds(this.mode, this.anchor);
    const atEnd = !custom && b.end >= UI.today();

    bar.innerHTML = `
      <div class="pbar">
        <div class="pseg" role="tablist" aria-label="ช่วงเวลา">
          ${this.MODES.map(([k, t]) => `
            <button class="pseg__b${this.mode === k ? ' is-on' : ''}" role="tab"
              aria-selected="${this.mode === k}" data-mode="${k}">${t}</button>`).join('')}
        </div>
        ${custom ? `
          <div class="pcustom">
            <input class="field__input" type="date" id="lg_from" value="${UI.esc(this.from)}"
              aria-label="ตั้งแต่วันที่">
            <span class="daterange__to">–</span>
            <input class="field__input" type="date" id="lg_to" value="${UI.esc(this.to)}"
              aria-label="ถึงวันที่">
          </div>` : `
          <div class="pstep">
            <button class="pstep__b" data-step="-1" aria-label="ช่วงก่อนหน้า">‹</button>
            <span class="pstep__t" aria-live="polite">${UI.esc(b.label)}</span>
            <button class="pstep__b" data-step="1" aria-label="ช่วงถัดไป"${atEnd ? ' disabled' : ''}>›</button>
          </div>`}
      </div>`;

    bar.querySelectorAll('[data-mode]').forEach(x => {
      x.onclick = () => {
        const next = x.dataset.mode;
        if (next === Ledger.mode) return;
        // จากกำหนดเองกลับมาเป็นช่วงสำเร็จรูป ใช้ช่วงที่ดูอยู่เป็นหลัก
        if (Ledger.mode === 'custom') Ledger.anchor = Ledger.to.slice(0, 7) + '-01';
        Ledger.mode = next;
        if (next !== 'custom') Ledger.applyPeriod();
        Ledger.change();
      };
    });
    bar.querySelectorAll('[data-step]').forEach(x => {
      x.onclick = () => {
        Ledger.anchor = Ledger.shift(Ledger.anchor, Number(x.dataset.step));
        Ledger.applyPeriod();
        Ledger.change();
      };
    });
    if (custom) {
      const read = () => {
        const f = People.val('lg_from'), t = People.val('lg_to');
        if (!f || !t) return;
        if (t < f) { UI.toast('วันสิ้นสุดต้องไม่ก่อนวันเริ่ม', 'error'); return; }
        if (f === Ledger.from && t === Ledger.to) return;
        Ledger.from = f; Ledger.to = t;
        Ledger.change();
      };
      bar.querySelector('#lg_from').onchange = read;
      bar.querySelector('#lg_to').onchange = read;
    }
  },

  paintOverview(box) {
    const d = this.data;

    box.innerHTML = `
      <div id="lgAlerts"></div>

      <div class="lstrip">
        <div class="lstrip__i">
          <span class="lstrip__k">รายรับ</span>
          <span class="lstrip__v lstrip__v--in">${UI.money(d.income.total)}</span>
          <span class="lstrip__n">${d.income.count} รายการ</span>
        </div>
        <div class="lstrip__i">
          <span class="lstrip__k">รายจ่าย</span>
          <span class="lstrip__v lstrip__v--out">${UI.money(d.expense.total)}</span>
          <span class="lstrip__n">ค่าสอน ${UI.money(d.expense.teach)} · อื่น ${UI.money(d.expense.other)}</span>
        </div>
        ${this.cashItem()}
        <div class="lstrip__i lstrip__i--alert">
          <span class="lstrip__k">เงินรับล่วงหน้า</span>
          <span class="lstrip__v">${UI.money(d.deferred.total)}</span>
          <span class="lstrip__n">ยังไม่ได้สอน ยังใช้ไม่ได้ · ณ วันนี้</span>
        </div>
      </div>

      ${this.monthTable()}

      <p class="fhint fhint--foot">
        ตัวเลขช่วงที่เลือกอยู่ด้านบนขวา ลูกหนี้กับเงินรับล่วงหน้าเป็นภาพ ณ วันนี้ ไม่เปลี่ยนตามช่วง
        รายการละเอียดอยู่ในแท็บรายรับ รายจ่าย และค้าง ไฟล์ส่งออกอยู่ในแท็บภาษี
      </p>`;

    this.bindGo(box);
    this.paintAlerts();
  },

  // ปุ่มลัดในแท็บ: ชื่อแท็บในหน้าเดียวกัน (data-view) หรือชื่อหน้าอื่น (data-go)
  bindGo(box) {
    box.querySelectorAll('[data-go]').forEach(b => { b.onclick = () => App.go(b.dataset.go); });
    box.querySelectorAll('[data-view]').forEach(b => { b.onclick = () => Ledger.go(b.dataset.view); });
  },

  // ── งานค้าง ───────────────────────────────────────────────
  // ไม่มีงานค้างก็บอกว่าเรียบร้อย ไม่ซ่อนกล่อง คนจะได้รู้ว่าระบบเช็กแล้ว ไม่ใช่ยังไม่โหลด
  paintAlerts() {
    const box = document.getElementById('lgAlerts');
    if (!box) return;
    const a = this.alerts;

    if (!a) { box.innerHTML = '<section class="panel alerts"><div class="panel__h">งานค้าง <span>กำลังตรวจ…</span></div></section>'; return; }
    if (a.error) { box.innerHTML = ''; return; }

    const items = [];
    if (a.pendingRecurring.count) items.push({ tone: 'warn', view: 'out',
      t: 'รายการประจำรอยืนยัน ' + a.pendingRecurring.count + ' รายการ',
      n: 'ค่าเช่า ค่าน้ำค่าไฟ ฯลฯ ยังไม่นับเป็นรายจ่ายจนกว่าจะยืนยัน', go: 'ไปยืนยัน' });
    if (a.missingSlips) items.push({ tone: 'warn', view: 'out',
      t: 'รายจ่ายยังไม่แนบสลิป ' + a.missingSlips + ' รายการ',
      n: 'ต้องแนบให้ครบก่อนปิดเดือน', go: 'ไปแนบสลิป' });
    if (a.unconfirmed) items.push({ tone: 'warn', view: 'acct',
      t: 'เงินโอนยังไม่ยืนยันว่าเข้าบัญชี ' + a.unconfirmed + ' รายการ',
      n: 'เปิดแอปธนาคารดูแล้วติ๊กยืนยันที่แท็บบัญชี', go: 'ไปกระทบยอด' });
    if (a.unclosedMonths.length) items.push({ tone: 'warn', view: 'acct',
      t: 'เดือนที่ยังไม่ปิด ' + a.unclosedMonths.length + ' เดือน',
      n: a.unclosedMonths.slice(0, 4).map(m => m.label).join(' · ') +
         (a.unclosedMonths.length > 4 ? ' และอีก ' + (a.unclosedMonths.length - 4) : ''), go: 'ไปปิดเดือน' });
    if (a.overdue.count) items.push({ tone: 'bad', view: 'owed',
      t: 'ลูกหนี้ค้างเกิน 60 วัน ' + a.overdue.count + ' ราย',
      n: 'รวม ' + UI.money(a.overdue.total) + ' บาท', go: 'ดูรายชื่อ' });

    box.innerHTML = `
      <section class="panel alerts">
        <div class="panel__h">งานค้าง <span>${items.length ? items.length + ' เรื่องที่รอทำ' : 'ไม่มีเรื่องค้าง'}</span></div>
        ${items.length ? items.map(i => `
          <div class="qrow">
            <span style="flex:1;min-width:0">${UI.esc(i.t)}<small>${UI.esc(i.n)}</small></span>
            <button class="irow__act irow__act--go" data-view="${i.view}">${i.go}</button>
          </div>`).join('') : `
          <div class="qrow"><span>เรียบร้อย ไม่มีรายการรอยืนยัน ไม่มีเดือนค้างปิด และไม่มีสลิปที่ขาด</span></div>`}
      </section>`;
    this.bindGo(box);
  },

  // เงินสดคงเหลือ: ใช้ยอดจริงตั้งแต่เริ่มใช้ระบบเมื่อตั้งวันเริ่มไว้แล้ว
  // ยังไม่ตั้ง = ไม่รู้เงินสดจริง จึงแสดงยอดคงเหลือของช่วงที่เลือกแทน และเรียกให้ตรงชื่อ
  // ไม่เรียกตัวเลขช่วงนั้นว่า "เงินสด" เพราะมันไม่รวมเงินที่มีอยู่ก่อนช่วงนั้น
  cashItem() {
    const d = this.data, o = d.opening;

    if (o.cashNow !== null && o.cashNow !== undefined) {
      return `
        <div class="lstrip__i lstrip__i--net">
          <span class="lstrip__k">เงินสดคงเหลือ</span>
          <span class="lstrip__v${o.cashNow < 0 ? ' lstrip__v--out' : ''}">${UI.money(o.cashNow)}</span>
          <span class="lstrip__n">ตั้งแต่เริ่มใช้ระบบ ${UI.esc(UI.thaiDate(o.start, 'short'))}</span>
        </div>`;
    }
    return `
      <div class="lstrip__i lstrip__i--net">
        <span class="lstrip__k">คงเหลือช่วงนี้</span>
        <span class="lstrip__v${d.net < 0 ? ' lstrip__v--out' : ''}">${UI.money(d.net)}</span>
        <span class="lstrip__n">ยังไม่ได้ตั้งวันเริ่มใช้ระบบ จึงยังไม่รู้เงินสดจริง</span>
      </div>`;
  },

  // ── ตารางรายเดือน + ลูกหนี้ ────────────────────────────────
  // ตารางจริง ไม่ใช่การ์ดเรียงกัน เพราะงานของหน้านี้คือเทียบเดือนต่อเดือน
  // ตัวเลขจึงต้องชิดขวาและอยู่ในคอลัมน์เดียวกันให้กวาดตาลงมาได้
  monthTable() {
    const months = this.data.months || [];
    if (!months.length) {
      return UI.empty('ยังไม่มีรายการในช่วงนี้',
        'ลองขยายช่วงวันที่ด้านบน หรือเริ่มบันทึกรับเงินกับจ่ายค่าสอนก่อน');
    }

    const d = this.data;
    const dash = n => n ? UI.money(n) : '–';

    return `
      <div class="two" style="margin-bottom:var(--sp-4)">
        <div class="ltable">
          <table class="ltable__t">
            <caption class="ltable__cap">รายรับรายจ่ายแยกรายเดือน</caption>
            <thead>
              <tr>
                <th scope="col">เดือน</th>
                <th scope="col" class="num">รายรับ</th>
                <th scope="col" class="num">ค่าสอน</th>
                <th scope="col" class="num">อื่น ๆ</th>
                <th scope="col" class="num">คงเหลือ</th>
              </tr>
            </thead>
            <tbody>
              ${this.monthRows(months).map(m => m.empty ? `
                <tr class="is-zero">
                  <th scope="row">${UI.esc(m.label)}</th>
                  <td class="num">–</td><td class="num">–</td><td class="num">–</td><td class="num">–</td>
                </tr>` : `
                <tr>
                  <th scope="row">${UI.esc(m.label)}</th>
                  <td class="num">${dash(m.income)}</td>
                  <td class="num">${dash(m.teach)}</td>
                  <td class="num">${dash(m.other)}</td>
                  <td class="num${m.net < 0 ? ' is-neg' : ''}">${UI.money(m.net)}</td>
                </tr>`).join('')}
            </tbody>
            <tfoot>
              <tr>
                <th scope="row">รวม</th>
                <td class="num">${UI.money(d.income.total)}</td>
                <td class="num">${UI.money(d.expense.teach)}</td>
                <td class="num">${UI.money(d.expense.other)}</td>
                <td class="num${d.net < 0 ? ' is-neg' : ''}">${UI.money(d.net)}</td>
              </tr>
            </tfoot>
          </table>
        </div>
        ${this.receivablePanel()}
      </div>

      <div class="two" style="margin-bottom:var(--sp-4)">
        ${this.categoryPanel()}
        ${this.deferredPanel()}
      </div>`;
  },

  // ชื่อเด็กสามคนแรกพร้อมยอด ที่เหลือบอกจำนวน ไม่ยัดทั้งหมดลงบรรทัดเดียว
  nameList(items, key, fmt) {
    if (!items.length) return 'ไม่มี';
    const head = items.slice(0, 3).map(i => UI.esc(i.childName) + ' ' + fmt(i)).join(' · ');
    return head + (items.length > 3 ? ' และอีก ' + (items.length - 3) : '');
  },

  receivablePanel() {
    const r = this.data.receivable;
    return `
      <section class="panel">
        <div class="panel__h">ลูกหนี้คงค้าง <span>ณ วันนี้ แยกตามอายุหนี้</span></div>
        ${r.buckets.map(b => `
          <div class="qrow"><span>${UI.esc(b.label)}
            <small>${this.nameList(b.items, 'due', i => UI.money(i.due))}</small></span>
            <span class="qrow__n qrow__n--${b.tone}">${b.total ? UI.money(b.total) : '–'}</span></div>`).join('')}
        <div class="qrow"><span><b>รวมลูกหนี้</b><small>${r.count} รายการ</small></span>
          <span class="qrow__n qrow__n--${r.total ? 'bad' : 'ok'}">${UI.money(r.total)}</span></div>
        ${r.count ? `<div style="padding:var(--sp-2) var(--sp-4) var(--sp-3)">
          <button class="btn btn--ghost btn--sm" data-go="income">ไปหน้ารับเงิน</button></div>` : ''}
      </section>`;
  },

  categoryPanel() {
    const d = this.data;
    const list = d.byCategory || [];
    return `
      <section class="panel">
        <div class="panel__h">รายจ่ายแยกหมวด <span>${d.expense.otherCount
          ? 'ในช่วงที่เลือก' : 'ตอนนี้มีแต่ค่าสอน'}</span></div>
        ${list.length ? list.map(c => `
          <div class="qrow"><span>${UI.esc(c.name)}
            <small>${c.id === 'teach'
              ? 'จ่ายให้ผู้ฝึกสอน ' + c.count + ' รอบ' : c.count + ' รายการ'}</small></span>
            <span class="qrow__n qrow__n--${c.id === 'teach' ? 'ok' : 'warn'}">${UI.money(c.total)}</span></div>`).join('')
          : '<div class="qrow"><span>ยังไม่มีรายจ่ายในช่วงนี้</span></div>'}
        <div class="qrow"><span><b>รวมรายจ่าย</b></span>
          <span class="qrow__n qrow__n--${d.expense.total ? 'bad' : 'ok'}">${UI.money(d.expense.total)}</span></div>
        ${d.expense.otherCount ? '' : `<div style="padding:var(--sp-2) var(--sp-4) var(--sp-3)">
          <button class="btn btn--ghost btn--sm" data-go="expense">บันทึกรายจ่ายอื่น</button></div>`}
      </section>`;
  },

  deferredPanel() {
    const f = this.data.deferred;
    return `
      <section class="panel">
        <div class="panel__h">เงินรับล่วงหน้า <span>รับมาแล้วแต่ยังไม่ได้สอน · ณ วันนี้</span></div>
        ${f.items.length ? f.items.slice(0, 6).map(i => `
          <div class="qrow"><span>${UI.esc(i.childName)}
            <small>${UI.esc(i.courseName)} · ${i.full ? 'จ่ายครบ' : 'จ่ายบางส่วน'} สอนไป ${i.done} จาก ${i.plan} คาบ</small></span>
            <span class="qrow__n qrow__n--warn">${UI.money(i.amount)}</span></div>`).join('')
          : '<div class="qrow"><span>ไม่มีเงินรับล่วงหน้าที่ค้างอยู่</span></div>'}
        ${f.items.length > 6 ? `<div class="qrow"><span>และอีก ${f.items.length - 6} รายการ</span></div>` : ''}
        <div class="qrow"><span><b>รวมภาระค่าสอนคงค้าง</b>
          <small>ถ้าเลิกกิจการวันนี้ ต้องคืนหรือสอนให้ครบ</small></span>
          <span class="qrow__n qrow__n--${f.total ? 'bad' : 'ok'}">${UI.money(f.total)}</span></div>
        ${f.closed.count ? `<div style="padding:var(--sp-2) var(--sp-4) var(--sp-3)">
          <p class="fhint">ไม่รวม ${f.closed.count} รายการที่ปิดไปกลางคัน (${UI.money(f.closed.total)} บาท)
            ผู้ดูแลต้องตัดสินใจเองว่าคืนหรือไม่</p></div>` : ''}
      </section>`;
  },

  // เดือนที่ไม่มีรายการเลยและอยู่ติดกัน ยุบเป็นแถวเดียว
  // ดูทั้งปีแล้วมีแถวขีดกลางแปดแถวเรียงกันก่อนถึงตัวเลขจริง ตาต้องข้ามไปเอง
  // แต่จะตัดทิ้งเลยก็ไม่ได้ เพราะช่วงเวลาต้องครบตามที่เลือกไว้
  monthRows(months) {
    const out = [];
    months.forEach(m => {
      const blank = !m.income && !m.expense;
      const last  = out[out.length - 1];

      if (blank && last && last.empty) {
        last.to = m.ym;
        last.label = Money.thaiMonth(last.from) === Money.thaiMonth(last.to)
          ? Money.thaiMonth(last.from)
          : Money.thaiMonth(last.from) + ' – ' + Money.thaiMonth(last.to);
        return;
      }
      if (blank) {
        out.push({ empty: true, from: m.ym, to: m.ym, label: Money.thaiMonth(m.ym) });
        return;
      }
      out.push({ empty: false, label: Money.thaiMonth(m.ym),
                 income: m.income, expense: m.expense, net: m.net });
    });
    return out;
  },

  // ── รายการแต่ละรายการ ─────────────────────────────────────
  // ── แท็บรายรับ ────────────────────────────────────────────
  paintIn(box) {
    const d = this.data;
    box.innerHTML = `
      <div class="lstrip lstrip--two">
        <div class="lstrip__i">
          <span class="lstrip__k">รายรับในช่วงนี้</span>
          <span class="lstrip__v lstrip__v--in">${UI.money(d.income.total)}</span>
          <span class="lstrip__n">${d.income.count} รายการ</span>
        </div>
        <div class="lstrip__i">
          <span class="lstrip__k">ยังค้างชำระ ณ วันนี้</span>
          <span class="lstrip__v${d.receivable.total ? ' lstrip__v--warn' : ''}">${UI.money(d.receivable.total)}</span>
          <span class="lstrip__n">${d.receivable.count} รายการ · ดูที่แท็บค้าง</span>
        </div>
      </div>
      <div class="ftools ftools--tight">
        <p class="fhint" style="margin:0">รายการที่รับแล้ว แก้หรือรับเพิ่มทำที่หน้ารับเงิน</p>
        <div class="ftools__right">
          <button class="btn btn--ghost btn--sm" data-go="income">ไปหน้ารับเงิน</button>
        </div>
      </div>
      <div id="lgList"></div>`;
    this.bindGo(box);
    this.paintList(true);
  },

  paintList(income) {
    const box = document.getElementById('lgList');
    if (!box) return;
    const rows = this.data.inRows;

    if (!rows.length) {
      box.innerHTML = UI.empty('ยังไม่มีการรับเงินในช่วงนี้', 'ลองเลือกช่วงวันที่อื่นที่มุมขวาบน');
      return;
    }

    box.innerHTML = '<div class="irows">' + rows.map(r => `
      <div class="crow crow--flat">
        <span class="crow__when">
          <b>${UI.esc(UI.thaiDate(r.date, 'short'))}</b>
          <small>${UI.esc(Money.methodOf(r.method))}</small>
        </span>
        <span class="crow__main">
          <b>${UI.esc(r.who || '—')}</b>
          <small>${UI.esc(r.what)}${r.childName ? ' · ' + UI.esc(r.childName) : ''}${
            r.reference ? ' · อ้างอิง ' + UI.esc(r.reference) : ''}${
            r.note ? ' · ' + UI.esc(r.note) : ''}</small>
        </span>
        <span class="crow__fee crow__fee--in">+${UI.money(r.amount)}</span>
      </div>`).join('') + '</div>';
  },

  // ── แท็บรายจ่าย ───────────────────────────────────────────
  // เนื้อหาจริงมาจาก js/expenses.js ที่นี่แค่ทำที่ให้ และบอกเรื่องค่าสอนที่อยู่คนละหน้า
  paintOutHead(box) {
    const d = this.data;
    box.innerHTML = `
      ${d.expense.teach ? `
        <div class="notice notice--info" style="margin-bottom:var(--sp-3)">
          ค่าสอนที่จ่ายแล้วในช่วงนี้ ${UI.money(d.expense.teach)} บาท
          ไม่ได้อยู่ในรายการข้างล่าง ระบบนับให้เองจากหน้าจ่ายค่าสอน
          <button class="btn btn--ghost btn--sm" data-go="payouts" style="margin-left:var(--sp-2)">ไปหน้าจ่ายค่าสอน</button>
        </div>` : ''}
      <div id="lgOut"></div>`;
    this.bindGo(box);
  },

  // ── แท็บค้าง ──────────────────────────────────────────────
  paintOwed(box) {
    const r = this.data.receivable, f = this.data.deferred;
    box.innerHTML = `
      <div class="lstrip lstrip--two">
        <div class="lstrip__i">
          <span class="lstrip__k">ลูกหนี้คงค้าง</span>
          <span class="lstrip__v${r.total ? ' lstrip__v--out' : ''}">${UI.money(r.total)}</span>
          <span class="lstrip__n">${r.count} รายการ · ณ ${UI.esc(UI.thaiDate(r.asOf, 'short'))}</span>
        </div>
        <div class="lstrip__i">
          <span class="lstrip__k">เงินรับล่วงหน้า</span>
          <span class="lstrip__v">${UI.money(f.total)}</span>
          <span class="lstrip__n">${f.count} รายการ · ยังไม่ได้สอน</span>
        </div>
      </div>

      <div class="two" style="margin-bottom:var(--sp-4)">
        <section class="panel">
          <div class="panel__h">ลูกหนี้ แยกตามอายุหนี้ <span>นับจากวันจ่ายครั้งล่าสุด หรือวันเริ่มเรียน</span></div>
          ${r.buckets.map(b => `
            <div class="qrow qrow--head"><span><b>${UI.esc(b.label)}</b>
              <small>${b.items.length ? b.items.length + ' ราย' : 'ไม่มี'}</small></span>
              <span class="qrow__n qrow__n--${b.tone}">${b.total ? UI.money(b.total) : '–'}</span></div>
            ${b.items.map(i => `
              <div class="qrow qrow--sub"><span>${UI.esc(i.childName)}<small>ค้างมา ${i.days} วัน</small></span>
                <span class="qrow__n">${UI.money(i.due)}</span></div>`).join('')}`).join('')}
          ${r.count ? `<div style="padding:var(--sp-2) var(--sp-4) var(--sp-3)">
            <button class="btn btn--ghost btn--sm" data-go="income">ไปหน้ารับเงิน</button></div>` : ''}
        </section>

        <section class="panel">
          <div class="panel__h">เงินรับล่วงหน้า <span>รับมาแล้วแต่ยังไม่ได้สอน</span></div>
          ${f.items.length ? f.items.map(i => `
            <div class="qrow"><span>${UI.esc(i.childName)}
              <small>${UI.esc(i.courseName)} · ${i.full ? 'จ่ายครบ' : 'จ่ายบางส่วน'} สอนไป ${i.done} จาก ${i.plan} คาบ</small></span>
              <span class="qrow__n qrow__n--warn">${UI.money(i.amount)}</span></div>`).join('')
            : '<div class="qrow"><span>ไม่มีเงินรับล่วงหน้าที่ค้างอยู่</span></div>'}
          <div class="qrow"><span><b>รวมภาระค่าสอนคงค้าง</b>
            <small>ถ้าเลิกกิจการวันนี้ ต้องคืนหรือสอนให้ครบ</small></span>
            <span class="qrow__n qrow__n--${f.total ? 'bad' : 'ok'}">${UI.money(f.total)}</span></div>
          ${f.closed.count ? `<div style="padding:var(--sp-2) var(--sp-4) var(--sp-3)">
            <p class="fhint">ไม่รวม ${f.closed.count} รายการที่ปิดไปกลางคัน (${UI.money(f.closed.total)} บาท)
              ผู้ดูแลต้องตัดสินใจเองว่าคืนหรือไม่</p></div>` : ''}
        </section>
      </div>
      <p class="fhint fhint--foot">สองกล่องนี้เป็นภาพ ณ วันนี้ ไม่ขึ้นกับช่วงวันที่ จึงไม่มีตัวกรองช่วงในแท็บนี้</p>`;
    this.bindGo(box);
  },

  // ── แท็บภาษีและส่งออก ─────────────────────────────────────
  paintTax(box) {
    const t = this.tax;
    box.innerHTML = `
      <div class="lstrip lstrip--three">
        <div class="lstrip__i">
          <span class="lstrip__k">ภาษีหัก ณ ที่จ่ายในช่วงนี้</span>
          <span class="lstrip__v">${UI.money(t.total)}</span>
          <span class="lstrip__n">${t.count} รายการ · ผู้รับ ${t.byPayee.length} ราย</span>
        </div>
        <div class="lstrip__i">
          <span class="lstrip__k">ยอดก่อนหักที่เกี่ยวข้อง</span>
          <span class="lstrip__v">${UI.money(t.base)}</span>
          <span class="lstrip__n">ฐานที่ใช้คิดภาษี</span>
        </div>
        <div class="lstrip__i">
          <span class="lstrip__k">อัตราที่ตั้งไว้กับค่าสอน</span>
          <span class="lstrip__v">${t.rate ? t.rate + '%' : 'ไม่หัก'}</span>
          <span class="lstrip__n">${t.vat ? 'จดทะเบียนภาษีมูลค่าเพิ่ม' : 'ไม่ได้จด VAT'}</span>
        </div>
      </div>

      <div class="two" style="margin-bottom:var(--sp-4)">
        <section class="panel">
          <div class="panel__h">แยกตามผู้รับเงิน <span>เอาไปทำใบรับรองหัก ณ ที่จ่าย</span></div>
          ${t.byPayee.length ? t.byPayee.map(x => `
            <div class="qrow"><span>${UI.esc(x.who)}
              <small>${x.count} ครั้ง · ก่อนหัก ${UI.money(x.base)}</small></span>
              <span class="qrow__n qrow__n--warn">${UI.money(x.withheld)}</span></div>`).join('')
            : '<div class="qrow"><span>ยังไม่มีรายการหัก ณ ที่จ่ายในช่วงนี้</span></div>'}
          <div class="qrow"><span><b>รวมที่หักไว้</b></span>
            <span class="qrow__n qrow__n--${t.total ? 'bad' : 'ok'}">${UI.money(t.total)}</span></div>
        </section>

        <section class="panel">
          <div class="panel__h">ส่งออกไฟล์ <span>CSV เปิดด้วย Excel ได้</span></div>
          <div class="qrow"><span>รายการหัก ณ ที่จ่าย<small>วันที่ ผู้รับ ยอดก่อนหัก อัตรา ยอดที่หัก ยอดที่จ่ายจริง</small></span>
            <button class="btn btn--ghost btn--sm" data-act="csvTax">ส่งออก</button></div>
          <div class="qrow"><span>รายรับและรายจ่ายทั้งหมด<small>ทุกรายการในช่วงที่เลือก เรียงตามวันที่</small></span>
            <button class="btn btn--ghost btn--sm" data-act="csvAll">ส่งออก</button></div>
          <div class="qrow"><span>สรุปรายเดือน<small>รายรับ ค่าสอน รายจ่ายอื่น คงเหลือ</small></span>
            <button class="btn btn--ghost btn--sm" data-act="csvMonth">ส่งออก</button></div>
          <div style="padding:var(--sp-2) var(--sp-4) var(--sp-3)">
            <p class="fhint">ระบบไม่คิดภาษีของศูนย์ให้ เพราะอัตราและสิทธิลดหย่อนเปลี่ยนทุกปีและขึ้นกับรูปแบบกิจการ
              ยอดหัก ณ ที่จ่ายด้านซ้ายคือยอดที่หักไว้จริงตอนจ่าย ตั้งอัตราได้ที่แท็บตั้งค่า > เงื่อนไขการจ้างผู้สอน</p>
          </div>
        </section>
      </div>

      ${t.rows.length ? `
      <div class="ftools ftools--tight"><p class="fhint" style="margin:0">รายการที่หักไว้ทีละรายการ</p></div>
      <div class="irows">${t.rows.map(r => `
        <div class="crow crow--flat">
          <span class="crow__when"><b>${UI.esc(UI.thaiDate(r.date, 'short'))}</b>
            <small>${r.source === 'teach' ? 'ค่าสอน' : 'รายจ่าย'}</small></span>
          <span class="crow__main"><b>${UI.esc(r.who || '—')}</b>
            <small>${UI.esc(r.what)} · ก่อนหัก ${UI.money(r.base)}${r.pct ? ' · หัก ' + r.pct + '%' : ''}</small></span>
          <span class="crow__fee crow__fee--out">${UI.money(r.withheld)}</span>
        </div>`).join('')}</div>` : ''}`;

    box.querySelector('[data-act="csvTax"]').onclick   = () => Ledger.exportTax();
    box.querySelector('[data-act="csvAll"]').onclick   = () => Ledger.exportAll();
    box.querySelector('[data-act="csvMonth"]').onclick = () => Ledger.exportMonths();
  },

  exportTax() {
    const t = this.tax;
    const rows = [['วันที่', 'ประเภท', 'ผู้รับเงิน', 'รายการ', 'ยอดก่อนหัก', 'อัตรา %', 'ภาษีที่หัก', 'จ่ายจริง', 'เลขอ้างอิง']];
    t.rows.slice().sort((a, b) => String(a.date).localeCompare(String(b.date))).forEach(r => {
      rows.push([r.date, r.source === 'teach' ? 'ค่าสอน' : 'รายจ่าย', r.who, r.what,
        r.base, r.pct, r.withheld, r.net, r.reference]);
    });
    rows.push([]);
    rows.push(['รวม', '', '', '', t.base, '', t.total]);
    Money.download(this.fileName('หัก-ณ-ที่จ่าย'), rows);
  },

  // ── ส่งออกไฟล์ ────────────────────────────────────────────
  // ทำในเครื่องทั้งหมด ข้อมูลการเงินไม่ได้ถูกส่งออกไปที่ไหน
  exportAll() {
    const d = this.data;

    const rows = [[
      'วันที่', 'ประเภท', 'หมวด', 'คู่กรณี', 'รายการ',
      'รายรับ', 'รายจ่าย', 'วิธี', 'เลขอ้างอิง', 'หมายเหตุ',
    ]];

    // เรียงตามวันที่จากเก่าไปใหม่ เพราะสมุดบัญชีอ่านจากบนลงล่างตามเวลา
    const all = d.inRows.map(r => ({ r: r, income: true }))
      .concat(d.outRows.map(r => ({ r: r, income: false })))
      .sort((a, b) => String(a.r.date).localeCompare(String(b.r.date)));

    all.forEach(x => {
      const r = x.r;
      rows.push([
        r.date,
        x.income ? 'รายรับ' : 'รายจ่าย',
        x.income ? 'ค่าคอร์ส' : (r.category || 'ค่าสอน'),
        r.who,
        x.income && r.childName ? r.what + ' (' + r.childName + ')' : r.what,
        x.income ? r.amount : '',
        x.income ? '' : r.amount,
        Money.methodOf(r.method),
        r.reference,
        r.note,
      ]);
    });

    rows.push([]);
    rows.push(['รวมรายรับ', '', '', '', '', d.income.total]);
    rows.push(['รวมรายจ่าย', '', '', '', '', '', d.expense.total]);
    rows.push(['คงเหลือ', '', '', '', '', d.net]);

    Money.download(this.fileName('รายการ'), rows);
    UI.toast('ส่งออก ' + all.length + ' รายการแล้ว');
  },

  exportMonths() {
    const d = this.data;
    const rows = [['เดือน', 'รายรับ', 'ค่าสอน', 'รายจ่ายอื่น', 'รวมรายจ่าย', 'คงเหลือ']];

    (d.months || []).forEach(m => {
      rows.push([m.ym, m.income, m.teach, m.other, m.expense, m.net]);
    });
    rows.push(['รวม', d.income.total, d.expense.teach, d.expense.other, d.expense.total, d.net]);

    Money.download(this.fileName('รายเดือน'), rows);
    UI.toast('ส่งออกสรุปรายเดือนแล้ว');
  },

  fileName(kind) {
    return 'สรุปการเงิน-' + kind + '-' + this.from + '-ถึง-' + this.to + '.csv';
  },

  async reload() {
    API.clearCache('getLedger');
    await this.render(document.getElementById('page'));
  },
};

PAGES.ledger = (el) => Ledger.render(el);
