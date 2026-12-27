"use client";

import type React from "react";
import { useCallback, useEffect, useState } from "react";
import { useResumeStore } from "@/store/resume";

/**
 * 简历标题编辑、草稿与状态同步 Hook（原子 selector 订阅，仅标题变更时重渲染）
 */
export function useResumeTitle() {
  const rawTitle = useResumeStore((state) => state.resume.metadata.title);
  const setTitle = useResumeStore((state) => state.setTitle);
  const currentTitle = rawTitle || "未命名";

  const [isEditing, setIsEditing] = useState(false);
  const [titleInput, setTitleInput] = useState(currentTitle);

  useEffect(() => {
    if (!isEditing) {
      setTitleInput(currentTitle);
    }
  }, [currentTitle, isEditing]);

  const startEditing = useCallback(() => {
    setTitleInput(currentTitle);
    setIsEditing(true);
  }, [currentTitle]);

  const cancelEditing = useCallback(() => {
    setTitleInput(currentTitle);
    setIsEditing(false);
  }, [currentTitle]);

  const submitTitle = useCallback(() => {
    const trimmed = titleInput.trim();
    const finalTitle = trimmed || "未命名";
    setTitle(finalTitle);
    setTitleInput(finalTitle);
    setIsEditing(false);
  }, [titleInput, setTitle]);

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLInputElement>) => {
      if (e.key === "Enter") {
        submitTitle();
      } else if (e.key === "Escape") {
        cancelEditing();
      }
    },
    [submitTitle, cancelEditing],
  );

  return {
    title: currentTitle,
    titleInput,
    isEditing,
    setTitleInput,
    startEditing,
    cancelEditing,
    submitTitle,
    handleKeyDown,
  };
}
