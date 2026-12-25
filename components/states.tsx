import { cn } from "cn";
import {
  CircleAlert,
  Inbox,
  KeyRound,
  Lock,
  type LucideIcon,
  MapPinOff,
  Users,
  WifiOff,
} from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { Button, buttonVariants } from "@/components/ui/button";
import { ApiError, ConnectionError } from "@/lib/errors";

// The states that every screen shares. The seventh, for what cannot be undone, is ConfirmAction.

interface StateProps {
  icon: LucideIcon;
  title: string;
  // "h1" when the state takes the whole screen, and there is no other title.
  heading?: "h1" | "h2";
  // "alert" makes a screen reader say it as soon as it appears.
  role?: "alert";
  action?: ReactNode;
  children?: ReactNode;
}

function State({ icon: Icon, title, heading: Heading = "h2", role, action, children }: StateProps) {
  return (
    <div
      role={role}
      className="flex flex-col items-center gap-3 rounded-lg border border-dashed p-6 text-center"
    >
      <Icon aria-hidden className="size-6 text-muted-foreground" />
      <Heading className="font-medium">{title}</Heading>
      {children && (
        <div className="flex max-w-prose flex-col gap-2 text-muted-foreground text-sm">
          {children}
        </div>
      )}
      {action && <div className="flex flex-wrap justify-center gap-2">{action}</div>}
    </div>
  );
}

const homeLink = (
  <Link href="/" className={cn(buttonVariants({ variant: "outline" }))}>
    Ir al resumen
  </Link>
);

// One sentence and one action, like "Creá tu primer proyecto". Who cannot do it only sees the
// sentence.
export function EmptyState({ title, action }: Pick<StateProps, "title" | "action">) {
  return <State icon={Inbox} title={title} action={action} />;
}

// Inside go the Skeleton of each thing that is about to appear, with its same size: that way nothing
// moves when it does.
export function LoadingState({ children }: { children: ReactNode }) {
  return (
    <div role="status">
      <span className="sr-only">Cargando…</span>
      <div aria-hidden>{children}</div>
    </div>
  );
}

const tryLater = "Probá de nuevo en unos minutos.";

function describe(error: unknown) {
  if (error instanceof ConnectionError) {
    return {
      icon: WifiOff,
      title: "No hay conexión con la plataforma",
      next: "Revisá tu conexión a internet y probá de nuevo.",
    };
  }
  if (error instanceof ApiError) {
    return {
      icon: CircleAlert,
      title: error.message,
      next: error.status < 500 ? "Revisá los datos y probá de nuevo." : tryLater,
      code: error.requestId,
    };
  }
  // When a page fails in the server, Next.js only sends this code. The rest stays in its logs.
  const digest = error instanceof Error && "digest" in error ? String(error.digest) : undefined;
  return {
    icon: CircleAlert,
    title: "Algo salió mal",
    next: tryLater,
    code: digest,
  };
}

interface ErrorStateProps extends Pick<StateProps, "heading"> {
  error: unknown;
  retry?: () => void;
}

// Goes next to the form that failed, never instead of it: what was written has to stay there.
export function ErrorState({ error, retry, heading }: ErrorStateProps) {
  const { icon, title, next, code } = describe(error);

  return (
    <State
      icon={icon}
      title={title}
      heading={heading}
      role="alert"
      action={retry && <Button onClick={retry}>Reintentar</Button>}
    >
      <p>{next}</p>
      {code && (
        <p>
          Si sigue igual, pasale este código a quien administra la plataforma:{" "}
          <code className="select-all text-foreground">{code}</code>
        </p>
      )}
    </State>
  );
}

// For who arrives with a link. What a person cannot do is not shown to them anywhere else.
export function NoPermissionState({ heading }: Pick<StateProps, "heading">) {
  return (
    <State
      icon={Lock}
      title="No tenés permiso para ver esta pantalla"
      heading={heading}
      action={homeLink}
    >
      <p>Si lo necesitás, pedíselo a quien administra los usuarios.</p>
    </State>
  );
}

// The action takes to the sign in and, after it, back to this same screen.
export function SessionExpiredState({ action, heading }: Pick<StateProps, "action" | "heading">) {
  return (
    <State icon={KeyRound} title="Tu sesión venció" heading={heading} role="alert" action={action}>
      <p>Ingresá de nuevo y seguís en esta misma pantalla.</p>
    </State>
  );
}

interface ChangedByOtherStateProps {
  // Only what is different. "current" is what it says now, and "mine" what this person wrote.
  changes: { field: string; current: string; mine: string }[];
  reapply: () => void;
  discard: () => void;
}

export function ChangedByOtherState({ changes, reapply, discard }: ChangedByOtherStateProps) {
  return (
    <State
      icon={Users}
      title="Otra persona lo cambió mientras lo editabas"
      role="alert"
      action={
        <>
          <Button onClick={reapply}>Volver a aplicar lo mío</Button>
          <Button variant="outline" onClick={discard}>
            Dejarlo como está ahora
          </Button>
        </>
      }
    >
      <p>Todavía no se guardó nada de lo que escribiste.</p>
      <table className="text-left text-foreground">
        <thead className="text-muted-foreground">
          <tr>
            <th className="p-2 font-medium">Dato</th>
            <th className="p-2 font-medium">Ahora dice</th>
            <th className="p-2 font-medium">Vos escribiste</th>
          </tr>
        </thead>
        <tbody>
          {changes.map(({ field, current, mine }) => (
            <tr key={field} className="border-t">
              <th className="p-2 font-medium">{field}</th>
              <td className="p-2">{current}</td>
              <td className="p-2">{mine}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </State>
  );
}

export function NotFoundState() {
  return (
    <State icon={MapPinOff} title="Esta dirección no existe" heading="h1" action={homeLink}>
      <p>Puede estar mal escrita, o puede que lo que buscás ya no esté.</p>
    </State>
  );
}
