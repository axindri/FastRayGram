import { useEffect, useState, type KeyboardEvent, type ReactNode } from "react";

import { fetchUsers } from "@/features/accounts/api";
import { Combobox, ComboboxContent, ComboboxEmpty, ComboboxGroup, ComboboxInput, ComboboxItem, ComboboxLabel, ComboboxList, ComboboxSeparator } from "@/components/ui/combobox";
import { Spinner } from "@/components/ui/spinner";
import { ROLE_LABELS, USERNAME_MAX_LENGTH } from "@/constants";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import type { UserSearchMatch } from "@/enums";
import { cn } from "@/lib/utils";
import type { AdminUser, UserRole } from "@/types";
import { parseUserId } from "@/utils/username";

type UsernameAutocompleteProps = {
  id: string;
  value: string;
  onChange: (value: string) => void;
  onSelect?: (user: AdminUser) => void;
  role?: UserRole;
  showRole?: boolean;
  placeholder?: string;
  maxLength?: number;
  className?: string;
  addon?: ReactNode;
  onKeyDown?: (event: KeyboardEvent<HTMLInputElement>) => void;
  invalid?: boolean;
  browseUsers?: boolean;
};

type UserOption = {
  user: AdminUser;
  match: UserSearchMatch;
};

export function UsernameAutocomplete({
  id, value, onChange, onSelect, role, showRole = false,
  placeholder = "Имя или ID пользователя…", maxLength = USERNAME_MAX_LENGTH,
  className, addon, onKeyDown, invalid = false, browseUsers = false,
}: UsernameAutocompleteProps) {
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState<UserOption | null>(null);
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [idUsers, setIdUsers] = useState<AdminUser[]>([]);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const [highlighted, setHighlighted] = useState<UserOption | undefined>();
  const selectionMatches = selected !== null && selected.user.username === value;
  const searchText = browseUsers && selectionMatches ? "" : value.trim();
  const query = useDebouncedValue(searchText, 300);
  const waiting = query !== searchText;

  useEffect(() => {
    setUsers([]);
    setIdUsers([]);
    setFailed(false);
    if (!open || waiting || (!query && !browseUsers)) {
      setLoading(false);
      return;
    }

    let cancelled = false;
    setLoading(true);
    const loadUsers = async () => {
      try {
        const limit = browseUsers ? 100 : 10;
        const filters = { search: query || undefined, role };
        const userId = parseUserId(query);
        const [firstPage, idResult] = await Promise.all([
          fetchUsers(1, limit, filters),
          userId === undefined ? Promise.resolve(null) : fetchUsers(1, 1, { user_id: userId, role }),
        ]);
        if (cancelled) return;
        setUsers(firstPage.items);
        setIdUsers(idResult?.items ?? []);
        let result = firstPage;
        while (browseUsers && !cancelled && result.page < result.pages) {
          const nextPage = result.page + 1;
          result = await fetchUsers(nextPage, limit, filters);
          if (cancelled || result.page !== nextPage) break;
          const nextItems = result.items;
          setUsers((previous) => [...previous, ...nextItems]);
        }
      } catch {
        if (!cancelled) setFailed(true);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    void loadUsers();
    return () => { cancelled = true; };
  }, [open, role, query, waiting, browseUsers]);

  const idOptions = waiting ? [] : idUsers.map((user): UserOption => ({ user, match: "id" }));
  const nameOptions = waiting ? [] : users.map((user): UserOption => ({ user, match: "username" }));
  const renderOption = (option: UserOption) => (
    <ComboboxItem key={`${option.match}-${option.user.id}`} value={option}>
      <span className="min-w-0 flex-1 truncate">{option.user.username}</span>
      <span className="shrink-0 text-xs text-muted-foreground">
        ID {option.user.id}{showRole ? ` · ${ROLE_LABELS[option.user.role]}` : ""}
      </span>
    </ComboboxItem>
  );

  return (
    <div className="min-w-0 flex-1">
      <Combobox<UserOption>
        items={[...idOptions, ...nameOptions]}
        filter={null}
        inputValue={value}
        value={selectionMatches ? selected : null}
        itemToStringLabel={(option) => option.user.username}
        itemToStringValue={(option) => `${option.match}-${option.user.id}`}
        isItemEqualToValue={(first, second) => first.match === second.match && first.user.id === second.user.id}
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
          onChange(option.user.username);
          onSelect?.(option.user);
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
          className={cn("w-full", className)}
          showTrigger={browseUsers}
          showClear={browseUsers}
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
              <Spinner /> {query ? "Поиск…" : "Загрузка пользователей…"}
            </div>
          ) : (
            <ComboboxEmpty>{failed ? "Не удалось загрузить пользователей" : query || browseUsers ? "Пользователи не найдены" : "Введите имя или ID"}</ComboboxEmpty>
          )}
          <ComboboxList>
            {idOptions.length > 0 ? (
              <ComboboxGroup>
                <ComboboxLabel>Совпадение по ID</ComboboxLabel>
                {idOptions.map(renderOption)}
              </ComboboxGroup>
            ) : null}
            {idOptions.length > 0 && nameOptions.length > 0 ? <ComboboxSeparator /> : null}
            {nameOptions.length > 0 ? (
              <ComboboxGroup>
                {query ? <ComboboxLabel>Совпадения по имени</ComboboxLabel> : null}
                {nameOptions.map(renderOption)}
              </ComboboxGroup>
            ) : null}
          </ComboboxList>
        </ComboboxContent>
      </Combobox>
    </div>
  );
}
