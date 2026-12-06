import { NextResponse } from "next/server";
import { readAiThread } from "@/server/ai-threads";
import { withApiAuth } from "@/server/api-auth";

type IdParams = { params: Promise<{ id: string }> };

export const GET = withApiAuth<IdParams>(async (_request, user, { params }) => {
  const { id } = await params;
  try {
    const thread = await readAiThread(user.id, id);
    if (!thread) {
      return NextResponse.json({ message: "找不到这段对话" }, { status: 404 });
    }
    return NextResponse.json(thread);
  } catch {
    return NextResponse.json({ message: "对话暂时读不出来" }, { status: 503 });
  }
});