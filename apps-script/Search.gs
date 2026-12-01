// ============================================================
// Homey Kids D Shine — Search.gs
// ค้นหารวมจากทุกหน้า
// ============================================================
//
// ที่ต้องมีเพราะงานจริงที่เคาน์เตอร์เริ่มจากชื่อ ไม่ได้เริ่มจากหน้า
// ผู้ปกครองโทรมาถามเรื่องน้องมะลิ คนรับสายต้องหาให้เจอทันที
// ไม่ใช่มานั่งเดาว่าเรื่องที่เขาถามอยู่หน้าเด็ก หน้าคอร์ส หรือหน้ารับเงิน
//
// ผลลัพธ์พาไปหน้าปลายทางพร้อมใส่คำค้นให้ในช่องของหน้านั้น
// ไม่ได้เปิดกล่องรายละเอียดให้เลย เพราะแต่ละหน้ามีบริบทของตัวเอง
// เห็นแถวในหน้าของมันแล้วค่อยเลือกว่าจะทำอะไรต่อ ตรงกับที่คนคิดอยู่แล้ว
//
// กรองตามสิทธิ์เหมือนทุกที่ ผู้ปกครองค้นเจอเฉพาะลูกตัวเอง
// ผู้ฝึกสอนเจอเฉพาะเด็กในคาบของตัวเองกับคอร์สที่ตัวเองสอน
// ถ้าไม่กรอง ช่องค้นหาจะกลายเป็นช่องโหว่ที่ใหญ่กว่าทุกหน้ารวมกัน
// ============================================================

var SEARCH_MIN  = 2;    // สั้นกว่านี้ผลลัพธ์เยอะจนไม่ช่วยอะไร
var SEARCH_EACH = 6;    // ต่อหนึ่งประเภท
var SEARCH_MAX  = 18;   // รวมทุกประเภท

function searchAll(sess, p) {
  const q = String(p.q || '').trim().toLowerCase();
  if (q.length < SEARCH_MIN) return { q: q, hits: [] };

  const hit = (s) => String(s || '').toLowerCase().indexOf(q) >= 0;
  const out = [];

  const children = readAll(SHEET.CHILDREN);
  const parents  = readAll(SHEET.PARENTS);
  const courses  = readAll(SHEET.COURSES);

  // ── ขอบเขตตามสิทธิ์ ───────────────────────────────────────
  let okChild = null;     // null = เห็นหมด
  let okCourse = null;

  if (sess.role === ROLE.PARENT) {
    const mine = parents.filter(x => String(x.userId) === String(sess.userId))
      .map(x => String(x.id));
    okChild = {};
    children.forEach(c => {
      if (mine.indexOf(String(c.parentId)) >= 0) okChild[String(c.id)] = true;
    });
  } else if (sess.role === ROLE.TRAINER) {
    const me = readAll(SHEET.TRAINERS)
      .find(t => String(t.userId) === String(sess.userId));
    okChild  = {};
    okCourse = {};
    if (me) {
      const enr = indexBy(readAll(SHEET.ENROLLMENTS), 'id');
      readAll(SHEET.SESSIONS).forEach(s => {
        if (String(s.trainerId) !== String(me.id)) return;
        const e = enr[String(s.enrollmentId)];
        if (!e) return;
        okChild[String(e.childId)]   = true;
        okCourse[String(e.courseId)] = true;
      });
    }
  }

  const parentName = indexBy(parents, 'id');

  // ── เด็ก ──────────────────────────────────────────────────
  let n = 0;
  children.forEach(c => {
    if (n >= SEARCH_EACH) return;
    if (okChild && !okChild[String(c.id)]) return;
    if (!hit(c.name) && !hit(c.nickname) && !hit(c.school)) return;
    const mum = parentName[String(c.parentId)] || {};
    out.push({
      kind: 'child', label: 'เด็ก',
      id: String(c.id),
      title: c.nickname || c.name,
      sub: [c.name, mum.name].filter(Boolean).join(' · '),
      page: 'people',
      q: c.nickname || c.name,
    });
    n++;
  });

  // ── ผู้ปกครอง ─────────────────────────────────────────────
  // ผู้ปกครองไม่ต้องค้นหาตัวเอง ข้ามไปเลย
  if (sess.role !== ROLE.PARENT) {
    n = 0;
    parents.forEach(x => {
      if (n >= SEARCH_EACH) return;
      if (sess.role === ROLE.TRAINER) return;   // ครูไม่ต้องเห็นรายชื่อผู้ปกครองทั้งศูนย์
      if (!hit(x.name) && !hit(x.nickname) && !hit(x.phone)) return;
      const kids = children.filter(c => String(c.parentId) === String(x.id))
        .map(c => c.nickname || c.name);
      out.push({
        kind: 'parent', label: 'ผู้ปกครอง',
        id: String(x.id),
        title: x.name,
        sub: kids.length ? 'ลูก ' + kids.join(' ') : 'ยังไม่มีเด็กในระบบ',
        page: 'people',
        q: x.name,
      });
      n++;
    });
  }

  // ── ผู้ฝึกสอน ─────────────────────────────────────────────
  if (sess.role === ROLE.ADMIN) {
    n = 0;
    readAll(SHEET.TRAINERS).forEach(t => {
      if (n >= SEARCH_EACH) return;
      if (!hit(t.name) && !hit(t.phone) && !hit(t.specialization)) return;
      out.push({
        kind: 'trainer', label: 'ผู้ฝึกสอน',
        id: String(t.id),
        title: t.name,
        sub: t.specialization || '',
        page: 'trainers',
        q: t.name,
      });
      n++;
    });
  }

  // ── คอร์ส ─────────────────────────────────────────────────
  if (sess.role !== ROLE.PARENT) {
    n = 0;
    courses.forEach(c => {
      if (n >= SEARCH_EACH) return;
      if (okCourse && !okCourse[String(c.id)]) return;
      if (!hit(c.name) && !hit(c.category)) return;
      out.push({
        kind: 'course', label: 'คอร์ส',
        id: String(c.id),
        title: c.name,
        sub: [c.category, c.totalSessions ? c.totalSessions + ' คาบ' : '']
          .filter(Boolean).join(' · '),
        page: 'courses',
        q: c.name,
      });
      n++;
    });
  }

  return { q: q, hits: out.slice(0, SEARCH_MAX) };
}
