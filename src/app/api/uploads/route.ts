import { NextResponse } from "next/server";
import {
  isImageUploadType,
  MAX_IMAGE_UPLOAD_BYTES,
} from "@/lib/shared/image-upload";
import { withApiAuth } from "@/server/api-auth";
import { checkRateLimit } from "@/server/rate-limit";
import { readJsonObject } from "@/server/request-json";
import {
  deleteUserImageByUrl,
  listUserImages,
  reserveUserImage,
} from "@/server/user-images";

export const POST = withApiAuth(async (request, user) => {
  const rate = checkRateLimit(`uploads:${user.id}`, 30, 60_000);
  if (!rate.ok) {
    return NextResponse.json(
      { message: `上传太频繁，请 ${rate.retryAfterSeconds} 秒后再试` },
      { status: 429 },
    );
  }

  const body = await readJsonObject(request);
  const contentType =
    typeof body.contentType === "string" ? body.contentType : "";
  const size = typeof body.size === "number" ? body.size : 0;
  const name = typeof body.name === "string" ? body.name : "";

  if (!isImageUploadType(contentType)) {
    return NextResponse.json(
      { message: "只支持 jpg、png、webp" },
      { status: 400 },
    );
  }
  if (!Number.isInteger(size) || size <= 0 || size > MAX_IMAGE_UPLOAD_BYTES) {
    return NextResponse.json(
      { message: "单张图片不能超过 5MB" },
      { status: 400 },
    );
  }

  const reserved = await reserveUserImage(user.id, contentType, size, name);
  if (!reserved.ok) {
    return NextResponse.json(
      { message: reserved.message },
      { status: reserved.status },
    );
  }

  return NextResponse.json({
    imageId: reserved.id,
    uploadUrl: reserved.uploadUrl,
    publicUrl: reserved.publicUrl,
  });
});

export const DELETE = withApiAuth(async (request, user) => {
  const body = await readJsonObject(request);
  const src = typeof body.src === "string" ? body.src : "";
  if (!src) {
    return NextResponse.json({ message: "缺少图片地址" }, { status: 400 });
  }

  const removed = await deleteUserImageByUrl(user.id, src);
  if (!removed.ok) {
    return NextResponse.json(
      { message: removed.message },
      { status: removed.status },
    );
  }
  return NextResponse.json({ ok: true });
});

export const GET = withApiAuth(async (request, user) => {
  const query = request.nextUrl.searchParams.get("q") ?? "";
  const images = await listUserImages(user.id, query);
  return NextResponse.json({ images });
});
