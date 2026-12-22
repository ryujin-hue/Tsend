import { NextResponse } from "next/server";
import { after } from "next/server";
import prisma from "@/lib/prisma";
import { processSendJob } from "@/lib/telegram-sender";
import { getBotTokenFromRequest } from "@/lib/telegram-token";
import { getOrCreateWorkspaceUser } from "@/lib/workspace";

export async function POST(req: Request) {
  try {
    const user = await getOrCreateWorkspaceUser(req);
    if (!user) return NextResponse.json({ message: "Missing workspace ID" }, { status: 400 });

    const botToken = getBotTokenFromRequest(req);
    if (!botToken) {
      return NextResponse.json(
        { message: "Please enter your own Telegram Bot Token in Settings first." },
        { status: 400 }
      );
    }

    const { imageIds, groupIds, sendAsAlbum, albumSize, delayMs, caption } = await req.json();

    if (!imageIds?.length || !groupIds?.length) {
      return NextResponse.json({ message: "Images and Groups are required" }, { status: 400 });
    }

    const [validImages, validGroups] = await Promise.all([
      prisma.image.findMany({ where: { id: { in: imageIds }, userId: user.id }, select: { id: true } }),
      prisma.group.findMany({ where: { id: { in: groupIds }, userId: user.id }, select: { id: true } }),
    ]);

    if (!validImages.length || !validGroups.length) {
      return NextResponse.json({ message: "No matching images or groups found in your workspace" }, { status: 400 });
    }

    const totalSends = validImages.length * validGroups.length;

    const job = await prisma.sendJob.create({
      data: {
        userId: user.id,
        totalSends,
        sendAsAlbum: !!sendAsAlbum,
        albumSize: albumSize || 10,
        delayMs: delayMs || 1000,
        caption: caption || null,
        status: "pending",
      },
    });

    const records = [];
    for (const image of validImages) {
      for (const group of validGroups) {
        records.push({
          jobId: job.id,
          imageId: image.id,
          groupId: group.id,
          status: "pending",
        });
      }
    }

    await prisma.sendRecord.createMany({ data: records });

    // Trigger background process using Next.js 15 'after' with the caller's own token (in memory only)
    after(() => {
      processSendJob(job.id, botToken);
    });

    return NextResponse.json(job);
  } catch (error) {
    console.error("Send error:", error);
    return NextResponse.json({ message: "Error starting send job" }, { status: 500 });
  }
}
