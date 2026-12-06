"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import {
  isResumeRemoteDirty,
  saveResumeNow,
} from "@/lib/client/resume-library";
import { useResumeStore } from "@/store/resume";

function saveToast(outcome: Awaited<ReturnType<typeof saveResumeNow>>) {
  if (outcome === "saved") {
    toast.success("已保存到账号");
    return;
  }
  if (outcome === "local-only") {
    toast.message("已写入本机备份", {
      description: "账号暂时连不上，稍后可点保存再同步",
    });
    return;
  }
  toast.message("没有新的改动");
}

/**
 * 手动保存：文件菜单与 ⌘S / Ctrl+S（不抢占输入框里的原生撤销）。
 */
export function useResumeSave() {
  const resume = useResumeStore((state) => state.resume);
  const [saving, setSaving] = useState(false);
  const [isMac, setIsMac] = useState(false);
  const [syncTick, setSyncTick] = useState(0);
  const dirty = useMemo(() => {
    void syncTick;
    return isResumeRemoteDirty(resume);
  }, [resume, syncTick]);

  useEffect(() => {
    if (typeof navigator !== "undefined") {
      setIsMac(
        /(mac|iphone|ipod|ipad)/i.test(
          navigator.platform || navigator.userAgent,
        ),
      );
    }
  }, []);

  const save = useCallback(async () => {
    if (saving) return;
    const current = useResumeStore.getState().resume;
    setSaving(true);
    try {
      const outcome = await saveResumeNow(current);
      setSyncTick((value) => value + 1);
      saveToast(outcome);
    } finally {
      setSaving(false);
    }
  }, [saving]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      const mac =
        /(mac|iphone|ipod|ipad)/i.test(
          navigator.platform || navigator.userAgent,
        );
      const mod = mac ? event.metaKey : event.ctrlKey;
      if (!mod || event.altKey || event.key.toLowerCase() !== "s") return;

      const target = event.target as HTMLElement | null;
      const inPlainField =
        target &&
        (target.tagName === "INPUT" || target.tagName === "TEXTAREA");
      if (inPlainField) return;

      event.preventDefault();
      void save();
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [save]);

  useEffect(() => {
    return useResumeStore.subscribe((state, previous) => {
      if (state.resume !== previous.resume) {
        setSyncTick((value) => value + 1);
      }
    });
  }, []);

  return {
    save,
    saving,
    dirty,
    saveShortcut: isMac ? "⌘S" : "Ctrl+S",
  };
}