import { type NextRequest, NextResponse } from "next/server";
import { currentUser, isDevTestLoginEnabled } from "@/server/auth";

export async function GET(request: NextRequest) {
  const user = await currentUser(request);
  return NextResponse.json({
    user,
    devLoginEnabled: isDevTestLoginEnabled(),
  });
}
