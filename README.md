# Attendance Tracker System Using AI

College class attendance using the barcode on the student ID card.

The barcode stores the roll number only. A scan reads that roll number, looks up the student, and marks Present, Late, or Absent using India time.

## Roles

- First account is admin.
- Later accounts start as student.
- Admin can set teacher, class rep, or student, and link a login to a roll number.

## Rules (IST)

- On or before 8:30: Present
- After 8:30: Late
- No morning scan by 9:30: Absent
- After-break scan from 11:25
- No second scan by 11:40: After-break absent
- Same browser scanning two different rolls within 15 minutes: Suspicious

## Pages

- Board: today's class, corrections, message outbox
- Scan: camera or typed roll number
- People: student list and role changes
- My record: percentage, ranking, risk, 3-day gap
