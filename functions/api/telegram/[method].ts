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
const MAX_JSON_BYTES = 1024 * 1024;
// Allow multipart boundaries and metadata around a maximum-size 50 MiB media file.
const MAX_MULTIPART_BYTES = 52 * 1024 * 1024;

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
    "Access-Control-Allow-Headers": "Content-Type, x-telegram-bot-token",
  });

  // The browser app and this Pages Function are same-origin. Do not expose
  // the token-bearing proxy to arbitrary cross-origin websites.
  headers.set("Access-Control-Allow-Origin", origin || requestUrl.origin);
  return headers;
}

function jsonResponse(
  request: Request,
  body: Record<string, unknown>,
  status: number
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: responseHeaders(request),
  });
}

export async function onRequestOptions(context: PagesContext): Promise<Response> {
  const origin = context.request.headers.get("Origin");
  if (origin && origin !== new URL(context.request.url).origin) {
    return jsonResponse(context.request, { ok: false, description: "Origin not allowed" }, 403);
  }
  return new Response(null, { status: 204, headers: responseHeaders(context.request) });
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

  const botToken = request.headers.get("x-telegram-bot-token")?.trim();
  if (!botToken || !/^\d{5,15}:[A-Za-z0-9_-]{20,}$/.test(botToken)) {
    return jsonResponse(
      request,
      { ok: false, description: "Telegram Bot Token tiada atau format tidak sah. Semak Settings." },
      400
    );
  }

  const telegramUrl = `https://api.telegram.org/bot${botToken}/${method}${requestUrl.search}`;

  try {
    const init: RequestInit = { method: requestMethod };

    if (requestMethod === "POST") {
      const contentType = request.headers.get("content-type") ?? "";
      const isMultipart = contentType.toLowerCase().includes("multipart/form-data");
      const isJson = contentType.toLowerCase().includes("application/json");

      if (!isMultipart && !isJson) {
        return jsonResponse(request, { ok: false, description: "Content-Type tidak disokong" }, 415);
      }

      const maxBytes = isMultipart ? MAX_MULTIPART_BYTES : MAX_JSON_BYTES;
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

    const upstream = await fetch(telegramUrl, init);
    const bodyText = await upstream.text();

    return new Response(bodyText, {
      status: upstream.status,
      headers: responseHeaders(request),
    });
  } catch {
    return jsonResponse(
      request,
      { ok: false, description: "Tidak dapat menghubungi Telegram. Cuba semula selepas menyemak sambungan." },
      502
    );
  }
}
