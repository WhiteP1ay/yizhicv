"use client";

import { useEffect, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { useCurrentUser } from "@/hooks/use-current-user";
import { isMacPlatform } from "@/hooks/use-platform";
import {
  formatCnyFromPico,
  WELCOME_GRANT_PICO_CNY,
} from "@/lib/shared/ai-money";
import { useSettingsDialog } from "@/store/settings-dialog";

function parseBalance(raw: string): bigint | null {
  try {
    return BigInt(raw);
  } catch {
    return null;
  }
}

function progressRatio(balance: bigint): number {
  if (balance <= BigInt(0)) return 0;
  if (balance >= WELCOME_GRANT_PICO_CNY) return 1;
  return Number(balance) / Number(WELCOME_GRANT_PICO_CNY);
}

export function SettingsDialog() {
  const open = useSettingsDialog((state) => state.open);
  const setOpen = useSettingsDialog((state) => state.setOpen);
  const { user } = useCurrentUser();
  const [balance, setBalance] = useState<bigint | null>(null);
  const [balanceError, setBalanceError] = useState(false);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.repeat || event.altKey || event.shiftKey) return;
      if (event.key !== ",") return;
      const mac = isMacPlatform();
      const modifier = mac ? event.metaKey : event.ctrlKey;
      if (!modifier || (mac ? event.ctrlKey : event.metaKey)) return;
      event.preventDefault();
      setOpen(!useSettingsDialog.getState().open);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [setOpen]);

  useEffect(() => {
    if (!open || !user) return;
    let cancelled = false;
    setBalance(null);
    setBalanceError(false);

    void fetch("/api/ai/balance")
      .then(async (response) => {
        const payload: { balancePicoCny?: string } = await response
          .json()
          .catch(() => ({}));
        if (cancelled) return;
        const parsed =
          response.ok && typeof payload.balancePicoCny === "string"
            ? parseBalance(payload.balancePicoCny)
            : null;
        if (parsed === null) {
          setBalanceError(true);
          return;
        }
        setBalance(parsed);
      })
      .catch(() => {
        if (!cancelled) setBalanceError(true);
      });

    return () => {
      cancelled = true;
    };
  }, [open, user]);

  const ratio = balance === null ? 0 : progressRatio(balance);
  const hasTopupBalance = balance !== null && balance > WELCOME_GRANT_PICO_CNY;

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
            <span className="font-medium text-slate-700">
              {hasTopupBalance ? "账号可用余额" : "账号赠送额度"}
            </span>
            <span className="font-mono text-[11px] text-slate-500">
              {balanceError
                ? "暂时读不出来"
                : balance === null
                  ? "读取中…"
                  : hasTopupBalance
                    ? `¥${formatCnyFromPico(balance).slice(0, -4)}`
                    : `${Math.round(ratio * 100)}%`}
            </span>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
            <div
              className="h-full rounded-full bg-slate-900 transition-all duration-300"
              style={{
                width: `${balance === null ? 0 : Math.max(0, Math.min(100, ratio * 100))}%`,
              }}
            />
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
