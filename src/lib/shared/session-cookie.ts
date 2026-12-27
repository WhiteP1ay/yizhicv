/** 会话 Cookie 名（middleware 与 server 共用，避免 middleware 拉进 DB） */
export const SESSION_COOKIE_NAME = "yizhicv_session";

const PUBLIC_API_PREFIX = "/api/auth";

export function isPublicApiRoute(pathname: string) {
  return (
    pathname === PUBLIC_API_PREFIX ||
    pathname.startsWith(`${PUBLIC_API_PREFIX}/`)
  );
}
