import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: "暮光海岛 (MuGuangHaiDao_new) - 全栈逆向工程与管理中枢 (wx40672c6f884bb771)",
  description:
    "Reverse-engineered fullstack Web Application & UniApp Architecture for Mack-top/MuGuangHaiDao_new (Twilight Island v222/v223).",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="zh-CN">
      <body className="bg-slate-950 text-slate-100 antialiased">{children}</body>
    </html>
  );
}
