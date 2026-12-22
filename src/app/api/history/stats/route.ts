import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getOrCreateWorkspaceUser } from "@/lib/workspace";

export async function GET(req: Request) {
  try {
    const user = await getOrCreateWorkspaceUser(req);
    if (!user) return NextResponse.json({ message: "Missing workspace ID" }, { status: 400 });

    const totalSent = await prisma.sendRecord.count({
      where: { job: { userId: user.id }, status: "sent" },
    });

    const sentToday = await prisma.sendRecord.count({
      where: {
        job: { userId: user.id },
        status: "sent",
        sentAt: {
          gte: new Date(new Date().setHours(0, 0, 0, 0)),
        },
      },
    });

    const totalRecords = await prisma.sendRecord.count({
      where: { job: { userId: user.id } },
    });

    const successRate = totalRecords > 0 ? (totalSent / totalRecords) * 100 : 100;

    return NextResponse.json({
      totalSent,
      sentToday,
      successRate: Math.round(successRate),
    });
  } catch {
    return NextResponse.json({ message: "Error fetching history stats" }, { status: 500 });
  }
}
