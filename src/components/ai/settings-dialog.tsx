"use client";

import { Check, CreditCard, Loader2, RefreshCw } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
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
import {
  AI_TOPUP_PACKS,
  type AiTopupPackId,
} from "@/lib/shared/ai-topup-packs";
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
  const [refreshing, setRefreshing] = useState(false);
  const [selectedPackId, setSelectedPackId] =
    useState<AiTopupPackId>("pack_15");
  const [checkingOut, setCheckingOut] = useState(false);

  const loadBalance = useCallback(async () => {
    setRefreshing(true);
    setBalanceError(false);
    try {
      const response = await fetch("/api/ai/balance");
      const payload: { balancePicoCny?: string } = await response
        .json()
        .catch(() => ({}));
      const parsed =
        response.ok && typeof payload.balancePicoCny === "string"
          ? parseBalance(payload.balancePicoCny)
          : null;
      if (parsed === null) {
        setBalanceError(true);
        return;
      }
      setBalance(parsed);
    } catch {
      setBalanceError(true);
    } finally {
      setRefreshing(false);
    }
  }, []);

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

  // 支付完成从 Waffo 跳回时自动打开弹窗，并轮询订单状态直至 Webhook 入账完成
  useEffect(() => {
    if (!user) return;
    const params = new URLSearchParams(window.location.search);
    const topup = params.get("topup");
    const orderId = params.get("orderId");
    if (!topup) return;

    params.delete("topup");
    params.delete("orderId");
    const next = params.toString();
    window.history.replaceState(
      null,
      "",
      next ? `${window.location.pathname}?${next}` : window.location.pathname,
    );

    if (topup === "cancel") {
      toast.message("已取消本次充值");
      return;
    }
    if (topup !== "success") return;

    setOpen(true);
    if (!orderId) {
      toast.success("支付完成，正在同步最新可用额度");
      return;
    }

    let cancelled = false;
    void (async () => {
      for (let attempt = 0; attempt < 8; attempt += 1) {
        if (cancelled) return;
        try {
          const res = await fetch(
            `/api/billing/waffo/orders/${encodeURIComponent(orderId)}`,
          );
          if (res.ok) {
            const order = (await res.json()) as { status?: string };
            if (order.status === "paid") {
              await loadBalance();
              if (!cancelled) toast.success("充值成功，AI 额度已到账");
              return;
            }
            if (order.status === "failed") {
              if (!cancelled) toast.error("该笔充值订单未成功，请重试");
              return;
            }
          }
        } catch {
          // 忽略偶发网络抖动继续轮询
        }
        await new Promise((resolve) => window.setTimeout(resolve, 1500));
      }
      await loadBalance();
      if (!cancelled) {
        toast.message("支付已提交，到账后刷新余额即可看到最新额度");
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [user, setOpen, loadBalance]);

  useEffect(() => {
    if (!open || !user) return;
    void loadBalance();
  }, [open, user, loadBalance]);

  const handleCheckout = async () => {
    if (checkingOut) return;
    setCheckingOut(true);
    try {
      const response = await fetch("/api/billing/waffo/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          packId: selectedPackId,
          returnPath: window.location.pathname,
        }),
      });
      const payload = (await response.json().catch(() => ({}))) as {
        checkoutUrl?: string;
        message?: string;
      };
      if (response.ok && payload.checkoutUrl) {
        window.location.href = payload.checkoutUrl;
        return;
      }
      toast.message(payload.message ?? "暂时无法发起充值，请稍后再试");
    } catch {
      toast.error("网络异常，发起充值失败");
    } finally {
      setCheckingOut(false);
    }
  };

  const ratio = balance === null ? 0 : progressRatio(balance);
  const hasTopupBalance = balance !== null && balance > WELCOME_GRANT_PICO_CNY;
  const selectedPack =
    AI_TOPUP_PACKS.find((pack) => pack.id === selectedPackId) ??
    AI_TOPUP_PACKS[1];

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent
        showCloseButton
        className="sm:max-w-md gap-4 rounded-xl border border-slate-200/80 bg-white p-5 shadow-xl"
      >
        <div className="space-y-1">
          <DialogTitle className="text-sm font-semibold text-slate-900">
            AI 额度与充值
          </DialogTitle>
          <DialogDescription className="text-xs text-slate-500">
            按实际 Token
            消耗计费，永久有效不过期，支持深度思考、联网搜索与视觉排版优化。
          </DialogDescription>
        </div>

        <div className="space-y-2 rounded-lg border border-slate-200/80 bg-slate-50/70 p-3.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-slate-700">
              {hasTopupBalance ? "账号可用余额" : "账号赠送额度"}
            </span>
            <div className="flex items-center gap-1.5">
              <span className="font-mono text-[11px] text-slate-600">
                {balanceError
                  ? "暂时读不出来"
                  : balance === null
                    ? "读取中…"
                    : hasTopupBalance
                      ? `¥${formatCnyFromPico(balance).slice(0, -4)}`
                      : `¥${formatCnyFromPico(balance).slice(0, -4)} (${Math.round(ratio * 100)}%)`}
              </span>
              <button
                type="button"
                aria-label="刷新余额"
                disabled={refreshing}
                onClick={() => void loadBalance()}
                className="inline-flex size-5 items-center justify-center rounded text-slate-400 hover:bg-slate-200/70 hover:text-slate-700 disabled:opacity-40 cursor-pointer"
              >
                <RefreshCw
                  className={`size-3 ${refreshing ? "animate-spin" : ""}`}
                />
              </button>
            </div>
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

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-800">
              选择充值档位（一次性购买，无自动续费）
            </span>
          </div>

          <div className="grid gap-2">
            {AI_TOPUP_PACKS.map((pack) => {
              const selected = pack.id === selectedPackId;
              return (
                <button
                  key={pack.id}
                  type="button"
                  onClick={() => setSelectedPackId(pack.id)}
                  className={`flex items-center justify-between gap-3 rounded-lg border px-3 py-2.5 text-left transition-all cursor-pointer ${
                    selected
                      ? "border-slate-900 bg-slate-900/[0.03] ring-1 ring-slate-900"
                      : "border-slate-200 bg-white hover:border-slate-300"
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-semibold text-slate-900">
                        {pack.name}
                      </span>
                      {pack.badge ? (
                        <span className="rounded bg-blue-50 px-1.5 py-0.5 text-[10px] font-medium text-blue-700">
                          {pack.badge}
                        </span>
                      ) : null}
                    </div>
                    <p className="mt-0.5 text-[11px] text-slate-500">
                      {pack.usageEstimate}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="font-mono text-sm font-bold text-slate-900">
                      ¥{pack.priceCny}
                    </span>
                    <span
                      className={`flex size-4 items-center justify-center rounded-full border ${
                        selected
                          ? "border-slate-900 bg-slate-900 text-white"
                          : "border-slate-300 bg-white text-transparent"
                      }`}
                    >
                      <Check className="size-2.5 stroke-[3]" />
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-2.5 pt-1">
          <button
            type="button"
            disabled={checkingOut}
            onClick={() => void handleCheckout()}
            className="flex h-9 w-full items-center justify-center gap-1.5 rounded-lg bg-slate-900 text-xs font-medium text-white transition-colors hover:bg-slate-800 disabled:pointer-events-none disabled:opacity-50 cursor-pointer"
          >
            {checkingOut ? (
              <Loader2 className="size-3.5 animate-spin" />
            ) : (
              <CreditCard className="size-3.5" />
            )}
            <span>
              {checkingOut
                ? "正在创建订单…"
                : `立即充值 ¥${selectedPack.priceCny}`}
            </span>
          </button>

          <div className="flex items-center justify-between text-[11px] text-slate-400">
            <span>由 Waffo 提供安全托管收银台</span>
            <div className="flex items-center gap-2">
              <Link
                href="/pricing"
                target="_blank"
                className="hover:text-slate-700 underline-offset-2 hover:underline"
              >
                定价说明
              </Link>
              <span>·</span>
              <Link
                href="/refund"
                target="_blank"
                className="hover:text-slate-700 underline-offset-2 hover:underline"
              >
                退款政策
              </Link>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
