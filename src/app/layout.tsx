import Script from "next/script";
import type { Metadata, Viewport } from "next";
import { Noto_Sans_SC, Nunito } from "next/font/google";
import "./globals.css";

const notoSansSc = Noto_Sans_SC({
  variable: "--font-noto-sans-sc",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
});

const nunito = Nunito({
  variable: "--font-nunito",
  subsets: ["latin"],
  weight: ["600", "700", "800", "900"],
});

export const metadata: Metadata = {
  title: {
    default: "Paw Stock｜猫用品管家",
    template: "%s | Paw Stock",
  },
  description: "多猫家庭的猫咪、猫用品库存、偏好、健康事件和补货提醒管理系统。",
  applicationName: "Paw Stock",
  appleWebApp: {
    capable: true,
    title: "Paw Stock",
    statusBarStyle: "default",
  },
  manifest: "/manifest.webmanifest",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  themeColor: "#FF9559",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="zh-CN"
      className={`${notoSansSc.variable} ${nunito.variable} h-full antialiased`}
    >
      <body className="min-h-full bg-[var(--paw-canvas)] text-[var(--paw-ink)]">
        {children}
        <Script src="/sw-register.js" strategy="afterInteractive" />
      </body>
    </html>
  );
}
