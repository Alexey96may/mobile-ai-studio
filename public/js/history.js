import { clearHistoryBtn, historyListEl, setStatus } from "./dom.js";
import { createTurnCard } from "./render.js";

export function renderHistory(pairs) {
    historyListEl.innerHTML = "";
    if (!Array.isArray(pairs) || pairs.length === 0) {
        const empty = document.createElement("div");
        empty.className = "empty-history";
        empty.textContent = "No history yet.";
        historyListEl.appendChild(empty);
        return;
    }

    const newestFirst = pairs.slice().reverse();
    newestFirst.forEach((pair) => {
        const { turn } = createTurnCard(pair);
        historyListEl.appendChild(turn);
    });
}

export function insertStreamingTurn(userPrompt, lang, source = "text") {
    const emptyEl = historyListEl.querySelector(".empty-history");
    if (emptyEl) emptyEl.remove();

    const { turn, ai } = createTurnCard(
        {
            lang,
            source,
            ts: new Date().toISOString(),
            user: userPrompt,
            assistant: "",
        },
        { streaming: true },
    );
    historyListEl.prepend(turn);
    return { turn, ai };
}

export async function loadHistory() {
    try {
        const res = await fetch("/api/history");
        if (!res.ok) return;
        const data = await res.json();
        renderHistory(data.history || []);
    } catch (_) {}
}

export function initHistory() {
    clearHistoryBtn.addEventListener("click", async () => {
        try {
            const res = await fetch("/api/history/clear", { method: "POST" });
            if (res.ok) {
                renderHistory([]);
                setStatus("History cleared.", "idle");
            }
        } catch (e) {
            setStatus("Error: " + e.message, "error");
        }
    });
}
