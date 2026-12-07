import {
    playerEl,
    playToggleBtn,
    playerTrackEl,
    playerFillEl,
    playerCurrentEl,
    playerDurationEl,
    muteBtn,
    downloadAudioLinkEl,
    formatSec,
    setStatus,
} from "./dom.js";

let hasAudioSource = false;
let playerRaf = null;
let isScrubbing = false;

function getSeekableDuration() {
    if (Number.isFinite(playerEl.duration) && playerEl.duration > 0) {
        return playerEl.duration;
    }
    if (playerEl.seekable && playerEl.seekable.length > 0) {
        const end = playerEl.seekable.end(playerEl.seekable.length - 1);
        if (Number.isFinite(end) && end > 0) return end;
    }
    return 0;
}

export function syncPlayerUi() {
    const dur = getSeekableDuration();
    const cur = Number.isFinite(playerEl.currentTime)
        ? playerEl.currentTime
        : 0;
    const pct = dur > 0 ? Math.min(100, Math.max(0, (cur / dur) * 100)) : 0;

    playerFillEl.style.width = `${pct}%`;
    playerCurrentEl.textContent = formatSec(cur);
    playerDurationEl.textContent = formatSec(dur);

    const ready = hasAudioSource && Boolean(playerEl.getAttribute("src"));
    playToggleBtn.disabled = !ready;
    muteBtn.disabled = !ready;
    downloadAudioLinkEl.classList.toggle("disabled", !ready);

    playToggleBtn.innerHTML = playerEl.paused ? "&#9654;" : "&#10074;&#10074;";
    playToggleBtn.classList.toggle("active", !playerEl.paused);

    if (playerEl.muted) {
        muteBtn.innerHTML = "&#128263;";
        muteBtn.classList.add("active");
    } else {
        muteBtn.innerHTML = "&#128266;";
        muteBtn.classList.remove("active");
    }
}

export function stopPlayerProgressLoop() {
    if (playerRaf) {
        cancelAnimationFrame(playerRaf);
        playerRaf = null;
    }
}

function startPlayerProgressLoop() {
    stopPlayerProgressLoop();
    const step = () => {
        syncPlayerUi();
        if (!playerEl.paused && !playerEl.ended) {
            playerRaf = requestAnimationFrame(step);
        } else {
            playerRaf = null;
        }
    };
    playerRaf = requestAnimationFrame(step);
}

function seekFromClientX(clientX) {
    if (!hasAudioSource) return;
    const dur = getSeekableDuration();
    if (dur <= 0) return;
    const rect = playerTrackEl.getBoundingClientRect();
    if (rect.width <= 0) return;
    const ratio = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
    const targetTime = ratio * dur;
    try {
        playerEl.currentTime = targetTime;
    } catch (_) {}
    playerFillEl.style.width = `${ratio * 100}%`;
    playerCurrentEl.textContent = formatSec(targetTime);
}

export async function playReplyAudio(audioUrl) {
    if (!audioUrl) return;
    stopPlayerProgressLoop();
    playerEl.pause();
    const stamp = Date.now();
    playerEl.currentTime = 0;
    playerFillEl.style.width = "0%";
    playerCurrentEl.textContent = "00:00";
    playerEl.src = `${audioUrl}?t=${stamp}`;
    downloadAudioLinkEl.href = `${audioUrl}?download=${stamp}`;
    hasAudioSource = true;
    playerEl.load();
    syncPlayerUi();

    await playerEl.play().catch(() => {
        setStatus("Ready — press Play on the voice player below.", "idle");
    });
    syncPlayerUi();
    if (!playerEl.paused) {
        startPlayerProgressLoop();
    }
}

export function initPlayer(onAskPrompt) {
    playToggleBtn.addEventListener("click", () => {
        if (!hasAudioSource) return;
        if (playerEl.paused) {
            playerEl.play().catch(() => {});
        } else {
            playerEl.pause();
        }
    });

    muteBtn.addEventListener("click", () => {
        playerEl.muted = !playerEl.muted;
        syncPlayerUi();
    });

    playerTrackEl.addEventListener("pointerdown", (e) => {
        if (!hasAudioSource) return;
        e.preventDefault();
        isScrubbing = true;
        playerTrackEl.setPointerCapture(e.pointerId);
        seekFromClientX(e.clientX);
    });

    playerTrackEl.addEventListener("pointermove", (e) => {
        if (!isScrubbing) return;
        seekFromClientX(e.clientX);
    });

    playerTrackEl.addEventListener("pointerup", (e) => {
        if (!isScrubbing) return;
        isScrubbing = false;
        seekFromClientX(e.clientX);
        try {
            playerTrackEl.releasePointerCapture(e.pointerId);
        } catch (_) {}
        syncPlayerUi();
    });

    playerTrackEl.addEventListener("pointercancel", () => {
        isScrubbing = false;
        syncPlayerUi();
    });

    playerEl.addEventListener("loadedmetadata", syncPlayerUi);
    playerEl.addEventListener("durationchange", syncPlayerUi);
    playerEl.addEventListener("canplay", syncPlayerUi);
    playerEl.addEventListener("timeupdate", () => {
        if (!isScrubbing) syncPlayerUi();
    });
    playerEl.addEventListener("play", () => {
        syncPlayerUi();
        startPlayerProgressLoop();
    });
    playerEl.addEventListener("pause", () => {
        stopPlayerProgressLoop();
        syncPlayerUi();
    });
    playerEl.addEventListener("ended", () => {
        stopPlayerProgressLoop();
        playerEl.currentTime = 0;
        syncPlayerUi();
    });

    void onAskPrompt;
    syncPlayerUi();
}
