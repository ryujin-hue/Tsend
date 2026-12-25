import {
  API_SECURITY_HEADERS,
  MAX_VALIDATE_BYTES,
  createSlidingWindowLimiter,
  readBodyWithLimit,
  validateMediaUpload,
} from "../../../shared/media-security.mjs";

interface PagesContext {
  request: Request;
}

// Best-effort per-isolate rate limit. Add Cloudflare WAF / KV for global limits.
const limiter = createSlidingWindowLimiter({ limit: 60, windowMs: 60_000 });

function jsonResponse(body: Record<string, unknown>, status: number, extra?: Record<string, string>): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      ...API_SECURITY_HEADERS,
      ...(extra || {}),
    },
  });
}

function clientKey(request: Request): string {
  const workspace = request.headers.get("x-workspace-id")?.trim().slice(0, 80) || "";
  const ip = request.headers.get("cf-connecting-ip") || "unknown";
  return `${ip}:${workspace}`;
}

export async function onRequestOptions(): Promise<Response> {
  return new Response(null, {
    status: 204,
    headers: { ...API_SECURITY_HEADERS, "Access-Control-Allow-Methods": "POST, OPTIONS", "Access-Control-Allow-Headers": "Content-Type, x-workspace-id" },
  });
}

export async function onRequestPost(context: PagesContext): Promise<Response> {
  const request = context.request;
  const origin = request.headers.get("Origin");
  if (origin && origin !== new URL(request.url).origin) {
    return jsonResponse({ ok: false, code: "ORIGIN_NOT_ALLOWED", description: "Origin not allowed" }, 403);
  }

  const limit = limiter.check(clientKey(request));
  if (!limit.allowed) {
    return jsonResponse(
      { ok: false, code: "RATE_LIMITED", description: "Terlalu banyak permintaan muat naik. Cuba sebentar lagi." },
      429,
      { "Retry-After": String(limit.retryAfterSeconds) }
    );
  }

  const contentType = (request.headers.get("content-type") || "").toLowerCase();
  if (contentType && !contentType.includes("application/octet-stream") && !contentType.includes("multipart/form-data")) {
    return jsonResponse({ ok: false, code: "UNSUPPORTED_MEDIA_TYPE", description: "Content-Type tidak disokong" }, 415);
  }

  try {
    const { tooLarge, bytes } = await readBodyWithLimit(request, MAX_VALIDATE_BYTES);
    if (tooLarge) {
      return jsonResponse(
        { ok: false, code: "FILE_TOO_LARGE", description: "Fail melebihi had saiz (gambar 10MB, video 50MB)." },
        413
      );
    }
    const result = validateMediaUpload(bytes);
    if (!result.ok) {
      return jsonResponse({ ok: false, code: result.code, description: result.description }, result.status || 400);
    }
    return jsonResponse({ ok: true, media: result.media }, 200);
  } catch {
    return jsonResponse({ ok: false, code: "BAD_REQUEST", description: "Permintaan muat naik tidak sah." }, 400);
  }
}

export async function onRequest(context: PagesContext): Promise<Response> {
  const request = context.request;
  if (request.method === "OPTIONS") return onRequestOptions();
  if (request.method.toUpperCase() !== "POST") {
    return jsonResponse({ ok: false, code: "METHOD_NOT_ALLOWED", description: "HTTP method not allowed" }, 405);
  }
  return onRequestPost(context);
}
