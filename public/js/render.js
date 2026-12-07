import { formatTurnTime } from "./dom.js";
import { playReplyAudio } from "./player.js";

function appendInlineFormatted(container, text) {
    const tokenRegex = /(`[^`\n]+`|\*\*[^*\n]+\*\*|\*[^*\n]+\*)/g;
    let lastIdx = 0;
    let match;

    while ((match = tokenRegex.exec(text)) !== null) {
        if (match.index > lastIdx) {
            container.appendChild(
                document.createTextNode(text.slice(lastIdx, match.index)),
            );
        }
        const tok = match[0];
        if (tok.startsWith("`") && tok.endsWith("`")) {
            const codeEl = document.createElement("code");
            codeEl.textContent = tok.slice(1, -1);
            container.appendChild(codeEl);
        } else if (tok.startsWith("**") && tok.endsWith("**")) {
            const strongEl = document.createElement("strong");
            strongEl.textContent = tok.slice(2, -2);
            container.appendChild(strongEl);
        } else if (tok.startsWith("*") && tok.endsWith("*")) {
            const emEl = document.createElement("em");
            emEl.textContent = tok.slice(1, -1);
            container.appendChild(emEl);
        } else {
            container.appendChild(document.createTextNode(tok));
        }
        lastIdx = match.index + tok.length;
    }

    if (lastIdx < text.length) {
        container.appendChild(document.createTextNode(text.slice(lastIdx)));
    }
}

export function renderFormattedText(targetEl, rawText, options = {}) {
    const streaming = Boolean(options.streaming);
    targetEl.innerHTML = "";
    const text = String(rawText || "");
    const lines = text.split("\n");

    let i = 0;
    let lastBlock = null;

    while (i < lines.length) {
        const line = lines[i];
        if (!line.trim()) {
            i++;
            continue;
        }

        const ulMatch = line.match(/^\s*[-*+]\s+(.*)$/);
        if (ulMatch) {
            const ul = document.createElement("ul");
            while (i < lines.length) {
                const m = lines[i].match(/^\s*[-*+]\s+(.*)$/);
                if (!m) break;
                const li = document.createElement("li");
                appendInlineFormatted(li, m[1]);
                ul.appendChild(li);
                lastBlock = li;
                i++;
            }
            targetEl.appendChild(ul);
            continue;
        }

        const olMatch = line.match(/^\s*\d+[.)]\s+(.*)$/);
        if (olMatch) {
            const ol = document.createElement("ol");
            while (i < lines.length) {
                const m = lines[i].match(/^\s*\d+[.)]\s+(.*)$/);
                if (!m) break;
                const li = document.createElement("li");
                appendInlineFormatted(li, m[1]);
                ol.appendChild(li);
                lastBlock = li;
                i++;
            }
            targetEl.appendChild(ol);
            continue;
        }

        const p = document.createElement("p");
        const paraLines = [];
        while (
            i < lines.length &&
            lines[i].trim() &&
            !/^\s*[-*+]\s+/.test(lines[i]) &&
            !/^\s*\d+[.)]\s+/.test(lines[i])
        ) {
            paraLines.push(lines[i]);
            i++;
        }
        paraLines.forEach((pLine, idx) => {
            if (idx > 0) p.appendChild(document.createElement("br"));
            appendInlineFormatted(p, pLine);
        });
        targetEl.appendChild(p);
        lastBlock = p;
    }

    if (streaming) {
        const cursor = document.createElement("span");
        cursor.className = "streaming-cursor";
        cursor.textContent = "▍";
        if (lastBlock) {
            lastBlock.appendChild(cursor);
        } else {
            targetEl.appendChild(cursor);
        }
    }
}

export function createTurnCard(pair, options = {}) {
    const streaming = Boolean(options.streaming);
    const turn = document.createElement("div");
    turn.className = "turn-card";

    const turnHeader = document.createElement("div");
    turnHeader.className = "turn-header";

    const turnLang = document.createElement("span");
    turnLang.className = "turn-lang";
    turnLang.textContent = pair.lang || "";

    const turnTime = document.createElement("span");
    turnTime.textContent = formatTurnTime(pair.ts);

    if (turnLang.textContent) turnHeader.appendChild(turnLang);
    if (turnTime.textContent) turnHeader.appendChild(turnTime);
    if (turnHeader.childNodes.length > 0) {
        turn.appendChild(turnHeader);
    }

    const userMsg = document.createElement("div");
    userMsg.className = "msg user";
    const userMeta = document.createElement("div");
    userMeta.className = "msg-meta";
    userMeta.appendChild(document.createTextNode("You"));
    if (pair.source === "voice") {
        const tag = document.createElement("span");
        tag.className = "msg-tag";
        tag.textContent = "(voice)";
        userMeta.appendChild(tag);
    }
    const userText = document.createElement("div");
    userText.className = "msg-text";
    userText.textContent = pair.user || "";
    userMsg.appendChild(userMeta);
    userMsg.appendChild(userText);

    const aiMsg = document.createElement("div");
    aiMsg.className = "msg assistant";
    const aiMeta = document.createElement("div");
    aiMeta.className = "msg-meta";
    aiMeta.appendChild(document.createTextNode("AI Reply"));
    if (pair.audioUrl && !streaming) {
        const playBtn = document.createElement("button");
        playBtn.type = "button";
        playBtn.className = "mini-btn";
        playBtn.textContent = "▶ Play";
        playBtn.title = "Play reply audio";
        playBtn.addEventListener("click", () => {
            playReplyAudio(pair.audioUrl);
        });
        aiMeta.appendChild(playBtn);
    }
    const aiText = document.createElement("div");
    aiText.className = "msg-text";

    let buffer = String(pair.assistant || "");
    renderFormattedText(aiText, buffer, { streaming });

    const aiController = {
        el: aiText,
        append(chunk) {
            buffer += chunk;
            renderFormattedText(aiText, buffer, { streaming: true });
        },
        setFinal(finalText, keepStreaming = false) {
            if (typeof finalText === "string" && finalText) {
                buffer = finalText;
            }
            renderFormattedText(aiText, buffer, { streaming: keepStreaming });
        },
        getText() {
            return buffer;
        },
    };

    aiMsg.appendChild(aiMeta);
    aiMsg.appendChild(aiText);

    turn.appendChild(userMsg);
    turn.appendChild(aiMsg);

    return { turn, ai: aiController };
}
