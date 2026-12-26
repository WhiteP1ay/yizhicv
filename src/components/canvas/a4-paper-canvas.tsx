"use client";

import { closestCenter, DndContext } from "@dnd-kit/core";
import { Plus } from "lucide-react";
import type React from "react";
import { useA4Canvas } from "@/hooks/use-a4-canvas";
import { sanitizeCustomCss } from "@/lib/shared/sanitize-html";
import { CanvasPageSheet } from "./canvas-page-sheet";

export const A4PaperCanvas: React.FC = () => {
  const {
    title,
    titleInput,
    isEditingTitle,
    onTitleInputChange,
    onStartEditingTitle,
    onTitleSubmit,
    onTitleKeyDown,
    pages,
    canAddPage,
    isBlurMode,
    setBlurMode,
    isPaddingHighlight,
    previewScale,
    design,
    sensors,
    handleDragEnd,
    handleFocusColumnDivider,
    setSingleColumn,
    setDoubleColumn,
    handleAddSection,
    addPage,
    removePage,
    paperStyle,
    paperFontClass,
  } = useA4Canvas();

  const safeCss = sanitizeCustomCss(design.customCss);

  const handleAddSecondPage = (movedSectionIds?: string[]) => {
    const newPageId = addPage(movedSectionIds);
    if (!newPageId) return;
    window.requestAnimationFrame(() => {
      const el = document.querySelector(`[data-page-wrapper="${newPageId}"]`);
      el?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  };

  return (
    <div
      id="cv-print-target"
      style={{ width: `${794 * previewScale}px` }}
      className="cv-paper-frame flex flex-col gap-7 transition-all duration-150 ease-out flex-shrink-0"
    >
      {/* 用户自定 CSS 钩子（净化并限定在各页 .cv-page-a4 作用域内） */}
      {safeCss ? (
        <style>{`#cv-print-target .cv-page-a4 { ${safeCss} }`}</style>
      ) : null}

      <DndContext
        sensors={sensors}
        collisionDetection={closestCenter}
        onDragEnd={handleDragEnd}
      >
        {pages.map((page, index) => (
          <CanvasPageSheet
            key={page.id}
            page={page}
            pageIndex={index}
            totalPages={pages.length}
            canAddPage={canAddPage}
            previewScale={previewScale}
            pagePadding={design.pagePadding}
            headingStyle={design.headingStyle}
            isBlurMode={isBlurMode}
            onSetBlurMode={index === 0 ? setBlurMode : undefined}
            isPaddingHighlight={isPaddingHighlight}
            paperStyle={paperStyle}
            paperFontClass={paperFontClass}
            title={index === 0 ? title : undefined}
            titleInput={index === 0 ? titleInput : undefined}
            isEditingTitle={index === 0 ? isEditingTitle : undefined}
            onTitleInputChange={index === 0 ? onTitleInputChange : undefined}
            onStartEditingTitle={index === 0 ? onStartEditingTitle : undefined}
            onTitleSubmit={index === 0 ? onTitleSubmit : undefined}
            onTitleKeyDown={index === 0 ? onTitleKeyDown : undefined}
            onSetSingleColumn={setSingleColumn}
            onSetDoubleColumn={setDoubleColumn}
            onAddSection={handleAddSection}
            onFocusColumnDivider={handleFocusColumnDivider}
            onAddSecondPage={handleAddSecondPage}
            onRemovePage={removePage}
          />
        ))}
      </DndContext>

      {canAddPage ? (
        <div className="no-print flex justify-center pt-1 pb-4">
          <button
            type="button"
            data-testid="add-page-button"
            onClick={() => handleAddSecondPage()}
            title="添加第二页"
            aria-label="添加第二页"
            className="flex h-10 w-16 items-center justify-center rounded-xl border border-dashed border-slate-300 bg-white/80 text-slate-500 shadow-2xs transition-all hover:border-slate-400 hover:bg-white hover:text-slate-900 hover:shadow-sm cursor-pointer"
          >
            <Plus className="size-4" />
          </button>
        </div>
      ) : null}
    </div>
  );
};
