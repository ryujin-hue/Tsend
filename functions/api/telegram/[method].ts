const ALLOWED_METHODS = new Set([
  "getMe",
  "getUpdates",
  "sendMessage",
  "sendPhoto",
  "sendMediaGroup",
]);

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, x-telegram-bot-token",
};

interface PagesContext {
  request: Request;
  params: {
    method?: string;
  };
}

export async function onRequestOptions(): Promise<Response> {
  return new Response(null, { status: 204, headers: CORS_HEADERS });
}

export async function onRequest(context: PagesContext): Promise<Response> {
  const method = context.params.method ?? "";
  if (!ALLOWED_METHODS.has(method)) {
    return new Response(
      JSON.stringify({ ok: false, description: "Method not allowed" }),
      {
        status: 400,
        headers: { "Content-Type": "application/json", ...CORS_HEADERS },
      }
    );
  }

  const botToken = context.request.headers.get("x-telegram-bot-token")?.trim();
  if (!botToken) {
    return new Response(
      JSON.stringify({
        ok: false,
        description: "Missing x-telegram-bot-token header. Add your bot token in Settings.",
      }),
      {
        status: 400,
        headers: { "Content-Type": "application/json", ...CORS_HEADERS },
      }
    );
  }

  const url = new URL(context.request.url);
  const telegramUrl = `https://api.telegram.org/bot${botToken}/${method}${url.search}`;

  try {
    const reqMethod = context.request.method.toUpperCase();
    const init: RequestInit = {
      method: reqMethod === "GET" ? "GET" : "POST",
    };

    if (init.method === "POST") {
      const contentType = context.request.headers.get("content-type") ?? "";
      if (contentType.includes("multipart/form-data")) {
        init.body = await context.request.arrayBuffer();
        init.headers = { "Content-Type": contentType };
      } else if (contentType.includes("application/json")) {
        init.body = await context.request.text();
        init.headers = { "Content-Type": "application/json" };
      }
    }

    const upstream = await fetch(telegramUrl, init);
    const bodyText = await upstream.text();

    return new Response(bodyText, {
      status: upstream.status,
      headers: {
        "Content-Type": "application/json",
        "Cache-Control": "no-store",
        ...CORS_HEADERS,
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Telegram proxy error";
    return new Response(
      JSON.stringify({ ok: false, description: message }),
      {
        status: 502,
        headers: { "Content-Type": "application/json", ...CORS_HEADERS },
      }
    );
  }
}
