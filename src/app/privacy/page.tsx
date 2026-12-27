import type { Metadata } from "next";
import { LegalPageShell } from "@/components/layout/legal-page-shell";
import { SUPPORT_EMAIL } from "@/lib/shared/ai-topup-packs";

export const metadata: Metadata = {
  title: "隐私政策 Privacy Policy - 一纸简历 YizhiCV",
  description: "一纸简历 YizhiCV 用户隐私保护政策。",
};

export default function PrivacyPage() {
  return (
    <LegalPageShell
      title="隐私政策"
      subtitle="Privacy Policy"
      updatedAt="2026-12-27"
    >
      <section className="space-y-2">
        <h2 className="text-base font-semibold text-slate-900">
          1. 我们收集的信息
        </h2>
        <p>
          为提供登录、云端同步与 AI
          辅助服务，我们仅收集必要信息：第三方登录（GitHub /
          Google）返回的基础身份标识、昵称与头像；您主动保存的简历文档、上传的图片、AI
          对话历史与充值订单记录。
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-semibold text-slate-900">
          2. 信息的使用与第三方服务
        </h2>
        <p>
          您的简历数据仅用于为您提供编辑、导出与同步服务。当您主动发起 AI
          对话或上传简历文档给 AI
          时，相关内容将加密传输至大模型服务商（DeepSeek）用于即时推理，本平台不会将您的个人简历出售或用于商业广告。支付环节由合规支付服务商（Waffo）处理，本平台不存储银行卡号等敏感支付凭据。
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-semibold text-slate-900">
          3. 局部隐私脱敏保护
        </h2>
        <p>
          本平台提供敏感信息脱敏功能。在开启脱敏模式导出 PDF
          或创建脱敏公开分享链接时，系统会在服务端将标记的姓名、联系方式与证件照替换为不可逆占位字符与匿名图片，确保底层文本与分享快照不泄露原始隐私。
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-semibold text-slate-900">
          4. 数据删除与用户权利
        </h2>
        <p>
          您可随时在简历列表与 AI
          对话菜单中自行删除您的简历、分享链接、图片与对话记录。如需彻底注销账号或导出全部个人数据，请发送邮件至{" "}
          {SUPPORT_EMAIL}，我们将在 7 个工作日内处理。
        </p>
      </section>
    </LegalPageShell>
  );
}
