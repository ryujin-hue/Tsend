import { NextResponse } from "next/server";

export async function PUT() {
  return NextResponse.json(
    { message: "Bot tokens are stored locally in each user's browser and are not saved on the server." },
    { status: 410 }
  );
}
