import {
    addPromptBtn,
    newPromptInputEl,
    promptsListEl,
    promptsCountEl,
    promptEl,
    setStatus,
} from "./dom.js";
import { uiState } from "./state.js";

let askPromptHandler = null;

export function setPromptAskHandler(fn) {
    askPromptHandler = fn;
}

export function renderPrompts(items) {
    const list = Array.isArray(items) ? items : [];
    promptsCountEl.textContent = String(list.length);
    promptsListEl.innerHTML = "";

    if (list.length === 0) {
        const empty = document.createElement("div");
        empty.className = "empty-history";
        empty.textContent = "No saved prompts yet.";
        promptsListEl.appendChild(empty);
        return;
    }

    list.forEach((item) => {
        const row = document.createElement("div");
        row.className = "prompt-item";

        const textEl = document.createElement("div");
        textEl.className = "prompt-text";
        textEl.textContent = item.text;

        const actions = document.createElement("div");
        actions.className = "prompt-actions";

        const sendItemBtn = document.createElement("button");
        sendItemBtn.type = "button";
        sendItemBtn.className = "mini-btn send-mini";
        sendItemBtn.textContent = "Send";
        sendItemBtn.disabled = uiState.isBusy;
        sendItemBtn.addEventListener("click", () => {
            promptEl.value = item.text;
            if (askPromptHandler) askPromptHandler(item.text);
        });

        const loadItemBtn = document.createElement("button");
        loadItemBtn.type = "button";
        loadItemBtn.className = "mini-btn";
        loadItemBtn.textContent = "Load";
        loadItemBtn.disabled = uiState.isBusy;
        loadItemBtn.addEventListener("click", () => {
            promptEl.value = item.text;
            promptEl.focus();
        });

        const delItemBtn = document.createElement("button");
        delItemBtn.type = "button";
        delItemBtn.className = "mini-btn del-mini";
        delItemBtn.textContent = "Delete";
        delItemBtn.disabled = uiState.isBusy;
        delItemBtn.addEventListener("click", () => deleteSavedPrompt(item.id));

        actions.appendChild(sendItemBtn);
        actions.appendChild(loadItemBtn);
        actions.appendChild(delItemBtn);

        row.appendChild(textEl);
        row.appendChild(actions);
        promptsListEl.appendChild(row);
    });
}

export async function loadPrompts() {
    try {
        const res = await fetch("/api/prompts");
        if (!res.ok) return;
        const data = await res.json();
        renderPrompts(data.prompts || []);
    } catch (_) {}
}

export async function addSavedPrompt() {
    const candidate = (newPromptInputEl.value || promptEl.value || "").trim();
    if (!candidate) return;
    try {
        const res = await fetch("/api/prompts", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ text: candidate }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Failed to save prompt");
        newPromptInputEl.value = "";
        renderPrompts(data.prompts || []);
        setStatus("Prompt saved.", "idle");
    } catch (e) {
        setStatus("Error: " + e.message, "error");
    }
}

export async function deleteSavedPrompt(id) {
    try {
        const res = await fetch("/api/prompts/delete", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ id }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Failed to delete prompt");
        renderPrompts(data.prompts || []);
        setStatus("Prompt deleted.", "idle");
    } catch (e) {
        setStatus("Error: " + e.message, "error");
    }
}

export function initPrompts() {
    addPromptBtn.addEventListener("click", addSavedPrompt);
    newPromptInputEl.addEventListener("keydown", (e) => {
        if (e.key === "Enter") {
            e.preventDefault();
            addSavedPrompt();
        }
    });
}
