import { Loader2 } from "lucide-react";
import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";

import { fetchUsers, type UserListFilters } from "@/api";
import { Input } from "@/components/ui/input";
import { Popover, PopoverAnchor, PopoverContent } from "@/components/ui/popover";
import { ROLE_LABELS, USERNAME_MAX_LENGTH, type UserSearchField } from "@/constants";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import { cn } from "@/lib/utils";
import type { AdminUser, UserRole } from "@/types";
import { getApiErrorMessage } from "@/utils/apiError";

const SEARCH_DEBOUNCE_MS = 300;
const SEARCH_LIMIT = 10;

type UsernameAutocompleteProps = {
  id: string;
  value: string;
  onChange: (value: string) => void;
  field?: UserSearchField;
  role?: UserRole;
  showRole?: boolean;
  placeholder?: string;
  maxLength?: number;
  className?: string;
  onKeyDown?: (event: KeyboardEvent<HTMLInputElement>) => void;
};

function parseUserId(value: string): number | null {
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed <= 0) {
    return null;
  }
  return parsed;
}

function buildSearchFilters(field: UserSearchField, query: string, role?: UserRole): UserListFilters | null {
  if (field === "username") {
    return query ? { search: query } : null;
  }

  if (field === "id") {
    const userId = parseUserId(query);
    return userId ? { user_id: userId } : null;
  }

  if (!role) {
    return null;
  }

  return query ? { role, search: query } : { role };
}

function suggestionValue(field: UserSearchField, user: AdminUser): string {
  return field === "id" ? String(user.id) : user.username;
}

export function UsernameAutocomplete({
  id,
  value,
  onChange,
  field = "username",
  role,
  showRole = false,
  placeholder,
  maxLength = field === "username" ? USERNAME_MAX_LENGTH : undefined,
  className,
  onKeyDown,
}: UsernameAutocompleteProps) {
  const listId = useId();
  const [open, setOpen] = useState(false);
  const [focused, setFocused] = useState(false);
  const [loading, setLoading] = useState(false);
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [error, setError] = useState("");
  const selectedValueRef = useRef<string | null>(null);
  const debouncedValue = useDebouncedValue(value.trim(), SEARCH_DEBOUNCE_MS);

  useEffect(() => {
    const filters = buildSearchFilters(field, debouncedValue, role);
    const shouldSearch =
      selectedValueRef.current !== value.trim() &&
      Boolean(filters) &&
      (Boolean(debouncedValue) || (field === "role" && focused));

    if (!shouldSearch || !filters) {
      setUsers([]);
      setError("");
      setLoading(false);
      setOpen(false);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setError("");
    setOpen(true);

    void fetchUsers(1, SEARCH_LIMIT, filters)
      .then((result) => {
        if (!cancelled) {
          setUsers(result.items);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setUsers([]);
          setError(getApiErrorMessage(err, "Не удалось найти пользователей"));
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [debouncedValue, field, focused, role, value]);

  const selectUser = (user: AdminUser) => {
    const nextValue = suggestionValue(field, user);
    selectedValueRef.current = nextValue;
    onChange(nextValue);
    setOpen(false);
  };

  return (
    <div className="min-w-0 flex-1">
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverAnchor asChild>
          <Input
            id={id}
            value={value}
            maxLength={maxLength}
            placeholder={placeholder}
            autoComplete="off"
            role="combobox"
            aria-expanded={open}
            aria-controls={listId}
            aria-autocomplete="list"
            className={cn("w-full", className)}
            onChange={(event) => {
              selectedValueRef.current = null;
              onChange(event.target.value);
            }}
            onFocus={() => {
              setFocused(true);
              if (debouncedValue || (field === "role" && role)) {
                setOpen(true);
              }
            }}
            onBlur={() => setFocused(false)}
            onKeyDown={onKeyDown}
          />
        </PopoverAnchor>
        <PopoverContent
          id={listId}
          align="start"
          className="w-[var(--radix-popper-anchor-width)] p-1"
          onOpenAutoFocus={(event) => event.preventDefault()}
          onCloseAutoFocus={(event) => event.preventDefault()}
        >
          {loading ? (
            <div className="flex items-center gap-2 px-2 py-1.5 text-sm text-muted-foreground">
              <Loader2 className="size-4 animate-spin" />
              Поиск…
            </div>
          ) : error ? (
            <p className="px-2 py-1.5 text-sm text-destructive">{error}</p>
          ) : users.length ? (
            <ul className="flex max-h-56 flex-col overflow-y-auto" role="listbox">
              {users.map((user) => (
                <li key={user.id}>
                  <button
                    type="button"
                    role="option"
                    className="flex w-full items-center justify-between gap-3 rounded-sm px-2 py-1.5 text-left text-sm hover:bg-accent hover:text-accent-foreground"
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => selectUser(user)}
                  >
                    <span className="min-w-0 truncate font-medium">{user.username}</span>
                    <span className="shrink-0 text-xs text-muted-foreground">
                      ID {user.id}
                      {showRole ? ` · ${ROLE_LABELS[user.role]}` : ""}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="px-2 py-1.5 text-sm text-muted-foreground">Пользователи не найдены</p>
          )}
        </PopoverContent>
      </Popover>
    </div>
  );
}
