import Link from "next/link";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/components/ui/utils";

const buttonVariants = cva(
  "inline-flex shrink-0 items-center justify-center font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50",
  {
    variants: {
      tone: {
        primary: "paw-button-primary hover:brightness-105 focus-visible:ring-[var(--paw-primary)]",
        secondary:
          "border border-[var(--paw-border)] bg-[var(--paw-card)] text-[var(--paw-ink)] shadow-sm hover:bg-[var(--paw-canvas)] focus-visible:ring-[var(--paw-primary)]",
        ghost: "bg-transparent text-[var(--paw-muted)] hover:bg-[var(--paw-tint)] hover:text-[var(--paw-primary-deep)] focus-visible:ring-[var(--paw-primary)]",
        danger: "bg-red-600 text-white shadow-sm hover:bg-red-500 focus-visible:ring-red-300",
      },
      size: {
        sm: "h-9 gap-1.5 rounded-[14px] px-3 text-sm",
        md: "h-11 gap-2 rounded-[var(--paw-button-radius)] px-4 text-sm",
        lg: "h-12 gap-2.5 rounded-[var(--paw-button-radius)] px-5 text-base",
      },
      fullWidth: {
        true: "w-full",
      },
    },
    defaultVariants: {
      tone: "primary",
      size: "md",
    },
  },
);

type SharedButtonProps = {
  className?: string;
  children: React.ReactNode;
} & VariantProps<typeof buttonVariants>;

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
      data-slot="button"
      className={cn(buttonVariants({ tone, size, fullWidth }), className)}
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
      data-slot="button"
      className={cn(buttonVariants({ tone, size, fullWidth }), className)}
    >
      {children}
    </Link>
  );
}
