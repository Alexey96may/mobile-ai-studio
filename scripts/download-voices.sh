#!/usr/bin/env bash
set -euo pipefail

BASE_URL="https://huggingface.co/rhasspy/piper-voices/resolve/main"

VOICES=(
  "ru/ru_RU/irina/medium/ru_RU-irina-medium.onnx"
  "en/en_US/lessac/medium/en_US-lessac-medium.onnx"
  "en/en_GB/jenny_dioco/medium/en_GB-jenny_dioco-medium.onnx"
  "en/en_GB/northern_english_male/medium/en_GB-northern_english_male-medium.onnx"
  "fr/fr_FR/siwis/medium/fr_FR-siwis-medium.onnx"
  "el/el_GR/rapunzelina/low/el_GR-rapunzelina-low.onnx"
  "es/es_ES/carlfm/x_low/es_ES-carlfm-x_low.onnx"
)

echo "Downloading Piper voices into Debian proot (/opt/piper/voices)..."

for rel_path in "${VOICES[@]}"; do
  file_name="$(basename "$rel_path")"
  onnx_url="${BASE_URL}/${rel_path}"
  json_url="${onnx_url}.json"

  proot-distro login debian -- /bin/bash -c "
    set -e
    mkdir -p /opt/piper/voices
    cd /opt/piper/voices
    if [ ! -f '${file_name}' ]; then
      echo '  -> ${file_name}'
      wget -q --show-progress -O '${file_name}' '${onnx_url}'
    else
      echo '  [skip] ${file_name} already exists'
    fi
    if [ ! -f '${file_name}.json' ]; then
      wget -q --show-progress -O '${file_name}.json' '${json_url}'
    fi
  "
done

echo "Done. Voices in /opt/piper/voices:"
proot-distro login debian -- /bin/bash -c "ls -lh /opt/piper/voices"
