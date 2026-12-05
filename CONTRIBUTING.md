# Contributing to Mobile AI Studio

First off, thank you for considering contributing to **Mobile AI Studio**. Because this project runs offline on Android devices via **Termux** and **Debian (`proot-distro`)**, small, clean, and well-tested changes are especially valuable.

---

## Project Scope & Design Principles

- **Offline-First & Lightweight:** Keep the core backend (`server.js`) and UI (`index.html`) fast and free of heavy build tools or unnecessary runtime dependencies.
- **No Heavy Binaries or Models in Git:** Never commit `.gguf`, `.bin`, `.onnx`, `.onnx.json`, archives, logs, or temporary audio/text files to the repository.
- **No Personal Runtime Data:** Keep `history.json` and `prompts.json` out of version control so user history and saved prompts stay local.
- **Mobile Ergonomics:** Test UI layout changes on narrow mobile viewports and keep resource usage reasonable for mid-range phones.

---

## Repository Structure

- `server.js` — HTTP server (`:8090`), NDJSON streaming endpoints (`/api/ask-stream`, `/api/voice`), LLM chat context, `<think>` tag filtering, speech sterilization (`sterilizeForSpeech`), `whisper.cpp` transcription, and `Piper` + `ffmpeg` synthesis.
- `index.html` — Mobile-first web UI, voice recorder with live level bars, audio player, saved prompts drawer, and conversation history.
- `start.sh` — Convenience launcher that starts `llama-server` (if not already running on `:8080`) and runs `server.js`, cleaning up child processes on exit.
- `scripts/install-termux.sh` — Automated Termux setup for base packages, `llama.cpp`, `whisper.cpp`, and Debian `proot-distro` + `Piper`.
- `scripts/download-voices.sh` — Downloads configured `.onnx` and `.onnx.json` voice models into `/opt/piper/voices` inside Debian.

---

## Development & Contribution Workflow

### 1. Fork, Clone & Branch

```bash
git clone git@github.com:<your-username>/mobile-ai-studio.git
cd ~/mobile-ai-studio
git checkout -b feat/<short-topic>
```

Use clear branch prefixes such as `feat/`, `fix/`, `docs/`, or `scripts/`.

### 2. Guidelines for Specific Changes

- **Adding Languages or Voices:** If you add a new language or voice variant, update `VOICE_MAP`, `LANG_NAMES`, and `toSpeechLang` (if needed) in `server.js`, add the corresponding `<option>` in `index.html`, and include the voice download path in `scripts/download-voices.sh`.
- **Streaming & TTS Pipeline:** If you modify `/api/ask-stream` or `/api/voice`, preserve NDJSON event compatibility (`stage`, `transcribed`, `delta`, `tts_start`, `done`, `error`) and verify that Markdown, code blocks, and emojis are cleaned before Piper synthesis.
- **Shell Scripts:** Keep scripts POSIX/Bash-friendly in Termux (`set -euo pipefail`) and avoid hardcoding personal paths where `$HOME` or relative paths work.

### 3. Testing in Termux Before Submitting

Run syntax checks on all modified code and scripts:

```bash
node -c server.js
bash -n start.sh
bash -n scripts/install-termux.sh
bash -n scripts/download-voices.sh
```

Then run a live smoke test with `llama-server` running on `127.0.0.1:8080` and `node server.js` on `127.0.0.1:8090`:

1. Open `http://127.0.0.1:8090` in a mobile browser.
2. Send a text prompt and verify streaming output, history persistence, and audio playback.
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