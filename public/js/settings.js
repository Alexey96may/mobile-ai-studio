const SETTINGS_STORAGE_KEY = "mobile_ai_studio.settings";

const SUPPORTED_UI_LANGUAGES = ["ru", "en", "fr", "el", "es"];

function normalizeLangFromLocale(locale) {
    if (!locale || typeof locale !== "string") return "en";
    const code = String(locale).toLowerCase().split("-")[0];
    return SUPPORTED_UI_LANGUAGES.includes(code) ? code : "en";
}

function detectDefaultLang() {
    try {
        const navigatorLang =
            typeof navigator !== "undefined" &&
            (navigator.language || navigator.userLanguage)
                ? navigator.language || navigator.userLanguage
                : null;
        if (navigatorLang) {
            const detected = normalizeLangFromLocale(navigatorLang);
            if (detected) return detected;
        }
    } catch (_) {
        // Fall through to default below.
    }
    return "en";
}

const DEFAULTS = {
    uiLanguage: detectDefaultLang(),
    ttsEnabled: true,
};

function cloneDefaults() {
    return { ...DEFAULTS };
}

function readRaw() {
    try {
        const raw = window.localStorage.getItem(SETTINGS_STORAGE_KEY);
        if (!raw) return null;
        return JSON.parse(raw);
    } catch (_) {
        return null;
    }
}

function writeRaw(value) {
    try {
        window.localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(value));
    } catch (_) {
        // Ignore storage errors (private mode / quota exceeded)
    }
}

let currentSettings = cloneDefaults();

function loadSettings() {
    const parsed = readRaw();
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        const merged = { ...cloneDefaults() };
        if (typeof parsed.uiLanguage === "string" && parsed.uiLanguage) {
            merged.uiLanguage = SUPPORTED_UI_LANGUAGES.includes(
                parsed.uiLanguage.toLowerCase().split("-")[0]
            )
                ? parsed.uiLanguage.toLowerCase().split("-")[0]
                : DEFAULTS.uiLanguage;
        }
        if (typeof parsed.ttsEnabled === "boolean") {
            merged.ttsEnabled = parsed.ttsEnabled;
        }
        currentSettings = merged;
    } else {
        currentSettings = cloneDefaults();
    }
    return currentSettings;
}

function saveSettings(settings = currentSettings) {
    currentSettings = { ...currentSettings, ...settings };
    writeRaw(currentSettings);
    return currentSettings;
}

function get(key) {
    return currentSettings[key];
}

function set(key, value) {
    currentSettings = { ...currentSettings, [key]: value };
    writeRaw(currentSettings);
    return currentSettings;
}

function reset() {
    currentSettings = cloneDefaults();
    writeRaw(currentSettings);
    return currentSettings;
}

function getAll() {
    return { ...currentSettings };
}

export {
    SETTINGS_STORAGE_KEY,
    DEFAULTS,
    loadSettings,
    saveSettings,
    get,
    set,
    reset,
    getAll,
};
