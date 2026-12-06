import {
    settingsBtn,
    settingsModal,
    settingsCloseBtn,
    settingsSaveBtn,
    settingsCancelBtn,
    settingsLangSelect,
    settingsTtsToggle,
} from "./dom.js";
import { loadSettings, saveSettings, get, set, getAll } from "./settings.js";

let isOpen = false;

function fillFormFromSettings() {
    const settings = getAll();
    if (settingsLangSelect) {
        settingsLangSelect.value = settings.uiLanguage || "en";
    }
    if (settingsTtsToggle) {
        settingsTtsToggle.checked = settings.ttsEnabled !== false;
    }
}

function collectFormSettings() {
    const lang = settingsLangSelect ? settingsLangSelect.value : "en";
    const ttsEnabled = settingsTtsToggle ? settingsTtsToggle.checked : true;
    return { uiLanguage: lang, ttsEnabled };
}

function applySettings(settings) {
    if (settings.uiLanguage) {
        set("uiLanguage", settings.uiLanguage);
    }
    if (typeof settings.ttsEnabled === "boolean") {
        set("ttsEnabled", settings.ttsEnabled);
    }
}

function saveAndClose() {
    applySettings(collectFormSettings());
    saveSettings();
    closeSettings();
}

function closeSettings() {
    if (!isOpen) return;
    isOpen = false;
    if (settingsModal) {
        settingsModal.hidden = true;
    }
    if (settingsBtn) {
        settingsBtn.focus();
        settingsBtn.setAttribute("aria-expanded", "false");
    }
}

function openSettings() {
    if (!settingsModal || !settingsBtn) return;
    fillFormFromSettings();
    settingsModal.hidden = false;
    isOpen = true;
    settingsBtn.setAttribute("aria-expanded", "true");

    const firstFocusable =
        settingsLangSelect ||
        settingsTtsToggle ||
        settingsCloseBtn ||
        settingsModal.querySelector("[tabindex], button, input, select");
    if (firstFocusable) {
        firstFocusable.focus();
    }
}

function handleBackdropClick(e) {
    if (e.target === settingsModal) {
        closeSettings();
    }
}

function handleKeydown(e) {
    if (e.key === "Escape") {
        closeSettings();
    }
}

export function initSettingsUI() {
    if (!settingsBtn || !settingsModal) return;

    settingsBtn.addEventListener("click", () => {
        if (isOpen) {
            closeSettings();
        } else {
            openSettings();
        }
    });

    settingsCloseBtn.addEventListener("click", closeSettings);
    settingsSaveBtn.addEventListener("click", saveAndClose);
    settingsCancelBtn.addEventListener("click", closeSettings);
    settingsModal.addEventListener("click", handleBackdropClick);
    settingsModal.addEventListener("keydown", handleKeydown);

    loadSettings();
}
