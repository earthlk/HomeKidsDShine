// ============================================================
// Homey Kids D Shine — ui.js
// ส่วนประกอบหน้าจอที่ทุกหน้าใช้ร่วมกัน
// ============================================================

const UI = {

  // ── ช่องค้นหาที่มีรายการแนะนำ ─────────────────────────────
  // พิมพ์บางส่วนแล้วขึ้นรายการที่ตรง เลือกแล้วใส่ค่าลงช่องและยิง input ให้หน้าเดิมกรองต่อเอง
  // list คือฟังก์ชันที่คืนข้อความทั้งหมดที่ใช้แนะนำได้ ณ ตอนนั้น (เรียกทุกครั้งที่พิมพ์ จึงตรงกับแท็บปัจจุบัน)
  suggest(input, list) {
    if (!input || input._sug) return;
    input._sug = true;
    input.setAttribute('autocomplete', 'off');

    let box = null, items = [], at = -1;

    const close = () => { if (box) { box.remove(); box = null; } items = []; at = -1; };
    const mark  = () => box && box.querySelectorAll('.sug__i').forEach((b, i) =>
      b.classList.toggle('is-on', i === at));
    const pick  = (v) => {
      input.value = v;
      close();
      input.dispatchEvent(new Event('input', { bubbles: true }));
    };

    const open = () => {
      const q = input.value.trim().toLowerCase();
      if (!q) { close(); return; }

      const seen = {};
      items = [];
      (list() || []).forEach(v => {
        const t = String(v || '').trim();
        const k = t.toLowerCase();
        if (!t || seen[k] || k.indexOf(q) < 0) return;
        seen[k] = 1;
        items.push(t);
      });
      // ขึ้นต้นด้วยคำที่พิมพ์ก่อน แล้วค่อยตามด้วยที่มีคำอยู่กลางข้อความ
      items.sort((a, b) => (b.toLowerCase().indexOf(q) === 0) - (a.toLowerCase().indexOf(q) === 0) ||
        a.localeCompare(b, 'th'));
      items = items.filter(t => t.toLowerCase() !== q).slice(0, 8);
      if (!items.length) { close(); return; }

      if (!box) {
        box = document.createElement('div');
        box.className = 'sug';
        box.setAttribute('role', 'listbox');
        document.body.appendChild(box);
      }
      const r = input.getBoundingClientRect();
      box.style.left  = r.left + 'px';
      box.style.top   = (r.bottom + 4) + 'px';
      box.style.width = Math.max(r.width, 200) + 'px';
      box.innerHTML = items.map(t => {
        const i = t.toLowerCase().indexOf(q);
        return `<button type="button" class="sug__i" role="option">${UI.esc(t.slice(0, i))}<b>${
          UI.esc(t.slice(i, i + q.length))}</b>${UI.esc(t.slice(i + q.length))}</button>`;
      }).join('');
      at = -1;
      box.querySelectorAll('.sug__i').forEach((b, i) => {
        // mousedown เพื่อให้ทำงานก่อนช่องค้นหาเสียโฟกัส
        b.onmousedown = (ev) => { ev.preventDefault(); pick(items[i]); };
      });
    };

    input.addEventListener('input', open);
    input.addEventListener('focus', open);
    input.addEventListener('blur', () => setTimeout(close, 120));
    input.addEventListener('keydown', (ev) => {
      if (!box) return;
      if (ev.key === 'ArrowDown') { at = (at + 1) % items.length; mark(); ev.preventDefault(); }
      else if (ev.key === 'ArrowUp') { at = (at - 1 + items.length) % items.length; mark(); ev.preventDefault(); }
      else if (ev.key === 'Enter' && at >= 0) { pick(items[at]); ev.preventDefault(); }
      else if (ev.key === 'Escape') close();
    });
    window.addEventListener('scroll', close, true);
  },

  // ── ข้อความแจ้งผล ─────────────────────────────────────────
  _toastTimer: null,

  toast(message, kind = 'ok') {
    let el = document.getElementById('toast');
    if (!el) {
      el = document.createElement('div');
      el.id = 'toast';
      document.body.appendChild(el);
    }
    el.className = 'toast' + (kind === 'error' ? ' toast--error' : '');
    el.textContent = message;
    el.hidden = false;

    clearTimeout(this._toastTimer);
    this._toastTimer = setTimeout(() => { el.hidden = true; }, 3200);
  },

  // ── สั่งงานที่ใช้เวลา พร้อมกันการกดซ้ำ ────────────────────
  // การเรียกหลังบ้านผ่าน Apps Script ใช้เวลาราวหนึ่งถึงสามวินาที
  // ถ้าปุ่มยังกดได้อยู่ ผู้ใช้จะกดซ้ำแล้วได้ข้อมูลซ้ำสองแถว
  _busy: false,

  async run(btn, busyLabel, fn) {
    if (this._busy) return;          // มีงานค้างอยู่ ไม่รับคำสั่งใหม่
    this._busy = true;

    const original = btn ? btn.innerHTML : '';
    // ปิดทุกปุ่มในแถวเดียวกัน ไม่ใช่แค่ปุ่มที่กด
    // ไม่งั้นผู้ใช้กดยกเลิกระหว่างบันทึกได้ แล้วกล่องปิดทั้งที่งานยังไม่เสร็จ
    const group = btn && btn.parentElement
      ? Array.prototype.slice.call(btn.parentElement.querySelectorAll('button'))
      : [];

    group.forEach(b => { b.disabled = true; });
    if (btn) btn.innerHTML = '<span class="btn__spin"></span>' + this.esc(busyLabel);

    try {
      await fn();
    } finally {
      this._busy = false;
      // ปุ่มอาจถูกลบไปแล้วถ้างานสำเร็จและกล่องปิดตัว
      group.forEach(b => { if (document.body.contains(b)) b.disabled = false; });
      if (btn && document.body.contains(btn)) btn.innerHTML = original;
    }
  },

  // ── กล่องซ้อน ─────────────────────────────────────────────
  // คลาสเสริมไว้ให้กล่องที่ใส่ของกว้างกว่าฟอร์ม เช่นใบเสร็จตัวอย่างที่เป็นกระดาษ A4
  // บีบให้แคบเท่าฟอร์มแล้วตารางจะเบียดจนดูไม่ออกว่าใบจริงหน้าตาเป็นยังไง
  openSheet(html, boxClass) {
    this.closeSheet();
    const wrap = document.createElement('div');
    wrap.className = 'sheet';
    wrap.id = 'sheet';
    const box = document.createElement('div');
    box.className = boxClass ? 'sheet__box ' + boxClass : 'sheet__box';
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-modal', 'true');
    box.innerHTML = html;
    wrap.appendChild(box);

    // คลิกพื้นหลังเพื่อปิด
    wrap.addEventListener('click', e => { if (e.target === wrap) UI.closeSheet(); });

    // Esc ปิดกล่องด้วย เป็นสิ่งที่คนคาดว่าจะได้จากกล่องทับหน้าทุกใบ
    // พอกดแล้วไม่มีอะไรเกิดขึ้น คนจะไม่รู้ว่ากดผิดหรือหน้าค้าง
    this.escHandler = (e) => { if (e.key === 'Escape') UI.closeSheet(); };
    document.addEventListener('keydown', this.escHandler);

    document.body.appendChild(wrap);
    document.body.style.overflow = 'hidden';
  },

  // เปลี่ยนเนื้อหาในกล่องที่เปิดอยู่ ใช้ตอนโหลดข้อมูลเสร็จ
  fillSheet(html) {
    const box = document.querySelector('#sheet .sheet__box');
    if (box) box.innerHTML = html;
  },

  closeSheet() {
    const el = document.getElementById('sheet');
    if (el) el.remove();
    if (this.escHandler) {
      document.removeEventListener('keydown', this.escHandler);
      this.escHandler = null;
    }
    document.body.style.overflow = '';
  },

  // ── สถานะกำลังโหลด ────────────────────────────────────────
  loading(text = 'กำลังโหลด') {
    return '<div class="loading"><div class="spinner"></div>' +
           '<p style="color:var(--mist);font-size:var(--t-sm)">' + text + '</p></div>';
  },

  // ── โครงร่างระหว่างโหลด ───────────────────────────────────
  // ใช้แทนตัวหมุนตอนโหลดซ้ำในหน้าเดิม เพราะเห็นรูปร่างของสิ่งที่กำลังจะมา
  // ทำให้รู้สึกเร็วกว่าและหน้าไม่กระโดดตอนข้อมูลมาถึง
  skeleton(rows = 3) {
    let out = '<div class="skel">';
    for (let i = 0; i < rows; i++) {
      out += `<div class="skel__row">
        <span class="skel__bar skel__bar--sm"></span>
        <span class="skel__lines">
          <span class="skel__bar skel__bar--lg"></span>
          <span class="skel__bar skel__bar--md"></span>
        </span>
      </div>`;
    }
    return out + '</div>';
  },

  // ── สถานะว่าง ─────────────────────────────────────────────
  empty(title, text, actionHtml = '') {
    return '<div class="empty"><p class="empty__title">' + title + '</p>' +
           '<p class="empty__text">' + text + '</p>' + actionHtml + '</div>';
  },

  // ── จำนวนเงิน ─────────────────────────────────────────────
  // คั่นหลักพันด้วยจุลภาค ตัดทศนิยมที่เป็นศูนย์ทิ้ง
  // ค่าสอนกับค่าคอร์สเป็นจำนวนเต็มเสมอ แต่กันไว้เผื่อมีเศษสตางค์
  money(value) {
    const n = Number(value || 0);
    if (isNaN(n)) return '0';
    return n.toLocaleString('th-TH', {
      minimumFractionDigits: 0,
      maximumFractionDigits: n % 1 === 0 ? 0 : 2,
    });
  },

  // ── กันอักขระพิเศษก่อนใส่ลง HTML ──────────────────────────
  // ชื่อคนไทยมีเครื่องหมายคำพูดหรืออะพอสทรอฟีได้ ถ้าไม่กันจะทำ HTML พัง
  esc(value) {
    if (value === null || value === undefined) return '';
    return String(value)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  },

  // ── วันที่แบบไทย ──────────────────────────────────────────
  thaiDate(iso, style = 'long') {
    if (!iso) return '';
    const p = String(iso).split(' ')[0].split('-');
    if (p.length !== 3) return iso;

    const MONTHS_LONG  = ['มกราคม','กุมภาพันธ์','มีนาคม','เมษายน','พฤษภาคม','มิถุนายน',
                          'กรกฎาคม','สิงหาคม','กันยายน','ตุลาคม','พฤศจิกายน','ธันวาคม'];
    const MONTHS_SHORT = ['ม.ค.','ก.พ.','มี.ค.','เม.ย.','พ.ค.','มิ.ย.',
                          'ก.ค.','ส.ค.','ก.ย.','ต.ค.','พ.ย.','ธ.ค.'];

    const day   = parseInt(p[2], 10);
    const month = (style === 'long' ? MONTHS_LONG : MONTHS_SHORT)[parseInt(p[1], 10) - 1];
    const year  = parseInt(p[0], 10) + 543;

    return day + ' ' + month + ' ' + (style === 'long' ? year : String(year).slice(-2));
  },

  // วันนี้ตามเวลาไทย — ห้ามใช้ toISOString() เพราะให้เวลา UTC
  // ก่อนเจ็ดโมงเช้าจะได้วันของเมื่อวาน
  today() {
    const d = new Date();
    const p = n => String(n).padStart(2, '0');
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
  },

  // ── รูปคน ─────────────────────────────────────────────────
  // ตอนนี้เป็นตัวอักษรบนพื้นสีประจำตัว คิดจากชื่อ คนเดิมได้สีเดิมทุกหน้า
  // ตรงกับ face() ใน mockup พอมีรูปจริงเปลี่ยนเป็น <img> ที่คลาสเดียวกันได้เลย
  FACE_HUES: ['#A96246', '#6F8C5D', '#C9902F', '#C05A52', '#7A6AA0', '#4E8A8A'],

  face(name, size) {
    const nm = String(name || '');
    const ch = nm.replace(/^น้อง|^ครู|^คุณ(พ่อ|แม่)?/, '').charAt(0) || '?';
    let n = 0;
    for (let i = 0; i < nm.length; i++) n = (n + nm.charCodeAt(i)) % 997;
    const c = this.FACE_HUES[n % this.FACE_HUES.length];
    return `<span class="face" style="--fs:${size || 28}px;--fc:${c}" title="${this.esc(nm)}">${
      this.esc(ch)}</span>`;
  },
};

// ── ไอคอน (SVG ในตัว ไม่พึ่งไลบรารีภายนอก) ──────────────────
const ICON = {
  // สามขีดแนวนอน ใช้กับแท็บ "เพิ่มเติม" บนมือถือ
  menu:     '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M4 7h16"/><path d="M4 12h16"/><path d="M4 17h16"/></svg>',
  // เครื่องหมายแบรนด์ — หลังคาบ้านกับหน้าต่างสี่ช่อง วาดตามโลโก้
  brand:    '<svg viewBox="0 0 28 24" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"><path d="M2.6 14.6L14 4l11.4 10.6"/><g fill="currentColor" stroke="none"><rect x="10.5" y="11.2" width="3.1" height="3.1" rx="0.9"/><rect x="14.4" y="11.2" width="3.1" height="3.1" rx="0.9"/><rect x="10.5" y="15.1" width="3.1" height="3.1" rx="0.9"/><rect x="14.4" y="15.1" width="3.1" height="3.1" rx="0.9"/></g></svg>',
  home:     '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 10l9-7 9 7v9a2 2 0 01-2 2H5a2 2 0 01-2-2z"/><path d="M9 21v-7h6v7"/></svg>',
  calendar: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/></svg>',
  note:     '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M5 3h9l5 5v13a1 1 0 01-1 1H5a1 1 0 01-1-1V4a1 1 0 011-1z"/><path d="M14 3v5h5M8 13h8M8 17h5"/></svg>',
  book:     '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 4.5A2.5 2.5 0 016.5 2H20v18H6.5A2.5 2.5 0 004 22z"/><path d="M4 17.5A2.5 2.5 0 016.5 15H20"/></svg>',
  wallet:   '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><rect x="3" y="6" width="18" height="13" rx="2"/><path d="M3 10h18"/><circle cx="17" cy="14.5" r="1.2" fill="currentColor" stroke="none"/></svg>',
  // กระดานหนีบกับเครื่องหมายถูก — การเช็กชื่อ
  check:    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M9 4H6a2 2 0 00-2 2v13a2 2 0 002 2h12a2 2 0 002-2V6a2 2 0 00-2-2h-3"/><rect x="9" y="2.5" width="6" height="3.5" rx="1"/><path d="M8.5 13l2.4 2.4 4.6-4.8"/></svg>',
  // ธนบัตรกับลูกศรออก — เงินที่จ่ายออกจากศูนย์
  payout:   '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7.5A1.5 1.5 0 014.5 6h10A1.5 1.5 0 0116 7.5v7A1.5 1.5 0 0114.5 16h-10A1.5 1.5 0 013 14.5z"/><circle cx="9.5" cy="11" r="2.1"/><path d="M19 11.5V5.5h-6M19 5.5l-4.5 4.5"/></svg>',
  // หน้ากระดาษกับแท่งตัวเลข — สรุปยอดรายเดือน
  // ถุงช้อปปิ้ง — รายจ่ายอื่นนอกจากค่าสอน
  expense:  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M5 8h14l-1 12H6z"/><path d="M9 8V6a3 3 0 016 0v2"/></svg>',
  ledger:   '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 17v-3M12 17v-6M16 17v-4"/><path d="M8 7h8"/></svg>',
  people:   '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="9" cy="8" r="3.2"/><path d="M2.5 20a6.5 6.5 0 0113 0"/><path d="M16 5.5a3 3 0 010 5.6M17.5 20a6.4 6.4 0 00-2-4.6"/></svg>',
  receipt:  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M5 3h14v18l-3-2-2 2-2-2-2 2-2-2-3 2z"/><path d="M9 8h6M9 12h6"/></svg>',
  whistle:  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="6.5" r="3.4"/><path d="M2.5 20.5a6.5 6.5 0 0113 0"/><path d="M17 4.5h5M19.5 2v5"/><path d="M15.5 14.5h6a1 1 0 011 1v1.5a3.5 3.5 0 01-3.5 3.5h-1"/></svg>',
  gear:     '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.6 1.6 0 00.3 1.8l.1.1a2 2 0 11-2.8 2.8l-.1-.1a1.6 1.6 0 00-2.7 1.1v.2a2 2 0 11-4 0v-.1a1.6 1.6 0 00-2.7-1.2l-.1.1a2 2 0 11-2.8-2.8l.1-.1A1.6 1.6 0 003.6 15a2 2 0 110-4 1.6 1.6 0 001.1-2.7l-.1-.1a2 2 0 112.8-2.8l.1.1A1.6 1.6 0 0010.2 4a2 2 0 114 0 1.6 1.6 0 002.7 1.1l.1-.1a2 2 0 112.8 2.8l-.1.1a1.6 1.6 0 001.1 2.7 2 2 0 110 4z"/></svg>',
  // แถบเลื่อนสามเส้น ใช้กับหน้าตั้งค่าศูนย์
  // ไม่ใช้เฟืองซ้ำกับหน้าผู้ใช้งาน เพราะไอคอนเหมือนกันสองอันเรียงติดกัน
  // ทำให้ต้องอ่านตัวหนังสือทุกครั้ง ไอคอนก็เลยไม่ได้ช่วยอะไร
  sliders:  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M4 7h10M18 7h2M4 12h4M12 12h8M4 17h10M18 17h2"/><circle cx="16" cy="7" r="2"/><circle cx="10" cy="12" r="2"/><circle cx="16" cy="17" r="2"/></svg>',
  shield:   '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M12 2l8 3v6c0 5-3.4 9.2-8 11-4.6-1.8-8-6-8-11V5z"/><path d="M9 12l2 2 4-4"/></svg>',
  refresh:  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M20.5 12a8.5 8.5 0 11-2.5-6"/><path d="M20.5 4v5h-5"/></svg>',
  chevron:  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 6l6 6-6 6"/></svg>',
  exit:     '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M15 4h3a2 2 0 012 2v12a2 2 0 01-2 2h-3"/><path d="M10 17l-5-5 5-5M5 12h11"/></svg>',
  eye:      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12z"/><circle cx="12" cy="12" r="2.8"/></svg>',
  eyeOff:   '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M10.6 6.1A9.9 9.9 0 0112 6c6.4 0 10 6 10 6a17 17 0 01-3.3 3.9M6.5 7.8A17 17 0 002 12s3.6 6.5 10 6.5c1.6 0 3-.3 4.3-.8"/><path d="M10.1 10.1a2.8 2.8 0 003.9 3.9M3 3l18 18"/></svg>',
};
