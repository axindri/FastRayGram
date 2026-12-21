import { Field, FieldLabel } from "@/components/ui/field";
import { Copy } from "lucide-react";
import { useId, useRef } from "react";

import { InputGroup, InputGroupInput, InputGroupAddon, InputGroupButton } from "@/components/ui/input-group";
import { useCopyToClipboard } from "@/hooks/useCopyToClipboard";

type CopyableInputProps = {
  value: string;
  label?: string;
  buttonVariant?: "text" | "icon";
};

export function CopyableInput({ value, label, buttonVariant = "text" }: CopyableInputProps) {
  const copy = useCopyToClipboard();
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement>(null);

  const onCopy = () => copy(value, inputRef.current);

  const copyButton =
    buttonVariant === "icon" ? (
      <InputGroupButton size="icon-xs" aria-label="Скопировать" onClick={onCopy}>
        <Copy />
      </InputGroupButton>
    ) : (
      <InputGroupButton onClick={onCopy}>
        Скопировать
      </InputGroupButton>
    );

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
      <InputGroupAddon align="inline-end">{copyButton}</InputGroupAddon>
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
