const http = require("http");
const fs = require("fs");
const path = require("path");
const { execFile } = require("child_process");

const PORT = 8090;
const LLAMA_URL = "http://127.0.0.1:8080/v1/chat/completions";
const MODEL_NAME = "qwen3-1.7b";
const MAX_TOKENS = 220;
const MAX_HISTORY_PAIRS = 3;
const PIPER_BIN = "/opt/piper/piper/piper";
const VOICES_DIR = "/opt/piper/voices";
const WHISPER_BIN = path.join(process.env.HOME || "", "whisper.cpp/build/bin/whisper-cli");
const WHISPER_MODEL = path.join(process.env.HOME || "", "whisper.cpp/models/ggml-base.bin");
const TMP_DIR = "/data/data/com.termux/files/usr/tmp";
const HTML_PATH = path.join(__dirname, "index.html");
const HISTORY_PATH = path.join(__dirname, "history.json");
const PROMPTS_PATH = path.join(__dirname, "prompts.json");

const VOICE_MAP = {
  ru: path.join(VOICES_DIR, "ru_RU-irina-medium.onnx"),
  en: path.join(VOICES_DIR, "en_US-lessac-medium.onnx"),
  en_gb: path.join(VOICES_DIR, "en_GB-jenny_dioco-medium.onnx"),
  en_gb_m: path.join(VOICES_DIR, "en_GB-northern_english_male-medium.onnx"),
  fr: path.join(VOICES_DIR, "fr_FR-siwis-medium.onnx"),
  el: path.join(VOICES_DIR, "el_GR-rapunzelina-low.onnx"),
  es: path.join(VOICES_DIR, "es_ES-carlfm-x_low.onnx")
};

const LANG_NAMES = {
  ru: "Russian",
  en: "English",
  fr: "French",
  el: "Greek",
  es: "Spanish"
};

function normalizePairs(rawPairs) {
  if (!Array.isArray(rawPairs)) return [];
  const valid = rawPairs.filter(
    (p) =>
      p &&
      typeof p.user === "string" &&
      typeof p.assistant === "string" &&
      p.user.trim() &&
      p.assistant.trim()
  );
  return valid.slice(-MAX_HISTORY_PAIRS).map((p, idx) => ({
    id: p.id || `${Date.now()}-${idx}`,
    lang: typeof p.lang === "string" ? p.lang : "ru",
    source: p.source === "voice" ? "voice" : "text",
    ts: typeof p.ts === "string" ? p.ts : new Date().toISOString(),
    user: p.user,
    assistant: p.assistant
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
        pairs: normalizePairs(raw.pairs)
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
            assistant: a.content
          });
        }
      }
      return {
        lang: typeof raw.lang === "string" ? raw.lang : null,
        pairs: migrated.slice(-MAX_HISTORY_PAIRS)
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
      .filter((item) => item && typeof item.text === "string" && item.text.trim())
      .map((item, idx) => ({
        id: typeof item.id === "string" && item.id ? item.id : `p-${Date.now()}-${idx}`,
        text: item.text.trim()
      }));
  } catch (_) {
    return [];
  }
}

function saveSavedPrompts(list) {
  fs.writeFileSync(PROMPTS_PATH, JSON.stringify(list, null, 2), "utf8");
}

let savedPrompts = loadSavedPrompts();

function appendHistoryPair(lang, userText, assistantText, source = "text") {
  if (historyState.lang && historyState.lang !== lang) {
    historyState.pairs = [];
  }
  historyState.lang = lang;
  historyState.pairs.push({
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    lang,
    source: source === "voice" ? "voice" : "text",
    ts: new Date().toISOString(),
    user: userText,
    assistant: assistantText
  });
  if (historyState.pairs.length > MAX_HISTORY_PAIRS) {
    historyState.pairs = historyState.pairs.slice(-MAX_HISTORY_PAIRS);
  }
  saveHistoryState(historyState);
}

function clearHistoryState() {
  historyState = { lang: null, pairs: [] };
  saveHistoryState(historyState);
}

function pairsToChatMessages(pairs) {
  const msgs = [];
  for (const p of pairs) {
    msgs.push({ role: "user", content: p.user });
    msgs.push({ role: "assistant", content: p.assistant });
  }
  return msgs;
}

function normalizeLang(lang) {
  return VOICE_MAP[lang] ? lang : "ru";
}

function toSpeechLang(safeLang) {
  return safeLang.startsWith("en") ? "en" : safeLang;
}

function runCmd(cmd, args) {
  return new Promise((resolve, reject) => {
    execFile(cmd, args, { maxBuffer: 1024 * 1024 * 20 }, (err, stdout, stderr) => {
      if (err) return reject(new Error(stderr || err.message));
      resolve(stdout);
    });
  });
}

function cleanDisplayText(text) {
  return text
    .replace(/<think>[\s\S]*?<\/think>/gi, "")
    .replace(/<think>[\s\S]*$/gi, "")
    .replace(/^\s*\n+/, "")
    .trim();
}

function sterilizeForSpeech(text) {
  let out = cleanDisplayText(text);

  // [текст](url) -> текст
  out = out.replace(/\[([^\]]+)\]\([^)]+\)/g, "$1");
  // Заголовки # ...
  out = out.replace(/^\s{0,3}#{1,6}\s+/gm, "");
  // Маркеры списков -, *, + и нумерованных списков 1.
  out = out.replace(/^\s*[-*+]\s+/gm, "");
  out = out.replace(/^\s*\d+[.)]\s+/gm, "");
  // Блоки кода и inline-код
  out = out.replace(/```[\s\S]*?```/g, " ");
  out = out.replace(/`+/g, "");
  // Жирный и курсив со звёздочками или подчёркиваниями
  out = out.replace(/\*\*([^*]+)\*\*/g, "$1");
  out = out.replace(/__([^_]+)__/g, "$1");
  out = out.replace(/\*([^*\n]+)\*/g, "$1");
  out = out.replace(/_([^_\n]+)_/g, "$1");
  // Оставшиеся одиночные/двойные звёздочки, решётки, тильды, пайпы
  out = out.replace(/[*#_~|<>]+/g, " ");
  // Эмодзи и пиктограммы (Unicode Pictographic)
  out = out.replace(/\p{Extended_Pictographic}/gu, " ");
  // Нормализация пробелов и переводов строк для естественной речи
  out = out.replace(/\n+/g, ". ");
  out = out.replace(/([.!?])\s*\1+/g, "$1");
  out = out.replace(/\s{2,}/g, " ").trim();

  return out;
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

function cleanTranscript(raw) {
  return raw
    .split("\n")
    .map((line) => line.replace(/^\[[0-9:.]+\s*-->\s*[0-9:.]+\]\s*/g, "").trim())
    .filter(Boolean)
    .join(" ")
    .replace(/\s+/g, " ")
    .trim();
}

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

function buildLlmMessages(cleanPrompt, safeLang) {
  const langLabel = LANG_NAMES[toSpeechLang(safeLang)] || "Russian";
  const contextMessages =
    historyState.lang === safeLang
      ? pairsToChatMessages(historyState.pairs)
      : [];

  return [
    {
      role: "system",
      content: `You are a helpful assistant. Answer the user's message directly in ${langLabel}; do not repeat or echo the user's words unless asked. Write clear, well-structured responses; light formatting like bold text or short bullet points is fine when helpful.`
    },
    ...contextMessages,
    {
      role: "user",
      content: cleanPrompt + " /no_think"
    }
  ];
}

async function synthesizeSpeech(rawOrDisplayText, voiceModel) {
  const sterileText = sterilizeForSpeech(rawOrDisplayText);
  if (!sterileText) {
    throw new Error("Empty speech text after sterilization");
  }

  const txtPath = path.join(TMP_DIR, "web_reply.txt");
  const wavPath = path.join(TMP_DIR, "web_reply.wav");
  const mp3Path = path.join(TMP_DIR, "web_reply.mp3");
  fs.writeFileSync(txtPath, sterileText, "utf8");

  const piperCmd = 'export LD_LIBRARY_PATH=/opt/piper/piper:${LD_LIBRARY_PATH:-} && "' +
    PIPER_BIN + '" --model "' + voiceModel + '" --output_file "' + wavPath + '" < "' + txtPath + '"';
  await runCmd("proot-distro", ["login", "debian", "--", "/bin/bash", "-c", piperCmd]);

  await runCmd("ffmpeg", [
    "-y",
    "-i", wavPath,
    "-codec:a", "libmp3lame",
    "-q:a", "4",
    mp3Path
  ]);

  return "/audio.mp3";
}

function initNdjsonStream(res) {
  res.writeHead(200, {
    "Content-Type": "application/x-ndjson; charset=utf-8",
    "Cache-Control": "no-cache, no-transform",
    "X-Accel-Buffering": "no"
  });

  return (obj) => {
    if (!res.writableEnded) {
      res.write(JSON.stringify(obj) + "\n");
    }
  };
}

async function runStreamingPipeline({ prompt, lang, source = "text", transcript = null, sendEvent, res }) {
  const safeLang = normalizeLang(lang);
  const voiceModel = VOICE_MAP[safeLang];
  const cleanPrompt = String(prompt || "").trim();

  if (typeof transcript === "string") {
    sendEvent({ type: "transcribed", transcript: cleanPrompt, lang: safeLang, source: "voice" });
  }

  sendEvent({ type: "stage", stage: "llm", label: "llama.cpp: generating reply..." });

  const llmResp = await fetch(LLAMA_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model: MODEL_NAME,
      max_tokens: MAX_TOKENS,
      temperature: 0.7,
      repeat_penalty: 1.15,
      stream: true,
      messages: buildLlmMessages(cleanPrompt, safeLang)
    })
  });

  if (!llmResp.ok || !llmResp.body) {
    throw new Error("llama-server stream returned status " + llmResp.status);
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
          if (visiblePiece) {
            sendEvent({ type: "delta", text: visiblePiece });
          }
        }
      }
    }
  }

  const tailPiece = filter.flush();
  if (tailPiece) {
    sendEvent({ type: "delta", text: tailPiece });
  }

  const displayText = cleanDisplayText(streamedRaw);
  if (!displayText) {
    throw new Error("Model returned an empty response");
  }

  appendHistoryPair(safeLang, cleanPrompt, displayText, source);

  sendEvent({
    type: "tts_start",
    stage: "tts",
    label: "Piper: synthesizing voice...",
    reply: displayText
  });
  const audioUrl = await synthesizeSpeech(displayText, voiceModel);

  sendEvent({
    type: "done",
    transcript: cleanPrompt,
    reply: displayText,
    audioUrl,
    history: historyState.pairs
  });
  res.end();
}

const server = http.createServer(async (req, res) => {
  if (req.method === "GET" && req.url === "/") {
    res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
    return fs.createReadStream(HTML_PATH).pipe(res);
  }

  if (req.method === "GET" && req.url === "/api/prompts") {
    res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
    return res.end(JSON.stringify({ prompts: savedPrompts }));
  }

  if (req.method === "POST" && req.url === "/api/prompts") {
    try {
      const parsed = await readJsonBody(req);
      const text = typeof parsed.text === "string" ? parsed.text.trim() : "";
      if (!text) {
        res.writeHead(400, { "Content-Type": "application/json; charset=utf-8" });
        return res.end(JSON.stringify({ error: "Empty prompt text" }));
      }
      const item = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        text
      };
      savedPrompts.unshift(item);
      saveSavedPrompts(savedPrompts);
      res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
      return res.end(JSON.stringify({ ok: true, prompt: item, prompts: savedPrompts }));
    } catch (err) {
      res.writeHead(400, { "Content-Type": "application/json; charset=utf-8" });
      return res.end(JSON.stringify({ error: err.message }));
    }
  }

  if (req.method === "POST" && req.url === "/api/prompts/delete") {
    try {
      const parsed = await readJsonBody(req);
      const id = typeof parsed.id === "string" ? parsed.id : "";
      if (!id) {
        res.writeHead(400, { "Content-Type": "application/json; charset=utf-8" });
        return res.end(JSON.stringify({ error: "Missing prompt id" }));
      }
      savedPrompts = savedPrompts.filter((p) => p.id !== id);
      saveSavedPrompts(savedPrompts);
      res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
      return res.end(JSON.stringify({ ok: true, prompts: savedPrompts }));
    } catch (err) {
      res.writeHead(400, { "Content-Type": "application/json; charset=utf-8" });
      return res.end(JSON.stringify({ error: err.message }));
    }
  }

  if (req.method === "GET" && req.url === "/api/history") {
    res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
    return res.end(JSON.stringify({ lang: historyState.lang, history: historyState.pairs }));
  }

  if (req.method === "POST" && req.url === "/api/history/clear") {
    clearHistoryState();
    res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
    return res.end(JSON.stringify({ ok: true, history: [] }));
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
      "Accept-Ranges": "bytes"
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
      await runStreamingPipeline({ prompt, lang, source: "text", sendEvent, res });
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
      const rawAudioPath = path.join(TMP_DIR, "voice_input.raw");
      const wav16kPath = path.join(TMP_DIR, "voice_16k.wav");
      const sendEvent = initNdjsonStream(res);

      try {
        const audioBuf = Buffer.concat(buffers);
        if (!audioBuf.length) {
          sendEvent({ type: "error", error: "Empty audio payload" });
          return res.end();
        }

        if (!fs.existsSync(WHISPER_BIN)) {
          throw new Error("whisper-cli not found: " + WHISPER_BIN);
        }
        if (!fs.existsSync(WHISPER_MODEL)) {
          throw new Error("Whisper model not found: " + WHISPER_MODEL);
        }

        const headerLang = String(req.headers["x-lang"] || "ru").toLowerCase();
        const safeLang = normalizeLang(headerLang);

        sendEvent({ type: "stage", stage: "stt", label: "whisper.cpp: transcribing audio..." });

        fs.writeFileSync(rawAudioPath, audioBuf);

        await runCmd("ffmpeg", [
          "-y",
          "-i", rawAudioPath,
          "-ar", "16000",
          "-ac", "1",
          "-c:a", "pcm_s16le",
          wav16kPath
        ]);

        const whisperOut = await runCmd(WHISPER_BIN, [
          "-m", WHISPER_MODEL,
          "-l", toSpeechLang(safeLang),
          "-nt",
          "-f", wav16kPath
        ]);

        const transcript = cleanTranscript(whisperOut);
        if (!transcript) {
          throw new Error("Could not transcribe speech (empty transcript)");
        }

        await runStreamingPipeline({
          prompt: transcript,
          lang: safeLang,
          source: "voice",
          transcript,
          sendEvent,
          res
        });
      } catch (err) {
        sendEvent({ type: "error", error: err.message });
        res.end();
      } finally {
        for (const p of [rawAudioPath, wav16kPath]) {
          if (fs.existsSync(p)) {
            try { fs.unlinkSync(p); } catch (_) {}
          }
        }
      }
    });
    return;
  }

  res.writeHead(404);
  res.end("Not found");
});

server.listen(PORT, "127.0.0.1", () => {
  console.log("Voice web UI listening on http://127.0.0.1:" + PORT);
});
