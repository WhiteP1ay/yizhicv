/** 会话 Cookie 名（middleware 与 server 共用，避免 middleware 拉进 DB） */
export const SESSION_COOKIE_NAME = "yizhicv_session";

const PUBLIC_API_PREFIXES = ["/api/auth", "/api/webhooks/waffo"] as const;

export function isPublicApiRoute(pathname: string) {
  return PUBLIC_API_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
}
