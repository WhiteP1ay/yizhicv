"use client";

import type {
  CanvasPageMetric,
  CanvasSectionMetric,
  CanvasWidowLine,
} from "@/lib/shared/resume-ops";

const A4_HEIGHT_PX = 1123;
const OVERFLOW_TOLERANCE_PX = 3;
const MAX_WIDOW_LINES_PER_PAGE = 6;
const WIDOW_LINE_MAX_RATIO = 0.28;

/**
 * 扫描单个模块内的段落和列表项，利用 Range.getClientRects() 检测多行且末行极短的「孤尾行」，
 * 供 AI 在压页时精准删减 2-5 个字即可白省一整行（约 18-22px）。
 */
function detectSectionWidowLines(
  sectionEl: HTMLElement,
  sectionId: string,
  out: CanvasWidowLine[],
) {
  const blocks = sectionEl.querySelectorAll<HTMLElement>("li, p");
  for (const block of blocks) {
    if (out.length >= MAX_WIDOW_LINES_PER_PAGE) return;
    if (block.closest("table.cv-side-layout")) continue;

    const text = (block.textContent ?? "").replace(/\s+/g, " ").trim();
    if (text.length < 18) continue;

    const blockRect = block.getBoundingClientRect();
    if (blockRect.width < 120) continue;

    const range = document.createRange();
    range.selectNodeContents(block);
    const rects = Array.from(range.getClientRects()).filter(
      (r) => r.width > 1 && r.height > 2,
    );
    if (rects.length < 2) continue;

    // 将同一视觉行的多个 inline rect 合并（按 top 差值 <= 4px 归并为一行）
    const lines: Array<{ top: number; left: number; right: number }> = [];
    for (const r of rects) {
      const existing = lines.find((line) => Math.abs(line.top - r.top) <= 4);
      if (existing) {
        existing.left = Math.min(existing.left, r.left);
        existing.right = Math.max(existing.right, r.right);
      } else {
        lines.push({ top: r.top, left: r.left, right: r.right });
      }
    }

    if (lines.length < 2) continue;
    lines.sort((a, b) => a.top - b.top);
    const lastLine = lines[lines.length - 1];
    const lastWidth = Math.max(0, lastLine.right - lastLine.left);
    const ratio = lastWidth / blockRect.width;

    if (ratio > 0 && ratio <= WIDOW_LINE_MAX_RATIO) {
      const preview = text.length > 42 ? `…${text.slice(-40)}` : text;
      out.push({
        sectionId,
        text: preview,
        lastLineRatio: Number(ratio.toFixed(2)),
      });
    }
  }
}

/**
 * 实时测量画布中每页 A4 的精细几何布局树：
 * 占用率、溢出/剩余留白 px、双栏各自高度、各模块精确像素高度以及孤尾行清单。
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
    const availableHeightScaled = Math.max(1, contentBottomLimit - contentTop);
    const availableHeight = availableHeightScaled / scale;

    const sectionEls = sheet.querySelectorAll<HTMLElement>(
      ".cv-section-container",
    );
    let maxBottom = contentTop;
    let sidebarMaxBottom = contentTop;
    let mainMaxBottom = contentTop;
    const sections: CanvasSectionMetric[] = [];
    const widowLines: CanvasWidowLine[] = [];

    for (const el of sectionEls) {
      const rect = el.getBoundingClientRect();
      if (rect.bottom > maxBottom) maxBottom = rect.bottom;

      const inSidebar = Boolean(el.closest(".cv-slot-sidebar"));
      const slot: "main" | "sidebar" = inSidebar ? "sidebar" : "main";
      if (inSidebar) {
        if (rect.bottom > sidebarMaxBottom) sidebarMaxBottom = rect.bottom;
      } else if (rect.bottom > mainMaxBottom) {
        mainMaxBottom = rect.bottom;
      }

      const sectionId = el.dataset.sectionId || "";
      const heightPx = Math.round(rect.height / scale);
      const clipped = rect.bottom > contentBottomLimit + OVERFLOW_TOLERANCE_PX;

      if (sectionId) {
        sections.push({
          id: sectionId,
          slot,
          heightPx,
          ratio: Number((heightPx / Math.max(1, availableHeight)).toFixed(2)),
          clipped,
        });
        detectSectionWidowLines(el, sectionId, widowLines);
      }
    }

    const usedHeightScaled = Math.max(0, maxBottom - contentTop);
    const rawOverflow = Math.round((maxBottom - contentBottomLimit) / scale);
    const overflowPx = rawOverflow > OVERFLOW_TOLERANCE_PX ? rawOverflow : 0;
    const remainingPx = Math.round((contentBottomLimit - maxBottom) / scale);

    const hasSidebar = Boolean(sheet.querySelector(".cv-slot-sidebar"));
    const columnHeights = hasSidebar
      ? {
          sidebarPx: Math.round(
            Math.max(0, sidebarMaxBottom - contentTop) / scale,
          ),
          mainPx: Math.round(Math.max(0, mainMaxBottom - contentTop) / scale),
        }
      : undefined;

    metrics.push({
      pageId,
      pageIndex,
      overflowPx,
      remainingPx,
      heightRatio: Number(
        (usedHeightScaled / availableHeightScaled).toFixed(2),
      ),
      sectionCount: sectionEls.length,
      ...(columnHeights ? { columnHeights } : {}),
      sections,
      ...(widowLines.length > 0 ? { widowLines } : {}),
    });
  });

  return metrics;
}
