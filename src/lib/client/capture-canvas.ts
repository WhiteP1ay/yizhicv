"use client";

import { domToJpeg } from "modern-screenshot";

const A4_WIDTH_PX = 794;
const A4_HEIGHT_PX = 1123;
const FALLBACK_AVATAR_SVG =
  "data:image/svg+xml;charset=utf-8,%3Csvg xmlns='http://www.w3.org/2000/svg' width='120' height='120' viewBox='0 0 120 120'%3E%3Crect width='120' height='120' fill='%23e2e8f0'/%3E%3Ccircle cx='60' cy='46' r='20' fill='%2394a3b8'/%3E%3Cpath d='M24 108c4-22 20-34 36-34s32 12 36 34' fill='%2394a3b8'/%3E%3C/svg%3E";

export interface CanvasScreenshot {
  pageId: string;
  pageIndex: number;
  dataUrl: string;
}

/**
 * 截取左侧 A4 画布的干净打印级 JPEG 画面，供 DeepSeek 多模态视觉直接评估排版与美感。
 * - 自动过滤 `.no-print` 编辑器浮层与拖拽手柄
 * - 还原外层缩放，固定按 A4 比例输出（约 600px 宽，单页约 40-80KB）
 * - 跨域外部图片加载失败时优雅降级占位，绝不因 CORS 阻塞截图
 */
export async function captureCanvasScreenshots(options?: {
  pageIndex?: number;
  scale?: number;
  quality?: number;
}): Promise<CanvasScreenshot[]> {
  if (typeof document === "undefined") return [];
  const printTarget = document.getElementById("cv-print-target");
  if (!printTarget) return [];

  const wrappers = Array.from(
    printTarget.querySelectorAll<HTMLElement>("[data-page-wrapper]"),
  );
  if (wrappers.length === 0) return [];

  const scale = options?.scale ?? 0.75;
  const quality = options?.quality ?? 0.8;
  const results: CanvasScreenshot[] = [];

  for (let i = 0; i < wrappers.length; i += 1) {
    if (options?.pageIndex !== undefined && options.pageIndex !== i) {
      continue;
    }
    const wrapper = wrappers[i];
    const sheet = wrapper.querySelector<HTMLElement>(".cv-page-a4");
    if (!sheet) continue;

    const pageId = wrapper.dataset.pageWrapper || `page_${i + 1}`;
    try {
      const dataUrl = await domToJpeg(sheet, {
        width: A4_WIDTH_PX,
        height: A4_HEIGHT_PX,
        scale,
        quality,
        backgroundColor: "#ffffff",
        style: {
          transform: "none",
          margin: "0",
          boxShadow: "none",
        },
        filter: (node) => {
          if (node instanceof Element && node.classList.contains("no-print")) {
            return false;
          }
          return true;
        },
        fetch: {
          bypassingCache: false,
          placeholderImage: FALLBACK_AVATAR_SVG,
        },
      });

      if (dataUrl?.startsWith("data:image/jpeg;base64,")) {
        results.push({ pageId, pageIndex: i, dataUrl });
      }
    } catch {
      // 单个页面截图失败时不中断整条 AI 链路
    }
  }

  return results;
}
