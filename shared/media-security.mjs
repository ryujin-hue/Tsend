// Shared media security helpers used by the browser, the static preview
// server, and the Cloudflare Pages Functions. Keep this file dependency-free.

export const MAX_IMAGE_BYTES = 10 * 1024 * 1024; // 10 MB
export const MAX_VIDEO_BYTES = 50 * 1024 * 1024; // 50 MB
export const MAX_VALIDATE_BYTES = MAX_VIDEO_BYTES;
// Extra room for multipart boundaries and text fields around a 50 MB file.
export const MAX_MULTIPART_BYTES = 52 * 1024 * 1024;

export const MAX_BATCH_FILES = 100;
export const MAX_SESSION_BYTES = 200 * 1024 * 1024;
export const MEDIA_RETENTION_DAYS = 7;

export const CONTENT_SECURITY_POLICY = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' blob: data:",
  "media-src 'self' blob:",
  "font-src 'self' data:",
  "connect-src 'self' blob: https://api.telegram.org",
  "worker-src 'self' blob:",
  "frame-src 'none'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");

export const APP_SECURITY_HEADERS = {
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "no-referrer",
  "X-Frame-Options": "DENY",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
  "Content-Security-Policy": CONTENT_SECURITY_POLICY,
};

export const API_SECURITY_HEADERS = {
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "no-referrer",
  "X-Frame-Options": "DENY",
  "Content-Security-Policy": "default-src 'none'; frame-ancestors 'none'",
};

const MP4_BRANDS = new Set([
  "isom", "iso2", "iso3", "iso4", "iso5", "iso6",
  "mp41", "mp42", "mp71", "avc1", "M4V ", "M4VH", "M4VP",
  "dash", "msnv", "MSNV", "f4v ", "3gp4", "3gp5", "3gp6", "3g2a",
]);

function ascii(bytes, start, end) {
  let out = "";
  for (let i = start; i < end && i < bytes.length; i++) out += String.fromCharCode(bytes[i]);
  return out;
}

function findAscii(bytes, needle, from = 0, to = 128) {
  const limit = Math.min(bytes.length, to);
  const n = needle.length;
  for (let i = from; i <= limit - n; i++) {
    let match = true;
    for (let j = 0; j < n; j++) {
      if (bytes[i + j] !== needle.charCodeAt(j)) { match = false; break; }
    }
    if (match) return true;
  }
  return false;
}

/**
 * Detect the real media type from the first bytes of a file.
 * Returns null when the signature is not an allowed image or video.
 * @param {Uint8Array | ArrayLike<number> | null | undefined} input
 * @returns {{ fileType: "image" | "video", mimeType: string, extension: string } | null}
 */
export function detectMediaFromBytes(input) {
  if (!input || input.length < 12) return null;
  const b = input;

  // JPEG: FF D8 FF
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) {
    return { fileType: "image", mimeType: "image/jpeg", extension: "jpg" };
  }
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47 &&
    b[4] === 0x0d && b[5] === 0x0a && b[6] === 0x1a && b[7] === 0x0a
  ) {
    return { fileType: "image", mimeType: "image/png", extension: "png" };
  }
  // GIF: GIF87a / GIF89a
  const head6 = ascii(b, 0, 6);
  if (head6 === "GIF87a" || head6 === "GIF89a") {
    return { fileType: "image", mimeType: "image/gif", extension: "gif" };
  }
  // WebP: RIFF....WEBP
  if (ascii(b, 0, 4) === "RIFF" && ascii(b, 8, 12) === "WEBP") {
    return { fileType: "image", mimeType: "image/webp", extension: "webp" };
  }
  // WebM: EBML header and a "webm" DocType in the first header bytes.
  if (b[0] === 0x1a && b[1] === 0x45 && b[2] === 0xdf && b[3] === 0xa3) {
    if (findAscii(b, "webm", 0, 96)) {
      return { fileType: "video", mimeType: "video/webm", extension: "webm" };
    }
    return null;
  }
  // ISO Base Media File Format (MP4 / MOV): "ftyp" at offset 4.
  if (ascii(b, 4, 8) === "ftyp") {
    const brand = ascii(b, 8, 12);
    if (brand === "qt  ") {
      return { fileType: "video", mimeType: "video/quicktime", extension: "mov" };
    }
    if (MP4_BRANDS.has(brand)) {
      return { fileType: "video", mimeType: "video/mp4", extension: "mp4" };
    }
    return null;
  }
  return null;
}

/** Remove path parts and unsafe characters from a user supplied file name. */
export function sanitizeOriginalName(input) {
  const base = String(input ?? "").split(/[\\/]/).pop() ?? "";
  const cleaned = base
    .normalize("NFKC")
    .replace(/[\u0000-\u001f\u007f]/g, "")
    .replace(/[<>:"|?*]/g, "_")
    .replace(/^\.+/, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 120);
  return cleaned || "media";
}

/** Create an unguessable file name with a random UUIDv4 and a safe extension. */
export function createSafeFileName(extension) {
  const ext = String(extension ?? "").toLowerCase().replace(/[^a-z0-9]/g, "") || "bin";
  return `${globalThis.crypto.randomUUID()}.${ext}`;
}

export function limitForMediaType(fileType) {
  return fileType === "video" ? MAX_VIDEO_BYTES : MAX_IMAGE_BYTES;
}

export function describeSizeLimit(mimeType) {
  return mimeType === "video/mp4" || mimeType === "video/quicktime" || mimeType === "video/webm"
    ? "50MB"
    : "10MB";
}

/**
 * Read a request body while enforcing a hard byte limit.
 * @param {Request} request
 * @param {number} maxBytes
 * @returns {Promise<{ tooLarge: boolean, bytes: Uint8Array }>}
 */
export async function readBodyWithLimit(request, maxBytes) {
  const declared = Number(request.headers.get("content-length") || 0);
  if (Number.isFinite(declared) && declared > maxBytes) {
    return { tooLarge: true, bytes: new Uint8Array() };
  }
  if (!request.body) {
    return { tooLarge: false, bytes: new Uint8Array() };
  }
  const reader = request.body.getReader();
  const chunks = [];
  let total = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value) continue;
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel().catch(() => {});
        return { tooLarge: true, bytes: new Uint8Array() };
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock?.();
  }
  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return { tooLarge: false, bytes };
}

/**
 * Small in-memory sliding-window rate limiter (best effort per server isolate).
 * @param {{ limit: number, windowMs: number }} options
 */
export function createSlidingWindowLimiter({ limit, windowMs }) {
  /** @type {Map<string, number[]>} */
  const hits = new Map();
  return {
    check(key, now = Date.now()) {
      const recent = (hits.get(key) || []).filter((time) => now - time < windowMs);
      if (recent.length >= limit) {
        const retryAfterSeconds = Math.max(1, Math.ceil((windowMs - (now - recent[0])) / 1000));
        hits.set(key, recent);
        return { allowed: false, retryAfterSeconds };
      }
      recent.push(now);
      hits.set(key, recent);
      if (hits.size > 5000) {
        for (const [entryKey, times] of hits) {
          if (!times.some((time) => now - time < windowMs)) hits.delete(entryKey);
        }
      }
      return { allowed: true, retryAfterSeconds: 0 };
    },
  };
}

/** Validate an uploaded media buffer against magic bytes and size limits. */
export function validateMediaUpload(bytes) {
  if (!bytes || bytes.byteLength === 0) {
    return { ok: false, status: 400, code: "EMPTY_FILE", description: "Fail kosong atau tidak sah." };
  }
  const detected = detectMediaFromBytes(bytes.subarray(0, 128));
  if (!detected) {
    return {
      ok: false,
      status: 415,
      code: "UNSUPPORTED_MEDIA",
      description: "Jenis fail tidak disokong. Hanya gambar JPEG/PNG/WebP/GIF atau video MP4/MOV/WebM yang sah dibenarkan.",
    };
  }
  const limit = limitForMediaType(detected.fileType);
  if (bytes.byteLength > limit) {
    return {
      ok: false,
      status: 413,
      code: "FILE_TOO_LARGE",
      description: `Fail melebihi had saiz (${detected.fileType === "video" ? "video 50MB" : "gambar 10MB"}).`,
    };
  }
  return { ok: true, media: { ...detected, fileSize: bytes.byteLength } };
}
