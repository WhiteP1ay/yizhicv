import { NextResponse } from "next/server";
import { parseResumeDocument } from "@/lib/shared/resume-document";
import { withApiAuth } from "@/server/api-auth";
import { readJsonObject } from "@/server/request-json";
import {
  ResumeError,
  readResume,
  removeResume,
  renameResumeTitle,
  saveResume,
} from "@/server/resumes";

function failure(error: unknown, fallback: string) {
  if (error instanceof ResumeError) {
    return NextResponse.json(
      { message: error.message },
      { status: error.status },
    );
  }
  return NextResponse.json({ message: fallback }, { status: 503 });
}

type IdParams = { params: Promise<{ id: string }> };

export const GET = withApiAuth<IdParams>(async (_request, user, { params }) => {
  const { id } = await params;
  try {
    const resume = await readResume(user.id, id);
    if (!resume) {
      return NextResponse.json({ message: "找不到这份简历" }, { status: 404 });
    }
    return NextResponse.json({ resume });
  } catch (error) {
    return failure(error, "这份简历读不出来");
  }
});

export const PUT = withApiAuth<IdParams>(async (request, user, { params }) => {
  const { id } = await params;
  const body = await readJsonObject(request);
  const resume = parseResumeDocument(body.resume);
  if (!resume || resume.metadata.id !== id) {
    return NextResponse.json({ message: "简历格式不正确" }, { status: 400 });
  }
  try {
    await saveResume(user.id, resume);
    return NextResponse.json({
      id: resume.metadata.id,
      title: resume.metadata.title,
      updatedAt: resume.metadata.updatedAt,
    });
  } catch (error) {
    return failure(error, "简历暂时存不下");
  }
});

export const PATCH = withApiAuth<IdParams>(
  async (request, user, { params }) => {
    const { id } = await params;
    const body = await readJsonObject(request);
    const title = typeof body.title === "string" ? body.title : "";
    try {
      const updated = await renameResumeTitle(user.id, id, title);
      return NextResponse.json(updated);
    } catch (error) {
      return failure(error, "名字没有改成");
    }
  },
);

export const DELETE = withApiAuth<IdParams>(
  async (_request, user, { params }) => {
    const { id } = await params;
    try {
      await removeResume(user.id, id);
      return NextResponse.json({ id });
    } catch (error) {
      return failure(error, "这份简历删不掉");
    }
  },
);
