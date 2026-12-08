# Contributing to Mobile AI Studio

First off, thank you for considering contributing to **Mobile AI Studio**. Because this project runs offline on Android devices via **Termux** and **Debian (`proot-distro`)**, small, clean, and well-tested changes are especially valuable.

If you are planning a larger feature or want to see what is coming next, check [ROADMAP.md](ROADMAP.md) and open or comment on a matching issue first so your work aligns with the current milestone.

---

## Project Scope & Design Principles

- **Offline-First & Lightweight:** Keep the Node.js backend (`server.js` and `lib/`) and frontend (`public/`) fast, modular, and free of heavy build tools or unnecessary runtime dependencies.
- **No Heavy Binaries or Models in Git:** Never commit `.gguf`, `.bin`, `.onnx`, `.onnx.json`, archives, logs, or temporary audio/text files to the repository.
- **No Personal Runtime Data:** Keep `history.json` and `prompts.json` out of version control so user history and saved prompts stay local.
- **Mobile Ergonomics & Accessibility:** Test UI layout changes on narrow mobile viewports, preserve semantic markup and ARIA attributes, and keep resource usage reasonable for mid-range phones.

---

## Key Code & Scripts

- `server.js` — HTTP server entry point (`:8090`) wiring routes, static assets, and NDJSON streaming endpoints (`/api/ask-stream`, `/api/voice`).
- `lib/config.js` — Runtime constants and binary/model paths (`PORT`, `LLAMA_URL`, `PIPER_BIN`, `WHISPER_BIN`, `WHISPER_MODEL`, etc.).
- `lib/storage.js` — Persistence logic for conversation history (`history.json`) and saved prompts (`prompts.json`).
- `lib/llm.js` — Streaming chat completions client for `llama-server` and `<think>` reasoning block filtering.
- `lib/stt.js` — Speech-to-text transcription via `whisper.cpp`.
- `lib/tts.js` — Speech sterilization (`sterilizeForSpeech`) and neural synthesis via `Piper` + `ffmpeg`.
- `lib/static.js` — Static asset serving for `public/`.
- `public/index.html` — Semantic mobile web UI markup with ARIA attributes and tag-based select controls.
- `public/styles.css` — Stylesheet covering responsive layout, custom select component, and mobile audio player.
- `public/js/` — Native ES modules (`app.js`, `api.js`, `recorder.js`, `player.js`, `render.js`, `prompts.js`, `history.js`, `dom.js`, `state.js`, `select.js`).
- `start.sh` — Convenience launcher that starts `llama-server` (if not already running on `:8080`) and runs `server.js`, cleaning up child processes on exit.
- `scripts/install-termux.sh` — Automated Termux setup for base packages, `llama.cpp`, `whisper.cpp`, and Debian `proot-distro` + `Piper`.
- `scripts/download-voices.sh` — Downloads configured `.onnx` and `.onnx.json` voice models into `/opt/piper/voices` inside Debian.

---

## Development & Contribution Workflow

### 1. Fork, Clone & Branch

```bash
git clone git@github.com:Alexey96may/mobile-ai-studio.git
cd ~/mobile-ai-studio
git checkout -b feat/<short-topic>
```

Use clear branch prefixes such as `feat/`, `fix/`, `docs/`, or `scripts/`.

### 2. Guidelines for Specific Changes

- **Adding Languages or Voices:** If you add a new language or voice variant, update the voice/language mappings in `lib/` (`config.js` / `tts.js`), add the corresponding option in `public/index.html` (and update `public/js/select.js` / `dom.js` if needed), and include the voice download path in `scripts/download-voices.sh`.
- **Streaming & TTS Pipeline:** If you modify `/api/ask-stream` or `/api/voice`, preserve NDJSON event compatibility (`stage`, `transcribed`, `delta`, `tts_start`, `done`, `error`) and verify that Markdown, code blocks, and emojis are cleaned before Piper synthesis.
- **Frontend Modules & Accessibility:** Keep browser code organized as native ES modules under `public/js/`, maintain keyboard navigation and ARIA states on interactive controls, and avoid inline scripts or native `<select>` regressions.
- **Shell Scripts:** Keep scripts POSIX/Bash-friendly in Termux (`set -euo pipefail`) and avoid hardcoding personal paths where `$HOME` or relative paths work.

### 3. Testing in Termux Before Submitting

Run syntax checks on all modified code and scripts:

```bash
node -c server.js
for f in lib/*.js; do node -c "$f"; done
for f in public/js/*.js; do node --check "$f"; done
bash -n start.sh
bash -n scripts/install-termux.sh
bash -n scripts/download-voices.sh
```

Then run a live smoke test with `llama-server` running on `127.0.0.1:8080` and `node server.js` on `127.0.0.1:8090`:

1. Open `http://127.0.0.1:8090` in a mobile browser and verify assets load without `404` or module errors.
2. Send a text prompt and verify streaming output, custom select interaction, history persistence, and audio playback.
3. Record a short voice message and verify `whisper.cpp` transcription, LLM reply, and `Piper` + `ffmpeg` MP3 generation.
4. Check `git status` and `git diff` to make sure no stray `.bak`, `.wav`, `.mp3`, `history.json`, or `prompts.json` files are staged.

### 4. Commits & Pull Requests

- Write concise, descriptive commit messages in the imperative mood (e.g., `Add German voice option to Piper downloader`).
- Push your branch and open a Pull Request against `main`:

```bash
git add <files>
git commit -m "Describe your change"
git push -u origin feat/<short-topic>
```

In your PR description, summarize what changed, note any new environment/voice requirements, and describe how you tested it.

---

## Reporting Bugs

When opening an issue, please share:

- **Device & Environment:** Android version, available RAM, Termux install source (e.g., F-Droid), and whether `proot-distro` Debian is installed.
- **Reproduction Steps:** Exact actions taken in the UI or terminal.
- **Expected vs. Actual Behavior:** What happened vs. what you expected.
- **Logs / Errors:** Terminal output from `llama-server`, `server.js`, `whisper.cpp`, `Piper`, or `ffmpeg` (with any personal paths/data redacted).

---

## License

By contributing to **Mobile AI Studio**, you agree that your contributions will be licensed under the **MIT License** (`LICENSE`).
