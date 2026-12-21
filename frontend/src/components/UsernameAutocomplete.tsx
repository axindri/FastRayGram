import { useEffect, useState, type KeyboardEvent, type ReactNode } from "react";

import { fetchUsers, type UserListFilters } from "@/api";
import { Combobox, ComboboxContent, ComboboxEmpty, ComboboxGroup, ComboboxInput, ComboboxItem, ComboboxList } from "@/components/ui/combobox";
import { Spinner } from "@/components/ui/spinner";
import { ROLE_LABELS, USERNAME_MAX_LENGTH, type UserSearchField } from "@/constants";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import { cn } from "@/lib/utils";
import type { AdminUser, UserRole } from "@/types";

type UsernameAutocompleteProps = {
  id: string;
  value: string;
  onChange: (value: string) => void;
  onSelect?: (value: string) => void;
  field?: UserSearchField;
  role?: UserRole;
  showRole?: boolean;
  placeholder?: string;
  maxLength?: number;
  className?: string;
  addon?: ReactNode;
  onKeyDown?: (event: KeyboardEvent<HTMLInputElement>) => void;
  invalid?: boolean;
};

function buildSearchFilters(field: UserSearchField, query: string, role?: UserRole): UserListFilters | null {
  if (!query) return null;
  if (field === "id") {
    const id = Number(query);
    return Number.isSafeInteger(id) && id > 0 ? { user_id: id, role } : null;
  }
  return { search: query, role };
}

export function UsernameAutocomplete({
  id, value, onChange, onSelect, field = "username", role, showRole = false,
  placeholder = "Имя пользователя…", maxLength = field === "username" ? USERNAME_MAX_LENGTH : undefined,
  className, addon, onKeyDown, invalid = false,
}: UsernameAutocompleteProps) {
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState<AdminUser | null>(null);
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const [highlighted, setHighlighted] = useState<AdminUser | undefined>();
  const query = useDebouncedValue(value.trim(), 300);
  const waiting = query !== value.trim();
  const toLabel = (user: AdminUser) => field === "id" ? String(user.id) : user.username;

  useEffect(() => {
    const filters = buildSearchFilters(field, query, role);
    if (!open || !filters || waiting) {
      setUsers([]);
      setLoading(false);
      setFailed(false);
      return;
    }
    let cancelled = false;
    setLoading(true);
    setFailed(false);
    setUsers([]);
    void fetchUsers(1, 10, filters)
      .then((result) => { if (!cancelled) setUsers(result.items); })
      .catch(() => { if (!cancelled) setFailed(true); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [open, field, role, query, waiting]);

  return (
    <div className="min-w-0 flex-1">
      <Combobox<AdminUser>
        items={waiting ? [] : users}
        filter={null}
        inputValue={value}
        value={selected && toLabel(selected) === value ? selected : null}
        itemToStringLabel={toLabel}
        itemToStringValue={(user) => String(user.id)}
        isItemEqualToValue={(first, second) => first.id === second.id}
        open={open}
        onOpenChange={(next) => { setOpen(next); if (!next) setHighlighted(undefined); }}
        onItemHighlighted={setHighlighted}
        onInputValueChange={(next, details) => {
          if (details.reason === "input-change" || details.reason === "input-clear" || details.reason === "clear-press") {
            setSelected(null);
            onChange(next);
          }
        }}
        onValueChange={(user) => {
          if (!user) return;
          setSelected(user);
          const next = toLabel(user);
          onChange(next);
          onSelect?.(next);
          setOpen(false);
        }}
      >
        <ComboboxInput
          id={id}
          name={id}
          autoComplete="off"
          spellCheck={false}
          aria-label={placeholder}
          aria-invalid={invalid}
          placeholder={placeholder}
          maxLength={maxLength}
          inputMode={field === "id" ? "numeric" : undefined}
          className={cn("w-full", className)}
          showTrigger={false}
          onKeyDown={(event) => {
            if (event.key === "Enter" && open && highlighted) return;
            onKeyDown?.(event);
          }}
        >
          {addon}
        </ComboboxInput>
        <ComboboxContent>
          {(loading || waiting) ? (
            <div className="flex items-center gap-2 p-3 text-sm text-muted-foreground" role="status">
              <Spinner /> Поиск…
            </div>
          ) : (
            <ComboboxEmpty>{failed ? "Не удалось загрузить пользователей" : query ? "Пользователи не найдены" : "Введите имя или ID"}</ComboboxEmpty>
          )}
          <ComboboxList>
            <ComboboxGroup>
              {(waiting || loading ? [] : users).map((user) => (
                <ComboboxItem key={user.id} value={user}>
                  <span className="min-w-0 flex-1 truncate">{user.username}</span>
                  <span className="shrink-0 text-xs text-muted-foreground">
                    ID {user.id}{showRole ? ` · ${ROLE_LABELS[user.role]}` : ""}
                  </span>
                </ComboboxItem>
              ))}
            </ComboboxGroup>
          </ComboboxList>
        </ComboboxContent>
      </Combobox>
    </div>
  );
}
