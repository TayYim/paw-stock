import Link from "next/link";

import { cn } from "@/components/ui/utils";

type ButtonTone = "primary" | "secondary" | "ghost" | "danger";

const toneClasses: Record<ButtonTone, string> = {
  primary: "bg-zinc-950 text-white shadow-sm hover:bg-zinc-800 focus-visible:ring-zinc-400",
  secondary:
    "border border-zinc-200 bg-white text-zinc-900 shadow-sm hover:bg-zinc-50 focus-visible:ring-zinc-300",
  ghost: "bg-transparent text-zinc-700 hover:bg-zinc-100 focus-visible:ring-zinc-300",
  danger: "bg-red-600 text-white shadow-sm hover:bg-red-500 focus-visible:ring-red-300",
};

const sizeClasses = {
  sm: "h-9 gap-1.5 rounded-xl px-3 text-sm",
  md: "h-11 gap-2 rounded-2xl px-4 text-sm",
  lg: "h-12 gap-2.5 rounded-2xl px-5 text-base",
};

type SharedButtonProps = {
  tone?: ButtonTone;
  size?: keyof typeof sizeClasses;
  fullWidth?: boolean;
  className?: string;
  children: React.ReactNode;
};

export function Button({
  tone = "primary",
  size = "md",
  fullWidth,
  className,
  children,
  ...props
}: SharedButtonProps & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      className={cn(
        "inline-flex shrink-0 items-center justify-center font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50",
        toneClasses[tone],
        sizeClasses[size],
        fullWidth && "w-full",
        className,
      )}
      {...props}
    >
      {children}
    </button>
  );
}

export function ButtonLink({
  href,
  tone = "primary",
  size = "md",
  fullWidth,
  className,
  children,
}: SharedButtonProps & { href: string }) {
  return (
    <Link
      href={href}
      className={cn(
        "inline-flex shrink-0 items-center justify-center font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2",
        toneClasses[tone],
        sizeClasses[size],
        fullWidth && "w-full",
        className,
      )}
    >
      {children}
    </Link>
  );
}
