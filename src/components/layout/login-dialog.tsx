"use client";

import { SiGithub } from "@icons-pack/react-simple-icons";
import { FlaskConical, Sparkles, X } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { BrandLogo } from "@/components/layout/brand-logo";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useCurrentUser } from "@/hooks/use-current-user";
import { useLoginDialog } from "@/store/login-dialog";

function GoogleIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={className}
      aria-hidden="true"
      focusable="false"
    >
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.3h6.44a5.51 5.51 0 0 1-2.39 3.62v3h3.87c2.26-2.08 3.57-5.15 3.57-8.65Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.07 7.93-2.9l-3.87-3a7.17 7.17 0 0 1-10.67-3.77H1.4v3.1A12 12 0 0 0 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.39 14.33A7.2 7.2 0 0 1 5.01 12c0-.81.14-1.6.38-2.33V6.57H1.4A12 12 0 0 0 0 12c0 1.94.46 3.77 1.4 5.43l3.99-3.1Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.4 6.57l3.99 3.1A7.16 7.16 0 0 1 12 4.75Z"
      />
    </svg>
  );
}

export function LoginDialog() {
  const open = useLoginDialog((state) => state.open);
  const blocking = useLoginDialog((state) => state.blocking);
  const setOpen = useLoginDialog((state) => state.setOpen);
  const { devLoginEnabled, reload } = useCurrentUser();
  const [devLoggingIn, setDevLoggingIn] = useState(false);

  const handleDevLogin = async () => {
    if (devLoggingIn) return;
    setDevLoggingIn(true);
    try {
      const response = await fetch("/api/auth/dev-login", { method: "POST" });
      if (!response.ok) {
        toast.error("本地测试登录未开启");
        return;
      }
      await reload();
      setOpen(false);
    } catch {
      toast.error("本地测试登录失败");
    } finally {
      setDevLoggingIn(false);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next && blocking) return;
        setOpen(next);
      }}
    >
      <DialogContent className="sm:max-w-[440px] gap-0 overflow-hidden rounded-2xl border-0 bg-white p-0 shadow-[0_24px_64px_-16px_rgba(15,23,42,0.28),0_4px_16px_-4px_rgba(15,23,42,0.1)] ring-1 ring-slate-900/[0.08]">
        {/* 深色系顶部视觉区：品牌标题 + 右侧悬浮迷你简历画布 */}
        <div className="relative overflow-hidden bg-gradient-to-br from-slate-900 via-slate-950 to-[#070B14] px-7 pt-6 pb-6 select-none">
          <div
            className="pointer-events-none absolute inset-0 opacity-[0.18]"
            style={{
              backgroundImage:
                "radial-gradient(rgba(255,255,255,0.45) 1px, transparent 1px)",
              backgroundSize: "16px 16px",
            }}
          />
          <div className="pointer-events-none absolute -top-12 -right-8 size-48 rounded-full bg-indigo-400/15 blur-3xl" />

          {/* 右侧装饰：微倾悬浮的迷你 A4 双栏简历画布，呼应产品本身 */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute right-5 -bottom-7 w-36 -rotate-6"
          >
            <div className="absolute -inset-0.5 translate-x-2 translate-y-1.5 rounded-lg border border-white/[0.06] bg-white/[0.02]" />
            <div className="relative rounded-lg border border-white/[0.14] bg-white/[0.06] p-2.5 shadow-2xl backdrop-blur-xs">
              <div className="flex items-center gap-2 border-b border-white/[0.08] pb-2">
                <div className="size-4 shrink-0 rounded-full bg-white/25" />
                <div className="flex-1 space-y-1">
                  <div className="h-1.5 w-11 rounded-full bg-white/65" />
                  <div className="h-1 w-16 rounded-full bg-white/25" />
                </div>
              </div>
              <div className="mt-2 grid grid-cols-[34%_1px_1fr] gap-2">
                <div className="space-y-1.5">
                  <div className="h-1 w-full rounded-full bg-white/30" />
                  <div className="h-1 w-4/5 rounded-full bg-white/15" />
                  <div className="h-1 w-3/4 rounded-full bg-white/15" />
                  <div className="pt-1 h-1 w-full rounded-full bg-white/25" />
                  <div className="h-1 w-2/3 rounded-full bg-white/15" />
                </div>
                <div className="bg-white/[0.12]" />
                <div className="space-y-1.5">
                  <div className="h-1.5 w-10 rounded-full bg-white/45" />
                  <div className="h-1 w-full rounded-full bg-white/20" />
                  <div className="h-1 w-5/6 rounded-full bg-white/20" />
                  <div className="pt-1 h-1.5 w-9 rounded-full bg-white/40" />
                  <div className="h-1 w-full rounded-full bg-white/18" />
                  <div className="h-1 w-3/4 rounded-full bg-white/15" />
                </div>
              </div>
            </div>
          </div>

          <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-slate-950/90 via-slate-950/35 to-transparent" />
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-8 bg-gradient-to-t from-slate-950/60 to-transparent" />
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-px bg-white/10" />

          {!blocking ? (
            <DialogClose
              aria-label="关闭登录框"
              className="absolute top-3.5 right-3.5 z-10 inline-flex size-7 items-center justify-center rounded-full bg-white/10 text-white/75 backdrop-blur-md ring-1 ring-white/15 transition-colors hover:bg-white/20 hover:text-white cursor-pointer"
            >
              <X className="size-3.5" />
            </DialogClose>
          ) : null}

          <div className="relative z-10 flex items-center gap-3 py-1">
            <BrandLogo tone="light" className="size-8 shrink-0" />
            <DialogHeader className="gap-0.5 text-left">
              <DialogTitle className="text-lg font-semibold tracking-tight text-white">
                一纸简历
              </DialogTitle>
              <DialogDescription className="text-xs text-slate-300/80">
                云端同步，随时继续编辑
              </DialogDescription>
            </DialogHeader>
          </div>
        </div>

        {/* 登录操作区 */}
        <div className="px-7 py-6 space-y-2.5">
          <Button
            type="button"
            variant="outline"
            className="h-10 w-full rounded-xl border-slate-200/90 bg-white text-[13px] font-medium text-slate-800 shadow-2xs hover:border-slate-300 hover:bg-slate-50 hover:text-slate-950 cursor-pointer"
            onClick={() => {
              window.location.assign("/api/auth/google");
            }}
          >
            <GoogleIcon className="size-4" />
            使用 Google 登录
          </Button>

          <Button
            type="button"
            className="h-10 w-full rounded-xl bg-slate-900 text-[13px] font-medium text-white shadow-sm shadow-slate-900/10 hover:bg-slate-800 cursor-pointer"
            onClick={() => {
              window.location.assign("/api/auth/github");
            }}
          >
            <SiGithub className="size-4" />
            使用 GitHub 登录
          </Button>

          {devLoginEnabled ? (
            <Button
              type="button"
              variant="outline"
              disabled={devLoggingIn}
              data-testid="dev-test-login"
              className="h-9 w-full rounded-xl border-dashed border-slate-300 bg-slate-50/70 text-xs font-medium text-slate-600 hover:border-slate-400 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
              onClick={() => void handleDevLogin()}
            >
              <FlaskConical className="size-3.5 text-slate-500" />
              {devLoggingIn ? "登录中…" : "本地测试账号登录（仅开发环境）"}
            </Button>
          ) : null}

          <div className="pt-1.5">
            <p className="flex items-center justify-center gap-1.5 rounded-xl border border-amber-200/80 bg-amber-50/90 px-3 py-2 text-xs font-medium text-amber-900">
              <Sparkles className="size-3.5 shrink-0 text-amber-500" />
              <span>首次登录即赠免费 AI 体验额度</span>
            </p>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
