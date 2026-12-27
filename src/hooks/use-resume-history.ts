"use client";

import { useCallback, useEffect } from "react";
import { useStore } from "zustand";
import { isMacPlatform, useIsMac } from "@/hooks/use-platform";
import { useResumeStore } from "@/store/resume";

/**
 * 简历时间旅行（撤销/重做）Hook
 */
export function useResumeHistory() {
  const temporal = useResumeStore.temporal;
  const isMac = useIsMac();

  const canUndo = useStore(temporal, (s) => s.pastStates.length > 0);
  const canRedo = useStore(temporal, (s) => s.futureStates.length > 0);

  const undo = useCallback(() => {
    if (canUndo) {
      useResumeStore.temporal.getState().undo();
    }
  }, [canUndo]);

  const redo = useCallback(() => {
    if (canRedo) {
      useResumeStore.temporal.getState().redo();
    }
  }, [canRedo]);

  const clear = useCallback(() => {
    useResumeStore.temporal.getState().clear();
  }, []);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.defaultPrevented) return;

      const target = e.target as HTMLElement | null;
      const isInput =
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.isContentEditable ||
          target.closest(".cm-editor") ||
          target.closest(".ProseMirror"));

      if (isInput) return;

      const macPlatform = isMacPlatform();
      const isUndo =
        (macPlatform ? e.metaKey : e.ctrlKey) &&
        !e.shiftKey &&
        e.key.toLowerCase() === "z";

      const isRedo =
        (macPlatform &&
          e.metaKey &&
          e.shiftKey &&
          e.key.toLowerCase() === "z") ||
        (!macPlatform &&
          e.ctrlKey &&
          e.shiftKey &&
          e.key.toLowerCase() === "z") ||
        (!macPlatform && e.ctrlKey && e.key.toLowerCase() === "y");

      if (isUndo) {
        e.preventDefault();
        useResumeStore.temporal.getState().undo();
      } else if (isRedo) {
        e.preventDefault();
        useResumeStore.temporal.getState().redo();
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, []);

  return {
    canUndo,
    canRedo,
    undo,
    redo,
    clear,
    isMac,
    undoShortcut: isMac ? "Cmd+Z" : "Ctrl+Z",
    redoShortcut: isMac ? "Shift+Cmd+Z" : "Ctrl+Shift+Z",
  };
}
