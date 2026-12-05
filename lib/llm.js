const {
    LLAMA_URL,
    MODEL_NAME,
    MAX_TOKENS,
    LANG_NAMES,
    toSpeechLang,
} = require("./config");
const { getHistoryState, pairsToChatMessages } = require("./storage");

function cleanDisplayText(text) {
    return text
        .replace(/<think>[\s\S]*?<\/think>/gi, "")
        .replace(/<think>[\s\S]*$/gi, "")
        .replace(/^\s*\n+/, "")
        .trim();
}

function createThinkFilter() {
    let buffer = "";
    let inThink = false;

    function push(chunk) {
        if (!chunk) return "";
        buffer += chunk;
        let out = "";

        while (buffer.length > 0) {
            if (!inThink) {
                const openIdx = buffer.toLowerCase().indexOf("<think>");
                if (openIdx === -1) {
                    const keep = Math.min(buffer.length, 7);
                    const safeLen = buffer.length - keep;
                    if (safeLen > 0) {
                        out += buffer.slice(0, safeLen);
                        buffer = buffer.slice(safeLen);
                    }
                    break;
                }
                out += buffer.slice(0, openIdx);
                buffer = buffer.slice(openIdx + 7);
                inThink = true;
            } else {
                const closeIdx = buffer.toLowerCase().indexOf("</think>");
                if (closeIdx === -1) {
                    buffer = buffer.slice(-8);
                    break;
                }
                buffer = buffer.slice(closeIdx + 8);
                inThink = false;
            }
        }

        return out;
    }

    function flush() {
        const rest = inThink ? "" : buffer;
        buffer = "";
        inThink = false;
        return rest;
    }

    return { push, flush };
}

function buildLlmMessages(cleanPrompt, safeLang) {
    const historyState = getHistoryState();
    const langLabel = LANG_NAMES[toSpeechLang(safeLang)] || "Russian";
    const contextMessages =
        historyState.lang === safeLang
            ? pairsToChatMessages(historyState.pairs)
            : [];

    return [
        {
            role: "system",
            content: `You are a helpful assistant. Answer the user's message directly in ${langLabel}; do not repeat or echo the user's words unless asked. Write clear, well-structured responses; light formatting like bold text or short bullet points is fine when helpful.`,
        },
        ...contextMessages,
        {
            role: "user",
            content: cleanPrompt + " /no_think",
        },
    ];
}

async function streamLlmReply({ cleanPrompt, safeLang, onDelta }) {
    const llmResp = await fetch(LLAMA_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
            model: MODEL_NAME,
            max_tokens: MAX_TOKENS,
            temperature: 0.7,
            repeat_penalty: 1.15,
            stream: true,
            messages: buildLlmMessages(cleanPrompt, safeLang),
        }),
    });

    if (!llmResp.ok || !llmResp.body) {
        throw new Error(
            "llama-server stream returned status " + llmResp.status,
        );
    }

    const filter = createThinkFilter();
    let streamedRaw = "";
    const reader = llmResp.body.getReader();
    const decoder = new TextDecoder("utf-8");
    let sseBuffer = "";

    while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        sseBuffer += decoder.decode(value, { stream: true });

        const parts = sseBuffer.split("\n\n");
        sseBuffer = parts.pop() || "";

        for (const part of parts) {
            const lines = part.split("\n");
            for (const line of lines) {
                const trimmed = line.trim();
                if (!trimmed.startsWith("data:")) continue;
                const payload = trimmed.slice(5).trim();
                if (!payload || payload === "[DONE]") continue;

                let parsed;
                try {
                    parsed = JSON.parse(payload);
                } catch (_) {
                    continue;
                }

                const delta =
                    parsed &&
                    parsed.choices &&
                    parsed.choices[0] &&
                    parsed.choices[0].delta &&
                    typeof parsed.choices[0].delta.content === "string"
                        ? parsed.choices[0].delta.content
                        : "";

                if (delta) {
                    streamedRaw += delta;
                    const visiblePiece = filter.push(delta);
                    if (visiblePiece && onDelta) {
                        onDelta(visiblePiece);
                    }
                }
            }
        }
    }

    const tailPiece = filter.flush();
    if (tailPiece && onDelta) {
        onDelta(tailPiece);
    }

    const displayText = cleanDisplayText(streamedRaw);
    if (!displayText) {
        throw new Error("Model returned an empty response");
    }

    return displayText;
}

module.exports = {
    cleanDisplayText,
    createThinkFilter,
    buildLlmMessages,
    streamLlmReply,
};
