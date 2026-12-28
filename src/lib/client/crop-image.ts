"use client";

import {
  type UploadedLibraryImage,
  uploadImageToLibrary,
} from "@/lib/client/upload-user-image";

export interface NormalizedCropRect {
  /** 左上角 X 比例（0-1） */
  x: number;
  /** 左上角 Y 比例（0-1） */
  y: number;
  /** 裁剪宽比例（0.05-1） */
  width: number;
  /** 裁剪高比例（0.05-1） */
  height: number;
}

function clampCrop(crop: NormalizedCropRect): NormalizedCropRect {
  const x = Math.max(0, Math.min(0.95, crop.x));
  const y = Math.max(0, Math.min(0.95, crop.y));
  const width = Math.max(0.05, Math.min(1 - x, crop.width));
  const height = Math.max(0.05, Math.min(1 - y, crop.height));
  return { x, y, width, height };
}

function loadCorsImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () =>
      reject(
        new Error("图片无法加载或受跨域限制，请先将图片上传到个人图库后再裁剪"),
      );
    img.src = src;
  });
}

/**
 * 在浏览器端通过 Canvas 按归一化比例裁切图片，并自动上传至用户图库返回新 publicUrl。
 * 供「图片选中检查器 Cropper 弹窗」与「AI 证件照裁切工具 crop_image」共用。
 */
export async function cropImageToLibrary(options: {
  src: string;
  crop: NormalizedCropRect;
  name?: string;
  maxOutputEdge?: number;
}): Promise<
  | { ok: true; image: UploadedLibraryImage; width: number; height: number }
  | { ok: false; message: string }
> {
  if (typeof document === "undefined") {
    return { ok: false, message: "当前环境不支持图片裁剪" };
  }

  let img: HTMLImageElement;
  try {
    img = await loadCorsImage(options.src);
  } catch (err) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : "图片加载失败",
    };
  }

  const natW = img.naturalWidth;
  const natH = img.naturalHeight;
  if (natW <= 0 || natH <= 0) {
    return { ok: false, message: "图片尺寸无效" };
  }

  const rect = clampCrop(options.crop);
  const sx = Math.round(rect.x * natW);
  const sy = Math.round(rect.y * natH);
  const sw = Math.max(1, Math.round(rect.width * natW));
  const sh = Math.max(1, Math.round(rect.height * natH));

  const maxEdge = options.maxOutputEdge ?? 900;
  const scale = Math.min(1, maxEdge / Math.max(sw, sh));
  const outW = Math.max(1, Math.round(sw * scale));
  const outH = Math.max(1, Math.round(sh * scale));

  const canvas = document.createElement("canvas");
  canvas.width = outW;
  canvas.height = outH;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    return { ok: false, message: "无法初始化画布裁剪上下文" };
  }

  try {
    ctx.drawImage(img, sx, sy, sw, sh, 0, 0, outW, outH);
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/jpeg", 0.92),
    );
    if (!blob) {
      return {
        ok: false,
        message: "外链图片受跨域限制无法导出，请先保存到本地上传至图片库",
      };
    }

    const baseName = (options.name || "证件照_裁剪")
      .replace(/\.[^.]+$/, "")
      .trim();
    const file = new File([blob], `${baseName || "证件照_裁剪"}.jpg`, {
      type: "image/jpeg",
    });

    const uploaded = await uploadImageToLibrary(file);
    if (!uploaded.ok) {
      return { ok: false, message: uploaded.message };
    }
    return { ok: true, image: uploaded.image, width: outW, height: outH };
  } catch {
    return {
      ok: false,
      message: "外链图片受跨域限制无法直接裁剪，请先上传至个人图库",
    };
  }
}
