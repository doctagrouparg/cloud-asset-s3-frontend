"use client";

import { ErrorState } from "@/components/states";

// When a screen fails. The menu is still there.
export default function ScreenError({ error, retry }: { error: unknown; retry: () => void }) {
  return <ErrorState error={error} retry={retry} heading="h1" />;
}
