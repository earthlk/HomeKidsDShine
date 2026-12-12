// ============================================================
// Homey Kids D Shine — courses.js
// คอร์สและการลงทะเบียน
// ============================================================

const Courses = {

  data:   { courses: [], enrollments: [], children: [], canEdit: false },
  tab:    'catalog',      // หน้านี้คือหน้าคอร์ส จึงเริ่มที่มุมมองตามคอร์ส
  query:  '',
  state:  'all',          // ตัวกรองตามสถานะของรายการลงทะเบียน
  cat:    'all',          // ตัวกรองตามหมวดของคอร์ส

  async render(el) {
    const res = await API.cached('getCourseBoard');
    if (!res.ok) {
      el.innerHTML = `<div class="card"><div class="notice notice--error">${UI.esc(res.message)}</div></div>`;
      return;
    }

    this.data = res.data;
    this.paint(el);
  },

  paint(el) {
    const d = this.data;

    // ผู้ปกครองเห็นเฉพาะคอร์สของบุตรหลาน ไม่ต้องมีแท็บให้สลับ
    // ผู้ฝึกสอนเห็นแค่ภาพรวมคอร์ส หลังบ้านไม่ส่งรายการลงทะเบียนรายคนมา
    // จึงไม่ต้องมีแท็บให้สลับ เพราะอีกแท็บจะว่างเปล่าเสมอ
    if (d.mode === 'trainer') this.tab = 'catalog';
    if (d.mode === 'parent')  this.tab = 'enrollments';

    const nKids = Object.keys(d.enrollments.reduce((m, e) => { m[e.childId] = 1; return m; }, {})).length;
    const tabs = d.canEdit ? `
      <div class="segbar" role="tablist">
        <button class="segbar__btn${this.tab === 'catalog' ? ' is-on' : ''}"
          data-tab="catalog" role="tab">
          ตามคอร์ส <span class="segbar__count">${d.courses.length}</span>
        </button>
        <button class="segbar__btn${this.tab === 'enrollments' ? ' is-on' : ''}"
          data-tab="enrollments" role="tab">
          ตามเด็ก <span class="segbar__count">${nKids}</span>
        </button>
        <button class="segbar__btn${this.tab === 'byTrainer' ? ' is-on' : ''}"
          data-tab="byTrainer" role="tab">
          ตามผู้สอน <span class="segbar__count">${(d.byTrainer || []).length}</span>
        </button>
      </div>` : '';

    // แถวเดียว ซ้ายคือแท็บมุมมอง ขวาคือค้นหา ตัวกรอง และปุ่มสร้างรายการ
    // ตัวกรองสถานะ/หมวดเป็นเมนูเลือกเหมือนหน้าอื่น ไม่เปิดเป็นอีกแถวของปุ่มกด
    const bar = d.canEdit ? `
      <div class="ftools">
        ${tabs}
        <div class="ftools__right">
          <input class="field__input ftools__q" id="courseSearch"
            type="search" placeholder="ค้นหาเด็กหรือคอร์ส"
            value="${UI.esc(this.query)}">
          ${this.tab === 'enrollments' ? this.filterSel() : ''}
          ${this.tab === 'catalog'     ? this.catSel()    : ''}
          <button class="btn btn--ghost btn--sm" data-act="new-course">เพิ่มคอร์ส</button>
          <button class="btn btn--primary btn--sm" data-act="new-enroll">ลงทะเบียน</button>
        </div>
      </div>` : '';

    el.innerHTML = `
      ${bar}
      <div id="courseList"></div>`;

    const box = el.querySelector('#courseSearch');
    if (box) UI.suggest(box, () => {
      const d = Courses.data, out = [];
      if (Courses.tab === 'catalog')   d.courses.forEach(c => out.push(c.name, c.category));
      if (Courses.tab === 'byTrainer') (d.byTrainer || []).forEach(t => out.push(t.name, ...t.courses.map(c => c.name)));
      if (Courses.tab === 'enrollments') d.enrollments.forEach(e =>
        out.push(e.childName, e.childFullName, e.courseName, e.trainerName));
      return out;
    });
    if (box) box.addEventListener('input', e => {
      Courses.query = e.target.value;
      Courses.paintList();
    });

    const catSel = el.querySelector('#courseCat');
    if (catSel) catSel.onchange = () => { Courses.cat = catSel.value; Courses.paintList(); };

    const stSel = el.querySelector('#courseState');
    if (stSel) stSel.onchange = () => { Courses.state = stSel.value; Courses.paintList(); };

    el.querySelectorAll('[data-tab]').forEach(b => {
      b.onclick = () => { Courses.tab = b.dataset.tab; Courses.paint(el); };
    });

    el.querySelectorAll('[data-act]').forEach(b => {
      b.onclick = () => {
        if (b.dataset.act === 'new-course') Courses.openCourseForm();
        if (b.dataset.act === 'new-enroll') Courses.openEnrollForm();
      };
    });

    this.paintList();
  },

  // ตัวกรองตามสถานะ บอกจำนวนในแต่ละกลุ่มไว้ในตัวเลือกเลย
  filterSel() {
    const all  = this.data.enrollments;
    const noT  = all.filter(e => !e.trainerId && e.state !== 'closed').length;
    const groups = [
      ['all',       'ทั้งหมด',    all.length],
      ['active',    'กำลังเรียน', all.filter(e => e.state === 'active').length],
      ['completed', 'เรียนจบ',    all.filter(e => e.state === 'completed').length],
      ['closed',    'ปิดรายการ',  all.filter(e => e.state === 'closed').length],
    ];

    // ขึ้นเฉพาะตอนที่มีจริง เพราะเป็นของค้างที่ต้องเคลียร์ ไม่ใช่ตัวกรองถาวร
    if (noT) groups.push(['noTrainer', 'ยังไม่มีผู้สอน', noT]);

    return this.selWrap('สถานะ', 'courseState', groups, this.state);
  },

  // ตัวกรองตามหมวด สร้างจากหมวดที่มีอยู่จริง ไม่ได้กำหนดตายตัว
  // คอร์สที่ไม่ได้ระบุหมวดจะรวมอยู่ในกลุ่มไม่ระบุหมวด
  catSel() {
    const counts = {};
    this.data.courses.forEach(c => {
      const k = String(c.category || '').trim() || '—';
      counts[k] = (counts[k] || 0) + 1;
    });

    const names = Object.keys(counts).sort((a, b) => a.localeCompare(b, 'th'));
    if (names.length < 2) return '';     // มีหมวดเดียวก็ไม่ต้องมีตัวกรอง

    const groups = [['all', 'ทั้งหมด', this.data.courses.length]]
      .concat(names.map(n => [n, n === '—' ? 'ไม่ระบุหมวด' : n, counts[n]]));

    return this.selWrap('หมวด', 'courseCat', groups, this.cat);
  },

  selWrap(label, id, groups, cur) {
    return `<label class="whosel"><span class="whosel__k">${label}</span>
      <select class="field__input" id="${id}">${groups.map(([v, l, n]) =>
        `<option value="${UI.esc(v)}"${cur === v ? ' selected' : ''}>${UI.esc(l)} (${n})</option>`
      ).join('')}</select></label>`;
  },

  paintList() {
    const box = document.getElementById('courseList');
    if (!box) return;

    if (this.tab === 'catalog')   { this.paintCatalog(box); return; }
    if (this.tab === 'byTrainer') { this.paintTrainers(box); return; }

    // ผู้ปกครอง: หนึ่งคอร์สต่อหนึ่งการ์ด ไม่รวมเป็นการ์ดเด็กยาวๆ เมื่อลูกเรียนหลายคอร์ส
    if (this.data.mode === 'parent') { this.paintParent(box); return; }

    const rows = this.filterRows(this.data.enrollments);
    // แยกกรณีไม่มีข้อมูลเลย กับกรองแล้วไม่เจอ เพราะทางแก้ต่างกัน
    if (!rows.length) {
      box.innerHTML = this.data.enrollments.length
        ? UI.empty('ไม่พบรายการที่ค้นหา', 'ลองพิมพ์คำอื่น หรือเปลี่ยนตัวกรองสถานะ')
        : UI.empty('ยังไม่มีการลงทะเบียน',
            this.data.canEdit
              ? 'กดปุ่มลงทะเบียนเพื่อจับคู่เด็กกับคอร์ส ระบบจะเริ่มนับจำนวนครั้งให้อัตโนมัติ'
              : 'ติดต่อผู้ดูแลศูนย์เพื่อลงทะเบียนคอร์ส');
      return;
    }

    // จัดกลุ่มตามเด็ก หนึ่งการ์ดคือหนึ่งคน เห็นทุกคอร์สที่เรียนอยู่ในที่เดียว
    const byKid = {}, order = [];
    rows.forEach(e => {
      const k = String(e.childId);
      if (!byKid[k]) { byKid[k] = []; order.push(k); }
      byKid[k].push(e);
    });

    // เด็กที่เรียนมากที่สุดขึ้นก่อน (นับจากคาบที่สอนแล้วรวมทุกคอร์ส)
    const taught = k => byKid[k].reduce((n, e) => n + (e.done || 0), 0);
    order.sort((a, b) => taught(b) - taught(a));

    box.innerHTML = '<div class="kgrid">' + order.map(k => this.kidCardAdmin(byKid[k])).join('') + '</div>';
    this.bindExpand(box);

    box.querySelectorAll('[data-history]').forEach(c => {
      c.onclick = () => Courses.openHistory(c.dataset.history);
    });

    // ลงนัดจากหน้าคอร์สได้เลย ไม่ต้องข้ามไปหน้าปฏิทินแล้วค้นหาเด็กใหม่
    box.querySelectorAll('[data-book]').forEach(b => {
      b.onclick = (ev) => { ev.stopPropagation(); Courses.book(b.dataset.book); };
    });

    box.querySelectorAll('[data-trainer]').forEach(b => {
      b.onclick = (ev) => { ev.stopPropagation(); Courses.openTrainerForm(b.dataset.trainer); };
    });
  },

  // ปุ่มขยาย/ย่อการ์ด ใช้ร่วมกันทุกการ์ด การ์ดจะมีส่วนที่ซ่อนอยู่ (.xmore) เปิดเมื่อการ์ดมี .is-open
  // กดที่หัวการ์ดก็ขยายได้เหมือนกัน เพื่อให้เป้ากดใหญ่พอบนมือถือ
  xbtn(openLabel, closeLabel) {
    return `<button type="button" class="linkbtn xbtn" data-expand aria-expanded="false"
      data-lo="${UI.esc(openLabel)}" data-lc="${UI.esc(closeLabel || 'ย่อ')}"><span>${UI.esc(openLabel)}</span><i aria-hidden="true"></i></button>`;
  },

  bindExpand(box) {
    box.querySelectorAll('[data-expand]').forEach(b => {
      const card = b.closest('.kcard,.ccard');
      const flip = () => {
        const on = card.classList.toggle('is-open');
        b.setAttribute('aria-expanded', on ? 'true' : 'false');
        b.firstChild.textContent = on ? b.dataset.lc : b.dataset.lo;
      };
      b.onclick = (ev) => { ev.stopPropagation(); flip(); };
      const head = card.querySelector('[data-xhead]');
      if (head) head.onclick = (ev) => { if (!ev.target.closest('button,a')) flip(); };
    });
  },

  // ── หน้าของผู้ปกครอง ──────────────────────────────────────
  // การ์ดแยกตามคอร์สของลูกแต่ละคน แล้วตามด้วยคอร์สอื่นที่ศูนย์เปิดสอนแต่ยังไม่ได้ลงทะเบียน
  paintParent(box) {
    const rows = this.data.enrollments;
    const open = (this.data.courses || []);
    const mine = {};
    rows.forEach(e => { if (e.state !== 'closed') mine[String(e.courseId)] = true; });
    const others = open.filter(c => !mine[String(c.id)])
      .sort((a, b) => (b.trainers.length - a.trainers.length) || String(a.name).localeCompare(String(b.name), 'th'));

    const byKid = {}, order = [];
    rows.forEach(e => {
      const k = String(e.childId);
      if (!byKid[k]) { byKid[k] = []; order.push(k); }
      byKid[k].push(e);
    });
    // เรียนมากขึ้นก่อน ทั้งระดับเด็กและระดับคอร์ส
    const taught = list => list.reduce((n, e) => n + (e.done || 0), 0);
    order.sort((a, b) => taught(byKid[b]) - taught(byKid[a]));
    order.forEach(k => byKid[k].sort((a, b) =>
      ((a.state === 'closed') - (b.state === 'closed')) || (b.done - a.done)));

    const kids = order.map(k => {
      const list = byKid[k], c = list[0];
      return `
        <section class="xgroup">
          <div class="xhead">
            ${UI.face(c.childName, 36)}
            <div><b>${UI.esc(c.childName)}</b>
              <small>${UI.esc(c.childFullName)} · เรียนอยู่ ${list.filter(e => e.state === 'active').length} คอร์ส</small></div>
            ${this.feeChip(list)}
          </div>
          <div class="kgrid">${list.map(e => this.courseCardParent(e)).join('')}</div>
        </section>`;
    }).join('');

    const more = others.length ? `
        <section class="xgroup">
          <div class="xhead xhead--plain">
            <div><b>คอร์สอื่นที่เปิดสอน</b>
              <small>${others.length} คอร์ส · ยังไม่ได้ลงทะเบียน สนใจแจ้งศูนย์ได้เลย</small></div>
          </div>
          <div class="kgrid">${others.map(c => this.openCardParent(c)).join('')}</div>
        </section>` : '';

    box.innerHTML = (kids || UI.empty('ยังไม่มีการลงทะเบียน', 'ติดต่อผู้ดูแลศูนย์เพื่อลงทะเบียนคอร์ส')) + more;
    this.bindExpand(box);
    box.querySelectorAll('[data-history]').forEach(b => {
      b.onclick = (ev) => { ev.stopPropagation(); Courses.openHistory(b.dataset.history); };
    });
  },

  // การ์ดคอร์สที่ลูกเรียนอยู่ ปิดไว้เห็นความคืบหน้า ผู้สอน นัดถัดไป ขยายแล้วเห็นเต็ม
  courseCardParent(e) {
    const hist  = e.history || [];
    const today = UI.today();
    const next  = hist.filter(h => h.status === 'scheduled' && String(h.date) >= today)[0];
    const last  = hist.filter(h => h.status === 'completed' && (h.summary || h.note)).pop();
    const recent = hist.filter(h => h.status !== 'cancelled').slice(-5).reverse();
    const low   = e.state === 'active' && e.remaining > 0 && e.remaining <= 1;

    return `
      <article class="kcard kcard--family${e.state === 'closed' ? ' is-closed' : ''}">
        <div class="kcard__top kcard__top--course" data-xhead>
          <div class="kcard__id">
            <b>${UI.esc(e.courseName)}</b>
            <small>${UI.esc(e.childName)} · ผู้สอน ${UI.esc(e.trainerName || 'ยังไม่กำหนด')}</small>
          </div>
          <b class="${low ? 'is-low' : ''}">${this.leftText(e)}</b>
        </div>
        ${this.bar2(e.done, e.booked, e.totalSessions, e.state === 'closed')}
        <div class="prog__f">สอนแล้ว ${e.done} · นัดไว้ ${e.booked} · ทั้งหมด ${e.totalSessions}</div>
        <div class="fnext"><span>นัดถัดไป</span><b>${next
          ? UI.thaiDate(next.date, 'short') + ' ' + UI.esc(next.startTime || '') : 'ยังไม่มีนัด'}</b></div>

        <div class="xmore">
          <dl class="fcourse__facts">
            ${e.startDate ? `<div><dt>เริ่มเรียน</dt><dd>${UI.thaiDate(e.startDate, 'short')}</dd></div>` : ''}
            ${e.expireDate ? `<div><dt>ใช้ได้ถึง</dt><dd>${UI.thaiDate(e.expireDate, 'short')}</dd></div>` : ''}
            ${e.price ? `<div><dt>ราคา</dt><dd>${e.price.toLocaleString('th-TH')} บาท</dd></div>` : ''}
            <div><dt>สถานะ</dt><dd>${e.state === 'closed' ? 'ปิดรายการ' : e.state === 'completed' ? 'เรียนจบ' : 'กำลังเรียน'}</dd></div>
          </dl>
          ${last ? `<p class="fcourse__last"><b>คาบล่าสุด ${UI.thaiDate(last.date, 'short')}</b>${
            last.rating ? ' <span class="hrow__stars">' + '★'.repeat(Number(last.rating)) + '</span>' : ''}<br>${
            UI.esc(last.summary || last.note)}</p>` : ''}
          ${recent.length ? `<ul class="xlist">${recent.map(h => `
            <li><span>${UI.thaiDate(h.date, 'short')} ${UI.esc(h.startTime || '')}</span>${this.sessionChip(h.status)}</li>`).join('')}</ul>` : ''}
        </div>

        <div class="kcard__acts">
          ${this.xbtn('ดูรายละเอียด')}
          <button type="button" class="linkbtn" data-history="${UI.esc(e.id)}">ประวัติทั้งหมด</button>
        </div>
      </article>`;
  },

  // การ์ดคอร์สที่เปิดสอนแต่ลูกยังไม่ได้ลงทะเบียน
  openCardParent(c) {
    return `
      <article class="kcard kcard--family kcard--open">
        <div class="kcard__top kcard__top--course" data-xhead>
          <div class="kcard__id">
            <b>${UI.esc(c.name)}</b>
            <small>${UI.esc(c.category || 'ไม่ระบุหมวด')} · ${c.totalSessions} ครั้ง · ครั้งละ ${c.durationMin} นาที</small>
          </div>
          <span class="pchip">ยังไม่ได้ลงทะเบียน</span>
        </div>
        ${c.description ? `<p class="ccard__desc ccard__desc--clip">${UI.esc(c.description)}</p>` : ''}
        <div class="fnext"><span>ผู้สอน</span><b>${c.trainers.length
          ? UI.esc(c.trainers.join(', ')) : 'ศูนย์จะจัดผู้สอนให้'}</b></div>
        <div class="xmore">
          <dl class="fcourse__facts">
            <div><dt>ราคา</dt><dd>${c.price ? c.price.toLocaleString('th-TH') + ' บาท' : 'สอบถามศูนย์'}</dd></div>
            <div><dt>จำนวนครั้ง</dt><dd>${c.totalSessions} ครั้ง</dd></div>
            <div><dt>ครั้งละ</dt><dd>${c.durationMin} นาที</dd></div>
            ${c.totalSessions && c.price ? `<div><dt>ตกครั้งละ</dt><dd>${Math.round(c.price / c.totalSessions).toLocaleString('th-TH')} บาท</dd></div>` : ''}
          </dl>
        </div>
        <div class="kcard__acts">${this.xbtn('ดูรายละเอียด')}</div>
      </article>`;
  },

  filterRows(rows) {
    const q = this.query.trim().toLowerCase();
    return rows.filter(e => {
      if (this.state === 'noTrainer') {
        if (e.trainerId || e.state === 'closed') return false;
      } else if (this.state !== 'all' && e.state !== this.state) return false;
      if (!q) return true;
      return [e.childName, e.childFullName, e.courseName, e.trainerName]
        .some(v => String(v || '').toLowerCase().indexOf(q) >= 0);
    });
  },

  // ── การ์ดการลงทะเบียน ─────────────────────────────────────
  // เหลือกี่คาบ ข้อความเดียวกันทุกการ์ด
  leftText(e) {
    return e.state === 'closed' ? 'ปิดรายการ' : e.remaining <= 0 ? 'ครบแล้ว' : 'เหลือ ' + e.remaining + ' คาบ';
  },

  // ป้ายค่าเรียนรวมของเด็กคนหนึ่ง คิดเฉพาะรายการที่ยังเปิดอยู่
  feeChip(list) {
    const live = list.filter(e => e.state !== 'closed');
    if (live.some(e => e.feeStatus === 'noprice')) return '<span class="pchip pchip--alert">ยังไม่ตั้งราคา</span>';
    const due = live.reduce((n, e) => n + (e.due || 0), 0);
    return due ? `<span class="pchip pchip--warn">ค้าง ${due.toLocaleString('th-TH')}</span>`
               : '<span class="pchip pchip--ok">ชำระครบ</span>';
  },

  bar2(done, booked, total, off) {
    const t = total || 1;
    return `<div class="bar${off ? ' bar--off' : ''}" role="img" aria-label="สอนแล้ว ${done} จาก ${total} ครั้ง">
      <span class="bar__done" style="width:${done / t * 100}%"></span>
      <span class="bar__booked" style="width:${booked / t * 100}%"></span></div>`;
  },

  // การ์ดเด็กของผู้ดูแล ตาม Mockup แต่ยังมีปุ่มเปลี่ยนผู้สอนและลงนัดรายคอร์สอยู่
  kidCardAdmin(list) {
    const k    = list[0];
    const low  = list.some(e => e.state === 'active' && e.remaining > 0 && e.remaining <= 1);
    const live = list.filter(e => e.state === 'active').length;

    return `
      <article class="kcard${list.every(e => e.state === 'closed') ? ' is-closed' : ''}">
        <div class="kcard__top">
          ${UI.face(k.childName, 44)}
          <div class="kcard__id">
            <b>${UI.esc(k.childName)}</b>
            <small>${UI.esc(k.childFullName)}</small>
            <small>${list.length} คอร์ส${live ? ' · กำลังเรียน ' + live : ''}</small>
          </div>
          ${low ? '<span class="kcard__warn" title="มีคอร์สที่เหลือไม่เกิน 1 คาบ">!</span>' : ''}
        </div>

        <div class="kcard__courses">
          ${list.map(e => `
            <div class="prog" data-history="${UI.esc(e.id)}">
              <div class="prog__h"><span>${UI.esc(e.courseName)}</span>
                <b class="${e.state === 'active' && e.remaining <= 1 && e.remaining > 0 ? 'is-low' : ''}">${this.leftText(e)}</b></div>
              ${this.bar2(e.done, e.booked, e.totalSessions, e.state === 'closed')}
              <div class="prog__f prog__f--act">
                <span>สอนแล้ว ${e.done} · นัดไว้ ${e.booked} · ทั้งหมด ${e.totalSessions}
                  · ${e.trainerId ? UI.esc(e.trainerName) + (e.subCount ? ` (สอนแทน ${e.subCount})` : '')
                                  : '<em class="is-low">ยังไม่มีผู้สอน</em>'}</span>
                <span class="prog__btns">
                  ${e.state !== 'closed' ? `<button class="linkbtn" data-trainer="${UI.esc(e.id)}">${
                    e.trainerId ? 'เปลี่ยนผู้สอน' : 'กำหนดผู้สอน'}</button>` : ''}
                  ${this.canBook(e) ? `<button class="linkbtn" data-book="${UI.esc(e.id)}">ลงนัด</button>` : ''}
                </span>
              </div>
            </div>`).join('')}
        </div>

        <div class="kcard__foot">
          <span>${UI.esc(k.parentName || 'ยังไม่ระบุผู้ปกครอง')}${k.parentPhone ? ' · ' + UI.esc(k.parentPhone) : ''}</span>
          ${this.feeChip(list)}
        </div>
      </article>`;
  },

  // การ์ดของผู้ปกครอง มีที่ว่างมากเพราะเห็นแค่ลูกตัวเอง จึงใส่รายละเอียดเต็ม:
  // ผู้สอน นัดถัดไป และบันทึกคาบล่าสุด กดที่คอร์สเพื่อเปิดประวัติทั้งหมด
  kidCardParent(list) {
    const k     = list[0];
    const today = UI.today();

    return `
      <article class="kcard kcard--family">
        <div class="kcard__top">
          ${UI.face(k.childName, 52)}
          <div class="kcard__id">
            <b>${UI.esc(k.childName)}</b>
            <small>${UI.esc(k.childFullName)}</small>
            <small>เรียนอยู่ ${list.filter(e => e.state === 'active').length} คอร์ส</small>
          </div>
          ${this.feeChip(list)}
        </div>

        ${list.map(e => {
          const hist = e.history || [];
          const next = hist.filter(h => h.status === 'scheduled' && String(h.date) >= today)[0];
          const last = hist.filter(h => h.status === 'completed' && (h.summary || h.note)).pop();

          return `
            <section class="fcourse${e.state === 'closed' ? ' is-closed' : ''}" data-history="${UI.esc(e.id)}">
              <div class="prog__h"><span><b>${UI.esc(e.courseName)}</b></span>
                <b class="${e.state === 'active' && e.remaining > 0 && e.remaining <= 1 ? 'is-low' : ''}">${this.leftText(e)}</b></div>
              ${this.bar2(e.done, e.booked, e.totalSessions, e.state === 'closed')}
              <div class="prog__f">สอนแล้ว ${e.done} · นัดไว้ ${e.booked} · ทั้งหมด ${e.totalSessions}${
                e.price ? ' · ' + e.price.toLocaleString('th-TH') + ' บาท' : ''}</div>

              <dl class="fcourse__facts">
                <div><dt>ผู้สอนประจำ</dt><dd>${UI.esc(e.trainerName || 'ยังไม่กำหนด')}</dd></div>
                <div><dt>นัดถัดไป</dt><dd>${next
                  ? UI.thaiDate(next.date, 'short') + ' ' + UI.esc(next.startTime || '') : 'ยังไม่มีนัด'}</dd></div>
                ${e.startDate ? `<div><dt>เริ่มเรียน</dt><dd>${UI.thaiDate(e.startDate, 'short')}</dd></div>` : ''}
                ${e.expireDate ? `<div><dt>ใช้ได้ถึง</dt><dd>${UI.thaiDate(e.expireDate, 'short')}</dd></div>` : ''}
              </dl>

              ${last ? `<p class="fcourse__last"><b>คาบล่าสุด ${UI.thaiDate(last.date, 'short')}</b>${
                last.rating ? ' <span class="hrow__stars">' + '★'.repeat(Number(last.rating)) + '</span>' : ''}<br>${
                UI.esc(last.summary || last.note)}</p>` : ''}
              <button class="linkbtn">ดูประวัติทั้งหมด</button>
            </section>`;
        }).join('')}
      </article>`;
  },

  // การ์ดคอร์สของผู้ฝึกสอน เห็นรายชื่อเด็กทุกคนที่ตัวเองสอนอยู่ในคอร์สพร้อมความคืบหน้า
  // รายละเอียดเด็กหนึ่งคนสำหรับผู้ฝึกสอน ใช้ทั้งในการ์ดที่ขยายและในหน้าต่างรายละเอียดเต็ม
  tkidDetail(x) {
    const ahead = x.ahead || [];
    const log   = x.lastLog;
    return `
      <dl class="fcourse__facts">
        <div><dt>ชื่อเต็ม</dt><dd>${UI.esc(x.childFull || x.childName)}</dd></div>
        <div><dt>อายุ</dt><dd>${x.age === '' || x.age === undefined ? '—' : x.age + ' ปี'}${
          x.gender ? ' · ' + (x.gender === 'F' || x.gender === 'ญ' ? 'หญิง' : x.gender === 'M' || x.gender === 'ช' ? 'ชาย' : UI.esc(x.gender)) : ''}</dd></div>
        ${x.startDate ? `<div><dt>เริ่มเรียน</dt><dd>${UI.thaiDate(x.startDate, 'short')}</dd></div>` : ''}
        ${x.expireDate ? `<div><dt>ใช้ได้ถึง</dt><dd>${UI.thaiDate(x.expireDate, 'short')}</dd></div>` : ''}
        <div><dt>คอร์สเหลือ</dt><dd>${x.closed ? 'ปิดรายการ' : x.remaining <= 0 ? 'ครบแล้ว' : x.remaining + ' คาบ'}</dd></div>
        <div><dt>นัดไว้ทั้งหมด</dt><dd>${x.booked} คาบ</dd></div>
      </dl>
      ${ahead.length ? `<p class="tkid__h">คาบข้างหน้าของฉัน</p>
        <ul class="xlist">${ahead.map(a => `<li><span>${UI.thaiDate(a.date, 'short')} ${UI.esc(a.time || '')}</span><span>${
          UI.esc(a.location || '')}</span></li>`).join('')}</ul>` : ''}
      ${log ? `<p class="fcourse__last"><b>บันทึกล่าสุด ${UI.thaiDate(log.date, 'short')}</b><br>${
        UI.esc(log.summary || '—')}${log.skills ? '<br><small>ทักษะ: ' + UI.esc(log.skills) + '</small>' : ''}${
        log.nextGoal ? '<br><small>เป้าหมายคาบหน้า: ' + UI.esc(log.nextGoal) + '</small>' : ''}</p>`
        : '<p class="kcard__more">ยังไม่มีบันทึกคาบของฉัน</p>'}`;
  },

  courseCardTrainer(c) {
    const kids = c.kids || [];
    const SHOW = 3;
    const pend = kids.reduce((n, x) => n + (x.pending || 0), 0);

    return `
      <article class="kcard${c.active ? '' : ' is-closed'}">
        <div class="kcard__top kcard__top--course" data-xhead>
          <div class="kcard__id">
            <b>${UI.esc(c.name)}</b>
            <small>${UI.esc(c.category || 'ไม่ระบุหมวด')} · ${c.totalSessions} ครั้ง · ครั้งละ ${c.durationMin} นาที</small>
          </div>
          ${c.teaching ? '<span class="pchip pchip--ok">สอนอยู่</span>'
            : c.active ? '' : '<span class="pchip pchip--muted">ปิดการขาย</span>'}
        </div>

        ${c.description ? `<p class="ccard__desc">${UI.esc(c.description)}</p>` : ''}

        <div class="tstats">
          <span class="tstats__g"><em>งานของฉัน</em><span class="tstats__r">
            <span><b>${c.myDone || 0}</b>สอนแล้ว</span>
            <span><b class="${c.myUpcoming ? '' : 'is-none'}">${c.myUpcoming || 0}</b>นัดข้างหน้า</span>
            <span><b class="${pend ? 'is-low' : 'is-none'}">${pend}</b>รอบันทึก</span>
            <span><b>${c.enrolled || 0}</b>เด็กทั้งคอร์ส</span>
          </span></span>
        </div>

        ${kids.length ? `
          <div class="kcard__mini kcard__mini--roomy">
            <p class="tkid__h">เด็กที่ฉันสอนในคอร์สนี้ ${kids.length} คน</p>
            ${kids.map((x, i) => `
              <div class="tkid${i >= SHOW ? ' xmore' : ''}">
                <div class="mini">
                  ${UI.face(x.childName, 22)}<span class="mini__n">${UI.esc(x.childName)}</span>
                  ${this.bar2(x.done, x.booked, x.total, x.closed)}
                  <span class="mini__r${x.remaining <= 1 && !x.closed ? ' is-low' : ''}">${
                    x.closed ? 'ปิด' : x.remaining <= 0 ? 'ครบ' : x.remaining}</span>
                </div>
                <p class="tkid__m">
                  เรียนไป ${x.done} จาก ${x.total} · ฉันสอน ${x.myDone}
                  ${x.pending ? ` · <span class="is-low">รอบันทึก ${x.pending}</span>` : ''}
                  · ${x.nextDate ? 'นัดถัดไป ' + UI.thaiDate(x.nextDate, 'short') + ' ' + UI.esc(x.nextTime || '')
                                 : 'ยังไม่มีนัดถัดไป'}</p>
                ${x.alerts && x.alerts.length ? `<p class="acard__alert">${UI.esc(x.alerts.join(' · '))}</p>` : ''}
                <div class="xmore tkid__d">${this.tkidDetail(x)}</div>
              </div>`).join('')}
          </div>` : '<p class="kcard__more">ยังไม่มีเด็กในคอร์สนี้ที่ฉันได้รับมอบหมาย</p>'}

        <div class="kcard__acts">
          ${kids.length ? this.xbtn(kids.length > SHOW ? 'ดูเด็กทั้งหมดพร้อมรายละเอียด' : 'ดูรายละเอียดเด็ก', 'ย่อ') : ''}
          <button type="button" class="linkbtn" data-detail="${UI.esc(c.id)}">รายละเอียดเต็ม</button>
        </div>
      </article>`;
  },

  enrollCard(e) {
    const total = e.totalSessions || 1;

    // เตือนเมื่อเหลือน้อย เพราะเป็นจังหวะที่ต้องชวนต่อคอร์ส
    const low = e.state === 'active' && e.remaining > 0 && e.remaining <= 2;

    return `
      <article class="ecard ${low ? 'ecard--low' : ''}${e.state === 'closed' ? ' ecard--closed' : ''}"
        data-history="${UI.esc(e.id)}">
        <div class="ecard__head">
          <div>
            <h3 class="ecard__child">${UI.esc(e.childName)}</h3>
            <p class="ecard__course">${UI.esc(e.courseName)}</p>
            ${/* ค่าที่ระบบเดามาจากคาบที่ลงไว้ไม่ติดป้ายบนการ์ด เพราะเกือบทุกใบจะติด
                  แล้วกลายเป็นข้อความที่ทุกคนเรียนรู้ที่จะมองข้าม
                  คำอธิบายไปอยู่ในกล่องเปลี่ยนผู้สอน ตรงจุดที่ต้องตัดสินใจจริง */
              this.data.canEdit ? `<p class="ecard__trainer">${
              e.trainerId
                ? 'ผู้สอน ' + UI.esc(e.trainerName) +
                  (e.subCount ? ` · <span class="ecard__sub">มีคนสอนแทน ${e.subCount} คาบ</span>` : '')
                : '<span class="ecard__sub">ยังไม่ได้กำหนดผู้สอน</span>'
            }</p>` : ''}
          </div>
          ${this.stateChip(e.state)}
        </div>

        <div class="bar" role="img"
          aria-label="สอนแล้ว ${e.done} จาก ${total} ครั้ง">
          <span class="bar__done" style="width:${(e.done / total) * 100}%"></span>
          <span class="bar__booked" style="width:${(e.booked / total) * 100}%"></span>
        </div>

        <div class="tally">
          <div class="tally__item">
            <span class="tally__num tally__num--done">${e.done}</span>
            <span class="tally__label">สอนแล้ว</span>
          </div>
          <div class="tally__item">
            <span class="tally__num tally__num--booked">${e.booked}</span>
            <span class="tally__label">นัดแล้ว</span>
          </div>
          <div class="tally__item">
            <span class="tally__num${low ? ' tally__num--low' : ''}">${e.remaining}</span>
            <span class="tally__label">คงเหลือ</span>
          </div>
          <div class="tally__item">
            <span class="tally__num tally__num--muted">${total}</span>
            <span class="tally__label">ทั้งหมด</span>
          </div>
        </div>

        <div class="ecard__bottom">
          <p class="ecard__foot">
            ${/* ไม่ต้องบอกเปอร์เซ็นต์ซ้ำ แถบข้างบนบอกไปแล้ว
                 บรรทัดนี้เก็บไว้ให้ข้อมูลที่แถบบอกไม่ได้ */''}
            ${e.startDate ? 'ลงทะเบียน ' + UI.thaiDate(e.startDate, 'short') : ''}
            ${e.price ? ' · ' + e.price.toLocaleString() + ' บาท' : ''}
          </p>
          <span class="ecard__btns">
            ${this.data.canEdit && e.state !== 'closed'
              ? `<button class="btn btn--ghost btn--sm" data-trainer="${UI.esc(e.id)}">${
                  e.trainerId ? 'เปลี่ยนผู้สอน' : 'กำหนดผู้สอน'}</button>`
              : ''}
            ${this.data.canEdit && e.state === 'active' && e.remaining > 0
              ? `<button class="btn btn--ghost btn--sm" data-book="${UI.esc(e.id)}">ลงนัด</button>`
              : ''}
          </span>
        </div>
      </article>`;
  },

  // นัดเพิ่มได้เมื่อรายการยังเปิดอยู่และยังเหลือครั้ง
  // เงื่อนไขเดียวกับที่หลังบ้านตรวจ จะได้ไม่ขึ้นปุ่มที่กดแล้วโดนปฏิเสธ
  canBook(e) {
    return this.data.canEdit && e.state === 'active' && e.remaining > 0;
  },

  // ── มุมมองตามผู้สอน ───────────────────────────────────────
  // คำถามที่หน้านี้ต้องตอบคือใครงานล้นใครยังว่าง และแต่ละคนถืออะไรอยู่
  // จึงเรียงตามจำนวนเด็ก และให้คนที่ยังไม่มีงานอยู่ท้ายแต่ยังต้องเห็น
  // ไม่ใช้ค่าเฉลี่ยหรือคะแนนรวม เพราะคนแบ่งงานต้องเห็นของจริงว่าถืออะไร
  paintTrainers(box) {
    const list = this.data.byTrainer || [];
    if (!list.length) {
      box.innerHTML = UI.empty('ยังไม่มีผู้ฝึกสอน',
        'เพิ่มผู้ฝึกสอนในหน้าผู้ฝึกสอนก่อน แล้วค่อยกำหนดว่าใครสอนคอร์สไหน');
      return;
    }

    const q = this.query.trim().toLowerCase();
    const rows = q
      ? list.filter(t => [t.name].concat(t.courses.map(c => c.name))
          .some(v => String(v || '').toLowerCase().indexOf(q) >= 0))
      : list;

    if (!rows.length) {
      box.innerHTML = UI.empty('ไม่พบผู้สอนที่ค้นหา', 'ลองพิมพ์ชื่อผู้สอนหรือชื่อคอร์ส');
      return;
    }

    // ผู้สอนที่สอนมากที่สุดขึ้นก่อน (คาบที่สอนแล้ว) ส่วนแถวที่ยังไม่ระบุผู้สอนไปท้ายสุด
    rows.sort((a, b) => (Number(!b.assigned) - Number(!a.assigned)) * -1 ||
      ((b.done || 0) - (a.done || 0)) || ((b.kids || 0) - (a.kids || 0)) ||
      String(a.name).localeCompare(String(b.name), 'th'));

    const live = this.data.enrollments.filter(e => e.state === 'active');

    box.innerHTML = '<div class="pgrid">' + rows.map(t => {
      const idle = t.kids === 0;
      const mine = live.filter(e => String(e.trainerId || '') === String(t.id || ''))
        .sort((a, b) => (b.done - a.done) || String(a.childName).localeCompare(String(b.childName), 'th'));

      return `
      <article class="ccard kcard${idle ? ' ccard--off' : ''}">
        <div class="ecard__head" data-xhead>
          <div>
            <h3 class="ecard__child">${UI.esc(t.name)}</h3>
            <p class="ecard__course">${t.assigned
              ? (idle ? 'ยังไม่ได้ถือคอร์สไหนเลย'
                      : `ถือ ${t.courses.length} คอร์ส · เด็ก ${t.kids} คน`)
              : 'การลงทะเบียนที่ยังไม่ได้ระบุว่าใครสอน'}</p>
          </div>
          ${idle ? '<span class="pchip pchip--ok">ว่างรับงาน</span>' : ''}
          ${!t.assigned ? '<span class="pchip pchip--warn">ต้องกำหนดผู้สอน</span>' : ''}
        </div>

        ${t.courses.length ? `<div class="tlist">
          ${t.courses.map(c => {
            const total = c.total || 1;
            return `
            <div class="prog">
              <div class="prog__k">
                <span class="prog__name">${UI.esc(c.name)}</span>
                <span class="prog__n">เด็ก ${c.kids} · ${c.done}/${c.total} คาบ</span>
              </div>
              <div class="bar" role="img"
                aria-label="${UI.esc(c.name)} สอนแล้ว ${c.done} จาก ${c.total} คาบ">
                <span class="bar__done" style="width:${(c.done / total) * 100}%"></span>
              </div>
            </div>`;
          }).join('')}
        </div>` : ''}

        <div class="tally">
          <div class="tally__item">
            <span class="tally__num">${t.courses.length}</span>
            <span class="tally__label">คอร์ส</span>
          </div>
          <div class="tally__item">
            <span class="tally__num">${t.kids}</span>
            <span class="tally__label">เด็ก</span>
          </div>
          <div class="tally__item">
            <span class="tally__num tally__num--booked">${t.upcoming}</span>
            <span class="tally__label">นัดข้างหน้า</span>
          </div>
          <div class="tally__item">
            <span class="tally__num tally__num--muted">${Math.max(0, t.total - t.done)}</span>
            <span class="tally__label">ยังต้องสอน</span>
          </div>
        </div>

        ${mine.length ? `<div class="xmore xkids">
          ${mine.map(e => `
            <div class="mini">
              ${UI.face(e.childName, 22)}<span class="mini__n">${UI.esc(e.childName)} · ${UI.esc(e.courseName)}</span>
              ${this.bar2(e.done, e.booked, e.totalSessions, false)}
              <span class="mini__r${e.remaining <= 1 ? ' is-low' : ''}">${e.remaining <= 0 ? 'ครบ' : e.remaining}</span>
            </div>`).join('')}
        </div>` : ''}

        <div class="kcard__acts">
          ${mine.length ? this.xbtn('ดูเด็กในความดูแล ' + mine.length + ' คน', 'ย่อรายชื่อ') : ''}
          ${t.assigned ? `<button type="button" class="linkbtn" data-tdetail="${UI.esc(t.id)}">รายละเอียดผู้สอน</button>
` : ''}
          ${!t.assigned ? `<button class="btn btn--ghost btn--sm" data-unassigned="1">ดูรายการที่ยังไม่มีผู้สอน</button>` : ''}
        </div>
      </article>`;
    }).join('') + '</div>';
    this.bindExpand(box);

    box.querySelectorAll('[data-tdetail]').forEach(b => {
      b.onclick = () => Courses.openTrainerSheet(b.dataset.tdetail);
    });

    box.querySelectorAll('[data-tkids]').forEach(b => {
      b.onclick = () => {
        Courses.tab = 'enrollments'; Courses.state = 'all'; Courses.query = b.dataset.tkids;
        Courses.paint(document.getElementById('page'));
      };
    });

    box.querySelectorAll('[data-unassigned]').forEach(b => {
      b.onclick = () => {
        Courses.tab   = 'enrollments';
        Courses.state = 'noTrainer';
        Courses.query = '';
        Courses.paint(document.getElementById('page'));
      };
    });
  },

  // ── เปลี่ยนผู้สอนประจำ ────────────────────────────────────
  // สองทางเลือกที่ต่างกันจริง จึงให้เห็นผลก่อนเลือก ไม่ใช่เดาจากชื่อปุ่ม
  openTrainerForm(id) {
    const e = this.data.enrollments.find(x => String(x.id) === String(id));
    if (!e) return;

    const options = (this.data.trainers || []).map(t =>
      `<option value="${UI.esc(t.id)}"${String(t.id) === String(e.trainerId) ? ' selected' : ''}>
        ${UI.esc(t.name)}</option>`).join('');

    // คาบที่นัดไว้ข้างหน้ามีกี่คาบ บอกให้รู้ก่อนว่าจะกระทบเท่าไร
    const today = UI.today();
    const ahead = (e.history || []).filter(h =>
      h.status === 'scheduled' && String(h.date) >= today).length;

    UI.openSheet(`
      <div class="dhead">
        <div>
          <h2 class="dhead__name">เปลี่ยนผู้สอนประจำ</h2>
          <p class="dhead__sub">${UI.esc(e.childName)} · ${UI.esc(e.courseName)}</p>
        </div>
      </div>

      <div class="field">
        <label class="field__label" for="t_trainer">ผู้สอนประจำ</label>
        <select class="field__input" id="t_trainer">
          <option value="">— เลือกผู้สอน —</option>
          ${options}
        </select>
        ${e.trainerId && !e.trainerSet
          ? `<p class="fhint">ตอนนี้ยังไม่เคยกำหนดไว้ ระบบเดาจากคาบที่ลงไว้ว่าเป็น
             ${UI.esc(e.trainerName)} กดบันทึกเพื่อยืนยันให้เป็นค่าจริง</p>` : ''}
      </div>

      <div class="picks">
        <label class="pick">
          <input type="radio" name="t_scope" value="future" checked>
          <span class="pick__b">
            <span class="pick__t">ย้ายคาบที่นัดไว้ข้างหน้าไปด้วย</span>
            <span class="pick__d">${ahead
              ? `คาบที่ยังไม่ถึง ${ahead} คาบจะเปลี่ยนเป็นผู้สอนคนใหม่
                 คาบไหนชนตารางของเขาจะข้ามไว้แล้วบอกให้รู้`
              : 'ตอนนี้ยังไม่มีคาบที่นัดไว้ข้างหน้า มีผลกับคาบที่นัดใหม่หลังจากนี้'}</span>
          </span>
        </label>
        <label class="pick">
          <input type="radio" name="t_scope" value="only">
          <span class="pick__b">
            <span class="pick__t">เปลี่ยนเฉพาะผู้สอนประจำ</span>
            <span class="pick__d">คาบที่นัดไว้แล้วยังเป็นของคนเดิม
              ใช้ตอนที่คนเดิมรับสอนให้จบรอบนี้ก่อน แล้วค่อยส่งต่อ</span>
          </span>
        </label>
      </div>

      <p class="fhint">คาบที่สอนไปแล้วไม่เปลี่ยน เพราะเป็นประวัติและผูกกับค่าสอนที่จ่ายไปแล้ว
        ถ้าแค่วันเดียวที่มีคนสอนแทน ให้ไปแก้ผู้สอนที่คาบนั้นในหน้าตารางนัดแทน</p>

      <div class="sheet__actions">
        <button class="btn btn--ghost" data-act="close">ยกเลิก</button>
        <button class="btn btn--primary" data-act="save" data-busy="กำลังบันทึก">บันทึก</button>
      </div>`);

    People.bindSheet({
      close: () => UI.closeSheet(),
      save:  () => Courses.saveTrainer(e.id),
    });
  },

  async saveTrainer(id) {
    const trainerId = People.val('t_trainer');
    if (!trainerId) { UI.toast('เลือกผู้สอนก่อน', 'error'); return; }

    const scope = document.querySelector('[name="t_scope"]:checked');
    const res = await API.call('setEnrollmentTrainer', {
      enrollmentId: id,
      trainerId:    trainerId,
      applyFuture:  !scope || scope.value === 'future',
    });

    if (!res.ok) { UI.toast(res.message, 'error'); return; }

    UI.closeSheet();

    // บอกผลตรง ๆ ว่าย้ายได้กี่คาบและคาบไหนย้ายไม่ได้เพราะอะไร
    // ถ้าเงียบไป คนสั่งจะเข้าใจว่าย้ายครบแล้วทั้งที่ยังมีคาบค้างอยู่กับคนเดิม
    const d = res.data;
    if (d.skipped && d.skipped.length) {
      UI.toast(`ย้ายให้ ${d.moved} คาบ อีก ${d.skipped.length} คาบย้ายไม่ได้ ` +
        `เพราะ${d.skipped[0].why} ต้องไปแก้รายคาบในหน้าตารางนัด`, 'error');
    } else {
      UI.toast(`ผู้สอนประจำเป็น ${d.trainerName} แล้ว` +
        (d.moved ? ` · ย้ายคาบที่นัดไว้ ${d.moved} คาบ` : ''));
    }

    App.invalidate();
    await this.render(document.getElementById('page'));
  },

  // ── รายการคอร์ส ───────────────────────────────────────────
  // ใช้ร่วมกันทั้งผู้ดูแลระบบและผู้ฝึกสอน ต่างกันแค่จะแสดงเรื่องเงินไหม
  // การ์ดคอร์สของผู้ดูแล ตามแบบ Mockup: หัวการ์ด ผู้สอน หน้าเด็ก ความคืบหน้ารวม และแถบรายคน
  // ส่วนราคา ค่าสอน และปุ่มแก้ไข/ปิดการขายที่เพิ่มมาทีหลังยังอยู่ท้ายการ์ด
  courseCardAdmin(c) {
    const kids = this.data.enrollments.filter(e => String(e.courseId) === String(c.id));
    const live = kids.filter(e => e.state !== 'closed');
    const sum  = live.reduce((a, e) => ({ d: a.d + (e.done || 0), b: a.b + (e.done || 0) + (e.booked || 0),
      t: a.t + (e.totalSessions || 0) }), { d: 0, b: 0, t: 0 });
    const price = c.price ? Number(c.price).toLocaleString('th-TH') + ' บาท' : 'ยังไม่ตั้งราคา';
    const MAX = 5;

    return `
      <article class="kcard${c.active ? '' : ' is-closed'}">
        <div class="kcard__top kcard__top--course" data-xhead>
          <div class="kcard__id">
            <b>${UI.esc(c.name)}</b>
            <small>${UI.esc(c.category || 'ไม่ระบุหมวด')} · ${c.totalSessions} ครั้ง · ${c.durationMin} นาที · ${price}</small>
          </div>
          ${c.active ? `<span class="pchip">${c.activeKids || 0} คนกำลังเรียน</span>`
                     : '<span class="pchip pchip--muted">ปิดการขาย</span>'}
        </div>

        ${c.description ? `<p class="ccard__desc">${UI.esc(c.description)}</p>` : ''}

        <div class="kcard__who">
          <span class="kcard__wk">ผู้สอน</span>
          ${c.trainers.length ? c.trainers.map(t =>
            `${UI.face(t.name || '?', 24)}<b>${UI.esc(t.name || 'ยังไม่กำหนด')}</b>` +
            `<span class="kcard__sub">${t.kids} คน</span>`).join('')
            : '<span class="ecard__sub">ยังไม่ได้กำหนดผู้สอน</span>'}
        </div>

        ${live.length ? `
          <div class="kcard__faces">${live.slice(0, 8).map(e => UI.face(e.childName, 28)).join('')}</div>
          <div class="prog prog--sum">
            <div class="prog__h"><span>ความคืบหน้ารวม</span>
              <b>${sum.t ? Math.round(sum.d / sum.t * 100) : 0}%</b></div>
            <div class="bar" role="img" aria-label="สอนไปแล้ว ${sum.d} จาก ${sum.t} คาบ">
              <span class="bar__done" style="width:${sum.t ? sum.d / sum.t * 100 : 0}%"></span>
              <span class="bar__booked" style="width:${sum.t ? (sum.b - sum.d) / sum.t * 100 : 0}%"></span>
            </div>
          </div>
          <div class="kcard__mini">
            ${kids.map((e, i) => {
              const tot  = e.totalSessions || 1;
              const left = Math.max(0, tot - (e.done || 0) - (e.booked || 0));
              const off  = e.state === 'closed';
              return `<div class="mini${i >= MAX ? ' xmore' : ''}">
                ${UI.face(e.childName, 22)}<span class="mini__n">${UI.esc(e.childName)}</span>
                <div class="bar"><span class="bar__done" style="width:${(e.done || 0) / tot * 100}%"></span><span
                  class="bar__booked" style="width:${(e.booked || 0) / tot * 100}%"></span></div>
                <span class="mini__r${left <= 1 && !off ? ' is-low' : ''}">${
                  off ? 'ปิด' : left <= 0 ? 'ครบ' : left}</span>
              </div>`;
            }).join('')}
          </div>` : '<p class="kcard__more">ยังไม่มีเด็กลงทะเบียนคอร์สนี้</p>'}

        <div class="kcard__foot">
          <span>เหลือให้ศูนย์ ${((c.price || 0) - (c.trainerFee || 0) * c.totalSessions).toLocaleString('th-TH')} บาท/คอร์ส · ค่าสอน ${(c.trainerFee || 0).toLocaleString('th-TH')}/ครั้ง</span>
          <span class="ccard__actions">
            <button class="btn btn--ghost btn--sm" data-toggle="${UI.esc(c.id)}">${c.active ? 'ปิดการขาย' : 'เปิดการขาย'}</button>
            <button class="btn btn--ghost btn--sm" data-edit="${UI.esc(c.id)}">แก้ไข</button>
          </span>
        </div>

        <div class="kcard__acts">
          ${kids.length > MAX ? this.xbtn('ดูเด็กทั้งหมด ' + kids.length + ' คน', 'ย่อรายชื่อ') : ''}
          <button type="button" class="linkbtn" data-adetail="${UI.esc(c.id)}">รายละเอียดคอร์ส</button>
          ${c.active ? `<button type="button" class="linkbtn" data-enroll="${UI.esc(c.id)}">ลงทะเบียนเด็ก</button>` : ''}
        </div>
      </article>`;
  },

  paintCatalog(box) {
    const q = this.query.trim().toLowerCase();

    const rows = this.data.courses.filter(c => {
      const cat = String(c.category || '').trim() || '—';
      if (this.data.canEdit && this.cat !== 'all' && cat !== this.cat) return false;
      if (!q) return true;
      return [c.name, c.category, c.description]
        .some(v => String(v || '').toLowerCase().indexOf(q) >= 0);
    });

    if (!rows.length) {
      box.innerHTML = this.data.courses.length
        ? UI.empty('ไม่พบคอร์สที่ค้นหา', 'ลองพิมพ์คำอื่น หรือเปลี่ยนตัวกรองหมวด')
        : UI.empty('ยังไม่มีคอร์ส', this.data.canEdit
            ? 'เพิ่มคอร์สแรกเพื่อเริ่มรับลงทะเบียน กำหนดจำนวนครั้ง ราคา และค่าสอนต่อครั้ง'
            : 'เมื่อศูนย์เปิดคอร์สแล้ว รายการจะขึ้นที่นี่');
      return;
    }

    // ผู้ฝึกสอนไม่เห็นราคาและค่าสอน เพราะเป็นเรื่องการเงินของศูนย์
    // แต่ต้องเห็นว่าคอร์สนี้ตัวเองสอนเด็กอยู่กี่คน
    const money = this.data.canEdit;

    // คอร์สที่มีการเรียนการสอนมากที่สุดขึ้นก่อน: ผู้ดูแลนับคาบที่สอนแล้วทั้งศูนย์
    // ผู้ฝึกสอนนับคาบของตัวเอง (สอนแล้ว + นัดข้างหน้า) คอร์สที่ปิดการขายอยู่ท้าย
    const load = c => money ? (c.doneSessions || 0) : ((c.myDone || 0) + (c.myUpcoming || 0));
    rows.sort((a, b) => (Number(b.active) - Number(a.active)) || (load(b) - load(a)) ||
      ((b.activeKids || b.enrolled || 0) - (a.activeKids || a.enrolled || 0)) ||
      String(a.name).localeCompare(String(b.name), 'th'));

    box.innerHTML = '<div class="kgrid">' + rows.map(c => money
      ? this.courseCardAdmin(c) : this.courseCardTrainer(c)).join('') + '</div>';
    this.bindExpand(box);

    box.querySelectorAll('[data-detail]').forEach(b => {
      b.onclick = () => Courses.openMyCourse(b.dataset.detail);
    });

    box.querySelectorAll('[data-adetail]').forEach(b => {
      b.onclick = () => Courses.openCourseAdmin(b.dataset.adetail);
    });

    box.querySelectorAll('[data-enroll]').forEach(b => {
      b.onclick = () => Courses.openEnrollForm({ courseId: b.dataset.enroll });
    });

    // ข้ามไปแท็บตามเด็กโดยค้นหาชื่อคอร์สนี้ เห็นเฉพาะเด็กที่เรียนคอร์สนี้
    box.querySelectorAll('[data-kids]').forEach(b => {
      b.onclick = () => {
        Courses.tab = 'enrollments'; Courses.state = 'all'; Courses.query = b.dataset.kids;
        Courses.paint(document.getElementById('page'));
      };
    });

    box.querySelectorAll('[data-edit]').forEach(b => {
      b.onclick = () => Courses.openCourseForm(
        Courses.data.courses.find(c => String(c.id) === String(b.dataset.edit)));
    });

    box.querySelectorAll('[data-toggle]').forEach(b => {
      b.onclick = () => UI.run(b, 'กำลังบันทึก', async () => {
        const res = await API.call('toggleCourse', { id: b.dataset.toggle });
        if (!res.ok) { UI.toast(res.message, 'error'); return; }
        UI.toast(res.data.active ? 'เปิดการขายแล้ว' : 'ปิดการขายแล้ว');
        Courses.reload();
      });
    });
  },

  // ── รายละเอียดคอร์สสำหรับผู้ดูแล ───────────────────────────
  // รวมเด็กทุกคนในคอร์ส ผู้สอน ความคืบหน้า และสถานะค่าเรียน กดแถวเพื่อเปิดประวัติ
  openCourseAdmin(id) {
    const c = this.data.courses.find(x => String(x.id) === String(id));
    if (!c) return;

    const kids = this.data.enrollments.filter(e => String(e.courseId) === String(c.id))
      .sort((a, b) => ((a.state === 'closed') - (b.state === 'closed')) || (b.done - a.done));

    UI.openSheet(`
      <div class="sheet__title">${UI.esc(c.name)}</div>
      <p class="sheet__sub">${UI.esc(c.category || 'ไม่ระบุหมวด')} · ${c.active ? 'เปิดการขาย' : 'ปิดการขาย'}</p>
      ${c.description ? `<p class="dnote">${UI.esc(c.description)}</p>` : ''}

      <div class="tally tally--wide">
        <div class="tally__item"><span class="tally__num">${c.totalSessions}</span><span class="tally__label">ครั้งต่อคอร์ส</span></div>
        <div class="tally__item"><span class="tally__num">${c.durationMin}</span><span class="tally__label">นาทีต่อครั้ง</span></div>
        <div class="tally__item"><span class="tally__num">${c.activeKids || 0}</span><span class="tally__label">กำลังเรียน</span></div>
        <div class="tally__item"><span class="tally__num tally__num--done">${c.doneSessions || 0}</span><span class="tally__label">สอนแล้วรวม</span></div>
      </div>

      <div class="dsection">
        <h3 class="dsection__title">ราคาและค่าสอน</h3>
        <div class="drow2"><span class="drow2__k">ราคาคอร์ส</span><span class="drow2__v">${c.price ? c.price.toLocaleString('th-TH') + ' บาท' : 'ยังไม่ตั้งราคา'}</span></div>
        <div class="drow2"><span class="drow2__k">ค่าสอนต่อครั้ง</span><span class="drow2__v">${(c.trainerFee || 0).toLocaleString('th-TH')} บาท</span></div>
        <div class="drow2"><span class="drow2__k">ผู้สอน</span><span class="drow2__v">${c.trainers.length
          ? c.trainers.map(t => UI.esc(t.name || 'ยังไม่กำหนด') + ' (' + t.kids + ')').join(', ') : 'ยังไม่ได้กำหนด'}</span></div>
      </div>

      <div class="dsection">
        <h3 class="dsection__title">เด็กในคอร์สนี้ ${kids.length} คน</h3>
        ${kids.length ? kids.map(e => `
          <div class="drow2 drow2--btn" data-open-history="${UI.esc(e.id)}" role="button" tabindex="0">
            <span class="drow2__k">${UI.esc(e.childName)}<br><small>${UI.esc(e.trainerName || 'ยังไม่มีผู้สอน')}</small></span>
            <span class="drow2__v">${e.state === 'closed' ? 'ปิดรายการ' : this.leftText(e)} · สอนแล้ว ${e.done}/${e.totalSessions}</span>
          </div>`).join('') : '<p class="fhint">ยังไม่มีเด็กลงทะเบียนคอร์สนี้</p>'}
      </div>

      <div class="sheet__actions">
        <button class="btn btn--ghost" data-act="close">ปิด</button>
        <button class="btn btn--ghost" data-act="edit">แก้ไขคอร์ส</button>
        ${c.active ? '<button class="btn btn--primary" data-act="enroll">ลงทะเบียนเด็ก</button>' : ''}
      </div>`);

    People.bindSheet({
      close:  () => UI.closeSheet(),
      edit:   () => { UI.closeSheet(); Courses.openCourseForm(c); },
      enroll: () => { UI.closeSheet(); Courses.openEnrollForm({ courseId: c.id }); },
    });
    document.querySelectorAll('#sheet [data-open-history]').forEach(r => {
      r.onclick = () => Courses.openHistory(r.dataset.openHistory);
    });
  },

  // ── รายละเอียดผู้สอนในหน้าคอร์ส ───────────────────────────
  openTrainerSheet(id) {
    const t = (this.data.byTrainer || []).find(x => String(x.id) === String(id));
    if (!t) return;

    const mine = this.data.enrollments.filter(e => e.state === 'active' && String(e.trainerId || '') === String(t.id))
      .sort((a, b) => String(a.courseName).localeCompare(String(b.courseName), 'th') || (b.done - a.done));

    const byCourse = {}, order = [];
    mine.forEach(e => {
      if (!byCourse[e.courseId]) { byCourse[e.courseId] = []; order.push(e.courseId); }
      byCourse[e.courseId].push(e);
    });

    UI.openSheet(`
      <div class="sheet__title">${UI.esc(t.name)}</div>
      <p class="sheet__sub">ถือ ${t.courses.length} คอร์ส · เด็ก ${t.kids} คน</p>

      <div class="tally tally--wide">
        <div class="tally__item"><span class="tally__num tally__num--done">${t.done || 0}</span><span class="tally__label">สอนแล้ว</span></div>
        <div class="tally__item"><span class="tally__num tally__num--booked">${t.upcoming || 0}</span><span class="tally__label">นัดข้างหน้า</span></div>
        <div class="tally__item"><span class="tally__num tally__num--muted">${Math.max(0, t.total - t.done)}</span><span class="tally__label">ยังต้องสอน</span></div>
        <div class="tally__item"><span class="tally__num">${t.kids}</span><span class="tally__label">เด็ก</span></div>
      </div>

      ${order.map(cid => `
        <div class="dsection">
          <h3 class="dsection__title">${UI.esc(byCourse[cid][0].courseName)} · ${byCourse[cid].length} คน</h3>
          ${byCourse[cid].map(e => `
            <div class="drow2 drow2--btn" data-open-history="${UI.esc(e.id)}" role="button" tabindex="0">
              <span class="drow2__k">${UI.esc(e.childName)}</span>
              <span class="drow2__v">${this.leftText(e)} · สอนแล้ว ${e.done}/${e.totalSessions}</span>
            </div>`).join('')}
        </div>`).join('') || '<p class="fhint">ยังไม่ได้ถือคอร์สไหนเลย พร้อมรับงานใหม่</p>'}

      <div class="sheet__actions">
        <button class="btn btn--ghost" data-act="close">ปิด</button>
      </div>`);

    People.bindSheet({ close: () => UI.closeSheet() });
    document.querySelectorAll('#sheet [data-open-history]').forEach(r => {
      r.onclick = () => Courses.openHistory(r.dataset.openHistory);
    });
  },

  // ── รายละเอียดคอร์สสำหรับผู้ฝึกสอน ────────────────────────
  openCourseDetail(id) {
    const c = this.data.courses.find(x => String(x.id) === String(id));
    if (!c) return;

    const kids = c.students || [];

    UI.openSheet(`
      <div class="sheet__title">${UI.esc(c.name)}</div>
      <p class="sheet__sub">${UI.esc(c.category || 'ไม่ระบุหมวด')}</p>

      ${c.description ? `<p class="dnote">${UI.esc(c.description)}</p>` : ''}

      <div class="tally tally--wide">
        <div class="tally__item">
          <span class="tally__num">${c.totalSessions}</span>
          <span class="tally__label">ครั้งต่อคอร์ส</span>
        </div>
        <div class="tally__item">
          <span class="tally__num">${c.durationMin}</span>
          <span class="tally__label">นาทีต่อครั้ง</span>
        </div>
        <div class="tally__item">
          <span class="tally__num tally__num--done">${c.myDone || 0}</span>
          <span class="tally__label">ฉันสอนไปแล้ว</span>
        </div>
        <div class="tally__item">
          <span class="tally__num tally__num--booked">${c.myUpcoming || 0}</span>
          <span class="tally__label">นัดข้างหน้า</span>
        </div>
      </div>

      <div class="dsection">
        <h3 class="dsection__title">
          เด็กที่ฉันสอนในคอร์สนี้ ${kids.length} คน
        </h3>
        ${kids.length ? kids.map(k => `
          <div class="drow2">
            <span class="drow2__k">${UI.esc(k.name)}</span>
            <span class="drow2__v">สอนแล้ว ${k.done} ครั้ง${k.upcoming ? ' · นัดอีก ' + k.upcoming : ''}</span>
          </div>`).join('')
        : `<p class="fhint">ยังไม่มีนัดในคอร์สนี้
             ${c.enrolled ? ' แต่มีเด็กลงทะเบียนอยู่ ' + c.enrolled + ' คน' : ''}</p>`}
      </div>

      <div class="dsection">
        <h3 class="dsection__title">ภาพรวมคอร์ส</h3>
        <div class="drow2">
          <span class="drow2__k">เด็กที่กำลังเรียน</span>
          <span class="drow2__v">${c.enrolled || 0} คน (รวมของผู้ฝึกสอนคนอื่น)</span>
        </div>
        <div class="drow2">
          <span class="drow2__k">สถานะคอร์ส</span>
          <span class="drow2__v">${c.active ? 'เปิดรับลงทะเบียน' : 'ปิดการขายแล้ว'}</span>
        </div>
      </div>

      <div class="sheet__actions">
        <button class="btn btn--ghost" data-act="close">ปิด</button>
      </div>`);

    People.bindSheet({ close: () => UI.closeSheet() });
  },

  // ── รายละเอียดคอร์สสำหรับผู้ฝึกสอน ────────────────────────
  async openMyCourse(id) {
    UI.openSheet(UI.loading());

    const res = await API.cached('getMyCourseDetail', { id });
    if (!res.ok) { UI.closeSheet(); UI.toast(res.message, 'error'); return; }

    const d = res.data;

    const rows = d.kids.length ? d.kids.map(k => `
      <div class="hrow">
        <span class="pcard__avatar pcard__avatar--sm">${UI.esc(People.initial({ name: k.childName }))}</span>
        <div class="hrow__main">
          <p class="hrow__date">
            ${UI.esc(k.childName)}
            ${k.pending ? `<span class="pchip pchip--warn">รอบันทึก ${k.pending}</span>` : ''}
          </p>
          <p class="hrow__meta">
            เราสอนไปแล้ว ${k.myDone} ครั้ง · คอร์สนี้เรียนไป ${k.done} จาก ${k.total} ครั้ง
            ${k.remaining ? ' · เหลือ ' + k.remaining : ' · ครบแล้ว'}
          </p>
          ${k.nextDate
            ? `<p class="hrow__meta">นัดถัดไป ${UI.thaiDate(k.nextDate, 'short')} ${UI.esc(k.nextTime)}</p>`
            : '<p class="hrow__meta">ยังไม่มีนัดถัดไป</p>'}
          ${k.alerts && k.alerts.length
            ? `<p class="acard__alert">${UI.esc(k.alerts.join(' · '))}</p>` : ''}
          <div class="tkid__d tkid__d--sheet">${this.tkidDetail(k)}</div>
        </div>
      </div>`).join('')
      : UI.empty('ยังไม่มีเด็กในคอร์สนี้', 'เมื่อได้รับมอบหมายให้สอนคอร์สนี้ รายชื่อจะขึ้นที่นี่');

    UI.openSheet(`
      <div class="sheet__title">${UI.esc(d.name)}</div>
      <p class="sheet__sub">
        ${UI.esc(d.category || 'ไม่ระบุหมวด')} · ${d.totalSessions} ครั้ง · ครั้งละ ${d.durationMin} นาที
      </p>

      ${d.description ? `<p class="dnote">${UI.esc(d.description)}</p>` : ''}

      <div class="dsection">
        <h3 class="dsection__title">เด็กที่เราสอนในคอร์สนี้ ${d.kids.length} คน</h3>
        ${rows}
      </div>

      <div class="sheet__actions">
        <button class="btn btn--ghost" data-act="close">ปิด</button>
      </div>`);

    People.bindSheet({ close: () => UI.closeSheet() });
  },

  // ── ประวัติการฝึก ─────────────────────────────────────────
  // ข้อมูลมาพร้อมตอนโหลดหน้าแล้ว จึงเปิดได้ทันทีโดยไม่ต้องยิงคำขอใหม่
  openHistory(id) {
    const e = this.data.enrollments.find(x => String(x.id) === String(id));
    if (!e) return;

    const rows = e.history || [];
    // นัดที่ยังไม่ถึงและยังไม่มีบันทึกกิจกรรม แก้ไขได้จากตรงนี้เลย
    // ไม่ต้องข้ามไปหน้าตารางนัดแล้วไล่หาว่านัดไหน
    const list = rows.length ? rows.map((s, i) => `
      <div class="hrow hrow--${UI.esc(s.status)}">
        <span class="hrow__no">${i + 1}</span>
        <div class="hrow__main">
          <p class="hrow__date">
            ${UI.thaiDate(s.date, 'short')}${s.startTime ? ' · ' + UI.esc(s.startTime) : ''}
            ${s.trainerName ? ' · ' + UI.esc(s.trainerName) : ''}
            ${s.rating ? '<span class="hrow__stars">' + '★'.repeat(Number(s.rating)) + '</span>' : ''}
          </p>

          ${s.summary ? `<p class="hrow__note">${UI.esc(s.summary)}</p>` : ''}
          ${s.skills ? `<p class="hrow__meta">ทักษะที่ฝึก ${UI.esc(s.skills)}</p>` : ''}

          ${s.note ? `<p class="hrow__own">${UI.esc(s.note)}</p>` : ''}
          ${s.nextGoal ? `<p class="hrow__meta">ครั้งหน้า ${UI.esc(s.nextGoal)}</p>` : ''}
          ${s.cancelReason ? `<p class="hrow__note">ยกเลิก: ${UI.esc(s.cancelReason)}</p>` : ''}
        </div>
        ${this.sessionChip(s.status)}
        ${this.data.canEdit && s.status === 'scheduled' && !s.hasLog
          ? `<button class="btn btn--ghost btn--sm" data-editsess="${UI.esc(s.id)}">แก้ไข</button>`
          : ''}
      </div>`).join('')
      : UI.empty('ยังไม่มีการฝึก',
          'เมื่อลงนัดในตารางแล้ว รายการจะขึ้นที่นี่พร้อมบันทึกของผู้ฝึกสอน');

    // ปุ่มที่แสดงขึ้นกับว่ามีการดำเนินการไปแล้วหรือยัง
    // ยังไม่มีนัดเลย ลบทิ้งได้ ถ้าเริ่มเรียนแล้วต้องปิดรายการเพื่อเก็บประวัติ
    let danger = '';
    if (this.data.canEdit) {
      if (e.canDelete) {
        danger = `<button class="btn btn--danger" data-act="del">ลบ</button>`;
      } else if (e.state === 'closed') {
        danger = `<button class="btn btn--ghost" data-act="reopen"
          data-busy="กำลังเปิด">เปิดรายการอีกครั้ง</button>`;
      } else {
        danger = `<button class="btn btn--danger" data-act="close"
          data-busy="กำลังปิด">ปิดรายการ</button>`;
      }
    }

    UI.openSheet(`
      <div class="sheet__title">${UI.esc(e.childName)} · ${UI.esc(e.courseName)}</div>

      <div class="tally tally--wide">
        <div class="tally__item">
          <span class="tally__num tally__num--done">${e.done}</span>
          <span class="tally__label">สอนแล้ว</span>
        </div>
        <div class="tally__item">
          <span class="tally__num tally__num--booked">${e.booked}</span>
          <span class="tally__label">นัดแล้ว</span>
        </div>
        <div class="tally__item">
          <span class="tally__num">${e.remaining}</span>
          <span class="tally__label">คงเหลือ</span>
        </div>
        <div class="tally__item">
          <span class="tally__num tally__num--muted">${e.totalSessions}</span>
          <span class="tally__label">ทั้งหมด</span>
        </div>
      </div>

      ${e.notes ? `<p class="fhint">${UI.esc(e.notes)}</p>` : ''}

      <div class="dsection"><h3 class="dsection__title">ประวัติการฝึก</h3>${list}</div>

      <div class="sheet__actions">
        ${danger}
        <button class="btn btn--ghost" data-act="close-sheet">ย้อนกลับ</button>
        ${this.data.canEdit ? `<button class="btn btn--ghost" data-act="edit">แก้ไขรายการ</button>` : ''}
        ${this.data.canEdit && e.state === 'active' && e.remaining > 0
          ? `<button class="btn btn--primary" data-act="book">ลงนัด</button>` : ''}
      </div>`);

    document.querySelectorAll('[data-editsess]').forEach(b => {
      b.onclick = () => {
        const row = rows.find(x => String(x.id) === String(b.dataset.editsess));
        if (!row) return;
        UI.closeSheet();
        // เติมชื่อเด็กและคอร์สให้ เพราะฟอร์มใช้แสดงหัวข้อรายการที่ล็อกไว้
        Cal.openForm(Object.assign({}, row, {
          childName:  e.childName,
          courseName: e.courseName,
        }), { after: () => Courses.render(document.getElementById('page')) });
      };
    });

    People.bindSheet({
      'close-sheet': () => UI.closeSheet(),
      edit:   () => { UI.closeSheet(); Courses.openEnrollForm(e); },
      del:    () => Courses.confirmRemoveEnroll(e),
      book:   () => { UI.closeSheet(); Courses.book(e.id); },
      close:  () => Courses.toggleClose(e.id, 'ปิดรายการแล้ว'),
      reopen: () => Courses.toggleClose(e.id, 'เปิดรายการอีกครั้งแล้ว'),
    });
  },

  async toggleClose(id, message) {
    const res = await API.call('closeEnrollment', { id });
    if (!res.ok) { UI.toast(res.message, 'error'); return; }
    UI.toast(message);
    UI.closeSheet();
    this.reload();
  },

  // เปิดฟอร์มลงนัดของหน้าปฏิทิน โดยเลือกรายการนี้ไว้ให้แล้ว
  // บันทึกเสร็จกลับมาโหลดหน้าคอร์สใหม่ ยอดคงเหลือจะได้ตรงทันที
  book(enrollmentId) {
    Cal.openForm(null, {
      enrollment: enrollmentId,
      after: () => Courses.render(document.getElementById('page')),
    });
  },

  // ── ฟอร์มคอร์ส ────────────────────────────────────────────
  openCourseForm(c) {
    c = c || {};
    UI.openSheet(`
      <div class="sheet__title">${c.id ? 'แก้ไขคอร์ส' : 'เพิ่มคอร์ส'}</div>
      ${c.id ? `<p class="sheet__sub">${UI.esc(c.name)}</p>` : ''}

      ${People.fgroup('รายละเอียดคอร์ส')}
      ${People.finput('k_name', 'ชื่อคอร์ส', c.name, 'เช่น เสริมพัฒนาการกล้ามเนื้อมัดใหญ่')}
      <div class="field">
        <label class="field__label" for="k_description">คำอธิบาย</label>
        <textarea class="field__input" id="k_description" rows="2">${UI.esc(c.description)}</textarea>
      </div>
      <div class="frow">
        ${People.finput('k_category', 'หมวด', c.category, 'เช่น พัฒนาการ')}
        ${People.finput('k_durationMin', 'เวลาต่อครั้ง (นาที)', c.durationMin || 60, '', 'number')}
      </div>

      ${People.fgroup('จำนวนครั้งและราคา', 'ค่าสอนรวมทุกครั้งต้องไม่เกินราคาคอร์ส')}
      <div class="frow">
        ${People.finput('k_totalSessions', 'จำนวนครั้ง', c.totalSessions, '', 'number')}
        ${People.finput('k_price', 'ราคาคอร์ส (บาท)', c.price, '', 'number')}
      </div>
      ${People.finput('k_trainerFee', 'ค่าสอนต่อครั้ง (บาท)', c.trainerFee, '', 'number')}
      <p class="fhint" id="k_margin"></p>

      <div class="sheet__actions">
        ${c.id ? `<button class="btn btn--danger" data-act="del">ลบ</button>` : ''}
        <button class="btn btn--ghost" data-act="close">ยกเลิก</button>
        <button class="btn btn--primary" data-act="save" data-busy="กำลังบันทึก">บันทึก</button>
      </div>`);

    // คำนวณส่วนต่างให้เห็นทันทีระหว่างกรอก ไม่ต้องรอกดบันทึกแล้วโดนปฏิเสธ
    const recalc = () => {
      const total = Number(People.val('k_totalSessions')) || 0;
      const price = Number(People.val('k_price')) || 0;
      const fee   = Number(People.val('k_trainerFee')) || 0;
      const left  = price - fee * total;
      const hint  = document.getElementById('k_margin');
      if (!hint) return;

      if (!total || !price) { hint.textContent = ''; return; }
      hint.textContent = 'ค่าสอนรวม ' + (fee * total).toLocaleString() +
        ' บาท · เหลือให้ศูนย์ ' + left.toLocaleString() + ' บาท';
      hint.style.color = left < 0 ? 'var(--coral)' : '';
    };

    ['k_totalSessions', 'k_price', 'k_trainerFee'].forEach(id => {
      const el = document.getElementById(id);
      if (el) el.addEventListener('input', recalc);
    });
    recalc();

    People.bindSheet({
      close: () => UI.closeSheet(),
      save:  () => Courses.submitCourse(c.id, c.active),
      del:   () => Courses.confirmRemoveCourse(c),
    });
  },

  async submitCourse(id, active) {
    const payload = {
      id,
      name:          People.val('k_name'),
      description:   People.val('k_description'),
      category:      People.val('k_category'),
      durationMin:   People.val('k_durationMin'),
      totalSessions: People.val('k_totalSessions'),
      price:         People.val('k_price'),
      trainerFee:    People.val('k_trainerFee'),
      active:        id ? active : true,
    };

    const res = await API.call('saveCourse', payload);
    if (!res.ok) { UI.toast(res.message, 'error'); return; }

    UI.toast(id ? 'บันทึกการแก้ไขแล้ว' : 'เพิ่มคอร์สแล้ว');
    UI.closeSheet();
    this.reload();
  },

  // ── ฟอร์มลงทะเบียน ────────────────────────────────────────
  openEnrollForm(e) {
    e = e || {};
    const editing = !!e.id;

    // คอร์สที่ปิดการขายแล้วเลือกใหม่ไม่ได้ แต่รายการเดิมยังแก้ไขได้
    const pickable = this.data.courses.filter(c =>
      c.active || String(c.id) === String(e.courseId));

    const childOpts = this.data.children.map(c =>
      `<option value="${UI.esc(c.id)}"${String(e.childId) === String(c.id) ? ' selected' : ''}>
        ${UI.esc(c.nickname || c.name)}${c.nickname ? ' · ' + UI.esc(c.name) : ''}</option>`).join('');

    const courseOpts = pickable.map(c =>
      `<option value="${UI.esc(c.id)}" data-sessions="${c.totalSessions}" data-price="${c.price}" data-fee="${c.trainerFee}"${String(e.courseId) === String(c.id) ? ' selected' : ''}>
        ${UI.esc(c.name)} · ${c.totalSessions} ครั้ง</option>`).join('');

    UI.openSheet(`
      <div class="sheet__title">${editing ? 'แก้ไขการลงทะเบียน' : 'ลงทะเบียนคอร์ส'}</div>
      ${editing ? `<p class="sheet__sub">${UI.esc(e.childName)} · ${UI.esc(e.courseName)}</p>` : ''}

      ${People.fgroup('เลือกเด็กและคอร์ส')}
      <div class="field">
        <label class="field__label" for="n_childId">เด็ก</label>
        <select class="field__input" id="n_childId"${editing ? ' disabled' : ''}>
          <option value="">เลือกเด็ก</option>${childOpts}
        </select>
      </div>
      <div class="field">
        <label class="field__label" for="n_courseId">คอร์ส</label>
        <select class="field__input" id="n_courseId"${editing ? ' disabled' : ''}>
          <option value="">เลือกคอร์ส</option>${courseOpts}
        </select>
      </div>
      ${editing ? '<p class="fhint">เปลี่ยนเด็กหรือคอร์สไม่ได้ ถ้าลงผิดให้ลบรายการนี้แล้วลงใหม่</p>' : ''}

      ${People.fgroup('เงื่อนไข', 'ราคาและจำนวนครั้งเติมจากคอร์สให้ แก้ได้ถ้าตกลงกันเป็นอย่างอื่น')}
      <div class="frow">
        ${People.finput('n_totalSessions', 'จำนวนครั้ง', e.totalSessions, '', 'number')}
        ${People.finput('n_price', 'ราคา (บาท)', e.price, '', 'number')}
      </div>
      <p class="fhint" id="n_hint"></p>
      <p class="fhint" id="n_margin"></p>
      <div class="field">
        <label class="field__label" for="n_notes">หมายเหตุ</label>
        <textarea class="field__input" id="n_notes" rows="2">${UI.esc(e.notes)}</textarea>
      </div>

      <div class="sheet__actions">
        <button class="btn btn--ghost" data-act="close">ยกเลิก</button>
        <button class="btn btn--primary" data-act="save" data-busy="กำลังบันทึก">บันทึก</button>
      </div>`);

    // เลือกคอร์สแล้วเติมจำนวนครั้งและราคาให้อัตโนมัติ แก้ทีหลังได้
    const course = document.getElementById('n_courseId');
    if (course && !editing) {
      course.onchange = () => {
        const opt = course.options[course.selectedIndex];
        if (!opt) return;
        const sess  = document.getElementById('n_totalSessions');
        const price = document.getElementById('n_price');
        if (sess)  sess.value  = opt.dataset.sessions || '';
        if (price) price.value = opt.dataset.price || '';
        showHint();
        showMargin();
      };
    }

    // บอกราคาต่อครั้งและส่วนต่างจากราคาตั้ง เพื่อให้เห็นว่ากำลังลดให้เท่าไร
    const showHint = () => {
      const hint = document.getElementById('n_hint');
      if (!hint) return;

      const opt   = course ? course.options[course.selectedIndex] : null;
      const base  = Number((opt && opt.dataset.price) || e.coursePrice || 0);
      const price = Number(People.val('n_price')) || 0;
      const times = Number(People.val('n_totalSessions')) || 0;

      if (!price || !times) { hint.textContent = ''; return; }

      const per  = Math.round(price / times);
      const diff = price - base;
      hint.textContent = 'ตกครั้งละ ' + per.toLocaleString() + ' บาท' +
        (base && diff ? ' · ' + (diff < 0 ? 'ลดจากราคาตั้ง ' : 'สูงกว่าราคาตั้ง ') +
          Math.abs(diff).toLocaleString() + ' บาท' : '');
      hint.style.color = diff < 0 ? 'var(--clay)' : '';
    };

    // ค่าสอนยึดตามอัตราของคอร์สเสมอ ส่วนลดที่ให้ผู้ปกครองกินกำไรของศูนย์
    // ไม่ใช่กินค่าแรงครู เพราะครูสอนงานเท่าเดิม
    const showMargin = () => {
      const box = document.getElementById('n_margin');
      if (!box) return;

      const opt   = course ? course.options[course.selectedIndex] : null;
      const fee   = Number((opt && opt.dataset.fee) || e.trainerFee || 0);
      const times = Number(People.val('n_totalSessions')) || 0;
      const price = Number(People.val('n_price')) || 0;

      if (!fee || !times) { box.textContent = ''; return; }

      const cost = fee * times;
      const left = price - cost;

      box.textContent = 'ค่าสอนครูครั้งละ ' + fee.toLocaleString() +
        ' บาท รวม ' + cost.toLocaleString() + ' บาท · ' +
        (left < 0 ? 'ศูนย์ขาดทุน ' + Math.abs(left).toLocaleString()
                  : 'เหลือให้ศูนย์ ' + left.toLocaleString()) + ' บาท';
      box.style.color = left < 0 ? 'var(--coral)' : '';
    };

    ['n_totalSessions', 'n_price'].forEach(id => {
      const el = document.getElementById(id);
      if (el) el.addEventListener('input', () => { showHint(); showMargin(); });
    });
    showHint();
    showMargin();

    People.bindSheet({
      close: () => UI.closeSheet(),
      save:  () => Courses.submitEnroll(e.id, e.childId, e.courseId),
    });
  },

  async submitEnroll(id, lockedChild, lockedCourse) {
    // ช่องที่ถูกปิดไว้ไม่ส่งค่ากลับมา ต้องใช้ค่าเดิมแทน
    const payload = {
      id,
      childId:       id ? lockedChild  : People.val('n_childId'),
      courseId:      id ? lockedCourse : People.val('n_courseId'),
      totalSessions: People.val('n_totalSessions'),
      price:         People.val('n_price'),
      notes:         People.val('n_notes'),
    };

    if (!payload.childId)  { UI.toast('เลือกเด็กก่อน', 'error'); return; }
    if (!payload.courseId) { UI.toast('เลือกคอร์สก่อน', 'error'); return; }

    const res = await API.call('saveEnrollment', payload);
    if (!res.ok) { UI.toast(res.message, 'error'); return; }

    UI.toast(id ? 'บันทึกการแก้ไขแล้ว' : 'ลงทะเบียนแล้ว');
    UI.closeSheet();
    this.reload();
  },

  // ── ยืนยันการลบ ───────────────────────────────────────────
  confirmRemoveCourse(c) {
    UI.openSheet(`
      <div class="sheet__title">ลบคอร์ส</div>
      <p>ลบ <strong>${UI.esc(c.name)}</strong> ออกจากระบบ การลบย้อนกลับไม่ได้</p>
      <p class="fhint">ถ้าเคยมีคนลงทะเบียนแล้ว ระบบจะไม่ให้ลบ ใช้การปิดการขายแทน</p>
      <div class="sheet__actions">
        <button class="btn btn--ghost" data-act="close">ยกเลิก</button>
        <button class="btn btn--danger" data-act="go" data-busy="กำลังลบ">ลบคอร์ส</button>
      </div>`);

    People.bindSheet({
      close: () => UI.closeSheet(),
      go: async () => {
        const res = await API.call('removeCourse', { id: c.id });
        if (!res.ok) { UI.toast(res.message, 'error'); return; }
        UI.toast('ลบคอร์สแล้ว');
        UI.closeSheet();
        Courses.reload();
      },
    });
  },

  confirmRemoveEnroll(e) {
    UI.openSheet(`
      <div class="sheet__title">ลบการลงทะเบียน</div>
      <p>ลบรายการของ <strong>${UI.esc(e.childName)}</strong>
         ในคอร์ส ${UI.esc(e.courseName)} การลบย้อนกลับไม่ได้</p>
      <p class="fhint">ลบได้เพราะยังไม่มีนัดหมายในรายการนี้</p>
      <div class="sheet__actions">
        <button class="btn btn--ghost" data-act="close">ยกเลิก</button>
        <button class="btn btn--danger" data-act="go" data-busy="กำลังลบ">ลบรายการ</button>
      </div>`);

    People.bindSheet({
      close: () => UI.closeSheet(),
      go: async () => {
        const res = await API.call('removeEnrollment', { id: e.id });
        if (!res.ok) { UI.toast(res.message, 'error'); return; }
        UI.toast('ลบรายการแล้ว');
        UI.closeSheet();
        Courses.reload();
      },
    });
  },

  // ── ป้ายสถานะ ─────────────────────────────────────────────
  // สถานะคำนวณจากข้อมูลจริง ไม่ได้ให้คนเลือกเอง
  stateChip(state) {
    const map = {
      active:    ['', 'กำลังเรียน'],
      completed: ['pchip--ok', 'เรียนจบ'],
      closed:    ['pchip--muted', 'ปิดรายการ'],
    };
    const [cls, label] = map[state] || ['', state];
    return `<span class="pchip ${cls}">${UI.esc(label)}</span>`;
  },

  sessionChip(status) {
    const map = {
      completed: ['pchip--ok', 'สอนแล้ว'],
      scheduled: ['pchip--warn', 'นัดแล้ว'],
      cancelled: ['pchip--muted', 'ยกเลิก'],
    };
    const [cls, label] = map[status] || ['', status];
    return `<span class="pchip ${cls}">${UI.esc(label)}</span>`;
  },

  async reload() {
    App.invalidate();
    await this.render(document.getElementById('page'));
  },
};

PAGES.courses = (el) => Courses.render(el);
