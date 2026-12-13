// FlowDesk schema. Idempotent: safe to run on every boot or cold start.
// Kept as a JS module (not a .sql file) so serverless bundlers always include it.
export const SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS leads (
  id              SERIAL PRIMARY KEY,
  name            TEXT        NOT NULL,
  email           TEXT,
  phone           TEXT,
  company         TEXT,
  source          TEXT        NOT NULL DEFAULT 'Manual',
  value           NUMERIC(14, 2) NOT NULL DEFAULT 0,
  status          TEXT        NOT NULL DEFAULT 'new'
                  CHECK (status IN ('new', 'contacted', 'proposal', 'won', 'lost')),
  position        INTEGER     NOT NULL DEFAULT 0,
  last_contact_at TIMESTAMPTZ,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);


CREATE TABLE IF NOT EXISTS notes (
  id         SERIAL PRIMARY KEY,
  lead_id    INTEGER     NOT NULL REFERENCES leads (id) ON DELETE CASCADE,
  kind       TEXT        NOT NULL DEFAULT 'note'
             CHECK (kind IN ('note', 'reminder', 'event')),
  body       TEXT        NOT NULL,
  due_at     TIMESTAMPTZ,
  done       BOOLEAN     NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS notes_lead_idx ON notes (lead_id, created_at DESC);

CREATE TABLE IF NOT EXISTS webhook_events (
  id          SERIAL PRIMARY KEY,
  status      TEXT        NOT NULL CHECK (status IN ('accepted', 'rejected')),
  lead_id     INTEGER     REFERENCES leads (id) ON DELETE SET NULL,
  payload     JSONB,
  error       TEXT,
  ip          TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS webhook_events_created_idx ON webhook_events (created_at DESC);

CREATE TABLE IF NOT EXISTS users (
  id            SERIAL PRIMARY KEY,
  name          TEXT        NOT NULL,
  email         TEXT        NOT NULL UNIQUE,
  password_hash TEXT        NOT NULL,
  role          TEXT        NOT NULL DEFAULT 'member' CHECK (role IN ('owner', 'member')),
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Only a SHA-256 of the session token is stored, so a DB leak can't be replayed as cookies.
CREATE TABLE IF NOT EXISTS sessions (
  id          SERIAL PRIMARY KEY,
  token_hash  TEXT        NOT NULL UNIQUE,
  user_id     INTEGER     NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  expires_at  TIMESTAMPTZ NOT NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS sessions_user_idx ON sessions (user_id);

-- Realtime feed for deployments without WebSockets (e.g. Vercel). Rows are short-lived.
CREATE TABLE IF NOT EXISTS events (
  id         BIGSERIAL PRIMARY KEY,
  type       TEXT        NOT NULL,
  payload    JSONB       NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS events_created_idx ON events (created_at);

-- ---- v3: multi-workspace accounts, onboarding survey, platform admin ---------

CREATE TABLE IF NOT EXISTS workspaces (
  id          SERIAL PRIMARY KEY,
  name        TEXT        NOT NULL,
  -- Identifies the workspace on POST /api/webhooks/lead. gen_random_uuid() is CSPRNG-backed.
  webhook_key TEXT        NOT NULL UNIQUE
              DEFAULT replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', ''),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE users          ADD COLUMN IF NOT EXISTS workspace_id  INTEGER REFERENCES workspaces (id) ON DELETE CASCADE;
ALTER TABLE users          ADD COLUMN IF NOT EXISTS phone         TEXT;
ALTER TABLE users          ADD COLUMN IF NOT EXISTS job_title     TEXT;
ALTER TABLE users          ADD COLUMN IF NOT EXISTS is_admin      BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE users          ADD COLUMN IF NOT EXISTS banned_at     TIMESTAMPTZ;
ALTER TABLE users          ADD COLUMN IF NOT EXISTS ban_reason    TEXT;
ALTER TABLE users          ADD COLUMN IF NOT EXISTS last_login_at TIMESTAMPTZ;
ALTER TABLE leads          ADD COLUMN IF NOT EXISTS workspace_id  INTEGER REFERENCES workspaces (id) ON DELETE CASCADE;
-- Nullable: a request with an unknown key has no workspace.
ALTER TABLE webhook_events ADD COLUMN IF NOT EXISTS workspace_id  INTEGER REFERENCES workspaces (id) ON DELETE CASCADE;
ALTER TABLE events         ADD COLUMN IF NOT EXISTS workspace_id  INTEGER REFERENCES workspaces (id) ON DELETE CASCADE;

DO $$
DECLARE ws INTEGER;
BEGIN
  -- Data from the single-workspace era moves into one workspace.
  IF EXISTS (SELECT 1 FROM users WHERE workspace_id IS NULL)
     OR EXISTS (SELECT 1 FROM leads WHERE workspace_id IS NULL) THEN
    INSERT INTO workspaces (name) VALUES ('Mi espacio') RETURNING id INTO ws;
    UPDATE users SET workspace_id = ws WHERE workspace_id IS NULL;
    UPDATE leads SET workspace_id = ws WHERE workspace_id IS NULL;
    UPDATE webhook_events SET workspace_id = ws WHERE workspace_id IS NULL;
  END IF;
  DELETE FROM events WHERE workspace_id IS NULL;

  -- Someone must be able to open the admin panel: promote the oldest account.
  IF NOT EXISTS (SELECT 1 FROM users WHERE is_admin) THEN
    UPDATE users SET is_admin = true WHERE id = (SELECT min(id) FROM users);
  END IF;

  -- Tighten constraints once (skipped afterwards to avoid a table lock on every boot).
  IF EXISTS (SELECT 1 FROM information_schema.columns
              WHERE table_name = 'leads' AND column_name = 'workspace_id' AND is_nullable = 'YES') THEN
    ALTER TABLE leads ALTER COLUMN workspace_id SET NOT NULL;
    ALTER TABLE users ALTER COLUMN workspace_id SET NOT NULL;
    ALTER TABLE events ALTER COLUMN workspace_id SET NOT NULL;
  END IF;
END $$;

DROP INDEX IF EXISTS leads_status_position_idx;
CREATE INDEX IF NOT EXISTS leads_ws_status_position_idx ON leads (workspace_id, status, position);
CREATE INDEX IF NOT EXISTS users_workspace_idx ON users (workspace_id);
CREATE INDEX IF NOT EXISTS events_ws_idx ON events (workspace_id, id);
CREATE INDEX IF NOT EXISTS webhook_events_ws_idx ON webhook_events (workspace_id, created_at DESC);

CREATE TABLE IF NOT EXISTS survey_responses (
  user_id           INTEGER     PRIMARY KEY REFERENCES users (id) ON DELETE CASCADE,
  heard_from        TEXT        NOT NULL,
  heard_from_detail TEXT,
  company_size      TEXT        NOT NULL,
  company_about     TEXT        NOT NULL,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Who did what in the admin panel. Emails are copied so entries survive deletions.
CREATE TABLE IF NOT EXISTS admin_actions (
  id             SERIAL PRIMARY KEY,
  admin_id       INTEGER     REFERENCES users (id) ON DELETE SET NULL,
  admin_email    TEXT,
  target_user_id INTEGER     REFERENCES users (id) ON DELETE SET NULL,
  target_email   TEXT,
  action         TEXT        NOT NULL,
  details        JSONB,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS admin_actions_target_idx ON admin_actions (target_user_id, created_at DESC);

-- ---- v4: email verification, password reset, WhatsApp, embeddable form -------

-- Accounts that existed before verification shipped are trusted (the default fills them in
-- once); new rows start unverified because the default is dropped right after.
ALTER TABLE users ADD COLUMN IF NOT EXISTS email_verified_at TIMESTAMPTZ DEFAULT now();
ALTER TABLE users ALTER COLUMN email_verified_at DROP DEFAULT;

CREATE TABLE IF NOT EXISTS email_tokens (
  id          SERIAL PRIMARY KEY,
  user_id     INTEGER     NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  purpose     TEXT        NOT NULL CHECK (purpose IN ('verify', 'reset')),
  token_hash  TEXT        NOT NULL UNIQUE,
  expires_at  TIMESTAMPTZ NOT NULL,
  used_at     TIMESTAMPTZ,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS email_tokens_user_idx ON email_tokens (user_id, purpose);

ALTER TABLE workspaces ADD COLUMN IF NOT EXISTS country_code TEXT NOT NULL DEFAULT '56';
ALTER TABLE workspaces ADD COLUMN IF NOT EXISTS whatsapp_template TEXT NOT NULL
  DEFAULT 'Hola {nombre}, te escribo de {empresa}. ¿Tienes unos minutos para conversar?';
-- Public key for the embeddable form; separate from the webhook key so publishing it on a
-- website only allows form submissions.
ALTER TABLE workspaces ADD COLUMN IF NOT EXISTS form_key TEXT
  DEFAULT replace(gen_random_uuid()::text, '-', '');
ALTER TABLE workspaces ADD COLUMN IF NOT EXISTS form_settings JSONB NOT NULL DEFAULT '{}'::jsonb;
CREATE UNIQUE INDEX IF NOT EXISTS workspaces_form_key_idx ON workspaces (form_key);

-- ---- v5: welcome video ---------------------------------------------------------

-- Same trick as email_verified_at: accounts that existed before the welcome video count as
-- having seen it; new rows start NULL so the app shows it once after sign-up.
ALTER TABLE users ADD COLUMN IF NOT EXISTS welcome_seen_at TIMESTAMPTZ DEFAULT now();
ALTER TABLE users ALTER COLUMN welcome_seen_at DROP DEFAULT;

-- ---- v6: single sign-on from ZERO accounts -------------------------------------

-- Each ZERO ticket works once; rows are pruned after they expire.
CREATE TABLE IF NOT EXISTS zero_sso_nonces (
  nonce       TEXT        PRIMARY KEY,
  expires_at  TIMESTAMPTZ NOT NULL
);

-- ---- v7: paid plans sold through ZERO accounts --------------------------------

-- zerosolutions.cl sells the plans (Flow payments) and tells FlowDesk the tier and its end date.
-- Past the end date the workspace is back on 'free'; plan_expires_at NULL means granted by hand.
ALTER TABLE workspaces ADD COLUMN IF NOT EXISTS plan TEXT NOT NULL DEFAULT 'free';
ALTER TABLE workspaces ADD COLUMN IF NOT EXISTS plan_expires_at TIMESTAMPTZ;
DO $$ BEGIN
  ALTER TABLE workspaces ADD CONSTRAINT workspaces_plan_check CHECK (plan IN ('free', 'pro', 'max'));
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- ---- v8: online stores built with ZERO send their sales -------------------------

-- A store connects with the owner's approval (one-time code + PKCE-style secret) and gets an API key;
-- only its SHA-256 is stored. Each sale becomes a lead carrying the store's order id.
CREATE TABLE IF NOT EXISTS store_connections (
  id            SERIAL      PRIMARY KEY,
  workspace_id  INTEGER     NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  name          TEXT        NOT NULL,
  origin        TEXT        NOT NULL DEFAULT '',
  key_hash      TEXT        NOT NULL UNIQUE,
  key_hint      TEXT        NOT NULL DEFAULT '',
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  last_used_at  TIMESTAMPTZ,
  revoked_at    TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS store_connections_ws_idx ON store_connections (workspace_id);

CREATE TABLE IF NOT EXISTS store_codes (
  id            SERIAL      PRIMARY KEY,
  code_hash     TEXT        NOT NULL UNIQUE,
  workspace_id  INTEGER     NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  name          TEXT        NOT NULL,
  origin        TEXT        NOT NULL DEFAULT '',
  challenge     TEXT        NOT NULL,
  expires_at    TIMESTAMPTZ NOT NULL,
  used_at       TIMESTAMPTZ
);

ALTER TABLE leads ADD COLUMN IF NOT EXISTS external_ref TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS leads_external_ref_idx ON leads (workspace_id, external_ref)
  WHERE external_ref IS NOT NULL;
`;
