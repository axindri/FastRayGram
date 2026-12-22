import { useEffect, useState, type KeyboardEvent, type ReactNode } from "react";

import { Combobox, ComboboxContent, ComboboxEmpty, ComboboxGroup, ComboboxInput, ComboboxItem, ComboboxLabel, ComboboxList, ComboboxSeparator } from "@/components/ui/combobox";
import { Spinner } from "@/components/ui/spinner";
import { USERNAME_MAX_LENGTH } from "@/constants";
import { fetchInvoices } from "@/features/billing/api";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import type { AdminInvoice } from "@/types";

type Match = "invoiceId" | "id" | "username";
type InvoiceOption = { invoice: AdminInvoice; match: Match };

type InvoiceAutocompleteProps = {
  value: string;
  onChange: (value: string) => void;
  onSelect: (option: InvoiceOption) => void;
  onKeyDown: (event: KeyboardEvent<HTMLInputElement>) => void;
  addon: ReactNode;
};

export function InvoiceAutocomplete({ value, onChange, onSelect, onKeyDown, addon }: InvoiceAutocompleteProps) {
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState<InvoiceOption | null>(null);
  const [numberMatches, setNumberMatches] = useState<AdminInvoice[]>([]);
  const [idMatches, setIdMatches] = useState<AdminInvoice[]>([]);
  const [nameMatches, setNameMatches] = useState<AdminInvoice[]>([]);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const [highlighted, setHighlighted] = useState<InvoiceOption | undefined>();
  const query = useDebouncedValue(value.trim(), 300);
  const waiting = query !== value.trim();

  useEffect(() => {
    setNumberMatches([]);
    setIdMatches([]);
    setNameMatches([]);
    setFailed(false);
    if (!open || waiting || !query) {
      setLoading(false);
      return;
    }

    let cancelled = false;
    const numeric = /^\d+$/.test(query) ? Number(query) : null;
    const exactId = numeric !== null && Number.isSafeInteger(numeric) && numeric > 0 && numeric <= 2_147_483_647 ? numeric : null;
    setLoading(true);
    void Promise.all([
      exactId === null ? Promise.resolve(null) : fetchInvoices(1, 10, { invoiceId: exactId }),
      exactId === null ? Promise.resolve(null) : fetchInvoices(1, 1, { id: exactId }),
      fetchInvoices(1, 10, { username: query }),
    ]).then(([numberResult, idResult, nameResult]) => {
      if (cancelled) return;
      setNumberMatches(numberResult?.items ?? []);
      setIdMatches(idResult?.items ?? []);
      setNameMatches(nameResult.items);
    }).catch(() => {
      if (!cancelled) setFailed(true);
    }).finally(() => {
      if (!cancelled) setLoading(false);
    });
    return () => { cancelled = true; };
  }, [open, query, waiting]);

  const numberOptions = waiting ? [] : numberMatches.map((invoice): InvoiceOption => ({ invoice, match: "invoiceId" }));
  const idOptions = waiting ? [] : idMatches.map((invoice): InvoiceOption => ({ invoice, match: "id" }));
  const nameOptions = waiting ? [] : nameMatches.map((invoice): InvoiceOption => ({ invoice, match: "username" }));
  const options = [...numberOptions, ...idOptions, ...nameOptions];
  const renderOption = (option: InvoiceOption) => (
    <ComboboxItem key={`${option.match}-${option.invoice.id}`} value={option}>
      <span className="min-w-0 flex-1 truncate">Счёт #{option.invoice.invoice_id}</span>
      <span className="shrink-0 text-xs text-muted-foreground">{option.invoice.username || `Пользователь ${option.invoice.user_id}`} · ID {option.invoice.id}</span>
    </ComboboxItem>
  );

  return (
    <div className="min-w-0 flex-1">
      <Combobox<InvoiceOption>
        items={options}
        filter={null}
        inputValue={value}
        value={selected && (selected.match === "username" ? selected.invoice.username : String(selected.match === "id" ? selected.invoice.id : selected.invoice.invoice_id)) === value ? selected : null}
        itemToStringLabel={(option) => option.match === "username" ? option.invoice.username ?? "" : String(option.match === "id" ? option.invoice.id : option.invoice.invoice_id)}
        itemToStringValue={(option) => `${option.match}-${option.invoice.id}`}
        isItemEqualToValue={(first, second) => first.match === second.match && first.invoice.id === second.invoice.id}
        open={open}
        onOpenChange={(next) => { setOpen(next); if (!next) setHighlighted(undefined); }}
        onItemHighlighted={setHighlighted}
        onInputValueChange={(next, details) => {
          if (details.reason === "input-change" || details.reason === "input-clear" || details.reason === "clear-press") {
            setSelected(null);
            onChange(next);
          }
        }}
        onValueChange={(option) => {
          if (!option) return;
          setSelected(option);
          onChange(option.match === "username" ? option.invoice.username ?? "" : String(option.match === "id" ? option.invoice.id : option.invoice.invoice_id));
          onSelect(option);
          setOpen(false);
        }}
      >
        <ComboboxInput
          id="invoice-search"
          name="invoice-search"
          autoComplete="off"
          spellCheck={false}
          aria-label="Номер счёта, ID или имя пользователя"
          placeholder="Номер счёта, ID или имя пользователя…"
          maxLength={USERNAME_MAX_LENGTH}
          className="w-full"
          onKeyDown={(event) => {
            if (event.key === "Enter" && open && highlighted) return;
            onKeyDown(event);
          }}
        >
          {addon}
        </ComboboxInput>
        <ComboboxContent>
          {loading || waiting ? (
            <div className="flex items-center gap-2 p-3 text-sm text-muted-foreground" role="status"><Spinner /> Поиск…</div>
          ) : <ComboboxEmpty>{failed ? "Не удалось загрузить счета" : query ? "Счета не найдены" : "Введите номер счёта, ID или имя"}</ComboboxEmpty>}
          <ComboboxList>
            {numberOptions.length > 0 ? <ComboboxGroup><ComboboxLabel>Совпадение по номеру счёта</ComboboxLabel>{numberOptions.map(renderOption)}</ComboboxGroup> : null}
            {numberOptions.length > 0 && (idOptions.length > 0 || nameOptions.length > 0) ? <ComboboxSeparator /> : null}
            {idOptions.length > 0 ? <ComboboxGroup><ComboboxLabel>Совпадение по ID счёта</ComboboxLabel>{idOptions.map(renderOption)}</ComboboxGroup> : null}
            {idOptions.length > 0 && nameOptions.length > 0 ? <ComboboxSeparator /> : null}
            {nameOptions.length > 0 ? <ComboboxGroup><ComboboxLabel>Совпадения по имени пользователя</ComboboxLabel>{nameOptions.map(renderOption)}</ComboboxGroup> : null}
          </ComboboxList>
        </ComboboxContent>
      </Combobox>
    </div>
  );
}
