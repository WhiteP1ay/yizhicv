import { type NextRequest, NextResponse } from "next/server";
import {
  googleCallbackUrl,
  randomToken,
  readGoogleConfig,
  resolveAppOrigin,
  setOauthStateCookie,
} from "@/server/auth";

export async function GET(request: NextRequest) {
  const origin = resolveAppOrigin(request);
  const config = readGoogleConfig();
  if (!config) {
    return NextResponse.redirect(new URL("/list?login=google_config", origin));
  }

  const state = randomToken();
  const authorize = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  authorize.searchParams.set("client_id", config.clientId);
  authorize.searchParams.set("redirect_uri", googleCallbackUrl(origin));
  authorize.searchParams.set("response_type", "code");
  authorize.searchParams.set("scope", "openid email profile");
  authorize.searchParams.set("state", state);
  authorize.searchParams.set("prompt", "select_account");

  const response = NextResponse.redirect(authorize);
  setOauthStateCookie(response, state);
  return response;
}
