import { type NextRequest, NextResponse } from "next/server";
import { ensureAiAccount } from "@/server/ai-ledger";
import {
  clearOauthStateCookie,
  createSession,
  googleCallbackUrl,
  readGoogleConfig,
  readOauthState,
  resolveAppOrigin,
  setSessionCookie,
  tokensMatch,
  upsertOAuthUser,
} from "@/server/auth";
import { fetchGoogleProfile } from "@/server/google";

function failed(origin: string) {
  return NextResponse.redirect(new URL("/list?login=google_failed", origin));
}

export async function GET(request: NextRequest) {
  const origin = resolveAppOrigin(request);
  const config = readGoogleConfig();
  const code = request.nextUrl.searchParams.get("code");
  const state = request.nextUrl.searchParams.get("state");
  const savedState = readOauthState(request);

  if (
    !config ||
    !code ||
    !state ||
    !savedState ||
    !tokensMatch(state, savedState) ||
    request.nextUrl.searchParams.get("error")
  ) {
    const response = failed(origin);
    clearOauthStateCookie(response);
    return response;
  }

  const profile = await fetchGoogleProfile(
    code,
    googleCallbackUrl(origin),
    config.clientId,
    config.clientSecret,
  );
  if (!profile) {
    const response = failed(origin);
    clearOauthStateCookie(response);
    return response;
  }

  const userId = await upsertOAuthUser("google", profile);
  try {
    await ensureAiAccount(userId);
  } catch {
    // 账本稍后在对话时补开，不阻断登录
  }
  const token = await createSession(userId);
  const response = NextResponse.redirect(new URL("/list", origin));
  clearOauthStateCookie(response);
  setSessionCookie(response, token);
  return response;
}
