# Roadmap

This roadmap outlines the planned direction for **mobile-ai-studio** — from a dependable local/offline voice and text setup (`v0.1.0`) to a modular, bring-your-own-model environment.

---

## v0.1.0 — Reliable Core & Clean Lifecycle

Focus: deliver a solid, predictable daily setup with clear configuration, clean temporary file handling, and basic controls over long responses.

- **Per-turn audio & cleanup:**
    - Keep per-turn `.mp3` playback across history turns.
    - Clean up orphaned `.mp3` files on history rotation (`MAX_HISTORY_PAIRS`), language switch, and server startup, while resetting the active player cleanly when needed.
- **Settings & generation limits:**
    - Add a clean settings modal shell and expose key runtime parameters (such as token limits and model/voice paths).
    - Surface truncation / token limit states clearly and provide a way to continue truncated replies.
- **Accessible setup:**
    - Keep installation steps straightforward and documented for local / mobile environments (`llama.cpp`, `whisper.cpp`, `Piper`).

---

## v0.2.0 — Modular Stack & Model Freedom

Focus: stop forcing a single all-in-one bundle or rigid presets. Let users run only the pieces their hardware supports and bring their own models and voices.

- **Composable pipeline (opt-in components):**
    - Support partial/minimal configurations instead of requiring every component at once — e.g., `llama.cpp` only (text chat), `whisper.cpp` + `llama.cpp` (voice input without TTS), or full voice-to-voice with `Piper`.
    - Gracefully disable or hide unavailable stages when a service is not configured or not running.
- **Bring-your-own models & voices:**
    - Remove assumptions tied to hardcoded LLM, Whisper, or Piper voice filenames/presets.
    - Allow configuring custom model/voice paths and adding voices without editing core code.
- **Modular setup scripts:**
    - Split setup and download helpers by component so users only fetch what they actually use.

---

## Later — Context Control, Launcher & Platform Ergonomics

Focus: finer control over conversation context, keeping the UI lean, and improving day-to-day ergonomics without locking the project to a single OS.

- **Full history vs. active LLM context:**
    - Separate complete conversation history (for reading and replaying past turns) from the active context window sent to `llama.cpp`.
    - Let users see what is currently included in context and toggle past messages back into active context when needed.
- **Optional audio transcoding (`WAV` to `MP3`):**
    - Decouple `ffmpeg` / MP3 transcoding so users do not have to install or run extra audio-conversion tooling when raw `.wav` or direct playback is enough.
- **Launcher & Android-first portability:**
    - Add a lightweight launcher flow to start required services, verify models/paths, and open the interface with minimal CLI friction.
    - Treat Android (e.g., via Termux) as a primary practical target where local offline workflows shine, while keeping the core architecture portable rather than hard-locked to a single OS or environment.
    - Introduce platform-aware conveniences (storage, session, or background/wake ergonomics) as optional, non-blocking layers on top of a flexible core.
