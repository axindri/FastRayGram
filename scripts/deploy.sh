#!/usr/bin/env bash
# Build and restart FastRayGram with Docker Compose.
# Run on the target server from the repository root after the code is updated.
#
# Full stack (API + frontend + postgres + worker):
#   ./scripts/deploy.sh full
# Frontend-only copy:
#   ./scripts/deploy.sh standalone
#
# Optional remote run, after the user provides a host:
#   ./scripts/deploy.sh full --ssh user@host --dir /path/to/FastRayGram

set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
MODE=""
SSH_TARGET=""
REMOTE_DIR=""

usage() {
  cat <<'EOF'
Usage:
  ./scripts/deploy.sh full
  ./scripts/deploy.sh standalone
  ./scripts/deploy.sh full --ssh user@host --dir /path/to/FastRayGram
  ./scripts/deploy.sh standalone --ssh user@host --dir /path/to/FastRayGram
EOF
}

while [[ $# -gt 0 ]]; do
  case "$1" in
    full|standalone)
      MODE="$1"
      shift
      ;;
    --ssh)
      SSH_TARGET="${2:-}"
      shift 2
      ;;
    --dir)
      REMOTE_DIR="${2:-}"
      shift 2
      ;;
    -h|--help)
      usage
      exit 0
      ;;
    *)
      echo "Unknown argument: $1" >&2
      usage >&2
      exit 1
      ;;
  esac
done

if [[ -z "$MODE" ]]; then
  usage >&2
  exit 1
fi

if [[ -n "$SSH_TARGET" ]]; then
  if [[ -z "$REMOTE_DIR" ]]; then
    echo "--dir is required together with --ssh" >&2
    exit 1
  fi
  ssh "$SSH_TARGET" "cd $(printf '%q' "$REMOTE_DIR") && ./scripts/deploy.sh $(printf '%q' "$MODE")"
  exit $?
fi

cd "$ROOT_DIR"

if [[ ! -f .env ]]; then
  echo ".env is missing in $ROOT_DIR" >&2
  exit 1
fi

compose() {
  if [[ "$MODE" == "standalone" ]]; then
    docker compose -f docker-compose.standalone.yml "$@"
  else
    docker compose -f docker-compose.yml "$@"
  fi
}

if [[ "$MODE" == "full" ]]; then
  if ! grep -Eq '^TELEGRAM__BOT_TOKEN=.+' .env; then
    echo "WARNING: TELEGRAM__BOT_TOKEN is empty; Mini App initData login will return 503." >&2
  fi
fi

echo "Building $MODE stack..."
compose build

echo "Starting $MODE stack..."
compose up -d

if [[ "$MODE" == "full" ]]; then
  for _ in 1 2 3 4 5 6 7 8 9 10; do
    if curl -fsS "http://127.0.0.1:${APP_PORT:-8000}/api/health" >/dev/null; then
      echo "API health: ok"
      break
    fi
    sleep 1
  done
  curl -fsS "http://127.0.0.1:${APP_PORT:-8000}/api/health" >/dev/null
fi

FRONTEND_PORT_VALUE="$(grep -E '^FRONTEND_PORT=' .env | tail -n 1 | cut -d= -f2- || true)"
FRONTEND_PORT_VALUE="${FRONTEND_PORT_VALUE:-80}"
FRONTEND_BIND_VALUE="$(grep -E '^FRONTEND_BIND=' .env | tail -n 1 | cut -d= -f2- || true)"
FRONTEND_BIND_VALUE="${FRONTEND_BIND_VALUE:-127.0.0.1}"
if [[ "$FRONTEND_BIND_VALUE" == "0.0.0.0" ]]; then
  FRONTEND_BIND_VALUE="127.0.0.1"
fi

for _ in 1 2 3 4 5 6 7 8 9 10; do
  if curl -fsS "http://${FRONTEND_BIND_VALUE}:${FRONTEND_PORT_VALUE}/" >/dev/null; then
    echo "Frontend: ok"
    exit 0
  fi
  sleep 1
done

echo "Frontend did not become ready on ${FRONTEND_BIND_VALUE}:${FRONTEND_PORT_VALUE}" >&2
exit 1
