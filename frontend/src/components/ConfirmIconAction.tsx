import { ConfirmationContent } from "@/components/ConfirmationContent";
import { Spinner } from "@/components/ui/spinner";
import type { ReactNode } from "react";

import {
  AlertDialog,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

type ConfirmIconActionProps = {
  label: string;
  title: string;
  ariaLabel: string;
  icon: ReactNode;
  onConfirm: () => void;
  destructive?: boolean;
  disabled?: boolean;
  loading?: boolean;
};

export function ConfirmIconAction({
  label,
  title,
  ariaLabel,
  icon,
  onConfirm,
  destructive = false,
  disabled = false,
  loading = false,
}: ConfirmIconActionProps) {
  return (
    <AlertDialog>
      <Tooltip>
        <TooltipTrigger asChild>
          <AlertDialogTrigger asChild>
            <Button type="button" variant="outline" size="icon-sm" aria-label={ariaLabel} disabled={disabled || loading}>
              {loading ? <Spinner data-icon="inline-start" /> : icon}
            </Button>
          </AlertDialogTrigger>
        </TooltipTrigger>
        <TooltipContent side="top">{label}</TooltipContent>
      </Tooltip>
      <ConfirmationContent
        title={title}
        destructive={destructive}
        onConfirm={onConfirm}
      />
    </AlertDialog>
  );
}
