import { PICO_PER_CNY } from "@/lib/shared/ai-money";

export type AiTopupPackId = "pack_5" | "pack_15" | "pack_30";

export interface AiTopupPack {
  id: AiTopupPackId;
  name: string;
  priceCny: number;
  /** 支付金额（分），1 元 = 100 分 */
  payAmountMinor: number;
  /** 到账额度（pico-CNY，1 元 = 1e12） */
  amountPicoCny: bigint;
  badge?: string;
  description: string;
  usageEstimate: string;
}

export const AI_TOPUP_PACKS: readonly AiTopupPack[] = [
  {
    id: "pack_5",
    name: "轻享额度包",
    priceCny: 5,
    payAmountMinor: 500,
    amountPicoCny: BigInt(5) * PICO_PER_CNY,
    description: "适合单次求职冲刺与简历精修",
    usageEstimate: "约 30-50 次深度改写 / 排版优化",
  },
  {
    id: "pack_15",
    name: "常用额度包",
    priceCny: 15,
    payAmountMinor: 1500,
    amountPicoCny: BigInt(15) * PICO_PER_CNY,
    badge: "推荐",
    description: "适合多岗位投递与反复针对 JD 定制",
    usageEstimate: "约 100-150 次深度改写 / 排版优化",
  },
  {
    id: "pack_30",
    name: "专业额度包",
    priceCny: 30,
    payAmountMinor: 3000,
    amountPicoCny: BigInt(30) * PICO_PER_CNY,
    description: "适合长期求职、多份简历与高频深度思考",
    usageEstimate: "约 200-300 次深度改写 / 排版优化",
  },
] as const;

export function findAiTopupPack(id: string): AiTopupPack | null {
  return AI_TOPUP_PACKS.find((pack) => pack.id === id) ?? null;
}

export const SUPPORT_EMAIL =
  process.env.NEXT_PUBLIC_SUPPORT_EMAIL?.trim() || "support@yizhicv.com";
