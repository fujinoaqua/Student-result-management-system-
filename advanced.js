// Extra features layered on top of ui.js
const SCHOOL_KEY = 'srms-school';
const getPref = k => { try { return localStorage.getItem(k) || ''; } catch (e) { return ''; } };
const setPref = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { message('Could not save setting.', true); } };

// Dashboard: subject analysis and grade distribution
const baseDashboard = pages.dashboard;
pages.dashboard = () => {
  const html = baseDashboard();
  const rows = classResults(db, sel.cls, sel.exam);
  const subjectRows = db.subjects.filter(s => s.cls === sel.cls).map(sub => {
    const items = rows.flatMap(r => r.items).filter(i => i.subject.id === sub.id && i.mark !== null);
    const n = items.length;
    return tr([esc(sub.name), n, n ? round2(items.reduce((a, i) => a + i.mark, 0) / n) : '-',
      n ? Math.max(...items.map(i => i.mark)) : '-',
      n ? Math.round(items.filter(i => i.grade !== 'F').length * 100 / n) + '%' : '-']);
  });
  const done = rows.filter(r => r.status !== 'Incomplete');
  const bars = SCALE.map(([, g]) => {
    const n = done.filter(r => r.grade === g).length;
    return `<div class="meter"><span>${g}</span><span><i style="width:${done.length ? n * 100 / done.length : 0}%"></i></span><span>${n}</span></div>`;
  }).join('');
  return `${html}<h3>Subject analysis</h3>${table(['Subject', 'Entries', 'Average', 'Highest', 'Pass rate'], subjectRows)}
    <h3>Grade distribution</h3>${bars}`;
};

// Results: CSV download and printable tabulation sheet
const baseResults = pages.results;
pages.results = () => `${baseResults()}<div class="bar"><button class="primary" data-act="csv">Download CSV (Excel)</button>
  <button data-act="print">Print result sheet</button></div>`;

// Marksheet: school name on every page
const baseMarksheet = pages.marksheet;
pages.marksheet = () => {
  const name = getPref(SCHOOL_KEY);
  const input = `<div class="bar"><label>School name<input id="school" maxlength="100" value="${esc(name)}"></label></div>`;
  const head = name ? `<h2>${esc(name)}</h2>` : '';
  return input + baseMarksheet().split('<section class="sheet">').join('<section class="sheet">' + head);
};

function exportCsv() {
  const rows = ranked(classResults(db, sel.cls, sel.exam).filter(r => !sel.sec || r.student.sec === sel.sec));
  if (!rows.length) return message('No results to download.', true);
  // Quote cells and neutralise spreadsheet formulas
  const cell = v => `"${String(v).replace(/^[=+\-@]/, "'$&").replace(/"/g, '""')}"`;
  const lines = [['Position', 'Roll', 'Name', 'Section', ...rows[0].items.map(i => i.subject.name), 'Total', 'GPA', 'Grade', 'Result']]
    .concat(rows.map(r => [r.position ?? '', r.student.roll, r.student.name, r.student.sec, ...r.items.map(i => i.mark ?? ''),
      r.total, r.status === 'Incomplete' ? '' : r.gpa.toFixed(2), r.status === 'Incomplete' ? '' : r.grade, r.status]));
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob(['\ufeff' + lines.map(l => l.map(cell).join(',')).join('\r\n')], { type: 'text/csv' }));
  link.download = 'results.csv';
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

$('#main').addEventListener('click', e => { if (e.target.dataset.act === 'csv') exportCsv(); });
$('#main').addEventListener('change', e => {
  if (e.target.id === 'school') { setPref(SCHOOL_KEY, e.target.value.trim()); render(); }
});
document.body.classList.toggle('dark', getPref('srms-theme') === 'dark');
$('#theme').addEventListener('click', () => {
  setPref('srms-theme', document.body.classList.toggle('dark') ? 'dark' : 'light');
});
render();