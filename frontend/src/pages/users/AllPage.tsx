import { PageShell } from "@/components/PageShell";
import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";

import { buildAuthLink, deleteUser, fetchUserStats, fetchUsers, refreshUserToken, updateUserMark, updateUserRole, updateUserTelegram, type UserListFilters } from "@/api";
import { useAuth } from "@/auth";
import { PaginatedList } from "@/components/PaginatedList";
import { SearchInputGroup } from "@/components/SearchInputGroup";
import { UsernameAutocomplete } from "@/components/UsernameAutocomplete";
import { UserCard } from "@/components/UserCard";
import { UserActionsMenu, type UserAction, type UserManagementProps } from "@/components/UserActionsMenu";
import { UserDetailModal } from "@/components/UserDetailModal";
import { UserStatsSummary } from "@/components/UserStatsSummary";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ROLE_LABELS, USERNAME_MAX_LENGTH } from "@/constants";
import type { AdminUser, UserRole, UserStats } from "@/types";
import { useAdminListQuery, usePaginatedResource } from "@/hooks/useAdminList";
import { ListViewToggle, ResponsiveDataList, type ListViewMode } from "@/components/ResponsiveDataList";
import { ListPageSize } from "@/components/ListPageSize";
import { UserAvatar } from "@/components/UserAvatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Link } from "react-router-dom";
import { Eye, Plus, X } from "lucide-react";
import { BADGE_STYLES } from "@/lib/badge-styles";
import { getAssignableRoleOptions } from "@/utils/username";

const ROLE_SEARCH_OPTIONS: UserRole[] = ["user", "admin", "superuser"];

export function UsersAllPage() {
  const { user: currentUser } = useAuth();
  const roleOptions = getAssignableRoleOptions(currentUser?.role);

  const { params, page, limit, update } = useAdminListQuery();
  const searchField = params.get("by") === "id" ? "id" : "username";
  const appliedSearch = params.get("q") ?? "";
  const roleParam = params.get("role");
  const roleSearch = ROLE_SEARCH_OPTIONS.find((role) => role === roleParam);
  const [searchValue, setSearchValue] = useState(appliedSearch);
  const [stats, setStats] = useState<UserStats | null>(null);
  const [statsLoading, setStatsLoading] = useState(true);
  const [actionUserId, setActionUserId] = useState<number | null>(null);
  const [detailUser, setDetailUser] = useState<AdminUser | null>(null);
  const [detailAction, setDetailAction] = useState<UserAction>();
  const [view, setView] = useState<ListViewMode>("table");

  const filters = useMemo<UserListFilters>(() => ({
    ...(roleSearch ? { role: roleSearch } : {}),
    ...(appliedSearch && searchField === "username" ? { search: appliedSearch } : {}),
    ...(appliedSearch && searchField === "id" && Number.isSafeInteger(Number(appliedSearch)) && Number(appliedSearch) > 0
      ? { user_id: Number(appliedSearch) } : {}),
  }), [roleSearch, appliedSearch, searchField]);
  const { data: users, setData: setUsers, loading, error, reload: loadUsers } = usePaginatedResource(fetchUsers, page, limit, filters);

  useEffect(() => setSearchValue(appliedSearch), [appliedSearch, searchField]);

  const loadStats = useCallback(async () => {
    setStatsLoading(true);

    try {
      setStats(await fetchUserStats());
    } catch {
    } finally {
      setStatsLoading(false);
    }
  }, []);

  useEffect(() => { void loadStats(); }, [loadStats]);
  const refreshPage = async () => { await Promise.all([loadUsers(), loadStats()]); };

  const onSearch = (value: string) => {
    const trimmed = value.trim();
    if (searchField === "id" && trimmed && (!Number.isSafeInteger(Number(trimmed)) || Number(trimmed) <= 0)) {
      toast.warning("Введите целое число больше 0");
      return;
    }
    setSearchValue(trimmed);
    if (trimmed === appliedSearch && page === 1) void loadUsers();
    else update({ q: trimmed, page: 1 });
  };

  const onDeleteUser = async (id: number) => {
    setActionUserId(id);

    try {
      await deleteUser(id);
      if (detailUser?.id === id) setDetailUser(null);
      toast.success("Пользователь удалён");
      await refreshPage();
    } catch {
    } finally {
      setActionUserId(null);
    }
  };

  const onRefreshUserLink = async (id: number) => {
    setActionUserId(id);

    try {
      const link = buildAuthLink(await refreshUserToken(id));
      toast.success("Ссылка для входа обновлена");
      return link;
    } catch (error) {
      throw error;
    } finally {
      setActionUserId(null);
    }
  };

  const onUpdateUserRole = async (id: number, role: "user" | "admin") => {
    setActionUserId(id);

    try {
      const result = await updateUserRole(id, role);
      toast.success("Роль обновлена");
      setDetailUser((previous) => previous?.id === id ? result.user : previous);
      await refreshPage();
      return {
        user: result.user,
        authLink: buildAuthLink(result.token),
      };
    } catch (error) {
      throw error;
    } finally {
      setActionUserId(null);
    }
  };

  const onUpdateUserMark = async (id: number, mark: string) => {
    setActionUserId(id);

    try {
      await updateUserMark(id, mark);
      setDetailUser((previous) => previous?.id === id ? { ...previous, mark } : previous);
      toast.success("Заметка обновлена");
      await loadUsers();
    } catch (error) {
      throw error;
    } finally {
      setActionUserId(null);
    }
  };

  const onUpdateUserTelegram = async (id: number, telegramId: number | null) => {
    setActionUserId(id);
    try {
      const updated = await updateUserTelegram(id, telegramId);
      setUsers((previous) => ({ ...previous, items: previous.items.map((item) => item.id === id ? updated : item) }));
      setDetailUser((previous) => previous?.id === id ? updated : previous);
      toast.success(telegramId === null ? "Telegram отвязан" : "Telegram привязан");
    } finally {
      setActionUserId(null);
    }
  };

  const managementFor = (item: AdminUser): UserManagementProps => ({
    roleOptions,
    actionUserId,
    onDelete: onDeleteUser,
    onRefreshLink: onRefreshUserLink,
    onUpdateRole: onUpdateUserRole,
    onUpdateMark: onUpdateUserMark,
    onUpdateTelegram: currentUser?.role === "superuser" || (currentUser?.role === "admin" && (item.role === "user" || item.id === currentUser.id)) ? onUpdateUserTelegram : undefined,
  });

  const openDetail = (item: AdminUser, action?: UserAction) => {
    setDetailAction(action);
    setDetailUser(item);
  };

  const cardFor = (item: AdminUser, preview = false) => (
    <UserCard
      key={item.id}
      user={item}
      {...managementFor(item)}
      initialAction={preview ? detailAction : undefined}
      onView={preview ? undefined : openDetail}
    />
  );

  return (
    <PageShell>
      <UserStatsSummary stats={stats} loading={statsLoading} />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <ListPageSize limit={limit} onChange={(value) => update({ limit: value, page: 1 })} />
        <Button asChild><Link to="/users/create"><Plus data-icon="inline-start" /> Создать пользователя</Link></Button>
      </div>
      <SearchInputGroup
        value={searchValue}
        placeholder={searchField === "id" ? "ID пользователя…" : "Имя пользователя…"}
        maxLength={searchField === "username" ? USERNAME_MAX_LENGTH : undefined}
        loading={loading}
        input={(addon) => (
          <UsernameAutocomplete
            addon={addon} key={searchField} id="users-search" value={searchValue}
            field={searchField} role={roleSearch} showRole
            placeholder={searchField === "id" ? "ID пользователя…" : "Имя пользователя…"}
            onChange={(next) => { setSearchValue(next); if (!next && appliedSearch) update({ q: null, page: 1 }); }}
            onSelect={onSearch}
            onKeyDown={(event) => { if (event.key === "Enter") { event.preventDefault(); onSearch(event.currentTarget.value); } }}
          />
        )}
        leading={
          <Select value={searchField} onValueChange={(value) => update({ by: value, q: null, page: 1 })}>
            <SelectTrigger className="w-full sm:w-40" aria-label="Искать по"><SelectValue /></SelectTrigger>
            <SelectContent><SelectGroup>
              <SelectItem value="username">Имя</SelectItem>
              <SelectItem value="id">ID</SelectItem>
            </SelectGroup></SelectContent>
          </Select>
        }
        onChange={(next) => { setSearchValue(next); if (!next && appliedSearch) update({ q: null, page: 1 }); }}
        onSearch={() => onSearch(searchValue)}
        onRefresh={() => void refreshPage()}
      />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <Select value={roleSearch ?? "all"} onValueChange={(value) => update({ role: value === "all" ? null : value, page: 1 })}>
            <SelectTrigger aria-label="Роль пользователя"><SelectValue /></SelectTrigger>
            <SelectContent><SelectGroup>
              <SelectItem value="all">Все роли</SelectItem>
              {ROLE_SEARCH_OPTIONS.map((role) => <SelectItem key={role} value={role}>{ROLE_LABELS[role]}</SelectItem>)}
            </SelectGroup></SelectContent>
          </Select>
          {appliedSearch || roleSearch ? (
            <Button variant="ghost" size="sm" onClick={() => { setSearchValue(""); update({ q: null, role: null, page: 1 }); }}>
              <X data-icon="inline-start" /> Сбросить фильтры
            </Button>
          ) : null}
        </div>
        <ListViewToggle value={view} onChange={setView} />
      </div>
      <PaginatedList
        page={users.page} pages={users.pages} total={users.total}
        loading={loading} error={error} onRetry={() => void loadUsers()}
        empty={!users.items.length} emptyDescription={appliedSearch || roleSearch ? "Измените фильтры поиска" : "Пользователей пока нет"}
        entity="польз." onPageChange={(next) => update({ page: next })}
      >
        <ResponsiveDataList
          items={users.items} rowKey={(item) => item.id} label="Пользователи" view={view}
          renderCard={(item) => cardFor(item)}
          columns={[
            { label: "Пользователь", render: (item) => <div className="flex items-center gap-2"><UserAvatar username={item.username} /><div className="min-w-0"><p className="max-w-44 truncate font-medium" title={item.username}>{item.username}</p><p className="text-xs text-muted-foreground">ID {item.id}</p></div></div> },
            { label: "Роль", render: (item) => <Badge variant="outline">{ROLE_LABELS[item.role]}</Badge> },
            { label: "Telegram", render: (item) => <Badge variant="outline" className={item.telegram_verified_at ? BADGE_STYLES.success : BADGE_STYLES.muted}>{item.telegram_verified_at ? "Подключён" : "Не подключён"}</Badge> },
            { label: "Заметка", render: (item) => <span className="block max-w-40 truncate" title={item.mark}>{item.mark || "—"}</span> },
            { label: "Действия", align: "right", render: (item) => (
              <div className="flex items-center justify-end gap-2">
                <Button size="sm" variant="outline" onClick={() => openDetail(item)}><Eye data-icon="inline-start" /> Открыть</Button>
                <UserActionsMenu user={item} {...managementFor(item)} onAction={(action) => openDetail(item, action)} />
              </div>
            ) },
          ]}
        />
      </PaginatedList>
      <UserDetailModal open={detailUser !== null} user={detailUser} onClose={() => setDetailUser(null)} accountContent={detailUser ? cardFor(detailUser, true) : undefined} />
    </PageShell>
  );
}
