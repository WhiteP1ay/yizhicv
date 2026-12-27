"use client";

import { Toaster } from "sonner";
import { LoginDialog } from "@/components/layout/login-dialog";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";

/** 全站唯一挂载的全局浮层壳（登录框、确认框、Toast），避免多页面重复渲染 */
export function AppGlobalShell() {
  return (
    <>
      <LoginDialog />
      <ConfirmDialog />
      <Toaster position="top-center" richColors />
    </>
  );
}
