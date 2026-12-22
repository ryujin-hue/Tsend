import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getOrCreateWorkspaceUser } from "@/lib/workspace";

export async function GET(req: Request) {
  try {
    const user = await getOrCreateWorkspaceUser(req);
    if (!user) return NextResponse.json({ message: "Missing workspace ID" }, { status: 400 });

    const [totalImages, totalGroups, sentTodayCount, totalSentCount, totalFailedCount] = await Promise.all([
      prisma.image.count({ where: { userId: user.id } }),
      prisma.group.count({ where: { userId: user.id, isActive: true } }),
      prisma.sendRecord.count({
        where: {
          job: { userId: user.id },
          status: "sent",
          sentAt: { gte: new Date(new Date().setHours(0, 0, 0, 0)) },
        },
      }),
      prisma.sendRecord.count({ where: { job: { userId: user.id }, status: "sent" } }),
      prisma.sendRecord.count({ where: { job: { userId: user.id }, status: "failed" } }),
    ]);

    const totalAttempts = totalSentCount + totalFailedCount;
    const successRate = totalAttempts > 0 ? (totalSentCount / totalAttempts) * 100 : 100;

    return NextResponse.json({
      totalImages,
      totalGroups,
      sentToday: sentTodayCount,
      successRate: Math.round(successRate),
    });
  } catch {
    return NextResponse.json({ message: "Error fetching stats" }, { status: 500 });
  }
}
