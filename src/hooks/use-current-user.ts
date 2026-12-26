"use client";

import { useEffect } from "react";
import { create } from "zustand";
import type { PublicUser } from "@/types/auth";

type CurrentUserState = {
  status: "loading" | "ready";
  user: PublicUser | null;
  reload: () => Promise<void>;
};

let started = false;
let inflight: Promise<void> | null = null;

const useCurrentUserStore = create<CurrentUserState>((set) => ({
  status: "loading",
  user: null,
  reload: () => {
    if (inflight) return inflight;
    started = true;
    inflight = (async () => {
      try {
        const response = await fetch("/api/auth/me");
        const data: { user: PublicUser | null } = await response.json();
        set({ user: data.user, status: "ready" });
      } catch {
        set({ user: null, status: "ready" });
      } finally {
        inflight = null;
      }
    })();
    return inflight;
  },
}));

export function useCurrentUser() {
  const status = useCurrentUserStore((state) => state.status);
  const user = useCurrentUserStore((state) => state.user);
  const reload = useCurrentUserStore((state) => state.reload);

  useEffect(() => {
    if (!started) {
      void reload();
    }
  }, [reload]);

  return { status, user, reload };
}
