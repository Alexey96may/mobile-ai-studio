const fs = require("fs");
const path = require("path");
const {
    WHISPER_BIN,
    WHISPER_MODEL,
    TMP_DIR,
    toSpeechLang,
    runCmd,
} = require("./config");

function cleanTranscript(raw) {
    return raw
        .split("\n")
        .map((line) =>
            line.replace(/^\[[0-9:.]+\s*-->\s*[0-9:.]+\]\s*/g, "").trim(),
        )
        .filter(Boolean)
        .join(" ")
        .replace(/\s+/g, " ")
        .trim();
}

async function transcribeAudio(audioBuf, safeLang) {
    if (!audioBuf || !audioBuf.length) {
        throw new Error("Empty audio payload");
    }
    if (!fs.existsSync(WHISPER_BIN)) {
        throw new Error("whisper-cli not found: " + WHISPER_BIN);
    }
    if (!fs.existsSync(WHISPER_MODEL)) {
        throw new Error("Whisper model not found: " + WHISPER_MODEL);
    }

    fs.mkdirSync(TMP_DIR, { recursive: true });
    const rawAudioPath = path.join(TMP_DIR, "voice_input.raw");
    const wav16kPath = path.join(TMP_DIR, "voice_16k.wav");

    try {
        fs.writeFileSync(rawAudioPath, audioBuf);

        await runCmd("ffmpeg", [
            "-y",
            "-i",
            rawAudioPath,
            "-ar",
            "16000",
            "-ac",
            "1",
            "-c:a",
            "pcm_s16le",
            wav16kPath,
        ]);

        const whisperOut = await runCmd(WHISPER_BIN, [
            "-m",
            WHISPER_MODEL,
            "-l",
            toSpeechLang(safeLang),
            "-nt",
            "-f",
            wav16kPath,
        ]);

        const transcript = cleanTranscript(whisperOut);
        if (!transcript) {
            throw new Error("Could not transcribe speech (empty transcript)");
        }

        return transcript;
    } finally {
        for (const p of [rawAudioPath, wav16kPath]) {
            if (fs.existsSync(p)) {
                try {
                    fs.unlinkSync(p);
                } catch (_) {}
            }
        }
    }
}

module.exports = {
    cleanTranscript,
    transcribeAudio,
};
