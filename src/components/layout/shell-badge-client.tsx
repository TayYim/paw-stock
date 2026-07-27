"use client";

import { useEffect, useState } from "react";

import { cn } from "@/components/ui/utils";

const sharedUnreadListeners = new Set<(unread: number) => void>();
let sharedUnread: number | null = null;
let pollingIntervalId: number | null = null;
let inFlightRefresh: Promise<void> | null = null;

export function ShellBadgeClient({
  initialUnread,
  className,
  label = "未读通知",
}: {
  initialUnread: number;
  className?: string;
  label?: string;
}) {
  const [unread, setUnread] = useState(() => sharedUnread ?? initialUnread);

  useEffect(() => {
    if (sharedUnread === null) sharedUnread = initialUnread;

    sharedUnreadListeners.add(setUnread);
    startSharedUnreadPolling();
    return () => {
      sharedUnreadListeners.delete(setUnread);
      if (sharedUnreadListeners.size === 0 && pollingIntervalId !== null) {
        window.clearInterval(pollingIntervalId);
        pollingIntervalId = null;
      }
    };
  }, [initialUnread]);

  if (unread <= 0) return null;

  return (
    <span
      aria-label={`${label} ${unread}`}
      className={cn(
        "inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-[var(--paw-primary-deep)] px-1 text-[10px] font-bold leading-none text-white",
        className,
      )}
    >
      {unread > 99 ? "99+" : unread}
    </span>
  );
}

function startSharedUnreadPolling() {
  if (pollingIntervalId !== null) return;
  void refreshSharedUnread();
  pollingIntervalId = window.setInterval(refreshSharedUnread, 30_000);
}

async function refreshSharedUnread() {
  if (inFlightRefresh) return inFlightRefresh;

  inFlightRefresh = fetch("/api/notifications/unread", { cache: "no-store" })
    .then(async (response) => {
      if (!response.ok) return;
      const payload = (await response.json()) as { unread?: number };
      if (typeof payload.unread !== "number") return;
      sharedUnread = payload.unread;
      for (const listener of sharedUnreadListeners) listener(payload.unread);
    })
    .catch(() => {
      // The badge is decorative; keep server-rendered count if polling fails.
    })
    .finally(() => {
      inFlightRefresh = null;
    });

  return inFlightRefresh;
}
