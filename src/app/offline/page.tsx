import Link from "next/link";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "离线 | Paw Stock",
};

export default function OfflinePage() {
  return (
    <main className="flex min-h-dvh items-center justify-center bg-slate-50 px-5 py-10 text-slate-950">
      <section className="w-full max-w-sm rounded-lg border border-slate-200 bg-white p-6 shadow-sm">
        <div className="mb-5 flex h-14 w-14 items-center justify-center rounded-lg bg-blue-600 text-2xl font-bold text-white">
          P
        </div>
        <h1 className="text-2xl font-semibold">当前处于离线状态</h1>
        <p className="mt-3 text-base leading-7 text-slate-600">
          Paw Stock 暂时无法连接服务器。已保存的应用外壳仍可打开，恢复网络后请刷新页面继续管理猫咪和库存。
        </p>
        <Link
          href="/"
          className="mt-6 inline-flex min-h-12 w-full items-center justify-center rounded-lg bg-blue-600 px-4 text-base font-semibold text-white"
        >
          返回首页
        </Link>
      </section>
    </main>
  );
}
