"use client";

import type React from "react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { isRemoteImageUrl } from "@/lib/shared/image-url";

/** 复用网络图片地址输入弹窗（供顶部插入菜单与图片检查器共用） */
export const ImageLinkDialog: React.FC<{
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title?: string;
  confirmLabel?: string;
  initialUrl?: string;
  onConfirm: (src: string) => void;
}> = ({
  open,
  onOpenChange,
  title = "网络图片",
  confirmLabel = "确认",
  initialUrl = "",
  onConfirm,
}) => {
  const [link, setLink] = useState(initialUrl);

  useEffect(() => {
    if (open) setLink(initialUrl);
  }, [open, initialUrl]);

  const handleConfirm = () => {
    const src = link.trim();
    if (!isRemoteImageUrl(src)) {
      toast.error("请输入 http 或 https 图片地址");
      return;
    }
    onConfirm(src);
    setLink("");
    onOpenChange(false);
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        onOpenChange(next);
        if (!next) setLink("");
      }}
    >
      <DialogContent className="gap-4 p-5 sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="text-sm font-semibold text-slate-800">
            {title}
          </DialogTitle>
        </DialogHeader>
        <input
          value={link}
          onChange={(event) => setLink(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter") handleConfirm();
          }}
          placeholder="https://example.com/photo.png"
          className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/40"
        />
        <Button type="button" onClick={handleConfirm}>
          {confirmLabel}
        </Button>
      </DialogContent>
    </Dialog>
  );
};
