import type { Metadata } from "next";

import { LoginClient } from "@/app/login/login-client";
import { MaterialSymbol, PAW_MATERIAL_SYMBOLS } from "@/components/ui/material-symbol";

export const metadata: Metadata = {
  title: "登录",
};

export default function LoginPage() {
  return (
    <main className="paw-login-shell flex min-h-dvh items-center justify-center bg-[var(--paw-canvas)] px-4 py-10">
      <div className="w-full max-w-sm">
        <div className="mb-6">
          <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-[20px] bg-[var(--paw-tint)] text-[var(--paw-primary-deep)] shadow-[var(--paw-card-shadow)]">
            <MaterialSymbol icon={PAW_MATERIAL_SYMBOLS.logo} fill className="text-[2rem]" />
          </div>
          <h1 className="paw-rounded text-3xl font-black text-[var(--paw-ink)]">Paw Stock</h1>
          <p className="mt-2 text-base font-semibold text-[var(--paw-muted)]">猫用品管家，管理库存、偏好和健康事件。</p>
        </div>
        <LoginClient />
      </div>
    </main>
  );
}
