# Project notes (semester)

## Concept
Student ID barcode → roll number → database lookup → Present / Late / Absent by IST class times.
Two scans per day: morning and after break. Same-device multi-roll detection. Role-based dashboards.
WhatsApp-style messages stored in outbox.

## Core files
- src/lib/attendance.functions.ts — all server logic
- src/routes/scan.tsx — camera + typed roll
- src/routes/index.tsx — today board + outbox
- src/routes/people.tsx — students + roles
- src/routes/mine.tsx — ranking / risk
- migrations/0002_attendance.sql — schema

## Auth / DB
This export is the app feature code. Platform helpers (`@/lib/auth/*`, `@/lib/db`) come from the
Grok App Builder template. Outside that environment, wire these server functions to your own
auth and Postgres.

## Class times (IST)
8:30 present cut-off · 9:30 morning absent · 11:25 after-break window · 11:40 after-break absent
