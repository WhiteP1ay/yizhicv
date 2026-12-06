import "server-only";

import { type NextRequest, NextResponse } from "next/server";
import { requireCurrentUser } from "@/server/auth";
import type { PublicUser } from "@/types/auth";

export type ApiRouteContext = {
  params: Promise<Record<string, string | string[]>>;
};

type ApiResult = NextResponse | Response;

type ApiHandler<C extends ApiRouteContext | undefined> = C extends undefined
  ? (request: NextRequest, user: PublicUser) => ApiResult | Promise<ApiResult>
  : (
      request: NextRequest,
      user: PublicUser,
      context: C,
    ) => ApiResult | Promise<ApiResult>;

/**
 * 受保护 API 的统一鉴权包装：校验会话后将 user 注入 handler。
 * 须配合 `src/middleware.ts`（无 session cookie 时提前 401）。
 */
export function withApiAuth(
  handler: ApiHandler<undefined>,
): (request: NextRequest) => Promise<ApiResult>;
export function withApiAuth<C extends ApiRouteContext>(
  handler: ApiHandler<C>,
): (request: NextRequest, context: C) => Promise<ApiResult>;
export function withApiAuth(
  handler: ApiHandler<ApiRouteContext | undefined>,
) {
  return async (
    request: NextRequest,
    context?: ApiRouteContext,
  ): Promise<ApiResult> => {
    const auth = await requireCurrentUser(request);
    if (auth instanceof NextResponse) return auth;
    if (context === undefined) {
      return (
        handler as ApiHandler<undefined>
      )(request, auth);
    }
    return (handler as ApiHandler<ApiRouteContext>)(request, auth, context);
  };
}