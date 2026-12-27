"use client";

import type React from "react";
import { useEffect } from "react";
import { Loading } from "@/components/ui/loading";
import { useCurrentUser } from "@/hooks/use-current-user";
import { useLoginDialog } from "@/store/login-dialog";

export function AuthGate({ children }: { children: React.ReactNode }) {
  const { status, user } = useCurrentUser();
  const setOpen = useLoginDialog((state) => state.setOpen);
  const setBlocking = useLoginDialog((state) => state.setBlocking);

  useEffect(() => {
    if (status !== "ready") return;
    if (!user) {
      setBlocking(true);
      setOpen(true);
      return;
    }
    setBlocking(false);
    setOpen(false);
  }, [setBlocking, setOpen, status, user]);

  if (status === "loading") {
    return (
      <div className="flex flex-1 items-center justify-center">
        <Loading />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="flex flex-1 items-center justify-center px-6 text-center text-sm text-slate-500">
        请先登录后使用编辑器和简历列表
      </div>
    );
  }

  return children;
}
