"use client";

import { ErrorState } from "@/components/states";
import "./globals.css";

// When what surrounds the screens fails. It replaces the whole page, so it brings its own <html>.
export default function GlobalError({ error, retry }: { error: unknown; retry: () => void }) {
  return (
    <html lang="es">
      <body className="p-6">
        <title>cloud-asset-s3</title>
        <main>
          <ErrorState error={error} retry={retry} heading="h1" />
        </main>
      </body>
    </html>
  );
}
