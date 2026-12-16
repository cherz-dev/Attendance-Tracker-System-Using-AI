CREATE TABLE IF NOT EXISTS student_account_requests (
 id serial PRIMARY KEY, kind text NOT NULL CHECK(kind IN ('register','reset')),
 roll_no text NOT NULL, email text NOT NULL, password_hash text NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(), UNIQUE(kind,roll_no)
);