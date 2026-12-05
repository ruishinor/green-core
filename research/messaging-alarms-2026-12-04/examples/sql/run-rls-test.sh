#!/usr/bin/env bash
# run-rls-test.sh — create a DISPOSABLE PostgreSQL 16 cluster in /tmp, apply the test stub and
# the proposed 007 migration, run rls-test.sql as gc_owner (fixtures) and gc_app (checks),
# run the retention function, then stop and delete the cluster.
# Never point this at a server that holds real data. Requires the postgresql-16 binaries.
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
BIN="${PG_BIN:-/usr/lib/postgresql/16/bin}"
PORT="${PG_PORT:-55432}"
DIR="$(mktemp -d /tmp/gc-rls-XXXXXX)"
RUN=()
if [ "$(id -u)" = "0" ]; then chown postgres "$DIR"; RUN=(su postgres -s /bin/bash -c); else RUN=(bash -c); fi
cleanup() { "${RUN[@]}" "$BIN/pg_ctl -D $DIR/data -m immediate stop >/dev/null 2>&1 || true"; rm -rf "$DIR"; }
trap cleanup EXIT
"${RUN[@]}" "$BIN/initdb -D $DIR/data -A trust -U postgres >/dev/null"
"${RUN[@]}" "$BIN/pg_ctl -D $DIR/data -o '-p $PORT -k $DIR -c listen_addresses=' -l $DIR/log -w start >/dev/null"
PSQL=(psql -X -q -h "$DIR" -p "$PORT" -v ON_ERROR_STOP=1)
"${PSQL[@]}" -U postgres -d postgres -c "create role gc_owner login" -c "create role gc_app login" -c "create database gc_rls owner gc_owner"
"${PSQL[@]}" -U gc_owner -d gc_rls -f "$HERE/000_stub_from_001_core.sql" >/dev/null
"${PSQL[@]}" -U gc_owner -d gc_rls -f "$HERE/007_group_alerts.sql" >/dev/null
"${PSQL[@]}" -U gc_owner -d gc_rls -f "$HERE/rls-test.sql"
"${PSQL[@]}" -U gc_app -d gc_rls -v part_b=1 -f "$HERE/rls-test.sql" 2>&1 | sed 's/^psql:[^ ]* NOTICE:  /  /'
echo "-- retention (gc_owner): purge alerts older than 0 seconds, expired check-ins"
"${PSQL[@]}" -U gc_owner -d gc_rls -At -c "select 'purged alerts=' || alerts || ' checkins=' || checkins from gc_purge_communications(interval '0 seconds');"
"${PSQL[@]}" -U gc_owner -d gc_rls -At -c "select 'remaining alerts=' || (select count(*) from group_alerts) || ' responses=' || (select count(*) from group_alert_responses) || ' recipients=' || (select count(*) from group_alert_recipients);"
echo "ALL RLS CHECKS PASSED"
