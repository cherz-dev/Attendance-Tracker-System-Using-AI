CREATE TABLE IF NOT EXISTS attendance_passkeys (
 credential_id text PRIMARY KEY, user_id integer NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 public_key text NOT NULL, counter bigint NOT NULL DEFAULT 0, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS attendance_passkey_challenges (
 user_id integer PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
 challenge text NOT NULL, purpose text NOT NULL, expires_at timestamptz NOT NULL
);