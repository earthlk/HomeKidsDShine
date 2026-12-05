// ============================================================
// Homey Kids D Shine — Onboard.gs
// เริ่มต้นระบบครั้งแรก
// ============================================================
//
// ศูนย์เปิดมาก่อนแล้ว ไม่ได้เริ่มจากศูนย์พร้อมกับระบบ
// ของที่ค้างกลางคันจึงต้องยกเข้ามาให้ครบ ไม่งั้นตัวเลขผิดตั้งแต่วันแรก
// และความผิดแบบนี้ไม่มีอะไรฟ้อง เพราะทุกหน้าจะดูปกติดี แค่ตัวเลขไม่ตรงของจริง
//
// สถานะของแต่ละขั้นอ่านจากข้อมูลจริง ไม่ได้ให้คนมาติ๊กเองว่าทำแล้ว
// ช่องติ๊กที่คนติ๊กเองจะถูกติ๊กครบตั้งแต่ก่อนทำ เพราะคนอยากให้มันขึ้นเขียว
// ============================================================

function getSetupState(sess) {
  if (sess.role !== ROLE.ADMIN) throw new Error('ดูได้เฉพาะผู้ดูแลศูนย์');

  const today    = todayTH();
  const start    = String(setting('systemStart', '') || '').slice(0, 10);
  const users    = readAll(SHEET.USERS);
  const parents  = readAll(SHEET.PARENTS);
  const children = readAll(SHEET.CHILDREN);
  const courses  = readAll(SHEET.COURSES);
  const enrolls  = readAll(SHEET.ENROLLMENTS);
  const sessions = readAll(SHEET.SESSIONS);

  const byRole = (r) => users.filter(u => String(u.role) === r && isTrue(u.active)).length;

  // คอร์สที่ยังไม่ได้ตั้งราคาหรือค่าสอน จะทำให้หน้ารับเงินและจ่ายค่าสอนคิดไม่ได้
  const noPrice = courses.filter(c =>
    !(Number(c.price) > 0) || !(Number(c.trainerFee) > 0)).length;

  // คาบที่นัดไว้ข้างหน้า ถ้าไม่มีเลยแปลว่ายังไม่ได้ยกตารางเข้ามา
  const ahead = sessions.filter(s =>
    String(s.status) === SESSION_STATUS.SCHEDULED && String(s.date) >= today).length;

  const opening = {
    start:      start,
    cash:       settingNum('openingCash', 0),
    receivable: settingNum('openingReceivable', 0),
    deferred:   settingNum('openingDeferred', 0),
  };
  const hasOpening = !!(opening.cash || opening.receivable || opening.deferred);

  const steps = [
    { id: 'center',  t: 'ข้อมูลศูนย์และที่เก็บข้อมูล',
      d: setting('centerName', '') ? 'ตั้งชื่อศูนย์แล้ว' : 'ยังไม่ได้ตั้งชื่อศูนย์',
      done: !!setting('centerName', ''), go: 'settings' },

    { id: 'users',   t: 'บัญชีผู้ใช้งาน',
      d: 'ผู้ดูแล ' + byRole(ROLE.ADMIN) + ' · ผู้สอน ' + byRole(ROLE.TRAINER) +
         ' · ผู้ปกครอง ' + byRole(ROLE.PARENT),
      done: byRole(ROLE.ADMIN) > 0, go: 'users' },

    { id: 'people',  t: 'ผู้ปกครองและเด็ก',
      d: parents.length + ' ครอบครัว · เด็ก ' + children.length + ' คน',
      done: children.length > 0, go: 'people' },

    { id: 'courses', t: 'คอร์สของศูนย์',
      d: courses.length ? courses.length + ' คอร์ส' +
          (noPrice ? ' · ยังไม่ได้ตั้งราคาหรือค่าสอน ' + noPrice + ' คอร์ส' : '')
        : 'ยังไม่ได้สร้างคอร์ส',
      done: courses.length > 0 && !noPrice, go: 'courses' },

    { id: 'enroll',  t: 'ลงทะเบียนเด็กเข้าคอร์ส',
      d: enrolls.length ? enrolls.length + ' รายการ' : 'ยังไม่ได้ลงทะเบียนใคร',
      done: enrolls.length > 0, go: 'courses' },

    { id: 'book',    t: 'นัดที่นัดไว้แล้ว',
      d: ahead ? 'นัดล่วงหน้าไว้ ' + ahead + ' คาบ' : 'ยังไม่ได้ลงนัดล่วงหน้า',
      done: ahead > 0, go: 'calendar' },

    { id: 'opening', t: 'ยอดยกมาทางการเงิน',
      d: hasOpening ? 'ใส่แล้ว เงินสด ' + opening.cash + ' · ลูกหนี้ ' + opening.receivable
        : 'เงินสด ลูกหนี้ ภาระค่าสอนคงค้าง',
      done: hasOpening, go: '' },

    { id: 'start',   t: 'ตรวจและเริ่มใช้จริง',
      d: start ? 'เริ่มใช้ระบบวันที่ ' + start : 'ยังไม่ได้กำหนดวันเริ่มใช้ระบบ',
      done: !!start, go: '' },
  ];

  return {
    today:   today,
    steps:   steps,
    opening: opening,
    doneCount: steps.filter(s => s.done).length,
  };
}
