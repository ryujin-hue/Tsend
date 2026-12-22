import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getOrCreateWorkspaceUser } from "@/lib/workspace";

export async function GET(req: Request, props: { params: Promise<{ id: string }> }) {
  try {
    const user = await getOrCreateWorkspaceUser(req);
    if (!user) return NextResponse.json({ message: "Missing workspace ID" }, { status: 400 });

    const params = await props.params;
    const job = await prisma.sendJob.findUnique({
      where: { id: parseInt(params.id), userId: user.id },
      include: {
        records: {
          include: {
            group: true,
            image: true,
          },
        },
      },
    });

    if (!job) return NextResponse.json({ message: "Job not found" }, { status: 404 });

    return NextResponse.json(job);
  } catch {
    return NextResponse.json({ message: "Error fetching job details" }, { status: 500 });
  }
}
