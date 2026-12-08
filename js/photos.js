// ============================================================
// Homey Kids D Shine — photos.js
// รูปในบันทึกกิจกรรม: ย่อรูป อัปโหลด รูปย่อ และกดดูรูปเต็ม
// ============================================================
//
// รูปเด็กเป็นข้อมูลส่วนบุคคล หน้านี้จึงทำตามกฎสามข้อ
//   1. ย่อรูปในเบราว์เซอร์ก่อนส่ง เหลือรูปเต็มสูงสุด 1600px และรูปย่อ 360px
//      วาดผ่าน canvas จึงตัด EXIF (ตำแหน่ง GPS รุ่นกล้อง) ที่ติดมากับรูปถ่ายทิ้งหมด
//   2. ไม่มี URL ของรูปในหน้านี้เลย รูปมาเป็นข้อมูลผ่านคำสั่งที่ตรวจ token ทุกครั้ง
//   3. ไม่เก็บรูปลง localStorage/IndexedDB เก็บในหน่วยความจำของแท็บเท่านั้น
//      ปิดแท็บหรือออกจากระบบแล้วหายไปหมด ไม่ค้างในเครื่องที่ใช้ร่วมกัน
// ============================================================

const Photos = {

  MAX: 6,
  SCOPE: { family: 'ส่งถึงผู้ปกครอง', internal: 'ดูในศูนย์เท่านั้น' },

  _thumb: {},        // id → data URL ของรูปย่อ
  _full:  {},        // id → data URL ของรูปเต็ม เก็บแค่ไม่กี่ใบล่าสุด
  _order: [],

  // ล้างทุกอย่างตอนออกจากระบบ
  clear() { this._thumb = {}; this._full = {}; this._order = []; },

  // ── ย่อรูปในเบราว์เซอร์ ───────────────────────────────────
  async decode(file) {
    if (window.createImageBitmap) {
      // from-image ให้หมุนรูปตามที่ถ่ายมา ไม่งั้นรูปจากมือถือจะนอนตะแคง
      try { return await createImageBitmap(file, { imageOrientation: 'from-image' }); }
      catch (e) { /* ใช้วิธีสำรองด้านล่าง */ }
    }
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file);
      const im  = new Image();
      im.onload  = () => { URL.revokeObjectURL(url); resolve(im); };
      im.onerror = () => { URL.revokeObjectURL(url); reject(new Error('เปิดไฟล์นี้ไม่ได้ ใช้รูป JPEG หรือ PNG')); };
      im.src = url;
    });
  },

  draw(img, max, quality) {
    const w0 = img.width || img.naturalWidth;
    const h0 = img.height || img.naturalHeight;
    const k  = Math.min(1, max / Math.max(w0, h0));
    const c  = document.createElement('canvas');
    c.width  = Math.max(1, Math.round(w0 * k));
    c.height = Math.max(1, Math.round(h0 * k));
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#FFFFFF';              // PNG โปร่งใสจะได้ไม่กลายเป็นพื้นดำตอนเป็น JPEG
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.drawImage(img, 0, 0, c.width, c.height);
    return c.toDataURL('image/jpeg', quality);
  },

  // ขนาดเป็นไบต์ของข้อมูลที่ถอด base64 แล้ว
  bytesOf(url) { return Math.floor((url.length - url.indexOf(',') - 1) * 3 / 4); },

  async shrink(file) {
    if (!/^image\//.test(file.type || '')) throw new Error('เลือกได้เฉพาะไฟล์รูปภาพ');
    if (file.size > 30 * 1024 * 1024) throw new Error('ไฟล์ใหญ่เกิน 30 MB');

    const img = await this.decode(file);

    // ลดทีละขั้นจนไม่เกินเพดานที่หลังบ้านรับ รูปจากกล้องมือถือรุ่นใหม่ใหญ่ได้หลาย MB
    let full = '';
    [[1600, 0.82], [1600, 0.7], [1280, 0.7], [1024, 0.65]].some(([m, q]) => {
      full = this.draw(img, m, q);
      return this.bytesOf(full) <= 1500000;
    });
    const thumb = this.draw(img, 360, 0.72);

    if (img.close) img.close();
    if (this.bytesOf(full) > 1500000) throw new Error('รูปนี้ใหญ่เกินไปแม้ย่อแล้ว ลองรูปอื่น');
    return { full: full, thumb: thumb };
  },

  // รูปประจำตัว ตัดเป็นจัตุรัสจากกลางภาพ แล้วย่อ (ใหญ่ 1024 / ย่อ 200) ให้เหมาะกับการ์ดและวงกลมหน้าโปรไฟล์
  async shrinkSquare(file) {
    if (!/^image\//.test(file.type || '')) throw new Error('เลือกได้เฉพาะไฟล์รูปภาพ');
    if (file.size > 30 * 1024 * 1024) throw new Error('ไฟล์ใหญ่เกิน 30 MB');
    const img = await this.decode(file);
    const w = img.width || img.naturalWidth, h = img.height || img.naturalHeight;
    const side = Math.min(w, h), sx = (w - side) / 2, sy = (h - side) / 2;
    const make = (px, q) => {
      const c = document.createElement('canvas');
      c.width = c.height = Math.min(px, side);
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#FFFFFF'; ctx.fillRect(0, 0, c.width, c.height);
      ctx.drawImage(img, sx, sy, side, side, 0, 0, c.width, c.height);
      return c.toDataURL('image/jpeg', q);
    };
    let full = make(1024, 0.82);
    if (this.bytesOf(full) > 1500000) full = make(800, 0.7);
    const thumb = make(200, 0.72);
    if (img.close) img.close();
    if (this.bytesOf(full) > 1500000) throw new Error('รูปนี้ใหญ่เกินไปแม้ย่อแล้ว ลองรูปอื่น');
    return { full: full, thumb: thumb };
  },

  // ── รูปย่อ ────────────────────────────────────────────────
  async ensureThumbs(ids) {
    const need = ids.filter((id, i) => id && !this._thumb[id] && ids.indexOf(id) === i);
    for (let i = 0; i < need.length; i += 12) {
      const res = await API.call('getPhotoThumbs', { ids: need.slice(i, i + 12) });
      if (res.ok) Object.assign(this._thumb, res.data.thumbs);
    }
  },

  // ใส่รูปย่อให้ทุกช่อง [data-pid] ใน root หลังโหลดจากหลังบ้านเสร็จ
  async hydrate(root) {
    if (!root) return;
    const paint = () => root.querySelectorAll('[data-pid]').forEach(el => {
      const url = this._thumb[el.dataset.pid];
      const im  = el.querySelector('img');
      if (url && im && im.getAttribute('src') !== url) {
        im.src = url;
        el.classList.remove('is-load');
      }
    });
    paint();

    const ids = Array.prototype.map.call(root.querySelectorAll('[data-pid]'), el => el.dataset.pid);
    await this.ensureThumbs(ids);
    if (!document.body.contains(root)) return;
    paint();
    root.querySelectorAll('[data-pid].is-load').forEach(el => {
      el.classList.remove('is-load');
      el.classList.add('is-miss');
    });
  },

  // ── แถบรูปย่อ ─────────────────────────────────────────────
  tile(p, i, showScope) {
    return `<button type="button" class="pho__t is-load" data-pid="${UI.esc(p.id)}" data-i="${i}"
        aria-label="ดูรูปกิจกรรมที่ ${i + 1}">
      <img alt="" decoding="async">
      ${showScope && p.scope === 'internal' ? '<span class="pho__tag">ภายในศูนย์</span>' : ''}
    </button>`;
  },

  // แถบดูอย่างเดียว ใช้ในมุมมองผู้ปกครอง
  strip(list, showScope) {
    if (!list.length) return '';
    return `<div class="pho" data-pho>${list.map((p, i) => this.tile(p, i, showScope)).join('')}</div>`;
  },

  bindStrip(root, list, opts) {
    if (!root) return;
    root.querySelectorAll('[data-pid]').forEach(b => {
      b.onclick = () => this.view(list, Number(b.dataset.i), opts || {});
    });
    this.hydrate(root);
  },

  // ── ตัวแก้ไขรูปในฟอร์มบันทึกกิจกรรม ────────────────────────
  // o.sessionIds  นัดที่รูปจะผูกด้วย (ทุกคนในคาบที่เช็กมา/สาย)
  // o.photos      รูปที่มีอยู่แล้ว
  // o.scope()     ค่าขอบเขตที่เลือกอยู่ตอนนี้
  // o.onChange    เรียกทุกครั้งที่รายการรูปเปลี่ยน
  editor(host, o) {
    const st = { list: (o.photos || []).slice(), busy: 0, chain: Promise.resolve() };

    const paint = () => {
      const free = this.MAX - st.list.length - st.busy;
      host.innerHTML = `
        <div class="pho" data-pho>
          ${st.list.map((p, i) => this.tile(p, i, true)).join('')}
          ${Array.from({ length: st.busy }, () =>
            '<span class="pho__t is-up" aria-label="กำลังอัปโหลด"><span class="spinner spinner--sm"></span></span>').join('')}
          ${free > 0 ? `<label class="pho__t pho__add" aria-label="เพิ่มรูป">＋<small>เพิ่มรูป</small>
            <input type="file" accept="image/*" multiple hidden></label>` : ''}
        </div>
        <p class="pho__n">${st.list.length}/${this.MAX} รูป · ย่อขนาดอัตโนมัติก่อนส่ง และตัดข้อมูลตำแหน่งออก</p>`;

      host.querySelectorAll('[data-pid]').forEach(b => {
        b.onclick = () => this.view(st.list, Number(b.dataset.i), {
          manage:  true,
          setScope: async (id, scope) => {
            const r = await API.call('setActivityPhotoScope', { id: id, scope: scope });
            if (!r.ok) { UI.toast(r.message, 'error'); return false; }
            st.list.forEach(p => { if (p.id === id) p.scope = scope; });
            paint(); o.onChange && o.onChange(st.list);
            return true;
          },
          remove: async (id) => {
            const r = await API.call('deleteActivityPhoto', { id: id });
            if (!r.ok) { UI.toast(r.message, 'error'); return false; }
            st.list = st.list.filter(p => p.id !== id);
            delete this._thumb[id]; delete this._full[id];
            paint(); o.onChange && o.onChange(st.list);
            return true;
          },
        });
      });

      const inp = host.querySelector('input[type=file]');
      if (inp) inp.onchange = () => pick(Array.prototype.slice.call(inp.files), inp);
      this.hydrate(host);
    };

    const addOne = async (file) => {
      try {
        const pics = await this.shrink(file);
        const scope = (o.scope && o.scope()) || 'family';
        const res = await API.call('uploadActivityPhoto', {
          sessionIds: o.sessionIds, full: pics.full, thumb: pics.thumb, scope: scope,
        });
        if (!res.ok) throw new Error(res.message);
        const ph = res.data.photo;
        this._thumb[ph.id] = pics.thumb;       // มีรูปย่ออยู่ในมือแล้ว ไม่ต้องขอซ้ำ
        st.list.push(ph);
        o.onChange && o.onChange(st.list);
      } catch (e) {
        UI.toast(e.message || 'อัปโหลดรูปไม่สำเร็จ', 'error');
      } finally {
        st.busy--;
        if (document.body.contains(host)) paint();
      }
    };

    const pick = (files, inp) => {
      if (inp) inp.value = '';
      const free = this.MAX - st.list.length - st.busy;
      if (!files.length) return;
      if (files.length > free) UI.toast('ใส่ได้อีก ' + free + ' รูป ที่เหลือข้ามไป', 'error');
      files.slice(0, Math.max(free, 0)).forEach(f => {
        st.busy++;
        // ส่งทีละใบ ไม่ยิงพร้อมกัน หลังบ้านล็อกตอนนับจำนวนและเขียนแถว
        st.chain = st.chain.then(() => addOne(f));
      });
      paint();
    };

    paint();
    return { list: () => st.list, busy: () => st.busy };
  },

  // ── ดูรูปเต็ม ─────────────────────────────────────────────
  // opts.manage  แสดงปุ่มเปลี่ยนขอบเขต/ลบ (ผู้สอนและผู้ดูแลเท่านั้น)
  view(list, start, opts) {
    if (!list.length) return;
    opts = opts || {};
    this.closeView();

    const st = { i: Math.min(Math.max(start || 0, 0), list.length - 1), arm: false, timer: null };
    const wrap = document.createElement('div');
    wrap.className = 'lbx';
    wrap.id = 'lbx';
    wrap.setAttribute('role', 'dialog');
    wrap.setAttribute('aria-modal', 'true');
    wrap.setAttribute('aria-label', 'ดูรูปกิจกรรม');
    document.body.appendChild(wrap);

    const cur = () => list[st.i];

    const render = () => {
      const p = cur();
      if (!p) { this.closeView(); return; }
      const many = list.length > 1;
      wrap.innerHTML = `
        <div class="lbx__bar">
          <span class="lbx__n">${st.i + 1} / ${list.length}</span>
          <span class="lbx__sc">${UI.esc(this.SCOPE[p.scope] || '')}</span>
          <button type="button" class="lbx__x" data-lbx="close" aria-label="ปิด">✕</button>
        </div>
        <div class="lbx__stage">
          ${many ? '<button type="button" class="lbx__nav lbx__nav--p" data-lbx="prev" aria-label="รูปก่อนหน้า">‹</button>' : ''}
          <img class="lbx__img is-thumb" alt="รูปกิจกรรม">
          <span class="lbx__wait"><span class="spinner spinner--sm"></span></span>
          ${many ? '<button type="button" class="lbx__nav lbx__nav--n" data-lbx="next" aria-label="รูปถัดไป">›</button>' : ''}
        </div>
        ${opts.manage ? `<div class="lbx__foot">
          <button type="button" class="btn btn--ghost btn--sm" data-lbx="scope">${
            p.scope === 'family' ? 'เปลี่ยนเป็น ดูในศูนย์เท่านั้น' : 'เปลี่ยนเป็น ส่งถึงผู้ปกครอง'}</button>
          <button type="button" class="btn btn--danger btn--sm" data-lbx="del">${
            st.arm ? 'กดอีกครั้งเพื่อลบรูปนี้' : 'ลบรูปนี้'}</button>
        </div>` : ''}`;
      load();
    };

    // ขึ้นรูปย่อก่อนทันที (ขยายพอให้เห็นภาพรวม) แล้วสลับเป็นรูปเต็มเมื่อโหลดเสร็จ
    const load = async () => {
      const p  = cur();
      const im = wrap.querySelector('.lbx__img');
      const wt = wrap.querySelector('.lbx__wait');
      if (!p || !im) return;
      const id = p.id;

      if (this._full[id]) { im.src = this._full[id]; im.classList.remove('is-thumb'); wt.hidden = true; return; }
      if (this._thumb[id]) im.src = this._thumb[id];
      else this.ensureThumbs([id]).then(() => {
        if (cur() && cur().id === id && this._thumb[id] && !this._full[id]) im.src = this._thumb[id];
      });

      const res = await API.call('getPhoto', { id: id });
      if (!document.body.contains(wrap) || !cur() || cur().id !== id) return;
      wt.hidden = true;
      if (!res.ok) { UI.toast(res.message, 'error'); return; }

      this._full[id] = res.data.dataUrl;
      this._order = this._order.filter(x => x !== id).concat(id);
      while (this._order.length > 4) delete this._full[this._order.shift()];   // เก็บแค่สี่ใบล่าสุด
      im.src = res.data.dataUrl;
      im.classList.remove('is-thumb');
    };

    const go = (d) => {
      st.i = (st.i + d + list.length) % list.length;
      st.arm = false;
      render();
    };

    wrap.addEventListener('click', async (e) => {
      const b = e.target.closest('[data-lbx]');
      if (!b) { if (e.target === wrap || e.target.classList.contains('lbx__stage')) this.closeView(); return; }
      const act = b.dataset.lbx;
      if (act === 'close') this.closeView();
      else if (act === 'prev') go(-1);
      else if (act === 'next') go(1);
      else if (act === 'scope' && opts.setScope) {
        b.disabled = true;
        const p = cur();
        await opts.setScope(p.id, p.scope === 'family' ? 'internal' : 'family');
        if (document.body.contains(wrap)) render();
      } else if (act === 'del' && opts.remove) {
        // กดสองครั้งเพื่อลบ ไม่ใช้ confirm() เพราะบางหน้าต่างบล็อกไว้ แล้วปุ่มจะเหมือนไม่ทำงาน
        if (!st.arm) {
          st.arm = true; render();
          clearTimeout(st.timer);
          st.timer = setTimeout(() => { st.arm = false; if (document.body.contains(wrap)) render(); }, 3500);
          return;
        }
        b.disabled = true;
        const gone = cur().id;
        const ok = await opts.remove(gone);
        st.arm = false;
        if (!ok || !document.body.contains(wrap)) return;
        const at = list.findIndex(x => x.id === gone);
        if (at >= 0) list.splice(at, 1);       // ตัวแก้ไขกรองรายการของตัวเองแล้ว ส่วนนี้คือสำเนาในกล่องดู
        if (!list.length) { this.closeView(); return; }
        st.i = Math.min(st.i, list.length - 1);
        render();
      }
    });

    // ลูกศรซ้ายขวาเลื่อนรูป Esc ปิดเฉพาะกล่องดูรูป ไม่ให้ทะลุไปปิดฟอร์มด้านหลัง
    this._key = (e) => {
      if (e.key === 'Escape')          { e.stopImmediatePropagation(); this.closeView(); }
      else if (e.key === 'ArrowLeft')  { e.stopImmediatePropagation(); if (list.length > 1) go(-1); }
      else if (e.key === 'ArrowRight') { e.stopImmediatePropagation(); if (list.length > 1) go(1); }
    };
    document.addEventListener('keydown', this._key, true);

    // ปัดนิ้วบนมือถือ
    let x0 = null;
    wrap.addEventListener('touchstart', e => { x0 = e.touches[0].clientX; }, { passive: true });
    wrap.addEventListener('touchend', e => {
      if (x0 === null || list.length < 2) return;
      const dx = e.changedTouches[0].clientX - x0;
      x0 = null;
      if (Math.abs(dx) > 50) go(dx < 0 ? 1 : -1);
    }, { passive: true });

    render();
    const x = wrap.querySelector('.lbx__x');
    if (x) x.focus();
  },

  closeView() {
    const el = document.getElementById('lbx');
    if (el) el.remove();
    if (this._key) { document.removeEventListener('keydown', this._key, true); this._key = null; }
  },
};
