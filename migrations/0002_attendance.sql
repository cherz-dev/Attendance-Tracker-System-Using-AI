create table if not exists profiles (
  user_id text primary key,
  email text,
  name text,
  role text not null default 'student',
  roll_no text,
  created_at timestamptz not null default now()
);

create table if not exists students (
  id serial primary key,
  roll_no text not null unique,
  name text not null,
  course text not null default 'B.Sc Artificial Intelligence',
  parent_phone text,
  active boolean not null default true,
  created_by text not null,
  created_at timestamptz not null default now()
);

create table if not exists scans (
  id serial primary key,
  roll_no text not null,
  session text not null,
  status text not null,
  device_id text,
  suspicious boolean not null default false,
  note text,
  edited_by text,
  edit_reason text,
  day_key text not null,
  scanned_at timestamptz not null default now()
);

create index if not exists scans_day_idx on scans (day_key, roll_no);
create index if not exists scans_device_idx on scans (device_id, scanned_at);

create table if not exists outbox (
  id serial primary key,
  kind text not null,
  body text not null,
  day_key text not null,
  created_by text not null,
  created_at timestamptz not null default now()
);

create table if not exists audit_log (
  id serial primary key,
  actor text not null,
  action text not null,
  detail text not null,
  created_at timestamptz not null default now()
);
