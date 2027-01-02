const BOT_TOKEN_STORAGE_KEY = "tsend_bot_token";
const BOT_TOKEN_MODE_KEY = "tsend_bot_token_mode";
const TELEGRAM_ID_STORAGE_KEY = "tsend_telegram_id";
const WORKSPACE_ID_STORAGE_KEY = "tsend_workspace_id";

export type TokenStorageMode = "local" | "session";

const BOT_TOKEN_PATTERN = /^\d{5,15}:[A-Za-z0-9_-]{20,}$/;

export const BOT_TOKEN_HEADER = "x-telegram-bot-token";
export const WORKSPACE_HEADER = "x-workspace-id";

export function isValidBotTokenFormat(token: string): boolean {
  return BOT_TOKEN_PATTERN.test(token.trim());
}

export function maskBotToken(token: string): string {
  const clean = token.trim();
  if (!clean) return "";
  const colonIdx = clean.indexOf(":");
  if (colonIdx > 0 && clean.length > colonIdx + 8) {
    return `${clean.slice(0, colonIdx)}:${clean.slice(colonIdx + 1, colonIdx + 4)}••••${clean.slice(-3)}`;
  }
  return "••••••";
}

export function getTokenStorageMode(): TokenStorageMode {
  if (typeof window === "undefined") return "local";
  try {
    return window.localStorage.getItem(BOT_TOKEN_MODE_KEY) === "session" ? "session" : "local";
  } catch {
    return "local";
  }
}

export function setTokenStorageMode(mode: TokenStorageMode): void {
  if (typeof window === "undefined") return;
  const current = getStoredBotToken();
  try {
    window.localStorage.setItem(BOT_TOKEN_MODE_KEY, mode);
    if (current) {
      if (mode === "session") {
        window.sessionStorage.setItem(BOT_TOKEN_STORAGE_KEY, current);
        window.localStorage.removeItem(BOT_TOKEN_STORAGE_KEY);
      } else {
        window.localStorage.setItem(BOT_TOKEN_STORAGE_KEY, current);
        window.sessionStorage.removeItem(BOT_TOKEN_STORAGE_KEY);
      }
    }
  } catch {
    // Ignore storage quota/privacy mode failures.
  }
  window.dispatchEvent(new Event("tsend:token-updated"));
}

function generateWorkspaceId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `ws-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
}

export function getOrCreateWorkspaceId(): string {
  if (typeof window === "undefined") return "";
  let id = window.localStorage.getItem(WORKSPACE_ID_STORAGE_KEY)?.trim() ?? "";
  if (!id) {
    id = generateWorkspaceId();
    window.localStorage.setItem(WORKSPACE_ID_STORAGE_KEY, id);
  }
  return id;
}

export function getStoredBotToken(): string {
  if (typeof window === "undefined") return "";
  try {
    const fromSession = window.sessionStorage.getItem(BOT_TOKEN_STORAGE_KEY)?.trim() ?? "";
    if (fromSession) return fromSession;
  } catch {
    // Ignore inaccessible sessionStorage.
  }
  try {
    return window.localStorage.getItem(BOT_TOKEN_STORAGE_KEY)?.trim() ?? "";
  } catch {
    return "";
  }
}

export function setStoredBotToken(token: string, modeOverride?: TokenStorageMode): void {
  if (typeof window === "undefined") return;
  const trimmed = token.trim();
  const mode = modeOverride ?? getTokenStorageMode();
  try {
    if (trimmed) {
      if (mode === "session") {
        window.sessionStorage.setItem(BOT_TOKEN_STORAGE_KEY, trimmed);
        window.localStorage.removeItem(BOT_TOKEN_STORAGE_KEY);
      } else {
        window.localStorage.setItem(BOT_TOKEN_STORAGE_KEY, trimmed);
        window.sessionStorage.removeItem(BOT_TOKEN_STORAGE_KEY);
      }
    } else {
      window.localStorage.removeItem(BOT_TOKEN_STORAGE_KEY);
      window.sessionStorage.removeItem(BOT_TOKEN_STORAGE_KEY);
    }
  } catch {
    // Ignore unavailable storage.
  }
  window.dispatchEvent(new Event("tsend:token-updated"));
}

export function clearStoredBotToken(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(BOT_TOKEN_STORAGE_KEY);
    window.sessionStorage.removeItem(BOT_TOKEN_STORAGE_KEY);
  } catch {
    // Ignore unavailable storage.
  }
  window.dispatchEvent(new Event("tsend:token-updated"));
}

export function getStoredTelegramId(): string {
  if (typeof window === "undefined") return "";
  return window.localStorage.getItem(TELEGRAM_ID_STORAGE_KEY)?.trim() ?? "";
}

export function setStoredTelegramId(telegramId: string): void {
  if (typeof window === "undefined") return;
  const trimmed = telegramId.trim();
  if (trimmed) {
    window.localStorage.setItem(TELEGRAM_ID_STORAGE_KEY, trimmed);
  } else {
    window.localStorage.removeItem(TELEGRAM_ID_STORAGE_KEY);
  }
}

export function getWorkspaceHeaders(extra: Record<string, string> = {}): Record<string, string> {
  const workspaceId = getOrCreateWorkspaceId();
  if (!workspaceId) return { ...extra };
  return {
    ...extra,
    [WORKSPACE_HEADER]: workspaceId,
  };
}

export function getTelegramHeaders(extra: Record<string, string> = {}): Record<string, string> {
  const headers = getWorkspaceHeaders(extra);
  const token = getStoredBotToken();
  if (!token) return headers;
  return {
    ...headers,
    [BOT_TOKEN_HEADER]: token,
  };
}
