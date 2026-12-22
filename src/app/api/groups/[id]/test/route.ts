import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import TelegramBot from "node-telegram-bot-api";
import { getBotTokenFromRequest } from "@/lib/telegram-token";
import { getOrCreateWorkspaceUser } from "@/lib/workspace";

export async function POST(req: Request, props: { params: Promise<{ id: string }> }) {
  try {
    const user = await getOrCreateWorkspaceUser(req);
    if (!user) return NextResponse.json({ message: "Missing workspace ID" }, { status: 400 });

    const params = await props.params;
    const botToken = getBotTokenFromRequest(req);
    const group = await prisma.group.findUnique({ where: { id: parseInt(params.id), userId: user.id } });

    if (!botToken) {
      return NextResponse.json(
        { message: "Please enter your own Telegram Bot Token in Settings first." },
        { status: 400 }
      );
    }
    if (!group) return NextResponse.json({ message: "Group not found" }, { status: 404 });

    const bot = new TelegramBot(botToken);
    try {
      await bot.sendMessage(group.chatId, "🔄 Connection Test: Tsend is active!");
      await prisma.group.update({
        where: { id: group.id },
        data: { testStatus: "success", testMessage: "Test successful" },
      });
      return NextResponse.json({ success: true });
    } catch (err: any) {
      await prisma.group.update({
        where: { id: group.id },
        data: { testStatus: "failed", testMessage: err.message },
      });
      return NextResponse.json({ success: false, message: err.message }, { status: 400 });
    }
  } catch {
    return NextResponse.json({ message: "Error testing connection" }, { status: 500 });
  }
}
