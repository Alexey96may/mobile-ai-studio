import {
    sendBtn,
    recBtn,
    langSelectEl,
    clearHistoryBtn,
    addPromptBtn,
    newPromptInputEl,
    promptsListEl,
} from "./dom.js";

export const uiState = {
    isRecording: false,
    discardRecording: false,
    isBusy: false,
};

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
