import { NextResponse } from "next/server";
import {
  AiFileAccessError,
  assertCanUploadAiFile,
  recordAiFile,
} from "@/server/ai-files";
import { withApiAuth } from "@/server/api-auth";
import {
  DeepSeekApiError,
  readPlatformKey,
  uploadDeepSeekFile,
} from "@/server/deepseek";
import { checkRateLimit } from "@/server/rate-limit";

const MAX_AI_FILE_BYTES = 10 * 1024 * 1024;
const ALLOWED_EXTS = new Set([
  "pdf",
  "doc",
  "docx",
  "ppt",
  "pptx",
  "html",
  "htm",
  "txt",
  "md",
  "csv",
  "json",
  "xlsx",
  "epub",
  "png",
  "jpg",
  "jpeg",
  "webp",
  "gif",
]);

export const POST = withApiAuth(async (request, user) => {
  const rate = checkRateLimit(`ai-files:${user.id}`, 10, 60_000);
  if (!rate.ok) {
    return NextResponse.json(
      { message: `上传太频繁，请 ${rate.retryAfterSeconds} 秒后再试` },
      { status: 429 },
    );
  }

  const apiKey = readPlatformKey();
  if (!apiKey) {
    return NextResponse.json({ message: "模型服务未就绪" }, { status: 503 });
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json({ message: "请上传有效文件" }, { status: 400 });
  }

  const entry = formData.get("file");
  if (!(entry instanceof File) || entry.size <= 0) {
    return NextResponse.json(
      { message: "请选择要上传的文件" },
      { status: 400 },
    );
  }

  if (entry.size > MAX_AI_FILE_BYTES) {
    return NextResponse.json(
      { message: "单个文件不能超过 10MB" },
      { status: 400 },
    );
  }

  const ext = entry.name.split(".").pop()?.toLowerCase() ?? "";
  if (!ALLOWED_EXTS.has(ext)) {
    return NextResponse.json(
      {
        message:
          "暂不支持该文件格式，请上传 PDF、Word、PPT、HTML、JSON、图片或文本文件",
      },
      { status: 400 },
    );
  }

  try {
    await assertCanUploadAiFile(user.id, entry.size);
    const uploaded = await uploadDeepSeekFile({ apiKey, file: entry });
    await recordAiFile(user.id, uploaded);
    return NextResponse.json(uploaded);
  } catch (error) {
    if (error instanceof AiFileAccessError) {
      return NextResponse.json(
        { message: error.message },
        { status: error.status },
      );
    }
    if (error instanceof DeepSeekApiError) {
      return NextResponse.json(
        { message: error.message },
        {
          status:
            error.status >= 400 && error.status < 600 ? error.status : 502,
        },
      );
    }
    return NextResponse.json({ message: "文件上传失败" }, { status: 502 });
  }
});
