"use client";

import { useEffect, useId, useRef, useState } from "react";
import { BrowserMultiFormatReader } from "@zxing/browser";
import { Camera, Keyboard, Save, X } from "lucide-react";

import { bindBarcodeAction } from "@/server/actions/inventory";

type ScannerControls = {
  stop: () => void;
};

export function BarcodeBindForm({ itemId }: { itemId: string }) {
  const inputId = useId();
  const formRef = useRef<HTMLFormElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const controlsRef = useRef<ScannerControls | null>(null);
  const [scannerOpen, setScannerOpen] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      controlsRef.current?.stop();
    };
  }, []);

  async function startScanner() {
    if (!videoRef.current) return;
    setMessage(null);
    setScannerOpen(true);

    try {
      const reader = new BrowserMultiFormatReader();
      const controls = await reader.decodeFromVideoDevice(undefined, videoRef.current, (result) => {
        const code = result?.getText()?.trim();
        if (!code || !inputRef.current) return;
        inputRef.current.value = code;
        controlsRef.current?.stop();
        controlsRef.current = null;
        setScannerOpen(false);
        window.setTimeout(() => formRef.current?.requestSubmit(), 0);
      });
      controlsRef.current = controls;
    } catch {
      setScannerOpen(false);
      setMessage("无法打开摄像头，请检查浏览器权限，或改用手动输入。");
    }
  }

  function stopScanner() {
    controlsRef.current?.stop();
    controlsRef.current = null;
    setScannerOpen(false);
  }

  return (
    <div className="grid gap-3">
      <form ref={formRef} action={bindBarcodeAction} className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto]">
        <input type="hidden" name="itemId" value={itemId} />
        <label className="sr-only" htmlFor={inputId}>
          新条码
        </label>
        <div className="relative">
          <Keyboard className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
          <input
            ref={inputRef}
            id={inputId}
            name="code"
            required
            inputMode="numeric"
            placeholder="输入或扫码得到的条码"
            className="min-h-11 w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-sm outline-none focus:border-slate-400"
          />
        </div>
        <button className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold text-slate-700">
          <Save className="size-4" />
          绑定条码
        </button>
      </form>

      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => void startScanner()}
          className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-slate-950 px-3 text-sm font-semibold text-white"
        >
          <Camera className="size-4" />
          扫描并绑定
        </button>
        {scannerOpen ? (
          <button
            type="button"
            onClick={stopScanner}
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-red-100 bg-red-50 px-3 text-sm font-semibold text-red-700"
          >
            <X className="size-4" />
            关闭
          </button>
        ) : null}
      </div>

      <video
        ref={videoRef}
        className={scannerOpen ? "aspect-video w-full rounded-2xl bg-slate-950 object-cover" : "hidden"}
        muted
        playsInline
      />

      {message ? (
        <p className="rounded-2xl border border-red-100 bg-red-50 p-3 text-sm leading-6 text-red-700">
          {message}
        </p>
      ) : null}
    </div>
  );
}
