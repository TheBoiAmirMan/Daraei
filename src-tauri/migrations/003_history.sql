BEGIN IMMEDIATE;
CREATE TABLE IF NOT EXISTS historical_records (
  id TEXT PRIMARY KEY NOT NULL,
  payload TEXT NOT NULL CHECK(json_valid(payload))
);
CREATE UNIQUE INDEX IF NOT EXISTS history_date ON historical_records(json_extract(payload, '$.date'));
CREATE UNIQUE INDEX IF NOT EXISTS history_period ON historical_records(json_extract(payload, '$.period'), json_extract(payload, '$.year'), COALESCE(json_extract(payload, '$.month'), 0));
UPDATE metadata SET schema_version = 3 WHERE id = 1;
PRAGMA user_version = 3;
COMMIT;
