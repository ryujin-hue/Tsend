export const BOT_TOKEN_HEADER = "x-telegram-bot-token";

export function getBotTokenFromRequest(req: Request): string | null {
  const token = req.headers.get(BOT_TOKEN_HEADER)?.trim();
  return token && token.length > 0 ? token : null;
}
