"use client";

import { SiGithub } from "@icons-pack/react-simple-icons";
import { RefreshCw, X } from "lucide-react";
import { useEffect, useState } from "react";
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
import { useLoginDialog } from "@/store/login-dialog";

const phonePattern = /^1\d{10}$/;

export function LoginDialog() {
  const open = useLoginDialog((state) => state.open);
  const blocking = useLoginDialog((state) => state.blocking);
  const setOpen = useLoginDialog((state) => state.setOpen);
  const [phone, setPhone] = useState("");
  const [captcha, setCaptcha] = useState("");
  const [code, setCode] = useState("");
  const [captchaStamp, setCaptchaStamp] = useState<number | null>(null);
  const [sending, setSending] = useState(false);
  const [cooldown, setCooldown] = useState<{
    phone: string;
    remaining: number;
  } | null>(null);

  const reset = () => {
    setPhone("");
    setCaptcha("");
    setCode("");
    setSending(false);
  };

  const remaining = cooldown?.phone === phone ? cooldown.remaining : 0;

  useEffect(() => {
    if (open) setCaptchaStamp(Date.now());
  }, [open]);

  useEffect(() => {
    if (!cooldown || cooldown.remaining <= 0) return;
    const timer = window.setTimeout(() => {
      setCooldown((current) =>
        current ? { ...current, remaining: current.remaining - 1 } : current,
      );
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [cooldown]);

  const refreshCaptcha = () => {
    setCaptcha("");
    setCaptchaStamp(Date.now());
  };

  const requirePhone = () => {
    if (phonePattern.test(phone)) return true;
    toast.error("请输入 11 位手机号");
    return false;
  };

  const requestSmsCode = async () => {
    if (!requirePhone() || sending || remaining > 0) return;
    if (!/^[a-zA-Z0-9]{4}$/.test(captcha)) {
      toast.error("请输入图形验证码");
      return;
    }

    setSending(true);
    try {
      const response = await fetch("/api/auth/phone/code", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone, captcha }),
      });
      const payload: {
        message?: string;
        refresh?: boolean;
        retryAfter?: number;
      } = await response.json().catch(() => ({}));
      toast.error(payload.message ?? "获取验证码失败");
      if (payload.refresh) refreshCaptcha();
      if (payload.retryAfter && payload.retryAfter > 0) {
        setCooldown({ phone, remaining: payload.retryAfter });
      }
    } catch {
      toast.error("获取验证码失败");
    } finally {
      setSending(false);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next && blocking) return;
        setOpen(next);
        if (!next) reset();
      }}
    >
      <DialogContent className="sm:max-w-[480px] gap-0 overflow-hidden rounded-2xl border-0 bg-white p-0 shadow-[0_24px_64px_-16px_rgba(15,23,42,0.28),0_4px_16px_-4px_rgba(15,23,42,0.1)] ring-1 ring-slate-900/[0.08]">
        {/* 深色系顶部视觉区：品牌标题 + 右侧悬浮迷你简历画布 */}
        <div className="relative overflow-hidden bg-gradient-to-br from-slate-900 via-slate-950 to-[#070B14] px-7 pt-6 pb-5 select-none">
          {/* 极克制的背景点阵与微光 */}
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
            {/* 底层错落纸影 */}
            <div className="absolute -inset-0.5 translate-x-2 translate-y-1.5 rounded-lg border border-white/[0.06] bg-white/[0.02]" />
            {/* 主纸面 */}
            <div className="relative rounded-lg border border-white/[0.14] bg-white/[0.06] p-2.5 shadow-2xl backdrop-blur-xs">
              {/* 顶部个人信息行 */}
              <div className="flex items-center gap-2 border-b border-white/[0.08] pb-2">
                <div className="size-4 shrink-0 rounded-full bg-white/25" />
                <div className="flex-1 space-y-1">
                  <div className="h-1.5 w-11 rounded-full bg-white/65" />
                  <div className="h-1 w-16 rounded-full bg-white/25" />
                </div>
              </div>
              {/* 双栏排版骨架 + 中线 */}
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

          {/* 左侧护字渐变 + 底边细微高光线 */}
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

          <div className="relative z-10 space-y-3.5">
            <div className="inline-flex items-center gap-2">
              <BrandLogo tone="light" className="size-6" />
              <div className="flex items-baseline gap-1.5">
                <span className="text-xs font-semibold tracking-tight text-white/95">
                  一纸简历
                </span>
                <span className="font-mono text-[10px] tracking-wide text-slate-400">
                  YizhiCV
                </span>
              </div>
            </div>

            <DialogHeader className="gap-1">
              <DialogTitle className="text-lg font-semibold tracking-tight text-white">
                登录账号
              </DialogTitle>
              <DialogDescription className="text-xs text-slate-300/80">
                未注册的手机号验证通过后会自动创建账号
              </DialogDescription>
            </DialogHeader>
          </div>
        </div>

        {/* 主体表单区域 */}
        <div className="px-7 pt-5 pb-6">
          <form
            className="space-y-3.5"
            onSubmit={(event) => {
              event.preventDefault();
              if (!requirePhone()) return;
              toast.error("手机验证码还没接上");
            }}
          >
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-slate-600">手机号</span>
              <span className="flex h-10 overflow-hidden rounded-xl border border-slate-200/90 bg-slate-50/75 transition-all duration-150 hover:border-slate-300 focus-within:border-slate-900/35 focus-within:bg-white focus-within:ring-4 focus-within:ring-slate-900/[0.06]">
                <span className="inline-flex items-center border-r border-slate-200/80 bg-slate-100/60 px-3 text-[13px] font-medium text-slate-500 tabular-nums">
                  +86
                </span>
                <input
                  value={phone}
                  inputMode="numeric"
                  autoComplete="tel"
                  maxLength={11}
                  placeholder="请输入 11 位手机号"
                  className="min-w-0 flex-1 bg-transparent px-3 text-[13px] text-slate-900 tabular-nums outline-none placeholder:text-slate-400"
                  onChange={(event) => {
                    setPhone(
                      event.target.value.replace(/\D/g, "").slice(0, 11),
                    );
                  }}
                />
              </span>
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-slate-600">
                图形验证码
              </span>
              <span className="flex h-10 gap-2">
                <input
                  value={captcha}
                  autoComplete="off"
                  maxLength={4}
                  placeholder="请输入图中字符"
                  className="min-w-0 flex-1 rounded-xl border border-slate-200/90 bg-slate-50/75 px-3 font-mono text-[13px] tracking-widest text-slate-900 uppercase outline-none transition-all duration-150 placeholder:font-sans placeholder:tracking-normal placeholder:normal-case placeholder:text-slate-400 hover:border-slate-300 focus:border-slate-900/35 focus:bg-white focus:ring-4 focus:ring-slate-900/[0.06]"
                  onChange={(event) => {
                    setCaptcha(
                      event.target.value
                        .replace(/[^a-zA-Z0-9]/g, "")
                        .slice(0, 4)
                        .toUpperCase(),
                    );
                  }}
                />
                <button
                  type="button"
                  title="点击换一张"
                  className="group relative h-10 w-[124px] shrink-0 overflow-hidden rounded-xl border border-slate-200/90 bg-slate-50/80 transition-colors hover:border-slate-300 cursor-pointer"
                  onClick={refreshCaptcha}
                >
                  {captchaStamp ? (
                    // biome-ignore lint/performance/noImgElement: 图形验证码由接口按次生成
                    <img
                      alt="图形验证码，点击换一张"
                      src={`/api/auth/captcha?t=${captchaStamp}`}
                      className="h-full w-full object-cover transition-opacity group-hover:opacity-85"
                    />
                  ) : null}
                  <span className="pointer-events-none absolute right-1.5 bottom-1.5 inline-flex size-4 items-center justify-center rounded-full bg-white/85 text-slate-500 opacity-0 shadow-2xs transition-opacity group-hover:opacity-100">
                    <RefreshCw className="size-2.5" />
                  </span>
                </button>
              </span>
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-slate-600">
                短信验证码
              </span>
              <span className="flex h-10 items-center overflow-hidden rounded-xl border border-slate-200/90 bg-slate-50/75 transition-all duration-150 hover:border-slate-300 focus-within:border-slate-900/35 focus-within:bg-white focus-within:ring-4 focus-within:ring-slate-900/[0.06]">
                <input
                  value={code}
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  placeholder="6 位数字验证码"
                  className="min-w-0 flex-1 bg-transparent px-3 text-[13px] tracking-wider text-slate-900 tabular-nums outline-none placeholder:tracking-normal placeholder:text-slate-400"
                  onChange={(event) => {
                    setCode(event.target.value.replace(/\D/g, "").slice(0, 6));
                  }}
                />
                <button
                  type="button"
                  disabled={sending || remaining > 0}
                  className="mr-1.5 h-7 shrink-0 rounded-lg px-2.5 text-xs font-medium text-slate-700 tabular-nums transition-colors hover:bg-slate-200/70 hover:text-slate-950 cursor-pointer disabled:cursor-default disabled:text-slate-400 disabled:hover:bg-transparent"
                  onClick={() => {
                    void requestSmsCode();
                  }}
                >
                  {remaining > 0 ? `${remaining}s` : "获取验证码"}
                </button>
              </span>
            </label>

            <Button
              type="submit"
              className="mt-1 h-10 w-full rounded-xl bg-slate-900 text-[13px] font-medium text-white shadow-sm shadow-slate-900/10 hover:bg-slate-800 cursor-pointer"
            >
              登录
            </Button>
          </form>

          <div className="my-4 flex items-center gap-3">
            <div className="h-px flex-1 bg-gradient-to-r from-transparent to-slate-200" />
            <span className="text-[11px] text-slate-400">其他方式</span>
            <div className="h-px flex-1 bg-gradient-to-l from-transparent to-slate-200" />
          </div>

          <Button
            type="button"
            variant="outline"
            className="h-10 w-full rounded-xl border-slate-200/90 bg-white text-[13px] font-medium text-slate-700 shadow-2xs hover:border-slate-300 hover:bg-slate-50 hover:text-slate-950 cursor-pointer"
            onClick={() => {
              window.location.assign("/api/auth/github");
            }}
          >
            <SiGithub className="size-4" />
            使用 GitHub 登录
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
