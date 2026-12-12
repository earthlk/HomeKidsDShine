// ============================================================
// Homey Kids D Shine — attendance.js
// เช็กชื่อและคาบชดเชย
// ============================================================
//
// สองงานที่ต่างกันอยู่ในหน้าเดียว เพราะงานหนึ่งป้อนอีกงานหนึ่ง
//   ค้างเช็ก   คาบที่ผ่านวันไปแล้วแต่ยังไม่มีใครบอกว่าเด็กมาหรือไม่มา
//   รอตัดสิน   เช็กแล้วว่าขาด ผู้ดูแลระบบต้องเลือกว่าจะทำยังไงกับคาบนั้น
//
// การเช็กชื่อกดครั้งเดียวจบต่อเด็กหนึ่งคน ปุ่มสามปุ่มอยู่บนแถวเลย
// ไม่เปิดกล่อง ไม่ต้องกดยืนยัน เพราะงานนี้ทำวันละหลายสิบครั้ง
// กดผิดกดใหม่ได้ทันที ค่าล่าสุดทับของเดิม
//
// ส่วนการตัดสินคาบที่ขาดเปิดกล่อง เพราะมีผลต่อจำนวนคาบที่ผู้ปกครองจ่ายเงินมา
// และต้องเลือกจากสามทางที่ให้ผลต่างกัน ไม่ใช่งานที่ควรกดพลาดได้
//
// ผู้ฝึกสอนเห็นสองแท็บ ผู้ดูแลระบบเห็นสามแท็บ
// เพราะผู้ฝึกสอนกดอะไรไม่ได้เลยทั้งในรอตัดสินและตัดสินแล้ว
// สองแท็บที่กดไม่ได้เรียงกันคือ noise สำหรับคนที่เข้าหน้านี้วันละหลายรอบ
// จึงยุบเป็นแท็บประวัติอันเดียว ส่วนจำนวนที่รอตัดสินยังเห็นได้ที่แถบบนสุด
// ============================================================

const Attend = {

  board: null,
  tab:   'unchecked',   // unchecked = ค้างเช็ก | pending = รอตัดสิน
  draft: {},            // ค่าที่เลือกไว้แต่ยังไม่ได้บันทึก {id: present|late|absent}
  query: '',            // decided = ตัดสินแล้ว | history = รวมสองอันหลัง (ผู้ฝึกสอน)

  MARK: {
    present: 'มา',
    late:    'สาย',
    absent:  'ขาด',
  },

  RESULT: {
    credited:    'คืนคาบให้',
    rescheduled: 'นัดชดเชยแล้ว',
    charged:     'ตัดคาบ',
  },

  // ── ทางเข้าหน้า ───────────────────────────────────────────
  async render(el) {
    el.innerHTML = `<div id="atBody">${UI.loading('กำลังรวมรายการ')}</div>`;
    const box = document.getElementById('atBody');

    const res = await API.cached('getAttendanceBoard');
    if (!res.ok) {
      box.innerHTML = `<div class="card"><div class="notice notice--error">${UI.esc(res.message)}</div></div>`;
      return;
    }

    this.board = res.data;

    if (this.board.noProfile) {
      box.innerHTML = UI.empty('ยังไม่ผูกข้อมูลผู้ฝึกสอน',
        'บัญชีนี้ยังไม่ได้ผูกกับข้อมูลผู้ฝึกสอน จึงยังไม่มีคาบของตัวเอง แจ้งผู้ดูแลศูนย์ให้ผูกให้');
      return;
    }

    this.paint(box);
  },

  paint(box) {
    const b = this.board;

    box.innerHTML = `
      <div class="lstrip">
        <div class="lstrip__i">
          <span class="lstrip__k">วันนี้</span>
          <span class="lstrip__v">${(b.todayRows || []).length}</span>
          <span class="lstrip__n">คาบที่ยังไม่ได้เช็ก</span>
        </div>
        <div class="lstrip__i${b.unchecked.length ? ' lstrip__i--alert' : ''}">
          <span class="lstrip__k">ค้างมาจากวันก่อน</span>
          <span class="lstrip__v">${b.unchecked.length}</span>
          <span class="lstrip__n">ผ่านวันไปแล้วยังไม่เช็ก</span>
        </div>
        <div class="lstrip__i">
          <span class="lstrip__k">รอตัดสิน</span>
          <span class="lstrip__v${b.pending.length ? ' lstrip__v--warn' : ''}">${b.pending.length}</span>
          <span class="lstrip__n">${b.isTrainer ? 'รอผู้ดูแลระบบ' : 'ขาดแล้วยังไม่ตัดสิน'}</span>
        </div>
      </div>

      <div class="ftools">
        <div class="chipbar chipbar--tabs">
          ${this.tabs().map(([v, label]) => `<button class="chipbtn${this.tab === v ? ' is-on' : ''}"
              data-atab="${v}">${label}
              <span class="chipbtn__n">${this.listOf(v).length}</span></button>`).join('')}
        </div>
        ${b.isTrainer ? '' : `
          <div class="ftools__right">
            <input class="field__input ftools__q" id="at_q" type="search"
              placeholder="ค้นหาเด็ก คอร์ส ผู้สอน" value="${UI.esc(this.query)}">
          </div>`}
      </div>

      <div class="attgrid">
        <div class="attmain">
          <div id="atList"></div>
        </div>
        <aside class="attside" id="atSide"></aside>
      </div>`;

    if (!b.isTrainer) {
      UI.suggest(box.querySelector('#at_q'), () => {
        const b = Attend.board || {};
        return ['todayRows', 'todayDone', 'unchecked', 'pending', 'decided']
          .reduce((a, k) => a.concat(b[k] || []), [])
          .reduce((a, r) => a.concat([r.childName, r.childFull, r.courseName, r.trainerName]), []);
      });
      box.querySelector('#at_q').addEventListener('input', e => {
        Attend.query = e.target.value;
        Attend.paintList();
      });
    }

    box.querySelectorAll('[data-atab]').forEach(btn => {
      btn.onclick = () => {
        Attend.tab = btn.dataset.atab;
        box.querySelectorAll('[data-atab]').forEach(x =>
          x.classList.toggle('is-on', x.dataset.atab === Attend.tab));
        Attend.paintList();
      };
    });

    this.paintList();
  },

  tabs() {
    return this.board.isTrainer
      ? [['unchecked', 'ค้างเช็ก'], ['history', 'ประวัติ']]
      : [['unchecked', 'ค้างเช็ก'], ['pending', 'รอตัดสิน'], ['decided', 'ตัดสินแล้ว']];
  },

  // ประวัติของผู้ฝึกสอน = รอตัดสิน + ตัดสินแล้ว เรียงวันใหม่ขึ้นก่อน
  listOf(tab) {
    if (!this.board) return [];
    // แท็บค้างเช็กรวมของวันนี้กับของที่ค้างมาก่อนหน้าไว้ด้วยกัน
    // แต่ตอนแสดงผลจะคั่นหัวข้อให้เห็นว่าอันไหนเป็นอันไหน
    if (tab === 'unchecked') {
      return (this.board.todayRows || []).concat(this.board.unchecked || []);
    }
    if (tab !== 'history') return this.board[tab] || [];
    return (this.board.pending || []).concat(this.board.decided || [])
      .slice().sort((a, b) => String(b.date).localeCompare(String(a.date)));
  },

  rows() {
    const list = this.listOf(this.tab);
    const q = this.query.trim().toLowerCase();
    if (!q) return list;
    return list.filter(r => [r.childName, r.childFull, r.courseName, r.trainerName]
      .some(v => String(v || '').toLowerCase().indexOf(q) >= 0));
  },

  find(id) {
    const all = (this.board.todayRows || []).concat(this.board.todayDone || [])
      .concat(this.board.unchecked || [], this.board.pending || [],
              this.board.decided || []);
    return all.find(r => String(r.id) === String(id));
  },

  // ── รายการ ────────────────────────────────────────────────
  paintList() {
    const box = document.getElementById('atList');
    if (!box) return;

    const list = this.rows();
    const keepToday = this.tab === 'unchecked' && (this.board.todayDone || []).length;
    if (!list.length && !keepToday) {
      box.innerHTML = this.emptyFor(this.tab);
      this.paintSide();
      return;
    }

    if (this.tab === 'unchecked') {
      box.innerHTML = this.classes(list).map(c => this.classBlock(c)).join('');
    } else {
      box.innerHTML = '<div class="irows irows--wide">' + this.head() +
        list.map(r => this.row(r)).join('') + '</div>';
    }

    box.querySelectorAll('[data-mark]').forEach(btn => {
      btn.onclick = () => Attend.mark(btn.dataset.id, btn.dataset.mark, btn);
    });
    box.querySelectorAll('[data-all]').forEach(btn => {
      btn.onclick = () => Attend.fillPresent(JSON.parse(btn.dataset.all));
    });
    box.querySelectorAll('[data-pick]').forEach(btn => {
      btn.onclick = () => Attend.pick(btn.dataset.pick, btn.dataset.val);
    });
    box.querySelectorAll('[data-save]').forEach(btn => {
      btn.onclick = () => Attend.saveClass(JSON.parse(btn.dataset.save), btn);
    });
    this.paintSide();
    box.querySelectorAll('[data-decide]').forEach(btn => {
      btn.onclick = () => Attend.openDecide(btn.dataset.decide);
    });
    box.querySelectorAll('[data-undo]').forEach(btn => {
      btn.onclick = () => Attend.undo(btn.dataset.undo);
    });
  },

  // ── จัดเป็นคลาส ───────────────────────────────────────────
  // คลาสคือกลุ่มนัดที่วัน เวลา ผู้สอน และคอร์สเดียวกัน เด็กหลายคนอยู่ห้องเดียวกัน
  // ของวันนี้ขึ้นก่อนเรียงตามเวลา ของที่ค้างมาตามหลังเรียงเก่าสุดก่อน
  // ของวันนี้รวมคนที่เช็กไปแล้วด้วย เพื่อให้เห็นทั้งห้องและแก้เฉพาะคนที่ต่าง
  classes(list) {
    const b = this.board;
    const q = this.query.trim().toLowerCase();
    const hit = (r) => !q || [r.childName, r.childFull, r.courseName, r.trainerName]
      .some(v => String(v || '').toLowerCase().indexOf(q) >= 0);

    const rows = list.concat((b.todayDone || []).filter(r =>
      !list.some(x => String(x.id) === String(r.id)) && hit(r)));

    const map = {}, order = [];
    rows.forEach(r => {
      const key = [r.date, r.startTime, r.endTime, r.trainerId, r.courseName].join('|');
      if (!map[key]) {
        map[key] = { key: key, date: r.date, startTime: r.startTime, endTime: r.endTime,
                     courseName: r.courseName, trainerName: r.trainerName, rows: [] };
        order.push(map[key]);
      }
      map[key].rows.push(r);
    });

    const today = String(b.today);
    return order.sort((x, y) => {
      const xt = String(x.date) === today, yt = String(y.date) === today;
      if (xt !== yt) return xt ? -1 : 1;
      return xt
        ? String(x.startTime).localeCompare(String(y.startTime))
        : (String(x.date) + x.startTime).localeCompare(String(y.date) + y.startTime);
    });
  },

  classBlock(c) {
    const admin = !this.board.isTrainer;
    const todayCls = String(c.date) === String(this.board.today);
    const late = todayCls ? '' : this.lateText(c.rows[0]);
    const done = c.rows.filter(r => r.attendance).length;
    const undecided = c.rows.filter(r => !this.chosen(r)).map(r => String(r.id));
    const dirty = c.rows.filter(r => this.isDirty(r))
      .map(r => ({ id: String(r.id), attendance: this.draft[r.id] }));

    return `
      <section class="cls">
        <header class="cls__h">
          <div class="cls__t">
            <b>${UI.esc(c.startTime)}–${UI.esc(c.endTime)} · ${UI.esc(c.courseName)}</b>
            <small>${admin && c.trainerName ? UI.esc(c.trainerName) + ' · ' : ''}${
              UI.esc(UI.thaiDate(c.date, 'short'))}${
              todayCls ? ' · วันนี้' : ' · <span class="is-late">' + UI.esc(late) + '</span>'} · ${
              c.rows.length} คน</small>
          </div>
          ${dirty.length
            ? `<span class="cls__prog cls__prog--dirty">ยังไม่ได้บันทึก ${dirty.length} คน</span>`
            : `<span class="cls__prog">บันทึกแล้ว ${done}/${c.rows.length}</span>`}
          <button class="btn btn--ghost btn--sm cls__all"
            data-all='${UI.esc(JSON.stringify(undecided))}'
            ${undecided.length ? '' : 'disabled'}>ทุกคนมา</button>
          <button class="btn btn--primary btn--sm cls__save"
            data-save='${UI.esc(JSON.stringify(dirty))}'
            ${dirty.length ? '' : 'disabled'}>บันทึกการเช็กชื่อ</button>
        </header>
        ${c.rows.map(r => this.crow(r)).join('')}
      </section>`;
  },

  // ค่าที่แสดงบนแถว = ที่เลือกค้างไว้ ถ้าไม่มีก็ใช้ที่บันทึกแล้ว
  chosen(r) {
    return this.draft[r.id] !== undefined ? this.draft[r.id] : (r.attendance || '');
  },
  isDirty(r) {
    return this.draft[r.id] !== undefined && this.draft[r.id] !== (r.attendance || '');
  },

  crow(r) {
    const v = this.chosen(r);
    const dob = r.dob && typeof People !== 'undefined' ? People.age(r.dob) : '';
    const facts = [
      dob ? 'อายุ ' + dob : '',
      r.total ? 'เรียนแล้ว ' + r.taught + '/' + r.total + ' คาบ' : '',
      r.absences ? 'ขาดสะสม ' + r.absences + ' ครั้ง' : '',
    ].filter(Boolean).join(' · ');

    return `
      <div class="crow${this.isDirty(r) ? ' is-dirty' : ''}">
        ${UI.face(r.childName, 36)}
        <span class="crow__who"><b>${UI.esc(r.childName)}${
          r.childFull && r.childFull !== r.childName
            ? ' <em>' + UI.esc(r.childFull) + '</em>' : ''}</b>
          ${facts ? `<small>${UI.esc(facts)}</small>` : ''}
          ${(r.alerts || []).length
            ? `<small class="warn">${UI.esc(r.alerts.join(' · '))}</small>` : ''}
          ${r.makeupOfId ? '<small>คาบชดเชย</small>' : ''}</span>
        <span class="markset">
          ${Object.keys(this.MARK).map(k => `
            <button class="markbtn markbtn--${k}${v === k ? ' is-on' : ''}"
              data-pick="${UI.esc(r.id)}" data-val="${k}"
              aria-pressed="${v === k}">${this.MARK[k]}</button>`).join('')}
        </span>
      </div>`;
  },

  // ── เลือกแล้วค่อยบันทึกทั้งคลาส ───────────────────────────
  // กดมา สาย ขาด แค่เลือกไว้ ยังไม่ส่งอะไรไปหลังบ้าน แล้วกดบันทึกที่หัวคลาสครั้งเดียว
  // ได้ทบทวนก่อนส่ง และเรียกหลังบ้านครั้งเดียวต่อคลาส
  pick(id, val) {
    const r = this.find(id);
    const saved = r ? (r.attendance || '') : '';
    const cur = this.chosen({ id: id, attendance: saved });

    // กดซ้ำที่ค่าเดิมคือยกเลิกการเลือก
    const next = cur === val ? saved : val;
    if (next === saved) delete this.draft[id]; else this.draft[id] = next;
    this.repaint();
  },

  // "ทุกคนมา" เติมเฉพาะคนที่ยังไม่ได้เลือก ไม่ทับคนที่เลือกสายหรือขาดไว้แล้ว
  fillPresent(ids) {
    ids.forEach(id => { this.draft[id] = 'present'; });
    this.repaint();
  },

  repaint() {
    const y = window.scrollY;
    this.paintList();
    window.scrollTo(0, y);
    window.onbeforeunload = Object.keys(this.draft).length ? () => 'มีการเช็กชื่อที่ยังไม่ได้บันทึก' : null;
  },

  async saveClass(marks, btn) {
    if (!marks.length) return;
    btn.disabled = true;

    const res = await API.call('markAttendanceBulk', { marks: marks });
    if (!res.ok) {
      btn.disabled = false;
      UI.toast(res.message, 'error');
      return;
    }

    marks.forEach(m => { delete this.draft[m.id]; });
    window.onbeforeunload = Object.keys(this.draft).length ? window.onbeforeunload : null;
    await this.reload();

    const absent = marks.filter(m => m.attendance === 'absent').length;
    UI.toast('บันทึกการเช็กชื่อ ' + res.data.count + ' คนแล้ว' +
      (absent ? ' · ขาด ' + absent + ' คน ไปเลือกวิธีจัดการที่แท็บรอตัดสิน' : ''));
  },

  // ── แผงด้านขวา ────────────────────────────────────────────
  paintSide() {
    const el = document.getElementById('atSide');
    if (!el) return;
    const s = this.board.todaySummary || { total: 0, checked: 0, byTrainer: [], care: [] };
    const pct = s.total ? (s.checked / s.total) * 100 : 0;

    el.innerHTML = `
      <div class="panel">
        <div class="panel__h">เช็กชื่อวันนี้ <span>${UI.esc(UI.thaiDate(this.board.today, 'short'))}</span></div>
        ${s.total ? `
          <div class="attside__big">${s.checked}/${s.total}<small>คาบที่เช็กแล้ว</small></div>
          <span class="bar" role="img" aria-label="เช็กแล้ว ${s.checked} จาก ${s.total}">
            <span class="bar__done" style="width:${pct}%"></span>
          </span>
          ${!this.board.isTrainer && s.byTrainer.length > 1 ? s.byTrainer.map(t => `
            <div class="attside__t"><span>${UI.esc(t.name)}</span>
              <b>${t.checked}/${t.total}</b></div>`).join('') : ''}`
          : '<p class="qrow__empty">วันนี้ไม่มีคาบสอน</p>'}
      </div>
      <div class="panel">
        <div class="panel__h">ต้องระวังวันนี้ <span>${s.care.length} คน</span></div>
        ${s.care.length ? s.care.map(k => `
          <div class="attside__care">
            ${UI.face(k.childName, 28)}
            <span class="qrow__b"><b>${UI.esc(k.childName)}</b>
              <small class="warn">${UI.esc(k.alerts.join(' · '))}</small>
              <small>${UI.esc(k.startTime)} · ${UI.esc(k.courseName)}</small></span>
          </div>`).join('')
          : '<p class="qrow__empty">วันนี้ไม่มีเด็กที่ต้องระวังเป็นพิเศษ</p>'}
      </div>`;
  },

  emptyFor(tab) {
    if (tab === 'unchecked') {
      return UI.empty('ไม่มีคาบที่ต้องเช็ก',
        'วันนี้ไม่มีคาบสอน และคาบที่ผ่านมาเช็กชื่อครบหมดแล้ว');
    }
    if (tab === 'pending') {
      return UI.empty('ไม่มีคาบรอตัดสิน',
        'เมื่อมีเด็กขาดเรียน คาบนั้นจะมารออยู่ที่นี่ให้เลือกว่าจะทำยังไง');
    }
    if (tab === 'history') {
      return UI.empty('ยังไม่มีคาบที่ขาด',
        'คาบที่เช็กว่าขาดจะเก็บไว้ที่นี่ พร้อมผลว่าผู้ดูแลระบบตัดสินยังไง');
    }
    return UI.empty('ยังไม่มีประวัติการตัดสิน',
      'คาบที่ตัดสินไปแล้วจะเก็บไว้ที่นี่ ย้อนกลับได้ถ้าเลือกผิด');
  },

  // หัวคอลัมน์เขียนครั้งเดียว แทนการเขียนคำกำกับซ้ำทุกแถว (ตาม mockup)
  head() {
    const admin = !this.board.isTrainer;
    const cols = admin ? ['เด็ก', 'คอร์ส', 'ผู้สอน', 'วันเวลา'] : ['เด็ก', 'คอร์ส', 'วันเวลา'];
    return `<div class="qln qln--head qln--att${admin ? '' : ' qln--att3'}">
      <span class="qln__av"></span>
      ${cols.map(c => `<span class="qln__c">${c}</span>`).join('')}
      <span class="qln__sp"></span>
    </div>`;
  },

  // คาบนี้ค้างมากี่วัน นับจากวันที่สอนถึงวันนี้
  lateText(r) {
    const t = String(this.board.today || '');
    if (!t || String(r.date) >= t) return 'วันนี้';
    const n = Math.round((Date.parse(t) - Date.parse(String(r.date).slice(0, 10))) / 86400000);
    return n > 0 ? 'ค้าง ' + n + ' วัน' : 'วันนี้';
  },

  row(r) {
    const admin = !this.board.isTrainer;
    // อาการแพ้และโรคประจำตัวต้องอยู่ติดชื่อเด็ก ไม่ใช่ให้ไปเปิดหน้าเด็กเอง
    // คนเช็กชื่อคือคนที่ยืนอยู่กับเด็ก และเป็นจังหวะเดียวที่ได้มองรายชื่อ
    const warn = (r.alerts || []).length
      ? `<small class="warn">${UI.esc(r.alerts.join(' · '))}</small>` : '';
    const late = this.tab === 'unchecked' ? ' · ' + this.lateText(r) : '';

    return `
      <div class="qln qln--att${admin ? '' : ' qln--att3'}">
        <span class="qln__av">${UI.face(r.childName, 32)}</span>
        <span class="qln__c"><b>${UI.esc(r.childName)}</b>${warn}</span>
        <span class="qln__c">${UI.esc(r.courseName)}${
          r.makeupOfId ? '<small>คาบชดเชย</small>' : ''}</span>
        ${admin ? `<span class="qln__c">${UI.esc(r.trainerName || '')}</span>` : ''}
        <span class="qln__c qln__time"><b>${UI.esc(UI.thaiDate(r.date, 'short'))}</b>
          <small>${UI.esc(r.startTime)}–${UI.esc(r.endTime)}${late}</small></span>
        ${this.action(r, admin)}
      </div>`;
  },

  action(r, admin) {
    // ค้างเช็ก — สามปุ่มบนแถว กดครั้งเดียวจบ
    if (this.tab === 'unchecked') {
      return `<span class="markset">
        ${Object.keys(this.MARK).map(k => `
          <button class="markbtn markbtn--${k}" data-mark="${k}"
            data-id="${UI.esc(r.id)}">${this.MARK[k]}</button>`).join('')}
      </span>`;
    }

    // รอตัดสิน — ผู้ดูแลระบบเท่านั้นที่เข้าแท็บนี้ได้
    if (this.tab === 'pending') {
      return `<button class="irow__act irow__act--go" data-decide="${UI.esc(r.id)}">ตัดสิน</button>`;
    }

    // ประวัติของผู้ฝึกสอน — ยังไม่ตัดสินกับตัดสินแล้วปนกัน แยกด้วยป้าย
    if (this.tab === 'history') {
      return `<span class="irow__tag">${
        r.makeupStatus && this.RESULT[r.makeupStatus]
          ? UI.esc(this.RESULT[r.makeupStatus])
          : 'รอผู้ดูแลระบบ'}</span>`;
    }

    // ตัดสินแล้ว
    return `<span class="irow__done">
      <span class="irow__tag">${UI.esc(this.RESULT[r.makeupStatus] || r.makeupStatus)}</span>
      ${admin ? `<button class="irow__act" data-undo="${UI.esc(r.id)}">ย้อนกลับ</button>` : ''}
    </span>`;
  },

  // ── เช็กชื่อ ──────────────────────────────────────────────
  // ไม่เปิดกล่อง ไม่ถามยืนยัน เพราะทำวันละหลายสิบครั้ง
  // ปิดเฉพาะปุ่มในแถวนั้นระหว่างรอ แถวอื่นยังกดต่อได้
  async mark(id, value, btn) {
    const set = btn.closest('.markset');
    set.classList.add('is-busy');

    const res = await API.call('markAttendance', { id: id, attendance: value });

    if (!res.ok) {
      set.classList.remove('is-busy');
      UI.toast(res.message, 'error');
      return;
    }

    const r = this.find(id);
    const name = r ? r.childName : '';

    await this.reload();
    UI.toast(value === 'absent'
      ? (this.board.isTrainer
          ? 'บันทึกว่า' + name + 'ขาดเรียน ผู้ดูแลระบบจะเป็นคนเลือกว่าจะคืนคาบหรือตัดคาบ'
          : 'บันทึกว่า' + name + 'ขาดเรียน ไปเลือกวิธีจัดการได้ที่แท็บรอตัดสิน')
      : 'บันทึกว่า' + name + this.MARK[value] + 'แล้ว');
  },

  // ── ตัดสินคาบที่ขาด ───────────────────────────────────────
  openDecide(id) {
    const r = this.find(id);
    if (!r) return;

    const trainers = this.board.trainers || [];

    UI.openSheet(`
      <div class="sheet__title">${UI.esc(r.childName)}ขาดเรียน</div>
      <p class="sheet__sub">${UI.esc(r.courseName)} ·
        ${UI.esc(UI.thaiDate(r.date))} ${UI.esc(r.startTime)}–${UI.esc(r.endTime)}</p>

      <div class="picks">
        ${[
          ['credited',    'คืนคาบให้',  'ได้คาบกลับไว้นัดใหม่ทีหลัง ยอดคงเหลือเพิ่มขึ้นหนึ่งคาบ'],
          ['rescheduled', 'นัดชดเชยเลย', 'คืนคาบแล้วลงนัดใหม่ให้ในขั้นตอนเดียว'],
          ['charged',     'ตัดคาบ',      'ถือว่าใช้คาบนี้ไปแล้ว ยอดคงเหลือไม่เปลี่ยน'],
        ].map(([v, title, desc], i) => `
          <label class="pick">
            <input type="radio" name="d_what" value="${v}"${i === 0 ? ' checked' : ''}>
            <span class="pick__b">
              <span class="pick__t">${title}</span>
              <span class="pick__d">${desc}</span>
            </span>
          </label>`).join('')}
      </div>

      <div id="d_when" class="is-hidden">
        ${People.fgroup('คาบชดเชย')}
        <div class="frow">
          ${People.finput('d_date', 'วันที่', UI.today(), '', 'date')}
          ${People.fselect('d_trainer', 'ผู้สอน',
            trainers.map(t => [t.id, t.name]), r.trainerId)}
        </div>
        <div class="frow">
          ${People.finput('d_start', 'เริ่ม', r.startTime, '', 'time')}
          ${People.finput('d_end', 'ถึง', r.endTime, '', 'time')}
        </div>
      </div>

      ${People.finput('d_note', 'หมายเหตุ', r.note, 'เช่น แม่โทรแจ้งว่าไม่สบาย')}

      <div class="sheet__actions">
        <button class="btn btn--ghost" data-act="close">ยกเลิก</button>
        <button class="btn btn--primary" data-act="save" data-busy="กำลังบันทึก">บันทึก</button>
      </div>`);

    // ช่องวันเวลาโผล่เฉพาะตอนเลือกนัดชดเชย อีกสองทางไม่ต้องกรอกอะไร
    const when = document.getElementById('d_when');
    document.querySelectorAll('[name="d_what"]').forEach(radio => {
      radio.onchange = () => {
        when.classList.toggle('is-hidden', radio.value !== 'rescheduled' || !radio.checked);
      };
    });

    People.bindSheet({
      close: () => UI.closeSheet(),
      save:  () => Attend.saveDecision(r),
    });
  },

  async saveDecision(r) {
    const picked = document.querySelector('[name="d_what"]:checked');
    const decision = picked ? picked.value : '';

    const payload = { id: r.id, decision: decision, note: People.val('d_note') };

    if (decision === 'rescheduled') {
      payload.date      = People.val('d_date');
      payload.startTime = People.val('d_start');
      payload.endTime   = People.val('d_end');
      payload.trainerId = People.val('d_trainer');

      if (!payload.date || !payload.startTime || !payload.endTime) {
        UI.toast('กรอกวันและเวลาของคาบชดเชยก่อน', 'error');
        return;
      }
    }

    const res = await API.call('decideMakeup', payload);
    if (!res.ok) { UI.toast(res.message, 'error'); return; }

    UI.closeSheet();
    App.invalidate();              // กระทบยอดคงเหลือในหน้าคอร์สและตารางนัดด้วย
    await this.reload();

    UI.toast(decision === 'rescheduled'
      ? 'ลงนัดชดเชยให้' + r.childName + 'แล้ว'
      : decision === 'credited'
      ? 'คืนคาบให้' + r.childName + 'แล้ว เหลือ ' + res.data.remaining + ' คาบ'
      : 'ตัดคาบของ' + r.childName + 'แล้ว');
  },

  async undo(id) {
    const r = this.find(id);
    if (!r) return;
    if (!confirm('ย้อนผลการตัดสินของ' + r.childName + '?\n' +
      'คาบจะกลับไปอยู่ในรายการรอตัดสิน')) return;

    const res = await API.call('undoMakeup', { id: id });
    if (!res.ok) { UI.toast(res.message, 'error'); return; }

    App.invalidate();
    await this.reload();

    UI.toast(res.data.madeCount
      ? 'ย้อนกลับแล้ว แต่คาบชดเชยที่ลงไว้ยังอยู่ ถ้าไม่ใช้ให้ไปยกเลิกที่ตารางนัด'
      : 'ย้อนกลับแล้ว คาบกลับไปอยู่ในรายการรอตัดสิน');
  },

  // โหลดกระดานใหม่แล้ววาดทับ ไม่ขึ้นหน้าโหลดและไม่เด้งกลับขึ้นบนสุด
  // เช็กชื่อแล้วต้องอยู่ที่คลาสเดิมเพื่อแก้คนที่กดผิดหรือเช็กคลาสถัดไปต่อ
  async reload() {
    API.clearCache('getAttendanceBoard');
    const box = document.getElementById('atBody');
    const res = await API.cached('getAttendanceBoard');
    if (!box || !res.ok || res.data.noProfile) {
      await this.render(document.getElementById('page'));
    } else {
      const y = window.scrollY;
      this.board = res.data;
      this.paint(box);
      window.scrollTo(0, y);
    }
    App.refreshAlerts();
  },
};

PAGES.attendance = (el) => Attend.render(el);
