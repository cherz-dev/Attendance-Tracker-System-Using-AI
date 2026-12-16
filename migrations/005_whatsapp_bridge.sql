CREATE TABLE IF NOT EXISTS wa_bridge (id integer PRIMARY KEY CHECK(id=1), status text NOT NULL DEFAULT 'offline', qr text, account text, updated_at timestamptz NOT NULL DEFAULT now(), restart_requested boolean NOT NULL DEFAULT false);
INSERT INTO wa_bridge(id) VALUES(1) ON CONFLICT DO NOTHING;
CREATE TABLE IF NOT EXISTS wa_jobs (id bigserial PRIMARY KEY, phone text NOT NULL, message text NOT NULL, status text NOT NULL DEFAULT 'queued', created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(), error text);
