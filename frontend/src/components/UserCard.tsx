import { ConfirmationContent } from "@/components/ConfirmationContent";
import { DetailGrid } from "@/components/DetailValue";
import { Spinner } from "@/components/ui/spinner";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Ellipsis, Eye, Link, MessageCircle, Pencil, StickyNote, Trash2 } from "lucide-react";

import {
  AlertDialog,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import {
  DropdownMenu,
  DropdownMenuContent, DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Field, FieldGroup, FieldLabel, FieldDescription } from "@/components/ui/field";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { MARK_MAX_LENGTH, ROLE_LABELS } from "@/constants";
import type { AdminUser, UserRole } from "@/types";

import { CopyableInput } from "@/components/CopyableInput";
import { UserAvatar } from "@/components/UserAvatar";

type RoleOption = {
  value: UserRole;
  label: string;
};

type EditMode = "none" | "role" | "mark" | "telegram";
type PendingConfirm = "refresh" | "delete" | "unlink" | null;

type UserCardProps = {
  user: AdminUser;
  compact?: boolean;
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
  compact = false,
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
  const showActions = Boolean((onDelete && canManage) || (onRefreshLink && canManage) || canEditRole || canEditMark || canEditTelegram);

  useEffect(() => {
    setEditMode("none");
    setAuthLink("");
    setPendingConfirm(null);
  }, [user.id]);

  useEffect(() => {
    setSelectedRole(user.role === "admin" ? "admin" : "user");
    setMarkValue(user.mark);
  }, [user.role, user.mark]);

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
        <CardTitle className="flex items-center gap-2"><UserAvatar username={user.username} /><span className="min-w-0 wrap-break-word">{user.username}</span></CardTitle>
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
                  {isActionLoading ? <Spinner data-icon="inline-start" /> : <Ellipsis />}
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                <DropdownMenuGroup>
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
                </DropdownMenuGroup>
              </DropdownMenuContent>
            </DropdownMenu>

            <AlertDialog open={pendingConfirm === "refresh"} onOpenChange={(open) => !open && setPendingConfirm(null)}>
              <ConfirmationContent
                title="Получить новую ссылку для входа?"
                onConfirm={() => void handleRefreshLink().finally(() => setPendingConfirm(null))}
              />
            </AlertDialog>

            <AlertDialog open={pendingConfirm === "unlink"} onOpenChange={(open) => !open && setPendingConfirm(null)}>
              <ConfirmationContent
                title={`Отвязать Telegram от ${user.username}?`}
                disabled={saving}
                cancelLabel="Отмена"
                confirmLabel="Отвязать"
                onConfirm={(event) => { event.preventDefault(); void handleSaveTelegram(true); }}
              />
            </AlertDialog>

            <AlertDialog open={pendingConfirm === "delete"} onOpenChange={(open) => !open && setPendingConfirm(null)}>
              <ConfirmationContent
                title="Удалить пользователя?"
                destructive
                onConfirm={() => {
                  onDelete?.(user.id);
                  setPendingConfirm(null);
                }}
              />
            </AlertDialog>
          </CardAction>
        ) : null}
      </CardHeader>
      <CardContent>
        <DetailGrid items={[
          { label: "ID", value: user.id },
          ...(editMode !== "role" ? [{ label: "Роль", value: ROLE_LABELS[user.role] }] : []),
          ...(!compact && editMode === "none" ? [{ label: "Код регистрации", value: user.registration_code ?? "—" }] : []),
          ...(editMode !== "mark" ? [{ label: "Заметка", value: user.mark || "—" }] : []),
          ...(editMode !== "telegram" ? [
            { label: "Telegram", value: user.telegram_username ? `@${user.telegram_username}` : "—" },
            { label: "Telegram ID", value: user.telegram_id ?? "—" },
          ] : []),
        ]} />
        {editMode === "role" ? (
          <Field className="mt-3">
            <FieldLabel htmlFor={`role-${user.id}`}>Новая роль</FieldLabel>
            <Select value={selectedRole} onValueChange={(value) => setSelectedRole(value as "user" | "admin")}>
              <SelectTrigger id={`role-${user.id}`} className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  {roleOptions.map((option) => (
                    <SelectItem key={option.value} value={option.value}>
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
          </Field>
        ) : null}
        {editMode === "mark" ? (
          <Field className="mt-3">
            <FieldLabel htmlFor={`mark-${user.id}`}>Заметка</FieldLabel>
            <Input
              id={`mark-${user.id}`}
              value={markValue}
              maxLength={MARK_MAX_LENGTH}
              onChange={(event) => setMarkValue(event.target.value)}
            />
          </Field>
        ) : null}
        {editMode === "telegram" ? (
          <form className="mt-3" onSubmit={(event) => { event.preventDefault(); void handleSaveTelegram(); }}>
            <FieldGroup>
              <Field data-invalid={Boolean(telegramError)}>
                <FieldLabel htmlFor={`telegram-${user.id}`}>Telegram ID</FieldLabel>
                <Input id={`telegram-${user.id}`} value={telegramValue} inputMode="numeric" autoComplete="off"
                  disabled={saving} aria-invalid={Boolean(telegramError)}
                  onChange={(event) => { setTelegramValue(event.target.value); setTelegramError(""); }} />
                <FieldDescription>Пользователь может узнать ID командой /id у бота. Уведомления будут отправляться на указанный аккаунт.</FieldDescription>
              </Field>
              <div className="flex gap-2">
                <Button type="submit" disabled={saving || isActionLoading || !telegramValue.trim()}>Привязать</Button>
                <Button type="button" variant="outline" disabled={saving} onClick={cancelEdit}>Отмена</Button>
              </div>
            </FieldGroup>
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
            {saving || isActionLoading ? <Spinner data-icon="inline-start" /> : null}
            Сохранить
          </Button>
          <Button type="button" variant="outline" onClick={cancelEdit}>
            Отмена
          </Button>
        </CardFooter>
      ) : editMode === "none" && (onView || authLink) ? (
        <CardFooter className="flex-col items-stretch gap-3">
          {authLink ? <CopyableInput label="Ссылка для входа" value={authLink} /> : null}
          {onView ? (
            <Button variant="outline" className="self-start" disabled={isActionLoading} onClick={() => onView(user)}>
              <Eye data-icon="inline-start" /> Просмотр
            </Button>
          ) : null}
        </CardFooter>
      ) : null}
    </Card>
  );
}
