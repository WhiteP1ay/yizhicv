import "server-only";
import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { and, eq, gt, lt } from "drizzle-orm";
import { type NextRequest, NextResponse } from "next/server";
import { db, identities, sessions, users } from "@/db";
import { SESSION_COOKIE_NAME } from "@/lib/shared/session-cookie";
import type { PublicUser } from "@/types/auth";

const SESSION_COOKIE = SESSION_COOKIE_NAME;
const OAUTH_STATE_COOKIE = "yizhicv_oauth_state";
const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 30;

const cookieBase = {
  httpOnly: true,
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production",
  path: "/",
};

export function randomToken() {
  return randomBytes(32).toString("base64url");
}

export function hashToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

export function tokensMatch(left: string, right: string) {
  const leftBytes = Buffer.from(left);
  const rightBytes = Buffer.from(right);
  if (leftBytes.length !== rightBytes.length) return false;
  return timingSafeEqual(leftBytes, rightBytes);
}

export function readGithubConfig() {
  const clientId = process.env.GITHUB_CLIENT_ID?.trim();
  const clientSecret = process.env.GITHUB_CLIENT_SECRET?.trim();
  if (!clientId || !clientSecret) return null;
  return { clientId, clientSecret };
}

export function readGoogleConfig() {
  const clientId = process.env.GOOGLE_CLIENT_ID?.trim();
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim();
  if (!clientId || !clientSecret) return null;
  return { clientId, clientSecret };
}

/** 仅本地开发环境且显式开启 DEV_TEST_LOGIN=true 时允许使用测试账号登录，生产构建恒为 false */
export function isDevTestLoginEnabled() {
  return (
    process.env.NODE_ENV === "development" &&
    process.env.DEV_TEST_LOGIN === "true"
  );
}

/** 优先使用显式配置的 APP_ORIGIN，防止反代环境下 Host / X-Forwarded-Host 投毒导致开放重定向 */
export function resolveAppOrigin(request: NextRequest): string {
  const configured = process.env.APP_ORIGIN?.trim();
  if (configured) {
    try {
      const url = new URL(configured);
      if (url.protocol === "https:" || url.protocol === "http:") {
        return url.origin;
      }
    } catch {
      // 忽略无效配置，回落到请求来源
    }
  }
  return request.nextUrl.origin;
}

export function callbackUrl(origin: string) {
  return new URL("/api/auth/callback/github", origin).toString();
}

export function googleCallbackUrl(origin: string) {
  return new URL("/api/auth/callback/google", origin).toString();
}

export function setOauthStateCookie(response: NextResponse, state: string) {
  response.cookies.set(OAUTH_STATE_COOKIE, state, {
    ...cookieBase,
    maxAge: 60 * 10,
  });
}

export function readOauthState(request: NextRequest) {
  return request.cookies.get(OAUTH_STATE_COOKIE)?.value ?? null;
}

export function clearOauthStateCookie(response: NextResponse) {
  response.cookies.set(OAUTH_STATE_COOKIE, "", {
    ...cookieBase,
    maxAge: 0,
  });
}

export function setSessionCookie(response: NextResponse, token: string) {
  response.cookies.set(SESSION_COOKIE, token, {
    ...cookieBase,
    maxAge: SESSION_MAX_AGE_SECONDS,
  });
}

export function clearSessionCookie(response: NextResponse) {
  response.cookies.set(SESSION_COOKIE, "", {
    ...cookieBase,
    maxAge: 0,
  });
}

export function readSessionToken(request: NextRequest) {
  return request.cookies.get(SESSION_COOKIE)?.value ?? null;
}

function toPublicUser(user: {
  id: string;
  name: string;
  avatarUrl: string | null;
}): PublicUser {
  return {
    id: user.id,
    name: user.name,
    avatarUrl: user.avatarUrl,
  };
}

export async function upsertOAuthUser(
  provider: "github" | "google",
  profile: {
    providerUserId: string;
    name: string;
    avatarUrl: string | null;
  },
) {
  return db.transaction(async (tx) => {
    const [existing] = await tx
      .select({ userId: identities.userId })
      .from(identities)
      .where(
        and(
          eq(identities.provider, provider),
          eq(identities.providerUserId, profile.providerUserId),
        ),
      )
      .limit(1);

    if (existing) {
      await tx
        .update(users)
        .set({ name: profile.name, avatarUrl: profile.avatarUrl })
        .where(eq(users.id, existing.userId));
      return existing.userId;
    }

    const [created] = await tx
      .insert(users)
      .values({ name: profile.name, avatarUrl: profile.avatarUrl })
      .returning({ id: users.id });
    if (!created) {
      throw new Error("创建用户失败");
    }

    await tx.insert(identities).values({
      userId: created.id,
      provider,
      providerUserId: profile.providerUserId,
    });
    return created.id;
  });
}

export async function upsertGithubUser(profile: {
  providerUserId: string;
  name: string;
  avatarUrl: string | null;
}) {
  return upsertOAuthUser("github", profile);
}

export async function createSession(userId: string) {
  const token = randomToken();
  const now = new Date();
  const expiresAt = new Date(now.getTime() + SESSION_MAX_AGE_SECONDS * 1000);
  // 顺手清理该用户已过期的历史会话，避免 sessions 表无限膨胀
  await db
    .delete(sessions)
    .where(and(eq(sessions.userId, userId), lt(sessions.expiresAt, now)));
  await db.insert(sessions).values({
    userId,
    tokenHash: hashToken(token),
    expiresAt,
  });
  return token;
}

export async function currentUser(
  request: NextRequest,
): Promise<PublicUser | null> {
  const token = readSessionToken(request);
  if (!token) return null;

  const [row] = await db
    .select({
      id: users.id,
      name: users.name,
      avatarUrl: users.avatarUrl,
    })
    .from(sessions)
    .innerJoin(users, eq(sessions.userId, users.id))
    .where(
      and(
        eq(sessions.tokenHash, hashToken(token)),
        gt(sessions.expiresAt, new Date()),
      ),
    )
    .limit(1);

  return row ? toPublicUser(row) : null;
}

/** 业务接口入口：未登录则直接返回 401 JSON，避免各路由重复判断 */
export async function requireCurrentUser(
  request: NextRequest,
): Promise<PublicUser | NextResponse> {
  const user = await currentUser(request);
  if (!user) {
    return NextResponse.json({ message: "请先登录" }, { status: 401 });
  }
  return user;
}

export async function deleteSession(token: string) {
  await db.delete(sessions).where(eq(sessions.tokenHash, hashToken(token)));
}
