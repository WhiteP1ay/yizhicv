"use client";

import type { CanvasPageMetric } from "@/lib/shared/resume-ops";

const A4_HEIGHT_PX = 1123;
const OVERFLOW_TOLERANCE_PX = 3;

/**
 * 实时测量画布中每页 A4 的高度占用率与溢出像素数（与 CanvasPageSheet 保持同一套计算口径）。
 */
export function measureCanvasMetrics(): CanvasPageMetric[] {
  if (typeof document === "undefined") return [];
  const printTarget = document.getElementById("cv-print-target");
  if (!printTarget) return [];

  const wrappers = printTarget.querySelectorAll<HTMLElement>(
    "[data-page-wrapper]",
  );
  const metrics: CanvasPageMetric[] = [];

  wrappers.forEach((wrapper, pageIndex) => {
    const pageId = wrapper.dataset.pageWrapper || `page_${pageIndex + 1}`;
    const sheet = wrapper.querySelector<HTMLElement>(".cv-page-a4");
    if (!sheet) return;

    const sheetRect = sheet.getBoundingClientRect();
    if (sheetRect.height <= 0) return;

    const scale = sheetRect.height / A4_HEIGHT_PX || 1;
    const style = window.getComputedStyle(sheet);
    const paddingTopPx = (Number.parseFloat(style.paddingTop) || 0) * scale;
    const paddingBottomPx =
      (Number.parseFloat(style.paddingBottom) || 0) * scale;

    const contentTop = sheetRect.top + paddingTopPx;
    const contentBottomLimit = sheetRect.bottom - paddingBottomPx;
    const availableHeight = Math.max(1, contentBottomLimit - contentTop);

    const sectionEls = sheet.querySelectorAll<HTMLElement>(
      ".cv-section-container",
    );
    let maxBottom = contentTop;
    for (const el of sectionEls) {
      const rect = el.getBoundingClientRect();
      if (rect.bottom > maxBottom) maxBottom = rect.bottom;
    }

    const usedHeight = Math.max(0, maxBottom - contentTop);
    const rawOverflow = Math.round((maxBottom - contentBottomLimit) / scale);
    const overflowPx = rawOverflow > OVERFLOW_TOLERANCE_PX ? rawOverflow : 0;

    metrics.push({
      pageId,
      pageIndex,
      overflowPx,
      heightRatio: Number((usedHeight / availableHeight).toFixed(2)),
      sectionCount: sectionEls.length,
    });
  });

  return metrics;
}
