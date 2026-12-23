// Data layer: everything is one JSON object in localStorage
const KEY = 'srms-data-v1';
const emptyData = () => ({ version: 1, students: [], subjects: [], exams: [], marks: {} });
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const markKey = (examId, studentId, subjectId) => [examId, studentId, subjectId].join('|');
// "01" and "1" count as the same roll
const rollKey = r => r.replace(/^0+(?=\d)/, '').toLowerCase();

// Returns an error message, or '' if the data is valid
function validate(d) {
  const isObj = v => v !== null && typeof v === 'object' && !Array.isArray(v);
  const isText = v => typeof v === 'string' && v.trim() !== '';
  if (!isObj(d) || d.version !== 1) return 'This is not a version 1 backup.';
  if (!['students', 'subjects', 'exams'].every(k => Array.isArray(d[k])) || !isObj(d.marks))
    return 'Required sections are missing.';
  const ids = new Set();
  for (const r of [...d.students, ...d.subjects, ...d.exams]) {
    if (!isObj(r) || typeof r.id !== 'string' || !/^[A-Za-z0-9]+$/.test(r.id) || ids.has(r.id))
      return 'A record has an invalid or duplicate ID.';
    ids.add(r.id);
  }
  const rolls = new Set();
  for (const s of d.students) {
    if (!['name', 'roll', 'reg', 'cls', 'sec'].every(k => isText(s[k]))) return 'A student has a missing field.';
    const k = JSON.stringify([s.cls, s.sec.toUpperCase(), rollKey(s.roll)]);
    if (rolls.has(k)) return 'Duplicate roll in a class and section.';
    rolls.add(k);
  }
  for (const s of d.subjects) {
    if (!isText(s.name) || !isText(s.cls) || !Number.isFinite(s.full) || !Number.isFinite(s.pass) ||
        s.full <= 0 || s.pass < 0 || s.pass > s.full) return 'A subject is invalid.';
  }
  if (!d.exams.every(e => isText(e.name))) return 'An exam has no name.';
  const byId = list => new Map(list.map(r => [r.id, r]));
  const students = byId(d.students), subjects = byId(d.subjects), exams = byId(d.exams);
  for (const [key, value] of Object.entries(d.marks)) {
    const [e, st, su] = key.split('|');
    const student = students.get(st), subject = subjects.get(su);
    if (!exams.has(e) || !student || !subject || student.cls !== subject.cls ||
        !Number.isFinite(value) || value < 0 || value > subject.full) return 'A mark entry is invalid.';
  }
  return '';
}

let loadFailed = false; // true means stored data is damaged; do not overwrite it silently
function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return emptyData();
    const data = JSON.parse(raw);
    if (validate(data)) throw new Error('invalid');
    return data;
  } catch (e) {
    loadFailed = true;
    return emptyData();
  }
}
let db = load();

function write(data) {
  try {
    localStorage.setItem(KEY, JSON.stringify(data));
    db = data;
    return true;
  } catch (e) {
    return false;
  }
}
// Apply a change to a copy, so a failed save leaves data untouched
function commit(change) {
  if (loadFailed) return false;
  const copy = JSON.parse(JSON.stringify(db));
  change(copy);
  return write(copy);
}
// Used by import and sample data (after confirmation)
function replaceAll(data) {
  const ok = write(data);
  if (ok) loadFailed = false;
  return ok;
}