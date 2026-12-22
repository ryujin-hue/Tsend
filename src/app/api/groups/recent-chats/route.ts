import { NextResponse } from "next/server";
import TelegramBot from "node-telegram-bot-api";
import { getBotTokenFromRequest } from "@/lib/telegram-token";

export async function GET(req: Request) {
  try {
    const botToken = getBotTokenFromRequest(req);

    if (!botToken) {
      return NextResponse.json(
        { message: "Please enter your own Telegram Bot Token in Settings first." },
        { status: 400 }
      );
    }

    const bot = new TelegramBot(botToken);
    const updates = await bot.getUpdates({ limit: 100, timeout: 0 });

    const chats = new Map();

    updates.forEach(update => {
      const message = update.message || update.channel_post;
      if (message && message.chat) {
        chats.set(message.chat.id.toString(), {
          chatId: message.chat.id.toString(),
          name: message.chat.title || message.chat.username || "Unknown",
          type: message.chat.type
        });
      }
    });

    return NextResponse.json({ chats: Array.from(chats.values()) });
  } catch (error: any) {
    return NextResponse.json({ message: error.message }, { status: 500 });
  }
}
