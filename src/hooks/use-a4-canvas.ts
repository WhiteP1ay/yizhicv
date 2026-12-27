"use client";

import {
  type DragEndEvent,
  PointerSensor,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import { arrayMove } from "@dnd-kit/sortable";
import type React from "react";
import { useCallback, useMemo } from "react";
import { useResumeTitle } from "@/hooks/use-resume-title";
import { useActiveEditorStore } from "@/store/active-editor";
import { useResumeStore } from "@/store/resume";
import { useWorkspaceStore } from "@/store/workspace";
import { MAX_RESUME_PAGES, type ResumePage } from "@/types/resume";

export function useA4Canvas() {
  const pages = useResumeStore((state) => state.resume.pages);
  const design = useResumeStore((state) => state.resume.design);
  const isBlurMode = useResumeStore(
    (state) => state.resume.settings.isBlurMode,
  );
  const setActivePageId = useResumeStore((state) => state.setActivePageId);
  const setBlurMode = useResumeStore((state) => state.setBlurMode);
  const addPage = useResumeStore((state) => state.addPage);
  const removePage = useResumeStore((state) => state.removePage);
  const addDefaultSection = useResumeStore((state) => state.addDefaultSection);
  const updatePages = useResumeStore((state) => state.updatePages);

  const previewScale = useWorkspaceStore((state) => state.previewScale);
  const isPaddingHighlight = useWorkspaceStore(
    (state) => state.isPaddingHighlight,
  );
  const printingRedacted = useWorkspaceStore((state) => state.printingRedacted);

  const setActiveSectionId = useActiveEditorStore(
    (state) => state.setActiveSectionId,
  );
  const setFocusedTarget = useActiveEditorStore(
    (state) => state.setFocusedTarget,
  );

  const {
    title,
    titleInput,
    isEditing: isEditingTitle,
    setTitleInput: onTitleInputChange,
    startEditing: onStartEditingTitle,
    submitTitle: onTitleSubmit,
    handleKeyDown: onTitleKeyDown,
  } = useResumeTitle();

  const handleFocusColumnDivider = useCallback(
    (pageId: string) => {
      setActivePageId(pageId);
      setActiveSectionId(null);
      setFocusedTarget("columnDivider");
    },
    [setActivePageId, setActiveSectionId, setFocusedTarget],
  );

  // dnd-kit 传感器配置：移动 5px 激活，避免点击文本时误触拖拽
  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 5,
      },
    }),
  );

  // 拖拽结束处理：支持同页排序、同页跨栏穿梭，以及跨页拖拽模块
  const handleDragEnd = useCallback(
    (event: DragEndEvent) => {
      const { active, over } = event;
      if (!over || active.id === over.id) return;

      const activeId = String(active.id);
      const overId = String(over.id);

      let sourcePageIdx = -1;
      let sourceSecIdx = -1;
      let targetPageIdx = -1;
      let targetSecIdx = -1;

      pages.forEach((page, pIdx) => {
        const sIdx = page.sections.findIndex((s) => s.id === activeId);
        if (sIdx !== -1) {
          sourcePageIdx = pIdx;
          sourceSecIdx = sIdx;
        }
        const tIdx = page.sections.findIndex((s) => s.id === overId);
        if (tIdx !== -1) {
          targetPageIdx = pIdx;
          targetSecIdx = tIdx;
        }
      });

      if (sourcePageIdx === -1 || targetPageIdx === -1) return;

      if (sourcePageIdx === targetPageIdx) {
        const page = pages[sourcePageIdx];
        const targetSlot = page.sections[targetSecIdx].slot;
        const nextSections = [...page.sections];
        if (nextSections[sourceSecIdx].slot !== targetSlot) {
          nextSections[sourceSecIdx] = {
            ...nextSections[sourceSecIdx],
            slot: targetSlot,
          };
        }
        const reordered = arrayMove(nextSections, sourceSecIdx, targetSecIdx);
        const nextPages = pages.map((item, idx) =>
          idx === sourcePageIdx ? { ...item, sections: reordered } : item,
        );
        updatePages(nextPages);
        return;
      }

      // 跨页移动模块
      const movingSection = pages[sourcePageIdx].sections[sourceSecIdx];
      const targetSlot = pages[targetPageIdx].sections[targetSecIdx].slot;
      const moved = { ...movingSection, slot: targetSlot };

      const nextPages: ResumePage[] = pages.map((page, idx) => {
        if (idx === sourcePageIdx) {
          return {
            ...page,
            sections: page.sections.filter((s) => s.id !== activeId),
          };
        }
        if (idx === targetPageIdx) {
          const inserted = [...page.sections];
          inserted.splice(targetSecIdx, 0, moved);
          return { ...page, sections: inserted };
        }
        return page;
      });
      updatePages(nextPages);
    },
    [pages, updatePages],
  );

  const handleAddSection = useCallback(
    (slot: "main" | "sidebar", pageId: string) => {
      return addDefaultSection(slot, pageId);
    },
    [addDefaultSection],
  );

  const paperStyle = useMemo<React.CSSProperties>(
    () =>
      ({
        width: "794px",
        height: "1123px",
        overflow: "clip",
        transform: `scale(${previewScale})`,
        transformOrigin: "top left",
        padding: `${design.pagePadding}mm`,
        fontSize: `${design.fontSize}pt`,
        lineHeight: design.lineHeight,
        color: "#1e293b",
        "--cv-theme": design.themeColor,
        "--cv-line-height": design.lineHeight,
        "--cv-gap": `${design.sectionGap}px`,
        "--cv-page-padding": `${design.pagePadding}mm`,
      }) as React.CSSProperties,
    [
      previewScale,
      design.pagePadding,
      design.fontSize,
      design.lineHeight,
      design.themeColor,
      design.sectionGap,
    ],
  );

  const paperFontClass = useMemo(() => {
    if (design.fontFamily === "serif") return "font-serif";
    if (design.fontFamily === "mono") return "font-mono";
    return "font-sans";
  }, [design.fontFamily]);

  return {
    pages,
    canAddPage: pages.length < MAX_RESUME_PAGES,
    design,
    isBlurMode,
    setBlurMode,
    isPaddingHighlight,
    printingRedacted,
    previewScale,
    sensors,
    handleDragEnd,
    handleFocusColumnDivider,
    handleAddSection,
    addPage,
    removePage,
    paperStyle,
    paperFontClass,
    title,
    titleInput,
    isEditingTitle,
    onTitleInputChange,
    onStartEditingTitle,
    onTitleSubmit,
    onTitleKeyDown,
  };
}
