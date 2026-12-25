"use client";

import { type ReactNode, useState, useTransition } from "react";
import { ErrorState } from "@/components/states";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";

interface ConfirmActionProps {
  // What the button says, like "Purgar". It is also the one that confirms.
  label: string;
  // The question: "¿Purgar foto.webp?".
  title: string;
  // What is going to happen, and that it cannot be undone.
  children: ReactNode;
  // If it fails, the window stays open and says why.
  action: () => Promise<void>;
}

// The button of an action that cannot be undone. It asks first.
export function ConfirmAction({ label, title, children, action }: ConfirmActionProps) {
  const [open, setOpen] = useState(false);
  const [failure, setFailure] = useState<{ error: unknown }>();
  const [pending, startTransition] = useTransition();

  const confirm = () =>
    startTransition(async () => {
      setFailure(undefined);
      try {
        await action();
        setOpen(false);
      } catch (error) {
        setFailure({ error });
      }
    });

  const changeOpen = (next: boolean) => {
    // It was already sent: closing the window would not stop it.
    if (pending) return;
    setFailure(undefined);
    setOpen(next);
  };

  return (
    <AlertDialog open={open} onOpenChange={changeOpen}>
      <AlertDialogTrigger render={<Button variant="destructive" />}>{label}</AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{children}</AlertDialogDescription>
        </AlertDialogHeader>
        {failure && <ErrorState error={failure.error} />}
        <AlertDialogFooter>
          {/* The first one gets the focus: pressing Enter by mistake does nothing. */}
          <AlertDialogCancel disabled={pending}>Cancelar</AlertDialogCancel>
          <Button variant="destructive" disabled={pending} focusableWhenDisabled onClick={confirm}>
            {pending ? "Un momento…" : label}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
