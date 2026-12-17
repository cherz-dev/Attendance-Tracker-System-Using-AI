CREATE TABLE IF NOT EXISTS automation_settings (id integer primary key check(id=1), config jsonb not null default '{}');
INSERT INTO automation_settings(id) VALUES(1) ON CONFLICT DO NOTHING;
CREATE TABLE IF NOT EXISTS college_holidays(day_key text primary key, reason text not null);
CREATE TABLE IF NOT EXISTS automation_events(event_key text primary key, body text not null, created_at timestamptz default now(), delivered_at timestamptz);
CREATE TABLE IF NOT EXISTS period_verifications(day_key text not null, period integer not null, roll_no text not null, status text not null check(status in ('present','absent','late','leave','od')), verified_by text not null, verified_at timestamptz default now(), primary key(day_key,period,roll_no));
CREATE TABLE IF NOT EXISTS attendance_audit(id bigserial primary key, actor text not null, action text not null, detail jsonb not null, created_at timestamptz default now());
CREATE TABLE IF NOT EXISTS leave_requests(id bigserial primary key, roll_no text not null, kind text not null check(kind in ('leave','od')), start_day date not null, end_day date not null, reason text not null, status text not null default 'pending' check(status in ('pending','approved','rejected')), decided_by text, check(end_day>=start_day));
CREATE TABLE IF NOT EXISTS telegram_retry(id bigserial primary key, event text not null, detail text not null, attempts integer not null default 0, next_attempt timestamptz not null default now(), delivered_at timestamptz);
CREATE TABLE IF NOT EXISTS authorized_kiosks(device_id text primary key, label text not null, created_at timestamptz default now());
