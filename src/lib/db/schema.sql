-- PRAMAAN & Agnipariksha PostgreSQL Schema (Render PostgreSQL)
-- Idempotent migration script.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS organisers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text UNIQUE NOT NULL,
  name text NOT NULL,
  password_hash text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organiser_id uuid NOT NULL REFERENCES organisers(id) ON DELETE CASCADE,
  name text NOT NULL,
  prompt text NOT NULL,
  theme_config jsonb NOT NULL DEFAULT '{}'::jsonb,
  logo_url text,
  hashtag text,
  social_handles text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS cards (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id uuid NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'flagged', 'valid', 'expired', 'revoked')),
  language_code text NOT NULL,
  full_name_en text NOT NULL,
  full_name_native text NOT NULL,
  fields jsonb NOT NULL DEFAULT '{}'::jsonb,
  voice_clip_url text,
  cloned_voice_id text,
  prism_confidence double precision,
  flag_reasons jsonb NOT NULL DEFAULT '[]'::jsonb,
  approved_by uuid REFERENCES organisers(id) ON DELETE SET NULL,
  approved_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS agnipariksha_volunteers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  display_name text NOT NULL,
  native_language text NOT NULL,
  consent_publish_name boolean NOT NULL DEFAULT false,
  consent_publish_audio boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS agnipariksha_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  volunteer_id uuid NOT NULL REFERENCES agnipariksha_volunteers(id) ON DELETE CASCADE,
  item_type text NOT NULL
    CHECK (item_type IN ('own_name', 'surname', 'parent_name', 'hometown', 'college', 'address')),
  expected_en text NOT NULL,
  expected_native text NOT NULL,
  audio_url text,
  doc_image_url text
);

CREATE TABLE IF NOT EXISTS agnipariksha_results (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  item_id uuid NOT NULL REFERENCES agnipariksha_items(id) ON DELETE CASCADE,
  step text NOT NULL CHECK (step IN ('hear', 'read', 'write', 'say')),
  model_output text NOT NULL,
  auto_passed boolean NOT NULL,
  owner_passed boolean,
  suggested_respelling text,
  respelling_accepted boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS pronunciation_fixes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  original_name text NOT NULL,
  language_code text NOT NULL,
  accepted_respelling text NOT NULL,
  source_result_id uuid REFERENCES agnipariksha_results(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Added after the first release: CREATE TABLE IF NOT EXISTS skips new columns.
-- Clips live in Postgres because the project has no file storage.
ALTER TABLE agnipariksha_items ADD COLUMN IF NOT EXISTS audio_data bytea;
ALTER TABLE agnipariksha_items ADD COLUMN IF NOT EXISTS audio_mime text;
ALTER TABLE agnipariksha_results ADD COLUMN IF NOT EXISTS audio_data bytea;
ALTER TABLE agnipariksha_results ADD COLUMN IF NOT EXISTS audio_mime text;
ALTER TABLE agnipariksha_results ADD COLUMN IF NOT EXISTS round_trip_output text;

CREATE INDEX IF NOT EXISTS idx_cards_event_status ON cards (event_id, status);
CREATE INDEX IF NOT EXISTS idx_events_organiser ON events (organiser_id);
CREATE INDEX IF NOT EXISTS idx_agnipariksha_items_volunteer ON agnipariksha_items (volunteer_id);
-- One result per item and step, so a rerun can never count an item twice.
CREATE UNIQUE INDEX IF NOT EXISTS uq_agnipariksha_results_item_step ON agnipariksha_results (item_id, step);
DROP INDEX IF EXISTS idx_agnipariksha_results_item_step;
CREATE INDEX IF NOT EXISTS idx_pronunciation_fixes_lookup ON pronunciation_fixes (lower(original_name), language_code);

-- Naam Yatra answers. Counts only: the name and its spellings are never stored.
CREATE TABLE IF NOT EXISTS yatra_answers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  spellings integer NOT NULL CHECK (spellings BETWEEN 1 AND 7),
  own_spellings integer NOT NULL CHECK (own_spellings BETWEEN 1 AND spellings),
  changed_at text[] NOT NULL DEFAULT '{}',
  broke_at text,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- People who made a badge and want to find it again. Separate from organisers.
CREATE TABLE IF NOT EXISTS participants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text UNIQUE NOT NULL,
  name text NOT NULL,
  password_hash text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Empty until the holder saves the badge to an account.
ALTER TABLE cards ADD COLUMN IF NOT EXISTS participant_id uuid REFERENCES participants(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS idx_cards_participant ON cards (participant_id);
