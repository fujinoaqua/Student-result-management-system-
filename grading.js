// [minimum percentage, grade, grade point]
const SCALE = [[95,'A+',5], [90,'A',4], [80,'A-',3.5], [75,'B',3], [70,'C',2], [65,'D',1], [60,'F',0]];

// A subject is failed if below its pass mark OR below 33%
function gradeSubject(mark, subject) {
  const pct = mark * 100 / subject.full;
  const [, grade, point] = SCALE.find(row => pct >= row[0]);
  return mark < subject.pass || grade === 'F' ? { grade: 'F', point: 0 } : { grade, point };
}

const round2 = n => Math.round(n * 100) / 100;

// Results for every student of one class in one exam, with merit positions
function classResults(data, cls, examId) {
  const subjects = data.subjects.filter(s => s.cls === cls);
  const rows = data.students.filter(s => s.cls === cls).map(student => {
    const items = subjects.map(subject => {
      const mark = data.marks[markKey(examId, student.id, subject.id)];
      return mark === undefined
        ? { subject, mark: null, grade: '-', point: 0 }
        : { subject, mark, ...gradeSubject(mark, subject) };
    });
    const complete = items.length > 0 && items.every(i => i.mark !== null);
    const status = !complete ? 'Incomplete' : items.some(i => i.grade === 'F') ? 'Fail' : 'Pass';
    const total = round2(items.reduce((sum, i) => sum + (i.mark || 0), 0));
    const full = subjects.reduce((sum, s) => sum + s.full, 0);
    const gpa = status === 'Pass' ? round2(items.reduce((sum, i) => sum + i.point, 0) / items.length) : 0;
    // Final letter grade follows the GPA
    const grade = status === 'Pass' ? SCALE.find(row => gpa >= row[2])[1] : status === 'Fail' ? 'F' : '-';
    return { student, items, status, total, full, gpa, grade, position: null };
  });

  // Rank passed students by GPA, then total; exact ties share a position
  const passed = rows.filter(r => r.status === 'Pass').sort((a, b) => b.gpa - a.gpa || b.total - a.total);
  passed.forEach((r, i) => {
    const prev = passed[i - 1];
    r.position = prev && prev.gpa === r.gpa && prev.total === r.total ? prev.position : i + 1;
  });
  return rows;
}
