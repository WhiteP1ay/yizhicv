import { NextResponse } from "next/server";
import {
  AiThreadError,
  deleteAiThread,
  readAiThread,
  renameAiThread,
} from "@/server/ai-threads";
import { withApiAuth } from "@/server/api-auth";
import { readJsonObject } from "@/server/request-json";

type IdParams = { params: Promise<{ id: string }> };

function failure(error: unknown, fallback: string) {
  if (error instanceof AiThreadError) {
    return NextResponse.json(
      { message: error.message },
      { status: error.status },
    );
  }
  return NextResponse.json({ message: fallback }, { status: 503 });
}

export const GET = withApiAuth<IdParams>(async (_request, user, { params }) => {
  const { id } = await params;
  try {
    const thread = await readAiThread(user.id, id);
    if (!thread) {
      return NextResponse.json({ message: "找不到这段对话" }, { status: 404 });
    }
    return NextResponse.json(thread);
  } catch (error) {
    return failure(error, "对话暂时读不出来");
  }
});

export const PATCH = withApiAuth<IdParams>(
  async (request, user, { params }) => {
    const { id } = await params;
    const body = await readJsonObject(request);
    const title = typeof body.title === "string" ? body.title : "";
    try {
      const updated = await renameAiThread(user.id, id, title);
      return NextResponse.json(updated);
    } catch (error) {
      return failure(error, "标题暂时改不了");
    }
  },
);

export const DELETE = withApiAuth<IdParams>(
  async (_request, user, { params }) => {
    const { id } = await params;
    try {
      await deleteAiThread(user.id, id);
      return NextResponse.json({ id });
    } catch (error) {
      return failure(error, "对话暂时删不掉");
    }
  },
);
