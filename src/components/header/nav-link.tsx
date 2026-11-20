"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

type NavLinkProps = {
  href: string;
  className?: string;
  children: ReactNode;
};

/**
 * A link of the navigation that knows when it leads to the page on show. It then says so with
 * `aria-current`, and its look follows that: `aria-[current=page]:…`.
 */
export function NavLink({ href, className, children }: NavLinkProps) {
  const current = usePathname() === href;

  return (
    <Link href={href} aria-current={current ? "page" : undefined} className={className}>
      {children}
    </Link>
  );
}
