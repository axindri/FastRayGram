import { Field, FieldLabel } from "@/components/ui/field";
import { Copy } from "lucide-react";
import { useId, useRef } from "react";

import { InputGroup, InputGroupInput, InputGroupAddon, InputGroupButton } from "@/components/ui/input-group";
import { useCopyToClipboard } from "@/hooks/useCopyToClipboard";

type CopyableInputProps = {
  value: string;
  label?: string;
};

export function CopyableInput({ value, label }: CopyableInputProps) {
  const copy = useCopyToClipboard();
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement>(null);

  const onCopy = () => copy(value, inputRef.current);

  const input = (
    <InputGroup>
      <InputGroupInput
        id={inputId}
        aria-label={label || "Ссылка"}
        ref={inputRef}
        value={value}
        readOnly
        onFocus={(event) => event.currentTarget.select()}
      />
      <InputGroupAddon align="inline-end">
        <InputGroupButton size="icon-xs" aria-label="Скопировать" onClick={onCopy}>
          <Copy aria-hidden="true" />
        </InputGroupButton>
      </InputGroupAddon>
    </InputGroup>
  );

  if (!label) {
    return input;
  }

  return (
    <Field>
      <FieldLabel htmlFor={inputId}>{label}</FieldLabel>
      {input}
    </Field>
  );
}
