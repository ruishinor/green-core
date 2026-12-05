#!/bin/sh
# Restores a backup over the qualification database. Stops the API first so nothing writes meanwhile,
# and ends every session afterwards (a restored session table may predate a sign-out or removal).
# Usage: ./restore.sh backups/greencore-<time>.dump
set -eu
cd "$(dirname "$0")"
[ -f "${1:-}" ] || { echo "usage: ./restore.sh backups/<file>.dump" >&2; exit 2; }
dc() { docker compose --env-file qualification.env ${GC_COMPOSE_FILES:-} "$@"; }
dc stop api web
dc exec -T db psql -v ON_ERROR_STOP=1 -U postgres -c "drop database if exists greencore with (force)" -c "create database greencore owner gc_owner"
dc exec -T db pg_restore -U postgres --exit-on-error -d greencore < "$1"
dc exec -T db psql -v ON_ERROR_STOP=1 -U postgres -d greencore -c 'delete from "session"'
dc start api web
echo "restored $1; everyone signs in again"
