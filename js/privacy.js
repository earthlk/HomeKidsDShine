// ============================================================
// Homey Kids D Shine — privacy.js
// แท็บ "ข้อมูลส่วนบุคคล" ในตั้งค่าศูนย์ (เฉพาะผู้ดูแลระบบ)
// ============================================================
// สามส่วน: ความยินยอมของผู้ปกครอง · คำขอใช้สิทธิ์ตาม PDPA · ประวัติการใช้งานระบบ
// ระบบไม่ลบข้อมูลให้เอง ผู้ดูแลตัดสินเป็นรายเคสแล้วบันทึกผลไว้ในคำขอ
// ============================================================

const Privacy = {
  data: null,
  audit: null,
  auditFilter: 'all',
  host: null,

  STATUS: {
    granted: ['ยินยอมแล้ว', 'pchip--ok'],
    revoked: ['ถอนความยินยอม', 'pchip--warn'],
    none:    ['ยังไม่มีบันทึก', 'pchip--muted'],
  },
  REQ_STATUS: {
    pending:  ['รอดำเนินการ', 'pchip--warn'],
    working:  ['กำลังดำเนินการ', 'pchip--warn'],
    done:     ['เสร็จสิ้น', 'pchip--ok'],
    rejected: ['ปฏิเสธ', 'pchip--muted'],
  },

  async render(host) {
    this.host = host;
    this.audit = null;
    host.innerHTML = UI.loading();
    const res = await API.call('getPrivacy');
    if (!res.ok) { host.innerHTML = UI.empty('โหลดไม่สำเร็จ', res.message); return; }
    this.data = res.data;
    this.paint();
    this.loadAudit();
  },

  async reload() {
    const res = await API.call('getPrivacy');
    if (!res.ok) { UI.toast(res.message, 'error'); return; }
    this.data = res.data;
    this.paint();
  },

  paint() {
    const d = this.data;
    const host = this.host;
    if (!host || !document.body.contains(host)) return;

    host.innerHTML = `
      <div class="pgrid">
        <div class="pgrid__col">
          ${Settings.panel('ความยินยอมของผู้ปกครอง',
            `ประกาศฉบับ ${UI.esc(d.noticeVersion)} · ยินยอมแล้ว ${d.counts.granted} · ต้องตาม ${d.counts.todo}`,
            this.consentRows())}
        </div>
        <div class="pgrid__col">
          ${Settings.panel('คำขอใช้สิทธิ์',
            d.counts.open ? `ค้าง ${d.counts.open}` + (d.counts.overdue ? ` · เลยกำหนด ${d.counts.overdue}` : '')
                          : 'ไม่มีคำขอค้าง',
            this.requestRows())}
          <div id="pvAudit">${Settings.panel('ประวัติการใช้งานระบบ', 'กำลังโหลด', UI.loading())}</div>
        </div>
      </div>`;
    this.bind();
    if (this.audit) this.paintAudit();
  },

  // ── ความยินยอม ────────────────────────────────────────────
  consentRows() {
    const rows = this.data.consents;
    if (!rows.length) return '<p class="sttext">ยังไม่มีข้อมูลผู้ปกครอง</p>';
    return '<div class="pvrows">' + rows.map(c => {
      const [label, cls] = this.STATUS[c.status];
      return `<div class="pvrow">
        <div class="pvrow__main">
          <div class="pvrow__name">${UI.esc(c.name)}</div>
          <div class="pvrow__sub">${c.children} คน${c.at ? ' · ' + UI.esc(UI.thaiDate(c.at.slice(0, 10), 'short')) : ''}</div>
        </div>
        <span class="pchip ${cls}">${label}</span>
        ${c.outdated ? '<span class="pchip pchip--warn">ประกาศฉบับเก่า</span>' : ''}
        <span class="pvrow__act">
          ${c.status === 'granted'
            ? `<button class="btn btn--ghost btn--sm" data-consent="${UI.esc(c.parentId)}" data-to="revoked">ถอน</button>`
            : `<button class="btn btn--ghost btn--sm" data-consent="${UI.esc(c.parentId)}" data-to="granted">บันทึกว่ายินยอม</button>`}
          <button class="btn btn--ghost btn--sm" data-export="${UI.esc(c.parentId)}">สำเนา</button>
        </span>
      </div>`;
    }).join('') + '</div>';
  },

  // ── คำขอ ──────────────────────────────────────────────────
  requestRows() {
    const rows = this.data.requests;
    const head = `<div class="pvrow__bar">
      <button class="btn btn--primary btn--sm" data-newreq>บันทึกคำขอใหม่</button></div>`;
    if (!rows.length) return head + '<p class="sttext">ยังไม่มีคำขอ ผู้ปกครองแจ้งขอสำเนา แก้ไข ลบ หรือถอนความยินยอมเมื่อไหร่ บันทึกไว้ที่นี่เพื่อนับกำหนด ' +
      this.data.deadlineDays + ' วัน</p>';
    return head + '<div class="pvrows">' + rows.map(r => {
      const [label, cls] = this.REQ_STATUS[r.status] || [r.status, ''];
      const due = r.daysLeft === null ? ''
        : r.overdue ? `<span class="pchip pchip--danger">เลยกำหนด ${-r.daysLeft} วัน</span>`
        : `<span class="pchip">เหลือ ${r.daysLeft} วัน</span>`;
      return `<button class="pvrow pvrow--btn" data-req="${UI.esc(r.id)}">
        <div class="pvrow__main">
          <div class="pvrow__name">${UI.esc(r.typeLabel)} · ${UI.esc(r.name)}</div>
          <div class="pvrow__sub">รับเมื่อ ${UI.esc(UI.thaiDate(r.requestedAt.slice(0, 10), 'short'))}</div>
        </div>
        ${due}<span class="pchip ${cls}">${label}</span>
      </button>`;
    }).join('') + '</div>';
  },

  // ── ประวัติการใช้งาน ──────────────────────────────────────
  CATS: [
    ['all',    'ทั้งหมด',     () => true],
    ['login',  'เข้าสู่ระบบ',  a => /^(LOGIN|LOGOUT|CHANGE_PASSWORD|REQUEST_RESET)$/.test(a)],
    ['photo',  'รูปภาพ',      a => /PHOTO/.test(a)],
    ['pdpa',   'PDPA',        a => /^PDPA_/.test(a)],
    ['delete', 'ลบข้อมูล',     a => /^DELETE|^UNLINK|^CANCEL|^VOID/.test(a)],
  ],
  LABEL: {
    LOGIN: 'เข้าสู่ระบบ', LOGOUT: 'ออกจากระบบ', CHANGE_PASSWORD: 'เปลี่ยนรหัสผ่าน',
    REQUEST_RESET: 'ขอรีเซ็ตรหัสผ่าน', UPLOAD_PHOTO: 'อัปโหลดรูป', DELETE_PHOTO: 'ลบรูป',
    SET_PHOTO: 'ตั้งรูปประจำตัว', PHOTO_SCOPE: 'เปลี่ยนสิทธิ์การเห็นรูป',
    PDPA_CONSENT: 'บันทึกความยินยอม', PDPA_REVOKE: 'บันทึกถอนความยินยอม',
    PDPA_REQUEST: 'รับคำขอใช้สิทธิ์', PDPA_PROCESS: 'ดำเนินการคำขอ', PDPA_EXPORT: 'ส่งออกสำเนาข้อมูล',
    CREATE: 'เพิ่มข้อมูล', UPDATE: 'แก้ไขข้อมูล', DELETE: 'ลบข้อมูล',
    UPDATE_SELF: 'แก้ข้อมูลตัวเอง', RESEND_INVITE: 'ส่งลิงก์ยืนยันใหม่',
  },

  async loadAudit() {
    const res = await API.call('getAuditTrail');
    if (!res.ok) {
      const b = document.getElementById('pvAudit');
      if (b) b.innerHTML = Settings.panel('ประวัติการใช้งานระบบ', '', `<p class="sttext">${UI.esc(res.message)}</p>`);
      return;
    }
    this.audit = res.data;
    this.paintAudit();
  },

  paintAudit() {
    const box = document.getElementById('pvAudit');
    if (!box || !this.audit) return;
    const cat = this.CATS.find(c => c[0] === this.auditFilter) || this.CATS[0];
    const rows = this.audit.events.filter(e => cat[2](String(e.action)));
    box.innerHTML = Settings.panel('ประวัติการใช้งานระบบ',
      `ล่าสุด ${this.audit.limit} รายการ`,
      `<div class="chipbar">${this.CATS.map(c =>
        `<button class="chipbtn${c[0] === this.auditFilter ? ' is-on' : ''}" data-acat="${c[0]}">${c[1]}</button>`).join('')}</div>
       ${rows.length ? '<div class="pvrows pvrows--scroll">' + rows.slice(0, 60).map(e => `
         <div class="pvrow">
           <div class="pvrow__main">
             <div class="pvrow__name">${UI.esc(this.LABEL[e.action] || e.action)}</div>
             <div class="pvrow__sub">${UI.esc(e.who || 'ระบบ')} · ${UI.esc(String(e.at).slice(0, 16))}</div>
           </div>
         </div>`).join('') + '</div>' : '<p class="sttext">ไม่มีรายการ</p>'}`);
    box.querySelectorAll('[data-acat]').forEach(b => {
      b.onclick = () => { Privacy.auditFilter = b.dataset.acat; Privacy.paintAudit(); };
    });
  },

  // ── ผูกปุ่ม ───────────────────────────────────────────────
  bind() {
    const host = this.host;
    host.querySelectorAll('[data-consent]').forEach(b => {
      b.onclick = async () => {
        b.disabled = true;
        const res = await API.call('setConsent', { parentId: b.dataset.consent, status: b.dataset.to });
        if (!res.ok) { b.disabled = false; UI.toast(res.message, 'error'); return; }
        UI.toast(b.dataset.to === 'granted' ? 'บันทึกความยินยอมแล้ว' : 'บันทึกการถอนความยินยอมแล้ว');
        await Privacy.reload();
        Privacy.loadAudit();
      };
    });
    host.querySelectorAll('[data-export]').forEach(b => {
      b.onclick = () => Privacy.exportCopy(b.dataset.export, b);
    });
    const nr = host.querySelector('[data-newreq]');
    if (nr) nr.onclick = () => Privacy.openNew();
    host.querySelectorAll('[data-req]').forEach(b => {
      b.onclick = () => Privacy.openRequest(b.dataset.req);
    });
  },

  async exportCopy(parentId, btn) {
    btn.disabled = true;
    const res = await API.call('exportPersonal', { parentId });
    btn.disabled = false;
    if (!res.ok) { UI.toast(res.message, 'error'); return; }
    const blob = new Blob([JSON.stringify(res.data, null, 2)], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'สำเนาข้อมูล-' + (res.data.parent.name || parentId) + '.json';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    UI.toast('ดาวน์โหลดสำเนาข้อมูลแล้ว ส่งให้เจ้าของข้อมูลโดยตรงเท่านั้น');
    Privacy.loadAudit();
  },

  openNew() {
    const d = this.data;
    UI.openSheet(`
      <div class="sheet__title">บันทึกคำขอใช้สิทธิ์</div>
      <p class="sheet__sub">นับกำหนด ${d.deadlineDays} วันจากวันที่ผู้ปกครองแจ้ง</p>
      ${People.fselect('r_parent', 'ผู้ปกครอง',
        d.consents.map(c => [c.parentId, c.name]), '')}
      ${People.fselect('r_type', 'ประเภทคำขอ', Object.keys(d.types).map(k => [k, d.types[k]]), 'copy')}
      ${People.finput('r_on', 'วันที่รับคำขอ', UI.today(), '', 'date')}
      <div class="field">
        <label class="field__label" for="r_reason">รายละเอียด</label>
        <textarea class="field__input" id="r_reason" rows="3" placeholder="ผู้ปกครองขออะไร ผ่านช่องทางไหน"></textarea>
      </div>
      <div class="sheet__actions">
        <button class="btn btn--ghost" data-act="close">ยกเลิก</button>
        <button class="btn btn--primary" data-act="save" data-busy="กำลังบันทึก">บันทึก</button>
      </div>`);
    People.bindSheet({
      close: () => UI.closeSheet(),
      save: async () => {
        const res = await API.call('savePdpaRequest', {
          parentId: People.val('r_parent'), requestType: People.val('r_type'),
          receivedOn: People.val('r_on'), reason: document.getElementById('r_reason').value,
        });
        if (!res.ok) { UI.toast(res.message, 'error'); return; }
        UI.closeSheet(); UI.toast('บันทึกคำขอแล้ว');
        await Privacy.reload(); Privacy.loadAudit();
      },
    });
  },

  openRequest(id) {
    const r = this.data.requests.find(x => String(x.id) === String(id));
    if (!r) return;
    const closed = r.status === 'done' || r.status === 'rejected';
    UI.openSheet(`
      <div class="sheet__title">${UI.esc(r.typeLabel)}</div>
      <p class="sheet__sub">${UI.esc(r.name)} · รับเมื่อ ${UI.esc(UI.thaiDate(r.requestedAt.slice(0, 10)))}</p>
      ${r.reason ? `<div class="notice notice--info">${UI.esc(r.reason)}</div>` : ''}
      ${r.type === 'delete' ? `<div class="notice notice--warn">
        ระบบไม่ลบข้อมูลให้เอง ใบเสร็จและบัญชีการเงินต้องเก็บตามกฎหมายภาษี
        ตัดสินเป็นรายเคส ลบหรือปกปิดข้อมูลเด็กที่ไม่จำเป็นต้องเก็บเอง แล้วบันทึกผลไว้ในหมายเหตุ</div>` : ''}
      ${r.type === 'copy' ? `<div class="notice notice--info">กดปุ่ม "สำเนา" ที่รายชื่อผู้ปกครองเพื่อดาวน์โหลดไฟล์ข้อมูล</div>` : ''}
      <div class="field">
        <label class="field__label" for="r_notes">หมายเหตุผลการดำเนินการ</label>
        <textarea class="field__input" id="r_notes" rows="3" ${closed ? 'readonly' : ''}>${UI.esc(r.notes)}</textarea>
        ${closed ? `<p class="fhint">ปิดเมื่อ ${UI.esc(String(r.processedAt).slice(0, 16))}</p>` : '<p class="fhint">ต้องใส่ก่อนปิดคำขอ</p>'}
      </div>
      <div class="sheet__actions">
        <button class="btn btn--ghost" data-act="close">ปิดหน้าต่าง</button>
        ${closed ? '' : `
          <button class="btn btn--ghost" data-act="working">กำลังดำเนินการ</button>
          <button class="btn btn--ghost" data-act="rejected">ปฏิเสธ</button>
          <button class="btn btn--primary" data-act="done">เสร็จสิ้น</button>`}
      </div>`);
    const go = status => async () => {
      const res = await API.call('processPdpaRequest',
        { id: r.id, status, notes: document.getElementById('r_notes').value });
      if (!res.ok) { UI.toast(res.message, 'error'); return; }
      UI.closeSheet(); UI.toast('บันทึกแล้ว');
      await Privacy.reload(); Privacy.loadAudit();
    };
    People.bindSheet({
      close: () => UI.closeSheet(),
      working: go('working'), rejected: go('rejected'), done: go('done'),
    });
  },
};
