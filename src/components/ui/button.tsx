import Link from "next/link";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/components/ui/utils";

const buttonVariants = cva(
  "inline-flex shrink-0 items-center justify-center font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50",
  {
    variants: {
      tone: {
        primary: "bg-zinc-950 text-white shadow-sm hover:bg-zinc-800 focus-visible:ring-zinc-400",
        secondary:
          "border border-zinc-200 bg-white text-zinc-900 shadow-sm hover:bg-zinc-50 focus-visible:ring-zinc-300",
        ghost: "bg-transparent text-zinc-700 hover:bg-zinc-100 focus-visible:ring-zinc-300",
        danger: "bg-red-600 text-white shadow-sm hover:bg-red-500 focus-visible:ring-red-300",
      },
      size: {
        sm: "h-9 gap-1.5 rounded-xl px-3 text-sm",
        md: "h-11 gap-2 rounded-2xl px-4 text-sm",
        lg: "h-12 gap-2.5 rounded-2xl px-5 text-base",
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
