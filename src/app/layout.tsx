import type { Metadata } from "next";
import "./globals.css";
import { Geist } from "next/font/google";
import { AppGlobalShell } from "@/components/layout/app-global-shell";
import { cn } from "@/lib/shared/utils";

const geist = Geist({ subsets: ["latin"], variable: "--font-sans" });

export const metadata: Metadata = {
  title: "一纸简历 | YizhiCV - 现代简历编辑器",
  description: "一纸简历 - 所见即所得、自由排版的现代化开源简历编辑器",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="zh-CN" className={cn("font-sans", geist.variable)}>
      <body>
        {children}
        <AppGlobalShell />
      </body>
    </html>
  );
}
