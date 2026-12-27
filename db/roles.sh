#!/bin/sh
# Creates the least-privilege roles and keeps their passwords in sync. Safe to run repeatedly.
set -eu
: "${OWNER_PASSWORD:?}" "${APP_PASSWORD:?}"

psql -v ON_ERROR_STOP=1 -q <<'SQL'
\getenv owner_password OWNER_PASSWORD
\getenv app_password APP_PASSWORD

SELECT 'CREATE ROLE chiaro_owner LOGIN'
WHERE NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'chiaro_owner') \gexec
SELECT 'CREATE ROLE chiaro_app LOGIN'
WHERE NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'chiaro_app') \gexec

ALTER ROLE chiaro_owner PASSWORD :'owner_password';
ALTER ROLE chiaro_app PASSWORD :'app_password';

-- Owner creates tables; the API may only read and write rows.
GRANT USAGE, CREATE ON SCHEMA public TO chiaro_owner;
GRANT USAGE ON SCHEMA public TO chiaro_app;
ALTER DEFAULT PRIVILEGES FOR ROLE chiaro_owner IN SCHEMA public
  GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO chiaro_app;
ALTER DEFAULT PRIVILEGES FOR ROLE chiaro_owner IN SCHEMA public
  GRANT USAGE ON SEQUENCES TO chiaro_app;
SQL
