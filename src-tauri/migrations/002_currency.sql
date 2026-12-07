BEGIN IMMEDIATE;
UPDATE settings SET payload = json_set(payload, '$.currency', 'IRT')
WHERE json_type(payload, '$.currency') IS NULL;
UPDATE metadata SET schema_version = 2 WHERE id = 1;
PRAGMA user_version = 2;
COMMIT;
