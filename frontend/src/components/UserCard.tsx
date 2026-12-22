import { ConfirmationContent } from "@/components/ConfirmationContent";
import { DetailGrid } from "@/components/DetailValue";
import { Spinner } from "@/components/ui/spinner";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Eye, Trash2 } from "lucide-react";

import {
  AlertDialog,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Field, FieldGroup, FieldLabel, FieldDescription } from "@/components/ui/field";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { MARK_MAX_LENGTH, ROLE_LABELS } from "@/constants";
import type { AdminUser } from "@/types";
import { UserActionsMenu, type UserAction, type UserManagementProps } from "@/components/UserActionsMenu";
import type { EditableUserRole, UserConfirmation, UserEditMode } from "@/enums";

import { CopyableInput } from "@/components/CopyableInput";
import { UserAvatar } from "@/components/UserAvatar";
import { cn } from "@/lib/utils";

type EditMode = UserEditMode;
type PendingConfirm = UserConfirmation | null;

type UserCardProps = UserManagementProps & {
  user: AdminUser;
  compact?: boolean;
  unframed?: boolean;
  initialAction?: UserAction;
  onView?: (user: AdminUser) => void;
};

export function UserCard({
  user,
  compact = false,
  unframed = false,
  initialAction,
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
  const [selectedRole, setSelectedRole] = useState<EditableUserRole>(user.role === "admin" ? "admin" : "user");
  const [markValue, setMarkValue] = useState(user.mark);
  const [telegramValue, setTelegramValue] = useState(String(user.telegram_id ?? ""));
  const [telegramError, setTelegramError] = useState("");
  const [authLink, setAuthLink] = useState("");
  const [saving, setSaving] = useState(false);
  const [pendingConfirm, setPendingConfirm] = useState<PendingConfirm>(null);

  const isActionLoading = actionUserId === user.id;
  const editing = editMode !== "none";
  const Container = unframed ? "div" : Card;

  const handleAction = (action: UserAction) => {
    if (action === "role" || action === "mark" || action === "telegram") {
      setEditMode(action);
    } else {
      setPendingConfirm(action);
    }
  };

  useEffect(() => {
    setEditMode("none");
    setAuthLink("");
    setPendingConfirm(null);
    if (initialAction) handleAction(initialAction);
  }, [user.id, initialAction]);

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
    <Container className={unframed ? "flex min-w-0 flex-col gap-3" : undefined}>
      <CardHeader className={unframed ? "px-0" : undefined}>
        <CardTitle className="flex items-center gap-2"><UserAvatar username={user.username} /><span className="min-w-0 wrap-break-word">{user.username}</span></CardTitle>
        {user.role !== "superuser" && (onDelete || onRefreshLink || onUpdateRole || onUpdateMark || onUpdateTelegram) ? (
          <CardAction className="flex items-center gap-2">
            <UserActionsMenu user={user} roleOptions={roleOptions} actionUserId={actionUserId}
              onDelete={onDelete} onRefreshLink={onRefreshLink} onUpdateRole={onUpdateRole}
              onUpdateMark={onUpdateMark} onUpdateTelegram={onUpdateTelegram}
              disabled={editing} onAction={handleAction} iconOnly />
            {onDelete ? (
              <Button type="button" variant="outline" size="icon-sm" className="text-destructive hover:text-destructive" aria-label={`Удалить ${user.username}`}
                disabled={editing || isActionLoading} onClick={() => setPendingConfirm("delete")}>
                <Trash2 aria-hidden />
              </Button>
            ) : null}
          </CardAction>
        ) : null}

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
      </CardHeader>
      <CardContent className={unframed ? "px-0" : undefined}>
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
            <Select value={selectedRole} onValueChange={(value) => setSelectedRole(value as EditableUserRole)}>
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
        <CardFooter className={cn("gap-2", unframed && "px-0")}>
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
        <CardFooter className={cn("flex-col items-stretch gap-3", unframed && "px-0")}>
          {authLink ? <CopyableInput label="Ссылка для входа" value={authLink} buttonVariant="icon" /> : null}
          {onView ? (
            <Button variant="outline" size="sm" className="self-start" disabled={isActionLoading} onClick={() => onView(user)}>
              <Eye data-icon="inline-start" /> Детально
            </Button>
          ) : null}
        </CardFooter>
      ) : null}
    </Container>
  );
}
