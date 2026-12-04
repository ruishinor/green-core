\set ON_ERROR_STOP on
-- Run in a disposable database named gc_teaching with a lab administrator.
-- Synthetic fixtures, SELECT policies and privilege checks only.
BEGIN;

DO $$
BEGIN
  IF current_database() <> 'gc_teaching' THEN
    RAISE EXCEPTION 'Use the disposable database gc_teaching';
  END IF;
END
$$;

CREATE ROLE gc_teach_reader NOLOGIN NOSUPERUSER NOBYPASSRLS;
CREATE SCHEMA gc_teach;

CREATE TABLE gc_teach.membership (
  workspace text NOT NULL,
  account text NOT NULL,
  generation integer NOT NULL CHECK (generation > 0),
  active boolean NOT NULL,
  PRIMARY KEY (workspace, account)
);

CREATE TABLE gc_teach.communication (
  workspace text NOT NULL,
  mode text NOT NULL CHECK (mode IN ('live', 'exercise')),
  record text NOT NULL,
  creator text NOT NULL,
  kind text NOT NULL CHECK (kind IN ('message', 'help', 'check', 'plan')),
  body text NOT NULL,
  PRIMARY KEY (workspace, mode, record)
);

CREATE TABLE gc_teach.audience (
  workspace text NOT NULL,
  mode text NOT NULL,
  record text NOT NULL,
  account text NOT NULL,
  generation integer NOT NULL CHECK (generation > 0),
  PRIMARY KEY (workspace, mode, record, account),
  FOREIGN KEY (workspace, mode, record) REFERENCES gc_teach.communication,
  FOREIGN KEY (workspace, account) REFERENCES gc_teach.membership
);

INSERT INTO gc_teach.membership VALUES
  ('tur', 'ada', 1, true), ('tur', 'bo', 1, true),
  ('tur', 'liv', 1, true), ('tur', 'kim', 1, true),
  ('annet', 'eli', 1, true);

INSERT INTO gc_teach.communication VALUES
  ('tur', 'exercise', 'same-id', 'ada', 'check', 'Synthetic check'),
  ('tur', 'exercise', 'other-id', 'ada', 'help', 'Synthetic help request'),
  ('tur', 'live', 'same-id', 'ada', 'message', 'Synthetic different mode'),
  ('annet', 'exercise', 'same-id', 'eli', 'message', 'Synthetic other workspace');

INSERT INTO gc_teach.audience VALUES
  ('tur', 'exercise', 'same-id', 'ada', 1),
  ('tur', 'exercise', 'same-id', 'bo', 1),
  ('tur', 'exercise', 'other-id', 'ada', 1),
  ('tur', 'exercise', 'other-id', 'liv', 1),
  ('tur', 'live', 'same-id', 'ada', 1),
  ('tur', 'live', 'same-id', 'liv', 1),
  ('annet', 'exercise', 'same-id', 'eli', 1);

REVOKE ALL ON SCHEMA gc_teach FROM PUBLIC;
REVOKE ALL ON ALL TABLES IN SCHEMA gc_teach FROM PUBLIC;
GRANT USAGE ON SCHEMA gc_teach TO gc_teach_reader;
GRANT SELECT ON ALL TABLES IN SCHEMA gc_teach TO gc_teach_reader;

ALTER TABLE gc_teach.membership ENABLE ROW LEVEL SECURITY;
ALTER TABLE gc_teach.audience ENABLE ROW LEVEL SECURITY;
ALTER TABLE gc_teach.communication ENABLE ROW LEVEL SECURITY;
ALTER TABLE gc_teach.membership FORCE ROW LEVEL SECURITY;
ALTER TABLE gc_teach.audience FORCE ROW LEVEL SECURITY;
ALTER TABLE gc_teach.communication FORCE ROW LEVEL SECURITY;

CREATE POLICY own_membership ON gc_teach.membership FOR SELECT TO gc_teach_reader
USING (account = nullif(current_setting('gc_teach.actor', true), '') AND active
       AND workspace = nullif(current_setting('gc_teach.workspace', true), ''));

CREATE POLICY own_current_audience ON gc_teach.audience FOR SELECT TO gc_teach_reader
USING (
  account = nullif(current_setting('gc_teach.actor', true), '')
  AND mode = nullif(current_setting('gc_teach.mode', true), '')
  AND EXISTS (
    SELECT 1 FROM gc_teach.membership AS m
    WHERE m.workspace = audience.workspace AND m.account = audience.account
      AND m.generation = audience.generation AND m.active
  )
);

CREATE POLICY addressed_read ON gc_teach.communication FOR SELECT TO gc_teach_reader
USING (
  EXISTS (
    SELECT 1 FROM gc_teach.audience AS a
    WHERE a.workspace = communication.workspace AND a.mode = communication.mode
      AND a.record = communication.record
  )
);

-- The lab administrator seeds and changes fixtures. The restricted role
-- below performs application-facing reads and the DML denial check.
SET LOCAL ROLE gc_teach_reader;
SELECT set_config('gc_teach.actor', 'bo', true);
SELECT set_config('gc_teach.workspace', 'tur', true);
SELECT set_config('gc_teach.mode', 'exercise', true);
DO $$
BEGIN
  IF (SELECT count(*) FROM gc_teach.communication) <> 1 OR
     NOT EXISTS (SELECT 1 FROM gc_teach.communication
                 WHERE record = 'same-id' AND body = 'Synthetic check') THEN
    RAISE EXCEPTION 'Bo did not receive exactly his addressed record';
  END IF;
  IF (SELECT count(*) FROM gc_teach.audience) <> 1 OR
     EXISTS (SELECT 1 FROM gc_teach.audience WHERE account <> 'bo') THEN
    RAISE EXCEPTION 'Audience rows leaked';
  END IF;
  BEGIN
    UPDATE gc_teach.communication SET body = 'Unapproved write';
    RAISE EXCEPTION 'Reader unexpectedly has write access';
  EXCEPTION WHEN insufficient_privilege THEN
    NULL;
  END;
END
$$;

SELECT set_config('gc_teach.actor', 'kim', true);
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM gc_teach.communication) THEN
    RAISE EXCEPTION 'Unaddressed workspace member has access';
  END IF;
END
$$;

SELECT set_config('gc_teach.actor', 'liv', true);
SELECT set_config('gc_teach.mode', 'live', true);
DO $$
BEGIN
  IF (SELECT count(*) FROM gc_teach.communication) <> 1 OR
     EXISTS (SELECT 1 FROM gc_teach.communication WHERE mode <> 'live') THEN
    RAISE EXCEPTION 'Modes were not isolated';
  END IF;
END
$$;

SELECT set_config('gc_teach.actor', 'eli', true);
SELECT set_config('gc_teach.mode', 'exercise', true);
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM gc_teach.communication) THEN
    RAISE EXCEPTION 'Other workspace gained access via matching record ID';
  END IF;
END
$$;

RESET ROLE;
UPDATE gc_teach.membership SET generation = 2 WHERE workspace = 'tur' AND account = 'bo';
SET LOCAL ROLE gc_teach_reader;
SELECT set_config('gc_teach.actor', 'bo', true);
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM gc_teach.communication) THEN
    RAISE EXCEPTION 'Rejoined membership can read previous generation';
  END IF;
END
$$;

SELECT set_config('gc_teach.actor', 'ada', true);
DO $$
BEGIN
  IF (SELECT count(*) FROM gc_teach.communication) <> 2 THEN
    RAISE EXCEPTION 'Sender did not see both of her addressed records';
  END IF;
END
$$;

SELECT set_config('gc_teach.actor', '', true);
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM gc_teach.communication) THEN
    RAISE EXCEPTION 'Missing actor context failed open';
  END IF;
END
$$;

RESET ROLE;
ROLLBACK;
\echo RLS teaching cases passed, fixtures rolled back.
