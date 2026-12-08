// ============================================================
// Homey Kids D Shine — Photos.gs
// รูปภาพในบันทึกกิจกรรม
// ============================================================
//
// รูปเด็กเป็นข้อมูลส่วนบุคคล จึงมีกฎที่ตัดสินทุกอย่างในไฟล์นี้อยู่สามข้อ
//
//   1. ไฟล์เป็นไฟล์ส่วนตัวในไดรฟ์ของเจ้าของระบบ ไม่ตั้งแชร์ ไม่มีลิงก์สาธารณะเลย
//      ฝั่งหน้าเว็บไม่เคยได้ URL ของไดรฟ์ ได้เฉพาะข้อมูลรูปที่ส่งผ่านคำสั่งด้านล่าง
//   2. ทุกครั้งที่ขอดูรูป ตรวจ token และตรวจว่าคนนั้นมีสิทธิ์เห็นรูปใบนั้นจริง
//      ผู้ปกครองเห็นเฉพาะรูปของคาบที่บุตรหลานเรียนและเลือกให้ส่งถึงผู้ปกครอง
//      ผู้สอนเห็นเฉพาะรูปของคาบที่ตัวเองสอน ผู้ดูแลเห็นทั้งหมด
//   3. ไม่เก็บชื่อเด็กไว้ในชื่อไฟล์ และหน้าเว็บส่งรูปที่ผ่านการย่อมาแล้ว (ตัด EXIF/ตำแหน่ง
//      ที่ติดมากับรูปถ่ายออกหมด) หลังบ้านตรวจซ้ำว่าเป็น JPEG จริงและขนาดไม่เกินที่กำหนด
//
// มีรูปสองชนิดในชีตเดียวกัน แยกด้วยคอลัมน์ category
//   activity  รูปกิจกรรมของคาบ (ผูกกับนัด)
//   child / parent  รูปประจำตัว หนึ่งคนหนึ่งรูป อัปใหม่แล้วรูปเก่าถูกทิ้งขยะ
//
// รูปหนึ่งใบผูกกับหลายนัดได้ (คาบเดียวกันที่มีเด็กหลายคน) อัปครั้งเดียวทุกคนในคาบเห็น
// ผูกด้วยคอลัมน์ linkedId รูปแบบ ",id1,id2," เพื่อให้ค้นหา id ที่ตรงกันทั้งตัวได้
// ============================================================

var PHOTO_MAX_PER_CLASS = 6;
var PHOTO_FULL_MAX      = 1600000;   // ไบต์ของรูปเต็มหลังย่อ
var PHOTO_THUMB_MAX     = 120000;    // ไบต์ของรูปย่อ
var PHOTO_BATCH_MAX     = 12;        // ขอรูปย่อได้ครั้งละกี่ใบ
var PHOTO_FOLDER_PROP   = 'PHOTO_FOLDER_ID';
var PHOTO_SCOPE         = { FAMILY: 'family', INTERNAL: 'internal' };

// ── โฟลเดอร์เก็บรูป ─────────────────────────────────────────
// สร้างครั้งแรกที่ใช้ แล้วจำ id ไว้ใน Script Properties
// ตั้งแชร์ไม่ได้โดยไม่ตั้งใจ เพราะไม่มีโค้ดตรงไหนเรียกคำสั่งแชร์เลย
function photoRoot() {
  const props = PropertiesService.getScriptProperties();
  const saved = props.getProperty(PHOTO_FOLDER_PROP);
  if (saved) {
    try { return DriveApp.getFolderById(saved); } catch (e) { /* ถูกลบหรือย้ายไป สร้างใหม่ */ }
  }
  const folder = DriveApp.createFolder('Homey Kids D Shine - รูปกิจกรรม (ห้ามแชร์)');
  props.setProperty(PHOTO_FOLDER_PROP, folder.getId());
  return folder;
}

// รันครั้งเดียวจากตัวแก้ไข Apps Script เพื่ออนุญาตสิทธิ์ไดรฟ์ และสร้างโฟลเดอร์รูป
// ถ้าไม่รันก่อน การอัปโหลดรูปครั้งแรกจากหน้าเว็บจะเด้งขอสิทธิ์ไม่ได้และล้มเหลว
function setupPhotos() {
  const f = photoRoot();
  Logger.log('โฟลเดอร์รูปกิจกรรม: ' + f.getUrl() + ' (ส่วนตัว ไม่ได้แชร์)');
  return f.getId();
}

// ── อ่านคอลัมน์ผูกนัด ───────────────────────────────────────
function photoSessionIds(photo) {
  return String(photo.linkedId || '').split(',').filter(Boolean);
}

function photoLink(ids) {
  return ids.length ? ',' + ids.join(',') + ',' : '';
}

function photoRows() {
  return readAll(SHEET.PHOTOS).filter(p => p.category === 'activity');
}

// ── ใครเห็นรูปใบไหนได้ ──────────────────────────────────────
function parentEnrollIds(sess) {
  const myParents = readAll(SHEET.PARENTS)
    .filter(x => String(x.userId) === String(sess.userId))
    .map(x => String(x.id));
  if (!myParents.length) return [];

  const myChildIds = readAll(SHEET.CHILDREN)
    .filter(c => myParents.indexOf(String(c.parentId)) >= 0)
    .map(c => String(c.id));

  return readAll(SHEET.ENROLLMENTS)
    .filter(e => myChildIds.indexOf(String(e.childId)) >= 0)
    .map(e => String(e.id));
}

// คืนฟังก์ชันตัดสินว่าเห็นรูปใบนี้ได้ไหม สร้างครั้งเดียวต่อคำขอ ไม่อ่านชีตซ้ำทุกใบ
function photoViewer(sess) {
  if (sess.role === ROLE.ADMIN) return () => true;

  const sessions = indexBy(readAll(SHEET.SESSIONS), 'id');

  if (sess.role === ROLE.TRAINER) {
    const me = readAll(SHEET.TRAINERS).find(t => String(t.userId) === String(sess.userId));
    if (!me) return () => false;
    return ph => photoSessionIds(ph).some(id =>
      sessions[id] && String(sessions[id].trainerId) === String(me.id));
  }

  if (sess.role === ROLE.PARENT) {
    const mine = parentEnrollIds(sess);
    return ph => {
      if (ph.scope !== PHOTO_SCOPE.FAMILY) return false;
      return photoSessionIds(ph).some(id => {
        const s = sessions[id];
        return s && s.status === SESSION_STATUS.COMPLETED
          && mine.indexOf(String(s.enrollmentId)) >= 0;
      });
    };
  }

  return () => false;
}

// แก้ไข/ลบรูปได้เฉพาะผู้ดูแล หรือผู้สอนของคาบนั้น ผู้ปกครองดูได้อย่างเดียว
function photoManager(sess) {
  if (sess.role === ROLE.ADMIN) return () => true;
  if (sess.role !== ROLE.TRAINER) return () => false;
  return photoViewer(sess);
}

// รูปของแต่ละนัดสำหรับแนบไปกับบอร์ดกิจกรรม มีแต่ id กับขอบเขต ไม่มีตัวรูป
function photosBySession(sess) {
  const can = photoViewer(sess);
  const out = {};
  photoRows().forEach(ph => {
    if (!can(ph)) return;
    photoSessionIds(ph).forEach(id => {
      (out[id] = out[id] || []).push({ id: ph.id, scope: ph.scope, at: ph.uploadedAt });
    });
  });
  Object.keys(out).forEach(k => out[k].sort((a, b) => String(a.at).localeCompare(String(b.at))));
  return out;
}

// ── ตรวจนัดที่จะแนบรูป ──────────────────────────────────────
// กติกาเดียวกับการบันทึกกิจกรรม: นัดที่เกิดขึ้นแล้ว เด็กมา/สาย และเป็นนัดของผู้สอนคนนั้น
function photoTargets(sess, ids) {
  const list = [].concat(ids || []).map(String).filter(Boolean);
  if (!list.length) throw new Error('ไม่พบนัดที่จะแนบรูป');
  if (list.length > 40) throw new Error('เลือกนัดมากเกินไป');

  let me = null;
  if (sess.role === ROLE.TRAINER) {
    me = readAll(SHEET.TRAINERS).find(t => String(t.userId) === String(sess.userId));
    if (!me) throw new Error('บัญชีนี้ยังไม่ได้ผูกกับข้อมูลผู้ฝึกสอน');
  }

  const today = todayTH();
  return list.map(id => {
    const row = readOne(SHEET.SESSIONS, id);
    if (!row) throw new Error('ไม่พบนัดหมาย');
    if (row.status === SESSION_STATUS.CANCELLED) throw new Error('นัดที่ยกเลิกแล้วแนบรูปไม่ได้');
    if (String(row.date) > today) throw new Error('นัดนี้ยังไม่ถึงกำหนด แนบรูปล่วงหน้าไม่ได้');
    if (me && String(row.trainerId) !== String(me.id)) {
      throw new Error('แนบรูปได้เฉพาะนัดที่ตัวเองเป็นผู้สอน');
    }
    const att = String(row.attendance || '');
    if (att !== ATTENDANCE.PRESENT && att !== ATTENDANCE.LATE) {
      throw new Error('แนบรูปได้เฉพาะเด็กที่เช็กชื่อว่ามาหรือสายแล้ว');
    }
    return row;
  });
}

// ── ถอดรหัสรูปที่หน้าเว็บส่งมา ──────────────────────────────
// ไม่เชื่อชนิดไฟล์ที่ผู้ใช้อ้าง ตรวจจากไบต์จริง ไม่งั้นยัดอะไรก็ได้เข้าไดรฟ์ของศูนย์
function photoDecode(dataUrl, maxBytes, label) {
  const s = String(dataUrl || '');
  const head = 'data:image/jpeg;base64,';
  if (s.indexOf(head) !== 0) throw new Error(label + 'ต้องเป็นรูป JPEG');
  if (s.length > maxBytes * 1.4 + 64) throw new Error(label + 'ใหญ่เกินไป');

  let bytes;
  try { bytes = Utilities.base64Decode(s.slice(head.length)); }
  catch (e) { throw new Error(label + 'อ่านไม่ได้'); }

  if (!bytes || bytes.length < 200) throw new Error(label + 'ว่างเปล่าหรือเสียหาย');
  if (bytes.length > maxBytes) throw new Error(label + 'ใหญ่เกินไป ลองใช้รูปที่เล็กกว่านี้');
  if ((bytes[0] & 255) !== 0xFF || (bytes[1] & 255) !== 0xD8 || (bytes[2] & 255) !== 0xFF) {
    throw new Error(label + 'ไม่ใช่ไฟล์รูป JPEG');
  }
  return bytes;
}

function photoScopeOf(v) {
  const s = String(v || PHOTO_SCOPE.FAMILY);
  if (s === 'publish') {
    // ต้องมีระบบยินยอมรายคนก่อนจึงเปิดใช้ ยังไม่มีจึงไม่ปล่อยให้ผ่านไปเงียบ ๆ
    throw new Error('การเผยแพร่รูปยังไม่เปิดใช้ ต้องมีระบบขอความยินยอมจากผู้ปกครองก่อน');
  }
  if (s !== PHOTO_SCOPE.FAMILY && s !== PHOTO_SCOPE.INTERNAL) {
    throw new Error('ขอบเขตการใช้รูปไม่ถูกต้อง');
  }
  return s;
}

// ── อัปโหลดรูป ──────────────────────────────────────────────
function uploadActivityPhoto(sess, p) {
  const targets = photoTargets(sess, p.sessionIds);
  const ids     = targets.map(t => String(t.id));
  const scope   = photoScopeOf(p.scope);

  const full  = photoDecode(p.full,  PHOTO_FULL_MAX,  'รูป');
  const thumb = photoDecode(p.thumb, PHOTO_THUMB_MAX, 'รูปย่อ');

  // ล็อกตั้งแต่นับจำนวนจนเขียนแถว ไม่งั้นสองเครื่องอัปพร้อมกันจะทะลุเพดานหกรูปได้
  const lock = LockService.getScriptLock();
  try { lock.waitLock(15000); }
  catch (e) { throw new Error('ระบบกำลังรับรูปอื่นอยู่ ลองใหม่อีกครั้ง'); }

  let fileId = '', thumbId = '';
  try {
    const existing = photoRows().filter(ph =>
      photoSessionIds(ph).some(x => ids.indexOf(x) >= 0));
    if (existing.length >= PHOTO_MAX_PER_CLASS) {
      throw new Error('แนบรูปได้สูงสุด ' + PHOTO_MAX_PER_CLASS + ' รูปต่อคาบ');
    }

    const id     = newId();
    const folder = photoRoot();
    fileId  = folder.createFile(Utilities.newBlob(full,  'image/jpeg', id + '.jpg')).getId();
    thumbId = folder.createFile(Utilities.newBlob(thumb, 'image/jpeg', id + '_thumb.jpg')).getId();

    const row = insertRow(SHEET.PHOTOS, {
      id:           id,
      fileId:       fileId,
      thumbFileId:  thumbId,
      fileName:     id + '.jpg',
      mimeType:     'image/jpeg',
      category:     'activity',
      linkedId:     photoLink(ids),
      scope:        scope,
      bytes:        full.length,
      uploadedBy:   String(sess.userId),
      uploadedAt:   nowTH(),
    });

    audit(sess.userId, 'UPLOAD_PHOTO', 'photo', id);
    return { photo: { id: row.id, scope: scope, at: row.uploadedAt }, count: existing.length + 1 };

  } catch (e) {
    // เขียนแถวไม่สำเร็จแล้วปล่อยไฟล์ทิ้งไว้ในไดรฟ์ จะเป็นรูปเด็กที่ไม่มีใครรู้ว่ามีอยู่
    photoTrash(fileId, thumbId);
    throw e;
  } finally {
    lock.releaseLock();
  }
}

function photoTrash(fileId, thumbId) {
  [fileId, thumbId].forEach(f => {
    if (!f) return;
    try { DriveApp.getFileById(f).setTrashed(true); } catch (e) { /* ไม่มีไฟล์แล้วก็จบ */ }
  });
}

// ── ลบรูป / เปลี่ยนขอบเขต ──────────────────────────────────
function deleteActivityPhoto(sess, p) {
  const ph = photoRows().find(x => String(x.id) === String(p.id));
  if (!ph) throw new Error('ไม่พบรูป');
  if (!photoManager(sess)(ph)) throw new Error('ลบได้เฉพาะรูปของคาบที่ตัวเองสอน');

  photoTrash(ph.fileId, ph.thumbFileId);
  deleteRow(SHEET.PHOTOS, ph.id);
  audit(sess.userId, 'DELETE_PHOTO', 'photo', ph.id);
  return { success: true };
}

function setActivityPhotoScope(sess, p) {
  const ph = photoRows().find(x => String(x.id) === String(p.id));
  if (!ph) throw new Error('ไม่พบรูป');
  if (!photoManager(sess)(ph)) throw new Error('แก้ได้เฉพาะรูปของคาบที่ตัวเองสอน');

  const scope = photoScopeOf(p.scope);
  updateRow(SHEET.PHOTOS, { id: ph.id, scope: scope });
  audit(sess.userId, 'PHOTO_SCOPE', 'photo', ph.id + ':' + scope);
  return { id: ph.id, scope: scope };
}

// นัดที่ถูกลบบันทึก หรือถูกถอดออก ต้องถอดรูปออกจากนัดนั้นด้วย
// รูปที่ไม่เหลือนัดไหนผูกอยู่แล้วต้องหายไปจากไดรฟ์ ไม่ปล่อยให้ค้างเป็นรูปเด็กไร้เจ้าของ
function dropPhotosOfSessions(sessionIds) {
  const gone = [].concat(sessionIds || []).map(String);
  photoRows().forEach(ph => {
    const ids  = photoSessionIds(ph);
    const left = ids.filter(x => gone.indexOf(x) < 0);
    if (left.length === ids.length) return;
    if (left.length) {
      updateRow(SHEET.PHOTOS, { id: ph.id, linkedId: photoLink(left) });
    } else {
      photoTrash(ph.fileId, ph.thumbFileId);
      deleteRow(SHEET.PHOTOS, ph.id);
    }
  });
}

// ── ส่งรูปให้หน้าเว็บ ───────────────────────────────────────
// ไม่บันทึก audit ตอนอ่าน (กฎของระบบ) แต่ตรวจสิทธิ์ทุกใบทุกครั้ง
function photoBlobUrl(fileId) {
  const bytes = DriveApp.getFileById(fileId).getBlob().getBytes();
  return 'data:image/jpeg;base64,' + Utilities.base64Encode(bytes);
}

function photoForViewer(sess, id) {
  const ph = readAll(SHEET.PHOTOS).find(x => String(x.id) === String(id));
  if (!ph || !photoAccess(sess)(ph)) return null;
  return ph;
}

function getPhotoThumbs(sess, p) {
  const ids = [].concat(p.ids || []).map(String).slice(0, PHOTO_BATCH_MAX);
  const can = photoAccess(sess);
  const all = indexBy(readAll(SHEET.PHOTOS), 'id');

  const thumbs = {};
  ids.forEach(id => {
    const ph = all[id];
    if (!ph || !can(ph)) return;
    try { thumbs[id] = photoBlobUrl(ph.thumbFileId || ph.fileId); }
    catch (e) { /* ไฟล์ถูกลบจากไดรฟ์ไปแล้ว ข้ามใบนี้ ใบอื่นยังแสดงได้ */ }
  });
  return { thumbs: thumbs };
}

function getPhoto(sess, p) {
  const ph = photoForViewer(sess, p.id);
  if (!ph) throw new Error('ไม่พบรูป หรือไม่มีสิทธิ์ดูรูปนี้');

  let dataUrl;
  try { dataUrl = photoBlobUrl(ph.fileId); }
  catch (e) { throw new Error('เปิดไฟล์รูปไม่ได้ อาจถูกลบออกจากไดรฟ์'); }
  return { id: ph.id, dataUrl: dataUrl, scope: ph.scope };
}

// ── รูปประจำตัวผู้ปกครองและเด็ก ─────────────────────────────
// หนึ่งคนหนึ่งรูป ใช้ไฟล์ส่วนตัวในโฟลเดอร์เดียวกับรูปกิจกรรม
var PERSON_TABLE = { child: SHEET.CHILDREN, parent: SHEET.PARENTS };

function personRows() {
  return readAll(SHEET.PHOTOS).filter(x => x.category === 'child' || x.category === 'parent');
}

// ใครเห็นรูปประจำตัวของใครได้
//   ผู้ดูแล      ทุกคน
//   ผู้ปกครอง    ของตัวเองและบุตรหลานตัวเอง ไม่เห็นครอบครัวอื่น
//   ผู้ฝึกสอน    เฉพาะเด็กที่ตัวเองเคยได้รับมอบสอน ไว้จำหน้าเด็กตอนรับส่ง ไม่เห็นรูปผู้ปกครอง
function personViewer(sess) {
  if (sess.role === ROLE.ADMIN) return () => true;

  if (sess.role === ROLE.PARENT) {
    const mine     = parentEnrollOwners(sess);
    const children = indexBy(readAll(SHEET.CHILDREN), 'id');
    return ph => {
      if (ph.category === 'parent') return mine.indexOf(String(ph.linkedId)) >= 0;
      const c = children[String(ph.linkedId)];
      return !!c && mine.indexOf(String(c.parentId)) >= 0;
    };
  }

  if (sess.role === ROLE.TRAINER) {
    const me = readAll(SHEET.TRAINERS).find(t => String(t.userId) === String(sess.userId));
    if (!me) return () => false;

    const enr = indexBy(readAll(SHEET.ENROLLMENTS), 'id');
    const taught = {};
    readAll(SHEET.SESSIONS).forEach(s => {
      if (String(s.trainerId) !== String(me.id)) return;
      const e = enr[String(s.enrollmentId)];
      if (e) taught[String(e.childId)] = true;
    });
    return ph => ph.category === 'child' && !!taught[String(ph.linkedId)];
  }

  return () => false;
}

// รหัสผู้ปกครองที่บัญชีนี้เป็นเจ้าของ (ชื่อฟังก์ชัน myParentIds อยู่ใน People.gs)
function parentEnrollOwners(sess) {
  return myParentIds(sess);
}

// สิทธิ์ดูรวมทุกชนิดของรูป ใช้กับคำสั่งส่งรูปให้หน้าเว็บ
function photoAccess(sess) {
  const act = photoViewer(sess);
  const per = personViewer(sess);
  return ph => {
    if (ph.category === 'activity') return act(ph);
    if (ph.category === 'child' || ph.category === 'parent') return per(ph);
    return false;
  };
}

// แผนที่ "child:id" / "parent:id" → รหัสรูป เฉพาะที่คนนี้เห็นได้ ใช้แนบไปกับข้อมูลหน้าเด็กและผู้ปกครอง
function personPhotoIds(sess) {
  const can = personViewer(sess);
  const out = {};
  personRows().forEach(ph => {
    if (can(ph)) out[ph.category + ':' + String(ph.linkedId)] = ph.id;
  });
  return out;
}

// แก้รูปได้เฉพาะผู้ดูแล และผู้ปกครองกับข้อมูลของตัวเอง/บุตรหลานตัวเอง
function personOwned(sess, kind, id) {
  if (!PERSON_TABLE[kind]) throw new Error('ชนิดข้อมูลไม่ถูกต้อง');
  const row = readOne(PERSON_TABLE[kind], id);
  if (!row) throw new Error(kind === 'child' ? 'ไม่พบข้อมูลเด็ก' : 'ไม่พบผู้ปกครอง');

  if (sess.role === ROLE.ADMIN) return row;
  if (sess.role === ROLE.PARENT) {
    const owner = kind === 'parent' ? String(row.id) : String(row.parentId);
    if (myParentIds(sess).indexOf(owner) >= 0) return row;
  }
  throw new Error('แก้รูปได้เฉพาะข้อมูลของตัวเองและบุตรหลาน');
}

function setPersonPhoto(sess, p) {
  const kind = String(p.kind || '');
  const id   = String(p.id || '');
  personOwned(sess, kind, id);

  const full  = photoDecode(p.full,  PHOTO_FULL_MAX,  'รูป');
  const thumb = photoDecode(p.thumb, PHOTO_THUMB_MAX, 'รูปย่อ');

  const lock = LockService.getScriptLock();
  try { lock.waitLock(15000); }
  catch (e) { throw new Error('ระบบกำลังรับรูปอื่นอยู่ ลองใหม่อีกครั้ง'); }

  let fileId = '', thumbId = '', inserted = false;
  try {
    const old    = personRows().filter(x => x.category === kind && String(x.linkedId) === id);
    const photo  = newId();
    const folder = photoRoot();
    fileId  = folder.createFile(Utilities.newBlob(full,  'image/jpeg', photo + '.jpg')).getId();
    thumbId = folder.createFile(Utilities.newBlob(thumb, 'image/jpeg', photo + '_thumb.jpg')).getId();

    insertRow(SHEET.PHOTOS, {
      id:          photo,
      fileId:      fileId,
      thumbFileId: thumbId,
      fileName:    photo + '.jpg',
      mimeType:    'image/jpeg',
      category:    kind,
      linkedId:    id,
      scope:       'profile',
      bytes:       full.length,
      uploadedBy:  String(sess.userId),
      uploadedAt:  nowTH(),
    });
    inserted = true;

    // สร้างรูปใหม่สำเร็จแล้วค่อยทิ้งรูปเก่า ถ้าลำดับกลับกันแล้วอัปใหม่พลาด คนจะเหลือไม่มีรูปเลย
    old.forEach(o => {
      photoTrash(o.fileId, o.thumbFileId);
      deleteRow(SHEET.PHOTOS, o.id);
    });

    audit(sess.userId, 'SET_PHOTO', kind, id);
    return { photoId: photo };

  } catch (e) {
    if (!inserted) photoTrash(fileId, thumbId);
    throw e;
  } finally {
    lock.releaseLock();
  }
}

function removePersonPhoto(sess, p) {
  const kind = String(p.kind || '');
  const id   = String(p.id || '');
  personOwned(sess, kind, id);

  const rows = personRows().filter(x => x.category === kind && String(x.linkedId) === id);
  if (!rows.length) throw new Error('ยังไม่มีรูปประจำตัว');
  rows.forEach(o => {
    photoTrash(o.fileId, o.thumbFileId);
    deleteRow(SHEET.PHOTOS, o.id);
  });
  audit(sess.userId, 'DELETE_PHOTO', kind, id);
  return { success: true };
}

// ลบคนแล้วรูปของคนนั้นต้องไม่ค้างในไดรฟ์
function dropPersonPhotos(kind, id) {
  personRows()
    .filter(x => x.category === kind && String(x.linkedId) === String(id))
    .forEach(o => {
      photoTrash(o.fileId, o.thumbFileId);
      deleteRow(SHEET.PHOTOS, o.id);
    });
}
