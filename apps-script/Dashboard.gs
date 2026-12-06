// ============================================================
// Homey Kids D Shine — Dashboard.gs
// หน้าภาพรวม
// ============================================================
//
// หลักของหน้านี้: ทุกตัวเลขต้องกดเข้าไปทำอะไรต่อได้
// ถ้าเห็นแล้วไม่รู้ว่าต้องทำอะไร ตัวเลขนั้นไม่ควรอยู่บนหน้านี้
// จำนวนเด็กทั้งหมด จำนวนคอร์สทั้งหมด รายได้สะสม เป็นตัวเลขประเภทที่ดูแล้วจบ
// ไม่ได้บอกว่าวันนี้ต้องลงมือทำอะไร จึงไม่เอาขึ้นหน้าแรก
//
// ตัวเลขทุกตัวดึงจากฟังก์ชันของหน้าจริง ไม่คำนวณใหม่เอง
// ถ้าคำนวณใหม่ วันหนึ่งสูตรสองที่จะต่างกัน แล้วหน้าแรกกับหน้าจริงจะตอบไม่ตรงกัน
// ซึ่งแย่กว่าไม่มีหน้าแรกเลย เพราะคนจะเลิกเชื่อทั้งสองหน้า
//
// ค่าใช้จ่ายของการทำแบบนี้คือการอ่านชีตเดิมซ้ำหลายรอบในคำขอเดียว
// แก้ด้วยแคชระดับคำขอใน Utils.gs ซึ่งล้างทุกครั้งที่มีการเขียน
// ============================================================

function getDashboard(sess) {
  const today = todayTH();

  const base = {
    role:  sess.role,
    name:  sess.name,
    today: today,
  };

  if (sess.role === ROLE.ADMIN)   return Object.assign(base, adminBoard(sess, today));
  if (sess.role === ROLE.TRAINER) return Object.assign(base, trainerBoard(sess, today));
  return Object.assign(base, parentBoard(sess, today));
}

// ── ตารางของวันนี้ ──────────────────────────────────────────
// รวมคาบที่เวลาเดียวกันคอร์สเดียวกันผู้สอนคนเดียวกันเป็นแถวเดียว
// เพราะนั่นคือหนึ่งคาบสอนจริง ไม่ใช่สามคาบ แค่มีเด็กสามคน
function todayClasses(sess, today, keep) {
  const rows = readAll(SHEET.SESSIONS)
    .filter(s => String(s.date) === today && s.status !== SESSION_STATUS.CANCELLED)
    .filter(s => !keep || keep(s));

  if (!rows.length) return [];

  const childMap   = indexBy(readAll(SHEET.CHILDREN), 'id');
  const courseMap  = indexBy(readAll(SHEET.COURSES), 'id');
  const trainerMap = indexBy(readAll(SHEET.TRAINERS), 'id');
  const enrollMap  = indexBy(readAll(SHEET.ENROLLMENTS), 'id');

  const groups = {};
  rows.forEach(s => {
    // คาบไม่ได้เก็บ courseId ไว้เอง ต้องเดินผ่านใบลงทะเบียน
    // หนึ่งแถวในชีตคาบ = เด็กหนึ่งคนในคาบหนึ่งคาบ คอร์สจึงมาจากใบลงทะเบียนของเด็กคนนั้น
    const enr   = enrollMap[String(s.enrollmentId)] || {};
    const child = childMap[String(enr.childId)] || {};
    const key   = [s.trainerId, enr.courseId, s.startTime, s.endTime].join('|');

    if (!groups[key]) {
      groups[key] = {
        key:         key,
        startTime:   s.startTime,
        endTime:     s.endTime,
        courseName:  (courseMap[String(enr.courseId)] || {}).name || '',
        trainerId:   s.trainerId || '',
        trainerName: (trainerMap[String(s.trainerId)] || {}).name || '',
        location:    s.location || '',
        kids:        [],
        alerts:      [],
        checked:     0,
      };
    }

    const g = groups[key];

    g.kids.push(child.nickname || child.name || '');
    if (s.attendance) g.checked++;

    // ข้อควรระวังของทุกคนในคาบ รวมไว้ที่คาบ ตัดที่ซ้ำออก
    childAlerts(child).forEach(a => {
      if (g.alerts.indexOf(a) < 0) g.alerts.push(a);
    });
  });

  return Object.keys(groups).map(k => groups[k])
    .sort((a, b) => String(a.startTime).localeCompare(String(b.startTime)));
}

// จำนวนคาบที่ยังไม่ได้บันทึกกิจกรรม นับเป็น "คาบ" ไม่ใช่ "แถวเด็ก"
// เพราะหน้าบันทึกกิจกรรมรวมเด็กที่เรียนคาบเดียวกันเป็นรายการเดียว
// ถ้าหน้าแรกบอก 12 แล้วกดเข้าไปเห็น 11 รายการ คนจะเริ่มไม่เชื่อตัวเลขบนหน้าแรก
// คีย์ต้องตรงกับที่ js/activity.js ใช้จัดกลุ่มเป๊ะ ๆ
function unloggedClasses(activity) {
  const seen = {};
  let n = 0;
  activity.rows.forEach(r => {
    if (r.logged) return;
    const key = [r.date, r.startTime, r.endTime, r.courseName, r.trainerId].join('|');
    if (seen[key]) return;
    seen[key] = true;
    n++;
  });
  return n;
}

// อายุเป็นวันของวันที่หนึ่งเทียบกับวันนี้ ใช้บอกว่าของค้างเก่าแค่ไหน
// คำนวณจากสตริงวันที่ตรง ๆ ไม่ผ่านเขตเวลา เพราะวันที่ในชีตเป็นวันตามเวลาไทยอยู่แล้ว
function dashAgeDays(iso, today) {
  const a = String(iso || '').slice(0, 10).split('-').map(Number);
  const b = String(today || '').slice(0, 10).split('-').map(Number);
  if (a.length !== 3 || b.length !== 3 || !a[0] || !b[0]) return 0;
  return Math.max(0, Math.round((Date.UTC(b[0], b[1] - 1, b[2]) - Date.UTC(a[0], a[1] - 1, a[2])) / 86400000));
}

// คาบที่ยังไม่ได้บันทึก แยกตามผู้สอน พร้อมวันที่เก่าสุด
// นับเป็นคาบแบบเดียวกับ unloggedClasses ให้ตัวเลขรวมตรงกับตัวเลขในหน้าบันทึกกิจกรรม
function unloggedSummary(activity, today) {
  const seen = {};
  const byTrainer = {};
  let n = 0;
  let oldest = '';
  activity.rows.forEach(r => {
    if (r.logged) return;
    const key = [r.date, r.startTime, r.endTime, r.courseName, r.trainerId].join('|');
    if (seen[key]) return;
    seen[key] = true;
    n++;
    const t = r.trainerName || '';
    byTrainer[t] = (byTrainer[t] || 0) + 1;
    if (!oldest || String(r.date) < oldest) oldest = String(r.date);
  });
  const top = Object.keys(byTrainer).sort((a, b) => byTrainer[b] - byTrainer[a])[0] || '';
  return { n: n, oldest: oldest, age: oldest ? dashAgeDays(oldest, today) : 0,
           top: top, topN: top ? byTrainer[top] : 0 };
}

// คาบที่สอนแล้วแต่ยังไม่ได้จ่ายค่าสอน แยกตามผู้สอน
// ใช้ getFinanceBoard ตัวเดียวกับหน้าจ่ายค่าสอน ตัวเลขจึงตรงกันเสมอ
function unpaidTeaching(sess) {
  const board = getFinanceBoard(sess, {});
  const byTrainer = {};
  let total = 0;
  (board.classes || []).forEach(c => {
    const fee = Number(c.fee) || 0;
    total += fee;
    const t = c.trainerName || '';
    byTrainer[t] = (byTrainer[t] || 0) + fee;
  });
  return { total: total, count: (board.classes || []).length,
           byTrainer: Object.keys(byTrainer)
             .sort((a, b) => byTrainer[b] - byTrainer[a])
             .map(t => ({ name: t, amount: byTrainer[t] })) };
}

// ── ผู้ดูแลระบบ ─────────────────────────────────────────────
function adminBoard(sess, today) {
  const att      = getAttendanceBoard(sess, {});
  const activity = getActivityBoard(sess, {});
  const income   = getIncomeBoard(sess, {});
  const courses  = getCourseBoard(sess, {});

  // คาบที่จ่ายเงินมาแล้วแต่ยังไม่มีวัน เป็นหนี้ที่ศูนย์ติดผู้ปกครองอยู่
  // ไม่ใช่หนี้เงิน แต่เป็นหนี้คาบสอน และเป็นของค้างที่เงียบที่สุด
  // เพราะไม่มีใครทวง จนกว่าผู้ปกครองจะถามว่าทำไมยังไม่ได้เรียนสักที
  let unbooked = 0;
  let unbookedKids = 0;
  courses.enrollments.forEach(e => {
    if (e.state !== 'active') return;
    const left = Number(e.remaining) || 0;
    if (left > 0) { unbooked += left; unbookedKids++; }
  });

  const noTrainer = courses.enrollments
    .filter(e => !e.trainerId && e.state !== 'closed').length;

  // แท็บค้างชำระในหน้ารับเงินคือทุกรายการที่ยังไม่ครบ ซึ่งรวมรายการที่ยังไม่ตั้งราคา
  // ตัวเลขบนหน้าแรกต้องนับแบบเดียวกัน ไม่งั้นกดเข้าไปแล้วเห็นคนละจำนวน
  const unpaid   = income.rows.filter(r => r.status !== FEE_STATUS.PAID);
  const dueTotal = income.rows.reduce((s, r) => s + r.due, 0);
  const noPrice  = income.rows.filter(r => r.status === FEE_STATUS.NOPRICE).length;

  const classes = todayClasses(sess, today);
  const unlogged = unloggedSummary(activity, today);
  const owed = unpaidTeaching(sess);

  const attN = att.unchecked.length + att.todayRows.length;
  const attOldest = att.unchecked.length ? String(att.unchecked[0].date) : '';

  // นับคาบของวันนี้แยกตามผู้สอน ไว้บอกว่าใครสอนกี่คาบ
  const perTrainer = {};
  classes.forEach(c => {
    const t = c.trainerName || '—';
    perTrainer[t] = (perTrainer[t] || 0) + 1;
  });

  // คอร์สที่เหลือให้สอนอีกไม่เกินหนึ่งคาบ ต้องชวนผู้ปกครองต่อก่อนเด็กหลุด
  const ending = courses.enrollments.filter(e =>
    e.state === 'active' && (e.totalSessions - e.done) > 0 && (e.totalSessions - e.done) <= 1);

  // ค้างเกิน 30 วัน นับจากวันที่เริ่มเรียนของรายการนั้น
  // ระบบยังไม่เก็บวันครบกำหนดชำระ จึงใช้วันเริ่มเรียนเป็นตัวแทน
  const overdue = income.rows.filter(r =>
    r.due > 0 && r.status !== FEE_STATUS.NOPRICE &&
    r.startDate && dashAgeDays(r.startDate, today) > 30);

  // บัญชีที่ยังไม่ได้ตั้งรหัสผ่านจากลิงก์ที่ส่งไป
  const unverified = readAll(SHEET.USERS).filter(u =>
    isTrue(u.active) && String(u.role) !== ROLE.ADMIN && !isVerified(u));

  const money = (n) => Math.round(n).toLocaleString('en-US');
  const names = (arr, n) => arr.slice(0, n).join(' ') + (arr.length > n ? ' และอีก ' + (arr.length - n) : '');

  // ลำดับความด่วนกำหนดเองที่นี่ ไม่เรียงตามจำนวน
  // เพราะจำนวนไม่ได้แปลว่าสำคัญกว่า บันทึกกิจกรรมค้าง 12 คาบ
  // ไม่ได้ด่วนกว่าเงินที่ยังเก็บไม่ได้ 17,000 บาท
  //   1 ตั้งราคา        ติดอยู่ตรงนี้คือเก็บเงินไม่ได้เลย
  //   2 เช็กชื่อ         ค้างอยู่คือค่าสอน คาบคงเหลือ และบันทึกกิจกรรมเดินต่อไม่ได้
  //   3 คอร์สใกล้หมด     ผู้ปกครองต้องตัดสินใจต่อก่อนคาบสุดท้าย
  //   4 ตัดสินคาบ        กระทบจำนวนคาบที่ผู้ปกครองจ่ายมาแล้ว
  //   5-6 เงินเข้า       ค้างชำระ และค้างเกิน 30 วัน
  //   7 เงินออก          ค่าสอนที่สอนแล้วยังไม่ได้จ่าย
  //   8 คาบที่ยังไม่นัด   ศูนย์ติดหนี้คาบสอนอยู่ แต่ยังไม่มีใครทวง
  //   9-10 จัดระเบียบ    ผู้สอน และบัญชีที่ยังไม่ยืนยัน
  //   11 บันทึกกิจกรรม   สำคัญ แต่ช้าได้ที่สุดในกองนี้
  return {
    classes: classes,
    strip: [
      { k: 'คาบวันนี้', v: classes.length,
        sub: Object.keys(perTrainer).slice(0, 3).map(t => t + ' ' + perTrainer[t]).join(' · ') || 'วันนี้ไม่มีคาบ' },
      { k: 'ค้างเช็กชื่อ', v: attN, tone: attN ? 'alert' : '',
        sub: attN ? (attOldest ? 'เก่าสุด ' + dashAgeDays(attOldest, today) + ' วัน' : 'ของวันนี้') : 'เคลียร์แล้ว' },
      { k: 'ค้างบันทึก', v: unlogged.n, tone: unlogged.n ? 'warn' : '',
        sub: unlogged.top ? unlogged.top + ' ' + unlogged.topN : 'เคลียร์แล้ว' },
      { k: 'ค้างชำระ', v: Math.round(dueTotal), fmt: 'money', tone: dueTotal ? 'warn' : '',
        sub: unpaid.length ? unpaid.length + ' รายการ' : 'ครบทุกรายการ' },
    ],
    jobs: [
      { id: 'noprice', page: 'income', tab: 'noprice', rank: 1,
        n: noPrice, label: 'รายการที่ยังไม่ได้ตั้งราคา เก็บเงินไม่ได้จนกว่าจะตั้ง', tone: 'alert',
        sub: names(income.rows.filter(r => r.status === FEE_STATUS.NOPRICE)
          .map(r => r.childName + ' ' + r.courseName), 2) },
      { id: 'attend-unchecked', page: 'attendance', tab: 'unchecked', rank: 2,
        n: attN, label: 'คาบที่ยังไม่ได้เช็กชื่อ',
        tone: att.unchecked.length ? 'alert' : 'warn',
        sub: att.unchecked.length
          ? 'ค้างมาจากวันก่อน ' + att.unchecked.length + ' คาบ · เก่าสุด ' + dashAgeDays(attOldest, today) + ' วัน'
          : 'ของวันนี้' },
      { id: 'ending', page: 'courses', tab: 'active', rank: 3,
        n: ending.length, label: 'คอร์สใกล้หมด', tone: 'alert',
        sub: names(ending.map(e => e.childName), 3) + ' เหลืออีก 1 คาบ' },
      { id: 'attend-pending', page: 'attendance', tab: 'pending', rank: 4,
        n: att.pending.length, label: 'คาบที่เด็กขาด รอตัดสินว่าจะคืนคาบหรือตัดคาบ', tone: 'warn',
        sub: names(att.pending.map(r => r.childName), 3) },
      { id: 'due', page: 'income', tab: 'due', rank: 5,
        n: unpaid.length, label: 'รายการที่ยังเก็บเงินไม่ครบ', tone: 'warn',
        sub: dueTotal ? 'รวม ' + money(dueTotal) + ' บาท' : '' },
      { id: 'overdue', page: 'income', tab: 'due', rank: 6,
        n: overdue.length, label: 'ค้างชำระเกิน 30 วัน', tone: 'warn',
        sub: overdue.slice(0, 2).map(r => r.childName + ' ' + money(r.due)).join(' · ') },
      { id: 'payout', page: 'payouts', tab: 'due', rank: 7,
        n: Math.round(owed.total), fmt: 'money', label: 'ค้างจ่ายค่าสอน', tone: 'warn',
        sub: owed.byTrainer.slice(0, 3).map(t => t.name + ' ' + money(t.amount)).join(' · ') },
      { id: 'unbooked', page: 'courses', tab: 'active', rank: 8,
        n: unbookedKids, label: 'เด็กที่จ่ายเงินมาแล้วแต่ยังมีคาบที่ไม่ได้นัด', tone: 'warn',
        sub: unbooked ? 'รวม ' + unbooked + ' คาบ' : '' },
      { id: 'notrainer', page: 'courses', tab: 'noTrainer', rank: 9,
        n: noTrainer, label: 'การลงทะเบียนที่ยังไม่ได้กำหนดผู้สอน', tone: 'warn' },
      { id: 'unverified', page: 'users', tab: '', rank: 10,
        n: unverified.length, label: 'บัญชียังไม่ยืนยันอีเมล', tone: 'warn',
        sub: names(unverified.map(u => u.name || u.email), 2) },
      { id: 'activity', page: 'activity', tab: 'pending', rank: 11,
        n: unlogged.n, label: 'คาบที่สอนแล้วยังไม่ได้บันทึกกิจกรรม', tone: 'warn',
        sub: unlogged.oldest ? 'เก่าสุด ' + unlogged.age + ' วัน' : '' },
    ].filter(j => j.n > 0),
  };
}

// ── ผู้ฝึกสอน ───────────────────────────────────────────────
function trainerBoard(sess, today) {
  const att      = getAttendanceBoard(sess, {});
  const activity = getActivityBoard(sess, {});

  if (att.noProfile) {
    return { classes: [], jobs: [], strip: [], noProfile: true };
  }

  // ของตัวเองเท่านั้น เทียบด้วย id ไม่ใช่ชื่อ เพราะชื่อซ้ำกันได้
  const me = readAll(SHEET.TRAINERS)
    .find(t => String(t.userId) === String(sess.userId));
  const mine = todayClasses(sess, today)
    .filter(c => me && String(c.trainerId) === String(me.id));

  const unlogged = unloggedSummary(activity, today);
  const owed     = unpaidTeaching(sess);
  const attN     = att.unchecked.length + att.todayRows.length;
  const attOldest = att.unchecked.length ? String(att.unchecked[0].date) : '';

  // คาบของสัปดาห์หน้า นับเป็นคาบสอน ไม่ใช่แถวเด็ก เหมือนตารางวันนี้
  const horizon = addDays(today, 7);
  const upcoming = {};
  readAll(SHEET.SESSIONS).forEach(s => {
    if (!me || String(s.trainerId) !== String(me.id)) return;
    if (s.status !== SESSION_STATUS.SCHEDULED) return;
    if (String(s.date) <= today || String(s.date) > horizon) return;
    upcoming[[s.date, s.startTime, s.endTime].join('|')] = { date: s.date, startTime: s.startTime };
  });
  const slots = Object.keys(upcoming).sort().map(k => upcoming[k]);

  const names = (arr, n) => arr.slice(0, n).join(' ') + (arr.length > n ? ' และอีก ' + (arr.length - n) : '');

  return {
    classes: mine,
    strip: [
      { k: 'คาบวันนี้ของฉัน', v: mine.length,
        sub: mine.map(c => c.startTime).join(' · ') || 'วันนี้ไม่มีคาบ' },
      { k: 'ค้างบันทึก', v: unlogged.n, tone: unlogged.n ? 'alert' : '',
        sub: unlogged.n ? 'เก่าสุด ' + unlogged.age + ' วัน' : 'เคลียร์แล้ว' },
      { k: 'ค่าสอนค้างรับ', v: Math.round(owed.total), fmt: 'money',
        sub: owed.count ? owed.count + ' คาบ' : 'ไม่มีค้าง' },
    ],
    jobs: [
      { id: 'activity', page: 'activity', tab: 'pending', rank: 1,
        n: unlogged.n, label: 'ค้างบันทึกกิจกรรม', tone: 'alert',
        oldest: unlogged.oldest, age: unlogged.age },
      { id: 'attend-unchecked', page: 'attendance', tab: 'unchecked', rank: 2,
        n: attN, label: 'ค้างเช็กชื่อ',
        tone: 'warn',
        sub: att.unchecked.length
          ? names(att.unchecked.map(r => r.childName), 2) + ' · เก่าสุด ' + dashAgeDays(attOldest, today) + ' วัน'
          : 'ของวันนี้' },
      { id: 'week', page: 'calendar', tab: '', rank: 3,
        n: slots.length, label: 'คาบสัปดาห์หน้า', tone: 'ok',
        slots: slots.slice(0, 3) },
    ].filter(j => j.n > 0),
  };
}

// ── ผู้ปกครอง ───────────────────────────────────────────────
// ผู้ปกครองไม่มีงานค้างให้เคลียร์ สิ่งที่อยากรู้คือ
// นัดหน้าเมื่อไหร่ ลูกเรียนไปถึงไหนแล้ว และต้องจ่ายอะไรอีกไหม
function parentBoard(sess, today) {
  const people = getPeople(sess);
  const income = getIncomeBoard(sess, {});

  const myChildIds = people.children.map(c => String(c.id));
  const enrollMine = readAll(SHEET.ENROLLMENTS)
    .filter(e => myChildIds.indexOf(String(e.childId)) >= 0)
    .map(e => String(e.id));

  const childMap  = indexBy(people.children, 'id');
  const enrollMap = indexBy(readAll(SHEET.ENROLLMENTS), 'id');
  const courseMap = indexBy(readAll(SHEET.COURSES), 'id');

  const next = readAll(SHEET.SESSIONS)
    .filter(s => enrollMine.indexOf(String(s.enrollmentId)) >= 0 &&
                 s.status === SESSION_STATUS.SCHEDULED &&
                 String(s.date) >= today)
    .sort((a, b) => (String(a.date) + a.startTime)
      .localeCompare(String(b.date) + b.startTime))
    .slice(0, 5)
    .map(s => {
      const enr   = enrollMap[String(s.enrollmentId)] || {};
      const child = childMap[String(enr.childId)] || {};
      return {
        date:       s.date,
        startTime:  s.startTime,
        endTime:    s.endTime,
        childName:  child.nickname || child.name || '',
        courseName: (courseMap[String(enr.courseId)] || {}).name || '',
        location:   s.location || '',
        isToday:    String(s.date) === today,
      };
    });

  const due = income.rows.filter(r => r.due > 0);

  // คาบของวันนี้ ของลูกตัวเองเท่านั้น กรองที่ระดับแถวคาบ ก่อนจัดกลุ่ม
  // ไม่งั้นเด็กคนอื่นที่เรียนคาบเดียวกันจะโผล่มาในชื่อกลุ่มของคาบ
  const mineSet = {};
  enrollMine.forEach(id => { mineSet[id] = true; });
  const classes = todayClasses(sess, today, s => mineSet[String(s.enrollmentId)]);

  // บันทึกใหม่ = บันทึกกิจกรรมที่ศูนย์เขียนไว้ใน 7 วันที่ผ่านมา
  // ระบบยังไม่เก็บว่าผู้ปกครองเปิดอ่านแล้วหรือยัง จึงบอกได้แค่ว่าเพิ่งมี
  const since = addDays(today, -7);
  const activity = getActivityBoard(sess, {});
  const fresh = activity.rows.filter(r =>
    r.logged && String(r.loggedAt || r.date).slice(0, 10) >= since);

  const first = next[0];
  const dueTotal = due.reduce((s, r) => s + r.due, 0);

  return {
    classes:  classes,
    strip: [
      { k: 'คาบถัดไป', v: first ? '' : '—', when: first ? { date: first.date, startTime: first.startTime } : null,
        sub: first ? first.childName + ' · ' + first.courseName : 'ยังไม่มีนัด' },
      { k: 'บันทึกใหม่', v: fresh.length, sub: '7 วันที่ผ่านมา' },
      { k: 'ค้างชำระ', v: Math.round(dueTotal), fmt: 'money', tone: dueTotal ? 'warn' : '',
        sub: due.length ? due[0].childName + ' · ' + due[0].courseName +
             (due.length > 1 ? ' และอีก ' + (due.length - 1) : '') : 'ไม่มียอดค้าง' },
    ],
    next:     next,
    children: people.children.map(c => ({
      id:      c.id,
      name:    c.nickname || c.name,
      courses: c.courses || [],
    })),
    due:      due.map(r => ({
      childName:  r.childName,
      courseName: r.courseName,
      due:        r.due,
      price:      r.price,
      paid:       r.paid,
    })),
    dueTotal: due.reduce((s, r) => s + r.due, 0),
  };
}
