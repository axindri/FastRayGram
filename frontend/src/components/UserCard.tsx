import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Ellipsis, Eye, Link, Loader2, MessageCircle, Pencil, StickyNote, Trash2 } from "lucide-react";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { MARK_MAX_LENGTH, ROLE_LABELS } from "@/constants";
import type { AdminUser, UserRole } from "@/types";

import { CopyableInput } from "@/components/CopyableInput";

type RoleOption = {
  value: UserRole;
  label: string;
};

type EditMode = "none" | "role" | "mark" | "telegram";
type PendingConfirm = "refresh" | "delete" | "unlink" | null;

type UserCardProps = {
  user: AdminUser;
  roleOptions?: RoleOption[];
  actionUserId?: number | null;
  onView?: (user: AdminUser) => void;
  onDelete?: (id: number) => void;
  onRefreshLink?: (id: number) => Promise<string>;
  onUpdateRole?: (id: number, role: "user" | "admin") => Promise<{ user: AdminUser; authLink: string }>;
  onUpdateMark?: (id: number, mark: string) => Promise<void>;
  onUpdateTelegram?: (id: number, telegramId: number | null) => Promise<void>;
};

export function UserCard({
  user,
  roleOptions = [],
  actionUserId = null,
  onView,
  onDelete,
  onRefreshLink,
  onUpdateRole,
  onUpdateMark,
  onUpdateTelegram,
}: UserCardProps) {
  const [editMode, setEditMode] = useState<EditMode>("none");
  const [selectedRole, setSelectedRole] = useState<"user" | "admin">(user.role === "admin" ? "admin" : "user");
  const [markValue, setMarkValue] = useState(user.mark);
  const [telegramValue, setTelegramValue] = useState(String(user.telegram_id ?? ""));
  const [telegramError, setTelegramError] = useState("");
  const [authLink, setAuthLink] = useState("");
  const [saving, setSaving] = useState(false);
  const [pendingConfirm, setPendingConfirm] = useState<PendingConfirm>(null);

  const isActionLoading = actionUserId === user.id;
  const canManage = user.role !== "superuser";
  const canEditRole =
    canManage &&
    Boolean(onUpdateRole) &&
    roleOptions.length > 0 &&
    !(user.role === "admin" && !roleOptions.some((option) => option.value === "admin"));
  const canEditMark = canManage && Boolean(onUpdateMark);
  const canEditTelegram = canManage && Boolean(onUpdateTelegram);
  const editing = editMode !== "none";
  const showActions = Boolean(onView || onDelete || onRefreshLink || canEditRole || canEditMark || canEditTelegram);

  useEffect(() => {
    setEditMode("none");
    setAuthLink("");
    setPendingConfirm(null);
    setSelectedRole(user.role === "admin" ? "admin" : "user");
    setMarkValue(user.mark);
  }, [user.id, user.role, user.mark]);

  useEffect(() => {
    setTelegramValue(String(user.telegram_id ?? ""));
    setTelegramError("");
  }, [user.id, user.telegram_id]);

  const handleRefreshLink = async () => {
    if (!onRefreshLink) {
      return;
    }

    const link = await onRefreshLink(user.id);
    setAuthLink(link);
  };

  const handleSaveRole = async () => {
    if (!onUpdateRole) {
      return;
    }

    setSaving(true);

    try {
      const result = await onUpdateRole(user.id, selectedRole);
      setAuthLink(result.authLink);
      setEditMode("none");
    } finally {
      setSaving(false);
    }
  };

  const handleSaveMark = async () => {
    if (!onUpdateMark) {
      return;
    }

    if (markValue.length > MARK_MAX_LENGTH) {
      return;
    }

    setSaving(true);

    try {
      await onUpdateMark(user.id, markValue.trim());
      setEditMode("none");
    } finally {
      setSaving(false);
    }
  };

  const handleSaveTelegram = async (unlink = false) => {
    if (!onUpdateTelegram) return;
    const value = telegramValue.trim();
    const id = Number(value);
    if (!unlink && (!/^[1-9]\d*$/.test(value) || !Number.isSafeInteger(id))) {
      setTelegramError("Введите корректный числовой Telegram ID");
      toast.error("Введите корректный числовой Telegram ID");
      return;
    }
    setSaving(true);
    try {
      await onUpdateTelegram(user.id, unlink ? null : id);
      setEditMode("none");
      setPendingConfirm(null);
    } catch {
      // The shared API handler shows the error.
    } finally {
      setSaving(false);
    }
  };

  const cancelEdit = () => {
    setEditMode("none");
    setSelectedRole(user.role === "admin" ? "admin" : "user");
    setMarkValue(user.mark);
    setTelegramValue(String(user.telegram_id ?? ""));
    setTelegramError("");
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>{user.username}</CardTitle>
        {showActions ? (
          <CardAction>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  type="button"
                  variant="outline"
                  size="icon-sm"
                  aria-label="Действия"
                  disabled={editing || isActionLoading}
                >
                  {isActionLoading ? <Loader2 className="animate-spin" /> : <Ellipsis />}
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                {onView ? (
                  <DropdownMenuItem onClick={() => onView(user)}>
                    <Eye />
                    Просмотр
                  </DropdownMenuItem>
                ) : null}
                {canEditRole && !editing ? (
                  <DropdownMenuItem onClick={() => setEditMode("role")}>
                    <Pencil />
                    Изменить роль
                  </DropdownMenuItem>
                ) : null}
                {canEditMark && !editing ? (
                  <DropdownMenuItem onClick={() => setEditMode("mark")}>
                    <StickyNote />
                    Изменить заметку
                  </DropdownMenuItem>
                ) : null}
                {canEditTelegram && !user.telegram_verified_at ? (
                  <DropdownMenuItem onClick={() => setEditMode("telegram")}>
                    <MessageCircle />
                    Привязать Telegram
                  </DropdownMenuItem>
                ) : null}
                {canEditTelegram && user.telegram_id ? (
                  <DropdownMenuItem onSelect={(event) => { event.preventDefault(); setPendingConfirm("unlink"); }}>
                    <MessageCircle />
                    Отвязать Telegram
                  </DropdownMenuItem>
                ) : null}
                {onRefreshLink && canManage ? (
                  <DropdownMenuItem
                    onSelect={(event) => {
                      event.preventDefault();
                      setPendingConfirm("refresh");
                    }}
                  >
                    <Link />
                    Новая ссылка для входа
                  </DropdownMenuItem>
                ) : null}
                {onDelete && canManage ? (
                  <>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem
                      variant="destructive"
                      onSelect={(event) => {
                        event.preventDefault();
                        setPendingConfirm("delete");
                      }}
                    >
                      <Trash2 />
                      Удалить
                    </DropdownMenuItem>
                  </>
                ) : null}
              </DropdownMenuContent>
            </DropdownMenu>

            <AlertDialog open={pendingConfirm === "refresh"} onOpenChange={(open) => !open && setPendingConfirm(null)}>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Получить новую ссылку для входа?</AlertDialogTitle>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Нет</AlertDialogCancel>
                  <AlertDialogAction onClick={() => void handleRefreshLink().finally(() => setPendingConfirm(null))}>
                    Да
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>

            <AlertDialog open={pendingConfirm === "unlink"} onOpenChange={(open) => !open && setPendingConfirm(null)}>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Отвязать Telegram от {user.username}?</AlertDialogTitle>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel disabled={saving}>Отмена</AlertDialogCancel>
                  <AlertDialogAction disabled={saving} onClick={(event) => { event.preventDefault(); void handleSaveTelegram(true); }}>
                    Отвязать
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>

            <AlertDialog open={pendingConfirm === "delete"} onOpenChange={(open) => !open && setPendingConfirm(null)}>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Удалить пользователя?</AlertDialogTitle>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Нет</AlertDialogCancel>
                  <AlertDialogAction
                    variant="destructive"
                    onClick={() => {
                      onDelete?.(user.id);
                      setPendingConfirm(null);
                    }}
                  >
                    Да
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </CardAction>
        ) : null}
      </CardHeader>
      <CardContent>
        <div className="flex flex-col gap-2 text-sm text-muted-foreground">
          <p>
            ID: <span className="font-semibold text-foreground">{user.id}</span>
          </p>
          {editMode !== "role" ? (
            <p>
              Роль: <span className="font-semibold text-foreground">{ROLE_LABELS[user.role]}</span>
            </p>
          ) : null}
          {editMode === "none" ? (
            <p>
              Код регистрации:{" "}
              <span className="font-semibold text-foreground">{user.registration_code ?? "—"}</span>
            </p>
          ) : null}
          {editMode !== "mark" ? (
            <p>
              Заметка: <span className="font-semibold text-foreground">{user.mark || "—"}</span>
            </p>
          ) : null}
          {editMode !== "telegram" ? (
            <p>
              Telegram: <span className="font-semibold text-foreground">
                {user.telegram_username ? `@${user.telegram_username}` : "—"}
              </span>
            </p>
          ) : null}
          {editMode !== "telegram" ? (
            <p>
              Telegram ID: <span className="font-semibold text-foreground">{user.telegram_id ?? "—"}</span>
            </p>
          ) : null}
        </div>
        {editMode === "role" ? (
          <div className="mt-3 flex flex-col gap-2">
            <Label>Новая роль</Label>
            <Select value={selectedRole} onValueChange={(value) => setSelectedRole(value as "user" | "admin")}>
              <SelectTrigger className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {roleOptions.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        ) : null}
        {editMode === "mark" ? (
          <div className="mt-3 flex flex-col gap-2">
            <Label htmlFor={`mark-${user.id}`}>Заметка</Label>
            <Input
              id={`mark-${user.id}`}
              value={markValue}
              maxLength={MARK_MAX_LENGTH}
              onChange={(event) => setMarkValue(event.target.value)}
            />
          </div>
        ) : null}
        {editMode === "telegram" ? (
          <form className="mt-3 flex flex-col gap-2" onSubmit={(event) => { event.preventDefault(); void handleSaveTelegram(); }}>
            <Label htmlFor={`telegram-${user.id}`}>Telegram ID</Label>
            <Input id={`telegram-${user.id}`} value={telegramValue} inputMode="numeric" autoComplete="off"
              disabled={saving} aria-invalid={Boolean(telegramError)}
              onChange={(event) => { setTelegramValue(event.target.value); setTelegramError(""); }} />
            <p className="text-xs text-muted-foreground">Пользователь может узнать ID командой /id у бота. Уведомления будут отправляться на указанный аккаунт.</p>
            <div className="flex gap-2">
              <Button type="submit" disabled={saving || isActionLoading || !telegramValue.trim()}>Привязать</Button>
              <Button type="button" variant="outline" disabled={saving} onClick={cancelEdit}>Отмена</Button>
            </div>
          </form>
        ) : null}
      </CardContent>
      {editMode === "role" || editMode === "mark" ? (
        <CardFooter className="gap-2">
          <Button
            type="button"
            disabled={saving || isActionLoading}
            onClick={() => void (editMode === "role" ? handleSaveRole() : handleSaveMark())}
          >
            {saving || isActionLoading ? <Loader2 className="animate-spin" /> : null}
            Сохранить
          </Button>
          <Button type="button" variant="outline" onClick={cancelEdit}>
            Отмена
          </Button>
        </CardFooter>
      ) : editMode === "none" && authLink ? (
        <CardFooter className="flex-col items-stretch gap-2">
          <CopyableInput label="Ссылка для входа" value={authLink} />
        </CardFooter>
      ) : null}
    </Card>
  );
}
