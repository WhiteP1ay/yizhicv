import { and, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { aiTopupOrders, db } from "@/db";
import { withApiAuth } from "@/server/api-auth";

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type Params = { params: Promise<{ id: string }> };

export const GET = withApiAuth<Params>(async (_request, user, { params }) => {
  const { id } = await params;
  if (!UUID_RE.test(id)) {
    return NextResponse.json({ message: "订单号无效" }, { status: 400 });
  }

  const [order] = await db
    .select({
      id: aiTopupOrders.id,
      packId: aiTopupOrders.packId,
      status: aiTopupOrders.status,
      payAmountMinor: aiTopupOrders.payAmountMinor,
      paidAt: aiTopupOrders.paidAt,
    })
    .from(aiTopupOrders)
    .where(and(eq(aiTopupOrders.id, id), eq(aiTopupOrders.userId, user.id)))
    .limit(1);

  if (!order) {
    return NextResponse.json({ message: "找不到该订单" }, { status: 404 });
  }

  return NextResponse.json(order);
});
