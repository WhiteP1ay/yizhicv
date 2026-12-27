import { ArrowRight, Check } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { LegalPageShell } from "@/components/layout/legal-page-shell";
import { AI_TOPUP_PACKS } from "@/lib/shared/ai-topup-packs";

export const metadata: Metadata = {
  title: "定价说明 Pricing - 一纸简历 YizhiCV",
  description: "一纸简历免费编辑器能力与 AI 副驾按量充值包定价说明。",
};

export default function PricingPage() {
  return (
    <LegalPageShell
      title="定价与 AI 额度说明"
      subtitle="Pricing"
      updatedAt="2026-12-27"
    >
      <section className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              基础简历编辑器（永久免费）
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              所见即所得 A4 画布、单/双栏拖拽、PDF
              导出、云端同步与局部隐私脱敏全部免费开放。
            </p>
          </div>
          <span className="font-mono text-xl font-bold text-slate-900">¥0</span>
        </div>
        <ul className="mt-4 grid gap-2 sm:grid-cols-2 text-xs text-slate-600">
          {[
            "无限次编辑与标准 A4 矢量 PDF 导出",
            "多份简历云端同步与脱敏公开分享",
            "新注册账号赠送 ¥0.50 AI 体验额度",
            "无水印、无强制会员订阅",
          ].map((item) => (
            <li key={item} className="flex items-center gap-1.5">
              <Check className="size-3.5 shrink-0 text-emerald-600" />
              <span>{item}</span>
            </li>
          ))}
        </ul>
      </section>

      <section className="space-y-3">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            AI 求职副驾 · 一次性按量充值包（无自动续费）
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            AI 副驾支持旧简历文档导入美化、直接修改画布、STAR 润色、一键压进一页
            A4 与视觉排版自检。充值额度按实际 Token 消耗扣除，永久有效。
          </p>
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          {AI_TOPUP_PACKS.map((pack) => (
            <div
              key={pack.id}
              className={`flex flex-col justify-between rounded-xl border p-5 ${
                pack.badge
                  ? "border-slate-900 bg-white shadow-sm ring-1 ring-slate-900"
                  : "border-slate-200 bg-white"
              }`}
            >
              <div>
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-slate-900">
                    {pack.name}
                  </h3>
                  {pack.badge ? (
                    <span className="rounded bg-blue-50 px-1.5 py-0.5 text-[10px] font-medium text-blue-700">
                      {pack.badge}
                    </span>
                  ) : null}
                </div>
                <p className="mt-3 font-mono text-2xl font-bold text-slate-950">
                  ¥{pack.priceCny}
                  <span className="ml-1 text-xs font-normal text-slate-400">
                    / 一次性
                  </span>
                </p>
                <p className="mt-2 text-xs text-slate-600">
                  {pack.description}
                </p>
                <p className="mt-1.5 text-[11px] font-medium text-slate-500">
                  {pack.usageEstimate}
                </p>
              </div>

              <Link
                href="/list"
                className="mt-5 inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-slate-900 text-xs font-medium text-white hover:bg-slate-800 transition-colors"
              >
                <span>登录后前往充值</span>
                <ArrowRight className="size-3.5" />
              </Link>
            </div>
          ))}
        </div>
      </section>

      <section className="rounded-xl border border-slate-200/80 bg-white p-5 space-y-2 text-xs text-slate-600">
        <h3 className="text-sm font-semibold text-slate-900">
          计费与支付透明说明
        </h3>
        <p>
          1.
          所有充值均为一次性购买的数字额度，不存在任何隐藏订阅或自动续费扣款。
        </p>
        <p>
          2. 支付流程由第三方合规支付平台 Waffo
          托管收银台处理，本平台不接触也不存储您的银行卡密码或完整支付凭据。
        </p>
        <p>
          3. 如对订单或退款有疑问，请查阅{" "}
          <Link href="/refund" className="text-slate-900 underline">
            退款政策（Refund Policy）
          </Link>
          。
        </p>
      </section>
    </LegalPageShell>
  );
}
