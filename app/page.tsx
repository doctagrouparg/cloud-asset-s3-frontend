import { Badge } from "@/components/ui/badge";
import { getEnv } from "@/config/env";

export default async function HomePage() {
  const { APP_ENV, MEDIA_URL } = await getEnv();

  return (
    <main className="mx-auto flex min-h-svh max-w-md flex-col justify-center gap-6 p-6">
      <h1 className="font-semibold text-2xl">cloud-asset-s3</h1>
      <dl className="grid grid-cols-[auto_1fr] items-center gap-x-6 gap-y-3 text-sm">
        <dt className="text-muted-foreground">Entorno</dt>
        <dd>
          <Badge variant="secondary">{APP_ENV}</Badge>
        </dd>
        <dt className="text-muted-foreground">Archivos</dt>
        <dd className="break-all">{MEDIA_URL}</dd>
      </dl>
    </main>
  );
}
