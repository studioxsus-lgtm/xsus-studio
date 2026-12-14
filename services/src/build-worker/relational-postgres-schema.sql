BEGIN;
CREATE TABLE IF NOT EXISTS xsus_relational_snapshots (
 owner_id uuid NOT NULL,
 project_id uuid NOT NULL,
 revision bigint NOT NULL DEFAULT 0 CHECK (revision BETWEEN 0 AND 9007199254740991),
 snapshot jsonb NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY (owner_id, project_id),
 CHECK (jsonb_typeof(snapshot) = 'object'),
 CHECK (snapshot ? 'revision' AND snapshot->'revision' = to_jsonb(revision)),
 CHECK (snapshot ? 'records' AND jsonb_typeof(snapshot->'records') = 'object'),
 CHECK (octet_length(snapshot::text) <= 4194304)
);
ALTER TABLE xsus_relational_snapshots ENABLE ROW LEVEL SECURITY;
ALTER TABLE xsus_relational_snapshots FORCE ROW LEVEL SECURITY;
REVOKE ALL ON xsus_relational_snapshots FROM PUBLIC;
-- No client policies: access requires a separately provisioned trusted backend role.
COMMIT;
