import { createCustomSelect } from "./select.js";
import { uiState, saveLang } from "./state.js";

export const sendBtn = document.getElementById("sendBtn");
export const recBtn = document.getElementById("recBtn");
export const recIcon = document.getElementById("recIcon");
export const recLabel = document.getElementById("recLabel");
export const cancelBtn = document.getElementById("cancelBtn");
export const addPromptBtn = document.getElementById("addPromptBtn");
export const newPromptInputEl = document.getElementById("newPromptInput");
export const promptsListEl = document.getElementById("promptsList");
export const promptsCountEl = document.getElementById("promptsCount");
export const clearHistoryBtn = document.getElementById("clearHistoryBtn");

export const settingsBtn = document.getElementById("settingsBtn");
export const settingsModal = document.getElementById("settingsModal");
export const settingsCloseBtn = document.getElementById("settingsCloseBtn");
export const settingsSaveBtn = document.getElementById("settingsSaveBtn");
export const settingsCancelBtn = document.getElementById("settingsCancelBtn");
export const settingsLangSelectWrapper = document.getElementById(
    "settingsLangSelectWrapper",
);
export const settingsLangSelectValue = document.getElementById(
    "settingsLangSelectValue",
);
export const settingsLangSelect = document.getElementById("settingsLangSelect");
export const settingsTtsToggle = document.getElementById("settingsTtsToggle");

const langSelectWrapperEl = document.getElementById("langSelectWrapper");
const langSelectTriggerEl = document.getElementById("langSelect");
const langSelectValueEl = document.getElementById("langSelectValue");
const langListboxEl = document.getElementById("langListbox");

export const langSelectEl = createCustomSelect(
    langSelectWrapperEl,
    langSelectTriggerEl,
    langSelectValueEl,
    langListboxEl,
    {
        storageKey: "mobile_ai_studio.lang",
        onChange: (val) => {
            uiState.lang = val;
            saveLang(val);
        },
    },
);

export const promptEl = document.getElementById("prompt");
export const statusRowEl = document.getElementById("statusRow");
export const statusEl = document.getElementById("status");
export const historyListEl = document.getElementById("historyList");
export const playerEl = document.getElementById("player");
export const playToggleBtn = document.getElementById("playToggleBtn");
export const playerTrackEl = document.getElementById("playerTrack");
export const playerFillEl = document.getElementById("playerFill");
export const playerCurrentEl = document.getElementById("playerCurrent");
export const playerDurationEl = document.getElementById("playerDuration");
export const muteBtn = document.getElementById("muteBtn");
export const downloadAudioLinkEl = document.getElementById("downloadAudioLink");
export const recIndicatorEl = document.getElementById("recIndicator");
export const recTimerEl = document.getElementById("recTimer");
export const barEls = Array.from(document.querySelectorAll("#bars .bar"));

const dateTimeFormatter = new Intl.DateTimeFormat(undefined, {
    dateStyle: "short",
    timeStyle: "short",
});

export function formatTurnTime(isoStr) {
    if (!isoStr) return "";
    const d = new Date(isoStr);
    if (Number.isNaN(d.getTime())) return "";
    return dateTimeFormatter.format(d);
}

export function formatSec(sec) {
    if (!Number.isFinite(sec) || sec < 0) return "00:00";
    const total = Math.floor(sec);
    const m = String(Math.floor(total / 60)).padStart(2, "0");
    const s = String(total % 60).padStart(2, "0");
    return `${m}:${s}`;
}

export function setStatus(text, mode = "idle") {
    statusEl.textContent = text;
    statusRowEl.classList.remove("busy", "error");
    if (mode === "busy") statusRowEl.classList.add("busy");
    if (mode === "error") statusRowEl.classList.add("error");
}
