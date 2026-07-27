"use client";

import type { RefObject } from "react";

import { MaterialSymbol, PAW_MATERIAL_SYMBOLS } from "@/components/ui/material-symbol";
import { cn } from "@/components/ui/utils";

export function ScanOverlay({
  open,
  videoRef,
  onClose,
}: {
  open: boolean;
  videoRef: RefObject<HTMLVideoElement | null>;
  onClose: () => void;
}) {
  return (
    <div
      data-paw-scan-overlay
      data-paw-esc-dismiss
      className={cn(
        "fixed inset-0 z-50 bg-[rgba(28,22,17,.92)] px-6 py-8 text-white",
        open ? "grid place-items-center" : "hidden",
      )}
      role="dialog"
      aria-modal="true"
      aria-label="扫码取景器"
      tabIndex={-1}
      onKeyDown={(event) => {
        if (event.key === "Escape") onClose();
      }}
    >
      <div className="w-full max-w-sm text-center">
        <button
          type="button"
          onClick={onClose}
          className="ml-auto flex h-11 w-11 items-center justify-center rounded-full bg-white/12 text-white"
          aria-label="关闭扫码取景器"
        >
          <MaterialSymbol icon={PAW_MATERIAL_SYMBOLS.close} />
        </button>
        <div className="relative mx-auto mt-8 h-[240px] w-[240px] overflow-hidden rounded-[28px] border-2 border-[var(--paw-primary)] bg-black">
          <video ref={videoRef} className="h-full w-full object-cover" muted playsInline />
          <div className="pointer-events-none absolute inset-x-8 top-1/2 h-0.5 bg-[var(--paw-primary)] shadow-[0_0_20px_rgba(255,149,89,.8)]" />
          <div className="pointer-events-none absolute left-4 top-4 h-10 w-10 rounded-tl-2xl border-l-4 border-t-4 border-[var(--paw-primary)]" />
          <div className="pointer-events-none absolute right-4 top-4 h-10 w-10 rounded-tr-2xl border-r-4 border-t-4 border-[var(--paw-primary)]" />
          <div className="pointer-events-none absolute bottom-4 left-4 h-10 w-10 rounded-bl-2xl border-b-4 border-l-4 border-[var(--paw-primary)]" />
          <div className="pointer-events-none absolute bottom-4 right-4 h-10 w-10 rounded-br-2xl border-b-4 border-r-4 border-[var(--paw-primary)]" />
        </div>
        <h2 className="paw-rounded mt-6 text-2xl font-black">对准条码 / 二维码</h2>
        <p className="mt-2 text-sm font-semibold text-white/70">识别成功后会自动跳转到对应物品。</p>
      </div>
    </div>
  );
}
