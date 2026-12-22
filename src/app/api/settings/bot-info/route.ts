import { NextResponse } from "next/server";
import TelegramBot from "node-telegram-bot-api";
import { getBotTokenFromRequest } from "@/lib/telegram-token";

export async function GET(req: Request) {
  try {
    const botToken = getBotTokenFromRequest(req);

    if (!botToken) {
      return NextResponse.json({ connected: false });
    }

    const bot = new TelegramBot(botToken);
    try {
      const me = await bot.getMe();
      return NextResponse.json({
        connected: true,
        username: me.username,
        firstName: me.first_name,
      });
    } catch {
      return NextResponse.json({ connected: false, error: "Invalid token" });
    }
  } catch {
    return NextResponse.json({ connected: false }, { status: 500 });
  }
}
