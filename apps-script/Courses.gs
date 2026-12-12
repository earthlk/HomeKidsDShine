// ============================================================
// Homey Kids D Shine — Courses.gs
// คอร์สและการลงทะเบียน
// ============================================================
//
// สถานะของการลงทะเบียนไม่ได้ให้คนเลือกเอง แต่คำนวณจากข้อมูลจริง
// เพราะถ้าให้กดเปลี่ยนเองจะลืม แล้วตัวเลขไม่ตรงกับความจริง
//
//   ปิดรายการ  — ผู้ดูแลระบบสั่งปิด เช่น เด็กเลิกเรียนกลางคัน
//   เรียนจบ    — จำนวนครั้งที่ผู้ฝึกสอนบันทึกกิจกรรมแล้ว ครบตามที่ซื้อไว้
//   กำลังเรียน — นอกเหนือจากนั้น
//
// ============================================================

// ── ผู้สอนประจำของการลงทะเบียนหนึ่งรายการ ───────────────────
// ผู้สอนไม่ได้ผูกกับคอร์ส เพราะคอร์สเดียวกันเด็กคนละคนอาจคนละครู
// รายการที่ลงทะเบียนไว้ก่อนมีคอลัมน์นี้จะว่าง จึงอนุมานจากคาบที่ลงไว้
// เอาคนที่สอนให้เด็กคนนี้มากที่สุด ค่าที่อนุมานมาไม่เขียนกลับลงชีต
// เพราะถ้าเขียนกลับ การเดาจะกลายเป็นข้อมูลที่ดูเหมือนมีคนกำหนดไว้จริง
function mainTrainerOf(enroll, rows) {
  if (enroll.trainerId) return String(enroll.trainerId);

  const tally = {};
  let best = '';
  let bestN = 0;

  rows.forEach(s => {
    const t = String(s.trainerId || '');
    if (!t || s.status === SESSION_STATUS.CANCELLED) return;
    tally[t] = (tally[t] || 0) + 1;
    if (tally[t] > bestN) { bestN = tally[t]; best = t; }
  });

  return best;
}

// ── ข้อมูลหน้าคอร์สทั้งหมดในครั้งเดียว ──────────────────────
// รวมประวัติการฝึกของทุกรายการมาด้วยเลย เพื่อให้กดดูประวัติแล้วขึ้นทันที
// ไม่ต้องยิงคำขอไปหลังบ้านใหม่ซึ่งใช้เวลาหนึ่งถึงสามวินาทีต่อครั้ง
function getCourseBoard(sess) {
  const courses     = readAll(SHEET.COURSES);
  const enrollments = readAll(SHEET.ENROLLMENTS);
  const children    = readAll(SHEET.CHILDREN);
  const sessions    = readAll(SHEET.SESSIONS);
  const trainers    = readAll(SHEET.TRAINERS);
  const activities  = readAll(SHEET.ACTIVITIES);

  const isAdmin = sess.role === ROLE.ADMIN;
  let visible   = enrollments;

  // ผู้ฝึกสอนเห็นเฉพาะรายการที่ตัวเองเคยสอนหรือมีนัดอยู่
  // เดิมกรองแค่ผู้ปกครอง ทำให้ผู้ฝึกสอนเห็นการลงทะเบียนของเด็กทุกคนในศูนย์
  if (sess.role === ROLE.TRAINER) {
    const me = readAll(SHEET.TRAINERS)
      .find(t => String(t.userId) === String(sess.userId));

    if (!me) return { courses: [], enrollments: [], children: [], canEdit: false };

    const mine = {};
    sessions.forEach(x => {
      if (String(x.trainerId) === String(me.id)) mine[String(x.enrollmentId)] = true;
    });

    visible = enrollments.filter(e => mine[String(e.id)]);
  }

  // ผู้ปกครองเห็นเฉพาะการลงทะเบียนของบุตรหลานตัวเอง
  if (sess.role === ROLE.PARENT) {
    const myParentIds = readAll(SHEET.PARENTS)
      .filter(p => String(p.userId) === String(sess.userId))
      .map(p => String(p.id));

    const myChildIds = children
      .filter(c => myParentIds.indexOf(String(c.parentId)) >= 0)
      .map(c => String(c.id));

    visible = enrollments.filter(e => myChildIds.indexOf(String(e.childId)) >= 0);
  }

  const childMap   = indexBy(children, 'id');
  const courseMap  = indexBy(courses, 'id');
  const trainerMap = indexBy(trainers, 'id');
  const actMap     = indexBy(activities, 'sessionId');
  const parentMap  = indexBy(readAll(SHEET.PARENTS), 'id');
  // สถานะค่าเรียน ส่งให้เฉพาะผู้ดูแลกับผู้ปกครอง ผู้ฝึกสอนไม่ได้ใช้แถวพวกนี้
  const fees       = sess.role === ROLE.TRAINER ? {} : feesByEnrollment();

  // นับจำนวนครั้งแยกตามการลงทะเบียน ไม่ใช่ตามคอร์ส
  // ระบบเดิมนับรวมทุกคนที่ลงคอร์สเดียวกันแล้วเอามาแสดงในแถวของเด็กแต่ละคน
  // ทำให้เด็กสามคนที่ลงคอร์สเดียวกันเห็นตัวเลขเหมือนกันหมด
  const byEnroll = groupBy(sessions, 'enrollmentId');

  const rows = visible.map(e => {
    const mine   = byEnroll[String(e.id)] || [];
    const total  = Number(e.totalSessions) || 0;
    const done   = mine.filter(s => s.status === SESSION_STATUS.COMPLETED).length;
    const booked = mine.filter(s => s.status === SESSION_STATUS.SCHEDULED).length;
    const child  = childMap[String(e.childId)]  || {};
    const course = courseMap[String(e.courseId)] || {};

    // ลบได้เฉพาะรายการที่ยังไม่มีการดำเนินการใด ๆ เลย
    // ถ้ามีนัดแล้วต้องใช้การปิดรายการแทน ไม่งั้นนัดหมาย บันทึกกิจกรรม
    // และยอดค่าสอนที่จ่ายไปแล้วจะกลายเป็นข้อมูลลอยที่หาต้นทางไม่เจอ
    const closed = String(e.status) === 'closed';

    // ผู้สอนประจำ และจำนวนคาบที่คนอื่นสอนแทน
    const mainT = mainTrainerOf(e, mine);
    const subs  = mine.filter(s => s.trainerId && s.status !== SESSION_STATUS.CANCELLED
                                   && String(s.trainerId) !== mainT).length;

    // ประวัติการฝึก เรียงตามวันจากเก่าไปใหม่ ให้อ่านเป็นลำดับพัฒนาการ
    const history = mine.map(s => {
      const trainer = trainerMap[String(s.trainerId)] || {};
      const act     = actMap[String(s.id)] || {};
      return {
        // ส่ง id และรายละเอียดมาด้วย เพื่อให้กดแก้ไขนัดจากหน้าคอร์สได้เลย
        id:           s.id,
        enrollmentId: s.enrollmentId,
        trainerId:    s.trainerId,
        date:         s.date,
        startTime:    s.startTime,
        endTime:      s.endTime,
        location:     s.location || '',
        notes:        s.notes || '',
        status:       s.status,
        trainerName:  trainer.name || '',
        // บันทึกของคาบ ผู้ปกครองเห็นว่าคาบนั้นฝึกอะไร
        summary:      act.summary || '',
        skills:       act.skills || '',
        nextGoal:     act.nextGoal || '',
        // ผลของบุตรหลานตัวเองในคาบนั้น
        rating:       act.rating || '',
        note:         act.note || '',
        cancelReason: s.cancelReason || '',
        hasLog:       !!act.id,
      };
    }).sort((a, b) => String(a.date + a.startTime)
      .localeCompare(String(b.date + b.startTime)));

    return {
      id:            e.id,
      childId:       e.childId,
      childName:     child.nickname || child.name || '',
      childFullName: child.name || '',
      courseId:      e.courseId,
      courseName:    course.name || '',
      totalSessions: total,
      done:          done,
      booked:        booked,
      remaining:     Math.max(0, total - done - booked),
      state:         closed ? 'closed' : (total > 0 && done >= total ? 'completed' : 'active'),
      canDelete:     mine.length === 0,
      startDate:     e.startDate,
      expireDate:    e.expireDate,
      notes:         e.notes,
      // ราคาที่ตกลงจริง ถ้าไม่ได้ระบุไว้ให้ใช้ราคาตั้งของคอร์ส
      price:         e.price === '' || e.price === undefined
                       ? (Number(course.price) || 0) : (Number(e.price) || 0),
      coursePrice:   Number(course.price) || 0,
      trainerFee:    Number(course.trainerFee) || 0,
      // ผู้สอนประจำ trainerSet บอกว่ากำหนดไว้จริงหรือระบบอนุมานให้
      trainerId:     mainT,
      trainerName:   (trainerMap[mainT] || {}).name || '',
      trainerSet:    !!e.trainerId,
      subCount:      subs,
      history:       history,
      due:           (fees[String(e.id)] || {}).due || 0,
      feeStatus:     (fees[String(e.id)] || {}).feeStatus || '',
      parentName:    (parentMap[String(child.parentId)] || {}).name || '',
      parentPhone:   (parentMap[String(child.parentId)] || {}).phone || '',
    };
  });

  // เรียงที่ใกล้หมดไว้ก่อน เพราะเป็นรายการที่ต้องรีบชวนต่อคอร์ส
  // รายการที่ปิดหรือจบแล้วไปอยู่ท้ายสุด
  rows.sort((a, b) => {
    const rank = { active: 0, completed: 1, closed: 2 };
    return (rank[a.state] - rank[b.state]) ||
           (a.remaining - b.remaining) ||
           String(a.childName).localeCompare(String(b.childName), 'th');
  });

  // ผู้ฝึกสอนดูภาพรวมคอร์ส ไม่ใช่รายการลงทะเบียนรายคน
  // อยากรู้ว่าคอร์สไหนมีเด็กเรียนอยู่เท่าไร และตัวเองสอนไปแล้วกี่ครั้ง
  if (sess.role === ROLE.TRAINER) {
    const me = readAll(SHEET.TRAINERS)
      .find(t => String(t.userId) === String(sess.userId));

    const mine = me
      ? sessions.filter(x => String(x.trainerId) === String(me.id))
      : [];

    const byCourse = {};
    enrollments.forEach(e => {
      const k = String(e.courseId);
      if (!byCourse[k]) byCourse[k] = { enrolled: 0, active: 0 };
      byCourse[k].enrolled++;
      if (String(e.status) !== 'closed') byCourse[k].active++;
    });

    const enrollCourse = {};
    enrollments.forEach(e => { enrollCourse[String(e.id)] = String(e.courseId); });

    const childMap2 = indexBy(children, 'id');

    const myByCourse = {};
    const today2 = todayTH();
    mine.forEach(x => {
      const k = enrollCourse[String(x.enrollmentId)] || '';
      if (!myByCourse[k]) myByCourse[k] = { done: 0, upcoming: 0, mine: [] };
      if (x.status === SESSION_STATUS.COMPLETED) myByCourse[k].done++;
      if (x.status === SESSION_STATUS.SCHEDULED) myByCourse[k].upcoming++;
      myByCourse[k].mine.push(x);
    });
    const enrollMap2 = indexBy(enrollments, 'id');

    const list = courses
      .filter(c => isTrue(c.active) || myByCourse[String(c.id)])
      .map(c => {
        const k  = String(c.id);
        const st = byCourse[k]   || { enrolled: 0, active: 0 };
        const my = myByCourse[k] || { done: 0, upcoming: 0, mine: [] };
        return {
          id:            c.id,
          name:          c.name,
          description:   c.description,
          category:      c.category,
          totalSessions: Number(c.totalSessions) || 0,
          durationMin:   Number(c.durationMin) || 60,
          active:        isTrue(c.active),
          enrolled:      st.active,
          myDone:        my.done,
          myUpcoming:    my.upcoming,
          teaching:      (my.done + my.upcoming) > 0,
          // เด็กที่ตัวเองสอนในคอร์สนี้ พร้อมความคืบหน้า ผู้ฝึกสอนมีสิทธิ์รู้อยู่แล้ว
          kids:          myCourseKids(my.mine, sessions, enrollMap2, childMap2, today2),
        };
      });

    // คอร์สที่ตัวเองสอนอยู่ขึ้นก่อน
    list.sort((a, b) => (b.teaching - a.teaching) ||
                        String(a.name).localeCompare(String(b.name), 'th'));

    return { courses: list, enrollments: [], children: [],
             canEdit: false, mode: 'trainer' };
  }

  if (!isAdmin) {
    // ผู้ปกครองเห็นคอร์สที่เปิดสอนทั้งหมดด้วย เพื่อรู้ว่าศูนย์มีอะไรให้เรียนบ้าง
    // ส่งเฉพาะรายละเอียดคอร์สกับชื่อผู้สอน ไม่ส่งชื่อเด็กคนอื่น ราคาตั้งต้นเป็นราคาขายปกติ
    // ผู้สอนของคอร์ส = ผู้สอนประจำของรายการที่ยังเปิดอยู่ (ไม่รวมนามสกุล/เบอร์/ข้อมูลอื่น)
    const mineByCourse = {};
    rows.forEach(r => {
      if (r.state === 'closed') return;
      const k = String(r.courseId);
      (mineByCourse[k] = mineByCourse[k] || []).push(r.childName);
    });

    const teachBy = {};
    enrollments.forEach(e => {
      if (String(e.status) === 'closed') return;
      const sub = byEnroll[String(e.id)] || [];
      const tid = mainTrainerOf(e, sub);
      const nm  = (trainerMap[tid] || {}).name;
      if (!nm) return;
      const k = String(e.courseId);
      const t = (teachBy[k] = teachBy[k] || {});
      t[nm] = (t[nm] || 0) + 1;
    });

    const open = courses.filter(c => isTrue(c.active)).map(c => ({
      id:            c.id,
      name:          c.name,
      description:   c.description,
      category:      c.category,
      totalSessions: Number(c.totalSessions) || 0,
      durationMin:   Number(c.durationMin) || 60,
      price:         Number(c.price) || 0,
      mine:          mineByCourse[String(c.id)] || [],
      trainers:      Object.keys(teachBy[String(c.id)] || {}),
    }));

    return { courses: open, enrollments: rows, children: [],
             canEdit: false, mode: 'parent' };
  }

  // ฝั่งผู้ดูแลระบบต้องเห็นว่าคอร์สไหนมีคนเรียนอยู่กี่คน เพื่อรู้ว่าลบได้ไหม
  const enrollCount = {};
  enrollments.forEach(e => {
    const k = String(e.courseId);
    enrollCount[k] = (enrollCount[k] || 0) + 1;
  });

  // ── สรุปรายคอร์ส ────────────────────────────────────────
  // หน้าคอร์สต้องอ่านออกโดยไม่ต้องเทียบตัวเลขเอง จึงรวมความคืบหน้า
  // ของเด็กทุกคนในคอร์สมาเป็นตัวเดียว และบอกว่าใครสอนคอร์สนี้อยู่บ้าง
  // รายการที่ปิดแล้วไม่นับเป็นภาระงาน แต่ยังนับใน kids รวม
  const agg = {};
  const bag = (map, key, seed) => (map[key] || (map[key] = seed));

  rows.forEach(r => {
    const a = bag(agg, String(r.courseId),
      { kids: 0, activeKids: 0, done: 0, total: 0, trainers: {} });

    a.kids++;
    a.done  += r.done;
    a.total += r.totalSessions;
    if (r.state !== 'active') return;

    a.activeKids++;
    const t = bag(a.trainers, String(r.trainerId || ''),
      { id: r.trainerId || '', name: r.trainerName || '', kids: 0, done: 0, total: 0 });
    t.kids++;
    t.done  += r.done;
    t.total += r.totalSessions;
  });

  const catalog = courses.map(c => {
    const a = agg[String(c.id)] ||
      { kids: 0, activeKids: 0, done: 0, total: 0, trainers: {} };

    return Object.assign({}, c, {
      active:        isTrue(c.active),
      price:         Number(c.price) || 0,
      trainerFee:    Number(c.trainerFee) || 0,
      totalSessions: Number(c.totalSessions) || 0,
      durationMin:   Number(c.durationMin) || 0,
      enrolled:      enrollCount[String(c.id)] || 0,
      activeKids:    a.activeKids,
      doneSessions:  a.done,
      totalPlanned:  a.total,
      trainers:      Object.keys(a.trainers).map(k => a.trainers[k])
                       .sort((x, y) => y.kids - x.kids),
    });
  });

  // ── สรุปรายผู้สอน ───────────────────────────────────────
  // ผู้ดูแลต้องมองออกว่าใครงานล้นใครยังว่าง ก่อนจะแบ่งงานรอบถัดไป
  // ดูที่ภาระที่ยังเหลือ ไม่ใช่ยอดสะสมทั้งชีวิต คาบที่นัดไว้ข้างหน้าจึงสำคัญสุด
  const upcoming = {};
  const today    = todayTH();
  sessions.forEach(s => {
    if (s.status !== SESSION_STATUS.SCHEDULED) return;
    if (String(s.date) < today) return;
    const k = String(s.trainerId || '');
    upcoming[k] = (upcoming[k] || 0) + 1;
  });

  const load = {};
  rows.forEach(r => {
    if (r.state !== 'active') return;
    const a = bag(load, String(r.trainerId || ''),
      { id: r.trainerId || '', name: r.trainerName || '',
        kids: 0, done: 0, total: 0, courses: {} });

    a.kids++;
    a.done  += r.done;
    a.total += r.totalSessions;

    const c = bag(a.courses, String(r.courseId),
      { id: r.courseId, name: r.courseName, kids: 0, done: 0, total: 0 });
    c.kids++;
    c.done  += r.done;
    c.total += r.totalSessions;
  });

  // ผู้สอนที่ยังไม่มีงานเลยต้องขึ้นด้วย ไม่งั้นจะมองไม่เห็นคนที่ว่าง
  trainers.forEach(t => {
    if (!isTrue(t.active)) return;
    bag(load, String(t.id),
      { id: t.id, name: t.name, kids: 0, done: 0, total: 0, courses: {} });
  });

  const byTrainer = Object.keys(load).map(k => {
    const a = load[k];
    return {
      id:       a.id,
      name:     a.name || (trainerMap[k] || {}).name || 'ยังไม่ได้กำหนดผู้สอน',
      assigned: !!a.id,
      kids:     a.kids,
      done:     a.done,
      total:    a.total,
      upcoming: upcoming[k] || 0,
      courses:  Object.keys(a.courses).map(x => a.courses[x])
                  .sort((x, y) => y.kids - x.kids),
    };
  }).sort((a, b) =>
    // กองที่ยังไม่ได้กำหนดผู้สอนไปอยู่ท้ายสุดเสมอ มันไม่ใช่คน เป็นของค้าง
    (Number(a.assigned === false) - Number(b.assigned === false)) ||
    (b.kids - a.kids) ||
    String(a.name).localeCompare(String(b.name), 'th'));

  return {
    courses:     catalog,
    enrollments: rows,
    byTrainer:   byTrainer,
    trainers:    trainers.filter(t => isTrue(t.active))
                   .map(t => ({ id: t.id, name: t.name })),
    children:    children.map(c => ({ id: c.id, name: c.name, nickname: c.nickname })),
    canEdit:     true,
    mode:        'admin',
  };
}

// ── รายละเอียดคอร์สสำหรับผู้ฝึกสอน ──────────────────────────
// เห็นเฉพาะเด็กที่ตัวเองสอนในคอร์สนั้น ไม่ใช่ทุกคนที่ลงทะเบียน
// เด็กที่ผู้ฝึกสอนคนหนึ่งสอนในคอร์สหนึ่ง พร้อมความคืบหน้าของการลงทะเบียนทั้งใบ
// ใช้ทั้งในกล่องรายละเอียดและบนการ์ดคอร์สของผู้ฝึกสอน ตัวเลขจะได้ตรงกันเสมอ
// mine คือคาบของผู้ฝึกสอนคนนั้นเฉพาะคอร์สนี้
function myCourseKids(mine, sessions, enrollMap, childMap, today) {
  const byEnroll = groupBy(mine, 'enrollmentId');
  const actBySession = indexBy(readAll(SHEET.ACTIVITIES), 'sessionId');

  const kids = Object.keys(byEnroll).map(eid => {
    const list  = byEnroll[eid];
    const enr   = enrollMap[eid] || {};
    const child = childMap[String(enr.childId)] || {};

    const all   = sessions.filter(x => String(x.enrollmentId) === eid);
    const total = Number(enr.totalSessions) || 0;
    const done  = all.filter(x => x.status === SESSION_STATUS.COMPLETED).length;

    const next = list
      .filter(x => x.status === SESSION_STATUS.SCHEDULED && String(x.date) >= today)
      .sort((a, b) => String(a.date).localeCompare(String(b.date)))[0];

    // คาบข้างหน้าที่เรารับผิดชอบ (สูงสุด 4) และบันทึกคาบล่าสุดที่เราเขียนไว้
    // ผู้ฝึกสอนมีสิทธิ์เห็นอยู่แล้ว เพราะเป็นคาบและบันทึกของตัวเอง
    const ahead = list
      .filter(x => x.status === SESSION_STATUS.SCHEDULED && String(x.date) >= today)
      .sort((a, b) => String(a.date + a.startTime).localeCompare(String(b.date + b.startTime)))
      .slice(0, 4)
      .map(x => ({ date: x.date, time: x.startTime, location: x.location || '' }));

    const logged = list
      .filter(x => x.status === SESSION_STATUS.COMPLETED && actBySession[String(x.id)])
      .sort((a, b) => String(b.date).localeCompare(String(a.date)))[0];
    const act = logged ? actBySession[String(logged.id)] : null;

    const age = ageOf(child.dob);

    return {
      enrollmentId: eid,
      childFull: child.name || '',
      age:       age === null ? '' : age,
      gender:    child.gender || '',
      startDate: enr.startDate || '',
      expireDate: enr.expireDate || '',
      ahead:     ahead,
      lastLog:   act ? { date: logged.date, summary: act.summary || '',
                         skills: act.skills || '', nextGoal: act.nextGoal || '' } : null,
      childName: child.nickname || child.name || '',
      alerts:    childAlerts(child),
      myDone:    list.filter(x => x.status === SESSION_STATUS.COMPLETED).length,
      myBooked:  list.filter(x => x.status === SESSION_STATUS.SCHEDULED).length,
      pending:   list.filter(x => x.status === SESSION_STATUS.SCHEDULED &&
                                  String(x.date) < today).length,
      done:      done,
      booked:    all.filter(x => x.status === SESSION_STATUS.SCHEDULED).length,
      total:     total,
      remaining: Math.max(0, total - all.filter(x => x.status !== SESSION_STATUS.CANCELLED).length),
      nextDate:  next ? next.date : '',
      nextTime:  next ? next.startTime : '',
      closed:    String(enr.status) === 'closed',
    };
  });

  kids.sort((a, b) => String(a.childName).localeCompare(String(b.childName), 'th'));
  return kids;
}

function getMyCourseDetail(sess, p) {
  const me = readAll(SHEET.TRAINERS)
    .find(t => String(t.userId) === String(sess.userId));
  if (!me) throw new Error('บัญชีนี้ยังไม่ได้ผูกกับข้อมูลผู้ฝึกสอน');

  const course = readOne(SHEET.COURSES, p.id);
  if (!course) throw new Error('ไม่พบคอร์ส');

  const sessions   = readAll(SHEET.SESSIONS);
  const enrollMap  = indexBy(readAll(SHEET.ENROLLMENTS), 'id');
  const childMap   = indexBy(readAll(SHEET.CHILDREN), 'id');
  const today      = todayTH();

  const mine = sessions.filter(x => {
    if (String(x.trainerId) !== String(me.id)) return false;
    const e = enrollMap[String(x.enrollmentId)] || {};
    return String(e.courseId) === String(p.id);
  });

  const kids = myCourseKids(mine, sessions, enrollMap, childMap, today);

  return {
    name:          course.name,
    description:   course.description,
    category:      course.category,
    totalSessions: Number(course.totalSessions) || 0,
    durationMin:   Number(course.durationMin) || 60,
    kids:          kids,
  };
}

// ── บันทึกคอร์ส ─────────────────────────────────────────────
function saveCourse(sess, p) {
  const name = String(p.name || '').trim();
  if (!name) throw new Error('กรอกชื่อคอร์สก่อน');

  const total = Number(p.totalSessions) || 0;
  if (total < 1) throw new Error('จำนวนครั้งต้องมากกว่าศูนย์');

  const price = Number(p.price) || 0;
  const fee   = Number(p.trainerFee) || 0;
  if (price < 0 || fee < 0) throw new Error('ราคาและค่าสอนต้องไม่ติดลบ');

  // ค่าสอนรวมทุกครั้งไม่ควรเกินราคาคอร์ส ไม่งั้นศูนย์ขาดทุนทุกคอร์สที่ขาย
  if (fee * total > price && price > 0) {
    throw new Error('ค่าสอนรวม ' + (fee * total).toLocaleString() +
                    ' บาท มากกว่าราคาคอร์ส ' + price.toLocaleString() + ' บาท');
  }

  const fields = {
    name:          name,
    description:   String(p.description || '').trim(),
    category:      String(p.category || '').trim(),
    totalSessions: total,
    price:         price,
    trainerFee:    fee,
    durationMin:   Number(p.durationMin) || 60,
    active:        p.active === false ? false : true,
  };

  if (p.id) {
    updateRow(SHEET.COURSES, Object.assign({ id: p.id }, fields));
    audit(sess.userId, 'UPDATE', 'course', p.id);
    return { id: p.id };
  }

  const row = insertRow(SHEET.COURSES, fields);
  audit(sess.userId, 'CREATE', 'course', row.id);
  return { id: row.id };
}

// ── เปิดหรือปิดการขายคอร์ส ──────────────────────────────────
// ใช้แทนการลบ เพราะคอร์สที่เคยขายแล้วต้องคงอยู่เพื่ออ้างอิงประวัติ
function toggleCourse(sess, p) {
  const course = readOne(SHEET.COURSES, p.id);
  if (!course) throw new Error('ไม่พบคอร์ส');

  const next = !isTrue(course.active);
  updateRow(SHEET.COURSES, { id: p.id, active: next });
  audit(sess.userId, next ? 'ACTIVATE' : 'DEACTIVATE', 'course', p.id);
  return { active: next };
}

// ── ลบคอร์ส ─────────────────────────────────────────────────
function removeCourse(sess, p) {
  const used = readAll(SHEET.ENROLLMENTS)
    .filter(e => String(e.courseId) === String(p.id));

  if (used.length) {
    throw new Error('ลบไม่ได้เพราะมีการลงทะเบียนแล้ว ' + used.length +
                    ' รายการ ปิดการขายแทนได้');
  }

  deleteRow(SHEET.COURSES, p.id);
  audit(sess.userId, 'DELETE', 'course', p.id);
  return { success: true };
}

// ── บันทึกการลงทะเบียน ──────────────────────────────────────
function saveEnrollment(sess, p) {
  if (!p.childId)  throw new Error('เลือกเด็กก่อน');
  if (!p.courseId) throw new Error('เลือกคอร์สก่อน');

  const child  = readOne(SHEET.CHILDREN, p.childId);
  const course = readOne(SHEET.COURSES, p.courseId);
  if (!child)  throw new Error('ไม่พบเด็กที่เลือก');
  if (!course) throw new Error('ไม่พบคอร์สที่เลือก');

  const total = Number(p.totalSessions) || Number(course.totalSessions) || 0;
  if (total < 1) throw new Error('จำนวนครั้งต้องมากกว่าศูนย์');

  if (p.id) {
    // ลดจำนวนครั้งต่ำกว่าที่นัดไปแล้วไม่ได้ ยอดคงเหลือจะติดลบ
    const used = readAll(SHEET.SESSIONS)
      .filter(s => String(s.enrollmentId) === String(p.id) &&
                   s.status !== SESSION_STATUS.CANCELLED).length;

    if (total < used) {
      throw new Error('ลดจำนวนครั้งเหลือ ' + total + ' ไม่ได้ เพราะนัดไปแล้ว ' +
                      used + ' ครั้ง');
    }
  } else {
    // ลงคอร์สเดิมซ้ำได้เฉพาะเมื่อรายการก่อนหน้าเรียนจบหรือถูกปิดแล้ว
    // ถ้ามีสองรายการเปิดพร้อมกัน ตอนลงนัดจะไม่รู้ว่าต้องหักครั้งจากรายการไหน
    const sessions = readAll(SHEET.SESSIONS);

    const open = readAll(SHEET.ENROLLMENTS).filter(e => {
      if (String(e.childId)  !== String(p.childId))  return false;
      if (String(e.courseId) !== String(p.courseId)) return false;
      if (String(e.status) === 'closed') return false;

      const done = sessions.filter(s =>
        String(s.enrollmentId) === String(e.id) &&
        s.status === SESSION_STATUS.COMPLETED).length;

      return done < (Number(e.totalSessions) || 0);
    });

    if (open.length) {
      throw new Error((child.nickname || child.name) + ' กำลังเรียนคอร์สนี้อยู่แล้ว ' +
                      'ปิดรายการเดิมก่อนจึงจะลงใหม่ได้');
    }
  }

  const price = Number(p.price);
  if (isNaN(price) || price < 0) throw new Error('ราคาต้องเป็นตัวเลขและไม่ติดลบ');

  const fields = {
    childId:       String(p.childId),
    courseId:      String(p.courseId),
    totalSessions: total,
    price:         price,
    notes:         String(p.notes || '').trim(),
  };

  if (p.id) {
    // แก้ไขรายการเดิมไม่แตะวันที่ลงทะเบียน เพราะเป็นวันที่เกิดขึ้นจริงไปแล้ว
    updateRow(SHEET.ENROLLMENTS, Object.assign({ id: p.id }, fields));
    audit(sess.userId, 'UPDATE', 'enrollment', p.id);
    return { id: p.id };
  }

  // วันที่ลงทะเบียนคือวันที่กดบันทึก ไม่ต้องให้กรอก
  fields.startDate = todayTH();
  fields.status    = 'active';

  const row = insertRow(SHEET.ENROLLMENTS, fields);
  audit(sess.userId, 'CREATE', 'enrollment', row.id);
  return { id: row.id };
}

// ── ปิดหรือเปิดรายการลงทะเบียน ──────────────────────────────
// ใช้กับรายการที่เริ่มเรียนไปแล้วแต่เลิกกลางคัน
function closeEnrollment(sess, p) {
  const row = readOne(SHEET.ENROLLMENTS, p.id);
  if (!row) throw new Error('ไม่พบรายการลงทะเบียน');

  const next = String(row.status) === 'closed' ? 'active' : 'closed';
  updateRow(SHEET.ENROLLMENTS, { id: p.id, status: next });
  audit(sess.userId, next === 'closed' ? 'CLOSE' : 'REOPEN', 'enrollment', p.id);
  return { closed: next === 'closed' };
}

// ── ลบการลงทะเบียน ──────────────────────────────────────────
// ลบได้เฉพาะรายการที่ยังไม่มีนัดหมายเลยแม้แต่ครั้งเดียว
function removeEnrollment(sess, p) {
  const used = readAll(SHEET.SESSIONS)
    .filter(s => String(s.enrollmentId) === String(p.id));

  if (used.length) {
    throw new Error('ลบไม่ได้เพราะมีนัดหมายแล้ว ' + used.length +
                    ' ครั้ง ใช้ปิดรายการแทนเพื่อเก็บประวัติไว้');
  }

  deleteRow(SHEET.ENROLLMENTS, p.id);
  audit(sess.userId, 'DELETE', 'enrollment', p.id);
  return { success: true };
}

// ── เปลี่ยนผู้สอนประจำ ──────────────────────────────────────
// สองสถานการณ์ที่ต่างกันมาก จึงต้องแยกให้ชัดว่ากำลังทำอันไหน
//
//   สอนแทนครั้งเดียว  แก้ผู้สอนที่คาบนั้นคาบเดียวในหน้าตารางนัด
//                     ผู้สอนประจำไม่เปลี่ยน คาบนั้นจะติดป้ายว่าสอนแทน
//                     และค่าสอนของคาบนั้นเข้ากระเป๋าคนที่สอนจริง
//
//   เปลี่ยนทั้งคอร์ส  มาที่นี่ เปลี่ยนผู้สอนประจำของการลงทะเบียน
//                     แล้วเลือกได้ว่าจะย้ายคาบที่นัดไว้ข้างหน้าตามไปด้วยไหม
//
// คาบที่สอนไปแล้วไม่แตะเด็ดขาด เพราะเป็นประวัติและผูกกับค่าสอนที่จ่ายไปแล้ว
function setEnrollmentTrainer(sess, p) {
  const ids = [].concat(p.enrollmentIds || (p.enrollmentId ? [p.enrollmentId] : []));
  if (!ids.length) throw new Error('ไม่รู้ว่าจะเปลี่ยนผู้สอนของรายการไหน');

  const trainerId = String(p.trainerId || '').trim();
  if (!trainerId) throw new Error('เลือกผู้สอนก่อน');

  const trainer = readOne(SHEET.TRAINERS, trainerId);
  if (!trainer) throw new Error('ไม่พบผู้ฝึกสอน');
  if (!isTrue(trainer.active)) throw new Error('ผู้ฝึกสอนคนนี้ถูกปิดการใช้งานอยู่');

  const today   = todayTH();
  const moveAll = !!p.applyFuture;

  let changed = 0;
  let moved   = 0;
  const skipped = [];

  ids.forEach(id => {
    const enr = readOne(SHEET.ENROLLMENTS, id);
    if (!enr) throw new Error('ไม่พบรายการลงทะเบียน');

    updateRow(SHEET.ENROLLMENTS, { id: id, trainerId: trainerId });
    changed++;

    if (!moveAll) return;

    // ย้ายเฉพาะคาบที่ยังไม่ถึงและยังไม่ยกเลิก
    // คาบที่ชนตารางของผู้สอนใหม่จะข้ามไป แล้วรายงานกลับให้คนสั่งรู้
    // ดีกว่าล้มทั้งคำสั่ง เพราะคาบที่เหลือย้ายได้ควรได้ย้าย
    readAll(SHEET.SESSIONS)
      .filter(s => String(s.enrollmentId) === String(id) &&
                   s.status === SESSION_STATUS.SCHEDULED &&
                   String(s.date) >= today &&
                   String(s.trainerId) !== trainerId)
      .forEach(s => {
        const next  = Object.assign({}, s, { trainerId: trainerId });
        const clash = checkConflict(next, s.id);
        if (clash) { skipped.push({ date: s.date, time: s.startTime, why: clash }); return; }

        updateRow(SHEET.SESSIONS, { id: s.id, trainerId: trainerId });
        moved++;
      });
  });

  audit(sess.userId, 'SET_TRAINER', 'enrollment', ids.join(','));
  return { changed: changed, moved: moved, skipped: skipped, trainerName: trainer.name };
}
