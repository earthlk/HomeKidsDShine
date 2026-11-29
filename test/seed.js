// ============================================================
// Homey Kids D Shine — test/seed.js
// ข้อมูลตัวอย่างขนาดเท่าศูนย์จริง ใช้กับ test/gasmock.js
// ============================================================
//
// วันที่ทุกตัวนับจาก "วันนี้" ไม่ใช่วันที่ตายตัว
// เพราะตรรกะหลายที่ขึ้นกับวันนี้ (คาบวันนี้ · ค้างเช็กชื่อ · เกินกำหนด)
// ถ้าตรึงวันไว้ ชุดทดสอบจะค่อย ๆ ผิดเองเมื่อเวลาผ่านไป
// แล้ววันหนึ่งจะเขียวทั้งที่ของจริงพัง หรือแดงทั้งที่ของจริงถูก
// ============================================================

const crypto = require('crypto');

const sha = s => crypto.createHash('sha256').update(String(s)).digest('hex');
const pad = n => String(n).padStart(2, '0');
const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

// รหัสผ่านของทุกบัญชีตัวอย่าง ใช้ล็อกอินในชุดทดสอบ
const PASSWORD = 'Admin@1234';

function buildSeed(base) {
  const day0 = base ? new Date(base) : new Date();
  const shift = n => {
    const d = new Date(day0.getFullYear(), day0.getMonth(), day0.getDate());
    d.setDate(d.getDate() + n);
    return iso(d);
  };
  const NOW = shift(0) + ' 09:00:00';
  const PW = sha(PASSWORD);

  const users = [
    ['U1', 'admin@homeykids.com', 'admin',   'ผู้ดูแลศูนย์',  '0812345678'],
    ['U2', 'nan@example.com',     'trainer', 'ครูแนน',        '0823456789'],
    ['U3', 'ball@example.com',    'trainer', 'ครูบอล',        '0834567890'],
    ['U4', 'mali@example.com',    'parent',  'คุณแม่สุดา',    '0845678901'],
    ['U5', 'por@example.com',     'parent',  'คุณพ่อวิทยา',   '0856789012'],
    ['U6', 'fang@example.com',    'parent',  'คุณแม่ณิชา',    '0867890123'],
  ].map(([id, email, role, name, phone]) => ({
    id, email, password: PW, role, name, phone,
    active: 'TRUE', verified: 'TRUE', createdAt: NOW,
  }));
  // บัญชีที่ส่งคำเชิญแล้วแต่เจ้าตัวยังไม่ได้ตั้งรหัส
  users.push({ id: 'U7', email: 'new@example.com', password: '', role: 'parent',
    name: 'คุณแม่ปัทมา', phone: '0878901234', active: 'TRUE', verified: '',
    inviteToken: 'x', inviteExpires: shift(2) + ' 09:00:00', createdAt: NOW });

  const parents = [
    ['P1', 'U4', 'สุดา รุ่งเรือง', 'แม่มะลิ', '0845678901', 'sudaa'],
    ['P2', 'U5', 'วิทยา ทองดี',    'พ่อปอ',   '0856789012', ''],
    ['P3', 'U6', 'ณิชา แสงทอง',   'แม่ฟาง',  '0867890123', 'nicha.s'],
    ['P4', '',   'กมล ใจงาม',     'พ่อข้าว', '0889012345', ''],
  ].map(([id, userId, name, nickname, phone, lineId]) => ({
    id, userId, name, nickname, phone, lineId,
    email: '', address: 'กรุงเทพมหานคร', createdAt: NOW,
  }));

  const kids = [
    ['C1', 'P1', 'มะลิวัลย์ รุ่งเรือง', 'น้องมะลิ', '2019-04-12', 'F', 'แพ้นมวัว', '', 'โรงเรียนอนุบาลดาวทอง', 'ว่ายน้ำให้เป็นก่อนเข้า ป.1'],
    ['C2', 'P2', 'ปวริศ ทองดี',        'น้องปอ',   '2018-09-03', 'M', '', 'แพ้ยาเพนนิซิลลิน', 'โรงเรียนสาธิตบ้านสวน', 'เสริมสร้างสมาธิ'],
    ['C3', 'P3', 'ข้าวฟ่าง แสงทอง',   'น้องฟาง',  '2020-01-25', 'F', '', '', 'โรงเรียนอนุบาลดาวทอง', 'กล้าแสดงออกมากขึ้น'],
    ['C4', 'P4', 'พายุ ใจงาม',        'น้องพายุ', '2017-06-30', 'M', 'แพ้อาหารทะเล', '', 'โรงเรียนวัดบางนา', 'ลดพลังงานส่วนเกิน'],
    ['C5', 'P1', 'กันต์ รุ่งเรือง',   'น้องกันต์', '2021-03-08', 'M', '', '', '', 'เตรียมความพร้อมก่อนวัยเรียน'],
    ['C6', 'P3', 'พิมพ์ลดา แสงทอง',   'น้องพิม',  '2016-11-11', 'F', '', '', 'โรงเรียนสาธิตบ้านสวน', 'แข่งว่ายน้ำระดับเขต'],
    ['C7', 'P2', 'ธีรเดช ทองดี',      'น้องเดช',  '2022-07-19', 'M', '', '', '', 'พัฒนากล้ามเนื้อมัดใหญ่'],
  ].map(([id, parentId, name, nickname, dob, gender, foodAllergy, drugAllergy, school, trainingGoal]) => ({
    id, parentId, parentRelation: 'บุตร', name, nickname, dob, gender,
    foodAllergy, drugAllergy, school, trainingGoal,
    emergencyName: 'คุณยาย', emergencyPhone: '0891112222', emergencyRelation: 'ยาย',
    physicalLimitation: id === 'C4' ? 'หอบหืด ต้องพักทุก 15 นาที' : '',
    createdAt: NOW,
  }));

  const courses = [
    ['K1', 'ว่ายน้ำเบื้องต้น', 'กีฬา',     12, 7200, 500, 60],
    ['K2', 'ยิมนาสติกพื้นฐาน', 'กีฬา',      8, 4800, 600, 45],
    ['K3', 'ศิลปะบำบัด',       'ศิลปะ',    10, 5000, 450, 60],
    ['K4', 'เตรียมความพร้อม',  'พัฒนาการ', 16, 9600, 550, 90],
  ].map(([id, name, category, totalSessions, price, trainerFee, durationMin]) => ({
    id, name, category, totalSessions, price, trainerFee, durationMin,
    description: 'คอร์สสำหรับเด็กเล็ก เน้นพื้นฐานและความปลอดภัย',
    active: 'TRUE', createdAt: NOW,
  }));

  const trainers = [
    { id: 'T1', userId: 'U2', name: 'ครูแนน', phone: '0823456789',
      specialization: 'ว่ายน้ำ ยิมนาสติก', active: 'TRUE', courseIds: 'K1,K2,K4',
      bankName: 'กสิกรไทย', bankAccountNo: '0123456789', bankAccountName: 'นางสาวแนน ใจดี',
      feeOverrides: 'K1:700', createdAt: NOW },
    { id: 'T2', userId: 'U3', name: 'ครูบอล', phone: '0834567890',
      specialization: 'ศิลปะ พัฒนาการเด็ก', active: 'TRUE', courseIds: 'K3,K4',
      bankName: '', bankAccountNo: '', bankAccountName: '', feeOverrides: '', createdAt: NOW },
    { id: 'T3', userId: '', name: 'ครูมิ้นท์', phone: '0845000111',
      specialization: 'ว่ายน้ำ', active: 'TRUE', courseIds: 'K1',
      bankName: 'ไทยพาณิชย์', bankAccountNo: '4567890123', bankAccountName: 'นางสาวมิ้นท์ สดใส',
      feeOverrides: '', createdAt: NOW },
  ];

  // ── การลงทะเบียน ──────────────────────────────────────────
  const enr = [
    ['E1', 'C1', 'K1', 12, shift(-80),  7200, ''],
    ['E2', 'C2', 'K1', 12, shift(-70),  7200, ''],
    ['E3', 'C3', 'K2',  8, shift(-55),  4800, ''],
    ['E4', 'C4', 'K3', 10, shift(-30),  0,    ''],   // ยังไม่ได้ตั้งราคา
    ['E5', 'C1', 'K2',  8, shift(-20),  0,    ''],   // ยังไม่ได้ตั้งราคา
    ['E6', 'C6', 'K1', 12, shift(-120), 7200, 'closed'],
    ['E7', 'C5', 'K4', 16, shift(-14),  9600, ''],
    ['E8', 'C7', 'K4', 16, shift(-7),   8000, ''],   // ลดราคาพี่น้อง
  ].map(([id, childId, courseId, totalSessions, startDate, price, status]) => ({
    id, childId, courseId, totalSessions, startDate, price, status,
    expireDate: '', notes: '', createdAt: NOW,
  }));

  // ── นัดหมาย ───────────────────────────────────────────────
  let sid = 0;
  const sessions = [];
  const add = o => { sessions.push(Object.assign({ id: 'S' + (++sid), createdAt: NOW }, o)); };

  // คาบกลุ่ม น้องมะลิ + น้องปอ เรียนว่ายน้ำพร้อมกัน ครูแนน
  [-56, -49, -42, -35, -28, -21, -14, -7].forEach((d, i) => {
    const done = d < -3;
    ['E1', 'E2'].forEach(e => add({
      enrollmentId: e, trainerId: 'T1', date: shift(d),
      startTime: '09:00', endTime: '10:00', location: 'สระว่ายน้ำ',
      status: done ? 'completed' : 'scheduled',
      attendance: done ? (i === 3 && e === 'E2' ? 'absent' : 'present') : '',
      makeupStatus: (i === 3 && e === 'E2') ? 'pending' : '',
      attendanceAt: done ? shift(d) + ' 10:05:00' : '',
    }));
  });
  [4, 11, 18].forEach(d => ['E1', 'E2'].forEach(e => add({
    enrollmentId: e, trainerId: 'T1', date: shift(d),
    startTime: '09:00', endTime: '10:00', location: 'สระว่ายน้ำ', status: 'scheduled',
  })));

  // น้องฟาง ยิมนาสติก ครูแนน
  [-45, -38, -31, -24, -10, -3].forEach((d, i) => add({
    enrollmentId: 'E3', trainerId: 'T1', date: shift(d),
    startTime: '13:00', endTime: '13:45', location: 'ห้องยิม',
    status: d < -3 ? 'completed' : 'scheduled',
    attendance: d < -3 ? (i === 4 ? 'late' : 'present') : '',
  }));
  add({ enrollmentId: 'E3', trainerId: 'T1', date: shift(6), startTime: '13:00',
    endTime: '13:45', location: 'ห้องยิม', status: 'scheduled' });

  // น้องพายุ ศิลปะบำบัด ครูบอล — มีคาบที่ขาดแล้วยังไม่ตัดสิน
  [-25, -18, -11, -4].forEach((d, i) => add({
    enrollmentId: 'E4', trainerId: 'T2', date: shift(d),
    startTime: '15:30', endTime: '16:30', location: 'ห้องศิลปะ',
    status: 'completed',
    attendance: i === 2 ? 'absent' : 'present',
    makeupStatus: i === 2 ? 'pending' : '',
  }));
  add({ enrollmentId: 'E4', trainerId: 'T2', date: shift(3), startTime: '15:30',
    endTime: '16:30', location: 'ห้องศิลปะ', status: 'scheduled' });

  // น้องกันต์ + น้องเดช เตรียมความพร้อม ครูบอล คาบกลุ่ม
  [-12, -5].forEach(d => ['E7', 'E8'].forEach(e => add({
    enrollmentId: e, trainerId: 'T2', date: shift(d),
    startTime: '10:30', endTime: '12:00', location: 'ห้องกิจกรรม',
    status: 'completed', attendance: 'present',
  })));
  [2, 9].forEach(d => ['E7', 'E8'].forEach(e => add({
    enrollmentId: e, trainerId: 'T2', date: shift(d),
    startTime: '10:30', endTime: '12:00', location: 'ห้องกิจกรรม', status: 'scheduled' })));

  // คาบของวันนี้ ยังไม่ได้เช็กชื่อ — หน้าภาพรวมกับหน้าเช็กชื่อต้องเห็นตรงกัน
  ['E1', 'E2'].forEach(e => add({
    enrollmentId: e, trainerId: 'T1', date: shift(0),
    startTime: '09:00', endTime: '10:00', location: 'สระว่ายน้ำ', status: 'scheduled' }));

  // น้องพิม คอร์สปิดแล้ว ครูมิ้นท์
  [-110, -103, -96].forEach(d => add({
    enrollmentId: 'E6', trainerId: 'T3', date: shift(d),
    startTime: '16:00', endTime: '17:00', location: 'สระว่ายน้ำ',
    status: 'completed', attendance: 'present' }));

  // คาบที่ยกเลิก
  add({ enrollmentId: 'E1', trainerId: 'T1', date: shift(-63), startTime: '09:00',
    endTime: '10:00', location: 'สระว่ายน้ำ', status: 'cancelled',
    cancelReason: 'ครูติดธุระ นัดชดเชยแล้ว' });

  // ── บันทึกกิจกรรม ─────────────────────────────────────────
  const acts = [];
  let aid = 0;
  sessions.filter(s => s.status === 'completed' && s.attendance !== 'absent')
    .forEach((s, i) => {
      if (i % 4 === 3) return;   // เว้นไว้บ้างให้มีงานค้างบันทึก
      acts.push({
        id: 'A' + (++aid), sessionId: s.id, trainerId: s.trainerId,
        summary: 'ฝึกท่าพื้นฐานและทบทวนของสัปดาห์ก่อน เด็กให้ความร่วมมือดี',
        skills: 'การทรงตัว, ความมั่นใจ, การฟังคำสั่ง',
        nextGoal: 'เพิ่มระยะเวลาการฝึกต่อเนื่องเป็น 10 นาที',
        rating: String(3 + (i % 3)),
        note: i % 3 === 0 ? 'วันนี้กล้าลงน้ำเองโดยไม่ต้องจับมือ' : '',
        createdAt: NOW,
      });
    });

  // ── การเงิน ───────────────────────────────────────────────
  const feepay = [
    ['F1', 'E1', 3600, 'transfer', 'TRF-0912', 'งวดที่ 1', shift(-78)],
    ['F2', 'E1', 1800, 'transfer', 'TRF-1033', 'งวดที่ 2', shift(-40)],
    ['F3', 'E2', 7200, 'cash',     '',         'จ่ายครบทีเดียว', shift(-68)],
    ['F4', 'E3', 2400, 'transfer', 'TRF-1120', 'ครึ่งแรก', shift(-50)],
    ['F5', 'E6', 7200, 'transfer', 'TRF-0801', '', shift(-118)],
    ['F6', 'E7', 4800, 'transfer', 'TRF-1201', 'งวดแรก', shift(-12)],
  ].map(([id, enrollmentId, amount, method, reference, note, paidAt]) => ({
    id, enrollmentId, amount, method, reference, note, paidAt,
    recordedBy: 'U1', createdAt: NOW,
  }));

  const payouts = [
    { id: 'PO1', trainerId: 'T1', periodStart: shift(-56), periodEnd: shift(-35),
      classCount: 6, amount: 4200, status: 'paid', method: 'transfer',
      reference: 'PAY-1001', note: 'ค่าสอนครึ่งเดือนแรก', paidAt: shift(-33),
      paidBy: 'U1', createdAt: NOW },
    { id: 'PO2', trainerId: 'T3', periodStart: shift(-110), periodEnd: shift(-96),
      classCount: 3, amount: 1500, status: 'paid', method: 'cash',
      reference: '', note: '', paidAt: shift(-94), paidBy: 'U1', createdAt: NOW },
  ];
  // ผูกคาบที่จ่ายไปแล้วเข้ากับรอบจ่าย
  sessions.forEach(s => {
    if (s.trainerId === 'T1' && s.date >= shift(-56) && s.date <= shift(-35) &&
        s.status === 'completed') s.payoutId = 'PO1';
    if (s.trainerId === 'T3') s.payoutId = 'PO2';
  });

  const settings = [
    { id: 'promptpayId',   value: '0812345678', updatedAt: NOW },
    { id: 'promptpayName', value: 'ศูนย์ Homey Kids D Shine', updatedAt: NOW },
    { id: 'taxId',         value: '0105558123456', updatedAt: NOW },
    { id: 'centerPhone',   value: '021234567', updatedAt: NOW },
    { id: 'centerAddress', value: '99/1 ถนนสุขุมวิท แขวงคลองเตย เขตคลองเตย กรุงเทพฯ 10110', updatedAt: NOW },
  ];

  return {
    Users: users, Parents: parents, Children: kids, Trainers: trainers,
    Courses: courses, Enrollments: enr, Sessions: sessions, Activities: acts,
    FeePayments: feepay, Payouts: payouts, Settings: settings,
  };
}

module.exports = { buildSeed, PASSWORD };
