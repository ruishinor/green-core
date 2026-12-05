#!/bin/sh
# Logical backup of the qualification database into ./backups (git-ignored). Synthetic data only.
# Usage: ./backup.sh            → backups/greencore-<UTC time>.dump
set -eu
cd "$(dirname "$0")"
mkdir -p backups
f="backups/greencore-$(date -u +%Y%m%dT%H%M%SZ).dump"
docker compose --env-file qualification.env ${GC_COMPOSE_FILES:-} exec -T db pg_dump -U postgres -Fc greencore > "$f"
chmod 600 "$f"
echo "$f"
