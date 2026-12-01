// ============================================================
// Homey Kids D Shine — search.js
// ค้นหารวม อยู่บนแถบบนของทุกหน้า
// ============================================================
//
// งานจริงที่เคาน์เตอร์เริ่มจากชื่อ ไม่ได้เริ่มจากหน้า
// ผู้ปกครองโทรมาถามเรื่องน้องมะลิ คนรับสายต้องหาให้เจอทันที
// ไม่ใช่มานั่งเดาก่อนว่าเรื่องที่เขาถามอยู่หน้าไหน
//
// ผลลัพธ์พาไปหน้าปลายทางพร้อมใส่คำค้นให้ในช่องของหน้านั้น
// ไม่ได้เปิดกล่องรายละเอียดให้เลย เพราะเห็นแถวในหน้าของมันก่อน
// แล้วค่อยเลือกว่าจะทำอะไรต่อ ตรงกับลำดับที่คนคิดอยู่แล้ว
// ============================================================

const Search = {

  timer: null,
  hits:  [],
  at:    -1,        // แถวที่เลือกด้วยลูกศร
  last:  '',

  bind() {
    const box = document.getElementById('gq');
    if (!box) return;

    box.oninput = () => this.ask(box.value);

    // ลูกศรขึ้นลงเลือกผลลัพธ์ Enter เปิด Esc ปิด
    // คนที่พิมพ์เร็วจะไม่ยอมละมือไปจับเมาส์กลางคัน
    box.onkeydown = (e) => {
      if (e.key === 'Escape') { this.close(); box.blur(); return; }
      if (!this.hits.length) return;
      if (e.key === 'ArrowDown') { e.preventDefault(); this.move(1); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); this.move(-1); }
      else if (e.key === 'Enter') {
        e.preventDefault();
        this.open(this.hits[this.at < 0 ? 0 : this.at]);
      }
    };

    const mob = document.getElementById('gqMobile');
    if (mob) mob.onclick = () => this.sheet();

    // คลิกที่อื่นแล้วปิด แต่คลิกในผลลัพธ์ต้องไม่ปิดก่อนที่ปุ่มจะทำงาน
    document.addEventListener('click', (e) => {
      const wrap = document.getElementById('gsearch');
      if (wrap && !wrap.contains(e.target)) Search.close();
    });
  },

  ask(text) {
    const q = String(text || '').trim();
    clearTimeout(this.timer);

    if (q.length < 2) { this.close(); return; }

    // หน่วงไว้ก่อน ไม่ยิงทุกตัวอักษรที่พิมพ์
    // หลังบ้านอยู่บน Apps Script ซึ่งคิวงานเดียว ยิงรัวแล้วจะช้าทั้งระบบ
    this.timer = setTimeout(() => Search.run(q), 280);
  },

  async run(q) {
    this.last = q;
    const res = await API.call('searchAll', { q: q });
    if (this.last !== q) return;        // พิมพ์ต่อไปแล้ว ผลเก่าทิ้งไป
    if (!res.ok) { this.close(); return; }

    this.hits = res.data.hits || [];
    this.at   = -1;
    this.paint(q);
  },

  paint(q) {
    const out = document.getElementById('gout');
    if (!out) return;

    if (!this.hits.length) {
      out.innerHTML = `<p class="gsearch__none">ไม่พบ "${UI.esc(q)}"</p>`;
      out.hidden = false;
      return;
    }

    out.innerHTML = this.hits.map((h, i) => `
      <button class="ghit${i === this.at ? ' is-on' : ''}" data-hit="${i}">
        <span class="ghit__k">${UI.esc(h.label)}</span>
        <span class="ghit__b">
          <span class="ghit__t">${UI.esc(h.title)}</span>
          ${h.sub ? `<small>${UI.esc(h.sub)}</small>` : ''}
        </span>
      </button>`).join('');
    out.hidden = false;

    out.querySelectorAll('[data-hit]').forEach(b => {
      b.onclick = () => Search.open(Search.hits[Number(b.dataset.hit)]);
    });
  },

  move(step) {
    this.at = (this.at + step + this.hits.length) % this.hits.length;
    this.paint(this.last);
    const el = document.querySelector('.ghit.is-on');
    if (el) el.scrollIntoView({ block: 'nearest' });
  },

  open(h) {
    if (!h) return;
    this.close();

    const box = document.getElementById('gq');
    if (box) box.value = '';

    UI.closeSheet();
    App.pending = { page: h.page, q: h.q };
    App.go(h.page);
  },

  close() {
    const out = document.getElementById('gout');
    if (out) { out.hidden = true; out.innerHTML = ''; }
    this.hits = [];
    this.at   = -1;
  },

  // ── มือถือ ────────────────────────────────────────────────
  // แถบบนของมือถือไม่มีที่พอให้ช่องพิมพ์ กดแว่นขยายแล้วเปิดเป็นกล่องเต็มแทน
  sheet() {
    UI.openSheet(`
      <div class="sheet__title">ค้นหา</div>
      <input class="field__input" id="gqs" type="search" autocomplete="off"
        placeholder="ค้นหาเด็ก ผู้ปกครอง ครู หรือคอร์ส" aria-label="ค้นหาทั้งระบบ">
      <div class="gsheet" id="gouts"></div>`);

    const box = document.getElementById('gqs');
    box.focus();
    box.oninput = () => {
      clearTimeout(Search.timer);
      const q = box.value.trim();
      if (q.length < 2) { document.getElementById('gouts').innerHTML = ''; return; }
      Search.timer = setTimeout(() => Search.runSheet(q), 280);
    };
  },

  async runSheet(q) {
    this.last = q;
    const res = await API.call('searchAll', { q: q });
    if (this.last !== q) return;

    const out = document.getElementById('gouts');
    if (!out) return;

    this.hits = (res.ok && res.data.hits) || [];
    if (!this.hits.length) {
      out.innerHTML = `<p class="gsearch__none">ไม่พบ "${UI.esc(q)}"</p>`;
      return;
    }

    out.innerHTML = this.hits.map((h, i) => `
      <button class="ghit" data-hit="${i}">
        <span class="ghit__k">${UI.esc(h.label)}</span>
        <span class="ghit__b">
          <span class="ghit__t">${UI.esc(h.title)}</span>
          ${h.sub ? `<small>${UI.esc(h.sub)}</small>` : ''}
        </span>
      </button>`).join('');

    out.querySelectorAll('[data-hit]').forEach(b => {
      b.onclick = () => Search.open(Search.hits[Number(b.dataset.hit)]);
    });
  },
};
