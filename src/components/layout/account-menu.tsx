"use client";

import { useEffect } from "react";
import { toast } from "sonner";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useCurrentUser } from "@/hooks/use-current-user";
import { clearLocalResumes } from "@/lib/client/resume-local-cache";
import { useLoginDialog } from "@/store/login-dialog";
import { useSettingsDialog } from "@/store/settings-dialog";

export function AccountMenu() {
  const { status, user } = useCurrentUser();
  const setLoginOpen = useLoginDialog((state) => state.setOpen);
  const setBlocking = useLoginDialog((state) => state.setBlocking);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const login = params.get("login");
    const messages: Record<string, string> = {
      config: "GitHub 登录服务暂未配置，请稍后再试",
      failed: "GitHub 登录没有完成",
      google_config: "Google 登录服务暂未配置，请稍后再试",
      google_failed: "Google 登录没有完成",
    };
    if (!login || !(login in messages)) return;

    toast.error(messages[login]);

    params.delete("login");
    const next = params.toString();
    window.history.replaceState(
      null,
      "",
      next ? `${window.location.pathname}?${next}` : window.location.pathname,
    );
  }, []);

  const logout = async () => {
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } finally {
      clearLocalResumes();
      window.location.reload();
    }
  };

  if (status === "loading") {
    return null;
  }

  if (!user) {
    return (
      <button
        type="button"
        onClick={() => {
          setBlocking(true);
          setLoginOpen(true);
        }}
        className="h-7 px-2 inline-flex items-center text-xs font-medium rounded-md text-slate-700 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer"
      >
        登录
      </button>
    );
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger className="h-7 px-2 inline-flex items-center gap-1.5 rounded-md text-xs text-slate-700 outline-none hover:bg-slate-100 hover:text-slate-900 aria-expanded:bg-slate-100 cursor-pointer">
        {user.avatarUrl ? (
          // biome-ignore lint/performance/noImgElement: GitHub 头像地址固定尺寸
          <img
            src={user.avatarUrl}
            alt=""
            className="size-4 rounded-full"
            referrerPolicy="no-referrer"
          />
        ) : null}
        <span className="max-w-24 truncate">{user.name || "已登录"}</span>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-40 text-xs">
        <DropdownMenuItem
          className="text-xs cursor-pointer"
          onClick={() => {
            useSettingsDialog.getState().openDialog();
          }}
        >
          AI 额度与充值
        </DropdownMenuItem>
        <DropdownMenuItem
          className="text-xs cursor-pointer"
          onClick={() => {
            void logout();
          }}
        >
          退出
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
