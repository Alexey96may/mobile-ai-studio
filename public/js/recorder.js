import {
    recBtn,
    recIcon,
    recLabel,
    cancelBtn,
    recIndicatorEl,
    recTimerEl,
    barEls,
    setStatus,
} from "./dom.js";
import { uiState, setBusy } from "./state.js";

let mediaRecorder = null;
let activeStream = null;
let chunks = [];
let timerInterval = null;
let levelRaf = null;
let audioCtx = null;
let recStartTime = 0;

function setRecButtonState(recording) {
    if (recording) {
        recBtn.classList.add("rec");
        recIcon.innerHTML = "&#9724;";
        recLabel.textContent = "Finish";
    } else {
        recBtn.classList.remove("rec");
        recIcon.innerHTML = "&#127908;";
        recLabel.textContent = "Record Voice";
    }
}

function formatTime(sec) {
    const m = String(Math.floor(sec / 60)).padStart(2, "0");
    const s = String(sec % 60).padStart(2, "0");
    return `${m}:${s}`;
}

function startRecordingUi(stream) {
    recStartTime = Date.now();
    recTimerEl.textContent = "00:00";
    recIndicatorEl.classList.add("active");
    cancelBtn.classList.add("visible");
    timerInterval = setInterval(() => {
        const elapsed = Math.floor((Date.now() - recStartTime) / 1000);
        recTimerEl.textContent = formatTime(elapsed);
    }, 250);

    const AudioContextCtor = window.AudioContext || window.webkitAudioContext;
    if (AudioContextCtor) {
        try {
            audioCtx = new AudioContextCtor();
            const source = audioCtx.createMediaStreamSource(stream);
            const analyser = audioCtx.createAnalyser();
            analyser.fftSize = 64;
            source.connect(analyser);
            const data = new Uint8Array(analyser.frequencyBinCount);

            const tick = () => {
                if (!uiState.isRecording) return;
                analyser.getByteFrequencyData(data);
                barEls.forEach((bar, idx) => {
                    const val = data[idx * 2] || 0;
                    const h = Math.max(
                        6,
                        Math.min(24, Math.round((val / 255) * 24)),
                    );
                    bar.style.height = `${h}px`;
                });
                levelRaf = requestAnimationFrame(tick);
            };
            levelRaf = requestAnimationFrame(tick);
        } catch (_) {
            let phase = 0;
            const fallbackTick = () => {
                if (!uiState.isRecording) return;
                phase += 0.25;
                barEls.forEach((bar, idx) => {
                    const h =
                        6 +
                        Math.round(Math.abs(Math.sin(phase + idx * 0.6)) * 16);
                    bar.style.height = `${h}px`;
                });
                levelRaf = requestAnimationFrame(fallbackTick);
            };
            levelRaf = requestAnimationFrame(fallbackTick);
        }
    }
}

function stopRecordingUi() {
    recIndicatorEl.classList.remove("active");
    cancelBtn.classList.remove("visible");
    if (timerInterval) {
        clearInterval(timerInterval);
        timerInterval = null;
    }
    if (levelRaf) {
        cancelAnimationFrame(levelRaf);
        levelRaf = null;
    }
    barEls.forEach((bar) => {
        bar.style.height = "6px";
    });
    if (audioCtx) {
        audioCtx.close().catch(() => {});
        audioCtx = null;
    }
}

function releaseStream() {
    if (activeStream) {
        activeStream.getTracks().forEach((t) => t.stop());
        activeStream = null;
    }
}

export function initRecorder(onSendVoiceBlob) {
    cancelBtn.addEventListener("click", () => {
        if (!uiState.isRecording) return;
        uiState.discardRecording = true;
        uiState.isRecording = false;
        chunks = [];
        setRecButtonState(false);
        stopRecordingUi();

        if (mediaRecorder && mediaRecorder.state !== "inactive") {
            try {
                mediaRecorder.stop();
            } catch (_) {}
        }
        releaseStream();
        mediaRecorder = null;
        setBusy(false);
        setStatus("Recording cancelled.", "idle");
    });

    recBtn.addEventListener("click", async () => {
        if (!uiState.isRecording) {
            try {
                if (
                    !navigator.mediaDevices ||
                    !navigator.mediaDevices.getUserMedia
                ) {
                    throw new Error(
                        "Microphone API unavailable in this browser context",
                    );
                }
                const stream = await navigator.mediaDevices.getUserMedia({
                    audio: true,
                });
                activeStream = stream;
                uiState.discardRecording = false;
                chunks = [];
                const mimeType = MediaRecorder.isTypeSupported(
                    "audio/webm;codecs=opus",
                )
                    ? "audio/webm;codecs=opus"
                    : MediaRecorder.isTypeSupported("audio/webm")
                      ? "audio/webm"
                      : "";

                mediaRecorder = mimeType
                    ? new MediaRecorder(stream, { mimeType })
                    : new MediaRecorder(stream);
                mediaRecorder.ondataavailable = (e) => {
                    if (
                        !uiState.discardRecording &&
                        e.data &&
                        e.data.size > 0
                    ) {
                        chunks.push(e.data);
                    }
                };
                mediaRecorder.onstop = async () => {
                    const wasCancelled = uiState.discardRecording;
                    const recordedChunks = chunks;
                    const mime =
                        mediaRecorder && mediaRecorder.mimeType
                            ? mediaRecorder.mimeType
                            : "audio/webm";
                    chunks = [];
                    mediaRecorder = null;
                    releaseStream();
                    stopRecordingUi();

                    if (wasCancelled) {
                        uiState.discardRecording = false;
                        setBusy(false);
                        setStatus("Recording cancelled.", "idle");
                        return;
                    }

                    const blob = new Blob(recordedChunks, { type: mime });
                    if (onSendVoiceBlob) {
                        await onSendVoiceBlob(blob);
                    }
                };

                mediaRecorder.start();
                uiState.isRecording = true;
                setRecButtonState(true);
                setBusy(true);
                recBtn.disabled = false;
                setStatus(
                    "Recording in progress... Speak, stop, or cancel.",
                    "busy",
                );
                startRecordingUi(stream);
            } catch (e) {
                uiState.discardRecording = false;
                uiState.isRecording = false;
                releaseStream();
                stopRecordingUi();
                setRecButtonState(false);
                setBusy(false);
                setStatus("Microphone error: " + e.message, "error");
            }
        } else {
            uiState.isRecording = false;
            setRecButtonState(false);
            recBtn.disabled = true;
            stopRecordingUi();
            setStatus("whisper.cpp: transcribing audio...", "busy");
            if (mediaRecorder && mediaRecorder.state !== "inactive") {
                mediaRecorder.stop();
            }
        }
    });
}
