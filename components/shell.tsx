import Link from "next/link";
import type { ReactNode } from "react";
import { Menu } from "@/components/menu";

interface ShellProps {
  // Always in sight: it says in which project the person is working.
  projectSelector?: ReactNode;
  children: ReactNode;
}

// What surrounds every screen, except the sign in.
export function Shell({ projectSelector, children }: ShellProps) {
  return (
    <div className="flex min-h-svh flex-col">
      <a
        href="#contenido"
        className="sr-only z-10 rounded-md bg-background px-3 py-1.5 text-sm focus:not-sr-only focus:absolute focus:top-3 focus:left-3"
      >
        Saltar al contenido
      </a>
      <header className="flex flex-wrap items-center gap-x-6 gap-y-2 border-b px-4 py-3">
        <Link href="/" className="font-semibold">
          cloud-asset-s3
        </Link>
        {projectSelector}
      </header>
      <div className="flex flex-1 flex-col md:flex-row">
        <div className="border-b p-2 md:w-56 md:border-r md:border-b-0">
          <Menu />
        </div>
        {/* Without min-w-0, a wide table would make the whole page wider. */}
        <main id="contenido" tabIndex={-1} className="min-w-0 flex-1 p-4 md:p-6">
          {children}
        </main>
      </div>
    </div>
  );
}
