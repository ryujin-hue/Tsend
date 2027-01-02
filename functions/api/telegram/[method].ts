import {
  API_SECURITY_HEADERS,
  MAX_IMAGE_BYTES,
  MAX_MULTIPART_BYTES,
  MAX_VIDEO_BYTES,
  createSafeFileName,
  createSlidingWindowLimiter,
  detectMediaFromBytes,
} from "../../../shared/media-security.mjs";

const ALLOWED_METHODS = new Set([
  "getMe",
  "getUpdates",
  "sendMessage",
  "sendPhoto",
  "sendVideo",
  "sendDocument",
  "sendMediaGroup",
  "createForumTopic",
]);

const READ_METHODS = new Set(["getMe", "getUpdates"]);
const MEDIA_METHODS = new Set(["sendPhoto", "sendVideo", "sendDocument", "sendMediaGroup"]);
const MAX_JSON_BYTES = 1024 * 1024;
// Allow multipart boundaries and metadata around a maximum-size 50 MiB media file.
const MAX_MULTIPART_BYTES_LIMIT = MAX_MULTIPART_BYTES;

// Best-effort per-isolate limits. Use Cloudflare WAF / KV for global limits.
const generalLimiter = createSlidingWindowLimiter({ limit: 300, windowMs: 60_000 });
const mediaLimiter = createSlidingWindowLimiter({ limit: 120, windowMs: 60_000 });

interface PagesContext {
  request: Request;
  params: {
    method?: string;
  };
}

function responseHeaders(request: Request): Headers {
  const requestUrl = new URL(request.url);
  const origin = request.headers.get("Origin");
  const headers = new Headers({
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "Vary": "Origin",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, x-telegram-bot-token, x-workspace-id",
    ...API_SECURITY_HEADERS,
  });

  // The browser app and this Pages Function are same-origin. Do not expose
  // the token-bearing proxy to arbitrary cross-origin websites.
  headers.set("Access-Control-Allow-Origin", origin || requestUrl.origin);
  return headers;
}

function jsonResponse(
  request: Request,
  body: Record<string, unknown>,
  status: number,
  extra?: Record<string, string>
): Response {
  const headers = responseHeaders(request);
  if (extra) {
    for (const [key, value] of Object.entries(extra)) headers.set(key, value);
  }
  return new Response(JSON.stringify(body), { status, headers });
}

const ALLOWED_QUERY_PARAMS: Record<string, Set<string>> = {
  getUpdates: new Set(["limit", "timeout", "offset"]),
};

function sanitizeQueryString(method: string, searchParams: URLSearchParams): string {
  const allowed = ALLOWED_QUERY_PARAMS[method];
  if (!allowed) return "";
  const out = new URLSearchParams();
  for (const [key, value] of searchParams.entries()) {
    if (allowed.has(key) && /^-?\d+$/.test(value)) {
      out.set(key, value);
    }
  }
  const qs = out.toString();
  return qs ? `?${qs}` : "";
}

function clientKey(request: Request): string {
  const workspace = request.headers.get("x-workspace-id")?.trim().slice(0, 80) || "";
  const ip = request.headers.get("cf-connecting-ip") || "unknown";
  return `${ip}:${workspace}`;
}

export async function onRequestOptions(context: PagesContext): Promise<Response> {
  const origin = context.request.headers.get("Origin");
  if (origin && origin !== new URL(context.request.url).origin) {
    return jsonResponse(context.request, { ok: false, description: "Origin not allowed" }, 403);
  }
  return new Response(null, { status: 204, headers: responseHeaders(context.request) });
}

/**
 * Validate multipart media parts before forwarding them to Telegram.
 * Rejects disguised files (magic bytes), oversized files, and renames every
 * uploaded file to an unguessable UUID name.
 */
async function validateMediaForm(
  request: Request,
  method: string
): Promise<{ ok: true; form: FormData; bodySize: number } | { ok: false; status: number; description: string }> {
  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return { ok: false, status: 400, description: "Borang muat naik tidak sah" };
  }

  const out = new FormData();
  let bodySize = 0;

  for (const [key, value] of form.entries()) {
    if (typeof value === "string") {
      out.append(key, value);
      continue;
    }

    const blob = value as Blob;
    const head = new Uint8Array(await blob.slice(0, 128).arrayBuffer());
    const detected = detectMediaFromBytes(head);
    if (!detected) {
      return {
        ok: false,
        status: 415,
        description: "Kandungan fail tidak sah. Hanya gambar atau video yang disokong dibenarkan.",
      };
    }

    const isPhotoMethod = method === "sendPhoto";
    const isVideoMethod = method === "sendVideo";
    const isAlbum = method === "sendMediaGroup";

    if (isPhotoMethod && detected.mimeType !== "image/jpeg" && detected.mimeType !== "image/png") {
      return { ok: false, status: 415, description: "sendPhoto hanya menerima gambar JPEG atau PNG yang sah." };
    }
    if (isVideoMethod && detected.mimeType !== "video/mp4") {
      return { ok: false, status: 415, description: "sendVideo hanya menerima video MP4 yang sah." };
    }
    if (isAlbum && !["image/jpeg", "image/png", "video/mp4"].includes(detected.mimeType)) {
      return { ok: false, status: 415, description: "Album hanya menerima gambar JPEG/PNG atau video MP4." };
    }

    const effectiveLimit = detected.fileType === "image" ? MAX_IMAGE_BYTES : MAX_VIDEO_BYTES;
    if (blob.size > effectiveLimit) {
      return { ok: false, status: 413, description: "Saiz fail melebihi had yang dibenarkan." };
    }

    bodySize += blob.size;
    if (bodySize > MAX_VIDEO_BYTES) {
      return { ok: false, status: 413, description: "Jumlah saiz fail melebihi had yang dibenarkan." };
    }

    const safeName = createSafeFileName(detected.extension);
    out.append(key, blob, safeName);
  }

  return { ok: true, form: out, bodySize };
}

export async function onRequest(context: PagesContext): Promise<Response> {
  const request = context.request;
  const requestUrl = new URL(request.url);
  const origin = request.headers.get("Origin");

  if (origin && origin !== requestUrl.origin) {
    return jsonResponse(request, { ok: false, description: "Origin not allowed" }, 403);
  }

  const method = context.params.method ?? "";
  if (!ALLOWED_METHODS.has(method)) {
    return jsonResponse(request, { ok: false, description: "Method not allowed" }, 400);
  }

  const requestMethod = request.method.toUpperCase();
  if (requestMethod !== (READ_METHODS.has(method) ? "GET" : "POST")) {
    return jsonResponse(request, { ok: false, description: "HTTP method not allowed" }, 405);
  }

  const key = clientKey(request);
  const general = generalLimiter.check(key);
  if (!general.allowed) {
    return jsonResponse(
      request,
      { ok: false, description: "Terlalu banyak permintaan. Cuba semula sebentar lagi." },
      429,
      { "Retry-After": String(general.retryAfterSeconds) }
    );
  }
  if (MEDIA_METHODS.has(method)) {
    const mediaLimit = mediaLimiter.check(key);
    if (!mediaLimit.allowed) {
      return jsonResponse(
        request,
        { ok: false, description: "Had muat naik dicapai. Cuba semula sebentar lagi." },
        429,
        { "Retry-After": String(mediaLimit.retryAfterSeconds) }
      );
    }
  }

  const botToken = request.headers.get("x-telegram-bot-token")?.trim();
  if (!botToken || !/^\d{5,15}:[A-Za-z0-9_-]{20,}$/.test(botToken)) {
    return jsonResponse(
      request,
      { ok: false, description: "Telegram Bot Token tiada atau format tidak sah. Semak Settings." },
      400
    );
  }

const safeQuery = sanitizeQueryString(method, requestUrl.searchParams);
  const telegramUrl = `https://api.telegram.org/bot${botToken}/${method}${safeQuery}`;

  try {
    const init: RequestInit = { method: requestMethod };

    if (requestMethod === "POST") {
      const contentType = request.headers.get("content-type") ?? "";
      const lowerType = contentType.toLowerCase();
      const isMultipart = lowerType.includes("multipart/form-data");
      const isJson = lowerType.includes("application/json");

      if (!isMultipart && !isJson) {
        return jsonResponse(request, { ok: false, description: "Content-Type tidak disokong" }, 415);
      }

      if (isMultipart && MEDIA_METHODS.has(method)) {
        const declaredLength = Number(request.headers.get("content-length") || 0);
        if (declaredLength > MAX_MULTIPART_BYTES_LIMIT) {
          return jsonResponse(request, { ok: false, description: "Saiz permintaan terlalu besar" }, 413);
        }
        const checked = await validateMediaForm(request, method);
        if (!checked.ok) {
          return jsonResponse(request, { ok: false, description: checked.description }, checked.status);
        }
        init.body = checked.form;
      } else {
        const maxBytes = isMultipart ? MAX_MULTIPART_BYTES_LIMIT : MAX_JSON_BYTES;
        const declaredLength = Number(request.headers.get("content-length") || 0);
        if (declaredLength > maxBytes) {
          return jsonResponse(request, { ok: false, description: "Saiz permintaan terlalu besar" }, 413);
        }

        const body = await request.arrayBuffer();
        if (body.byteLength > maxBytes) {
          return jsonResponse(request, { ok: false, description: "Saiz permintaan terlalu besar" }, 413);
        }

        init.body = body;
        init.headers = { "Content-Type": contentType };
      }
    }

    const upstream = await fetch(telegramUrl, init);
    const bodyText = await upstream.text();
    const upstreamType = (upstream.headers.get("content-type") || "").toLowerCase();

    if (
      upstreamType.includes("text/html") ||
      /^\s*<!doctype|^\s*<html/i.test(bodyText)
    ) {
      return jsonResponse(
        request,
        {
          ok: false,
          description: "Telegram memulangkan respons tidak sah. Cuba semula sebentar lagi.",
        },
        502
      );
    }

    const extraHeaders: Record<string, string> = {};
    const retryAfter = upstream.headers.get("retry-after");
    if (retryAfter) extraHeaders["Retry-After"] = retryAfter;
    const headers = responseHeaders(request);
    for (const [k, v] of Object.entries(extraHeaders)) headers.set(k, v);

    return new Response(bodyText, {
      status: upstream.status,
      headers,
    });
  } catch {
    return jsonResponse(
      request,
      { ok: false, description: "Tidak dapat menghubungi Telegram. Cuba semula selepas menyemak sambungan." },
      502
    );
  }
}
