import { NextResponse } from "next/server";
import { ensureAiAccount } from "@/server/ai-ledger";
import { withApiAuth } from "@/server/api-auth";

export const GET = withApiAuth(async (_request, user) => {
  try {
    const balance = await ensureAiAccount(user.id);
    return NextResponse.json({ balancePicoCny: balance.toString() });
  } catch {
    return NextResponse.json({ message: "余额暂时不可用" }, { status: 503 });
  }
});
