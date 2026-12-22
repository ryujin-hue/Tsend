import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getOrCreateWorkspaceUser } from "@/lib/workspace";

export async function PATCH(req: Request, props: { params: Promise<{ id: string }> }) {
  try {
    const user = await getOrCreateWorkspaceUser(req);
    if (!user) return NextResponse.json({ message: "Missing workspace ID" }, { status: 400 });

    const params = await props.params;
    const group = await prisma.group.findUnique({
      where: { id: parseInt(params.id), userId: user.id },
    });

    if (!group) return NextResponse.json({ message: "Group not found" }, { status: 404 });

    const updated = await prisma.group.update({
      where: { id: group.id },
      data: { isActive: !group.isActive },
    });

    return NextResponse.json(updated);
  } catch {
    return NextResponse.json({ message: "Error toggling group" }, { status: 500 });
  }
}
