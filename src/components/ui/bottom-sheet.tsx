import type { ReactNode } from "react";

import { cn } from "@/components/ui/utils";

export function BottomSheet({
  title,
  trigger,
  children,
  tone = "default",
  defaultOpen = false,
}: {
  title: string;
  trigger: ReactNode;
  children: ReactNode;
  tone?: "default" | "danger";
  defaultOpen?: boolean;
}) {
  return (
    <details data-paw-bottom-sheet className="group" open={defaultOpen}>
      <summary
        className={cn(
          "inline-flex min-h-11 w-full cursor-pointer list-none items-center justify-center gap-2 rounded-xl border px-3 text-sm font-bold transition",
          tone === "danger"
            ? "border-[#F3B7B1] bg-[#FBDADA] text-[var(--paw-red)]"
            : "border-[var(--paw-border)] bg-white text-[var(--paw-ink)] hover:bg-[var(--paw-tint)]",
        )}
      >
        {trigger}
      </summary>
      <div className="fixed inset-0 z-50 hidden bg-[rgba(40,28,18,.42)] p-0 group-open:block">
        <section
          role="dialog"
          aria-modal="true"
          aria-label={title}
          className="fixed inset-x-0 bottom-0 max-h-[86dvh] overflow-y-auto rounded-t-[26px] bg-[#FFF8F1] px-5 pb-6 pt-3 shadow-[0_-18px_40px_rgba(73,47,28,.18)]"
        >
          <div data-paw-sheet-handle className="mx-auto mb-4 h-[5px] w-11 rounded-full bg-[#DFD0C1]" />
          <h3 className="paw-rounded text-xl font-black text-[var(--paw-ink)]">{title}</h3>
          <div className="mt-4">{children}</div>
        </section>
      </div>
    </details>
  );
}
