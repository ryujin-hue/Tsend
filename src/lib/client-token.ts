const BOT_TOKEN_STORAGE_KEY = "tsend_bot_token";
const TELEGRAM_ID_STORAGE_KEY = "tsend_telegram_id";
const WORKSPACE_ID_STORAGE_KEY = "tsend_workspace_id";

export const BOT_TOKEN_HEADER = "x-telegram-bot-token";
export const WORKSPACE_HEADER = "x-workspace-id";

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
  return window.localStorage.getItem(BOT_TOKEN_STORAGE_KEY)?.trim() ?? "";
}

export function setStoredBotToken(token: string): void {
  if (typeof window === "undefined") return;
  const trimmed = token.trim();
  if (trimmed) {
    window.localStorage.setItem(BOT_TOKEN_STORAGE_KEY, trimmed);
  } else {
    window.localStorage.removeItem(BOT_TOKEN_STORAGE_KEY);
  }
  window.dispatchEvent(new Event("tsend:token-updated"));
}

export function clearStoredBotToken(): void {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(BOT_TOKEN_STORAGE_KEY);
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
