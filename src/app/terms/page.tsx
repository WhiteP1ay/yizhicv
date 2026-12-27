import type { Metadata } from "next";
import { LegalPageShell } from "@/components/layout/legal-page-shell";
import { SUPPORT_EMAIL } from "@/lib/shared/ai-topup-packs";

export const metadata: Metadata = {
  title: "服务条款 Terms of Service - 一纸简历 YizhiCV",
  description: "一纸简历 YizhiCV 用户服务条款。",
};

export default function TermsPage() {
  return (
    <LegalPageShell
      title="服务条款"
      subtitle="Terms of Service"
      updatedAt="2026-12-27"
    >
      <section className="space-y-2">
        <h2 className="text-base font-semibold text-slate-900">1. 服务内容</h2>
        <p>
          一纸简历（YizhiCV）提供在线 A4 简历排版编辑器、PDF
          导出、云端多文档同步、局部隐私脱敏公开分享，以及基于大语言模型的 AI
          简历优化与排版辅助服务。
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-semibold text-slate-900">
          2. 账号与内容规范
        </h2>
        <p>
          您可使用 GitHub 或 Google
          账号登录本平台。您对您在本平台创建、上传及公开分享的简历内容承担全部责任，不得利用本平台发布违法违规、侵权、色情暴力或欺诈性内容。公开分享前系统会对内容进行安全审核，平台保留对违规分享链接下架的权利。
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-semibold text-slate-900">
          3. AI 额度与计费规则
        </h2>
        <p>
          基础编辑器功能免费使用。AI 求职副驾功能按实际模型 Token
          消耗实时扣减账号余额（精确至
          pico-CNY）。新账号获赠体验额度后，您可按需一次性购买充值包；充值额度永久有效，不会自动续费，亦不可转让或折现。
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-semibold text-slate-900">
          4. 知识产权与免责声明
        </h2>
        <p>
          您创作的简历内容归您本人所有。AI
          生成的润色建议与排版内容仅供参考，您在正式投递前应自行核对事实准确性。本平台按“现状”提供服务，因不可抗力或上游大模型服务波动导致的短暂中断，我们将尽力及时恢复。
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-semibold text-slate-900">5. 联系方式</h2>
        <p>如对本条款有任何疑问，请联系客服邮箱：{SUPPORT_EMAIL}。</p>
      </section>
    </LegalPageShell>
  );
}
