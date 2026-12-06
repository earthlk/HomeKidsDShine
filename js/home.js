// ============================================================
// Homey Kids D Shine — home.js
// หน้าภาพรวม
// ============================================================
//
// หน้านี้ตอบคำถามเดียว: วันนี้ต้องทำอะไร
//
// จึงไม่มีตัวเลขสรุปแบบ "เด็กทั้งหมด 24 คน" หรือ "รายได้เดือนนี้"
// ตัวเลขพวกนั้นดูแล้วจบ ไม่ได้บอกว่าต้องลงมือทำอะไร และพอขึ้นหน้าแรก
// ทุกวันก็กลายเป็นวอลเปเปอร์ที่ไม่มีใครอ่าน
//
// หน้าตาถอดจาก mockup: แถบตัวเลขบนสุด แล้วสองแผงข้างกัน
//   แถบบน   ตัวเลขที่อ่านเทียบกันได้ในพริบตา (คาบวันนี้ ค้างเช็ก ค้างบันทึก ค้างชำระ)
//   แผงซ้าย ตารางวันนี้ เพราะเป็นสิ่งที่ทุกคนเปิดมาดูอยู่แล้วทุกเช้า
//   แผงขวา  งานค้างที่เคลียร์ได้ เรียงตามความเร่ง กดแล้วไปถึงที่ที่ทำงานนั้นได้เลย
// งานค้างที่เป็นศูนย์จะไม่ขึ้นเลย ไม่ใช่ขึ้นเลข 0
// ============================================================

const Home = {

  data: null,

  async render(el) {
    const res = await API.call('getDashboard', {});
    if (!res.ok) {
      el.innerHTML = `<div class="card">
        <div class="notice notice--error">${UI.esc(res.message)}</div></div>`;
      return;
    }

    this.data = res.data;
    el.innerHTML = this.data.role === 'parent' ? this.parent() : this.staff();
    this.bind(el);
  },

  bind(el) {
    el.querySelectorAll('[data-go]').forEach(b => {
      b.onclick = () => {
        const tab = b.dataset.tab;
        // ส่งแท็บที่ต้องการไปให้หน้าปลายทางเปิดให้ถูกอัน
        // ไม่งั้นกดจากงานค้าง "รอตัดสิน" แล้วไปโผล่แท็บ "ค้างเช็ก" ต้องกดซ้ำอีกที
        if (tab) App.pending = { page: b.dataset.go, tab: tab };
        App.go(b.dataset.go);
      };
    });
  },

  greet() {
    const h = new Date().getHours();
    const word = h < 12 ? 'สวัสดีตอนเช้า' : h < 17 ? 'สวัสดีตอนบ่าย' : 'สวัสดีตอนเย็น';
    return `${word} ${UI.esc(Store.get('name') || '')}`;
  },

  // ── ผู้ดูแลระบบและผู้ฝึกสอน ───────────────────────────────
  staff() {
    const d = this.data;
    const mine = d.role === 'trainer';

    return `
      ${this.strip(d.strip)}
      <div class="two">
        ${this.todayPanel(d.classes, { title: 'ตารางวันนี้', showTrainer: !mine, go: 'attendance', tab: 'unchecked' })}
        ${this.queuePanel(d.jobs, mine ? 'งานค้างของฉัน' : 'ต้องจัดการ',
                          mine ? '' : 'เรียงตามความเร่ง')}
      </div>`;
  },

  // ── แถบตัวเลขบนสุด ────────────────────────────────────────
  // กรอบเดียวแบ่งช่องด้วยเส้น เพราะตัวเลขพวกนี้อ่านเทียบกันเสมอ
  // ช่องที่มีของค้างขึ้นสีเตือนทั้งช่อง ช่องที่ไม่มีอะไรค้างเป็นสีปกติ
  strip(cells) {
    if (!cells || !cells.length) return '';
    return `<div class="lstrip">${cells.map(c => {
      let v = c.fmt === 'money' ? UI.money(c.v) : c.v;
      if (c.when) v = this.whenLabel(c.when);
      const tone = c.tone === 'alert' ? ' lstrip__i--alert' : '';
      const num  = c.tone === 'warn' ? ' lstrip__v--warn' : '';
      return `<div class="lstrip__i${tone}">
        <span class="lstrip__k">${UI.esc(c.k)}</span>
        <span class="lstrip__v${num}">${UI.esc(v)}</span>
        <span class="lstrip__n">${UI.esc(c.sub || '')}</span>
      </div>`;
    }).join('')}</div>`;
  },

  // "พฤ. 09:00" — วันสั้น ๆ กับเวลา สำหรับคาบถัดไปของผู้ปกครอง
  whenLabel(w) {
    const DAYS = ['อา.', 'จ.', 'อ.', 'พ.', 'พฤ.', 'ศ.', 'ส.'];
    const p = String(w.date).split('-').map(Number);
    const dow = DAYS[new Date(p[0], p[1] - 1, p[2]).getDay()];
    return (String(w.date) === UI.today() ? 'วันนี้' : dow) + ' ' + w.startTime;
  },

  // "พฤหัสบดี 26 พ.ย." — วันในสัปดาห์เต็มกับวันที่ ไม่ใส่ปี เพราะหัวแผงเป็นของวันนี้อยู่แล้ว
  dayLabel(iso) {
    const WD = ['อาทิตย์', 'จันทร์', 'อังคาร', 'พุธ', 'พฤหัสบดี', 'ศุกร์', 'เสาร์'];
    const p = String(iso).split('-').map(Number);
    return WD[new Date(p[0], p[1] - 1, p[2]).getDay()] + ' ' + UI.thaiDate(iso, 'short').split(' ').slice(0, 2).join(' ');
  },

  // ── ตารางวันนี้ ───────────────────────────────────────────
  // หนึ่งแถวคือหนึ่งคาบสอน รูปเด็กอยู่ท้ายแถว ข้อควรระวังเรื่องสุขภาพขึ้นสีเตือนในบรรทัดเดียวกัน
  todayPanel(classes, o) {
    const head = `${o.title} · ${UI.esc(this.dayLabel(this.data.today))}
      <span>${classes.length} คาบ</span>`;

    if (!classes.length) {
      return `<div class="panel"><div class="panel__h">${head}</div>
        <p class="qrow__empty">วันนี้ไม่มีคาบ</p></div>`;
    }

    return `<div class="panel">
      <div class="panel__h">${head}</div>
      ${classes.map(c => {
        const who = [o.showTrainer ? (c.trainerName || '—') : '',
                     c.kids.join(' '), c.location].filter(Boolean).map(UI.esc).join(' · ');
        const chk = o.go === 'attendance'
          ? ` · <span>เช็กแล้ว ${c.checked}/${c.kids.length}</span>` : '';
        return `<button class="qrow" data-go="${o.go}" data-tab="${o.tab || ''}">
          <span class="qrow__b"><b>${UI.esc(c.startTime)}–${UI.esc(c.endTime)}</b> ${
            UI.esc(c.courseName || 'ไม่ระบุคอร์ส')}
            <small>${who}${c.alerts.length
              ? ` <span class="warn">${UI.esc(c.alerts.join(' · '))}</span>` : ''}${chk}</small></span>
          <span class="qface">${c.kids.map(k => UI.face(k, 24)).join('')}</span>
        </button>`;
      }).join('')}
    </div>`;
  },

  // ── งานค้าง ───────────────────────────────────────────────
  // ลำดับมาจากหลังบ้าน ซึ่งเป็นที่ที่รู้ว่าแต่ละเรื่องด่วนแค่ไหนจริง ๆ
  // ป้ายท้ายแถว: แดง = ติดอยู่ ต้องรีบ · เหลือง = ค้างอยู่ · เขียว = แค่แจ้งให้รู้
  queuePanel(jobs, title, note) {
    const head = `${title}${note ? ` <span>${note}</span>` : ''}`;

    if (!jobs || !jobs.length) {
      return `<div class="panel"><div class="panel__h">${head}</div>
        <p class="qrow__empty">ไม่มีงานค้าง เคลียร์หมดแล้ว</p></div>`;
    }

    const TONE = { alert: 'bad', warn: 'warn', ok: 'ok' };
    const rows = jobs.slice().sort((a, b) => (a.rank || 99) - (b.rank || 99));

    return `<div class="panel">
      <div class="panel__h">${head}</div>
      ${rows.map(j => `
        <button class="qrow" data-go="${UI.esc(j.page)}" data-tab="${UI.esc(j.tab || '')}">
          <span class="qrow__b">${UI.esc(j.label)}${(() => {
            const sub = this.jobSub(j);
            return sub ? `<small>${UI.esc(sub)}</small>` : '';
          })()}</span>
          <span class="qrow__n qrow__n--${TONE[j.tone] || 'warn'}">${
            j.fmt === 'money' ? UI.money(j.n) : j.n}</span>
        </button>`).join('')}
    </div>`;
  },

  // คำอธิบายใต้ชื่องาน บางอันหลังบ้านส่งมาเป็นวันที่หรือช่วงเวลา ต้องแปลงเป็นข้อความไทยที่นี่
  jobSub(j) {
    if (j.oldest) {
      return 'เก่าสุด ' + UI.thaiDate(j.oldest, 'short') + ' · ' + j.age + ' วัน';
    }
    if (j.slots) {
      return j.slots.map(x => this.whenLabel(x)).join(' · ');
    }
    return j.sub || '';
  },

  // ── ผู้ปกครอง ─────────────────────────────────────────────
  // ไม่มีงานค้างให้เคลียร์ คำถามคือนัดหน้าเมื่อไหร่ ลูกเรียนถึงไหน
  // และต้องจ่ายอะไรอีกไหม จึงใช้โครงเดียวกัน แต่แผงขวาเป็นบุตรหลาน
  parent() {
    const d = this.data;

    return `
      ${this.strip(d.strip)}
      <div class="two">
        <div class="two__col">
          ${this.todayPanel(d.classes, { title: 'ตารางเรียนวันนี้', showTrainer: true, go: 'calendar' })}
          ${this.nextPanel(d.next)}
        </div>
        ${this.kidsPanel(d.children)}
      </div>`;
  },

  // นัดถัดไป ไว้ใต้ตารางวันนี้ เพราะวันที่ไม่มีคาบ แผงบนจะว่าง
  // ผู้ปกครองยังต้องรู้ว่าหน้าเมื่อไหร่
  nextPanel(next) {
    return `<div class="panel">
      <div class="panel__h">นัดถัดไป</div>
      ${next.length ? next.map(n => `
        <button class="qrow" data-go="calendar">
          <span class="qrow__b"><b>${UI.esc(UI.thaiDate(n.date, 'short'))} ${UI.esc(n.startTime)}</b> ${
            UI.esc(n.courseName)}
            <small>${UI.esc(n.childName)}${n.location ? ' · ' + UI.esc(n.location) : ''}</small></span>
          ${n.isToday ? '<span class="qrow__n qrow__n--ok">วันนี้</span>' : ''}
        </button>`).join('')
        : '<p class="qrow__empty">ยังไม่มีนัดที่ลงไว้ ติดต่อศูนย์เพื่อนัดวันเรียน</p>'}
    </div>`;
  },

  // บุตรหลาน: ชื่อ คอร์ส เหลือกี่คาบ และแถบความคืบหน้าสองชั้น
  // เขียวเข้มสอนไปแล้ว เขียวอ่อนนัดไว้แล้วแต่ยังไม่ถึงวัน
  kidsPanel(children) {
    return `<div class="panel">
      <div class="panel__h">บุตรหลานของฉัน</div>
      ${children.length ? children.map(c => `
        <div class="qrow">
          <span class="qrow__kid">
            ${UI.face(c.name, 28)}
            <span class="qrow__b">${UI.esc(c.name)}
              ${c.courses.length ? c.courses.map(x => {
                const total = x.total || 1;
                const left  = Math.max(0, (x.total || 0) - (x.taught || 0));
                return `<small>${UI.esc(x.courseName)} · เรียนแล้ว ${x.taught}/${x.total} · เหลือ ${left} คาบ</small>
                  <span class="bar qrow__prog" role="img"
                    aria-label="${UI.esc(x.courseName)} เรียนแล้ว ${x.taught} จาก ${x.total} ครั้ง">
                    <span class="bar__done" style="width:${(x.taught / total) * 100}%"></span>
                    <span class="bar__booked" style="width:${(x.booked / total) * 100}%"></span>
                  </span>`;
              }).join('') : '<small>ยังไม่ได้ลงคอร์ส</small>'}</span>
          </span>
        </div>`).join('') : '<p class="qrow__empty">ยังไม่มีข้อมูลบุตรหลาน</p>'}
    </div>`;
  },
};
