import { initPlayer } from "./player.js";
import { initPrompts, setPromptAskHandler, loadPrompts } from "./prompts.js";
import { initHistory, loadHistory } from "./history.js";
import { initRecorder } from "./recorder.js";
import { askPrompt, sendVoiceBlob, initApiControls } from "./api.js";

setPromptAskHandler(askPrompt);
initPlayer(askPrompt);
initPrompts();
initHistory();
initRecorder(sendVoiceBlob);
initApiControls();

loadPrompts();
loadHistory();
