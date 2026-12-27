import { WebhookEventType } from "@waffo/pancake-ts";
import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { aiTopupOrders, db, waffoWebhookEvents } from "@/db";
import { creditAiBalanceInTx } from "@/server/ai-ledger";
import { verifyWaffoWebhookEvent } from "@/server/waffo";

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function extractLocalOrderId(
  data: Record<string, unknown> | undefined,
): string | null {
  if (!data) return null;
  const externalId = data.orderMerchantExternalId;
  if (typeof externalId === "string" && UUID_RE.test(externalId.trim())) {
    return externalId.trim();
  }
  const meta = data.metadata;
  if (meta && typeof meta === "object") {
    const metaOrderId = (meta as Record<string, unknown>).orderId;
    if (typeof metaOrderId === "string" && UUID_RE.test(metaOrderId.trim())) {
      return metaOrderId.trim();
    }
  }
  return null;
}

/**
 * Waffo Pancake 异步支付回调入口：
 * 1. 先读取原始 rawBody 并调用 @waffo/pancake-ts verifyWebhook 验签（含 storeId 与 mode 校验）；
 * 2. 在单一数据库事务中同时落盘幂等去重记录、更新本地订单状态并调用 creditAiBalanceInTx 入账；
 * 3. 已提交的重复事件直接返回 200，存储异常返回 500 触发 Waffo 自动重试。
 */
export async function POST(request: Request) {
  const rawBody = await request.text();
  const signature = request.headers.get("x-waffo-signature");

  if (!rawBody || !signature) {
    return NextResponse.json({ message: "缺少签名或请求体" }, { status: 400 });
  }

  let event: ReturnType<typeof verifyWaffoWebhookEvent>;
  try {
    event = verifyWaffoWebhookEvent(rawBody, signature);
  } catch (error) {
    console.warn("[waffo-webhook] signature verification failed:", error);
    return NextResponse.json({ message: "签名校验失败" }, { status: 400 });
  }

  try {
    const result = await db.transaction(async (tx) => {
      const inserted = await tx
        .insert(waffoWebhookEvents)
        .values({
          storeId: event.storeId,
          mode: event.mode,
          eventType: event.eventType,
          eventId: event.eventId,
        })
        .onConflictDoNothing()
        .returning({ id: waffoWebhookEvents.id });

      if (inserted.length === 0) {
        return { duplicate: true as const };
      }

      const rawData = event.data as unknown as Record<string, unknown>;
      const localOrderId = extractLocalOrderId(rawData);
      const providerOrderId =
        typeof event.data?.orderId === "string" && event.data.orderId.trim()
          ? event.data.orderId.trim()
          : null;

      if (event.eventType === WebhookEventType.OrderCompleted) {
        if (!localOrderId) {
          console.warn(
            "[waffo-webhook] order.completed missing local orderId",
            { eventId: event.eventId, providerOrderId },
          );
          return { duplicate: false as const, ignored: true as const };
        }

        const [order] = await tx
          .select()
          .from(aiTopupOrders)
          .where(eq(aiTopupOrders.id, localOrderId))
          .for("update")
          .limit(1);

        if (!order) {
          console.warn("[waffo-webhook] local order not found", {
            localOrderId,
            providerOrderId,
          });
          return { duplicate: false as const, ignored: true as const };
        }

        if (order.status !== "paid") {
          await tx
            .update(aiTopupOrders)
            .set({
              status: "paid",
              ...(providerOrderId ? { providerOrderId } : {}),
              paidAt: new Date(),
            })
            .where(eq(aiTopupOrders.id, order.id));

          await creditAiBalanceInTx(
            tx,
            order.userId,
            order.amountPicoCny,
            providerOrderId ?? order.id,
          );
        }
        return { duplicate: false as const, credited: true as const };
      }

      if (event.eventType === WebhookEventType.RefundSucceeded) {
        const target = localOrderId
          ? await tx
              .select()
              .from(aiTopupOrders)
              .where(eq(aiTopupOrders.id, localOrderId))
              .for("update")
              .limit(1)
          : providerOrderId
            ? await tx
                .select()
                .from(aiTopupOrders)
                .where(eq(aiTopupOrders.providerOrderId, providerOrderId))
                .for("update")
                .limit(1)
            : [];

        const order = target[0];
        if (order && order.status !== "refunded") {
          await tx
            .update(aiTopupOrders)
            .set({ status: "refunded" })
            .where(eq(aiTopupOrders.id, order.id));
        }
        return { duplicate: false as const, refunded: Boolean(order) };
      }

      return { duplicate: false as const, ignored: true as const };
    });

    return NextResponse.json({ received: true, ...result }, { status: 200 });
  } catch (error) {
    console.error("[waffo-webhook] failed to process event:", error);
    return NextResponse.json({ message: "内部处理失败" }, { status: 500 });
  }
}
