"use client";

import { useEffect, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { useCurrentUser } from "@/hooks/use-current-user";
import { WELCOME_GRANT_PICO_CNY } from "@/lib/shared/ai-money";
import { useSettingsDialog } from "@/store/api-key-dialog";

function isMac() {
  return /Mac|iPhone|iPad/.test(navigator.userAgent);
}

function remainingRatio(balance: string) {
  try {
    const value = BigInt(balance);
    if (value <= BigInt(0)) return 0;
    if (value >= WELCOME_GRANT_PICO_CNY) return 1;
    return Number(value) / Number(WELCOME_GRANT_PICO_CNY);
  } catch {
    return 0;
  }
}

export function SettingsDialog() {
  const open = useSettingsDialog((state) => state.open);
  const setOpen = useSettingsDialog((state) => state.setOpen);
  const { user } = useCurrentUser();
  const [allowance, setAllowance] = useState<number | null>(null);
  const [allowanceError, setAllowanceError] = useState(false);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.repeat || event.altKey || event.shiftKey) return;
      if (event.key !== ",") return;
      const modifier = isMac() ? event.metaKey : event.ctrlKey;
      if (!modifier || (isMac() ? event.ctrlKey : event.metaKey)) return;
      event.preventDefault();
      setOpen(!useSettingsDialog.getState().open);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [setOpen]);

  useEffect(() => {
    if (!open || !user) return;
    let cancelled = false;
    setAllowance(null);
    setAllowanceError(false);

    void fetch("/api/ai/balance")
      .then(async (response) => {
        const payload: { balancePicoCny?: string } = await response
          .json()
          .catch(() => ({}));
        if (cancelled) return;
        if (!response.ok || typeof payload.balancePicoCny !== "string") {
          setAllowanceError(true);
          return;
        }
        setAllowance(remainingRatio(payload.balancePicoCny));
      })
      .catch(() => {
        if (!cancelled) setAllowanceError(true);
      });

    return () => {
      cancelled = true;
    };
  }, [open, user]);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent
        showCloseButton
        className="sm:max-w-sm gap-4 rounded-xl border border-slate-200/80 bg-white p-5 shadow-xl"
      >
        <div className="space-y-1">
          <DialogTitle className="text-sm font-semibold text-slate-900">
            AI 额度
          </DialogTitle>
          <DialogDescription className="text-xs text-slate-500">
            由 DeepSeek 驱动，支持深度思考、联网搜索、链接阅读与文件解析。
          </DialogDescription>
        </div>

        <div className="space-y-2 rounded-lg border border-slate-200/80 bg-slate-50/70 p-3.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-slate-700">账号赠送额度</span>
            <span className="font-mono text-[11px] text-slate-500">
              {allowanceError
                ? "暂时读不出来"
                : allowance === null
                  ? "loading"
                  : `${Math.round(allowance * 100)}%`}
            </span>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
            <div
              className="h-full rounded-full bg-slate-900 transition-all duration-300"
              style={{
                width: `${allowance === null ? 0 : Math.max(0, Math.min(100, allowance * 100))}%`,
              }}
            />
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
