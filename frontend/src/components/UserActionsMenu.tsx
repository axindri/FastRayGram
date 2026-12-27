import { Ellipsis, Eye, Trash2, Link, MessageCircle, Pencil, StickyNote } from "lucide-react";

import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuGroup, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Spinner } from "@/components/ui/spinner";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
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
  user, onView, onDelete, roleOptions = [], actionUserId, onRefreshLink, onUpdateRole, onUpdateMark, onUpdateTelegram,
  onAction, disabled = false,
  iconOnly = false,
}: UserManagementProps & { user: AdminUser; onView?: () => void; onAction: (action: UserAction) => void; disabled?: boolean; iconOnly?: boolean }) {
  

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
  const visibleActions = actions.filter((action) => user.role !== "superuser" && action.visible);
  if (!onView && !(onDelete && user.role !== "superuser") && !visibleActions.length) return null;

  const trigger = (
    <DropdownMenuTrigger asChild>
      <Button type="button" variant="outline" size={iconOnly ? "icon-sm" : "sm"} aria-label={`Настроить ${user.username}`} disabled={disabled || loading}>
        {loading ? <Spinner /> : <Ellipsis aria-hidden />}{iconOnly ? null : "Настроить"}
      </Button>
    </DropdownMenuTrigger>
  );

  return (
    <DropdownMenu modal={false}>
      {iconOnly ? <Tooltip><TooltipTrigger asChild>{trigger}</TooltipTrigger><TooltipContent side="top">Настроить</TooltipContent></Tooltip> : trigger}
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuGroup>
          {onView && <DropdownMenuItem onSelect={onView}><Eye />Детально</DropdownMenuItem>}
          {visibleActions.map(({ action, label, icon: Icon }) => (
            <DropdownMenuItem key={action} onSelect={() => onAction(action)}><Icon />{label}</DropdownMenuItem>
          ))}
        {onDelete && user.role !== "superuser" && <DropdownMenuItem variant="destructive" onSelect={() => onAction("delete")}><Trash2 />Удалить</DropdownMenuItem>}
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
