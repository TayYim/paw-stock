"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Camera, Keyboard, ScanBarcode, X } from "lucide-react";
import { BrowserMultiFormatReader } from "@zxing/browser";

import { searchBarcodeForOperation } from "@/server/actions/inventory";

type ScannerControls = {
  stop: () => void;
};

export function BarcodeLookup({
  destination,
  selectedItemId,
}: {
  destination: "item" | "inbound" | "consume";
  selectedItemId?: string;
}) {
  const router = useRouter();
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const controlsRef = useRef<ScannerControls | null>(null);
  const [manualCode, setManualCode] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [unknownCode, setUnknownCode] = useState<string | null>(null);
  const [scannerOpen, setScannerOpen] = useState(false);
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    return () => {
      controlsRef.current?.stop();
    };
  }, []);

  async function lookup(code: string) {
    const normalized = code.trim();
    if (!normalized) {
      setMessage("请输入条码，或用摄像头扫描包装。");
      return;
    }

    setMessage(null);
    setUnknownCode(null);
    startTransition(async () => {
      const itemId = await searchBarcodeForOperation(normalized);
      if (!itemId) {
        setUnknownCode(normalized);
        setMessage("未找到该条码绑定的物品。");
        return;
      }

      router.push(destinationPath(destination, itemId));
    });
  }

  async function startScanner() {
    if (!videoRef.current) return;
    setMessage(null);
    setScannerOpen(true);

    try {
      const reader = new BrowserMultiFormatReader();
      const controls = await reader.decodeFromVideoDevice(
        undefined,
        videoRef.current,
        (result) => {
          const code = result?.getText();
          if (!code) return;
          controlsRef.current?.stop();
          setScannerOpen(false);
          setManualCode(code);
          void lookup(code);
        },
      );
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
    <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-slate-950">扫码或手动查找</h2>
          <p className="mt-1 text-sm text-slate-500">
            {selectedItemId ? "已通过链接预选物品，也可以重新扫码。" : "扫描包装条码后会自动跳转到对应物品。"}
          </p>
        </div>
        <ScanBarcode className="size-6 text-slate-400" />
      </div>

      <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-[1fr_auto]">
        <label className="sr-only" htmlFor="manualBarcode">
          手动输入条码
        </label>
        <div className="relative">
          <Keyboard className="pointer-events-none absolute left-3 top-1/2 size-5 -translate-y-1/2 text-slate-400" />
          <input
            id="manualBarcode"
            value={manualCode}
            onChange={(event) => setManualCode(event.target.value)}
            inputMode="numeric"
            placeholder="输入条码"
            className="min-h-12 w-full rounded-xl border border-slate-200 bg-slate-50 pl-10 pr-3 text-base outline-none focus:border-slate-400"
          />
        </div>
        <button
          type="button"
          onClick={() => void lookup(manualCode)}
          disabled={isPending}
          className="inline-flex min-h-12 items-center justify-center rounded-xl bg-slate-950 px-4 text-sm font-semibold text-white disabled:opacity-60"
        >
          {isPending ? "查找中" : "查找"}
        </button>
      </div>

      <div className="mt-3 flex gap-2">
        <button
          type="button"
          onClick={() => void startScanner()}
          className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold text-slate-700"
        >
          <Camera className="size-4" />
          扫描条码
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
        className={scannerOpen ? "mt-4 aspect-video w-full rounded-2xl bg-slate-950 object-cover" : "hidden"}
        muted
        playsInline
      />

      {message ? (
        <div className="mt-3 rounded-2xl border border-red-100 bg-red-50 p-3 text-sm leading-6 text-red-700">
          <p>{message}</p>
          {unknownCode ? (
            <Link
              href={unknownBarcodeCreatePath(destination, unknownCode)}
              className="mt-2 inline-flex min-h-10 items-center justify-center rounded-xl bg-red-600 px-3 text-sm font-semibold text-white"
            >
              创建新物品并绑定条码
            </Link>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}

function destinationPath(destination: "item" | "inbound" | "consume", itemId: string) {
  if (destination === "item") return `/app/items/${itemId}`;
  return `/app/${destination}?itemId=${itemId}`;
}

function unknownBarcodeCreatePath(destination: "item" | "inbound" | "consume", code: string) {
  const barcode = encodeURIComponent(code);
  if (destination === "inbound") return `/app/inbound?mode=new&barcode=${barcode}`;
  return `/app/items/new?barcode=${barcode}`;
}
