const http = require("http");
const fs = require("fs");
const path = require("path");

const {
    PORT,
    HOST,
    TMP_DIR,
    VOICE_MAP,
    normalizeLang,
} = require("./lib/config");
const {
    getHistoryState,
    appendHistoryPair,
    clearHistoryState,
    getSavedPrompts,
    addSavedPrompt,
    deleteSavedPrompt,
} = require("./lib/storage");
const { streamLlmReply } = require("./lib/llm");
const { transcribeAudio } = require("./lib/stt");
const { synthesizeSpeech } = require("./lib/tts");
const { serveStaticFile } = require("./lib/static");

function readJsonBody(req) {
    return new Promise((resolve, reject) => {
        let body = "";
        req.on("data", (chunk) => (body += chunk));
        req.on("end", () => {
            try {
                resolve(JSON.parse(body || "{}"));
            } catch (err) {
                reject(err);
            }
        });
        req.on("error", reject);
    });
}

function initNdjsonStream(res) {
    res.writeHead(200, {
        "Content-Type": "application/x-ndjson; charset=utf-8",
        "Cache-Control": "no-cache, no-transform",
        "X-Accel-Buffering": "no",
    });

    return (obj) => {
        if (!res.writableEnded) {
            res.write(JSON.stringify(obj) + "\n");
        }
    };
}

async function runStreamingPipeline({
    prompt,
    lang,
    source = "text",
    transcript = null,
    sendEvent,
    res,
}) {
    const safeLang = normalizeLang(lang);
    const voiceModel = VOICE_MAP[safeLang];
    const cleanPrompt = String(prompt || "").trim();

    if (typeof transcript === "string") {
        sendEvent({
            type: "transcribed",
            transcript: cleanPrompt,
            lang: safeLang,
            source: "voice",
        });
    }

    sendEvent({
        type: "stage",
        stage: "llm",
        label: "llama.cpp: generating reply...",
    });

    const displayText = await streamLlmReply({
        cleanPrompt,
        safeLang,
        onDelta: (visiblePiece) =>
            sendEvent({ type: "delta", text: visiblePiece }),
    });

    const turnId = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

    sendEvent({
        type: "tts_start",
        stage: "tts",
        label: "Piper: synthesizing voice...",
        reply: displayText,
    });

    let audioUrl = null;
    try {
        audioUrl = await synthesizeSpeech(displayText, voiceModel, turnId);
    } catch (err) {
        console.error("TTS synthesis failed:", err.message);
        audioUrl = null;
    }

    const updatedHistory = appendHistoryPair(
        safeLang,
        cleanPrompt,
        displayText,
        source,
        audioUrl,
        turnId,
    );

    sendEvent({
        type: "done",
        transcript: cleanPrompt,
        reply: displayText,
        audioUrl,
        history: updatedHistory.pairs,
    });
    res.end();
}

const server = http.createServer(async (req, res) => {
    if (req.method === "GET" && req.url === "/api/prompts") {
        res.writeHead(200, {
            "Content-Type": "application/json; charset=utf-8",
        });
        return res.end(JSON.stringify({ prompts: getSavedPrompts() }));
    }

    if (req.method === "POST" && req.url === "/api/prompts") {
        try {
            const parsed = await readJsonBody(req);
            const text =
                typeof parsed.text === "string" ? parsed.text.trim() : "";
            if (!text) {
                res.writeHead(400, {
                    "Content-Type": "application/json; charset=utf-8",
                });
                return res.end(JSON.stringify({ error: "Empty prompt text" }));
            }
            const item = addSavedPrompt(text);
            res.writeHead(200, {
                "Content-Type": "application/json; charset=utf-8",
            });
            return res.end(
                JSON.stringify({
                    ok: true,
                    prompt: item,
                    prompts: getSavedPrompts(),
                }),
            );
        } catch (err) {
            res.writeHead(400, {
                "Content-Type": "application/json; charset=utf-8",
            });
            return res.end(JSON.stringify({ error: err.message }));
        }
    }

    if (req.method === "POST" && req.url === "/api/prompts/delete") {
        try {
            const parsed = await readJsonBody(req);
            const id = typeof parsed.id === "string" ? parsed.id : "";
            if (!id) {
                res.writeHead(400, {
                    "Content-Type": "application/json; charset=utf-8",
                });
                return res.end(JSON.stringify({ error: "Missing prompt id" }));
            }
            const prompts = deleteSavedPrompt(id);
            res.writeHead(200, {
                "Content-Type": "application/json; charset=utf-8",
            });
            return res.end(JSON.stringify({ ok: true, prompts }));
        } catch (err) {
            res.writeHead(400, {
                "Content-Type": "application/json; charset=utf-8",
            });
            return res.end(JSON.stringify({ error: err.message }));
        }
    }

    if (req.method === "GET" && req.url === "/api/history") {
        const historyState = getHistoryState();
        res.writeHead(200, {
            "Content-Type": "application/json; charset=utf-8",
        });
        return res.end(
            JSON.stringify({
                lang: historyState.lang,
                history: historyState.pairs,
            }),
        );
    }

    if (req.method === "POST" && req.url === "/api/history/clear") {
        const { pairs } = getHistoryState();
        const resolvedTmpDir = path.resolve(TMP_DIR);
        for (const pair of pairs) {
            if (
                typeof pair.audioUrl === "string" &&
                pair.audioUrl.startsWith("/audio/")
            ) {
                const fileName = pair.audioUrl
                    .slice("/audio/".length)
                    .split("?")[0];
                if (/^[a-zA-Z0-9_-]+\.mp3$/.test(fileName)) {
                    const mp3Path = path.resolve(resolvedTmpDir, fileName);
                    if (mp3Path.startsWith(resolvedTmpDir + path.sep)) {
                        try {
                            if (fs.existsSync(mp3Path)) {
                                fs.unlinkSync(mp3Path);
                            }
                        } catch (_) {}
                    }
                }
            }
        }
        clearHistoryState();
        res.writeHead(200, {
            "Content-Type": "application/json; charset=utf-8",
        });
        return res.end(JSON.stringify({ ok: true, history: [] }));
    }

    const urlPath = (req.url || "").split("?")[0];

    if (req.method === "GET" && urlPath.startsWith("/audio/")) {
        const fileName = urlPath.slice("/audio/".length);
        if (!/^[a-zA-Z0-9_-]+\.mp3$/.test(fileName)) {
            res.writeHead(400);
            return res.end("Invalid audio filename");
        }
        const resolvedTmpDir = path.resolve(TMP_DIR);
        const mp3Path = path.resolve(resolvedTmpDir, fileName);
        if (!mp3Path.startsWith(resolvedTmpDir + path.sep)) {
            res.writeHead(403);
            return res.end("Forbidden");
        }
        if (!fs.existsSync(mp3Path)) {
            res.writeHead(404);
            return res.end("No audio");
        }
        const stat = fs.statSync(mp3Path);
        res.writeHead(200, {
            "Content-Type": "audio/mpeg",
            "Content-Length": stat.size,
            "Accept-Ranges": "bytes",
        });
        return fs.createReadStream(mp3Path).pipe(res);
    }

    if (req.method === "GET" && req.url.startsWith("/audio.mp3")) {
        const mp3Path = path.join(TMP_DIR, "web_reply.mp3");
        if (!fs.existsSync(mp3Path)) {
            res.writeHead(404);
            return res.end("No audio");
        }
        const stat = fs.statSync(mp3Path);
        res.writeHead(200, {
            "Content-Type": "audio/mpeg",
            "Content-Length": stat.size,
            "Accept-Ranges": "bytes",
        });
        return fs.createReadStream(mp3Path).pipe(res);
    }

    if (req.method === "POST" && req.url === "/api/ask-stream") {
        const sendEvent = initNdjsonStream(res);
        try {
            const parsed = await readJsonBody(req);
            const prompt = parsed.prompt;
            const lang = parsed.lang || "ru";
            if (!prompt || !prompt.trim()) {
                sendEvent({ type: "error", error: "Empty prompt" });
                return res.end();
            }
            await runStreamingPipeline({
                prompt,
                lang,
                source: "text",
                sendEvent,
                res,
            });
        } catch (err) {
            sendEvent({ type: "error", error: err.message });
            res.end();
        }
        return;
    }

    if (req.method === "POST" && req.url === "/api/voice") {
        const buffers = [];
        req.on("data", (chunk) => buffers.push(chunk));
        req.on("end", async () => {
            const sendEvent = initNdjsonStream(res);
            try {
                const audioBuf = Buffer.concat(buffers);
                const headerLang = String(
                    req.headers["x-lang"] || "ru",
                ).toLowerCase();
                const safeLang = normalizeLang(headerLang);

                sendEvent({
                    type: "stage",
                    stage: "stt",
                    label: "whisper.cpp: transcribing audio...",
                });
                const transcript = await transcribeAudio(audioBuf, safeLang);

                await runStreamingPipeline({
                    prompt: transcript,
                    lang: safeLang,
                    source: "voice",
                    transcript,
                    sendEvent,
                    res,
                });
            } catch (err) {
                sendEvent({ type: "error", error: err.message });
                res.end();
            }
        });
        return;
    }

    if (req.method === "GET" && serveStaticFile(req.url, res)) {
        return;
    }

    res.writeHead(404);
    res.end("Not found");
});

server.listen(PORT, HOST, () => {
    console.log("Voice web UI listening on http://" + HOST + ":" + PORT);
});
