"use client";

import type { Route } from "next";
import Link from "next/link";
import { usePathname } from "next/navigation";

// Each section is added here with its first screen. If its address does not exist, it does not
// compile.
const sections: { href: Route; label: string }[] = [{ href: "/", label: "Resumen" }];

export function Menu() {
  const path = usePathname();

  return (
    <nav aria-label="Secciones">
      <ul className="flex flex-wrap gap-1 md:flex-col">
        {sections.map(({ href, label }) => (
          <li key={href}>
            <Link
              href={href}
              aria-current={path === href || path?.startsWith(`${href}/`) ? "page" : undefined}
              className="block rounded-md px-3 py-1.5 text-sm hover:bg-muted aria-[current]:bg-muted aria-[current]:font-medium"
            >
              {label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
