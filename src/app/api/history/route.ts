import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getOrCreateWorkspaceUser } from "@/lib/workspace";

export async function GET(req: Request) {
  try {
    const user = await getOrCreateWorkspaceUser(req);
    if (!user) return NextResponse.json({ message: "Missing workspace ID" }, { status: 400 });

    const { searchParams } = new URL(req.url);
    const page = parseInt(searchParams.get("page") || "1");
    const take = parseInt(searchParams.get("take") || "10");
    const skip = (page - 1) * take;

    const [jobs, total] = await Promise.all([
      prisma.sendJob.findMany({
        where: { userId: user.id },
        orderBy: { createdAt: "desc" },
        take,
        skip,
      }),
      prisma.sendJob.count({ where: { userId: user.id } }),
    ]);

    return NextResponse.json({ jobs, total, page, take });
  } catch {
    return NextResponse.json({ message: "Error fetching history" }, { status: 500 });
  }
}
