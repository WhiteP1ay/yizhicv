"use client";

import type React from "react";
import { useCallback, useEffect, useRef, useState } from "react";
import { useWorkspaceStore } from "@/store/workspace";

interface UseRightPanelResizeOptions {
  minWidth?: number;
  maxWidth?: number;
  defaultWidth?: number;
  snapCollapseThreshold?: number;
}

/**
 * 右侧面板拖拽调节宽度 Hook：
 * - 拖拽期间仅更新本地预览态，松手后再一次性提交到 useWorkspaceStore（避免每像素写 localStorage）。
 */
export function useRightPanelResize(options: UseRightPanelResizeOptions = {}) {
  const {
    minWidth = 260,
    maxWidth = 780,
    defaultWidth = 336,
    snapCollapseThreshold = 180,
  } = options;

  const storedWidth = useWorkspaceStore((state) => state.rightPanelWidth);
  const storedCollapsed = useWorkspaceStore(
    (state) => state.isRightPanelCollapsed,
  );
  const setRightPanelWidth = useWorkspaceStore(
    (state) => state.setRightPanelWidth,
  );
  const setIsRightPanelCollapsed = useWorkspaceStore(
    (state) => state.setIsRightPanelCollapsed,
  );

  const [dragState, setDragState] = useState<{
    width: number;
    collapsed: boolean;
  } | null>(null);

  const width = dragState ? dragState.width : storedWidth || defaultWidth;
  const isCollapsed = dragState ? dragState.collapsed : storedCollapsed;
  const isResizing = dragState !== null;

  const lastWidthRef = useRef<number>(
    storedWidth >= minWidth ? storedWidth : defaultWidth,
  );
  const widthRef = useRef<number>(width);
  widthRef.current = width;

  useEffect(() => {
    if (storedWidth >= minWidth) {
      lastWidthRef.current = storedWidth;
    }
  }, [storedWidth, minWidth]);

  const cleanupRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    return () => {
      cleanupRef.current?.();
    };
  }, []);

  const handleSetIsCollapsed = useCallback(
    (action: React.SetStateAction<boolean>) => {
      setIsRightPanelCollapsed((prev) => {
        const next = typeof action === "function" ? action(prev) : action;
        if (!next && prev) {
          setRightPanelWidth(lastWidthRef.current || defaultWidth);
        }
        return next;
      });
    },
    [defaultWidth, setIsRightPanelCollapsed, setRightPanelWidth],
  );

  const handlePointerDownResize = useCallback(
    (e: React.PointerEvent) => {
      e.preventDefault();
      if (e.button !== 0) return;

      const startX = e.clientX;
      const startWidth = storedCollapsed ? 56 : widthRef.current;
      const initialCollapsed = storedCollapsed;
      const preDragWidth = lastWidthRef.current || defaultWidth;

      let latest = { width: widthRef.current, collapsed: storedCollapsed };
      setDragState(latest);
      document.body.style.cursor = "col-resize";
      document.body.style.userSelect = "none";

      const onPointerMove = (moveEvent: PointerEvent) => {
        const deltaX = startX - moveEvent.clientX;
        const currentTargetWidth = startWidth + deltaX;
        const computedMaxWidth = Math.min(
          maxWidth,
          typeof window !== "undefined" ? window.innerWidth - 320 : maxWidth,
        );

        if (initialCollapsed) {
          if (deltaX > 24) {
            const nextWidth = Math.min(
              computedMaxWidth,
              Math.max(minWidth, Math.round(preDragWidth + (deltaX - 24))),
            );
            lastWidthRef.current = nextWidth;
            latest = { width: nextWidth, collapsed: false };
            setDragState(latest);
          }
        } else if (currentTargetWidth < snapCollapseThreshold) {
          latest = { width: latest.width, collapsed: true };
          setDragState(latest);
        } else {
          const clamped = Math.min(
            computedMaxWidth,
            Math.max(minWidth, Math.round(currentTargetWidth)),
          );
          if (currentTargetWidth >= minWidth) {
            lastWidthRef.current = clamped;
          }
          latest = { width: clamped, collapsed: false };
          setDragState(latest);
        }
      };

      const finish = () => {
        document.removeEventListener("pointermove", onPointerMove);
        document.removeEventListener("pointerup", finish);
        document.removeEventListener("pointercancel", finish);
        document.body.style.cursor = "";
        document.body.style.userSelect = "";
        cleanupRef.current = null;
        setDragState(null);
        setIsRightPanelCollapsed(latest.collapsed);
        if (!latest.collapsed) {
          setRightPanelWidth(latest.width);
        }
      };

      cleanupRef.current = finish;
      document.addEventListener("pointermove", onPointerMove);
      document.addEventListener("pointerup", finish);
      document.addEventListener("pointercancel", finish);
    },
    [
      storedCollapsed,
      minWidth,
      maxWidth,
      defaultWidth,
      snapCollapseThreshold,
      setIsRightPanelCollapsed,
      setRightPanelWidth,
    ],
  );

  const handleDoubleClickResize = useCallback(() => {
    if (isCollapsed) {
      setIsRightPanelCollapsed(false);
      setRightPanelWidth(lastWidthRef.current || defaultWidth);
    } else if (Math.abs(width - defaultWidth) > 8) {
      setRightPanelWidth(defaultWidth);
      lastWidthRef.current = defaultWidth;
    } else {
      setIsRightPanelCollapsed(true);
    }
  }, [
    isCollapsed,
    width,
    defaultWidth,
    setIsRightPanelCollapsed,
    setRightPanelWidth,
  ]);

  return {
    width,
    setWidth: setRightPanelWidth,
    isCollapsed,
    setIsCollapsed: handleSetIsCollapsed,
    isResizing,
    handlePointerDownResize,
    handleDoubleClickResize,
  };
}
