"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import {
  isResumeRemoteDirty,
  saveResumeNow,
  subscribeResumePersist,
} from "@/lib/client/resume-library";
import { useResumeStore } from "@/store/resume";

export type SaveHint = "idle" | "saving" | "saved" | "local-only";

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
 * 手动保存与自动保存状态同步：文件菜单、⌘S / Ctrl+S 及顶栏轻提示。
 */
export function useResumeSave() {
  const resume = useResumeStore((state) => state.resume);
  const resumeId = resume.metadata.id;
  const [saving, setSaving] = useState(false);
  const [isMac, setIsMac] = useState(false);
  const [syncTick, setSyncTick] = useState(0);
  const [saveHint, setSaveHint] = useState<SaveHint>("idle");
  const hintTimerRef = useRef<number | null>(null);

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

  useEffect(() => {
    const clearHintTimer = () => {
      if (hintTimerRef.current !== null) {
        window.clearTimeout(hintTimerRef.current);
        hintTimerRef.current = null;
      }
    };

    const unsubscribe = subscribeResumePersist((event) => {
      if (event.id !== resumeId) return;
      setSyncTick((value) => value + 1);

      if (event.phase === "saving") {
        setSaving(true);
        if (event.source === "auto") {
          clearHintTimer();
          setSaveHint("saving");
        }
        return;
      }

      setSaving(false);
      if (event.source !== "auto") return;

      clearHintTimer();
      if (event.phase === "saved") {
        setSaveHint("saved");
        hintTimerRef.current = window.setTimeout(() => {
          setSaveHint("idle");
        }, 2500);
        return;
      }

      setSaveHint("local-only");
      hintTimerRef.current = window.setTimeout(() => {
        setSaveHint("idle");
      }, 3500);
    });

    return () => {
      unsubscribe();
      clearHintTimer();
    };
  }, [resumeId]);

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
      const mac = /(mac|iphone|ipod|ipad)/i.test(
        navigator.platform || navigator.userAgent,
      );
      const mod = mac ? event.metaKey : event.ctrlKey;
      if (!mod || event.altKey || event.key.toLowerCase() !== "s") return;

      const target = event.target as HTMLElement | null;
      const inPlainField =
        target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA");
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
    saveHint,
    saveShortcut: isMac ? "⌘S" : "Ctrl+S",
  };
}
