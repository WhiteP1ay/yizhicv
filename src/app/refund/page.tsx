import type { Metadata } from "next";
import { LegalPageShell } from "@/components/layout/legal-page-shell";
import { SUPPORT_EMAIL } from "@/lib/shared/ai-topup-packs";

export const metadata: Metadata = {
  title: "退款政策 Refund Policy - 一纸简历 YizhiCV",
  description: "一纸简历 YizhiCV AI 额度充值退款政策说明。",
};

export default function RefundPage() {
  return (
    <LegalPageShell
      title="退款政策"
      subtitle="Refund Policy"
      updatedAt="2026-12-27"
    >
      <section className="space-y-2">
        <h2 className="text-base font-semibold text-slate-900">1. 适用范围</h2>
        <p>
          本退款政策适用于在一纸简历（YizhiCV）平台购买的一次性 AI
          额度充值包。本平台无自动续费订阅，所有付费均为用户主动发起的一次性充值。
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-semibold text-slate-900">
          2. 7 天无理由全额退款（未消费额度）
        </h2>
        <p>
          自订单支付成功之日起 7 个自然日内，若该笔充值对应的 AI
          额度尚未产生任何使用消费，您可以无理由申请原路全额退款。
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-semibold text-slate-900">
          3. 已部分使用与异常扣费处理
        </h2>
        <p>
          因 AI
          推理会产生实时算力成本，已消耗部分的额度原则上不支持退款。如遇系统故障导致重复扣款、未到账或服务不可用，经核实后我们将为您补发对应额度或全额原路退回异常款项。
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-semibold text-slate-900">
          4. 如何申请退款
        </h2>
        <p>
          请将您的登录账号信息（邮箱或昵称）、订单号及支付时间发送至客服邮箱：
          <strong>{SUPPORT_EMAIL}</strong>
          。我们将在 3
          个工作日内完成审核，审核通过后款项将通过原支付渠道（Waffo）退回，具体到账时间视银行或支付渠道而定（通常为
          3-10 个工作日）。
        </p>
      </section>
    </LegalPageShell>
  );
}
