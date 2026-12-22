import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getOrCreateWorkspaceUser } from "@/lib/workspace";

export async function GET(req: Request) {
  try {
    const user = await getOrCreateWorkspaceUser(req);
    if (!user) return NextResponse.json({ message: "Missing workspace ID" }, { status: 400 });

    const groups = await prisma.group.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
    });
    return NextResponse.json(groups);
  } catch {
    return NextResponse.json({ message: "Error fetching groups" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const user = await getOrCreateWorkspaceUser(req);
    if (!user) return NextResponse.json({ message: "Missing workspace ID" }, { status: 400 });

    const { title, chatId, type } = await req.json();
    const group = await prisma.group.create({
      data: {
        userId: user.id,
        title,
        chatId: chatId.toString(),
        type: type || "group",
      },
    });
    return NextResponse.json(group);
  } catch {
    return NextResponse.json({ message: "Error creating group" }, { status: 500 });
  }
}
