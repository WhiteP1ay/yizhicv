import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import {
  isPublicApiRoute,
  SESSION_COOKIE_NAME,
} from "@/lib/shared/session-cookie";

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (!pathname.startsWith("/api/")) {
    return NextResponse.next();
  }
  if (isPublicApiRoute(pathname)) {
    return NextResponse.next();
  }
  if (!request.cookies.get(SESSION_COOKIE_NAME)?.value) {
    return NextResponse.json({ message: "请先登录" }, { status: 401 });
  }
  return NextResponse.next();
}

export const config = {
  matcher: "/api/:path*",
};