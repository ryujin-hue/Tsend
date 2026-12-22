const BOT_TOKEN_STORAGE_KEY = "tsend_bot_token";
const TELEGRAM_ID_STORAGE_KEY = "tsend_telegram_id";

export const BOT_TOKEN_HEADER = "x-telegram-bot-token";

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
}

export function clearStoredBotToken(): void {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(BOT_TOKEN_STORAGE_KEY);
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

export function getTelegramHeaders(extra: Record<string, string> = {}): Record<string, string> {
  const token = getStoredBotToken();
  if (!token) return { ...extra };
  return {
    ...extra,
    [BOT_TOKEN_HEADER]: token,
  };
}
