// ============================================================
// Homey Kids D Shine — app.js
// โครงหน้าแอป เมนูตามสิทธิ์ และตัวจัดการหน้า
// ============================================================

// ── เมนูของแต่ละสิทธิ์ ──────────────────────────────────────
// ลำดับในนี้คือลำดับที่แสดงจริง สี่รายการแรกจะขึ้นบนแท็บล่างของมือถือ
// จึงต้องเรียงรายการที่ใช้บ่อยที่สุดไว้ก่อน
//
// short คือป้ายสั้นสำหรับแท็บล่างบนมือถือ ซึ่งกว้างแค่ราวหนึ่งในสี่ของจอ
// ถ้าไม่ใส่จะใช้ label เต็มแล้วข้อความล้นขอบ
const NAV = {
  admin: [
    { id: 'home',     label: 'ภาพรวม',        icon: 'home' },
    { id: 'calendar', label: 'ตารางนัด',      icon: 'calendar' },
    // เช็กชื่ออยู่ก่อนบันทึกกิจกรรม เพราะเป็นลำดับงานจริง เช็กชื่อก่อนถึงจะบันทึกกิจกรรมได้
    { id: 'attendance', label: 'เช็กชื่อ',    icon: 'check' },
    { id: 'activity', label: 'บันทึกกิจกรรม', icon: 'note',   short: 'บันทึก' },
    { id: 'people',   label: 'เด็กและผู้ปกครอง', icon: 'people', short: 'เด็ก' },
    { id: 'trainers', label: 'ผู้ฝึกสอน',      icon: 'whistle' },
    { id: 'courses',  label: 'คอร์ส',          icon: 'book' },
    // การเงินแยกสามหน้า เพราะเป็นงานต่างชนิดกัน
    // รับเงินกับจ่ายค่าสอนเป็นงานที่ทำทุกวัน สรุปการเงินเปิดดูตอนปิดเดือน
    { id: 'income',   label: 'รับเงิน',        icon: 'wallet' },
    { id: 'payouts',  label: 'จ่ายค่าสอน',     icon: 'payout' },
    { id: 'ledger',   label: 'การเงินและบัญชี', icon: 'ledger', short: 'การเงิน' },
    { id: 'receipt',  label: 'ใบเสร็จ',        icon: 'receipt' },
    { id: 'users',    label: 'ผู้ใช้งาน',      icon: 'gear' },
    { id: 'settings', label: 'ตั้งค่าศูนย์',    icon: 'sliders', short: 'ตั้งค่า' },
    { id: 'privacy',  label: 'ข้อมูลส่วนบุคคล', icon: 'shield' },
  ],
  trainer: [
    { id: 'home',     label: 'ภาพรวม',        icon: 'home' },
    { id: 'calendar', label: 'ตารางสอน',      icon: 'calendar' },
    { id: 'attendance', label: 'เช็กชื่อ',    icon: 'check' },
    { id: 'activity', label: 'บันทึกกิจกรรม', icon: 'note', short: 'บันทึก' },
    { id: 'courses',  label: 'คอร์ส',          icon: 'book' },
    { id: 'payouts',  label: 'ค่าสอนของฉัน',  icon: 'wallet', short: 'ค่าสอน' },
  ],
  parent: [
    { id: 'home',     label: 'ภาพรวม',        icon: 'home' },
    { id: 'calendar', label: 'ตารางเรียน',    icon: 'calendar' },
    { id: 'courses',  label: 'คอร์สของเรา',   icon: 'book' },
    { id: 'activity', label: 'บันทึกการเรียน', icon: 'note', short: 'บันทึก' },
    { id: 'people',   label: 'ข้อมูลบุตรหลาน', icon: 'people', short: 'บุตรหลาน' },
    // ผู้ปกครองดูยอดค้างและประวัติการจ่ายของตัวเองได้ แต่แก้ไขอะไรไม่ได้
    { id: 'income',   label: 'ค่าเรียน',       icon: 'wallet' },
  ],
};

const ROLE_LABEL = {
  admin:   'ผู้ดูแลระบบ',
  trainer: 'ผู้ฝึกสอน',
  parent:  'ผู้ปกครอง',
};

// ── ทะเบียนหน้า ─────────────────────────────────────────────
// Phase ถัดไปเพิ่มหน้าใหม่โดยลงทะเบียนที่นี่ ไม่ต้องแก้ที่อื่น
const PAGES = {};

const App = {

  current: null,

  // ── เริ่มต้นแอป ───────────────────────────────────────────
  boot() {
    // มาจากลิงก์ยืนยันอีเมลหรือลิงก์ลืมรหัสผ่าน ให้ตั้งรหัสก่อน
    // แม้จะมี session ค้างอยู่ในเครื่อง เพราะคนที่เปิดลิงก์อาจเป็นคนละคน
    // สองลิงก์ใช้หน้าเดียวกัน ต่างแค่ชื่อพารามิเตอร์ ตัวหลังบ้านเป็นคนบอกว่าโหมดไหน
    const q      = new URLSearchParams(location.search);
    const invite = q.get('invite') || q.get('reset');
    if (invite) {
      Store.clear();
      Auth.renderInvite(invite);
      return;
    }

    if (Store.get('token')) {
      this.start();
    } else {
      Auth.renderSignIn();
    }
  },

  start() {
    this.renderShell();
    this.go('home');
  },

  // ── วาดโครงหน้า ───────────────────────────────────────────
  renderShell() {
    const role  = Store.get('role');
    const name  = Store.get('name') || '';
    const items = NAV[role] || [];

    const railLinks = items.map(item => `
      <button class="navlink" data-page="${item.id}">
        ${ICON[item.icon]}<span>${item.label}</span>
      </button>`).join('');

    // แท็บล่างของมือถือใส่ได้สี่ช่อง ถ้าเมนูมีเกินสี่ ช่องสุดท้ายต้องเป็น "เพิ่มเติม"
    // ไม่งั้นหน้าที่ห้าขึ้นไปจะเข้าไม่ได้เลยบนมือถือ เพราะไม่มีแถบข้างให้กด
    const tabs = this.tabsHtml(items, null);

    document.getElementById('root').innerHTML = `
      <div class="shell">
        <aside class="rail">
          <div class="rail__brand">
            <div class="rail__mark">${ICON.brand}</div>
            <div>
              <div class="rail__name">Homey Kids D<span class="rail__shine">Shine</span></div>
              <div class="rail__role">ศูนย์ฝึกเด็กเล็ก</div>
            </div>
          </div>
          <nav class="rail__nav">${railLinks}</nav>
        </aside>

        <div class="main">
          <header class="topbar">
            <h1 class="topbar__title" id="pageTitle">ภาพรวม</h1>

            <span class="topbar__date">${UI.thaiDate(UI.today())}</span>
            <button class="syncbtn" id="syncBtnTop" title="โหลดข้อมูลใหม่">
              ${ICON.refresh}<span class="syncbtn__t"></span>
            </button>
            <!-- ชื่อ วันที่ และปุ่มโหลดใหม่ เป็นเรื่องของ "คนนี้ ตอนนี้" เหมือนกัน
                 อยู่มุมเดียวกันจึงหาเจอเร็วกว่าแยกไปอยู่ท้ายแถบซ้าย -->
            <button class="topbar__account" id="accountBtn" title="บัญชีของฉัน">
              <span class="topbar__av">${UI.esc((name || '?').charAt(0))}</span>
              <span class="topbar__who">${UI.esc(name)}
                <small>${ROLE_LABEL[role] || role}</small>
              </span>
            </button>
          </header>
          <main class="page" id="page"></main>
        </div>
      </div>

      <nav class="tabbar">${tabs}</nav>`;

    document.querySelectorAll('[data-page]').forEach(btn => {
      btn.onclick = () => App.go(btn.dataset.page);
    });
    document.getElementById('accountBtn').onclick = () => App.openAccount();

    const moreTab = document.getElementById('moreTab');
    if (moreTab) moreTab.onclick = () => App.openMenu(items);

    document.querySelectorAll('.syncbtn').forEach(b => { b.onclick = () => Sync.now(); });
    Sync.start();

    this.refreshAlerts();
  },

  // ── ป้ายแจ้งเตือนบนเมนู ───────────────────────────────────
  // ของค้างต้องเห็นโดยไม่ต้องเปิดหน้าไปดู ไม่งั้นคาบที่เด็กขาดจะค้างอยู่เป็นเดือน
  // เรียกตอนเข้าระบบและหลังเช็กชื่อหรือตัดสินทุกครั้ง
  // ผู้ปกครองไม่มีหน้านี้ เรียกไปก็โดนปฏิเสธ จึงข้ามไปเลย
  async refreshAlerts() {
    if (Store.get('role') === 'parent') return;

    const res = await API.call('getAlerts');
    if (!res.ok) return;          // ป้ายเป็นของเสริม พลาดแล้วไม่ต้องรบกวนใคร

    this.alerts = Number(res.data.pending || 0) + Number(res.data.unchecked || 0);
    this.badge('attendance', this.alerts);
  },

  alerts: 0,

  badge(pageId, n) {
    document.querySelectorAll('[data-page="' + pageId + '"]').forEach(btn => {
      let dot = btn.querySelector('.navlink__n');

      if (!n) { if (dot) dot.remove(); return; }

      if (!dot) {
        dot = document.createElement('span');
        dot.className = 'navlink__n';
        btn.appendChild(dot);
      }
      dot.textContent = n > 99 ? '99+' : String(n);
    });
  },

  // ── ล้างข้อมูลที่เก็บไว้ทั้งหมด ────────────────────────────
  // เรียกหลังบันทึกทุกครั้ง ข้อมูลชุดหนึ่งมักกระทบอีกหลายหน้า
  // เช่น ลงทะเบียนคอร์สใหม่กระทบทั้งหน้าคอร์ส ตัวเลือกในฟอร์มลงนัด และปฏิทิน
  // ถ้าให้แต่ละหน้านึกเองว่าต้องล้างอะไร จะลืมและได้ข้อมูลเก่าค้างแบบหาสาเหตุยาก
  invalidate() {
    API.clearCache();
    if (typeof Cal !== 'undefined') Cal.meta = null;
  },

  // ── โหลดข้อมูลหน้าปัจจุบันใหม่ ─────────────────────────────
  async refresh() {
    this.invalidate();
    const page = document.getElementById('page');
    if (page && this.current) await this.go(this.current);
  },

  // ── กล่องบัญชีของฉัน ──────────────────────────────────────
  // ทางเข้าสู่การออกจากระบบสำหรับผู้ใช้มือถือ และเมนูที่ไม่ได้อยู่บนแท็บล่าง
  openAccount() {
    const role  = Store.get('role');
    const name  = Store.get('name') || '';
    const items = NAV[role] || [];
    const rest  = window.innerWidth < 768 ? items.slice(4) : [];

    const more = rest.length ? `
      <p style="font-size:var(--t-xs);color:var(--mist);margin-bottom:var(--sp-2)">เมนูอื่น</p>
      <div style="margin-bottom:var(--sp-4)">
        ${rest.map(i => `<button class="navlink" data-jump="${i.id}">
          ${ICON[i.icon]}<span>${i.label}</span></button>`).join('')}
      </div>` : '';

    UI.openSheet(`
      <div class="sheet__title">บัญชีของฉัน</div>
      <div class="rail__user" style="margin-bottom:var(--sp-4)">
        <div class="rail__avatar">${UI.esc(name.charAt(0))}</div>
        <div style="min-width:0">
          <div class="rail__username">${UI.esc(name)}</div>
          <div class="rail__role">${ROLE_LABEL[role] || role}</div>
        </div>
      </div>
      ${more}
      <button class="btn btn--ghost btn--block" id="editMe"
        style="margin-bottom:var(--sp-2)">แก้ข้อมูลส่วนตัว</button>

      <button class="btn btn--ghost btn--block" id="changePw"
        style="margin-bottom:var(--sp-2)">เปลี่ยนรหัสผ่าน</button>

      <button class="btn btn--ghost btn--block" id="sheetSignout">
        ${ICON.exit}<span>ออกจากระบบ</span>
      </button>`);

    document.querySelectorAll('[data-jump]').forEach(btn => {
      btn.onclick = () => { UI.closeSheet(); App.go(btn.dataset.jump); };
    });
    document.getElementById('editMe').onclick   = () => App.openProfile();
    document.getElementById('changePw').onclick = () => App.openChangePassword();

    document.getElementById('sheetSignout').onclick = () => {
      UI.closeSheet();
      Auth.signOut();
    };
  },

  // ── แก้ข้อมูลส่วนตัวของตัวเอง ─────────────────────────────
  // อ่านค่าใหม่จากชีตทุกครั้งที่เปิด ไม่ใช้ค่าที่ค้างใน Store
  // เพราะผู้ดูแลระบบอาจแก้ชื่อหรือเบอร์ให้ระหว่างที่ยังล็อกอินอยู่
  //
  // อีเมลโชว์ให้เห็นแต่แก้เองไม่ได้ เพราะเป็นทั้งชื่อผู้ใช้และช่องทาง
  // กู้รหัสผ่าน พิมพ์ผิดครั้งเดียวคือเข้าระบบไม่ได้อีก
  async openProfile() {
    const res = await API.call('getMe', {});
    if (!res.ok) { UI.toast(res.message, 'error'); return; }

    const me = res.data;
    UI.openSheet(`
      <div class="sheet__title">ข้อมูลส่วนตัว</div>
      ${People.finput('me_name', 'ชื่อ–สกุล', me.name || '')}
      ${People.finput('me_phone', 'เบอร์โทร', me.phone || '', 'กรอกหรือเว้นว่างได้')}

      ${People.section('แก้เองไม่ได้', [
        ['อีเมล', me.email || ''],
        ['สิทธิ์การใช้งาน', ROLE_LABEL[me.role] || me.role],
      ])}
      <p class="fhint">อีเมลใช้ทั้งเข้าสู่ระบบและกู้รหัสผ่าน ถ้าต้องเปลี่ยนอีเมลหรือสิทธิ์
        ให้ผู้ดูแลระบบแก้ที่หน้าผู้ใช้งาน ระบบจะส่งลิงก์ยืนยันไปที่อีเมลใหม่ให้เอง</p>

      <div class="sheet__actions">
        <button class="btn btn--ghost" data-act="close">ยกเลิก</button>
        <button class="btn btn--primary" data-act="save" data-busy="กำลังบันทึก">บันทึก</button>
      </div>`);

    People.bindSheet({
      close: () => UI.closeSheet(),
      save: async () => {
        const name = People.val('me_name').trim();
        if (!name) { UI.toast('กรอกชื่อด้วย', 'error'); return; }

        const out = await API.call('updateMe', {
          name:  name,
          phone: People.val('me_phone'),
        });
        if (!out.ok) { UI.toast(out.message, 'error'); return; }

        // ชื่อโผล่อยู่หลายที่ ทั้งแถบหัว เมนูบัญชี และคำทักทายหน้าแรก
        // อัปเดต Store แล้ววาดใหม่ ไม่ต้องให้ผู้ใช้ล็อกอินใหม่เพื่อเห็นชื่อตัวเอง
        Store.set({ name: out.data.name });
        UI.closeSheet();
        UI.toast('บันทึกข้อมูลส่วนตัวแล้ว');

        // แถบข้างและแท็บล่างวาดครั้งเดียวตอน start() ไม่ได้วาดใหม่ตอน go()
        // ถ้าไม่วาดโครงใหม่ ชื่อบนแถบข้างจะยังเป็นชื่อเก่าจนกว่าจะล็อกอินใหม่
        App.invalidate();
        App.renderShell();
        App.go(App.current);
      },
    });
  },

  // ── เปลี่ยนรหัสผ่านของตัวเอง ───────────────────────────────
  // รหัสผ่านเป็นของเจ้าของบัญชีเท่านั้น ผู้ดูแลระบบตั้งให้ไม่ได้
  // จึงต้องยืนยันด้วยรหัสเดิมก่อนเสมอ
  openChangePassword() {
    UI.openSheet(`
      <div class="sheet__title">เปลี่ยนรหัสผ่าน</div>
      ${People.finput('cp_old', 'รหัสผ่านเดิม', '', '', 'password')}
      ${People.finput('cp_new', 'รหัสผ่านใหม่', '', 'อย่างน้อย 8 ตัวอักษร', 'password')}
      ${People.finput('cp_confirm', 'ยืนยันรหัสผ่านใหม่', '', '', 'password')}
      <div class="sheet__actions">
        <button class="btn btn--ghost" data-act="close">ยกเลิก</button>
        <button class="btn btn--primary" data-act="save" data-busy="กำลังบันทึก">บันทึก</button>
      </div>`);

    People.bindSheet({
      close: () => UI.closeSheet(),
      save: async () => {
        const oldPassword = People.val('cp_old');
        const newPassword = People.val('cp_new');

        if (!oldPassword)                       { UI.toast('กรอกรหัสผ่านเดิมก่อน', 'error'); return; }
        if (newPassword.length < 8)             { UI.toast('รหัสผ่านใหม่ต้องยาวอย่างน้อย 8 ตัวอักษร', 'error'); return; }
        if (newPassword !== People.val('cp_confirm')) { UI.toast('รหัสผ่านใหม่สองช่องไม่ตรงกัน', 'error'); return; }

        const res = await API.call('changePassword', { oldPassword, newPassword });
        if (!res.ok) { UI.toast(res.message, 'error'); return; }

        UI.toast('เปลี่ยนรหัสผ่านแล้ว');
        UI.closeSheet();
      },
    });
  },

  // ── เมนูทั้งหมดบนมือถือ ───────────────────────────────────
  // แท็บล่างใส่ได้สี่ช่อง เมนูที่เหลือมารวมกันที่นี่
  // ขึ้นทุกรายการไม่ใช่เฉพาะที่เหลือ เพราะคนกดหาของมักไม่ทันคิดว่ารายการไหนอยู่แท็บล่างแล้ว
  openMenu(items) {
    UI.openSheet(`
      <div class="sheet__title">เมนู</div>
      <div class="menulist">
        ${items.map(i => `
          <button class="menulink${App.current === i.id ? ' is-on' : ''}" data-go="${i.id}">
            ${ICON[i.icon]}<span>${UI.esc(i.label)}</span>
          </button>`).join('')}
      </div>
      <div class="sheet__actions">
        <button class="btn btn--ghost btn--block" data-act="close">ปิด</button>
      </div>`);

    document.querySelectorAll('[data-go]').forEach(b => {
      b.onclick = () => { UI.closeSheet(); App.go(b.dataset.go); };
    });
    People.bindSheet({ close: () => UI.closeSheet() });
  },

  // ── แท็บล่างบนมือถือ ──────────────────────────────────────
  // มีที่แค่สี่ช่อง เมนูยาวกว่านั้นช่องสุดท้ายเป็นปุ่มเพิ่มเติม
  // ถ้าหน้าที่เปิดอยู่ไม่ได้อยู่ในสามช่องแรก ให้ยกมาแทนช่องที่สาม
  // ไม่งั้นคนที่อยู่หน้าจ่ายค่าสอนจะมองไม่เห็นว่าตัวเองอยู่ไหน
  tabsHtml(items, currentId) {
    const extra = items.length > 4;
    let shown = extra ? items.slice(0, 3) : items;

    if (extra && currentId && !shown.some(i => i.id === currentId)) {
      const cur = items.find(i => i.id === currentId);
      if (cur) shown = shown.slice(0, 2).concat([cur]);
    }

    return shown.map(item => `
      <button class="tabbar__item" data-page="${item.id}">
        ${ICON[item.icon]}<span>${item.short || item.label}</span>
      </button>`).join('') + (extra ? `
      <button class="tabbar__item" id="moreTab">
        ${ICON.menu}<span>เพิ่มเติม</span>
      </button>` : '');
  },

  // วาดแท็บล่างใหม่แล้วผูกเหตุการณ์ให้ปุ่มที่เพิ่งเกิด
  paintTabs(items, currentId) {
    const bar = document.querySelector('.tabbar');
    if (!bar) return;

    bar.innerHTML = this.tabsHtml(items, currentId);
    bar.querySelectorAll('[data-page]').forEach(btn => {
      btn.onclick = () => App.go(btn.dataset.page);
    });
    const more = document.getElementById('moreTab');
    if (more) more.onclick = () => App.openMenu(items);

    // แท็บถูกวาดใหม่ ป้ายที่เคยติดไว้หายไปด้วย ติดกลับจากตัวเลขที่จำไว้
    // ไม่เรียกหลังบ้านซ้ำ เพราะเปลี่ยนหน้าทีก็จะยิงทีหนึ่งโดยไม่จำเป็น
    if (this.alerts) this.badge('attendance', this.alerts);
  },

  // ── เปลี่ยนหน้า ───────────────────────────────────────────
  // ── เปิดหน้าปลายทางให้ตรงแท็บที่สั่งมา ────────────────────
  // หน้าภาพรวมส่งคนไปที่งานค้างเรื่องหนึ่ง ถ้าไปถึงแล้วเจอแท็บตั้งต้น
  // คนกดต้องหาแท็บที่ถูกเองอีกรอบ ซึ่งทำให้การกดจากหน้าแรกแทบไม่ช่วยอะไร
  //
  // เก็บความรู้ว่าแต่ละหน้าเก็บแท็บไว้ที่ไหนรวมไว้ตรงนี้ที่เดียว
  // แทนที่จะไปแก้ทุกโมดูลให้รู้จัก App.pending
  TABS: {
    attendance: (t) => { Attend.tab   = t; },
    activity:   (t) => { Activity.tab = t; },
    income:     (t) => { Income.tab   = t; },   // due | noprice | paid | all
    payouts:    (t) => { Payouts.tab  = t; },
    courses:    (t) => {
      // หน้าคอร์สมีสองแกน แท็บกับตัวกรองสถานะ
      if (t === 'catalog' || t === 'byTrainer' || t === 'enrollments') Courses.tab = t;
      else { Courses.tab = 'enrollments'; Courses.state = t; }
    },
  },

  pending: null,

  // ช่องค้นหาของแต่ละหน้าอยู่คนละที่ เก็บรวมไว้ตรงนี้ที่เดียวเหมือน TABS
  QUERIES: {
    people:   (q) => { People.query   = q; },
    trainers: (q) => { Trainers.query = q; },
    courses:  (q) => { Courses.query  = q; },
    income:   (q) => { Income.query   = q; },
    payouts:  (q) => { Payouts.query  = q; },
    users:    (q) => { Users.query    = q; },
  },

  applyPending(pageId) {
    const p = this.pending;
    this.pending = null;
    if (!p || p.page !== pageId) return;

    if (p.tab) {
      const apply = this.TABS[pageId];
      if (apply) { try { apply(p.tab); } catch (e) { /* หน้ายังไม่โหลด ปล่อยใช้ค่าตั้งต้น */ } }
    }

    // ส่งคำค้นไปให้หน้าปลายทาง ใช้ตอนลิงก์จากที่อื่นมาหาคนใดคนหนึ่ง
    // พามาถึงหน้าแล้วปล่อยให้หาเองในรายการยาว ๆ ไม่ต่างจากไม่ได้พามา
    if (p.q) {
      const put = this.QUERIES[pageId];
      if (put) { try { put(p.q); } catch (e) { /* หน้ายังไม่โหลด ปล่อยว่างไว้ */ } }
    }
  },

  // ช่องค้นหาของหน้าปลายทางเริ่มใหม่ทุกครั้งที่เข้าหน้า
  //
  // เดิมมีแค่หน้าเด็กที่ล้างให้เอง หน้าอื่นจำคำค้นเก่าไว้ข้ามการเข้าออก
  // ซึ่งทำให้กลับเข้ามาแล้วเห็นรายการไม่ครบโดยไม่รู้ว่าเพราะอะไร
  clearQuery(pageId) {
    const put = this.QUERIES[pageId];
    if (!put) return;
    try { put(''); } catch (e) { /* หน้ายังไม่โหลด ปล่อยว่างไว้ */ }
  },

  // ตัวกรองอื่นนอกจากช่องค้นหา (เมนูเลือก ช่วงวันที่ ช่วงอายุ ผู้สอน) กลับเป็นค่าตั้งต้นเมื่อเข้าหน้าใหม่
  // แท็บไม่ถูกล้าง เพราะเป็นมุมมองของหน้า ไม่ใช่ตัวกรอง ยกเว้นหน้าคอร์สที่ล้างตัวกรองสถานะ/หมวด
  FILTERS: {
    courses:  () => { Courses.state = 'all'; Courses.cat = 'all'; },
    people:   () => { People.band = 'all'; },
    users:    () => { Users.role = 'all'; },
    income:   () => { Income.who = 'all'; },
    payouts:  () => { Payouts.who = 'all'; Payouts.from = ''; Payouts.to = ''; },
    calendar: () => { Cal.who = ''; },
    activity: () => { Activity.who = ''; Activity.pCourse = 'all'; Activity.pChild = 'all'; },
    ledger:   () => { Ledger.from = ''; Ledger.to = ''; Ledger.mode = 'year'; Ledger.anchor = ''; Expenses.cat = 'all'; Expenses.q = ''; },
    expense:  () => { Ledger.from = ''; Ledger.to = ''; Ledger.mode = 'year'; Ledger.anchor = ''; Expenses.cat = 'all'; Expenses.q = ''; },
  },

  clearFilters(pageId) {
    const f = this.FILTERS[pageId];
    if (!f) return;
    try { f(); } catch (e) { /* หน้ายังไม่โหลด ปล่อยใช้ค่าตั้งต้น */ }
  },

  // หน้าที่เข้าถึงได้แต่ไม่มีปุ่มในเมนู เพราะเป็นงานที่ทำครั้งเดียว
  // ใส่ลงเมนูถาวรก็เปลืองที่ไปตลอดอายุการใช้งานเพื่องานที่ทำวันเดียว
  // ค่าที่เก็บคือเมนูที่ควรไฮไลต์ไว้ คนจะได้ไม่งงว่าตัวเองหลุดออกจากเมนูไปแล้ว
  SUBPAGE:  { setup: 'settings', expense: 'ledger' },
  SUBTITLE: { setup: 'เริ่มต้นระบบครั้งแรก' },

  go(pageId) {
    const role   = Store.get('role');
    const nav    = NAV[role] || [];
    const parent = this.SUBPAGE[pageId];
    const item   = nav.find(i => i.id === pageId) ||
                   (parent && nav.find(i => i.id === parent));
    if (!item) return;

    // โหลดหน้าเดิมซ้ำ (รีเฟรช ซิงก์) ไม่นับเป็นการเปลี่ยนหน้า จึงไม่ล้างตัวกรองที่ตั้งไว้
    const moved = pageId !== this.current;
    this.current = pageId;
    this.paintTabs(nav, parent || pageId);
    // ล้างก่อน แล้วค่อยใส่ของที่ส่งมา ไม่งั้นการล้างจะลบคำค้นที่เพิ่งใส่ไป
    this.clearQuery(pageId);
    if (moved) this.clearFilters(pageId);
    this.applyPending(pageId);

    // อัปเดตสถานะเมนูให้ตรงกับหน้าปัจจุบัน
    document.querySelectorAll('[data-page]').forEach(btn => {
      if (btn.dataset.page === (parent || pageId)) btn.setAttribute('aria-current', 'page');
      else btn.removeAttribute('aria-current');
    });

    document.getElementById('pageTitle').textContent =
      this.SUBTITLE[pageId] || item.label;

    // กดเปลี่ยนหลายหน้าติดกัน หน้าที่โหลดช้ากว่าอาจตอบกลับมาทีหลัง
    // แล้วเขียนทับหน้าที่ผู้ใช้เลือกล่าสุด
    //
    // แก้โดยสร้างกล่องเนื้อหาใหม่ทุกครั้งที่เปลี่ยนหน้า
    // หน้าเก่ายังถืออ้างอิงกล่องเดิมที่หลุดจากหน้าจอไปแล้ว เขียนลงไปก็ไม่มีใครเห็น
    const stale = document.getElementById('page');
    const page  = document.createElement('main');
    page.id        = 'page';
    page.className = 'page';
    stale.replaceWith(page);

    page.innerHTML = UI.loading();

    if (typeof Sync !== 'undefined') Sync.reset();

    const render = PAGES[pageId];
    if (render) {
      // render ของแต่ละหน้าเป็น async ถ้าพังระหว่างทางแล้วไม่มีใครจับ หน้าจะค้างที่ "กำลังโหลด" ตลอดไป
      // จึงจับไว้ที่นี่ที่เดียว แล้วบอกว่าพังเพราะอะไร พร้อมปุ่มลองใหม่
      Promise.resolve().then(() => render(page)).catch(err => {
        console.error('[page]', pageId, err);
        if (!page.isConnected || this.current !== pageId) return;
        page.innerHTML = `<div class="card"><div class="notice notice--error">
          โหลดหน้านี้ไม่สำเร็จ: ${UI.esc((err && err.message) || String(err))}</div>
          <p style="margin-top:var(--sp-3)"><button class="btn btn--ghost btn--sm" id="pageRetry">ลองใหม่</button></p></div>`;
        const b = page.querySelector('#pageRetry');
        if (b) b.onclick = () => { API.clearCache(); App.go(pageId); };
      });
    } else {
      // หน้าที่ยังไม่ได้ทำใน Phase นี้
      page.innerHTML = UI.empty(
        item.label,
        'ส่วนนี้ยังอยู่ระหว่างพัฒนา จะเปิดใช้งานใน Phase ถัดไป'
      );
    }
  },
};

// ── หน้าภาพรวม ──────────────────────────────────────────────
PAGES.home = (el) => Home.render(el);

// ============================================================
// การซิงก์ข้อมูล
// ============================================================
//
// ข้อมูลถูกเก็บไว้ในเครื่องหลังโหลดครั้งแรก เพื่อให้กดดูรายละเอียด
// ได้ทันทีโดยไม่ต้องรอหลังบ้าน แลกกับความเสี่ยงที่ข้อมูลจะเก่า
// ถ้ามีคนอื่นแก้ไขพร้อมกัน จึงต้องมีทั้งปุ่มกดเองและการโหลดใหม่ตามเวลา
//
const Sync = {

  EVERY: 5 * 60,     // โหลดใหม่ทุกห้านาที
  left:  0,
  timer: null,

  start() {
    this.reset();
    clearInterval(this.timer);
    this.timer = setInterval(() => Sync.tick(), 1000);

    // กลับมาที่แท็บนี้หลังจากไปทำอย่างอื่นนาน ข้อมูลน่าจะเก่าแล้ว
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden && Sync.left <= 0) Sync.now();
    });
  },

  reset() {
    this.left = this.EVERY;
    this.paint();
  },

  tick() {
    // แท็บที่ซ่อนอยู่ไม่ต้องนับ ผู้ใช้ไม่ได้ดูอยู่
    if (document.hidden) return;

    this.left--;
    this.paint();

    if (this.left <= 0) this.now();
  },

  paint() {
    const list = document.querySelectorAll('.syncbtn__t');
    if (!list.length) return;
    const m = Math.max(0, Math.floor(this.left / 60));
    const s = Math.max(0, this.left % 60);
    const txt = m + ':' + String(s).padStart(2, '0');
    list.forEach(el => { el.textContent = txt; });
  },

  async now() {
    const btns = document.querySelectorAll('.syncbtn');
    if (!btns.length) return;

    // ห้ามโหลดทับระหว่างที่ผู้ใช้กำลังกรอกฟอร์มอยู่ ข้อมูลที่พิมพ์จะหาย
    if (document.getElementById('sheet') || UI._busy) {
      this.left = 30;      // เลื่อนไปอีกครึ่งนาทีแล้วค่อยลองใหม่
      return;
    }

    btns.forEach(b => b.classList.add('is-spinning'));
    try {
      await App.refresh();
    } finally {
      btns.forEach(b => b.classList.remove('is-spinning'));
      this.reset();
    }
  },
};

// ── เริ่มทำงาน ──────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => App.boot());
