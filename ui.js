// ---------- State and helpers ----------
const $ = s => document.querySelector(s);
const esc = v => String(v).replace(/[&<>"']/g, c =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
let page = 'dashboard', editId = null, dirty = false;
const sel = { cls: '', sec: '', exam: '', subject: '', student: '', fcls: '', fsec: '', q: '' };

function message(text, isError) {
  $('#msg').textContent = text;
  $('#msg').className = isError ? 'error' : '';
}
function save(change, okText) {
  if (!commit(change)) {
    message(loadFailed ? 'Saved data is damaged. Import a backup or load sample data.' : 'Could not save. Browser storage may be full or blocked.', true);
    return false;
  }
  editId = null; dirty = false;
  render(); message(okText);
  return true;
}

const unique = list => [...new Set(list)].sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
const classes = () => unique([...db.students, ...db.subjects].map(r => r.cls));
const sections = cls => unique(db.students.filter(s => !cls || s.cls === cls).map(s => s.sec));
const pairs = list => list.map(v => [v, v]);
const byRoll = (a, b) => a.roll.localeCompare(b.roll, undefined, { numeric: true });

// Drop-down bound to sel[key]; picks the first choice unless "all" is allowed
function picker(key, label, list, all) {
  if (!list.some(o => o[0] === sel[key])) sel[key] = all || !list.length ? '' : list[0][0];
  const opts = (all ? [['', all]] : []).concat(list);
  return `<label>${label}<select data-sel="${key}">${opts.map(([v, t]) =>
    `<option value="${esc(v)}" ${v === sel[key] ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></label>`;
}
const classPick = () => picker('cls', 'Class', pairs(classes()));
const examPick = () => picker('exam', 'Exam', db.exams.map(e => [e.id, e.name]));
const examName = () => (db.exams.find(e => e.id === sel.exam) || {}).name || '';

const table = (heads, rows, empty = 'Nothing to show yet.') => `<div class="scroll"><table>
  <thead><tr>${heads.map(h => `<th>${h}</th>`).join('')}</tr></thead>
  <tbody>${rows.join('') || `<tr><td colspan="${heads.length}">${empty}</td></tr>`}</tbody></table></div>`;
const tr = cells => `<tr>${cells.map(c => `<td>${c}</td>`).join('')}</tr>`;
const actions = id => `<button data-act="edit" data-id="${id}">Edit</button>
  <button class="danger" data-act="delete" data-id="${id}">Delete</button>`;

// Add/edit form; fields are [name, label, type]
function form(kind, fields, record = {}) {
  return `<form data-form="${kind}" class="bar">${fields.map(([n, label, type = 'text']) =>
    `<label>${label}<input name="${n}" type="${type}" ${type === 'number' ? 'step="any" min="0"' : 'maxlength="80"'}
      value="${esc(record[n] ?? '')}" required></label>`).join('')}
    <button class="primary">${editId ? 'Save changes' : 'Add ' + kind}</button>
    ${editId ? '<button type="button" data-act="cancel">Cancel</button>' : ''}</form>`;
}
const statusText = r => r.status === 'Fail' ? '<span class="fail">Fail</span>' : r.status;
const resultRow = r => tr([r.position ?? '-', esc(r.student.roll), esc(r.student.name), esc(r.student.sec),
  `${r.total} / ${r.full}`, r.status === 'Incomplete' ? '-' : r.gpa.toFixed(2), r.grade, statusText(r)]);
const RESULT_HEADS = ['Position', 'Roll', 'Name', 'Section', 'Total', 'GPA', 'Grade', 'Result'];
const ranked = rows => rows.sort((a, b) => (a.position ?? 1e9) - (b.position ?? 1e9) || byRoll(a.student, b.student));

// ---------- Pages ----------
function studentRows() {
  const q = sel.q.toLowerCase();
  return db.students.filter(s => (!sel.fcls || s.cls === sel.fcls) && (!sel.fsec || s.sec === sel.fsec) &&
      [s.name, s.roll, s.reg].some(v => v.toLowerCase().includes(q)))
    .sort((a, b) => a.cls.localeCompare(b.cls, undefined, { numeric: true }) || a.sec.localeCompare(b.sec) || byRoll(a, b))
    .map(s => tr([esc(s.roll), esc(s.name), esc(s.reg), esc(s.cls), esc(s.sec), actions(s.id)]));
}
const STUDENT_HEADS = ['Roll', 'Name', 'Registration no', 'Class', 'Section', 'Actions'];

const pages = {
  dashboard() {
    const picks = classPick() + examPick();
    const rows = classResults(db, sel.cls, sel.exam);
    const count = s => rows.filter(r => r.status === s).length;
    const stats = [['Total students', db.students.length], ['Total subjects', db.subjects.length],
      ['Passed', count('Pass')], ['Failed', count('Fail')], ['Incomplete', count('Incomplete')]];
    return `<h2>Dashboard</h2><div class="bar">${picks}</div>
      <div class="stats">${stats.map(([t, n]) => `<div><b>${n}</b>${t}</div>`).join('')}</div>
      <h3>Top 5 students</h3>${table(RESULT_HEADS, ranked(rows.filter(r => r.position)).slice(0, 5).map(resultRow), 'No passed students for this class and exam yet.')}`;
  },
  students() {
    const record = db.students.find(s => s.id === editId);
    return `<h2>Students</h2>${form('student', [['name', 'Name'], ['roll', 'Roll'], ['reg', 'Registration no'], ['cls', 'Class'], ['sec', 'Section']], record)}
      <div class="bar"><label>Search<input id="search" value="${esc(sel.q)}" placeholder="Name, roll or reg no"></label>
      ${picker('fcls', 'Class', pairs(classes()), 'All classes')}${picker('fsec', 'Section', pairs(sections(sel.fcls)), 'All sections')}</div>
      <div id="list">${table(STUDENT_HEADS, studentRows(), 'No students found.')}</div>`;
  },
  subjects() {
    const record = db.subjects.find(s => s.id === editId);
    const list = db.subjects.slice().sort((a, b) => a.cls.localeCompare(b.cls, undefined, { numeric: true }));
    return `<h2>Subjects</h2>${form('subject', [['cls', 'Class'], ['name', 'Subject name'], ['full', 'Full marks', 'number'], ['pass', 'Pass marks', 'number']], record)}
      ${table(['Class', 'Subject', 'Full marks', 'Pass marks', 'Actions'], list.map(s => tr([esc(s.cls), esc(s.name), s.full, s.pass, actions(s.id)])))}`;
  },
  exams() {
    const record = db.exams.find(e => e.id === editId);
    return `<h2>Exams</h2>${form('exam', [['name', 'Exam name']], record)}
      ${table(['Exam', 'Actions'], db.exams.map(e => tr([esc(e.name), actions(e.id)])))}`;
  },
  marks() {
    let picks = classPick() + picker('sec', 'Section', pairs(sections(sel.cls))) + examPick();
    const subjects = db.subjects.filter(s => s.cls === sel.cls);
    picks += picker('subject', 'Subject', subjects.map(s => [s.id, s.name]));
    const subject = subjects.find(s => s.id === sel.subject);
    const students = db.students.filter(s => s.cls === sel.cls && s.sec === sel.sec).sort(byRoll);
    const head = `<h2>Marks entry</h2><div class="bar">${picks}</div>`;
    if (!subject || !sel.exam || !students.length) return head + '<p>Add students, a subject and an exam for this class first.</p>';
    const rows = students.map(s => tr([esc(s.roll), esc(s.name),
      `<input type="number" step="any" min="0" max="${subject.full}" data-student="${s.id}" aria-label="Marks for ${esc(s.name)}"
        value="${db.marks[markKey(sel.exam, s.id, subject.id)] ?? ''}">`]));
    return `${head}<p>Full marks ${subject.full}, pass marks ${subject.pass}. Leave a box empty if marks are not available.</p>
      <form data-form="marks">${table(['Roll', 'Name', 'Marks'], rows)}<button class="primary">Save marks</button></form>`;
  },
  results() {
    const picks = classPick() + examPick() + picker('sec', 'Section', pairs(sections(sel.cls)), 'All sections');
    const rows = classResults(db, sel.cls, sel.exam).filter(r => !sel.sec || r.student.sec === sel.sec);
    return `<h2>Results</h2><div class="bar">${picks}</div><p>Merit position is across the whole class.</p>
      ${table(RESULT_HEADS, ranked(rows).map(resultRow))}`;
  },
  marksheet() {
    const picks = classPick() + examPick();
    const rows = classResults(db, sel.cls, sel.exam).sort((a, b) => a.student.sec.localeCompare(b.student.sec) || byRoll(a.student, b.student));
    const studentPick = picker('student', 'Student', rows.map(r => [r.student.id, `${r.student.sec}-${r.student.roll} ${r.student.name}`]), 'All students');
    const sheets = rows.filter(r => !sel.student || r.student.id === sel.student).map(r => {
      const s = r.student;
      return `<section class="sheet"><h2>Academic marksheet</h2><p class="center">${esc(examName())}</p>
        <p><b>Name:</b> ${esc(s.name)}<br><b>Registration no:</b> ${esc(s.reg)}<br>
        <b>Class:</b> ${esc(s.cls)} &nbsp; <b>Section:</b> ${esc(s.sec)} &nbsp; <b>Roll:</b> ${esc(s.roll)}</p>
        ${table(['Subject', 'Full marks', 'Pass marks', 'Obtained', 'Grade', 'Point'], r.items.map(i => tr([esc(i.subject.name), i.subject.full, i.subject.pass,
          i.mark ?? '-', i.grade === 'F' ? '<span class="fail">F</span>' : i.grade, i.mark === null ? '-' : i.point.toFixed(2)])))}
        <p><b>Total:</b> ${r.total} / ${r.full}<br><b>GPA:</b> ${r.status === 'Incomplete' ? '-' : r.gpa.toFixed(2)} &nbsp; <b>Grade:</b> ${r.grade}<br>
        <b>Result:</b> ${statusText(r)} &nbsp; <b>Merit position:</b> ${r.position ?? '-'}</p>
        <div class="sign"><span>Class teacher</span><span>Head teacher</span></div></section>`;
    });
    return `<div class="noprint"><h2>Marksheets</h2><div class="bar">${picks}${studentPick}
      <button class="primary" data-act="print" ${sheets.length && sel.exam ? '' : 'disabled'}>Print</button></div></div>
      ${sel.exam ? sheets.join('') || '<p>No students in this class.</p>' : '<p>Create an exam first.</p>'}`;
  },
  backup() {
    return `<h2>Backup</h2><div class="bar"><button class="primary" data-act="export">Export backup</button>
      <label>Import a backup file<input type="file" id="file" accept=".json"></label></div>
      <p>Importing replaces all current data.</p><button data-act="sample">Load sample data</button>`;
  }
};

function render() {
  $('#main').innerHTML = pages[page]();
  document.querySelectorAll('nav button').forEach(b => b.classList.toggle('active', b.dataset.page === page));
}

// ---------- Saving forms ----------
function submitRecord(kind, f) {
  const list = kind + 's', id = editId || uid(), old = db[list].find(r => r.id === id);
  const same = (a, b) => a.toLowerCase() === b.toLowerCase();
  const others = db[list].filter(r => r.id !== id);
  if (Object.values(f).some(v => !v)) return message('Fill in every field.', true);
  let record = { id, ...f };
  let dropMarks = () => false; // marks made invalid by this edit

  if (kind === 'student') {
    record.sec = f.sec.toUpperCase();
    if (others.some(s => s.cls === record.cls && s.sec === record.sec && rollKey(s.roll) === rollKey(record.roll)))
      return message('That roll is already used in this class and section.', true);
    if (old && old.cls !== record.cls && Object.keys(db.marks).some(k => k.split('|')[1] === id)) {
      if (!confirm('Changing the class will delete this student’s marks. Continue?')) return;
      dropMarks = k => k[1] === id;
    }
  }
  if (kind === 'subject') {
    record.full = Number(f.full); record.pass = Number(f.pass);
    if (!(record.full > 0) || !(record.pass >= 0 && record.pass <= record.full))
      return message('Full marks must be above 0, and pass marks between 0 and full marks.', true);
    if (others.some(s => s.cls === record.cls && same(s.name, record.name))) return message('This class already has that subject.', true);
    const hasMarks = Object.entries(db.marks).filter(([k]) => k.split('|')[2] === id);
    if (hasMarks.some(([, v]) => v > record.full)) return message('Some saved marks are higher than the new full marks.', true);
    if (old && old.cls !== record.cls && hasMarks.length) return message('This subject has marks, so its class cannot change.', true);
  }
  if (kind === 'exam' && others.some(e => same(e.name, record.name))) return message('An exam with that name already exists.', true);

  save(d => {
    const i = d[list].findIndex(r => r.id === id);
    if (i < 0) d[list].push(record); else d[list][i] = record;
    for (const key of Object.keys(d.marks)) if (dropMarks(key.split('|'))) delete d.marks[key];
  }, `${kind[0].toUpperCase() + kind.slice(1)} ${old ? 'updated' : 'added'}.`);
}

function submitMarks() {
  const subject = db.subjects.find(s => s.id === sel.subject);
  const inputs = [...document.querySelectorAll('[data-student]')];
  let errors = 0;
  inputs.forEach(input => {
    const n = Number(input.value);
    const bad = input.validity.badInput || (input.value !== '' && !(n >= 0 && n <= subject.full));
    input.classList.toggle('bad', bad);
    if (bad) errors++;
  });
  if (errors) return message(`Nothing saved. Correct the highlighted marks (0 to ${subject.full}).`, true);
  save(d => inputs.forEach(input => {
    const key = markKey(sel.exam, input.dataset.student, subject.id);
    if (input.value === '') delete d.marks[key]; else d.marks[key] = Number(input.value);
  }), 'Marks saved.');
}

function remove(id) {
  const list = page; // 'students', 'subjects' or 'exams'
  const record = db[list].find(r => r.id === id);
  if (!confirm(`Delete “${record.name}” and all related marks?`)) return;
  save(d => {
    d[list] = d[list].filter(r => r.id !== id);
    for (const key of Object.keys(d.marks)) if (key.split('|').includes(id)) delete d.marks[key];
  }, 'Deleted.');
}

// ---------- Backup and sample data ----------
function exportData() {
  if (loadFailed) return message('Saved data is damaged and cannot be exported.', true);
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([JSON.stringify(db, null, 2)], { type: 'application/json' }));
  link.download = `results-backup-${new Date().toISOString().slice(0, 10)}.json`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  message('Backup downloaded.');
}

function importData(file) {
  const reader = new FileReader();
  reader.onload = () => {
    let data, error;
    try { data = JSON.parse(reader.result); error = validate(data); }
    catch (e) { error = 'The file is not valid JSON.'; }
    if (error) return message('Import failed. ' + error, true);
    if (!confirm(`Replace all current data with ${data.students.length} students from this file?`)) return;
    if (!replaceAll(data)) return message('Could not save the imported data.', true);
    render(); message('Backup imported.');
  };
  reader.onerror = () => message('Could not read the file.', true);
  reader.readAsText(file);
}

function sampleData() {
  if ((loadFailed || db.students.length || db.subjects.length || db.exams.length) &&
      !confirm('Sample data will replace all current data. Continue?')) return;
  const d = emptyData();
  d.exams = [{ id: 'e1', name: 'Half Yearly' }, { id: 'e2', name: 'Final' }];
  d.subjects = ['Bangla', 'English', 'Mathematics', 'Science'].map((name, i) => ({ id: 'su' + i, cls: '10', name, full: 100, pass: 33 }));
  d.students = ['Amina Rahman', 'Bikash Roy', 'Celine Gomes', 'Daud Karim', 'Esha Sultana', 'Farhan Ali', 'Gita Das', 'Hasan Mahmud']
    .map((name, i) => ({ id: 's' + i, name, roll: String(i % 4 + 1), reg: 'REG' + (1001 + i), cls: '10', sec: i < 4 ? 'A' : 'B' }));
  const base = [86, 72, 64, 55, 91, 44, 35, 78];
  d.exams.forEach((e, x) => d.students.forEach((s, i) => d.subjects.forEach((su, j) => {
    // Student 7 (Gita Das) fails Mathematics, to test the fail rule
    d.marks[markKey(e.id, s.id, su.id)] = i === 6 && j === 2 ? 25 : Math.min(100, base[i] + j * 2 + x * 3);
  })));
  if (!replaceAll(d)) return message('Could not save sample data.', true);
  render(); message('Sample data loaded.');
}

// ---------- Events ----------
const keepEdits = () => !dirty || confirm('Discard unsaved marks?');

document.querySelector('nav').addEventListener('click', e => {
  const next = e.target.dataset.page;
  if (!next || !keepEdits()) return;
  page = next; editId = null; dirty = false;
  message(''); render();
});
$('#main').addEventListener('click', e => {
  const { act, id } = e.target.dataset;
  if (act === 'edit') { editId = id; render(); window.scrollTo(0, 0); }
  if (act === 'cancel') { editId = null; render(); }
  if (act === 'delete') remove(id);
  if (act === 'print') window.print();
  if (act === 'export') exportData();
  if (act === 'sample') sampleData();
});
$('#main').addEventListener('submit', e => {
  e.preventDefault();
  const kind = e.target.dataset.form;
  if (kind === 'marks') return submitMarks();
  const f = {};
  new FormData(e.target).forEach((v, k) => f[k] = v.trim());
  submitRecord(kind, f);
});
$('#main').addEventListener('change', e => {
  const key = e.target.dataset.sel;
  if (key) {
    if (!keepEdits()) { e.target.value = sel[key]; return; }
    sel[key] = e.target.value; dirty = false;
    message(''); render();
  }
  if (e.target.id === 'file' && e.target.files[0]) {
    importData(e.target.files[0]);
    e.target.value = ''; // allow choosing the same file again
  }
});
$('#main').addEventListener('input', e => {
  if (e.target.dataset.student) dirty = true;
  if (e.target.id === 'search') { // redraw only the table to keep focus
    sel.q = e.target.value;
    $('#list').innerHTML = table(STUDENT_HEADS, studentRows(), 'No students found.');
  }
});
window.addEventListener('beforeunload', e => { if (dirty) { e.preventDefault(); e.returnValue = ''; } });

render();
if (loadFailed) message('Saved data could not be read. It has not been changed. Import a backup or load sample data.', true);