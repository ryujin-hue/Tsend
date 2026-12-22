import { NextResponse } from "next/server";
import { getOrCreateWorkspaceUser } from "@/lib/workspace";

export async function GET(req: Request) {
  try {
    const user = await getOrCreateWorkspaceUser(req);
    if (!user) {
      return NextResponse.json({ success: false, message: "Missing workspace ID" }, { status: 400 });
    }

    return NextResponse.json({
      success: true,
      user: { id: user.id, name: user.name, workspaceId: user.workspaceId },
    });
  } catch (error) {
    console.error("Init error:", error);
    return NextResponse.json({ success: false, message: "Init failed" }, { status: 500 });
  }
}
