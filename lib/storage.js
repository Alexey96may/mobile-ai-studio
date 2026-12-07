const fs = require("fs");
const { MAX_HISTORY_PAIRS, HISTORY_PATH, PROMPTS_PATH } = require("./config");

function normalizePairs(rawPairs) {
    if (!Array.isArray(rawPairs)) return [];
    const valid = rawPairs.filter(
        (p) =>
            p &&
            typeof p.user === "string" &&
            typeof p.assistant === "string" &&
            p.user.trim() &&
            p.assistant.trim(),
    );
    return valid.slice(-MAX_HISTORY_PAIRS).map((p, idx) => ({
        id: p.id || `${Date.now()}-${idx}`,
        lang: typeof p.lang === "string" ? p.lang : "ru",
        source: p.source === "voice" ? "voice" : "text",
        ts: typeof p.ts === "string" ? p.ts : new Date().toISOString(),
        user: p.user,
        assistant: p.assistant,
        audioUrl:
            typeof p.audioUrl === "string" && p.audioUrl ? p.audioUrl : null,
    }));
}

function loadHistoryState() {
    try {
        if (!fs.existsSync(HISTORY_PATH)) {
            return { lang: null, pairs: [] };
        }
        const raw = JSON.parse(fs.readFileSync(HISTORY_PATH, "utf8"));
        if (Array.isArray(raw.pairs)) {
            return {
                lang: typeof raw.lang === "string" ? raw.lang : null,
                pairs: normalizePairs(raw.pairs),
            };
        }
        if (Array.isArray(raw.messages)) {
            const migrated = [];
            for (let i = 0; i < raw.messages.length - 1; i += 2) {
                const u = raw.messages[i];
                const a = raw.messages[i + 1];
                if (u && a && u.role === "user" && a.role === "assistant") {
                    migrated.push({
                        id: `${Date.now()}-${i}`,
                        lang: u.lang || raw.lang || "ru",
                        source: u.source === "voice" ? "voice" : "text",
                        ts: a.ts || u.ts || new Date().toISOString(),
                        user: u.content,
                        assistant: a.content,
                        audioUrl: null,
                    });
                }
            }
            return {
                lang: typeof raw.lang === "string" ? raw.lang : null,
                pairs: migrated.slice(-MAX_HISTORY_PAIRS),
            };
        }
        return { lang: null, pairs: [] };
    } catch (_) {
        return { lang: null, pairs: [] };
    }
}

function saveHistoryState(state) {
    fs.writeFileSync(HISTORY_PATH, JSON.stringify(state, null, 2), "utf8");
}

let historyState = loadHistoryState();

function loadSavedPrompts() {
    try {
        if (!fs.existsSync(PROMPTS_PATH)) {
            return [];
        }
        const raw = JSON.parse(fs.readFileSync(PROMPTS_PATH, "utf8"));
        if (!Array.isArray(raw)) return [];
        return raw
            .filter(
                (item) =>
                    item && typeof item.text === "string" && item.text.trim(),
            )
            .map((item, idx) => ({
                id:
                    typeof item.id === "string" && item.id
                        ? item.id
                        : `p-${Date.now()}-${idx}`,
                text: item.text.trim(),
            }));
    } catch (_) {
        return [];
    }
}

function saveSavedPrompts(list) {
    fs.writeFileSync(PROMPTS_PATH, JSON.stringify(list, null, 2), "utf8");
}

let savedPrompts = loadSavedPrompts();

function getHistoryState() {
    return historyState;
}

function appendHistoryPair(
    lang,
    userText,
    assistantText,
    source = "text",
    audioUrl = null,
    id = null,
) {
    if (historyState.lang && historyState.lang !== lang) {
        historyState.pairs = [];
    }
    historyState.lang = lang;
    historyState.pairs.push({
        id: id || `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        lang,
        source: source === "voice" ? "voice" : "text",
        ts: new Date().toISOString(),
        user: userText,
        assistant: assistantText,
        audioUrl: typeof audioUrl === "string" && audioUrl ? audioUrl : null,
    });
    if (historyState.pairs.length > MAX_HISTORY_PAIRS) {
        historyState.pairs = historyState.pairs.slice(-MAX_HISTORY_PAIRS);
    }
    saveHistoryState(historyState);
    return historyState;
}

function clearHistoryState() {
    historyState = { lang: null, pairs: [] };
    saveHistoryState(historyState);
    return historyState;
}

function pairsToChatMessages(pairs) {
    const msgs = [];
    for (const p of pairs) {
        msgs.push({ role: "user", content: p.user });
        msgs.push({ role: "assistant", content: p.assistant });
    }
    return msgs;
}

function getSavedPrompts() {
    return savedPrompts;
}

function addSavedPrompt(text) {
    const item = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        text: text.trim(),
    };
    savedPrompts.unshift(item);
    saveSavedPrompts(savedPrompts);
    return item;
}

function deleteSavedPrompt(id) {
    savedPrompts = savedPrompts.filter((p) => p.id !== id);
    saveSavedPrompts(savedPrompts);
    return savedPrompts;
}

module.exports = {
    normalizePairs,
    getHistoryState,
    appendHistoryPair,
    clearHistoryState,
    pairsToChatMessages,
    getSavedPrompts,
    addSavedPrompt,
    deleteSavedPrompt,
};
