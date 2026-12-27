"use client";

import type React from "react";
import { useCallback, useEffect } from "react";
import { SettingsDialog } from "@/components/ai/settings-dialog";
import { A4PaperCanvas } from "@/components/canvas/a4-paper-canvas";
import { ImageTray } from "@/components/canvas/image-tray";
import { AppTopBar } from "@/components/layout/app-top-bar";
import { AuthGate } from "@/components/layout/auth-gate";
import { ShareDialog } from "@/components/layout/share-dialog";
import { ContextInspector } from "@/components/panel/context-inspector";
import { RightPanel } from "@/components/panel/right-panel";
import { Loading } from "@/components/ui/loading";
import { useResumeDocument } from "@/hooks/use-resume-document";
import { useActiveEditorStore } from "@/store/active-editor";

export function ResumeEditor({ resumeId }: { resumeId: string }) {
  const ready = useResumeDocument(resumeId);
  const setActiveEditor = useActiveEditorStore(
    (state) => state.setActiveEditor,
  );

  const handleDeselect = useCallback(() => {
    setActiveEditor(null, null);
    if (
      document.activeElement instanceof HTMLElement &&
      document.activeElement.tagName !== "BODY"
    ) {
      document.activeElement.blur();
    }
  }, [setActiveEditor]);

  const handleWorkspacePointerDown = (e: React.PointerEvent<HTMLElement>) => {
    const target = e.target as HTMLElement | null;
    if (!target) return;
    if (
      target.closest(".cv-section-container") ||
      target.closest("[data-context-inspector]") ||
      target.closest("button") ||
      target.closest("input") ||
      target.closest(".canvas-top-bar") ||
      target.closest(".cursor-col-resize")
    ) {
      return;
    }
    handleDeselect();
  };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || e.defaultPrevented) return;
      // 弹窗、确认框、下拉菜单或表单输入处于激活态时，不抢占 Esc 清除画布选中
      if (
        document.querySelector(
          '[role="dialog"], [role="alertdialog"], [role="menu"]',
        )
      ) {
        return;
      }
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" || target.tagName === "TEXTAREA")
      ) {
        return;
      }
      handleDeselect();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [handleDeselect]);

  return (
    <div className="cv-editor-shell flex flex-col h-screen w-screen overflow-hidden bg-slate-100/90 relative select-none">
      <AppTopBar />

      <AuthGate>
        <div className="cv-editor-body flex flex-1 overflow-hidden relative">
          {ready ? (
            <>
              <main
                data-testid="canvas-workspace"
                onPointerDown={handleWorkspacePointerDown}
                className="flex-1 overflow-auto flex items-start p-6 md:p-10 relative"
              >
                <div className="cv-canvas-stage mx-auto flex items-start gap-5">
                  <A4PaperCanvas />
                  <ContextInspector />
                </div>
              </main>
              <RightPanel />
            </>
          ) : (
            <main className="flex flex-1 items-center justify-center">
              <Loading />
            </main>
          )}
        </div>
      </AuthGate>

      <ImageTray />
      <SettingsDialog />
      <ShareDialog />
    </div>
  );
}
