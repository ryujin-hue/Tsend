import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getOrCreateWorkspaceUser } from "@/lib/workspace";

export async function DELETE(req: Request) {
  try {
    const user = await getOrCreateWorkspaceUser(req);
    if (!user) return NextResponse.json({ message: "Missing workspace ID" }, { status: 400 });

    await prisma.sendJob.deleteMany({
      where: { userId: user.id },
    });

    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ message: "Error clearing history" }, { status: 500 });
  }
}
