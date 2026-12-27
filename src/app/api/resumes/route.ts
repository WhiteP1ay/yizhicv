import { NextResponse } from "next/server";
import { withApiAuth } from "@/server/api-auth";
import { listResumes, ResumeError } from "@/server/resumes";

function failure(error: unknown) {
  if (error instanceof ResumeError) {
    return NextResponse.json(
      { message: error.message },
      { status: error.status },
    );
  }
  return NextResponse.json({ message: "简历暂时读不出来" }, { status: 503 });
}

export const GET = withApiAuth(async (_request, user) => {
  try {
    const resumes = await listResumes(user.id);
    return NextResponse.json({ resumes });
  } catch (error) {
    return failure(error);
  }
});
