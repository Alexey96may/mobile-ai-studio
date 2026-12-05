#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"

echo "[1/4] Installing Termux packages..."
pkg update -y && pkg upgrade -y
pkg install -y git cmake clang make wget curl ffmpeg nodejs proot-distro

echo "[2/4] Building llama.cpp..."
if [ ! -d "$HOME/llama.cpp" ]; then
  git clone https://github.com/ggml-org/llama.cpp "$HOME/llama.cpp"
fi
cmake -S "$HOME/llama.cpp" -B "$HOME/llama.cpp/build" -DGGML_NATIVE=OFF
cmake --build "$HOME/llama.cpp/build" --config Release -j"$(nproc)"
mkdir -p "$HOME/llama.cpp/models"

echo "[3/4] Building whisper.cpp & downloading ggml-base.bin..."
if [ ! -d "$HOME/whisper.cpp" ]; then
  git clone https://github.com/ggml-org/whisper.cpp "$HOME/whisper.cpp"
fi
cmake -S "$HOME/whisper.cpp" -B "$HOME/whisper.cpp/build" -DGGML_NATIVE=OFF
cmake --build "$HOME/whisper.cpp/build" --config Release -j"$(nproc)"
bash "$HOME/whisper.cpp/models/download-ggml-model.sh" base

echo "[4/4] Installing Debian proot-distro & Piper TTS..."
if ! proot-distro list | grep -q "debian (installed)"; then
  proot-distro install debian
fi

proot-distro login debian -- /bin/bash -c '
  set -e
  apt-get update && apt-get install -y wget tar ca-certificates
  mkdir -p /opt/piper/voices
  if [ ! -x /opt/piper/piper/piper ]; then
    cd /opt/piper
    wget -q --show-progress -O piper_linux_aarch64.tar.gz \
      https://github.com/rhasspy/piper/releases/download/2023.11.14-2/piper_linux_aarch64.tar.gz
    tar -xzf piper_linux_aarch64.tar.gz
    rm -f piper_linux_aarch64.tar.gz
  fi
'

bash "$SCRIPT_DIR/download-voices.sh"

echo ""
echo "Installation finished!"
echo "1. Put your .gguf LLM model into: ~/llama.cpp/models/"
echo "2. Start llama-server on port 8080 and run: node $PROJECT_DIR/server.js"
