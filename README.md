# Student Result Management System (Result Register)

A lightweight, client-side **Student Result Management System** built with vanilla HTML, CSS, and JavaScript. All records, marks, backups, and preferences are stored locally in the browser using `localStorage`—no backend or build step required.

## Features

- **Dashboard:** Class/exam summary counts (students, subjects, passed, failed, incomplete), Top 5 merit list, subject-wise analysis (entries, average, highest, pass rate), and grade distribution meters.
- **Students Management:** Add, edit, delete, search (name, roll, registration no), and filter by class/section. Prevents duplicate rolls within the same class and section (normalizing leading zeros like `01` and `1`).
- **Subjects Management:** Configure class-wise subjects with full marks and pass marks, with validation against existing marks.
- **Exams Management:** Create, edit, and delete exams.
- **Marks Entry:** Enter or update marks per class, section, exam, and subject with range validation and unsaved-change warnings.
- **Results & CSV Export:** Class-wide merit ranking (ties share position on equal GPA and total marks), printable tabulation sheet trigger, and Excel-friendly CSV export (`results.csv` with UTF-8 BOM and formula-injection neutralization).
- **Printable Marksheets:** A4 print-ready marksheets with optional school name header, subject breakdown, GPA, merit position, and signature lines.
- **Backup & Sample Data:** Export JSON backups (`results-backup-YYYY-MM-DD.json`), validate and import backups, or load built-in sample data.
- **Dark / Light Theme:** Persisted in `localStorage`.

## Project Structure

```text
.
├── index.html     # App shell, navigation, and script load order
├── style.css      # Layout, theming (light/dark), tables, and print styles
├── storage.js     # localStorage layer, schema validation, safe commits
├── grading.js     # Grading scale, subject/GPA calculation, ranking
├── ui.js          # Pages, forms, CRUD handlers, backup & sample data
└── advanced.js    # Extensions on top of ui.js (analytics, CSV, school header, theme)
