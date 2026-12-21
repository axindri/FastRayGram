import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from "@/components/ui/input-group";
import { Spinner } from "@/components/ui/spinner";
import { RefreshCw, Search, X } from "lucide-react";
import type { ReactNode } from "react";


type SearchInputGroupProps = {
  value: string;
  onChange: (value: string) => void;
  onSearch: () => void;
  onRefresh: () => void;
  loading?: boolean;
  placeholder?: string;
  maxLength?: number;
  inputMode?: "text" | "numeric";
  leading?: ReactNode;
  input?: (addon: ReactNode) => ReactNode;
};

export function SearchInputGroup({
  value,
  onChange,
  onSearch,
  onRefresh,
  loading = false,
  placeholder = "Поиск…",
  maxLength,
  inputMode = "text",
  leading,
  input,
}: SearchInputGroupProps) {
  const actions = (
    <InputGroupAddon align="inline-end" className="py-0">
      {value ? <InputGroupButton size="icon-sm" aria-label="Очистить поиск" onClick={() => onChange("")}><X aria-hidden /></InputGroupButton> : null}
      <InputGroupButton size="icon-sm" aria-label="Обновить" disabled={loading} onClick={onRefresh}>
        {loading ? <Spinner /> : <RefreshCw />}
      </InputGroupButton>
      <InputGroupButton size="icon-sm" aria-label="Поиск" onClick={onSearch}>
        <Search />
      </InputGroupButton>
    </InputGroupAddon>
  );

  return (
    <div className="flex w-full flex-col gap-2 sm:flex-row">
      {leading}
      {input ? input(actions) : (
        <InputGroup className="min-w-0 flex-1">
          <InputGroupInput
            value={value}
            name="search"
            autoComplete="off"
            spellCheck={false}
            inputMode={inputMode}
            placeholder={placeholder}
            aria-label={placeholder}
            maxLength={maxLength}
            onChange={(event) => onChange(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") onSearch();
            }}
          />
          {actions}
        </InputGroup>
      )}
    </div>
  );
}
