import { cn } from "@/lib/utils";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { InputGroup, InputGroupAddon, InputGroupInput, InputGroupTextarea, InputGroupText } from "@/components/ui/input-group";

type CountedFieldProps = {
  id: string;
  label: string;
  value: string;
  maxLength: number;
  onChange: (value: string) => void;
  multiline?: boolean;
  disabled?: boolean;
};

export function CountedField({ id, label, value, maxLength, onChange, multiline = false, disabled = false }: CountedFieldProps) {
  const invalid = value.length > maxLength;
  return (
    <Field data-disabled={disabled} data-invalid={invalid}>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <InputGroup>
        {multiline ? (
          <InputGroupTextarea id={id} name={id} autoComplete="off" value={value} maxLength={maxLength} disabled={disabled} rows={4}
            aria-invalid={invalid} onChange={(event) => onChange(event.target.value)} />
        ) : (
          <InputGroupInput id={id} name={id} autoComplete="off" value={value} maxLength={maxLength} disabled={disabled}
            aria-invalid={invalid} onChange={(event) => onChange(event.target.value)} />
        )}
        <InputGroupAddon align={multiline ? "block-end" : "inline-end"} className={cn(multiline && "justify-end")}>
          <InputGroupText className="tabular-nums" aria-live="polite">{value.length} / {maxLength}</InputGroupText>
        </InputGroupAddon>
      </InputGroup>
      {invalid ? <FieldError>Не более {maxLength} символов.</FieldError> : null}
    </Field>
  );
}
