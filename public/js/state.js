import {
    sendBtn,
    recBtn,
    langSelectEl,
    clearHistoryBtn,
    addPromptBtn,
    newPromptInputEl,
    promptsListEl,
} from "./dom.js";
import { get, set, saveSettings } from "./settings.js";

const LANG_STORAGE_KEY = "mobile_ai_studio.lang";

export const uiState = {
    isRecording: false,
    discardRecording: false,
    isBusy: false,
    lang: "",
    ttsEnabled: true,
};

export function loadSavedLang(allowedValues = null, fallback = "") {
    try {
        const raw = window.localStorage.getItem(LANG_STORAGE_KEY);
        if (!raw) return fallback;
        if (allowedValues && !allowedValues.has(raw)) return fallback;
        uiState.lang = raw;
        return raw;
    } catch {
        return fallback;
    }
}

export function saveLang(lang) {
    const value = String(lang || "").trim();
    if (!value) return;
    uiState.lang = value;
    try {
        window.localStorage.setItem(LANG_STORAGE_KEY, value);
    } catch {
        // Ignore storage errors (private mode / quota exceeded)
    }
}

export function loadTtsEnabled() {
    const value = get("ttsEnabled");
    uiState.ttsEnabled = typeof value === "boolean" ? value : true;
    return uiState.ttsEnabled;
}

export function saveTtsEnabled(enabled) {
    uiState.ttsEnabled = Boolean(enabled);
    set("ttsEnabled", uiState.ttsEnabled);
    saveSettings();
}

export function setBusy(busy) {
    uiState.isBusy = busy;
    sendBtn.disabled = busy;
    recBtn.disabled = busy && !uiState.isRecording;
    langSelectEl.disabled = busy;
    clearHistoryBtn.disabled = busy;
    addPromptBtn.disabled = busy;
    newPromptInputEl.disabled = busy;
    promptsListEl.querySelectorAll("button").forEach((b) => {
        b.disabled = busy;
    });
}
