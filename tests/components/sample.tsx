import { type FormEvent, useState } from "react";
import { ConfirmAction } from "@/components/confirm-action";
import { Shell } from "@/components/shell";
import {
  ChangedByOtherState,
  EmptyState,
  ErrorState,
  LoadingState,
  NoPermissionState,
  SessionExpiredState,
} from "@/components/states";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { formatDate } from "@/lib/dates";
import { ApiError } from "@/lib/errors";

// A screen with everything that the rest of them share. It is only for the tests: nobody publishes it.

interface SampleProps {
  // The name of a file, which can be anything.
  name?: string;
  loading?: boolean;
  save?: (name: string) => Promise<void>;
  purge?: () => Promise<void>;
}

const nothing = async () => {};

function SampleForm({ save }: { save: (name: string) => Promise<void> }) {
  const [failure, setFailure] = useState<{ error: unknown }>();
  const [saved, setSaved] = useState(false);

  const send = async (form: HTMLFormElement) => {
    setFailure(undefined);
    try {
      await save(String(new FormData(form).get("name")));
      setSaved(true);
    } catch (error) {
      setFailure({ error });
    }
  };

  return (
    <form
      className="flex flex-col items-start gap-3"
      onSubmit={(event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        send(event.currentTarget);
      }}
    >
      <label className="flex flex-col gap-1 text-sm">
        Nombre de la carpeta
        <input name="name" className="rounded-md border px-2 py-1" />
      </label>
      <Button type="submit">Guardar</Button>
      {failure && <ErrorState error={failure.error} />}
      {saved && <p role="status">Guardado</p>}
    </form>
  );
}

export function Sample({
  name = "foto.webp",
  loading = false,
  save = nothing,
  purge = nothing,
}: SampleProps) {
  return (
    <Shell projectSelector={<Button variant="outline">tienda-norte</Button>}>
      <div className="flex flex-col gap-6">
        <h1 className="font-semibold text-2xl">Muestra</h1>
        <section aria-label="Archivo" className="text-sm">
          {loading ? (
            <LoadingState>
              <Skeleton className="h-5 w-40" />
              <Skeleton className="h-5 w-32" />
            </LoadingState>
          ) : (
            <>
              <p>{name}</p>
              <p className="flex items-center gap-2">
                <Badge variant="destructive">Fallido</Badge>
                <span>{formatDate("2026-12-22T15:04:05Z")}</span>
              </p>
            </>
          )}
        </section>
        <EmptyState
          title="Todavía no hay proyectos"
          action={<Button>Creá tu primer proyecto</Button>}
        />
        <LoadingState>
          <Skeleton className="h-5 w-40" />
        </LoadingState>
        <ErrorState
          error={
            new ApiError("Error interno del servidor", 500, "INTERNAL_ERROR", {
              requestId: "7c9e6679-7425",
            })
          }
          retry={() => {}}
        />
        <NoPermissionState />
        <SessionExpiredState action={<Button>Ingresar</Button>} />
        <ChangedByOtherState
          changes={[{ field: "Nombre", current: name, mine: "tapa.webp" }]}
          reapply={() => {}}
          discard={() => {}}
        />
        <div>
          <ConfirmAction label="Purgar" title={`¿Purgar ${name}?`} action={purge}>
            Se borran el archivo y todas sus variantes. No se puede deshacer.
          </ConfirmAction>
        </div>
        <SampleForm save={save} />
      </div>
    </Shell>
  );
}
