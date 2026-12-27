"use client";

import { useEffect, useState } from "react";

const MAC_PATTERN = /(mac|iphone|ipod|ipad)/i;

/** 同步判断是否为 Apple 平台（仅在事件回调或客户端副作用中使用） */
export function isMacPlatform(): boolean {
  if (typeof navigator === "undefined") return false;
  return MAC_PATTERN.test(navigator.platform || navigator.userAgent);
}

/** 响应式判断 Apple 平台（首屏与 SSR 一致返回 false，挂载后同步，避免水合不一致） */
export function useIsMac(): boolean {
  const [isMac, setIsMac] = useState(false);

  useEffect(() => {
    setIsMac(isMacPlatform());
  }, []);

  return isMac;
}
