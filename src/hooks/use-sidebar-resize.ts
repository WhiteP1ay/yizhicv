"use client";

import type React from "react";
import { useCallback, useEffect, useRef, useState } from "react";
import { useResumeStore } from "@/store/resume";
import { useWorkspaceStore } from "@/store/workspace";
import { SIDEBAR_MAX_WIDTH, SIDEBAR_MIN_WIDTH } from "@/types/resume";

interface UseSidebarResizeOptions {
  pageId: string;
  minWidth?: number;
  maxWidth?: number;
  snapThreshold?: number;
  defaultExpandWidth?: number;
  onClick?: () => void;
}

/**
 * 分栏中线拖拽 Hook：
 * - 拖拽期间仅更新本地 liveWidth，60fps 流畅渲染；
 * - 松手时一次性提交到 useResumeStore，避免每像素刷爆撤销历史与持久化。
 */
export function useSidebarResize(options: UseSidebarResizeOptions) {
  const {
    pageId,
    minWidth = SIDEBAR_MIN_WIDTH,
    maxWidth = SIDEBAR_MAX_WIDTH,
    snapThreshold = 70,
    defaultExpandWidth = 180,
    onClick,
  } = options;

  const setSidebarWidth = useResumeStore((state) => state.setSidebarWidth);
  const pageSidebarWidth = useResumeStore(
    (state) =>
      state.resume.pages.find((p) => p.id === pageId)?.layout.sidebarWidth ?? 0,
  );
  const previewScale = useWorkspaceStore((state) => state.previewScale);

  const [liveWidth, setLiveWidth] = useState<number | null>(null);
  const isResizing = liveWidth !== null;
  const cleanupRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    return () => {
      cleanupRef.current?.();
    };
  }, []);

  const handlePointerDownResize = useCallback(
    (e: React.PointerEvent) => {
      e.preventDefault();
      if (e.button !== 0) return;

      const startX = e.clientX;
      const startWidth =
        pageSidebarWidth > 0 ? pageSidebarWidth : defaultExpandWidth;
      let moved = false;
      let latestWidth = startWidth;

      setLiveWidth(startWidth);
      document.body.style.cursor = "col-resize";
      document.body.style.userSelect = "none";

      const onPointerMove = (moveEvent: PointerEvent) => {
        if (!moved && Math.abs(moveEvent.clientX - startX) >= 3) {
          moved = true;
        }
        if (!moved) return;

        const deltaX = (moveEvent.clientX - startX) / (previewScale || 1);
        const nextWidth = startWidth + deltaX;
        latestWidth =
          nextWidth < snapThreshold
            ? 0
            : Math.min(maxWidth, Math.max(minWidth, Math.round(nextWidth)));
        setLiveWidth(latestWidth);
      };

      const finish = () => {
        document.removeEventListener("pointermove", onPointerMove);
        document.removeEventListener("pointerup", finish);
        document.removeEventListener("pointercancel", finish);
        document.body.style.cursor = "";
        document.body.style.userSelect = "";
        cleanupRef.current = null;
        setLiveWidth(null);

        if (!moved) {
          onClick?.();
        } else if (latestWidth !== pageSidebarWidth) {
          setSidebarWidth(latestWidth, pageId);
        }
      };

      cleanupRef.current = finish;
      document.addEventListener("pointermove", onPointerMove);
      document.addEventListener("pointerup", finish);
      document.addEventListener("pointercancel", finish);
    },
    [
      pageId,
      pageSidebarWidth,
      defaultExpandWidth,
      previewScale,
      snapThreshold,
      maxWidth,
      minWidth,
      setSidebarWidth,
      onClick,
    ],
  );

  return {
    isResizing,
    liveWidth,
    handlePointerDownResize,
  };
}
