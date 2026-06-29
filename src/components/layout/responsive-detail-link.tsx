"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";

export function ResponsiveDetailLink({
  href,
  panelHref,
  className,
  children,
}: {
  href: string;
  panelHref: string;
  className?: string;
  children: React.ReactNode;
}) {
  const router = useRouter();

  return (
    <Link
      href={href}
      className={className}
      onClick={(event) => {
        if (!window.matchMedia("(min-width: 1024px)").matches) return;
        event.preventDefault();
        router.push(panelHref, { scroll: false });
      }}
    >
      {children}
    </Link>
  );
}
