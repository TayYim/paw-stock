import type { Metadata } from "next";

import { LoginClient } from "@/app/login/login-client";

export const metadata: Metadata = {
  title: "登录",
};

export default function LoginPage() {
  return (
    <main className="flex min-h-dvh items-center justify-center bg-slate-50 px-4 py-10">
      <div className="w-full max-w-sm">
        <div className="mb-6">
          <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-lg bg-blue-600 text-2xl font-bold text-white">
            P
          </div>
          <h1 className="text-3xl font-semibold text-slate-950">Paw Stock</h1>
          <p className="mt-2 text-base text-slate-600">猫用品管家，管理库存、偏好和健康事件。</p>
        </div>
        <LoginClient />
      </div>
    </main>
  );
}
