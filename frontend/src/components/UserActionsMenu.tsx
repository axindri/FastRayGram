import { Ellipsis, Link, MessageCircle, Pencil, StickyNote, Trash2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { CardAction } from "@/components/ui/card";
import { DropdownMenu, DropdownMenuContent, DropdownMenuGroup, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Spinner } from "@/components/ui/spinner";
import type { EditableUserRole, UserAction } from "@/enums";
import type { AdminUser, UserRole } from "@/types";

export type { UserAction } from "@/enums";

export type UserManagementProps = {
  roleOptions?: { value: UserRole; label: string }[];
  actionUserId?: number | null;
  onDelete?: (id: number) => void;
  onRefreshLink?: (id: number) => Promise<string>;
  onUpdateRole?: (id: number, role: EditableUserRole) => Promise<{ user: AdminUser; authLink: string }>;
  onUpdateMark?: (id: number, mark: string) => Promise<void>;
  onUpdateTelegram?: (id: number, telegramId: number | null) => Promise<void>;
};

export function UserActionsMenu({
  user, roleOptions = [], actionUserId, onDelete, onRefreshLink, onUpdateRole, onUpdateMark, onUpdateTelegram,
  onAction, disabled = false, inCard = false,
}: UserManagementProps & { user: AdminUser; onAction: (action: UserAction) => void; disabled?: boolean; inCard?: boolean }) {
  if (user.role === "superuser") return null;

  const canEditRole = Boolean(onUpdateRole) && roleOptions.length > 0 &&
    !(user.role === "admin" && !roleOptions.some((option) => option.value === "admin"));
  const loading = actionUserId === user.id;
  const actions = [
    { action: "role", label: "Изменить роль", icon: Pencil, visible: canEditRole },
    { action: "mark", label: "Изменить заметку", icon: StickyNote, visible: Boolean(onUpdateMark) },
    { action: "telegram", label: "Привязать Telegram", icon: MessageCircle, visible: Boolean(onUpdateTelegram && !user.telegram_verified_at) },
    { action: "unlink", label: "Отвязать Telegram", icon: MessageCircle, visible: Boolean(onUpdateTelegram && user.telegram_id) },
    { action: "refresh", label: "Новая ссылка для входа", icon: Link, visible: Boolean(onRefreshLink) },
  ] satisfies { action: UserAction; label: string; icon: typeof Ellipsis; visible: boolean }[];
  const visibleActions = actions.filter((action) => action.visible);
  if (!visibleActions.length && !onDelete) return null;

  const menu = (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <Button type="button" variant="outline" size="icon-sm" aria-label={`Действия пользователя ${user.username}`} disabled={disabled || loading}>
          {loading ? <Spinner /> : <Ellipsis />}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuGroup>
          {visibleActions.map(({ action, label, icon: Icon }) => (
            <DropdownMenuItem key={action} onSelect={() => onAction(action)}><Icon />{label}</DropdownMenuItem>
          ))}
        </DropdownMenuGroup>
        {onDelete ? (
          <>
            {visibleActions.length ? <DropdownMenuSeparator /> : null}
            <DropdownMenuGroup>
              <DropdownMenuItem variant="destructive" onSelect={() => onAction("delete")}><Trash2 />Удалить</DropdownMenuItem>
            </DropdownMenuGroup>
          </>
        ) : null}
      </DropdownMenuContent>
    </DropdownMenu>
  );

  return inCard ? <CardAction>{menu}</CardAction> : menu;
}
