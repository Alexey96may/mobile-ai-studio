const fs = require("fs");
const path = require("path");
const { PIPER_BIN, TMP_DIR, runCmd } = require("./config");
const { cleanDisplayText } = require("./llm");

function sterilizeForSpeech(text) {
    let out = cleanDisplayText(text);

    out = out.replace(/\[([^\]]+)\]\([^)]+\)/g, "$1");
    out = out.replace(/^\s{0,3}#{1,6}\s+/gm, "");
    out = out.replace(/^\s*[-*+]\s+/gm, "");
    out = out.replace(/^\s*\d+[.)]\s+/gm, "");
    out = out.replace(/```[\s\S]*?```/g, " ");
    out = out.replace(/`+/g, "");
    out = out.replace(/\*\*([^*]+)\*\*/g, "$1");
    out = out.replace(/__([^_]+)__/g, "$1");
    out = out.replace(/\*([^*\n]+)\*/g, "$1");
    out = out.replace(/_([^_\n]+)_/g, "$1");
    out = out.replace(/[*#_~|<>]+/g, " ");
    out = out.replace(/\p{Extended_Pictographic}/gu, " ");
    out = out.replace(/\n+/g, ". ");
    out = out.replace(/([.!?])\s*\1+/g, "$1");
    out = out.replace(/\s{2,}/g, " ").trim();

    return out;
}

async function synthesizeSpeech(rawOrDisplayText, voiceModel, turnId) {
    const sterileText = sterilizeForSpeech(rawOrDisplayText);
    if (!sterileText) {
        throw new Error("Empty speech text after sterilization");
    }

    const safeTurnId = String(
        turnId || `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    ).replace(/[^a-zA-Z0-9_-]/g, "");
    if (!safeTurnId) {
        throw new Error("Invalid turnId for TTS synthesis");
    }

    fs.mkdirSync(TMP_DIR, { recursive: true });
    const txtPath = path.join(TMP_DIR, `${safeTurnId}.txt`);
    const wavPath = path.join(TMP_DIR, `${safeTurnId}.wav`);
    const mp3Path = path.join(TMP_DIR, `${safeTurnId}.mp3`);
    fs.writeFileSync(txtPath, sterileText, "utf8");

    try {
        const piperCmd =
            'export LD_LIBRARY_PATH=/opt/piper/piper:${LD_LIBRARY_PATH:-} && "' +
            PIPER_BIN +
            '" --model "' +
            voiceModel +
            '" --output_file "' +
            wavPath +
            '" < "' +
            txtPath +
            '"';
        await runCmd("proot-distro", [
            "login",
            "debian",
            "--",
            "/bin/bash",
            "-c",
            piperCmd,
        ]);

        await runCmd("ffmpeg", [
            "-y",
            "-i",
            wavPath,
            "-codec:a",
            "libmp3lame",
            "-q:a",
            "4",
            mp3Path,
        ]);
    } finally {
        try {
            if (fs.existsSync(txtPath)) fs.unlinkSync(txtPath);
        } catch (_) {}
        try {
            if (fs.existsSync(wavPath)) fs.unlinkSync(wavPath);
        } catch (_) {}
    }

    return `/audio/${safeTurnId}.mp3`;
}

module.exports = {
    sterilizeForSpeech,
    synthesizeSpeech,
};
