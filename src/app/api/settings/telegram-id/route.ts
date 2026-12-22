import { NextResponse } from "next/server";

export async function PUT() {
  return NextResponse.json(
    { message: "Telegram IDs are stored locally in each user's browser and are not saved on the server." },
    { status: 410 }
  );
}
