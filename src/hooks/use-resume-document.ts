"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { useCurrentUser } from "@/hooks/use-current-user";
import {
  flushPersist,
  markResumeOpened,
  mirrorLocalResume,
  openResume,
  schedulePersist,
} from "@/lib/client/resume-library";
import { useResumeStore } from "@/store/resume";

export function useResumeDocument(resumeId: string) {
  const router = useRouter();
  const { status, user } = useCurrentUser();
  const importResume = useResumeStore((state) => state.importResume);
  const [ready, setReady] = useState(false);
  const readyRef = useRef(false);
  const userId = user?.id ?? "";

  useEffect(() => {
    if (status !== "ready" || !userId) return;
    let cancelled = false;
    readyRef.current = false;
    setReady(false);
    void (async () => {
      try {
        const opened = await openResume(userId, resumeId);
        if (cancelled) return;
        if (!opened) {
          router.replace("/list");
          return;
        }
        if (opened.source === "local") {
          toast.message("已打开本机备份", {
            description: "账号暂时连不上，改完后可保存到云端",
          });
        } else if (opened.source === "local-newer") {
          toast.message("已恢复较新的本机改动", {
            description: "正在自动同步到账号",
          });
        }
        importResume(opened.resume);
        markResumeOpened(userId, opened.resume, opened.source);
        readyRef.current = true;
        setReady(true);
        if (opened.source === "local-newer") {
          schedulePersist(opened.resume);
        }
      } catch (error) {
        if (cancelled) return;
        toast.error(
          error instanceof Error ? error.message : "这份简历读不出来",
        );
        router.replace("/list");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [importResume, resumeId, router, status, userId]);

  useEffect(() => {
    if (!userId) return;
    return useResumeStore.subscribe((state, previous) => {
      if (!readyRef.current) return;
      if (state.resume === previous.resume) return;
      if (state.resume.metadata.id !== resumeId) return;
      mirrorLocalResume(userId, state.resume);
      schedulePersist(state.resume);
    });
  }, [resumeId, userId]);

  useEffect(() => {
    const flushCurrent = (keepalive: boolean) => {
      if (!readyRef.current) return;
      const current = useResumeStore.getState().resume;
      if (current.metadata.id !== resumeId) return;
      void flushPersist(current, { keepalive });
    };

    const onPageHide = () => flushCurrent(true);
    const onVisibility = () => {
      if (document.visibilityState === "hidden") flushCurrent(true);
    };

    window.addEventListener("pagehide", onPageHide);
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      window.removeEventListener("pagehide", onPageHide);
      document.removeEventListener("visibilitychange", onVisibility);
      flushCurrent(true);
    };
  }, [resumeId]);

  return ready;
}
