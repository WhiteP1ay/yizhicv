"use client";

import { create } from "zustand";

type ShareDialogState = {
  open: boolean;
  openDialog: () => void;
  setOpen: (open: boolean) => void;
};

export const useShareDialog = create<ShareDialogState>((set) => ({
  open: false,
  openDialog: () => set({ open: true }),
  setOpen: (open) => set({ open }),
}));
