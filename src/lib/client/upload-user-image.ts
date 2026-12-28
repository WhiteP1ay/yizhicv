"use client";

import {
  type ImageUploadType,
  isImageUploadType,
  MAX_IMAGE_UPLOAD_BYTES,
} from "@/lib/shared/image-upload";

export interface UploadedLibraryImage {
  imageId: string;
  publicUrl: string;
  name: string;
}

const IMAGE_EXT_TO_MIME: Record<string, ImageUploadType> = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
};

export function isImageFile(file: File): boolean {
  if (file.type.startsWith("image/")) return true;
  const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
  return ext in IMAGE_EXT_TO_MIME || ext === "gif";
}

function inferImageMime(file: File): ImageUploadType | null {
  if (isImageUploadType(file.type)) return file.type;
  const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
  return IMAGE_EXT_TO_MIME[ext] ?? null;
}

/**
 * 若图片格式不在图库白名单（如 gif）或超出 5MB，自动使用 Canvas 转为压缩 WebP/JPEG。
 */
async function normalizeImageForLibrary(
  file: File,
): Promise<{ blob: Blob; contentType: ImageUploadType; name: string } | null> {
  const nativeMime = inferImageMime(file);
  if (nativeMime && file.size > 0 && file.size <= MAX_IMAGE_UPLOAD_BYTES) {
    return { blob: file, contentType: nativeMime, name: file.name };
  }

  if (typeof document === "undefined") return null;
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("图片解码失败"));
      el.src = objectUrl;
    });

    const maxEdge = 1600;
    const scale = Math.min(
      1,
      maxEdge / Math.max(1, img.naturalWidth, img.naturalHeight),
    );
    const width = Math.max(1, Math.round(img.naturalWidth * scale));
    const height = Math.max(1, Math.round(img.naturalHeight * scale));

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    ctx.drawImage(img, 0, 0, width, height);

    const targetMime: ImageUploadType = "image/jpeg";
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, targetMime, 0.86),
    );
    if (!blob || blob.size <= 0 || blob.size > MAX_IMAGE_UPLOAD_BYTES) {
      return null;
    }

    const baseName = file.name.replace(/\.[^.]+$/, "") || "图片";
    return {
      blob,
      contentType: targetMime,
      name: `${baseName}.jpg`,
    };
  } catch {
    return null;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

/**
 * 复用现有 3 步 OSS 签名直传链路，将图片写入当前账号图库并返回持久公网 URL。
 */
export async function uploadImageToLibrary(
  file: File,
): Promise<
  { ok: true; image: UploadedLibraryImage } | { ok: false; message: string }
> {
  const normalized = await normalizeImageForLibrary(file);
  if (!normalized) {
    return { ok: false, message: "图片格式或体积不支持写入图库（上限 5MB）" };
  }

  const reserveRes = await fetch("/api/uploads", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      contentType: normalized.contentType,
      size: normalized.blob.size,
      name: normalized.name,
    }),
  });
  const reserveData = (await reserveRes.json().catch(() => ({}))) as {
    imageId?: string;
    uploadUrl?: string;
    publicUrl?: string;
    message?: string;
  };
  if (
    !reserveRes.ok ||
    !reserveData.imageId ||
    !reserveData.uploadUrl ||
    !reserveData.publicUrl
  ) {
    return {
      ok: false,
      message: reserveData.message ?? "图片存入图库失败",
    };
  }

  const putRes = await fetch(reserveData.uploadUrl, {
    method: "PUT",
    headers: { "Content-Type": normalized.contentType },
    body: normalized.blob,
  });
  if (!putRes.ok) {
    return { ok: false, message: "图片上传到对象存储失败" };
  }

  const completeRes = await fetch(
    `/api/uploads/${reserveData.imageId}/complete`,
    {
      method: "POST",
    },
  );
  const completeData = (await completeRes.json().catch(() => ({}))) as {
    publicUrl?: string;
    message?: string;
  };
  if (!completeRes.ok || !completeData.publicUrl) {
    return {
      ok: false,
      message: completeData.message ?? "图片入库确认失败",
    };
  }

  return {
    ok: true,
    image: {
      imageId: reserveData.imageId,
      publicUrl: completeData.publicUrl,
      name: normalized.name,
    },
  };
}
