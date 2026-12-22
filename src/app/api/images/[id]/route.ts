import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getOrCreateWorkspaceUser } from "@/lib/workspace";
import fs from "fs/promises";
import path from "path";

export async function DELETE(req: Request, props: { params: Promise<{ id: string }> }) {
  try {
    const user = await getOrCreateWorkspaceUser(req);
    if (!user) return NextResponse.json({ message: "Missing workspace ID" }, { status: 400 });

    const params = await props.params;
    const image = await prisma.image.findUnique({
      where: { id: parseInt(params.id), userId: user.id },
    });

    if (!image) return NextResponse.json({ message: "Image not found" }, { status: 404 });

    const fullPath = path.join(process.cwd(), "public", image.filePath);
    const fullThumbPath = image.thumbnailPath ? path.join(process.cwd(), "public", image.thumbnailPath) : null;

    await fs.unlink(fullPath).catch(() => {});
    if (fullThumbPath) await fs.unlink(fullThumbPath).catch(() => {});

    await prisma.image.delete({
      where: { id: image.id },
    });

    return NextResponse.json({ message: "Image deleted" });
  } catch {
    return NextResponse.json({ message: "Error deleting image" }, { status: 500 });
  }
}

export async function PATCH(req: Request, props: { params: Promise<{ id: string }> }) {
  try {
    const user = await getOrCreateWorkspaceUser(req);
    if (!user) return NextResponse.json({ message: "Missing workspace ID" }, { status: 400 });

    const params = await props.params;
    const { caption } = await req.json();
    const id = parseInt(params.id);

    const image = await prisma.image.update({
      where: { id, userId: user.id },
      data: { caption },
    });

    return NextResponse.json(image);
  } catch {
    return NextResponse.json({ message: "Error updating caption" }, { status: 500 });
  }
}
