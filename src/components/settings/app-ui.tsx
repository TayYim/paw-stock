import Link from "next/link";
import type { ReactNode } from "react";

import { cn } from "@/components/ui/utils";

type ShellProps = {
  title: string;
  eyebrow?: string;
  description?: string;
  actions?: ReactNode;
  children: ReactNode;
  width?: "default" | "wide";
};

export function AppPageShell({
  title,
  eyebrow,
  description,
  actions,
  children,
  width = "default",
}: ShellProps) {
  return (
    <main
      className={cn(
        "mx-auto flex min-h-dvh w-full flex-col gap-5 px-4 py-5 pb-24",
        width === "wide" ? "max-w-6xl" : "max-w-3xl",
      )}
    >
      <header className="flex flex-col gap-3">
        {eyebrow ? <p className="text-xs font-semibold text-slate-500">{eyebrow}</p> : null}
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h1 className="text-2xl font-bold tracking-normal text-slate-950">{title}</h1>
            {description ? (
              <p className="mt-2 text-sm leading-6 text-slate-600">{description}</p>
            ) : null}
          </div>
          {actions ? <div className="shrink-0">{actions}</div> : null}
        </div>
      </header>
      {children}
    </main>
  );
}

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <section className={`rounded-lg border border-slate-200 bg-white p-4 shadow-sm ${className}`}>
      {children}
    </section>
  );
}

export function PrimaryLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link
      href={href}
      className="inline-flex min-h-11 items-center justify-center rounded-lg bg-slate-950 px-4 text-sm font-semibold text-white shadow-sm"
    >
      {children}
    </Link>
  );
}

export function SecondaryLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link
      href={href}
      className="inline-flex min-h-10 items-center justify-center rounded-lg border border-slate-200 bg-white px-3 text-sm font-semibold text-slate-800"
    >
      {children}
    </Link>
  );
}

export function SubmitButton({
  children,
  disabled,
  tone = "primary",
}: {
  children: ReactNode;
  disabled?: boolean;
  tone?: "primary" | "secondary" | "danger";
}) {
  const toneClass =
    tone === "danger"
      ? "bg-rose-600 text-white"
      : tone === "secondary"
        ? "border border-slate-200 bg-white text-slate-800"
        : "bg-slate-950 text-white";

  return (
    <button
      type="submit"
      disabled={disabled}
      className={`inline-flex min-h-11 w-full items-center justify-center rounded-lg px-4 text-sm font-semibold shadow-sm disabled:cursor-not-allowed disabled:opacity-50 ${toneClass}`}
    >
      {children}
    </button>
  );
}

export function Field({
  label,
  children,
  hint,
}: {
  label: string;
  children: ReactNode;
  hint?: string;
}) {
  return (
    <label className="grid min-w-0 gap-2 text-sm font-semibold text-slate-800">
      <span>{label}</span>
      {children}
      {hint ? <span className="text-xs font-normal leading-5 text-slate-500">{hint}</span> : null}
    </label>
  );
}

export const inputClass =
  "min-h-12 w-full min-w-0 rounded-lg border border-slate-200 bg-white px-3 text-base text-slate-950 outline-none transition focus:border-slate-400 focus:ring-2 focus:ring-slate-200";

export const textareaClass = `${inputClass} min-h-28 py-3`;

export function Pill({
  children,
  tone = "slate",
}: {
  children: ReactNode;
  tone?: "slate" | "green" | "amber" | "orange" | "red" | "blue";
}) {
  const toneClass = {
    slate: "bg-slate-100 text-slate-700",
    green: "bg-emerald-100 text-emerald-800",
    amber: "bg-amber-100 text-amber-800",
    orange: "bg-orange-100 text-orange-800",
    red: "bg-rose-100 text-rose-800",
    blue: "bg-blue-100 text-blue-800",
  }[tone];

  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold ${toneClass}`}>
      {children}
    </span>
  );
}

export function FlashMessage({
  success,
  error,
}: {
  success?: string | string[];
  error?: string | string[];
}) {
  const successMessage = firstParam(success);
  const errorMessage = firstParam(error);
  if (!successMessage && !errorMessage) return null;

  return (
    <div className="grid gap-2">
      {successMessage ? (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm font-medium text-emerald-800">
          {successMessage}
        </div>
      ) : null}
      {errorMessage ? (
        <div className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm font-medium text-rose-800">
          {errorMessage}
        </div>
      ) : null}
    </div>
  );
}

export function EmptyState({ title, body }: { title: string; body: string }) {
  return (
    <Card className="border-dashed text-center">
      <h2 className="text-base font-semibold text-slate-950">{title}</h2>
      <p className="mt-2 text-sm leading-6 text-slate-600">{body}</p>
    </Card>
  );
}

export function ReadOnlyNotice() {
  return (
    <div className="rounded-lg border border-slate-200 bg-slate-100 p-3 text-sm leading-6 text-slate-600">
      当前账号为只读权限，本页写操作已隐藏。
    </div>
  );
}

export function formatDate(value: Date | string | null | undefined) {
  if (!value) return "未填写";
  if (typeof value === "string") return value.slice(0, 10);
  return value.toISOString().slice(0, 10);
}

export function formatDateTime(value: Date | string | null | undefined) {
  if (!value) return "未填写";
  const date = typeof value === "string" ? new Date(value) : value;
  return new Intl.DateTimeFormat("zh-CN", {
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

function firstParam(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}
