const os = require("os");
const path = require("path");
const { execFile } = require("child_process");

const ROOT_DIR = path.resolve(__dirname, "..");

const PORT = Number(process.env.PORT) || 8090;
const HOST = process.env.HOST || "127.0.0.1";
const LLAMA_URL =
    process.env.LLAMA_URL || "http://127.0.0.1:8080/v1/chat/completions";
const MODEL_NAME = process.env.MODEL_NAME || "qwen3-1.7b";
const MAX_TOKENS = Number(process.env.MAX_TOKENS) || 220;
const MAX_HISTORY_PAIRS = Number(process.env.MAX_HISTORY_PAIRS) || 3;

const PIPER_BIN = process.env.PIPER_BIN || "/opt/piper/piper/piper";
const VOICES_DIR = process.env.VOICES_DIR || "/opt/piper/voices";
const WHISPER_BIN =
    process.env.WHISPER_BIN ||
    path.join(process.env.HOME || "", "whisper.cpp/build/bin/whisper-cli");
const WHISPER_MODEL =
    process.env.WHISPER_MODEL ||
    path.join(process.env.HOME || "", "whisper.cpp/models/ggml-base.bin");
const TMP_DIR = process.env.APP_TMP_DIR || os.tmpdir();

const HTML_PATH = path.join(ROOT_DIR, "public", "index.html");
const HISTORY_PATH = path.join(ROOT_DIR, "history.json");
const PROMPTS_PATH = path.join(ROOT_DIR, "prompts.json");

const VOICE_MAP = {
    ru: path.join(VOICES_DIR, "ru_RU-irina-medium.onnx"),
    en: path.join(VOICES_DIR, "en_US-lessac-medium.onnx"),
    en_gb: path.join(VOICES_DIR, "en_GB-jenny_dioco-medium.onnx"),
    en_gb_m: path.join(VOICES_DIR, "en_GB-northern_english_male-medium.onnx"),
    fr: path.join(VOICES_DIR, "fr_FR-siwis-medium.onnx"),
    el: path.join(VOICES_DIR, "el_GR-rapunzelina-low.onnx"),
    es: path.join(VOICES_DIR, "es_ES-carlfm-x_low.onnx"),
};

const LANG_NAMES = {
    ru: "Russian",
    en: "English",
    fr: "French",
    el: "Greek",
    es: "Spanish",
};

function normalizeLang(lang) {
    return VOICE_MAP[lang] ? lang : "ru";
}

function toSpeechLang(safeLang) {
    return safeLang.startsWith("en") ? "en" : safeLang;
}

function runCmd(cmd, args) {
    return new Promise((resolve, reject) => {
        execFile(
            cmd,
            args,
            { maxBuffer: 1024 * 1024 * 20 },
            (err, stdout, stderr) => {
                if (err) return reject(new Error(stderr || err.message));
                resolve(stdout);
            },
        );
    });
}

module.exports = {
    ROOT_DIR,
    PORT,
    HOST,
    LLAMA_URL,
    MODEL_NAME,
    MAX_TOKENS,
    MAX_HISTORY_PAIRS,
    PIPER_BIN,
    VOICES_DIR,
    WHISPER_BIN,
    WHISPER_MODEL,
    TMP_DIR,
    HTML_PATH,
    HISTORY_PATH,
    PROMPTS_PATH,
    VOICE_MAP,
    LANG_NAMES,
    normalizeLang,
    toSpeechLang,
    runCmd,
};
