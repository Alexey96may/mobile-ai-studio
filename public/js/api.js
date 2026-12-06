import { sendBtn, langSelectEl, promptEl, statusEl, setStatus } from "./dom.js";
import { setBusy } from "./state.js";
import { insertStreamingTurn, renderHistory, loadHistory } from "./history.js";
import { playReplyAudio } from "./player.js";
import { get } from "./settings.js";

async function consumeNdjsonStream(res, onEvent) {
    if (!res.ok || !res.body) {
        let errMsg = "Server error " + res.status;
        try {
            const errJson = await res.json();
            if (errJson && errJson.error) errMsg = errJson.error;
        } catch (_) {}
        throw new Error(errMsg);
    }

    const reader = res.body.getReader();
    const decoder = new TextDecoder("utf-8");
    let lineBuffer = "";

    while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        lineBuffer += decoder.decode(value, { stream: true });
        const lines = lineBuffer.split("\n");
        lineBuffer = lines.pop() || "";

        for (const line of lines) {
            const trimmed = line.trim();
            if (!trimmed) continue;
            onEvent(JSON.parse(trimmed));
        }
    }

    if (lineBuffer.trim()) {
        onEvent(JSON.parse(lineBuffer.trim()));
    }
}

export async function askPrompt(rawPrompt) {
    const prompt = String(rawPrompt || "").trim();
    if (!prompt) return;

    const lang = langSelectEl.value;
    setBusy(true);
    setStatus("Connecting to llama.cpp...", "busy");

    const { turn, ai } = insertStreamingTurn(prompt, lang, "text");
    let finalAudioUrl = "";
    let finalHistory = null;

    try {
        const res = await fetch("/api/ask-stream", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ prompt, lang }),
        });

        await consumeNdjsonStream(res, (evt) => {
            if (!evt || typeof evt !== "object") return;
            if (evt.type === "stage" && evt.label) {
                setStatus(evt.label, "busy");
            } else if (evt.type === "delta" && typeof evt.text === "string") {
                setStatus("llama.cpp: streaming response...", "busy");
                ai.append(evt.text);
            } else if (evt.type === "tts_start") {
                ai.setFinal(evt.reply, false);
                setStatus(evt.label || "Piper: synthesizing voice...", "busy");
            } else if (evt.type === "done") {
                ai.setFinal(evt.reply, false);
                finalAudioUrl = evt.audioUrl || "";
                if (Array.isArray(evt.history)) {
                    finalHistory = evt.history;
                }
            } else if (evt.type === "error") {
                throw new Error(evt.error || "Stream error");
            }
        });

        if (finalHistory) {
            renderHistory(finalHistory);
        } else {
            await loadHistory();
        }

        if (finalAudioUrl && get("ttsEnabled")) {
            setStatus("Playing synthesized audio...", "busy");
            await playReplyAudio(finalAudioUrl);
            if (!statusEl.textContent.startsWith("Ready")) {
                setStatus("Done.", "idle");
            }
        } else {
            setStatus("Done.", "idle");
        }
    } catch (e) {
        ai.setFinal(undefined, false);
        if (!ai.getText()) {
            turn.remove();
            await loadHistory();
        }
        setStatus("Error: " + e.message, "error");
    } finally {
        setBusy(false);
    }
}

export async function sendVoiceBlob(blob) {
    setBusy(true);
    setStatus("Uploading audio to whisper.cpp...", "busy");

    let streamTurn = null;
    let finalAudioUrl = "";
    let finalHistory = null;

    try {
        const arrayBuf = await blob.arrayBuffer();
        const res = await fetch("/api/voice", {
            method: "POST",
            headers: {
                "Content-Type": "application/octet-stream",
                "X-Audio-Mime": blob.type || "audio/webm",
                "X-Lang": langSelectEl.value,
            },
            body: arrayBuf,
        });

        await consumeNdjsonStream(res, (evt) => {
            if (!evt || typeof evt !== "object") return;
            if (evt.type === "stage" && evt.label) {
                setStatus(evt.label, "busy");
            } else if (evt.type === "transcribed") {
                const spokenInput = evt.transcript || "(empty)";
                const lang = evt.lang || langSelectEl.value;
                if (evt.transcript) {
                    promptEl.value = evt.transcript;
                }
                streamTurn = insertStreamingTurn(spokenInput, lang, "voice");
            } else if (evt.type === "delta" && typeof evt.text === "string") {
                setStatus("llama.cpp: streaming response...", "busy");
                if (streamTurn && streamTurn.ai) {
                    streamTurn.ai.append(evt.text);
                }
            } else if (evt.type === "tts_start") {
                if (streamTurn && streamTurn.ai) {
                    streamTurn.ai.setFinal(evt.reply, false);
                }
                setStatus(evt.label || "Piper: synthesizing voice...", "busy");
            } else if (evt.type === "done") {
                if (streamTurn && streamTurn.ai) {
                    streamTurn.ai.setFinal(evt.reply, false);
                }
                finalAudioUrl = evt.audioUrl || "";
                if (Array.isArray(evt.history)) {
                    finalHistory = evt.history;
                }
            } else if (evt.type === "error") {
                throw new Error(evt.error || "Voice pipeline error");
            }
        });

        if (finalHistory) {
            renderHistory(finalHistory);
        } else {
            await loadHistory();
        }

        if (finalAudioUrl && get("ttsEnabled")) {
            setStatus("Playing synthesized audio...", "busy");
            await playReplyAudio(finalAudioUrl);
            if (!statusEl.textContent.startsWith("Ready")) {
                setStatus("Done.", "idle");
            }
        } else {
            setStatus("Done.", "idle");
        }
    } catch (e) {
        if (streamTurn && streamTurn.ai) {
            streamTurn.ai.setFinal(undefined, false);
            if (!streamTurn.ai.getText() && streamTurn.turn) {
                streamTurn.turn.remove();
                await loadHistory();
            }
        }
        setStatus("Error: " + e.message, "error");
    } finally {
        setBusy(false);
    }
}

export function initApiControls() {
    sendBtn.addEventListener("click", () => {
        askPrompt(promptEl.value);
    });
}
