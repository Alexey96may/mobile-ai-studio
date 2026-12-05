#!/usr/bin/env bash
set -euo pipefail

PROJECT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
LLAMA_BIN="$HOME/llama.cpp/build/bin/llama-server"
MODELS_DIR="$HOME/llama.cpp/models"
MODEL_ALIAS="${MODEL_ALIAS:-qwen3-1.7b}"
LLAMA_PORT="${LLAMA_PORT:-8080}"

MODEL_PATH="${1:-}"
if [ -z "$MODEL_PATH" ] && [ -d "$MODELS_DIR" ]; then
  MODEL_PATH="$(ls -t "$MODELS_DIR"/*.gguf 2>/dev/null | head -n 1 || true)"
fi

LLAMA_PID=""
cleanup() {
  if [ -n "$LLAMA_PID" ] && kill -0 "$LLAMA_PID" 2>/dev/null; then
    echo ""
    echo "Stopping llama-server (PID $LLAMA_PID)..."
    kill "$LLAMA_PID" 2>/dev/null || true
    wait "$LLAMA_PID" 2>/dev/null || true
  fi
}
trap cleanup EXIT INT TERM

if ! curl -sf "http://127.0.0.1:${LLAMA_PORT}/health" >/dev/null 2>&1; then
  if [ -x "$LLAMA_BIN" ] && [ -n "$MODEL_PATH" ] && [ -f "$MODEL_PATH" ]; then
    echo "Starting llama-server with $(basename "$MODEL_PATH") on :${LLAMA_PORT}..."
    "$LLAMA_BIN" \
      -m "$MODEL_PATH" \
      --alias "$MODEL_ALIAS" \
      --host 127.0.0.1 \
      --port "$LLAMA_PORT" \
      -c 2048 >/tmp/llama-server.log 2>&1 &
    LLAMA_PID=$!
    sleep 2
  else
    echo "Warning: llama-server is not running and no .gguf model was found in $MODELS_DIR"
    echo "Usage: ./start.sh /path/to/model.gguf"
  fi
else
  echo "llama-server is already running on :${LLAMA_PORT}"
fi

echo "Starting Mobile AI Studio web server on http://127.0.0.1:8090..."
cd "$PROJECT_DIR"
exec node server.js
