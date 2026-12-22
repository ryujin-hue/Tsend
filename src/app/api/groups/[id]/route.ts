import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getOrCreateWorkspaceUser } from "@/lib/workspace";

export async function PUT(req: Request, props: { params: Promise<{ id: string }> }) {
  try {
    const user = await getOrCreateWorkspaceUser(req);
    if (!user) return NextResponse.json({ message: "Missing workspace ID" }, { status: 400 });

    const params = await props.params;
    const { title, chatId, type } = await req.json();
    const group = await prisma.group.update({
      where: { id: parseInt(params.id), userId: user.id },
      data: { title, chatId: chatId.toString(), type },
    });
    return NextResponse.json(group);
  } catch {
    return NextResponse.json({ message: "Error updating group" }, { status: 500 });
  }
}

export async function DELETE(req: Request, props: { params: Promise<{ id: string }> }) {
  try {
    const user = await getOrCreateWorkspaceUser(req);
    if (!user) return NextResponse.json({ message: "Missing workspace ID" }, { status: 400 });

    const params = await props.params;
    await prisma.group.delete({
      where: { id: parseInt(params.id), userId: user.id },
    });
    return NextResponse.json({ message: "Group deleted" });
  } catch {
    return NextResponse.json({ message: "Error deleting group" }, { status: 500 });
  }
}
