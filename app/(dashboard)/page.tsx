import type { Metadata } from "next";
import { Badge } from "@/components/ui/badge";
import { getEnv } from "@/config/env";

export const metadata: Metadata = { title: "Resumen" };

export default async function HomePage() {
  const { APP_ENV, MEDIA_URL } = await getEnv();

  return (
    <div className="flex flex-col gap-6">
      <h1 className="font-semibold text-2xl">Resumen</h1>
      <dl className="grid grid-cols-[auto_1fr] items-center gap-x-6 gap-y-3 text-sm">
        <dt className="text-muted-foreground">Entorno</dt>
        <dd>
          <Badge variant="secondary">{APP_ENV}</Badge>
        </dd>
        <dt className="text-muted-foreground">Archivos</dt>
        <dd>{MEDIA_URL}</dd>
      </dl>
    </div>
  );
}
