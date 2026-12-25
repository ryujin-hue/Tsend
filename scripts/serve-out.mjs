import { createServer } from "node:http";
import { createReadStream, existsSync, statSync } from "node:fs";
import { extname, join, normalize, resolve } from "node:path";
import {
  API_SECURITY_HEADERS,
  APP_SECURITY_HEADERS,
  MAX_VALIDATE_BYTES,
  createSlidingWindowLimiter,
  validateMediaUpload,
} from "../shared/media-security.mjs";

const OUT_DIR = resolve("out");
const PORT = Number(process.env.PORT || 3000);

const validateLimiter = createSlidingWindowLimiter({ limit: 60, windowMs: 60_000 });

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".ico": "image/x-icon",
  ".txt": "text/plain; charset=utf-8",
  ".xml": "application/xml; charset=utf-8",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
};

function sendFile(res, filePath, status = 200) {
  res.writeHead(status, {
    "Content-Type": MIME[extname(filePath).toLowerCase()] || "application/octet-stream",
    ...APP_SECURITY_HEADERS,
  });
  createReadStream(filePath).pipe(res);
}

function sendJson(res, body, status, extra = {}) {
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    ...API_SECURITY_HEADERS,
    ...extra,
  });
  res.end(JSON.stringify(body));
}

function clientKey(req) {
  const workspace = String(req.headers["x-workspace-id"] || "").trim().slice(0, 80);
  const ip = req.socket.remoteAddress || "unknown";
  return `${ip}:${workspace}`;
}

async function handleApiValidate(req, res, pathname) {
  if (!pathname.startsWith("/api/media/validate")) return false;

  if (req.method === "OPTIONS") {
    res.writeHead(204, {
      ...API_SECURITY_HEADERS,
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type, x-workspace-id",
    });
    res.end();
    return true;
  }
  if (req.method !== "POST") {
    sendJson(res, { ok: false, code: "METHOD_NOT_ALLOWED", description: "HTTP method not allowed" }, 405);
    return true;
  }

  const limit = validateLimiter.check(clientKey(req));
  if (!limit.allowed) {
    sendJson(
      res,
      { ok: false, code: "RATE_LIMITED", description: "Terlalu banyak permintaan muat naik. Cuba sebentar lagi." },
      429,
      { "Retry-After": String(limit.retryAfterSeconds) }
    );
    return true;
  }

  const contentType = String(req.headers["content-type"] || "").toLowerCase();
  if (contentType && !contentType.includes("application/octet-stream") && !contentType.includes("multipart/form-data")) {
    sendJson(res, { ok: false, code: "UNSUPPORTED_MEDIA_TYPE", description: "Content-Type tidak disokong" }, 415);
    return true;
  }

  const chunks = [];
  let total = 0;
  let tooLarge = false;
  await new Promise((resolveRead) => {
    req.on("data", (chunk) => {
      if (tooLarge) return;
      total += chunk.length;
      if (total > MAX_VALIDATE_BYTES) {
        tooLarge = true;
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", resolveRead);
    req.on("error", resolveRead);
  });

  if (tooLarge) {
    sendJson(res, { ok: false, code: "FILE_TOO_LARGE", description: "Fail melebihi had saiz (gambar 10MB, video 50MB)." }, 413);
    return true;
  }

  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.length;
  }

  const result = validateMediaUpload(bytes);
  if (!result.ok) {
    sendJson(res, { ok: false, code: result.code, description: result.description }, result.status || 400);
    return true;
  }
  sendJson(res, { ok: true, media: result.media }, 200);
  return true;
}

async function handleRequest(req, res) {
  const url = new URL(req.url || "/", `http://${req.headers.host || "localhost"}`);
  let pathname;
  try {
    pathname = decodeURIComponent(url.pathname);
  } catch {
    res.writeHead(400, { ...API_SECURITY_HEADERS }).end("Bad request");
    return;
  }

  if (await handleApiValidate(req, res, pathname)) return;

  const safePath = normalize(pathname).replace(/^(\.\.[/\\])+/, "");
  const target = join(OUT_DIR, safePath);

  if (existsSync(target) && statSync(target).isDirectory()) {
    if (!pathname.endsWith("/")) {
      res.writeHead(308, { Location: `${pathname}/${url.search}`, ...APP_SECURITY_HEADERS });
      res.end();
      return;
    }
    const indexFile = join(target, "index.html");
    if (existsSync(indexFile)) {
      sendFile(res, indexFile);
      return;
    }
  }

  if (existsSync(target) && statSync(target).isFile()) {
    sendFile(res, target);
    return;
  }

  if (existsSync(`${target}.html`)) {
    sendFile(res, `${target}.html`);
    return;
  }

  const notFound = join(OUT_DIR, "404.html");
  if (existsSync(notFound)) {
    sendFile(res, notFound, 404);
    return;
  }
  res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8", ...APP_SECURITY_HEADERS }).end("Not found");
}

const server = createServer((req, res) => {
  handleRequest(req, res).catch(() => {
    if (!res.headersSent) {
      res.writeHead(500, { "Content-Type": "text/plain; charset=utf-8", ...APP_SECURITY_HEADERS }).end("Server error");
    } else {
      res.end();
    }
  });
});

const HOST = process.env.HOST || "0.0.0.0";

server.listen(PORT, HOST, () => {
  console.log(`Tsend static server listening on http://${HOST}:${PORT}`);
});
