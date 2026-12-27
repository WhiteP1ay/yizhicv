"use client";

import { useRouter } from "next/navigation";
import type React from "react";
import { useCallback, useRef } from "react";
import { toast } from "sonner";
import {
  createResume,
  flushResumeBeforeNavigate,
} from "@/lib/client/resume-library";
import { parseResumeDocument } from "@/lib/shared/resume-document";
import { useActiveEditorStore } from "@/store/active-editor";
import { confirmDialog } from "@/store/confirm-dialog";
import { useResumeStore } from "@/store/resume";
import { useWorkspaceStore } from "@/store/workspace";
import { getResumeExportName } from "@/types/resume";

const MAX_IMPORT_JSON_BYTES = 2 * 1024 * 1024;

interface UseResumeFileActionsOptions {
  onActionComplete?: () => void;
}

/**
 * 简历文档生命周期与文件流管理 Hook（回调内直接读 getState，不订阅整份 resume 避免无关重渲染）
 */
export function useResumeFileActions(
  options: UseResumeFileActionsOptions = {},
) {
  const { onActionComplete } = options;
  const router = useRouter();
  const clearResume = useResumeStore((state) => state.clearResume);
  const importResume = useResumeStore((state) => state.importResume);
  const setActiveEditor = useActiveEditorStore(
    (state) => state.setActiveEditor,
  );
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleNew = useCallback(() => {
    onActionComplete?.();
    void (async () => {
      try {
        await flushResumeBeforeNavigate(useResumeStore.getState().resume);
        const next = await createResume();
        router.push(`/app/${next.metadata.id}`);
      } catch (error) {
        toast.error(error instanceof Error ? error.message : "简历暂时建不了");
      }
    })();
  }, [onActionComplete, router]);

  const handleClear = useCallback(() => {
    onActionComplete?.();
    void (async () => {
      const ok = await confirmDialog({
        title: "清空内容",
        description: "这份简历的内容会被清空，此操作不可撤销。",
        confirmLabel: "清空",
        destructive: true,
      });
      if (!ok) return;
      clearResume();
    })();
  }, [clearResume, onActionComplete]);

  const triggerImport = useCallback(() => {
    onActionComplete?.();
    fileInputRef.current?.click();
  }, [onActionComplete]);

  const handleFileChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      e.target.value = "";
      if (!file) return;
      if (file.size > MAX_IMPORT_JSON_BYTES) {
        toast.error("导入失败：JSON 文件不能超过 2MB");
        return;
      }

      const reader = new FileReader();
      reader.onload = (event) => {
        try {
          const raw = JSON.parse(event.target?.result as string);
          if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
            toast.error("导入失败：文件格式不符合一纸简历规范");
            return;
          }
          const current = useResumeStore.getState().resume;
          const rawMeta =
            raw.metadata && typeof raw.metadata === "object"
              ? (raw.metadata as Record<string, unknown>)
              : {};
          // 单次走 parseResumeDocument 完成 Schema 校验与 HTML/CSS 净化
          const imported = parseResumeDocument({
            ...raw,
            metadata: {
              ...rawMeta,
              id: current.metadata.id,
              createdAt: current.metadata.createdAt,
              updatedAt: new Date().toISOString(),
            },
          });
          if (!imported) {
            toast.error("导入失败：文件格式不符合一纸简历规范");
            return;
          }
          importResume(imported);
          toast.success("简历导入成功");
        } catch {
          toast.error("导入失败：无效的 JSON 文件");
        }
      };
      reader.readAsText(file);
    },
    [importResume],
  );

  /**
   * 导出 PDF：
   * - 脱敏模式下启用打印专用真脱敏视图（服务端同款等宽占位字符 + 匿名占位图），杜绝 PDF 底层明文泄露；
   * - 普通模式直接打印实时画布。
   */
  const exportPdf = useCallback(() => {
    onActionComplete?.();
    setActiveEditor(null, null);
    if (
      document.activeElement instanceof HTMLElement &&
      document.activeElement.tagName !== "BODY"
    ) {
      document.activeElement.blur();
    }

    const current = useResumeStore.getState().resume;
    const useRedactedPrint = Boolean(current.settings.isBlurMode);
    if (useRedactedPrint) {
      useWorkspaceStore.getState().setPrintingRedacted(true);
    }

    const previousTitle = document.title;
    document.title = getResumeExportName(current);

    let restored = false;
    const restore = () => {
      if (restored) return;
      restored = true;
      document.title = previousTitle;
      if (useRedactedPrint) {
        useWorkspaceStore.getState().setPrintingRedacted(false);
      }
      window.removeEventListener("afterprint", restore);
    };
    window.addEventListener("afterprint", restore);

    window.setTimeout(() => {
      window.print();
      window.setTimeout(restore, 1000);
    }, 120);
  }, [onActionComplete, setActiveEditor]);

  const exportJson = useCallback(() => {
    onActionComplete?.();
    const current = useResumeStore.getState().resume;
    const jsonString = JSON.stringify(current, null, 2);
    const blob = new Blob([jsonString], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const fileName = `${getResumeExportName(current)}.json`;

    const a = document.createElement("a");
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }, [onActionComplete]);

  return {
    fileInputRef,
    handleNew,
    handleClear,
    triggerImport,
    handleFileChange,
    exportPdf,
    exportJson,
  };
}
