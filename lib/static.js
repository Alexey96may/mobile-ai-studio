const fs = require("fs");
const path = require("path");
const { ROOT_DIR } = require("./config");

const PUBLIC_DIR = path.join(ROOT_DIR, "public");

const MIME_TYPES = {
    ".html": "text/html; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".js": "application/javascript; charset=utf-8",
    ".mjs": "application/javascript; charset=utf-8",
    ".json": "application/json; charset=utf-8",
    ".svg": "image/svg+xml",
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".webp": "image/webp",
    ".ico": "image/x-icon",
    ".txt": "text/plain; charset=utf-8",
};

function getMimeType(filePath) {
    const ext = path.extname(filePath).toLowerCase();
    return MIME_TYPES[ext] || "application/octet-stream";
}

function serveStaticFile(reqPath, res) {
    const cleanUrlPath = decodeURIComponent((reqPath || "/").split("?")[0]);
    const relPath =
        cleanUrlPath === "/" ? "index.html" : cleanUrlPath.replace(/^\/+/, "");
    const resolvedPath = path.resolve(PUBLIC_DIR, relPath);
    const publicRootWithSep = PUBLIC_DIR.endsWith(path.sep)
        ? PUBLIC_DIR
        : PUBLIC_DIR + path.sep;

    if (
        resolvedPath !== PUBLIC_DIR &&
        !resolvedPath.startsWith(publicRootWithSep)
    ) {
        res.writeHead(403, { "Content-Type": "text/plain; charset=utf-8" });
        res.end("Forbidden");
        return true;
    }

    if (!fs.existsSync(resolvedPath) || !fs.statSync(resolvedPath).isFile()) {
        return false;
    }

    res.writeHead(200, {
        "Content-Type": getMimeType(resolvedPath),
        "Cache-Control": "no-cache",
    });
    fs.createReadStream(resolvedPath).pipe(res);
    return true;
}

module.exports = {
    PUBLIC_DIR,
    serveStaticFile,
};
