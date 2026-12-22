import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getOrCreateWorkspaceUser } from "@/lib/workspace";

export async function GET(req: Request) {
  try {
    const user = await getOrCreateWorkspaceUser(req);
    if (!user) return NextResponse.json({ message: "Missing workspace ID" }, { status: 400 });

    const recentRecords = await prisma.sendRecord.findMany({
      where: { job: { userId: user.id } },
      include: {
        image: true,
        group: true,
      },
      orderBy: { createdAt: "desc" },
      take: 10,
    });

    return NextResponse.json(recentRecords);
  } catch {
    return NextResponse.json({ message: "Error fetching recent activity" }, { status: 500 });
  }
}
