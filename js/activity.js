// ============================================================
// Homey Kids D Shine — activity.js
// บันทึกกิจกรรมการฝึกสอน
// ============================================================

const Activity = {

  data: { rows: [], byTrainer: [], isAdmin: false, isParent: false },
  tab:  'pending',
  who:  '',            // ตัวกรองผู้สอนของผู้ดูแล (trainerId)
  pCourse: 'all',      // ตัวกรองของผู้ปกครอง: คอร์ส
  pChild:  'all',      // ตัวกรองของผู้ปกครอง: เด็ก

  // ทักษะที่ศูนย์ใช้ประเมินเป็นประจำ กดเลือกเร็วกว่าพิมพ์เอง
  SKILLS: ['การทรงตัว', 'กล้ามเนื้อมัดใหญ่', 'กล้ามเนื้อมัดเล็ก', 'การประสานงาน',
           'ความแข็งแรง', 'ความยืดหยุ่น', 'สมาธิ', 'การทำตามคำสั่ง',
           'ทักษะสังคม', 'ความมั่นใจ'],

  async render(el) {
    const res = await API.cached('getActivityBoard');
    if (!res.ok) {
      el.innerHTML = `<div class="card"><div class="notice notice--error">${UI.esc(res.message)}</div></div>`;
      return;
    }

    // บัญชีผู้ฝึกสอนที่ยังไม่ผูกข้อมูล จะไม่รู้ว่าเป็นใครในระบบ
    if (res.data.needsProfile) {
      el.innerHTML = `<div class="card">${UI.empty('บัญชียังไม่พร้อมใช้งาน',
        'บัญชีนี้ยังไม่ได้ผูกกับข้อมูลในระบบ ติดต่อผู้ดูแลศูนย์เพื่อผูกให้ก่อน')}</div>`;
      return;
    }

    this.data = res.data;
    this.paint(el);
  },

  paint(el) {
    const pending = this.data.rows.filter(r => !r.logged);
    const logged  = this.data.rows.filter(r => r.logged);

    // ผู้ปกครองเห็นเฉพาะบันทึกที่ครูเขียนแล้ว จึงไม่มีอะไรให้สลับ
    if (this.data.isParent) {
      this.tab = 'logged';
      this.paintParent(el);
      return;
    }

    // หน้าตาเดียวกับหน้าเช็กชื่อ: แถบตัวเลข แท็บ แล้วแบ่งเป็นคลาสพร้อมแผงขวา
    // งานทั้งสองหน้านี้ผู้สอนทำต่อเนื่องกันหลังสอนเสร็จ จึงควรใช้ท่าเดียวกัน
    const mine  = this.visible();
    const open  = mine.filter(r => !r.logged);
    const done  = mine.filter(r => r.logged);
    const old   = open.length ? Math.max.apply(null, open.map(r => this.lateDays(r.date))) : 0;
    const names = {};
    this.data.rows.forEach(r => { if (r.trainerId) names[r.trainerId] = r.trainerName || 'ไม่ระบุผู้สอน'; });

    el.innerHTML = `
      <div class="lstrip">
        <div class="lstrip__i${open.length ? ' lstrip__i--alert' : ''}">
          <span class="lstrip__k">ค้างบันทึก</span>
          <span class="lstrip__v">${open.length}</span>
          <span class="lstrip__n">นัดที่สอนแล้วยังไม่ได้บันทึก</span>
        </div>
        <div class="lstrip__i">
          <span class="lstrip__k">ค้างนานสุด</span>
          <span class="lstrip__v${old > 14 ? ' lstrip__v--warn' : ''}">${open.length ? old : 0}</span>
          <span class="lstrip__n">วัน</span>
        </div>
        <div class="lstrip__i">
          <span class="lstrip__k">บันทึกแล้ว</span>
          <span class="lstrip__v">${done.length}</span>
          <span class="lstrip__n">นัดที่เขียนบันทึกไว้แล้ว</span>
        </div>
      </div>

      <div class="ftools">
        <div class="chipbar chipbar--tabs">
          <button class="chipbtn${this.tab === 'pending' ? ' is-on' : ''}" data-tab="pending">
            รอบันทึก <span class="chipbtn__n">${open.length}</span></button>
          <button class="chipbtn${this.tab === 'logged' ? ' is-on' : ''}" data-tab="logged">
            บันทึกแล้ว <span class="chipbtn__n">${done.length}</span></button>
        </div>
        ${this.data.isAdmin && Object.keys(names).length > 1 ? `
          <div class="ftools__right">
            <label class="whosel"><span class="whosel__k">ผู้สอน</span>
              <select class="field__input" id="actWho">
                <option value="">ทุกคน</option>
                ${Object.keys(names).map(id => `<option value="${UI.esc(id)}"${
                  String(this.who) === String(id) ? ' selected' : ''}>${UI.esc(names[id])}</option>`).join('')}
              </select></label>
          </div>` : ''}
      </div>

      ${this.data.waitingCheck ? `
        <div class="notice notice--warn actwait">
          <span>มี ${this.data.waitingCheck} คนที่สอนแล้วแต่ยังไม่ได้เช็กชื่อ
            บันทึกกิจกรรมได้หลังเช็กชื่อว่ามาหรือสายแล้วเท่านั้น
            ส่วนเด็กที่ขาดจะไม่มีบันทึกกิจกรรม</span>
          <button class="btn btn--ghost btn--sm" data-gocheck>ไปหน้าเช็กชื่อ</button>
        </div>` : ''}

      <div class="attgrid">
        <div class="attmain"><div id="actList"></div></div>
        <aside class="attside" id="actSide"></aside>
      </div>`;

    const go = el.querySelector('[data-gocheck]');
    if (go) go.onclick = () => App.go('attendance');

    el.querySelectorAll('[data-tab]').forEach(b => {
      b.onclick = () => { Activity.tab = b.dataset.tab; Activity.paint(el); };
    });
    const sel = el.querySelector('#actWho');
    if (sel) sel.onchange = () => { Activity.who = sel.value; Activity.paint(el); };

    this.paintList();
  },

  // ── หน้าของผู้ปกครอง ──────────────────────────────────────
  // เห็นเฉพาะบันทึกของลูกตัวเอง จึงแสดงรายละเอียดบนการ์ดเลย ไม่ต้องเปิดหน้าต่างซ้อน
  // แยกหมวดตามคอร์ส คอร์สที่มีบันทึกมากสุดขึ้นก่อน ในคอร์สเรียงล่าสุดก่อน
  paintParent(el) {
    const all   = this.data.rows.filter(r => r.logged);
    const kids  = [];
    all.forEach(r => { if (kids.indexOf(r.childName) < 0) kids.push(r.childName); });
    const courses = {};
    all.forEach(r => { courses[r.courseName] = (courses[r.courseName] || 0) + 1; });
    const names = Object.keys(courses).sort((a, b) => courses[b] - courses[a] || a.localeCompare(b, 'th'));

    if (this.pCourse !== 'all' && !courses[this.pCourse]) this.pCourse = 'all';
    if (this.pChild !== 'all' && kids.indexOf(this.pChild) < 0) this.pChild = 'all';

    if (!all.length) {
      el.innerHTML = UI.empty('ยังไม่มีบันทึกการเรียน',
        'เมื่อผู้ฝึกสอนบันทึกกิจกรรมหลังเรียนเสร็จ รายละเอียดจะขึ้นที่นี่');
      return;
    }

    const rated = all.filter(r => Number(r.rating) > 0);
    const avg   = rated.length ? rated.reduce((n, r) => n + Number(r.rating), 0) / rated.length : 0;
    const last  = all[0];
    const photos = all.reduce((n, r) => n + (r.photos || []).length, 0);

    el.innerHTML = `
      <div class="lstrip">
        <div class="lstrip__i"><span class="lstrip__k">บันทึกทั้งหมด</span>
          <span class="lstrip__v">${this.groupRows(all).length}</span>
          <span class="lstrip__n">คาบที่ผู้สอนเขียนไว้</span></div>
        <div class="lstrip__i"><span class="lstrip__k">คะแนนเฉลี่ย</span>
          <span class="lstrip__v">${avg ? avg.toFixed(1) : '—'}</span>
          <span class="lstrip__n">${avg ? 'จาก 5 ดาว' : 'ยังไม่มีคะแนน'}</span></div>
        <div class="lstrip__i"><span class="lstrip__k">ล่าสุด</span>
          <span class="lstrip__v lstrip__v--sm">${UI.thaiDate(last.date, 'short')}</span>
          <span class="lstrip__n">${UI.esc(last.courseName)}</span></div>
        <div class="lstrip__i"><span class="lstrip__k">รูปกิจกรรม</span>
          <span class="lstrip__v">${photos}</span><span class="lstrip__n">รูป</span></div>
      </div>

      <div class="ftools">
        <div class="chipbar chipbar--tabs">
          <button class="chipbtn${this.pCourse === 'all' ? ' is-on' : ''}" data-pc="all">
            ทุกคอร์ส <span class="chipbtn__n">${this.groupRows(all).length}</span></button>
          ${names.map(n => `<button class="chipbtn${this.pCourse === n ? ' is-on' : ''}" data-pc="${UI.esc(n)}">
            ${UI.esc(n)} <span class="chipbtn__n">${this.groupRows(all.filter(r => r.courseName === n)).length}</span></button>`).join('')}
        </div>
        ${kids.length > 1 ? `<div class="ftools__right">
          <label class="whosel"><span class="whosel__k">เด็ก</span>
            <select class="field__input" id="actKid">
              <option value="all">ทุกคน</option>
              ${kids.map(k => `<option value="${UI.esc(k)}"${this.pChild === k ? ' selected' : ''}>${UI.esc(k)}</option>`).join('')}
            </select></label></div>` : ''}
      </div>
      <div id="actList"></div>`;

    el.querySelectorAll('[data-pc]').forEach(b => {
      b.onclick = () => { Activity.pCourse = b.dataset.pc; Activity.paintParent(el); };
    });
    const sel = el.querySelector('#actKid');
    if (sel) sel.onchange = () => { Activity.pChild = sel.value; Activity.paintParent(el); };

    this.paintParentList(kids.length > 1);
  },

  paintParentList(manyKids) {
    const box = document.getElementById('actList');
    if (!box) return;

    const rows = this.data.rows.filter(r => r.logged &&
      (this.pCourse === 'all' || r.courseName === this.pCourse) &&
      (this.pChild === 'all' || r.childName === this.pChild));

    if (!rows.length) {
      box.innerHTML = UI.empty('ไม่พบบันทึกที่ตรงกับตัวกรอง', 'ลองเปลี่ยนคอร์สหรือเด็กที่เลือก');
      return;
    }

    const byCourse = {}, order = [];
    this.groupRows(rows).forEach(g => {
      const k = g.lead.courseName || 'ไม่ระบุคอร์ส';
      if (!byCourse[k]) { byCourse[k] = []; order.push(k); }
      byCourse[k].push(g);
    });
    order.sort((a, b) => byCourse[b].length - byCourse[a].length || a.localeCompare(b, 'th'));

    this._pg = [];
    box.innerHTML = order.map(c => {
      const gs = byCourse[c];
      return `
        <section class="actsec">
          <div class="actsec__h"><h3>${UI.esc(c)}</h3><span>${gs.length} บันทึก</span></div>
          <div class="kgrid">${gs.map(g => { this._pg.push(g); return this.parentCard(g, this._pg.length - 1, manyKids); }).join('')}</div>
        </section>`;
    }).join('');

    box.querySelectorAll('[data-gk]').forEach(h => {
      const g = Activity._pg[Number(h.dataset.gk)];
      Photos.bindStrip(h, Activity.classPhotos(g), {});
    });
  },

  parentCard(g, i, manyKids) {
    const r      = g.lead;
    const photos = this.classPhotos(g);
    const skills = String(r.skills || '').split(/[,、]\s*/).filter(Boolean);

    return `
      <article class="kcard actcard">
        <div class="kcard__top kcard__top--course">
          <div class="kcard__id">
            <b>${UI.thaiDate(r.date)}</b>
            <small>${UI.esc(r.startTime)} – ${UI.esc(r.endTime)}${r.trainerName ? ' · ผู้สอน ' + UI.esc(r.trainerName) : ''}</small>
          </div>
        </div>

        <div><p class="actcard__k">สิ่งที่ฝึกในคาบนี้</p>
          <p class="actcard__t">${UI.esc(r.summary) || '—'}</p></div>

        ${skills.length ? `<div class="actcard__chips">${skills.map(s =>
          `<span class="pchip">${UI.esc(s)}</span>`).join('')}</div>` : ''}

        ${r.nextGoal ? `<div><p class="actcard__k">เป้าหมายครั้งหน้า</p>
          <p class="actcard__t">${UI.esc(r.nextGoal)}</p></div>` : ''}

        ${photos.length ? `<div data-gk="${i}"><p class="actcard__k">รูปกิจกรรม ${photos.length} รูป</p>${
          Photos.strip(photos, false)}</div>` : ''}

        ${g.items.map(x => `
          <div class="actcard__kid">
            <p class="actcard__k">ผลของ${manyKids || g.items.length > 1 ? ' ' + UI.esc(x.childName) : 'ลูก'}
              ${x.rating ? `<span class="hrow__stars">${'★'.repeat(Number(x.rating))}</span>` : ''}</p>
            <p class="actcard__t">${UI.esc(x.note) || 'ผู้ฝึกสอนไม่ได้เขียนหมายเหตุเพิ่มเติม'}</p>
          </div>`).join('')}
      </article>`;
  },

  // ผู้ดูแลกรองตามผู้สอนได้ ผู้สอนเห็นของตัวเองอยู่แล้วจากหลังบ้าน
  visible() {
    return this.data.rows.filter(r => !this.who || String(r.trainerId) === String(this.who));
  },

  // สรุปว่าใครค้างบันทึกกี่รายการ เพื่อให้ตามงานถูกคน
  trainerSummary(pending) {
    if (!this.data.byTrainer.length) return '';

    return `<div class="card" style="margin-bottom:var(--sp-4)">
      <p class="dsection__title">ค้างบันทึก ${pending.length} รายการ</p>
      <div class="chipbar" style="margin:0">
        ${this.data.byTrainer.map(t => `
          <span class="chipbtn">
            ${UI.esc(t.name || 'ไม่ระบุผู้สอน')}
            <span class="chipbtn__n">${t.pending}</span>
            <span class="acard__meta">ค้างตั้งแต่ ${UI.thaiDate(t.oldest, 'short')}</span>
          </span>`).join('')}
      </div>
    </div>`;
  },

  paintList() {
    const box = document.getElementById('actList');
    if (!box) return;

    const pending = this.tab === 'pending';
    const rows    = (this.data.isParent ? this.data.rows : this.visible())
      .filter(r => r.logged !== pending);
    if (!this.data.isParent) this.paintSide();

    if (!rows.length) {
      box.innerHTML = this.data.isParent
        ? UI.empty('ยังไม่มีบันทึกการเรียน',
            'เมื่อผู้ฝึกสอนบันทึกกิจกรรมหลังเรียนเสร็จ รายละเอียดจะขึ้นที่นี่')
        : pending
          ? UI.empty('บันทึกครบแล้ว', 'ไม่มีนัดที่รอบันทึก เมื่อถึงวันสอนครั้งถัดไปรายการจะขึ้นที่นี่')
          : UI.empty('ยังไม่มีบันทึก', 'เมื่อบันทึกกิจกรรมแล้ว ประวัติจะเก็บไว้ที่นี่และในหน้าคอร์ส');
      return;
    }

    // จัดกลุ่มคาบสอนที่มีเด็กหลายคน ครูจะได้บันทึกทีเดียวจบ
    const groups = this.groupRows(rows);

    if (!this.data.isParent) {
      // ค้างนานสุดขึ้นก่อน เพราะเป็นงานที่ต้องรีบตาม ส่วนที่บันทึกแล้วเอาใหม่สุดก่อน
      groups.sort((x, y) => {
        const k = (g) => String(g.lead.date) + String(g.lead.startTime);
        return pending ? k(x).localeCompare(k(y)) : k(y).localeCompare(k(x));
      });
      box.innerHTML = groups.map(g => this.classBlock(g)).join('');
      // ภาพย่อบนการ์ดคาบ กดเพื่อดูเต็มจอ รูปโหลดแยกด้วยโทเคน ไม่ฝังในหน้า
      box.querySelectorAll('.cls__ph').forEach(h => {
        const g = groups.find(x => x.key === h.dataset.gk);
        if (g) Photos.bindStrip(h, Activity.classPhotos(g), {});
      });
      box.querySelectorAll('[data-open]').forEach(b => {
        b.onclick = () => Activity.openForm(b.dataset.open);
      });
      return;
    }

    box.innerHTML = `<div class="qlist">
      ${this.head()}
      ${groups.map(g => this.line(g)).join('')}
    </div>`;

    box.querySelectorAll('[data-open]').forEach(b => {
      b.onclick = () => Activity.isParent()
        ? Activity.openDetail(b.dataset.open)
        : Activity.openForm(b.dataset.open);
    });
  },

  // ── คลาส ──────────────────────────────────────────────────
  classBlock(g) {
    const r       = g.lead;
    const pending = this.tab === 'pending';
    const todayCls = String(r.date) === String(UI.today());
    const admin   = !!this.data.isAdmin;

    return `
      <section class="cls">
        <header class="cls__h">
          <div class="cls__t">
            <b>${UI.esc(r.startTime)}–${UI.esc(r.endTime)} · ${UI.esc(r.courseName || 'ไม่ระบุคอร์ส')}</b>
            <small>${admin && r.trainerName ? UI.esc(r.trainerName) + ' · ' : ''}${
              UI.esc(UI.thaiDate(r.date, 'short'))}${
              todayCls ? ' · วันนี้'
                : pending ? ' · <span class="is-late">ค้าง ' + this.lateDays(r.date) + ' วัน</span>' : ''} · ${
              g.items.length} คน${this.classPhotos(g).length
                ? ' · รูป ' + this.classPhotos(g).length : ''}</small>
          </div>
          <button class="btn ${pending ? 'btn--primary' : 'btn--ghost'} btn--sm"
            data-open="${UI.esc(g.key)}">${pending ? 'บันทึกกิจกรรม' : 'แก้ไข'}</button>
        </header>
        ${!pending && r.summary ? `<p class="cls__note">${UI.esc(r.summary)}</p>` : ''}
        ${this.classPhotos(g).length ? `<div class="cls__ph" data-gk="${UI.esc(g.key)}">${
          Photos.strip(this.classPhotos(g), !!this.data.isAdmin || !this.isParent())}</div>` : ''}
        ${g.items.map(x => this.kidRow(x, g.key)).join('')}
      </section>`;
  },

  kidRow(x, key) {
    const dob = x.dob && typeof People !== 'undefined' ? People.age(x.dob) : '';
    const facts = [
      dob ? 'อายุ ' + dob : '',
      x.total ? 'เรียนแล้ว ' + x.taught + '/' + x.total + ' คาบ' : '',
    ].filter(Boolean).join(' · ');
    const att = x.attendance ? Attend.MARK[x.attendance] : '';

    return `
      <div class="crow crow--act">
        ${UI.face(x.childName, 36)}
        <span class="crow__who"><b>${UI.esc(x.childName)}${
          x.childFull && x.childFull !== x.childName ? ' <em>' + UI.esc(x.childFull) + '</em>' : ''}</b>
          ${facts ? `<small>${UI.esc(facts)}</small>` : ''}
          ${(x.alerts || []).length ? `<small class="warn">${UI.esc(x.alerts.join(' · '))}</small>` : ''}
          ${x.logged && x.note ? `<small class="crow__note">${UI.esc(x.note)}</small>` : ''}</span>
        <span class="crow__st">
          ${x.logged && x.rating
            ? `<span class="qln__stars">${'★'.repeat(Number(x.rating))}</span>` : ''}
          ${att
            ? `<span class="atag atag--${UI.esc(x.attendance)}">${UI.esc(att)}</span>`
            : '<span class="atag atag--none">ยังไม่ได้เช็กชื่อ</span>'}
        </span>
      </div>`;
  },

  // ── แผงด้านขวา ────────────────────────────────────────────
  paintSide() {
    const el = document.getElementById('actSide');
    if (!el) return;

    const open   = this.visible().filter(r => !r.logged);
    const groups = this.groupRows(open).sort((x, y) =>
      (String(x.lead.date) + x.lead.startTime).localeCompare(String(y.lead.date) + y.lead.startTime));
    const by = {};
    open.forEach(r => {
      const k = String(r.trainerId);
      if (!by[k]) by[k] = { name: r.trainerName || 'ไม่ระบุผู้สอน', n: 0, oldest: r.date };
      by[k].n++;
      if (String(r.date) < String(by[k].oldest)) by[k].oldest = r.date;
    });
    const trainers = Object.keys(by).map(k => by[k]).sort((a, b) => b.n - a.n);

    el.innerHTML = `
      <div class="panel">
        <div class="panel__h">ค้างบันทึก <span>${groups.length} คาบ</span></div>
        ${open.length ? `
          <div class="attside__big">${open.length}<small>นัดที่รอบันทึก</small></div>
          ${this.data.isAdmin && trainers.length > 1 ? trainers.map(t => `
            <div class="attside__t"><span>${UI.esc(t.name)}
              <small>ตั้งแต่ ${UI.esc(UI.thaiDate(t.oldest, 'short'))}</small></span>
              <b>${t.n}</b></div>`).join('') : ''}`
          : '<p class="qrow__empty">บันทึกครบแล้ว ไม่มีนัดค้าง</p>'}
      </div>
      ${groups.length ? `
      <div class="panel">
        <div class="panel__h">ค้างนานสุด <span>กดเพื่อบันทึก</span></div>
        ${groups.slice(0, 3).map(g => `
          <button class="attside__care attside__go" data-open="${UI.esc(g.key)}">
            ${UI.face(g.items[0].childName, 28)}
            <span class="qrow__b"><b>${UI.esc(g.lead.courseName || 'ไม่ระบุคอร์ส')}</b>
              <small>${UI.esc(UI.thaiDate(g.lead.date, 'short'))} · ${UI.esc(g.lead.startTime)} · ${
                g.items.length} คน</small>
              <small class="${this.lateDays(g.lead.date) > 14 ? 'warn' : ''}">ค้าง ${
                this.lateDays(g.lead.date)} วัน</small></span>
          </button>`).join('')}
      </div>` : ''}`;

    el.querySelectorAll('[data-open]').forEach(b => {
      b.onclick = () => Activity.openForm(b.dataset.open);
    });
  },

  // คาบเดียวกันคือคอร์ส วันเวลา และผู้สอนตรงกัน
  groupRows(rows) {
    const map = {};
    const out = [];

    rows.forEach(r => {
      const key = [r.date, r.startTime, r.endTime, r.courseName, r.trainerId].join('|');
      if (!map[key]) { map[key] = { key: key, lead: r, items: [] }; out.push(map[key]); }
      map[key].items.push(r);
    });

    return out;
  },

  // รูปของคาบ รวมจากทุกคนในคาบ รูปเดียวผูกหลายนัดจึงต้องตัดที่ซ้ำออก
  classPhotos(g) {
    const seen = {}, out = [];
    g.items.forEach(x => (x.photos || []).forEach(p => {
      if (!seen[p.id]) { seen[p.id] = 1; out.push(p); }
    }));
    return out;
  },

  // ── แถวงานค้าง ────────────────────────────────────────────
  // ของเดิมเป็นการ์ดเต็มความกว้าง ข้อความห้าสิบตัวอักษรกินพื้นที่พันกว่าพิกเซล
  // และแปะป้าย "สถานที่" "ค้างมา" ซ้ำทุกแถว ทั้งที่แท็บบอกอยู่แล้วว่ากำลังดูอะไร
  // เปลี่ยนเป็นคอลัมน์จริงที่มีหัวตารางครั้งเดียว แล้วจำกัดความกว้างไว้
  // เพราะหน้านี้คือคิวงานที่ต้องเคลียร์ ไม่ใช่หน้าที่เอาไว้เดินดูทีละใบ
  cols() {
    if (this.isParent()) return ['วันที่', 'คอร์ส', 'ผู้สอน', 'คะแนน', ''];
    return [
      'เวลา',
      'คอร์สและวันที่',
      'เด็ก',
      this.data.isAdmin ? 'ผู้สอน' : 'สถานที่',
      this.tab === 'pending' ? 'ค้างมา' : 'คะแนน',
      '',
    ];
  },

  head() {
    const mod = this.isParent() ? ' qhead--p' : '';
    return `<div class="qhead${mod}">
      ${this.cols().map(c => `<span>${UI.esc(c)}</span>`).join('')}
    </div>`;
  },

  stars(g) {
    return g.items.map(x => x.rating ? '★'.repeat(Number(x.rating)) : '—').join(' ');
  },

  line(g) {
    const r    = g.lead;
    const many = g.items.length > 1;
    const late = this.daysLate(r.date);

    // รวมข้อควรระวังของเด็กทุกคนในคาบ ตัดที่ซ้ำออก
    // ต้องอยู่ติดชื่อเด็ก ไม่ใช่บรรทัดล่างสุดของการ์ด เพราะเป็นเรื่องความปลอดภัย
    const alerts = [];
    g.items.forEach(x => (x.alerts || []).forEach(a => {
      if (alerts.indexOf(a) < 0) alerts.push(a);
    }));

    const names = g.items.map(x => x.childName).join(', ');

    if (this.isParent()) {
      return `<button class="qln qln--p" data-open="${UI.esc(g.key)}">
        <span class="qln__c">${UI.thaiDate(r.date, 'short')}</span>
        <span class="qln__c qln__c--strong">${UI.esc(r.courseName || 'ไม่ระบุคอร์ส')}</span>
        <span class="qln__c">${UI.esc(r.trainerName || '—')}</span>
        <span class="qln__c qln__stars">${this.stars(g)}</span>
        <span class="qln__go">ดู</span>
      </button>`;
    }

    return `<button class="qln" data-open="${UI.esc(g.key)}">
      <span class="qln__c qln__time">
        <b>${UI.esc(r.startTime)}</b><small>${UI.esc(r.endTime)}</small>
      </span>

      <span class="qln__c qln__c--strong">
        ${UI.esc(r.courseName || 'ไม่ระบุคอร์ส')}
        <small>${UI.thaiDate(r.date, 'short')}</small>
      </span>

      <span class="qln__c">
        ${UI.esc(names)}${many ? ` <span class="qln__n">${g.items.length} คน</span>` : ''}
        ${alerts.length ? `<small class="warn">${UI.esc(alerts.join(' · '))}</small>` : ''}
      </span>

      <span class="qln__c">${UI.esc(
        (this.data.isAdmin ? r.trainerName : r.location) || '—')}</span>

      <span class="qln__c ${this.tab === 'pending' ? this.lateClass(r.date) : ''}">
        ${this.tab === 'pending' ? UI.esc(late)
          : `<span class="qln__stars">${this.stars(g)}</span>`}
      </span>

      <span class="qln__go">${this.tab === 'pending' ? 'บันทึก' : 'แก้ไข'}</span>
    </button>`;
  },

  // ถ้าทาสีแดงทุกแถวที่เลยกำหนด สีแดงก็ไม่ได้บอกอะไรอีกต่อไป
  // ค้างสองสามวันเป็นเรื่องปกติของคนสอนทั้งวัน ค้างสองสัปดาห์คือคนจำไม่ได้แล้ว
  lateClass(date) {
    const n = this.lateDays(date);
    if (n > 14) return 'qln__c--late';
    if (n >= 3) return 'qln__c--soon';
    return '';
  },

  lateDays(date) {
    const a = new Date(date + 'T00:00:00');
    const b = new Date(UI.today() + 'T00:00:00');
    return Math.round((b - a) / 86400000);
  },

  // คำนวณจำนวนวันที่เดียว แล้วแปลงเป็นคำที่นี่
  daysLate(date) {
    if (date === UI.today()) return 'วันนี้';
    const days = this.lateDays(date);
    return days === 1 ? 'เมื่อวาน' : days + ' วัน';
  },

  isParent() { return !!this.data.isParent; },

  // ── มุมมองอ่านอย่างเดียวของผู้ปกครอง ──────────────────────
  // แยกบันทึกของคาบกับผลของบุตรหลานให้เห็นชัดว่าอันไหนเรื่องของใคร
  openDetail(key) {
    const g = this.groupRows(this.data.rows.filter(r => r.logged)).find(x => x.key === key);
    if (!g) return;

    const r = g.lead;

    UI.openSheet(`
      <div class="sheet__title">${UI.esc(r.courseName)}</div>
      <p class="sheet__sub">
        ${UI.thaiDate(r.date)} ${UI.esc(r.startTime)} – ${UI.esc(r.endTime)}
        ${r.trainerName ? ' · ' + UI.esc(r.trainerName) : ''}
      </p>

      <div class="dsection">
        <h3 class="dsection__title">สิ่งที่ฝึกในคาบนี้</h3>
        <p class="dnote">${UI.esc(r.summary)}</p>
        ${r.skills ? `<p class="hrow__meta">ทักษะที่ฝึก ${UI.esc(r.skills)}</p>` : ''}
        ${r.nextGoal ? `<p class="hrow__meta">ครั้งหน้า ${UI.esc(r.nextGoal)}</p>` : ''}
      </div>

      ${this.classPhotos(g).length ? `<div class="dsection">
        <h3 class="dsection__title">รูปกิจกรรม</h3>
        ${Photos.strip(this.classPhotos(g), false)}
      </div>` : ''}

      ${g.items.map(x => `
        <div class="dsection">
          <h3 class="dsection__title">ผลของ ${UI.esc(x.childName)}</h3>
          ${x.rating ? `<p class="hrow__stars" style="margin:0 0 4px">${'★'.repeat(Number(x.rating))}</p>` : ''}
          <p class="dnote">${UI.esc(x.note) || 'ผู้ฝึกสอนไม่ได้เขียนหมายเหตุเพิ่มเติม'}</p>
        </div>`).join('')}

      <div class="sheet__actions">
        <button class="btn btn--ghost" data-act="close">ปิด</button>
      </div>`);

    People.bindSheet({ close: () => UI.closeSheet() });
    Photos.bindStrip(document.querySelector('#sheet [data-pho]'), this.classPhotos(g), {});
  },


  // ── ฟอร์มบันทึก ───────────────────────────────────────────
  openForm(key) {
    const rows = this.data.rows.filter(r => r.logged !== (this.tab === 'pending'));
    const g    = this.groupRows(rows).find(x => x.key === key);
    if (!g) return;

    const r      = g.lead;
    const chosen = String(r.skills || '').split(',').map(x => x.trim()).filter(Boolean);

    UI.openSheet(`
      <div class="sheet__title">${r.logged ? 'แก้ไขบันทึก' : 'บันทึกกิจกรรม'}</div>
      <p class="sheet__sub">
        ${UI.esc(r.courseName)} · ${UI.thaiDate(r.date)} ${UI.esc(r.startTime)}
        · เด็ก ${g.items.length} คน
      </p>

      ${People.fgroup('บันทึกของคาบ', 'ใช้ร่วมกันทุกคนในคาบนี้')}
      <div class="field">
        <label class="field__label" for="a_summary">สรุปการฝึก</label>
        <textarea class="field__input" id="a_summary" rows="3"
          placeholder="วันนี้ฝึกอะไร ใช้อุปกรณ์อะไร ทำกิจกรรมอย่างไร">${UI.esc(r.summary)}</textarea>
      </div>

      <div class="field">
        <label class="field__label">ทักษะที่ฝึก</label>
        <div class="chipbar" id="a_skills">
          ${this.SKILLS.map(sk => `
            <button type="button" class="chipbtn${chosen.indexOf(sk) >= 0 ? ' is-on' : ''}"
              data-skill="${UI.esc(sk)}">${UI.esc(sk)}</button>`).join('')}
        </div>
      </div>

      ${People.finput('a_nextGoal', 'เป้าหมายครั้งหน้าของคาบ', r.nextGoal,
        'เช่น ฝึกกระโดดสองขาให้ต่อเนื่อง')}

      <div class="field">
        <label class="field__label">รูปกิจกรรม <small>สูงสุด ${Photos.MAX} รูป อัปครั้งเดียวทุกคนในคาบเห็น</small></label>
        <div id="a_photos"></div>
      </div>

      ${People.fgroup('ผลรายคน', 'เด็กแต่ละคนตอบสนองไม่เหมือนกัน บันทึกแยกกันได้')}
      ${g.items.map((x, i) => this.childBlock(x, i)).join('')}

      <div class="sheet__actions">
        ${r.logged && this.data.isAdmin
          ? `<button class="btn btn--danger" data-act="del" data-busy="กำลังลบ">ลบบันทึก</button>` : ''}
        <button class="btn btn--ghost" data-act="close">ยกเลิก</button>
        <button class="btn btn--primary" data-act="save" data-busy="กำลังบันทึก">บันทึก</button>
      </div>`);

    document.querySelectorAll('[data-skill]').forEach(b => {
      b.onclick = () => b.classList.toggle('is-on');
    });

    // ดาวของเด็กแต่ละคนแยกกัน จึงต้องอ้างอิงด้วยลำดับของคนนั้น
    document.querySelectorAll('[data-star]').forEach(b => {
      b.onclick = () => {
        const i = b.dataset.kid;
        const n = Number(b.dataset.star);
        document.getElementById('a_rating_' + i).value = n;
        document.querySelectorAll(`[data-kid="${i}"]`).forEach(x => {
          x.classList.toggle('is-on', Number(x.dataset.star) <= n);
        });
      };
    });

    People.bindSheet({
      close: () => UI.closeSheet(),
      save:  () => Activity.submit(g),
      del:   () => Activity.remove(g.items[0].id),
    });

    // รูปผูกกับทุกนัดของเด็กที่อยู่ในฟอร์มนี้ (ทุกคนเช็กมา/สายแล้วเพราะเป็นเงื่อนไขของฟอร์ม)
    // อัปแล้วบันทึกทันทีที่หลังบ้าน ไม่ต้องรอกดบันทึกฟอร์ม และถ้าปิดฟอร์มก็ยังอยู่
    Photos.editor(document.getElementById('a_photos'), {
      sessionIds: g.items.map(x => x.id),
      photos:     this.classPhotos(g),
      onChange:   (list) => this.photosChanged(g, list),
    });
  },

  // รูปเปลี่ยนแล้วหน้ารายการด้านหลังต้องเห็นตรงกัน และข้อมูลที่แคชไว้ต้องไม่เก่า
  photosChanged(g, list) {
    const copy = list.map(p => ({ id: p.id, scope: p.scope, at: p.at }));
    g.items.forEach(x => { x.photos = copy.map(p => Object.assign({}, p)); });
    API.clearCache('getActivityBoard');
    if (typeof this.paintList === 'function' && document.getElementById('actList')) this.paintList();
  },

  // ผลเช็กชื่อแสดงให้ดูอย่างเดียว การเช็กชื่อทำที่หน้าเช็กชื่อ
  // เด็กที่อยู่ในฟอร์มนี้ได้ต้องเช็กว่ามาหรือสายแล้วเท่านั้น (หลังบ้านบังคับด้วย)
  childBlock(x, i) {
    return `
      <div class="kidblock">
        <div class="kidblock__head">
          ${UI.face(x.childName, 32)}
          <span class="kidblock__name">${UI.esc(x.childName)}
            <span class="atag atag--${UI.esc(x.attendance || 'none')}">${
              UI.esc(x.attendance ? Attend.MARK[x.attendance] : 'ยังไม่ได้เช็กชื่อ')}</span></span>
          <div class="stars">
            ${[1, 2, 3, 4, 5].map(n => `
              <button type="button" class="star${Number(x.rating) >= n ? ' is-on' : ''}"
                data-kid="${i}" data-star="${n}" aria-label="${n} ดาว">★</button>`).join('')}
          </div>
        </div>

        ${x.alerts && x.alerts.length
          ? `<p class="acard__alert">${UI.esc(x.alerts.join(' · '))}</p>` : ''}

        <textarea class="field__input" id="a_note_${i}" rows="2"
          placeholder="พัฒนาการและสิ่งที่สังเกตเห็นของ${UI.esc(x.childName)}">${UI.esc(x.note)}</textarea>

        <input type="hidden" id="a_rating_${i}" value="${UI.esc(x.rating)}">
        <input type="hidden" id="a_session_${i}" value="${UI.esc(x.id)}">
      </div>`;
  },

  async submit(g) {
    const skills = Array.prototype.slice
      .call(document.querySelectorAll('[data-skill].is-on'))
      .map(b => b.dataset.skill);

    const payload = {
      summary:  People.val('a_summary'),
      skills:   skills.join(', '),
      nextGoal: People.val('a_nextGoal'),
      children: g.items.map((x, i) => ({
        sessionId:  People.val('a_session_' + i),
        rating:     People.val('a_rating_' + i),
        note:       People.val('a_note_' + i),
      })),
    };

    if (!payload.summary) { UI.toast('เขียนสรุปการฝึกของคาบก่อน', 'error'); return; }

    const res = await API.call('saveActivity', payload);
    if (!res.ok) { UI.toast(res.message, 'error'); return; }

    UI.toast('บันทึกแล้ว ' + res.data.count + ' คน');
    UI.closeSheet();
    this.reload();
  },

  async remove(sessionId) {
    const res = await API.call('removeActivity', { sessionId });
    if (!res.ok) { UI.toast(res.message, 'error'); return; }

    UI.toast('ลบบันทึกแล้ว นัดกลับไปเป็นรอบันทึก');
    UI.closeSheet();
    this.reload();
  },

  async reload() {
    // บันทึกแล้วยอดสอนแล้วในหน้าคอร์สและตารางนัดเปลี่ยนตาม
    App.invalidate();
    await this.render(document.getElementById('page'));
  },
};

PAGES.activity = (el) => Activity.render(el);
