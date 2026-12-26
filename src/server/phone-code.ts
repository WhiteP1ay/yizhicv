import "server-only";
import { eq } from "drizzle-orm";
import { db, phoneCodeCooldowns } from "@/db";

export const SMS_COOLDOWN_SECONDS = 60;

export async function smsRetryAfter(phone: string) {
  const [row] = await db
    .select({ requestedAt: phoneCodeCooldowns.requestedAt })
    .from(phoneCodeCooldowns)
    .where(eq(phoneCodeCooldowns.phone, phone))
    .limit(1);
  if (!row) return 0;

  const remainingMs =
    row.requestedAt.getTime() + SMS_COOLDOWN_SECONDS * 1000 - Date.now();
  if (remainingMs <= 0) return 0;
  return Math.ceil(remainingMs / 1000);
}

/**
 * 原子抢占短信发送冷却窗口：事务内行锁校验，若仍在冷却中返回剩余秒数，否则立即写入新时间戳。
 */
export async function claimSmsCooldown(
  phone: string,
): Promise<{ ok: true } | { ok: false; retryAfter: number }> {
  return db.transaction(async (tx) => {
    const [row] = await tx
      .select({ requestedAt: phoneCodeCooldowns.requestedAt })
      .from(phoneCodeCooldowns)
      .where(eq(phoneCodeCooldowns.phone, phone))
      .for("update")
      .limit(1);

    const now = Date.now();
    if (row) {
      const remainingMs =
        row.requestedAt.getTime() + SMS_COOLDOWN_SECONDS * 1000 - now;
      if (remainingMs > 0) {
        return { ok: false, retryAfter: Math.ceil(remainingMs / 1000) };
      }
    }

    const requestedAt = new Date(now);
    await tx
      .insert(phoneCodeCooldowns)
      .values({ phone, requestedAt })
      .onConflictDoUpdate({
        target: phoneCodeCooldowns.phone,
        set: { requestedAt },
      });

    return { ok: true };
  });
}
