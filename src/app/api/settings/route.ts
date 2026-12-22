import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getOrCreateWorkspaceUser } from "@/lib/workspace";

export async function PUT(request: Request) {
  try {
    const user = await getOrCreateWorkspaceUser(request);
    if (!user) return NextResponse.json({ message: "Missing workspace ID" }, { status: 400 });

    const { name, email } = await request.json();

    const updatedUser = await prisma.user.update({
      where: { id: user.id },
      data: {
        name,
        email,
      }
    });

    return NextResponse.json({ user: { name: updatedUser.name, email: updatedUser.email } });
  } catch {
    return NextResponse.json({ message: "Internal error" }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const user = await getOrCreateWorkspaceUser(request);
    if (!user) return NextResponse.json({ message: "Missing workspace ID" }, { status: 400 });

    const { type } = await request.json();

    if (type === "history") {
      await prisma.sendRecord.deleteMany({ where: { job: { userId: user.id } } });
      await prisma.sendJob.deleteMany({ where: { userId: user.id } });
      return NextResponse.json({ message: "History cleared" });
    }

    if (type === "images") {
      await prisma.image.deleteMany({ where: { userId: user.id } });
      return NextResponse.json({ message: "Images cleared" });
    }

    return NextResponse.json({ message: "Invalid type" }, { status: 400 });
  } catch {
    return NextResponse.json({ message: "Internal error" }, { status: 500 });
  }
}
