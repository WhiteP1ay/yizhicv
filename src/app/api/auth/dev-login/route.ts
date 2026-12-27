import { type NextRequest, NextResponse } from "next/server";
import { ensureAiAccount } from "@/server/ai-ledger";
import {
  createSession,
  isDevTestLoginEnabled,
  setSessionCookie,
  upsertOAuthUser,
} from "@/server/auth";

export async function POST(request: NextRequest) {
  if (!isDevTestLoginEnabled()) {
    return NextResponse.json({ message: "Not Found" }, { status: 404 });
  }

  const host = request.nextUrl.hostname;
  if (host !== "localhost" && host !== "127.0.0.1") {
    return NextResponse.json({ message: "Forbidden" }, { status: 403 });
  }

  const userId = await upsertOAuthUser("google", {
    providerUserId: "dev_local_test_user",
    name: "本地测试账号",
    avatarUrl: null,
  });
  try {
    await ensureAiAccount(userId);
  } catch {
    // 账本稍后在对话时补开，不阻断登录
  }
  const token = await createSession(userId);
  const response = NextResponse.json({ ok: true });
  setSessionCookie(response, token);
  return response;
}
