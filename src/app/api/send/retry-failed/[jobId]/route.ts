import { NextResponse } from "next/server";
import { after } from "next/server";
import prisma from "@/lib/prisma";
import { processSendJob } from "@/lib/telegram-sender";
import { getBotTokenFromRequest } from "@/lib/telegram-token";
import { getOrCreateWorkspaceUser } from "@/lib/workspace";

export async function POST(req: Request, props: { params: Promise<{ jobId: string }> }) {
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

    const params = await props.params;
    const jobId = parseInt(params.jobId);

    const job = await prisma.sendJob.findUnique({
      where: { id: jobId, userId: user.id },
      include: { records: true },
    });

    if (!job) return NextResponse.json({ message: "Job not found" }, { status: 404 });

    await prisma.sendRecord.updateMany({
      where: { jobId, status: "failed" },
      data: { status: "pending", errorMessage: null },
    });

    await prisma.sendJob.update({
      where: { id: jobId },
      data: { status: "pending", failedSends: 0 },
    });

    after(() => {
      processSendJob(jobId, botToken);
    });

    return NextResponse.json({ message: "Retrying failed records" });
  } catch {
    return NextResponse.json({ message: "Error retrying failed records" }, { status: 500 });
  }
}
