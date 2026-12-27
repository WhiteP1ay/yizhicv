"use client";

import {
  Check,
  Copy,
  ExternalLink,
  Eye,
  Link2,
  ShieldCheck,
} from "lucide-react";
import type React from "react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { flushResumeBeforeNavigate } from "@/lib/client/resume-library";
import { useResumeStore } from "@/store/resume";

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

export const ShareDialog: React.FC<{
  open: boolean;
  onOpenChange: (open: boolean) => void;
}> = ({ open, onOpenChange }) => {
  const [redacted, setRedacted] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [shareResult, setShareResult] = useState<{
    id: string;
    path: string;
    fullUrl: string;
    redacted: boolean;
  } | null>(null);
  const [copied, setCopied] = useState(false);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    };
  }, []);

  const flashCopied = () => {
    setCopied(true);
    if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    copyTimerRef.current = setTimeout(() => setCopied(false), 1800);
  };

  const handleOpenChange = (next: boolean) => {
    if (!next && submitting) return;
    if (!next) {
      setShareResult(null);
      setCopied(false);
    }
    onOpenChange(next);
  };

  const handleCreateShare = async () => {
    if (submitting) return;
    setSubmitting(true);
    try {
      const current = useResumeStore.getState().resume;
      await flushResumeBeforeNavigate(current);

      const response = await fetch("/api/shares", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          resumeId: current.metadata.id,
          redacted,
        }),
      });
      const data: {
        id?: string;
        url?: string;
        redacted?: boolean;
        message?: string;
      } = await response.json().catch(() => ({}));

      if (!response.ok || !data.id || !data.url) {
        toast.error(data.message ?? "生成分享链接失败");
        return;
      }

      const fullUrl = `${window.location.origin}${data.url}`;
      setShareResult({
        id: data.id,
        path: data.url,
        fullUrl,
        redacted: Boolean(data.redacted),
      });

      const ok = await copyText(fullUrl);
      if (ok) {
        flashCopied();
        toast.success("分享链接已复制到剪贴板");
      }
    } catch {
      toast.error("生成分享链接失败，请稍后重试");
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopyClick = async () => {
    if (!shareResult) return;
    const ok = await copyText(shareResult.fullUrl);
    if (ok) {
      flashCopied();
      toast.success("链接已复制到剪贴板");
    } else {
      toast.error("复制失败，请手动选中复制");
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="gap-4 p-5 sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="text-sm font-semibold text-slate-900">
            分享简历
          </DialogTitle>
          <DialogDescription className="text-xs text-slate-500">
            {shareResult
              ? "链接已生成，点击下方链接可再次复制到剪贴板"
              : "选择分享方式后生成公开访问链接，对方无需登录即可查看"}
          </DialogDescription>
        </DialogHeader>

        {!shareResult ? (
          <>
            <div className="space-y-2">
              <button
                type="button"
                onClick={() => setRedacted(true)}
                className={`flex w-full items-start gap-3 rounded-xl border p-3 text-left transition-colors cursor-pointer ${
                  redacted
                    ? "border-slate-900 bg-slate-50/90 ring-1 ring-slate-900/10"
                    : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/50"
                }`}
              >
                <span
                  className={`mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-lg ${
                    redacted
                      ? "bg-slate-900 text-white"
                      : "bg-slate-100 text-slate-500"
                  }`}
                >
                  <ShieldCheck className="size-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-semibold text-slate-900">
                      脱敏分享
                    </span>
                    <span className="rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] font-medium text-emerald-700">
                      真脱敏
                    </span>
                  </div>
                  <p className="mt-1 text-[11px] leading-relaxed text-slate-500">
                    在服务端将已标记脱敏的姓名、头像、电话、主页直接替换为等宽占位内容，不泄露原始数据且不破坏排版。
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setRedacted(false)}
                className={`flex w-full items-start gap-3 rounded-xl border p-3 text-left transition-colors cursor-pointer ${
                  !redacted
                    ? "border-slate-900 bg-slate-50/90 ring-1 ring-slate-900/10"
                    : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/50"
                }`}
              >
                <span
                  className={`mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-lg ${
                    !redacted
                      ? "bg-slate-900 text-white"
                      : "bg-slate-100 text-slate-500"
                  }`}
                >
                  <Eye className="size-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <span className="text-xs font-semibold text-slate-900">
                    原样分享
                  </span>
                  <p className="mt-1 text-[11px] leading-relaxed text-slate-500">
                    完整展示简历原始内容（不显示编辑器紫色脱敏标记），适合直接发送给
                    HR 或面试官。
                  </p>
                </div>
              </button>
            </div>

            <div className="flex justify-end gap-2 pt-1">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={submitting}
                onClick={() => handleOpenChange(false)}
                className="cursor-pointer"
              >
                取消
              </Button>
              <Button
                type="button"
                size="sm"
                disabled={submitting}
                onClick={() => void handleCreateShare()}
                className="cursor-pointer"
              >
                {submitting ? "内容审查中…" : "确定"}
              </Button>
            </div>
          </>
        ) : (
          <>
            <div className="space-y-2.5">
              <div className="flex items-center justify-between text-[11px] text-slate-500">
                <span className="inline-flex items-center gap-1">
                  <Link2 className="size-3.5 text-slate-400" />
                  <span>公开分享链接</span>
                </span>
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${
                    shareResult.redacted
                      ? "bg-emerald-50 text-emerald-700"
                      : "bg-slate-100 text-slate-600"
                  }`}
                >
                  {shareResult.redacted ? "已真脱敏" : "完整原版"}
                </span>
              </div>

              <button
                type="button"
                data-testid="share-link-copy"
                onClick={() => void handleCopyClick()}
                title="点击复制分享链接"
                className="group flex w-full items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50/80 px-3 py-2.5 text-left transition-colors hover:border-slate-400 hover:bg-white cursor-pointer"
              >
                <span className="min-w-0 flex-1 truncate font-mono text-xs text-slate-800">
                  {shareResult.fullUrl}
                </span>
                <span className="inline-flex shrink-0 items-center gap-1 rounded-md bg-white px-2 py-1 text-[11px] font-medium text-slate-700 shadow-2xs ring-1 ring-slate-200 group-hover:bg-slate-900 group-hover:text-white group-hover:ring-slate-900 transition-colors">
                  {copied ? (
                    <>
                      <Check className="size-3 text-emerald-500 group-hover:text-emerald-300" />
                      <span>已复制</span>
                    </>
                  ) : (
                    <>
                      <Copy className="size-3" />
                      <span>复制</span>
                    </>
                  )}
                </span>
              </button>
            </div>

            <div className="flex items-center justify-between pt-1">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => {
                  setShareResult(null);
                  setCopied(false);
                }}
                className="text-xs text-slate-500 hover:text-slate-900 cursor-pointer"
              >
                重新选择
              </Button>
              <div className="flex items-center gap-2">
                <a
                  href={shareResult.path}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-8 items-center gap-1 rounded-md border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50 hover:text-slate-900"
                >
                  <ExternalLink className="size-3.5 text-slate-500" />
                  <span>打开查看</span>
                </a>
                <Button
                  type="button"
                  size="sm"
                  onClick={() => handleOpenChange(false)}
                  className="cursor-pointer"
                >
                  完成
                </Button>
              </div>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
};
