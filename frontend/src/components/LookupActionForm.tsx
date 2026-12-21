import { ConfirmationContent } from "@/components/ConfirmationContent";
import { Spinner } from "@/components/ui/spinner";
import type { ReactNode } from "react";

import {
  AlertDialog,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { ButtonGroup } from "@/components/ui/button-group";
import { Field, FieldLabel } from "@/components/ui/field";

type LookupActionFormProps = {
  label: string;
  name: string;
  input: ReactNode;
  loading: boolean;
  onGet: () => void;
  onDelete?: () => void;
  deleteConfirmTitle?: string;
  result?: ReactNode;
};

export function LookupActionForm({
  label,
  name,
  input,
  loading,
  onGet,
  onDelete,
  deleteConfirmTitle,
  result,
}: LookupActionFormProps) {
  return (
    <Field>
      <FieldLabel htmlFor={name}>{label}</FieldLabel>
      <ButtonGroup className="w-full">
        {input}
        <Button type="button" variant="outline" disabled={loading} onClick={onGet}>
          {loading ? <Spinner data-icon="inline-start" /> : null}
          Получить
        </Button>
        {onDelete ? (
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button type="button" variant="destructive" disabled={loading}>
                {loading ? <Spinner data-icon="inline-start" /> : null}
                Удалить
              </Button>
            </AlertDialogTrigger>
            <ConfirmationContent
              title={deleteConfirmTitle ?? "Удалить?"}
              destructive
              onConfirm={onDelete}
            />
          </AlertDialog>
        ) : null}
      </ButtonGroup>
      {result}
    </Field>
  );
}
