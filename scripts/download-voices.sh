#!/usr/bin/env bash
set -euo pipefail

VOICES_DIR_HOST="${1:-$HOME/piper-voices}"
BASE_URL="https://huggingface.co/rhasspy/piper-voices/resolve/v1.0.0"

VOICES=(
  "en/en_US/lessac/medium/en_US-lessac-medium.onnx"
  "en/en_US/lessac/medium/en_US-lessac-medium.onnx.json"
  "en/en_GB/jenny_dioco/medium/en_GB-jenny_dioco-medium.onnx"
  "en/en_GB/jenny_dioco/medium/en_GB-jenny_dioco-medium.onnx.json"
  "en/en_GB/northern_english_male/medium/en_GB-northern_english_male-medium.onnx"
  "en/en_GB/northern_english_male/medium/en_GB-northern_english_male-medium.onnx.json"
  "fr/fr_FR/siwis/medium/fr_FR-siwis-medium.onnx"
  "fr/fr_FR/siwis/medium/fr_FR-siwis-medium.onnx.json"
  "el/el_GR/rapunzelina/low/el_GR-rapunzelina-low.onnx"
  "el/el_GR/rapunzelina/low/el_GR-rapunzelina-low.onnx.json"
  "es/es_ES/carlfm/x_low/es_ES-carlfm-x_low.onnx"
  "es/es_ES/carlfm/x_low/es_ES-carlfm-x_low.onnx.json"
  "ru/ru_RU/irina/medium/ru_RU-irina-medium.onnx"
  "ru/ru_RU/irina/medium/ru_RU-irina-medium.onnx.json"
)

mkdir -p "$VOICES_DIR_HOST"

for rel in "${VOICES[@]}"; do
  fname="$(basename "$rel")"
  dest="$VOICES_DIR_HOST/$fname"
  if [ -f "$dest" ] && [ -s "$dest" ]; then
    echo "Skip existing: $fname"
    continue
  fi
  echo "Downloading $fname..."
  curl -fL --progress-bar "$BASE_URL/$rel" -o "$dest.tmp"
  mv "$dest.tmp" "$dest"
done

if command -v python3 >/dev/null 2>&1; then
  for json_file in "$VOICES_DIR_HOST"/*.onnx.json; do
    [ -f "$json_file" ] || continue
    [ -f "$json_file.bak" ] || cp "$json_file" "$json_file.bak"
    python3 - "$json_file" <<'PY'
import json, sys
path = sys.argv[1]
with open(path, "r", encoding="utf-8") as f:
    data = json.load(f)
pmap = data.get("phoneme_id_map")
if isinstance(pmap, dict):
    data["phoneme_id_map"] = {k: v for k, v in pmap.items() if len(k) == 1}
    with open(path, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=2)
PY
  done
  echo "Sanitized phoneme_id_map in $VOICES_DIR_HOST/*.onnx.json"
else
  echo "Warning: python3 not found; skip phoneme_id_map sanitization" >&2
fi
