#!/usr/bin/env bash
set -euo pipefail

APP_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
LLAMA_BIN="${LLAMA_BIN:-$HOME/llama.cpp/build/bin/llama-server}"
MODEL_PATH="${MODEL_PATH:-$HOME/llama.cpp/models/qwen3-1.7b.Q4_K_M.gguf}"
LLAMA_HOST="${LLAMA_HOST:-127.0.0.1}"
LLAMA_PORT="${LLAMA_PORT:-8080}"
MODEL_ALIAS="${MODEL_ALIAS:-qwen3-1.7b}"
CTX_SIZE="${CTX_SIZE:-2048}"

LLAMA_PID=""

cleanup() {
  if [ -n "$LLAMA_PID" ] && kill -0 "$LLAMA_PID" 2>/dev/null; then
    kill "$LLAMA_PID" 2>/dev/null || true
    wait "$LLAMA_PID" 2>/dev/null || true
  fi
}
trap cleanup EXIT INT TERM

if ! curl -sf "http://${LLAMA_HOST}:${LLAMA_PORT}/v1/models" >/dev/null 2>&1; then
  if [ ! -x "$LLAMA_BIN" ]; then
    echo "llama-server binary not found or not executable: $LLAMA_BIN" >&2
    exit 1
  fi
  if [ ! -f "$MODEL_PATH" ]; then
    echo "GGUF model not found: $MODEL_PATH" >&2
    exit 1
  fi
  echo "Starting llama-server on ${LLAMA_HOST}:${LLAMA_PORT}..."
  "$LLAMA_BIN" \
    -m "$MODEL_PATH" \
    --alias "$MODEL_ALIAS" \
    --host "$LLAMA_HOST" \
    --port "$LLAMA_PORT" \
    -c "$CTX_SIZE" >/dev/null 2>&1 &
  LLAMA_PID=$!
  sleep 2
else
  echo "llama-server is already running on ${LLAMA_HOST}:${LLAMA_PORT}"
fi

cd "$APP_DIR"
exec node server.js
