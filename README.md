# Attendance Tracker System

Barcode attendance for class (IST late rules, roles, suspicious same-device scans).

## Deploy on Vercel

1. Import this GitHub repo on Vercel (Framework: **Next.js**).
2. Add env var:
   - `DATABASE_URL` = Neon connection string for your branch
3. In Neon SQL Editor, run `migrations/001_schema.sql`.
4. Deploy. Open the site → **Create account** (first user = admin).

## Features

- Login / signup (first account = admin)
- Add students (admin)
- Scan barcode or type roll (admin / teacher / rep)
- Present / Late / Absent by IST
- Same-device multi-roll → suspicious
- Absentee message outbox
- Class ranking + risk (<75%)
