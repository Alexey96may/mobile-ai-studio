![MOBILE-AI-STUDIO — Offline Local Voice AI](docs/studio-logo.png)

[![Termux](https://img.shields.io/badge/Termux-Android-000000?logo=termux&logoColor=white)](README.md)
[![Node.js](https://img.shields.io/badge/Node.js-server.js-339933?logo=nodedotjs&logoColor=white)](server.js)
[![llama.cpp](https://img.shields.io/badge/LLM-llama.cpp-1E88E5)](https://github.com/ggml-org/llama.cpp)
[![whisper.cpp](https://img.shields.io/badge/STT-whisper.cpp-5E35B1)](https://github.com/ggml-org/whisper.cpp)
[![Piper TTS](https://img.shields.io/badge/TTS-Piper-00897B)](https://github.com/rhasspy/piper)
[![License](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

# Mobile AI Studio

**Offline Local Voice & Text AI Assistant for Android (Termux)**

Mobile AI Studio is a lightweight, zero-dependency Node.js web interface and backend orchestrator designed to run a complete local voice-to-voice AI pipeline directly on an Android smartphone inside **Termux**. It connects local speech recognition, a local LLM, and neural text-to-speech into a single mobile-friendly web UI — completely offline, with no cloud APIs, telemetry, or subscriptions required.

For planned milestones and future directions (modularity, bring-your-own models, context control, and launcher ergonomics), see [ROADMAP.md](ROADMAP.md).

---

## Demo & Screenshots

![Mobile AI Studio Demo](./docs/demo.gif)

| Screen                   | Preview                                            |
| :----------------------- | :------------------------------------------------- |
| **Main Studio**          | ![Main Studio](./docs/studio-main.jpg)             |
| **Recording & Playback** | ![Recording and Playback](./docs/voice-stream.jpg) |

---

## Core Architecture

```text
[Mobile Browser UI]  <-- HTTP / NDJSON Stream -->  [Node.js Server :8090]
                                                          │
       ┌──────────────────────────────────────────────────┼──────────────────────────────────────────────────┐
       ▼                                                  ▼                                                  ▼
[whisper.cpp]                                     [llama.cpp server]                                 [Piper TTS (Debian)]
Speech-to-Text (STT)                              Local LLM (:8080)                                  Neural Voice Synthesis
(ggml-base.bin)                                   (e.g. Qwen3-1.7B)                                  (Multi-language .onnx)
```

### Key Features

- **100% Offline Execution:** Runs entirely on-device using local binaries and model weights.
- **Real-Time Token Streaming:** Streams LLM responses token-by-token via NDJSON with `<think>` reasoning block filtering and clean Markdown formatting.
- **Voice-to-Voice & Text-to-Voice:** Record audio directly from the mobile browser (with live microphone level bars, timer, and cancel control) or type prompts manually.
- **Speech Sterilization:** Automatically strips Markdown syntax, code blocks, URLs, and emojis before passing text to Piper TTS so spoken replies sound natural.
- **Multi-Language & Multi-Accent Support:** Supports English (US, UK Female, UK Northern Male), French, Greek, Spanish, and Russian.
- **Persistent Prompt Library & Context:** Stores reusable quick-prompts (`prompts.json`) and recent conversation turns (`history.json`) locally on your device.
- **Custom Mobile Audio Player:** Built-in scrubbable timeline, mute toggle, and one-tap MP3 download for synthesized replies.
- **Accessible Modular UI:** Built with semantic HTML, ARIA attributes, a keyboard-accessible custom select component, and native browser ES modules.

---

## Project Structure

```text
mobile-ai-studio/
├── server.js         # Node.js HTTP server & NDJSON pipeline entry point
├── start.sh          # Startup helper script
├── README.md         # Project overview & Termux installation guide
├── ROADMAP.md        # Planned milestones & long-term direction
├── LICENSE           # MIT License
├── CONTRIBUTING.md   # Contribution guidelines
├── .gitignore        # Excludes local history, saved prompts, backups & heavy ML weights
├── history.json      # (Auto-generated) Local conversation history (last 3 turns)
├── prompts.json      # (Auto-generated) User-saved quick prompts
├── docs/
│   ├── demo.gif          # Cropped demo GIF of the studio workflow
│   ├── studio-main.png   # Main studio screen
│   └── voice-stream.png  # Recording & playback screen
├── lib/
│   ├── config.js     # Runtime constants & binary/model paths
│   ├── storage.js    # Persistence for prompts and conversation history
│   ├── llm.js        # Streaming chat completions client for llama-server
│   ├── stt.js        # Speech-to-text integration via whisper.cpp
│   ├── tts.js        # Text sterilization & neural TTS via Piper
│   └── static.js     # Static asset serving for public/
└── public/
    ├── index.html    # Responsive dark web UI markup
    ├── styles.css    # Stylesheet including custom select & mobile player
    └── js/
        ├── app.js      # Main application controller
        ├── api.js      # Backend API & NDJSON stream client
        ├── recorder.js # Audio capture, level meter & timer
        ├── player.js   # Custom audio player controls
        ├── render.js   # Message & Markdown rendering
        ├── prompts.js  # Quick prompts management
        ├── history.js  # Conversation history handling
        ├── dom.js      # DOM queries & UI bindings
        ├── state.js    # Shared client state
        └── select.js   # Accessible custom select component
```

---

## Prerequisites

- **Android device** (`arm64-v8a`, recommended 6 GB+ RAM)
- **Termux** installed from [F-Droid](https://f-droid.org/) or official Termux GitHub Releases _(avoid the outdated Google Play Store build)_
- **~3–4 GB of free internal storage** for compiled binaries, LLM weights, Whisper model, and the Debian `proot` environment

---

## Installation Guide (Termux)

### 1. Update Termux & Install Base Dependencies

```bash
pkg update && pkg upgrade -y
pkg install -y git cmake clang make wget curl ffmpeg nodejs proot-distro
```

### 2. Build `llama.cpp` & Download a Local LLM

```bash
cd ~
git clone https://github.com/ggml-org/llama.cpp
cd llama.cpp
cmake -B build -DGGML_NATIVE=OFF
cmake --build build --config Release -j$(nproc)
```

Create a `models` directory and download a quantized `.gguf` model (for example, `Qwen3-1.7B` in `Q4_K_M` quantization):

```bash
mkdir -p ~/llama.cpp/models
# Download or move your .gguf model file into ~/llama.cpp/models/
```

### 3. Build `whisper.cpp` & Download the Base Model

```bash
cd ~
git clone https://github.com/ggml-org/whisper.cpp
cd whisper.cpp
cmake -B build -DGGML_NATIVE=OFF
cmake --build build --config Release -j$(nproc)
bash ./models/download-ggml-model.sh base
```

Verify that the compiled binary and model exist at the default paths expected by `lib/config.js`:

- Binary: `~/whisper.cpp/build/bin/whisper-cli`
- Model: `~/whisper.cpp/models/ggml-base.bin`

### 4. Set Up Debian (`proot-distro`) & Piper TTS

Piper neural voices run inside a lightweight Debian `proot` container under `/opt/piper`:

```bash
proot-distro install debian
proot-distro login debian -- /bin/bash -c '
  apt update && apt install -y wget tar ca-certificates
  mkdir -p /opt/piper/voices
  cd /opt/piper
  wget -O piper_linux_aarch64.tar.gz https://github.com/rhasspy/piper/releases/download/2023.11.14-2/piper_linux_aarch64.tar.gz
  tar -xzf piper_linux_aarch64.tar.gz
  rm piper_linux_aarch64.tar.gz
'
```

Download the `.onnx` and `.onnx.json` voice models into `/opt/piper/voices/` inside Debian (from [Hugging Face `rhasspy/piper-voices`](https://huggingface.co/rhasspy/piper-voices)):

- `en_US-lessac-medium.onnx` + `en_US-lessac-medium.onnx.json`
- `en_GB-jenny_dioco-medium.onnx` + `en_GB-jenny_dioco-medium.onnx.json`
- `en_GB-northern_english_male-medium.onnx` + `en_GB-northern_english_male-medium.onnx.json`
- `fr_FR-siwis-medium.onnx` + `fr_FR-siwis-medium.onnx.json`
- `el_GR-rapunzelina-low.onnx` + `el_GR-rapunzelina-low.onnx.json`
- `es_ES-carlfm-x_low.onnx` + `es_ES-carlfm-x_low.onnx.json`
- `ru_RU-irina-medium.onnx` + `ru_RU-irina-medium.onnx.json`

### 5. Clone Mobile AI Studio

```bash
cd ~
git clone https://github.com/<your-username>/mobile-ai-studio.git
cd ~/mobile-ai-studio
```

---

## Running the Studio

1. **Start `llama-server`** in Termux session #1 (listening on `127.0.0.1:8080`):

    ```bash
    ~/llama.cpp/build/bin/llama-server \
      -m ~/llama.cpp/models/<your-model>.gguf \
      --alias qwen3-1.7b \
      --host 127.0.0.1 \
      --port 8080 \
      -c 2048
    ```

2. **Start Mobile AI Studio** in Termux session #2 (listening on `127.0.0.1:8090`):

    ```bash
    cd ~/mobile-ai-studio
    node server.js
    ```

3. **Open the Web Interface** in your mobile browser (Chrome, Brave, Firefox, etc.):
    ```text
    http://127.0.0.1:8090
    ```

---

## Configuration

All runtime settings and binary paths are configured in `lib/config.js`:

| Constant            | Default                                     | Description                                             |
| :------------------ | :------------------------------------------ | :------------------------------------------------------ |
| `PORT`              | `8090`                                      | Local HTTP port for the web UI and API                  |
| `LLAMA_URL`         | `http://127.0.0.1:8080/v1/chat/completions` | Local `llama-server` OpenAI-compatible endpoint         |
| `MODEL_NAME`        | `qwen3-1.7b`                                | Model alias passed in chat completion requests          |
| `MAX_TOKENS`        | `220`                                       | Maximum tokens generated per assistant reply            |
| `MAX_HISTORY_PAIRS` | `3`                                         | Number of recent conversation turns retained in context |
| `PIPER_BIN`         | `/opt/piper/piper/piper`                    | Path to Piper executable inside Debian `proot`          |
| `VOICES_DIR`        | `/opt/piper/voices`                         | Directory containing Piper `.onnx` voice models         |
| `WHISPER_BIN`       | `~/whisper.cpp/build/bin/whisper-cli`       | Path to `whisper.cpp` CLI binary                        |
| `WHISPER_MODEL`     | `~/whisper.cpp/models/ggml-base.bin`        | Path to Whisper GGML speech recognition model           |

---

## License

This project is licensed under the **MIT License** — see the [LICENSE](LICENSE) file for details.
