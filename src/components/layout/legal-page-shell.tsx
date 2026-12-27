import { ArrowLeft, ArrowRight } from "lucide-react";
import Link from "next/link";
import type React from "react";
import { BrandLogo } from "@/components/layout/brand-logo";
import { SUPPORT_EMAIL } from "@/lib/shared/ai-topup-packs";

export function LegalPageShell({
  title,
  subtitle,
  updatedAt,
  children,
}: {
  title: string;
  subtitle: string;
  updatedAt?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col justify-between selection:bg-slate-900 selection:text-white">
      <header className="h-14 px-6 md:px-12 border-b border-slate-200/80 bg-white/80 backdrop-blur-md flex items-center justify-between sticky top-0 z-20">
        <Link href="/" className="flex items-center gap-2">
          <BrandLogo className="size-6" />
          <span className="font-bold text-sm tracking-tight text-slate-900">
            一纸简历 YizhiCV
          </span>
        </Link>

        <div className="flex items-center gap-3">
          <Link
            href="/"
            className="text-xs text-slate-500 hover:text-slate-900 inline-flex items-center gap-1 transition-colors"
          >
            <ArrowLeft className="size-3.5" />
            <span>返回首页</span>
          </Link>
          <Link
            href="/list"
            className="h-8 px-3.5 bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium rounded-lg inline-flex items-center gap-1.5 transition-all"
          >
            <span>进入编辑器</span>
            <ArrowRight className="size-3.5" />
          </Link>
        </div>
      </header>

      <main className="flex-1 w-full max-w-3xl mx-auto px-6 py-12 md:py-16">
        <div className="mb-8 border-b border-slate-200/80 pb-6">
          <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
            {subtitle}
          </p>
          <h1 className="mt-1.5 text-2xl md:text-3xl font-bold tracking-tight text-slate-950">
            {title}
          </h1>
          {updatedAt ? (
            <p className="mt-2 text-xs text-slate-500">
              最后更新日期：{updatedAt} · 联系邮箱：{SUPPORT_EMAIL}
            </p>
          ) : null}
        </div>

        <div className="space-y-6 text-sm leading-relaxed text-slate-700">
          {children}
        </div>
      </main>

      <footer className="py-6 px-6 border-t border-slate-200/60 text-center text-xs text-slate-400">
        <div className="flex flex-wrap items-center justify-center gap-4 mb-2">
          <Link href="/pricing" className="hover:text-slate-700">
            定价说明 Pricing
          </Link>
          <Link href="/terms" className="hover:text-slate-700">
            服务条款 Terms
          </Link>
          <Link href="/privacy" className="hover:text-slate-700">
            隐私政策 Privacy
          </Link>
          <Link href="/refund" className="hover:text-slate-700">
            退款政策 Refund
          </Link>
        </div>
        <p>
          © {new Date().getFullYear()} 一纸简历 YizhiCV · 客服联系：
          {SUPPORT_EMAIL}
        </p>
      </footer>
    </div>
  );
}
