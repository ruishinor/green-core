#!/usr/bin/env bash
# Synthetic-account qualification host on this computer (Linux, or Windows with Docker Desktop and WSL2).
# Not a production deployment. Synthetic accounts only. See docs/09-operations/synthetic-qualification-host.md.
#
#   ./qual.sh setup                 secrets, push keys and images (once)
#   ./qual.sh start                 this computer only: http://localhost:8080
#   ./qual.sh start --tunnel        temporary public https address (Cloudflare Quick Tunnel); asks first
#   ./qual.sh start --host          a server with its own DNS name (GC_PUBLIC_HOST in qualification.env)
#   ./qual.sh seed [people] [group] synthetic accounts, written to accounts.local.txt (only you can read it)
#   ./qual.sh status | stop | backup | restore <file> | destroy [--all]
set -euo pipefail
cd "$(dirname "$0")"
umask 077

ENV=qualification.env RUNTIME=runtime.env
say() { printf '%s\n' "$*"; }
die() { printf 'qual.sh: %s\n' "$*" >&2; exit 1; }
need() { command -v "$1" >/dev/null 2>&1 || die "$1 is missing. $2"; }
secret() { if command -v openssl >/dev/null 2>&1; then openssl rand -hex 32; else od -An -N32 -tx1 /dev/urandom | tr -d ' \n'; fi; }
value() { sed -n "s/^$1=//p" "$2" 2>/dev/null | tail -n1; }
set_value() { # key value file: replace or append, keeping the file private
  local tmp; tmp=$(mktemp "$3.XXXXXX")
  grep -v "^$1=" "$3" > "$tmp" 2>/dev/null || true
  printf '%s=%s\n' "$1" "$2" >> "$tmp"; chmod 600 "$tmp"; mv "$tmp" "$3"
}
mode() { value GC_MODE "$RUNTIME"; }
files() {
  local m=${1:-$(mode)}
  case "$m" in
    tunnel) echo "-f compose.yaml -f compose.local.yaml -f compose.tunnel.yaml" ;;
    host) echo "-f compose.yaml -f compose.host.yaml" ;;
    *) echo "-f compose.yaml -f compose.local.yaml" ;;
  esac
}
# shellcheck disable=SC2046
# QUAL_BUILD=0 uses images that are already built (for example on a network that needs its own build setup).
build() { [ "${QUAL_BUILD:-1}" = 0 ] || echo --build; }
dc() { docker compose --env-file "$ENV" --env-file "$RUNTIME" $(files "${DC_MODE:-}") "$@"; }

checks() {
  need docker "Install Docker Desktop (Windows: with the WSL2 backend and WSL integration for this distribution) or Docker Engine (Linux)."
  docker compose version >/dev/null 2>&1 || die "Docker Compose v2 is missing (docker compose)."
  docker info >/dev/null 2>&1 || die "Docker is not running. Start Docker Desktop or the docker service."
  [ -f "$ENV" ] || die "$ENV is missing. Run ./qual.sh setup first."
  [ -f "$RUNTIME" ] || printf 'GC_MODE=local\nGC_BASE_URL=http://localhost:8080\nGC_SITE=:80\n' > "$RUNTIME"
  # Database passwords go into postgres:// addresses; only URL-safe characters are accepted.
  for k in GC_DB_SUPERUSER_PASSWORD GC_DB_OWNER_PASSWORD GC_DB_APP_PASSWORD BETTER_AUTH_SECRET; do
    v=$(value "$k" "$ENV")
    [[ "$v" =~ ^[A-Za-z0-9_-]{32,}$ ]] || die "$k in $ENV must be at least 32 letters, digits, - or _ (base64 output with + / = breaks the database address). Delete the line and run ./qual.sh setup to generate one."
  done
  local d; d=$(value GC_BOOTSTRAP_OWNER_EMAIL "$ENV"); d=${d#*@}
  [[ -z "$d" || "$d" =~ (^|\.)(test|example|invalid|localhost)$ ]] || die "GC_BOOTSTRAP_OWNER_EMAIL must be at a reserved test domain (synthetic accounts only)."
}

setup() {
  need docker "Install Docker Desktop (Windows, WSL2 backend) or Docker Engine (Linux)."
  if [ ! -f "$ENV" ]; then cp qualification.env.example "$ENV"; chmod 600 "$ENV"; say "Created $ENV (only you can read it)."; fi
  for k in GC_DB_SUPERUSER_PASSWORD GC_DB_OWNER_PASSWORD GC_DB_APP_PASSWORD BETTER_AUTH_SECRET; do
    [ -n "$(value "$k" "$ENV")" ] || set_value "$k" "$(secret)" "$ENV"
  done
  checks
  if [ "${QUAL_BUILD:-1}" != 0 ]; then say "Building the images (the first time takes a few minutes) …"; dc build; fi
  if [ -z "$(value GC_VAPID_PUBLIC_KEY "$ENV")" ]; then vapid; fi
  say "Ready. Next: ./qual.sh start   (or ./qual.sh start --tunnel for a temporary https address)"
}

vapid() {
  # One Web Push key pair for this environment only, generated inside the API image.
  local keys pub priv
  keys=$(docker run --rm --entrypoint node gc-qualification-api -e \
    "import('./apps/server/src/webpush.ts').then(m => { const k = m.generateVapidKeys(); console.log(k.publicKey + ' ' + k.privateKey); })")
  pub=${keys%% *}; priv=${keys##* }
  [[ "$pub" =~ ^[A-Za-z0-9_-]{86,88}$ && "$priv" =~ ^[A-Za-z0-9_-]{43}$ ]] || die "could not generate push keys"
  set_value GC_VAPID_PUBLIC_KEY "$pub" "$ENV"; set_value GC_VAPID_PRIVATE_KEY "$priv" "$ENV"
  say "Push keys stored in $ENV."
}

healthy() { # wait until the API answers through Caddy on this computer
  local url=$1 i
  for i in $(seq 1 90); do
    if curl -fsS -o /dev/null "$url/api/comm-status" 2>/dev/null; then return 0; fi
    sleep 2
  done
  return 1
}

start() {
  local m=${1:---local}
  checks
  case "$m" in
    --local)
      local port; port=$(value GC_LOCAL_PORT "$ENV"); port=${port:-8080}
      printf 'GC_MODE=local\nGC_BASE_URL=http://localhost:%s\nGC_SITE=:80\n' "$port" > "$RUNTIME"
      DC_MODE=local dc up -d $(build) --remove-orphans
      healthy "http://127.0.0.1:$port" || die "the app did not start; see ./qual.sh logs"
      say "Running on this computer only: http://localhost:$port" ;;
    --tunnel)
      say "This makes the app reachable from the internet through a temporary Cloudflare Quick Tunnel:"
      say "  - a random https://….trycloudflare.com address that changes on every start and ends with ./qual.sh stop;"
      say "  - no account and no open port: this computer connects out; only Caddy is reachable, the database is not;"
      say "  - for qualification with synthetic accounts only (no real people, no real data); not a production service."
      if [ "${GC_TUNNEL_YES:-}" != 1 ]; then
        read -r -p "Open the tunnel now? Type yes: " ok; [ "$ok" = yes ] || die "not started"
      fi
      local port; port=$(value GC_LOCAL_PORT "$ENV"); port=${port:-8080}
      printf 'GC_MODE=tunnel\nGC_BASE_URL=https://pending.invalid\nGC_SITE=:80\n' > "$RUNTIME"
      DC_MODE=tunnel dc up -d $(build) --remove-orphans db web tunnel
      local url="" i
      for i in $(seq 1 60); do
        url=$(DC_MODE=tunnel dc logs tunnel 2>&1 | grep -oE 'https://[a-z0-9-]+\.trycloudflare\.com' | tail -n1 || true)
        [ -n "$url" ] && break; sleep 2
      done
      [ -n "$url" ] || { DC_MODE=tunnel dc stop tunnel; die "no tunnel address within two minutes (blocked network or Cloudflare unavailable); see ./qual.sh logs tunnel"; }
      # The API needs the exact public origin: sign-in cookies, trusted origins and push all depend on it.
      printf 'GC_MODE=tunnel\nGC_BASE_URL=%s\nGC_SITE=:80\n' "$url" > "$RUNTIME"
      DC_MODE=tunnel dc up -d api
      healthy "http://127.0.0.1:$port" || die "the app did not start; see ./qual.sh logs"
      for i in $(seq 1 30); do curl -fsS -o /dev/null "$url/api/comm-status" 2>/dev/null && break; sleep 2; done
      curl -fsS -o /dev/null "$url/api/comm-status" 2>/dev/null || say "Note: $url does not answer from here yet; new tunnels can take a minute."
      say "Open on phones and computers: $url"
      say "Stop it with ./qual.sh stop. The address changes on the next start." ;;
    --host)
      local host; host=$(value GC_PUBLIC_HOST "$ENV")
      [[ "$host" =~ ^[a-z0-9.-]+\.[a-z]{2,}$ ]] || die "set GC_PUBLIC_HOST=<dns name> in $ENV (a name that points to this server)"
      printf 'GC_MODE=host\nGC_BASE_URL=https://%s\nGC_SITE=%s\n' "$host" "$host" > "$RUNTIME"
      DC_MODE=host dc up -d $(build) --remove-orphans
      say "Starting on https://$host (Caddy obtains the certificate on the first request)." ;;
    *) die "start takes --local, --tunnel or --host" ;;
  esac
}

seed() {
  checks
  [ -f accounts.local.txt ] && die "accounts.local.txt exists: accounts are already made. Use a fresh database (./qual.sh destroy) to start over."
  local base; base=$(value GC_BASE_URL "$RUNTIME")
  dc exec -T -e GC_SEED_VIA=http://127.0.0.1:8787 -e GC_SEED_OUT=- api node scripts/qual-seed.ts "$base" "${1:-3}" "${2:-Øvelse}" > accounts.local.txt.tmp \
    || { rm -f accounts.local.txt.tmp; die "seeding failed"; }
  mv accounts.local.txt.tmp accounts.local.txt; chmod 600 accounts.local.txt
  say "Accounts and passwords: $(pwd)/accounts.local.txt (only you can read it). Sign in at $base"
}

status() {
  checks
  dc ps
  local base; base=$(value GC_BASE_URL "$RUNTIME")
  say "Mode: $(mode)   Address: $base"
  if [ "$(mode)" = tunnel ]; then
    # A Quick Tunnel address lives as long as its container. After a stop, a crash or a restart of this
    # computer the tunnel does not come back by itself, and a new one gets a new address: the API would
    # still expect the old one (cookies, trusted origin, push links). Say so instead of looking healthy.
    local now; now=$(DC_MODE=tunnel dc logs tunnel 2>&1 | grep -oE 'https://[a-z0-9-]+\.trycloudflare\.com' | tail -n1 || true)
    if [ -z "$(DC_MODE=tunnel dc ps -q --status running tunnel 2>/dev/null)" ]; then
      say "The tunnel is not running; $base no longer works. Start a new one with ./qual.sh start --tunnel (new address: sign in again on each phone)."
      return 0
    elif [ -n "$now" ] && [ "$now" != "$base" ]; then
      say "The tunnel now has the address $now, but the app expects $base. Run ./qual.sh start --tunnel again."
      return 0
    fi
  fi
  if curl -fsS "$base/api/comm-status" 2>/dev/null; then say ""; else say "(the address does not answer from here)"; fi
}

backup() {
  checks
  mkdir -p backups
  local f; f="backups/greencore-$(date -u +%Y%m%dT%H%M%SZ).dump"
  dc exec -T db pg_dump -U postgres -Fc greencore > "$f"
  chmod 600 "$f"; say "$f"
}

restore() {
  checks
  [ -f "${1:-}" ] || die "usage: ./qual.sh restore backups/<file>.dump"
  # Only the API stops, so nothing writes meanwhile; Caddy and the tunnel keep their address.
  dc stop api
  dc exec -T db psql -v ON_ERROR_STOP=1 -U postgres -c "drop database if exists greencore with (force)" -c "create database greencore owner gc_owner"
  dc exec -T db pg_restore -U postgres --exit-on-error -d greencore < "$1"
  # A restored session table may predate a sign-out or a removal: everyone signs in again.
  dc exec -T db psql -v ON_ERROR_STOP=1 -U postgres -d greencore -c 'delete from "session"'
  dc start api
  say "Restored $1. Everyone signs in again."
}

destroy() {
  checks
  say "This removes the containers, the database, the built images and accounts.local.txt."
  [ "${1:-}" = --all ] && say "With --all it also removes $ENV (secrets, push keys) and backups/."
  read -r -p "Type yes to remove: " ok; [ "$ok" = yes ] || die "nothing removed"
  dc down -v --rmi local --remove-orphans
  rm -f "$RUNTIME" accounts.local.txt
  if [ "${1:-}" = --all ]; then rm -rf "$ENV" backups; fi
  say "Removed."
}

case "${1:-}" in
  setup) setup ;;
  start) start "${2:-}" ;;
  seed) seed "${2:-}" "${3:-}" ;;
  status) status ;;
  stop) checks; dc stop ;;
  logs) checks; dc logs --tail 100 "${@:2}" ;;
  backup) backup ;;
  restore) restore "${2:-}" ;;
  vapid) checks; vapid ;;
  destroy) destroy "${2:-}" ;;
  *) sed -n '2,12p' "$0" | sed 's/^# \{0,1\}//'; exit 2 ;;
esac
