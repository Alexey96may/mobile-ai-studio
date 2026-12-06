import { createCustomSelect } from "./select.js";
import {
    settingsBtn,
    settingsModal,
    settingsCloseBtn,
    settingsSaveBtn,
    settingsCancelBtn,
    settingsLangSelectWrapper,
    settingsLangSelectValue,
    settingsLangSelect,
    settingsTtsToggle,
} from "./dom.js";
import { loadSettings, saveSettings, get, set, getAll } from "./settings.js";

let isOpen = false;
let settingsLangSelectInstance = null;

function fillFormFromSettings() {
    const settings = getAll();
    const lang = settings.uiLanguage || "en";
    if (settingsLangSelectInstance) {
        settingsLangSelectInstance.value = lang;
    } else if (settingsLangSelectWrapper) {
        settingsLangSelectWrapper.dataset.value = lang;
        if (settingsLangSelectValue) {
            settingsLangSelectValue.textContent =
                lang === "en" ? "English" : lang;
        }
    }
    if (settingsTtsToggle) {
        settingsTtsToggle.checked = settings.ttsEnabled !== false;
    }
}

function collectFormSettings() {
    const lang =
        settingsLangSelectInstance &&
        typeof settingsLangSelectInstance.value === "string"
            ? settingsLangSelectInstance.value
            : (settingsLangSelectWrapper &&
                  settingsLangSelectWrapper.dataset.value) ||
              "en";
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
    if (document.documentElement) {
        document.documentElement.classList.remove("modal-open");
    }
    if (document.body) {
        document.body.classList.remove("modal-open");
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
    if (document.documentElement) {
        document.documentElement.classList.add("modal-open");
    }
    if (document.body) {
        document.body.classList.add("modal-open");
    }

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
    if (settingsModal && e.target.closest && e.target.closest(".modal-panel")) {
        return;
    }
    closeSettings();
}

function handleKeydown(e) {
    if (e.key === "Escape") {
        closeSettings();
    }
}

export function initSettingsUI() {
    if (!settingsBtn || !settingsModal) return;

    if (
        settingsLangSelectWrapper &&
        settingsLangSelect &&
        settingsLangSelectValue &&
        settingsLangSelectWrapper.querySelector('[role="option"]')
    ) {
        settingsLangSelectInstance = createCustomSelect(
            settingsLangSelectWrapper,
            settingsLangSelect,
            settingsLangSelectValue,
            settingsLangSelectWrapper.querySelector(".custom-select-menu"),
            {
                storageKey: "mobile_ai_studio.settings.lang",
                onChange: (val) => {
                    set("uiLanguage", val);
                    saveSettings();
                },
            },
        );
    }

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
    settingsTtsToggle.addEventListener("change", () => {
        set("ttsEnabled", settingsTtsToggle.checked);
        saveSettings();
    });
    settingsModal.addEventListener("click", handleBackdropClick);
    settingsModal.addEventListener("keydown", handleKeydown);

    loadSettings();
    fillFormFromSettings();
}
