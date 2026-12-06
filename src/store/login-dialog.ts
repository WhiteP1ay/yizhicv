"use client";

import { create } from "zustand";

type LoginDialogState = {
  open: boolean;
  /** 为 true 时不允许关掉登录弹窗（须先完成登录） */
  blocking: boolean;
  setOpen: (open: boolean) => void;
  setBlocking: (blocking: boolean) => void;
};

export const useLoginDialog = create<LoginDialogState>((set) => ({
  open: false,
  blocking: false,
  setOpen: (open) => set({ open }),
  setBlocking: (blocking) => set({ blocking }),
}));
