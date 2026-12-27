import { WaffoPancakeError } from "@waffo/pancake-ts";
import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { aiTopupOrders, db } from "@/db";
import { findAiTopupPack } from "@/lib/shared/ai-topup-packs";
import { withApiAuth } from "@/server/api-auth";
import { checkRateLimit } from "@/server/rate-limit";
import { readJsonObject } from "@/server/request-json";
import {
  getWaffoClient,
  normalizeReturnPath,
  resolveSafeOrigin,
  resolveWaffoProductId,
} from "@/server/waffo";

const checkoutRequestSchema = z.object({
  packId: z.string().trim().min(1).max(32),
  returnPath: z.string().trim().max(200).optional(),
});

export const POST = withApiAuth(async (request, user) => {
  const rate = checkRateLimit(`billing-checkout:${user.id}`, 10, 60_000);
  if (!rate.ok) {
    return NextResponse.json(
      { message: `操作太频繁，请 ${rate.retryAfterSeconds} 秒后再试` },
      { status: 429 },
    );
  }

  const parsed = checkoutRequestSchema.safeParse(await readJsonObject(request));
  if (!parsed.success) {
    return NextResponse.json({ message: "充值档位参数无效" }, { status: 400 });
  }

  const pack = findAiTopupPack(parsed.data.packId);
  if (!pack) {
    return NextResponse.json({ message: "未找到该充值档位" }, { status: 400 });
  }

  const client = getWaffoClient();
  const productId = resolveWaffoProductId(pack.id);
  if (!client || !productId) {
    return NextResponse.json(
      {
        code: "PAYMENT_NOT_CONFIGURED",
        message: "支付通道配置不完整，请联系管理员检查 Waffo 环境变量",
      },
      { status: 503 },
    );
  }

  // 先在本地落库一条 pending 订单作为金额与归属的唯一真源
  const [order] = await db
    .insert(aiTopupOrders)
    .values({
      userId: user.id,
      packId: pack.id,
      provider: "waffo",
      currency: "CNY",
      payAmountMinor: pack.payAmountMinor,
      amountPicoCny: pack.amountPicoCny,
      status: "pending",
    })
    .returning({ id: aiTopupOrders.id });

  const origin = resolveSafeOrigin(request);
  const returnPath = normalizeReturnPath(parsed.data.returnPath);
  const successUrl = `${origin}${returnPath}?topup=success&orderId=${encodeURIComponent(order.id)}`;

  try {
    const session = await client.checkout.authenticated.create({
      productId,
      currency: "CNY",
      buyerIdentity: user.id,
      orderMerchantExternalId: order.id,
      successUrl,
      metadata: {
        orderId: order.id,
        userId: user.id,
        packId: pack.id,
      },
    });

    return NextResponse.json({
      orderId: order.id,
      sessionId: session.sessionId,
      checkoutUrl: session.checkoutUrl,
      expiresAt: session.expiresAt,
    });
  } catch (error) {
    await db
      .update(aiTopupOrders)
      .set({ status: "failed" })
      .where(eq(aiTopupOrders.id, order.id))
      .catch(() => {
        // 标记失败不影响错误返回
      });

    if (error instanceof WaffoPancakeError) {
      const detail = error.errors?.[0]?.message || error.message;
      console.error("[waffo-checkout]", error.status, detail);
      return NextResponse.json(
        { message: `创建支付订单失败：${detail}` },
        { status: error.status >= 400 && error.status < 500 ? 400 : 502 },
      );
    }
    console.error("[waffo-checkout]", error);
    return NextResponse.json(
      { message: "支付服务暂时不可用，请稍后再试" },
      { status: 502 },
    );
  }
});
