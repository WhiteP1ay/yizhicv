import "server-only";

import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import {
  verifyWebhook,
  WaffoPancake,
  type WebhookEvent,
  type WebhookEventData,
} from "@waffo/pancake-ts";
import type { AiTopupPackId } from "@/lib/shared/ai-topup-packs";

let cachedClient: WaffoPancake | null = null;
let cachedCredentialFingerprint = "";

export function readWaffoStoreId(): string | null {
  const value = process.env.WAFFO_STORE_ID?.trim() ?? "";
  return value || null;
}

export function readWaffoWebhookMode(): "test" | "prod" {
  const raw = process.env.WAFFO_WEBHOOK_MODE?.trim().toLowerCase();
  if (raw === "prod" || raw === "production" || raw === "live") return "prod";
  return "test";
}

export function resolveWaffoProductId(packId: AiTopupPackId): string | null {
  const envMap: Record<AiTopupPackId, string | undefined> = {
    pack_5: process.env.WAFFO_PRODUCT_PACK_5,
    pack_15: process.env.WAFFO_PRODUCT_PACK_15,
    pack_30: process.env.WAFFO_PRODUCT_PACK_30,
  };
  const value = envMap[packId]?.trim() ?? "";
  return value || null;
}

export function getWaffoClient(): WaffoPancake | null {
  const merchantId = process.env.WAFFO_MERCHANT_ID?.trim() ?? "";
  const privateKey = process.env.WAFFO_PRIVATE_KEY?.trim() ?? "";
  const baseUrl = process.env.WAFFO_BASE_URL?.trim() || undefined;
  if (!merchantId || !privateKey) return null;

  const fingerprint = `${merchantId}:${privateKey.length}:${baseUrl ?? ""}`;
  if (cachedClient && cachedCredentialFingerprint === fingerprint) {
    return cachedClient;
  }

  cachedClient = new WaffoPancake({
    merchantId,
    privateKey,
    ...(baseUrl ? { baseUrl } : {}),
  });
  cachedCredentialFingerprint = fingerprint;
  return cachedClient;
}

function readLocalListenerPublicKey(): string {
  if (process.env.NODE_ENV === "production") return "";
  try {
    const filePath = resolve(process.cwd(), "listener-public.pem");
    const pem = readFileSync(filePath, "utf8").trim();
    return pem.includes("BEGIN PUBLIC KEY") ? pem : "";
  } catch {
    return "";
  }
}

/**
 * 校验 Waffo Webhook RSA-SHA256 签名并验证店铺与环境归属。
 * 公钥优先级：
 * 1. 环境变量 WAFFO_WEBHOOK_PUBLIC_KEY；
 * 2. 非生产模式下热读取项目根目录 ./listener-public.pem（由 `pnpm waffo:listen` 自动写入）；
 * 3. @waffo/pancake-ts 内置的官方 test / prod 平台公钥。
 */
export function verifyWaffoWebhookEvent(
  rawBody: string,
  signatureHeader: string | null,
): WebhookEvent<WebhookEventData> {
  const expectedMode = readWaffoWebhookMode();
  const expectedStoreId = readWaffoStoreId();
  const customPublicKey =
    process.env.WAFFO_WEBHOOK_PUBLIC_KEY?.trim() ||
    readLocalListenerPublicKey();

  const event = verifyWebhook<WebhookEventData>(
    rawBody,
    signatureHeader,
    customPublicKey
      ? { publicKey: customPublicKey }
      : { environment: expectedMode },
  );

  if (expectedStoreId && event.storeId !== expectedStoreId) {
    throw new Error("Webhook storeId mismatch");
  }
  if (event.mode !== expectedMode) {
    throw new Error("Webhook environment mode mismatch");
  }

  return event;
}

export function resolveSafeOrigin(request: Request): string {
  const configured = process.env.APP_ORIGIN?.trim();
  if (configured && /^https?:\/\//i.test(configured)) {
    return configured.replace(/\/$/, "");
  }
  try {
    return new URL(request.url).origin;
  } catch {
    return "http://localhost:3000";
  }
}

export function normalizeReturnPath(rawPath: string | undefined): string {
  if (!rawPath) return "/list";
  const trimmed = rawPath.trim();
  if (!trimmed.startsWith("/") || trimmed.startsWith("//")) return "/list";
  return trimmed.split("?")[0] || "/list";
}
