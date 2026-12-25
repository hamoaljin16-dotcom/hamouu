#!/bin/bash
# Y0X WhatsApp bot entry point.
set -uo pipefail
cd "$(dirname "$0")"

# Secrets live outside the repo: an env file (mode 600) loaded into the environment.
ENV_FILE="${Y0X_ENV_FILE:-/home/uppcoder/.config/y0x/env}"
if [ -f "$ENV_FILE" ]; then
  set -a
  . "$ENV_FILE"
  set +a
fi

export PORT="${PORT:-8000}"
export OWNER_WHATSAPP="${OWNER_WHATSAPP:-201100873278}"
export TELEGRAM_OWNER_ID="${TELEGRAM_OWNER_ID:-9122970384}"
export MAX_RAM_MB="${MAX_RAM_MB:-700}"

if [ -z "${TELEGRAM_BOT_TOKEN:-}" ]; then
  echo "WARNING: TELEGRAM_BOT_TOKEN is empty - Telegram control is off" >&2
fi

exec node --enable-source-maps index.js
