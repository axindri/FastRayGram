import type { ComponentProps, ReactNode } from "react";

import {
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

type ConfirmationContentProps = {
  title: ReactNode;
  description?: ReactNode;
  onConfirm: ComponentProps<typeof AlertDialogAction>["onClick"];
  destructive?: boolean;
  disabled?: boolean;
  confirmLabel?: string;
  cancelLabel?: string;
};

export function ConfirmationContent({
  title,
  description,
  onConfirm,
  destructive = false,
  disabled = false,
  confirmLabel = "Да",
  cancelLabel = "Нет",
}: ConfirmationContentProps) {
  return (
    <AlertDialogContent>
      <AlertDialogHeader>
        <AlertDialogTitle>{title}</AlertDialogTitle>
        {description ? <AlertDialogDescription>{description}</AlertDialogDescription> : null}
      </AlertDialogHeader>
      <AlertDialogFooter>
        <AlertDialogCancel disabled={disabled}>{cancelLabel}</AlertDialogCancel>
        <AlertDialogAction variant={destructive ? "destructive" : "default"} disabled={disabled} onClick={onConfirm}>
          {confirmLabel}
        </AlertDialogAction>
      </AlertDialogFooter>
    </AlertDialogContent>
  );
}
