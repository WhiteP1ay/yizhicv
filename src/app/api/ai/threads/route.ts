import { NextResponse } from "next/server";
import {
  AiThreadError,
  listAiThreads,
  parseStoredThread,
  saveAiThread,
} from "@/server/ai-threads";
import { withApiAuth } from "@/server/api-auth";

function failure(error: unknown) {
  if (error instanceof AiThreadError) {
    return NextResponse.json(
      { message: error.message },
      { status: error.status },
    );
  }
  return NextResponse.json({ message: "对话暂时存不下" }, { status: 503 });
}

export const GET = withApiAuth(async (_request, user) => {
  try {
    const threads = await listAiThreads(user.id);
    return NextResponse.json({ threads });
  } catch (error) {
    return failure(error);
  }
});

export const PUT = withApiAuth(async (request, user) => {
  const body: unknown = await request.json().catch(() => null);
  const thread = parseStoredThread(body);
  if (!thread) {
    return NextResponse.json({ message: "对话格式不正确" }, { status: 400 });
  }
  try {
    await saveAiThread(user.id, thread);
    return NextResponse.json({
      id: thread.id,
      title: thread.title,
      updatedAt: thread.updatedAt,
    });
  } catch (error) {
    return failure(error);
  }
});
