#!/bin/sh
set -e
cd "$(dirname "$0")/.."
run() { su postgres -c "psql -q -v ON_ERROR_STOP=1 -d havtest" ; }
su postgres -c "dropdb --if-exists havtest && createdb havtest"
run < tests/shim.sql
for f in migrations/*.sql; do echo "-- $f"; run < "$f"; done
