import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getOrCreateWorkspaceUser } from "@/lib/workspace";
import fs from "fs/promises";
import path from "path";

export async function DELETE(req: Request) {
  try {
    const user = await getOrCreateWorkspaceUser(req);
    if (!user) return NextResponse.json({ message: "Missing workspace ID" }, { status: 400 });

    const images = await prisma.image.findMany({
      where: { userId: user.id },
    });

    for (const image of images) {
      const fullPath = path.join(process.cwd(), "public", image.filePath);
      const fullThumbPath = image.thumbnailPath ? path.join(process.cwd(), "public", image.thumbnailPath) : null;
      await fs.unlink(fullPath).catch(() => {});
      if (fullThumbPath) await fs.unlink(fullThumbPath).catch(() => {});
    }

    await prisma.image.deleteMany({
      where: { userId: user.id },
    });

    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ message: "Error clearing images" }, { status: 500 });
  }
}
