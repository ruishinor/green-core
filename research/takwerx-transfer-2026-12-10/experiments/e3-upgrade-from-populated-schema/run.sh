#!/usr/bin/env bash
# E3: prototype of an "upgrade from a populated earlier schema" test for Green Core's server
# migrations (pattern observed in cloudtak-dispatcher-plugin .github/ci/tests/upgrade-db*.test.mjs).
# Disposable local cluster on loopback only; synthetic data; nothing from a real system.
# Usage: run.sh <green-core-checkout> <scratch-dir>
set -euo pipefail
GC="$1"; WORK="$2"; PORT=55439; BIN=/usr/lib/postgresql/16/bin; MIG="$GC/reference-slice/apps/server/migrations"
rm -rf "$WORK/pg"; mkdir -p "$WORK/pg"; chown postgres "$WORK/pg"
su postgres -c "$BIN/initdb -D $WORK/pg/data -A trust -U postgres >/dev/null"
su postgres -c "$BIN/pg_ctl -D $WORK/pg/data -o '-p $PORT -k $WORK/pg -c listen_addresses=127.0.0.1' -l $WORK/pg/log -w start >/dev/null"
trap 'su postgres -c "$BIN/pg_ctl -D $WORK/pg/data -m fast stop >/dev/null"' EXIT
P="psql -X -q -h 127.0.0.1 -p $PORT -v ON_ERROR_STOP=1"
$P -U postgres -v dbname=gc_upgrade -f "$GC/reference-slice/scripts/dev-db-setup.sql" >/dev/null
OWN="$P -U gc_owner -d gc_upgrade"
apply() { # same rule as migrate.ts: one file per transaction, ledger row with sha256
  local f="$MIG/$1"; local sha; sha=$(sha256sum "$f" | cut -d' ' -f1)
  $OWN -1 -f "$f" -c "insert into schema_migrations(name, sha256) values ('$1','$sha')" >/dev/null; }
$OWN -c "create table if not exists schema_migrations (name text primary key, sha256 text not null, applied_at timestamptz not null default now())"
# Minimal stand-in for the Better Auth tables that exist on any upgraded server (ASSUMPTION: only the
# columns the migrations' functions read are modelled; the real tables come from better-auth).
$OWN -c 'create table "user"(id text primary key, email text not null, name text not null default $$$$);
         create table "session"(id text primary key, "userId" text not null);
         create table "account"(id text primary key, "userId" text not null);
         grant select, insert, update, delete on "user", "session", "account" to gc_app;'
t0=$(date +%s%N)
for f in 001_core.sql 002_membership_conflict_rls.sql 003_field_replicas.sql 004_member_management.sql 005_invitation_identity.sql \
         006_membership_audit.sql 007_communication.sql 008_group_membership.sql 009_account_deletion.sql 010_ownership_and_deletion.sql; do apply "$f"; done
# Populate at schema 010 the way 010-era code wrote rows (synthetic identities).
$OWN <<'SQL' >/dev/null
insert into "user"(id,email,name) values ('u-owner','owner@example.invalid','Eier'),('u-coord','coord@example.invalid','Koordinator');
insert into workspaces(id,name,kind,created_by) values ('11111111-1111-4111-8111-111111111111','Vaktlag','shared','u-owner');
insert into memberships(workspace_id,user_id,role,added_by) values
 ('11111111-1111-4111-8111-111111111111','u-owner','owner','u-owner'),('11111111-1111-4111-8111-111111111111','u-coord','coordinator','u-owner');
insert into ownership_offers(workspace_id,from_user,to_user) values ('11111111-1111-4111-8111-111111111111','u-owner','u-coord');
SQL
apply 011_bound_answers.sql
apply 012_bound_withdrawal.sql
t1=$(date +%s%N)
APP="$OWN -A -t"
offer=$($APP -c "select id from ownership_offers")
as_owner() { $APP -c "set app.user_id='u-owner'; $1" | tail -1; }
echo "{"
echo "  \"postgres\": \"$($APP -c 'show server_version')\", \"postgis\": \"$($APP -c 'select postgis_lib_version()')\","
echo "  \"ledger\": $($APP -c "select json_agg(name order by name) from schema_migrations"),"
echo "  \"offer_created_at_010_has_id_after_011\": $( [ -n "$offer" ] && echo true || echo false ),"
echo "  \"old_signature_removed\": $($APP -c "select case when count(*)=0 then 'true' else 'false' end from pg_proc where proname='gc_withdraw_ownership' and pronargs=1"),"
echo "  \"withdraw_with_wrong_offer\": \"$(as_owner "select gc_withdraw_ownership('11111111-1111-4111-8111-111111111111','00000000-0000-4000-8000-000000000000')")\","
echo "  \"withdraw_with_upgraded_offer_id\": \"$(as_owner "select gc_withdraw_ownership('11111111-1111-4111-8111-111111111111','$offer')")\","
echo "  \"offers_left\": $($APP -c 'select count(*) from ownership_offers'),"
echo "  \"members_intact\": $($APP -c "select count(*) from memberships where workspace_id='11111111-1111-4111-8111-111111111111'"),"
echo "  \"migrate_and_populate_ms\": $(( (t1 - t0) / 1000000 ))"
echo "}"
