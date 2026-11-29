#!/usr/bin/env bash
# Start Postgres, the API, and the Expo app together.
#
#   ./scripts/dev.sh            Browser
#   ./scripts/dev.sh web
#   ./scripts/dev.sh android    Emulator or a USB phone
#   ./scripts/dev.sh dev        QR code, then press w or a

set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

export ANDROID_HOME="${ANDROID_HOME:-$HOME/Library/Android/sdk}"
if [[ -d "$ANDROID_HOME/platform-tools" ]]; then
  export PATH="$ANDROID_HOME/platform-tools:$ANDROID_HOME/emulator:$PATH"
fi

API_PID=""
LOG_DIR="$ROOT/.dev"

usage() {
  cat <<'EOF'
Usage: ./scripts/dev.sh [web|android|dev]

  web       Open the app in the browser (default)
  android   Open the app on an Android emulator or a USB phone
  dev       Start Expo and show a QR code

Postgres keeps running after you quit. The API stops with the script.
EOF
}

cleanup() {
  if [[ -n "$API_PID" ]] && kill -0 "$API_PID" 2>/dev/null; then
    kill "$API_PID" 2>/dev/null || true
    wait "$API_PID" 2>/dev/null || true
  fi
}

trap cleanup EXIT INT TERM

require_docker() {
  if ! command -v docker >/dev/null 2>&1; then
    echo "Docker is not installed. Postgres in docker-compose.yml needs it."
    exit 1
  fi
  if ! docker info >/dev/null 2>&1; then
    echo "Docker is installed but not running. Open Docker Desktop and try again."
    exit 1
  fi
}

wait_for_postgres() {
  local attempt
  for attempt in $(seq 1 30); do
    if docker compose exec -T postgres pg_isready -U sotaq -d sotaq >/dev/null 2>&1; then
      return 0
    fi
    sleep 1
  done
  echo "Postgres did not become ready. Check: docker compose logs postgres"
  exit 1
}

start_api() {
  if [[ ! -d "$ROOT/server/node_modules" ]]; then
    echo "Installing API dependencies."
    npm install --prefix "$ROOT/server"
  fi

  mkdir -p "$LOG_DIR"
  echo "Starting the API on http://localhost:4000"
  echo "API log: .dev/api.log"
  npm run dev --prefix "$ROOT/server" >"$LOG_DIR/api.log" 2>&1 &
  API_PID=$!

  local attempt
  for attempt in $(seq 1 40); do
    if ! kill -0 "$API_PID" 2>/dev/null; then
      echo "The API exited. Last lines from .dev/api.log:"
      tail -n 40 "$LOG_DIR/api.log" || true
      exit 1
    fi
    if curl -fsS "http://localhost:4000/api/v1/health" >/dev/null 2>&1; then
      return 0
    fi
    sleep 0.5
  done

  echo "The API did not answer /api/v1/health. Last lines from .dev/api.log:"
  tail -n 40 "$LOG_DIR/api.log" || true
  exit 1
}

command="${1:-web}"

case "$command" in
  -h | --help | help)
    usage
    exit 0
    ;;
  web | android | dev) ;;
  *)
    echo "Unknown command: $command"
    usage
    exit 1
    ;;
esac

require_docker
echo "Starting Postgres."
docker compose up -d postgres
wait_for_postgres
start_api

if [[ ! -d "$ROOT/node_modules" ]]; then
  echo "Installing app dependencies."
  npm install
fi

case "$command" in
  web)
    echo "Starting Sotaq in the browser."
    npx expo start --web
    ;;
  android)
    echo "Starting Sotaq on Android."
    npx expo start --android
    ;;
  dev)
    echo "Starting the dev server. Press w for web or a for Android."
    npx expo start
    ;;
esac
