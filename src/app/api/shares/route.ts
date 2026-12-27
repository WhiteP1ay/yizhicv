import { NextResponse } from "next/server";
import { isResumeId } from "@/lib/shared/resume-document";
import { withApiAuth } from "@/server/api-auth";
import { checkRateLimit } from "@/server/rate-limit";
import { readJsonObject } from "@/server/request-json";
import { ResumeError } from "@/server/resumes";
import { createResumeShare } from "@/server/shares";

export const POST = withApiAuth(async (request, user) => {
  const rate = checkRateLimit(`shares:${user.id}`, 10, 5 * 60_000);
  if (!rate.ok) {
    return NextResponse.json(
      { message: `分享太频繁，请 ${rate.retryAfterSeconds} 秒后再试` },
      { status: 429 },
    );
  }

  const body = await readJsonObject(request);
  const resumeId = typeof body.resumeId === "string" ? body.resumeId : "";
  const redacted = Boolean(body.redacted);

  if (!isResumeId(resumeId)) {
    return NextResponse.json({ message: "无效的简历 ID" }, { status: 400 });
  }

  try {
    const share = await createResumeShare(user.id, resumeId, redacted);
    return NextResponse.json(share, { status: 201 });
  } catch (error) {
    if (error instanceof ResumeError) {
      return NextResponse.json(
        { message: error.message },
        { status: error.status },
      );
    }
    return NextResponse.json({ message: "生成分享链接失败" }, { status: 503 });
  }
});
