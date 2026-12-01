import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: "暮光海岛 (wx40672c6f884bb771) · 全栈业务端、UniApp跨端与GM逆向管理平台",
  description:
    "基于暮光海岛 (wx40672c6f884bb771 v222/v223) 与解包工具库逆向还原的全栈 Web 应用、配套 UniApp 跨端工程与 GM 运营后台。",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="zh-CN">
      <body className="bg-slate-950 text-slate-100 antialiased">{children}</body>
    </html>
  );
}
