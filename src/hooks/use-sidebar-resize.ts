"use client";

import type React from "react";
import { useCallback, useEffect, useRef, useState } from "react";
import { useResumeStore } from "@/store/resume";
import { SIDEBAR_MAX_WIDTH, SIDEBAR_MIN_WIDTH } from "@/types/resume";

interface UseSidebarResizeOptions {
  pageId: string;
  minWidth?: number;
  maxWidth?: number;
  snapThreshold?: number;
  defaultExpandWidth?: number;
  onClick?: () => void;
}

export function useSidebarResize(options: UseSidebarResizeOptions) {
  const {
    pageId,
    minWidth = SIDEBAR_MIN_WIDTH,
    maxWidth = SIDEBAR_MAX_WIDTH,
    snapThreshold = 70,
    defaultExpandWidth = 180,
    onClick,
  } = options;

  const { resume, setSidebarWidth } = useResumeStore();
  const { previewScale } = resume.settings;
  const pageSidebarWidth =
    resume.pages.find((p) => p.id === pageId)?.layout.sidebarWidth ?? 0;
  const [isResizing, setIsResizing] = useState(false);

  const activeMoveHandlerRef = useRef<((e: PointerEvent) => void) | null>(null);
  const activeUpHandlerRef = useRef<(() => void) | null>(null);

  // 清理全局事件与鼠标手势样式
  const cleanupListeners = useCallback(() => {
    if (activeMoveHandlerRef.current) {
      document.removeEventListener("pointermove", activeMoveHandlerRef.current);
      activeMoveHandlerRef.current = null;
    }
    if (activeUpHandlerRef.current) {
      document.removeEventListener("pointerup", activeUpHandlerRef.current);
      activeUpHandlerRef.current = null;
    }
    document.body.style.cursor = "";
    document.body.style.userSelect = "";
    setIsResizing(false);
  }, []);

  // 卸载保底清理，防止拖拽过程中意外 unmount 导致事件残留
  useEffect(() => {
    return cleanupListeners;
  }, [cleanupListeners]);

  const handlePointerDownResize = useCallback(
    (e: React.PointerEvent) => {
      e.preventDefault();
      // 仅响应鼠标左键或首触点
      if (e.button !== 0) return;

      const startX = e.clientX;
      const startWidth =
        pageSidebarWidth > 0 ? pageSidebarWidth : defaultExpandWidth;
      let moved = false;

      setIsResizing(true);
      document.body.style.cursor = "col-resize";
      document.body.style.userSelect = "none";

      const onPointerMove = (moveEvent: PointerEvent) => {
        if (!moved && Math.abs(moveEvent.clientX - startX) >= 3) {
          moved = true;
        }
        if (!moved) return;

        const deltaX = (moveEvent.clientX - startX) / previewScale;
        const nextWidth = startWidth + deltaX;

        // 磁吸阈值：拉到阈值以内自动吸附为 0（纯单栏）
        if (nextWidth < snapThreshold) {
          setSidebarWidth(0, pageId);
        } else {
          const clamped = Math.min(
            maxWidth,
            Math.max(minWidth, Math.round(nextWidth)),
          );
          setSidebarWidth(clamped, pageId);
        }
      };

      const onPointerUp = () => {
        cleanupListeners();
        if (!moved) {
          onClick?.();
        }
      };

      activeMoveHandlerRef.current = onPointerMove;
      activeUpHandlerRef.current = onPointerUp;

      document.addEventListener("pointermove", onPointerMove);
      document.addEventListener("pointerup", onPointerUp);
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
      cleanupListeners,
      onClick,
    ],
  );

  return {
    isResizing,
    handlePointerDownResize,
  };
}
