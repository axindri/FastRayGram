import { ChevronRight, Loader2, Pencil } from "lucide-react";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";

import { createNotification, fetchAdminNotifications, updateNotification } from "@/api";
import { PaginatedList } from "@/components/PaginatedList";
import { SectionCard } from "@/components/SectionCard";
import { UsernameAutocomplete } from "@/components/UsernameAutocomplete";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardTitle } from "@/components/ui/card";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";
import type { Paginated, UserNotification, UserNotificationGroup } from "@/types";
import { getApiErrorMessage } from "@/utils/apiError";
import { formatDate } from "@/utils/datetime";
import { emptyPaginated } from "@/utils/pagination";

const textareaClassName = cn(
  "flex min-h-24 w-full min-w-0 rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-xs transition-[color,box-shadow] outline-none placeholder:text-muted-foreground disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50 dark:bg-input/30",
  "focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50",
  "aria-invalid:border-destructive aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40",
);

type RecipientMode = "user" | "all";

type FormState = {
  recipient: RecipientMode;
  username: string;
  title: string;
  body: string;
};

type EditFormState = {
  title: string;
  body: string;
};

const emptyForm: FormState = { recipient: "user", username: "", title: "", body: "" };

function pluralRu(value: number, one: string, few: string, many: string): string {
  const abs = Math.abs(value);
  const mod10 = abs % 10;
  const mod100 = abs % 100;

  if (mod10 === 1 && mod100 !== 11) {
    return one;
  }

  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) {
    return few;
  }

  return many;
}

function sortNotificationsNewestFirst(items: UserNotification[]): UserNotification[] {
  return [...items].sort((left, right) => {
    const leftTime = Date.parse(left.created_at);
    const rightTime = Date.parse(right.created_at);
    if (leftTime !== rightTime) {
      return rightTime - leftTime;
    }
    return right.id - left.id;
  });
}

export function NotificationsPage() {
  const [form, setForm] = useState<FormState>(emptyForm);
  const [createLoading, setCreateLoading] = useState(false);
  const [items, setItems] = useState<Paginated<UserNotificationGroup>>(() => emptyPaginated(20));
  const [loading, setLoading] = useState(false);
  const [expandedIds, setExpandedIds] = useState<Set<number>>(() => new Set());
  const [editing, setEditing] = useState<UserNotification | null>(null);
  const [editForm, setEditForm] = useState<EditFormState>({ title: "", body: "" });
  const [editLoading, setEditLoading] = useState(false);

  const loadItems = useCallback(
    async (page: number) => {
      setLoading(true);
      try {
        setItems(await fetchAdminNotifications(page, items.limit));
      } catch (error) {
        toast.error(getApiErrorMessage(error, "Не удалось загрузить уведомления"));
      } finally {
        setLoading(false);
      }
    },
    [items.limit],
  );

  useEffect(() => {
    void loadItems(1);
  }, [loadItems]);

  const onCreate = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const username = form.username.trim();
    const title = form.title.trim();
    const body = form.body.trim();
    const allUsers = form.recipient === "all";

    if ((!allUsers && !username) || !title || !body) {
      toast.error(allUsers ? "Заполните заголовок и текст" : "Заполните имя пользователя, заголовок и текст");
      return;
    }

    setCreateLoading(true);
    try {
      const result = await createNotification(
        allUsers ? { all_users: true, title, body } : { username, title, body },
      );
      setForm(emptyForm);
      if (allUsers && result && "created" in result) {
        toast.success(`Уведомление создано для ${result.created} пользователей`);
      } else {
        toast.success("Уведомление создано");
      }
      setExpandedIds(new Set());
      await loadItems(1);
    } catch (error) {
      toast.error(getApiErrorMessage(error, "Не удалось создать уведомление"));
    } finally {
      setCreateLoading(false);
    }
  };

  const openEdit = (item: UserNotification) => {
    setEditing(item);
    setEditForm({ title: item.title, body: item.body });
  };

  const onSaveEdit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!editing) {
      return;
    }

    const title = editForm.title.trim();
    const body = editForm.body.trim();
    if (!title || !body) {
      toast.error("Заполните заголовок и текст");
      return;
    }

    setEditLoading(true);
    try {
      await updateNotification(editing.id, { title, body });
      toast.success("Уведомление обновлено");
      setEditing(null);
      await loadItems(items.page);
    } catch (error) {
      toast.error(getApiErrorMessage(error, "Не удалось обновить уведомление"));
    } finally {
      setEditLoading(false);
    }
  };

  const setGroupOpen = (userId: number, open: boolean) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (open) {
        next.add(userId);
      } else {
        next.delete(userId);
      }
      return next;
    });
  };

  return (
    <div className="flex w-full flex-col gap-4">
      <SectionCard title="Создать уведомление" hint="Отправьте сообщение одному пользователю или всем сразу">
        <form className="flex flex-col gap-4" onSubmit={onCreate}>
          <div className="flex flex-col gap-2">
            <Label htmlFor="notification-recipient">Получатель</Label>
            <Select
              value={form.recipient}
              onValueChange={(value) => setForm((prev) => ({ ...prev, recipient: value as RecipientMode }))}
            >
              <SelectTrigger id="notification-recipient" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="user">Один пользователь</SelectItem>
                <SelectItem value="all">Все пользователи</SelectItem>
              </SelectContent>
            </Select>
          </div>
          {form.recipient === "user" ? (
            <div className="flex flex-col gap-2">
              <Label htmlFor="notification-username">Имя пользователя</Label>
              <UsernameAutocomplete
                id="notification-username"
                value={form.username}
                onChange={(username) => setForm((prev) => ({ ...prev, username }))}
              />
            </div>
          ) : null}
          <div className="flex flex-col gap-2">
            <Label htmlFor="notification-title">Заголовок</Label>
            <Input
              id="notification-title"
              value={form.title}
              maxLength={200}
              onChange={(event) => setForm((prev) => ({ ...prev, title: event.target.value }))}
            />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="notification-body">Текст</Label>
            <textarea
              id="notification-body"
              className={textareaClassName}
              value={form.body}
              maxLength={4000}
              rows={4}
              onChange={(event) => setForm((prev) => ({ ...prev, body: event.target.value }))}
            />
          </div>
          <Button type="submit" disabled={createLoading}>
            {createLoading ? <Loader2 className="animate-spin" /> : null}
            Создать
          </Button>
        </form>
      </SectionCard>

      <PaginatedList
        page={items.page}
        pages={items.pages}
        total={items.total}
        loading={loading}
        empty={!items.items.length}
        emptyDescription="Уведомлений пока нет"
        entity="пользователей"
        onPageChange={(page) => {
          setExpandedIds(new Set());
          void loadItems(page);
        }}
      >
        {items.items.map((group) => {
          const open = expandedIds.has(group.user_id);
          const notifications = sortNotificationsNewestFirst(group.notifications);
          const count = notifications.length;

          return (
            <Collapsible
              key={group.user_id}
              open={open}
              onOpenChange={(nextOpen) => setGroupOpen(group.user_id, nextOpen)}
              className="group/collapsible"
            >
              <Card>
                <CollapsibleTrigger asChild>
                  <button
                    type="button"
                    className="flex w-full cursor-pointer items-center gap-3 px-4 text-left"
                    aria-expanded={open}
                  >
                    <div className="min-w-0 flex-1 space-y-1">
                      <CardTitle className="text-base">{group.username || `ID ${group.user_id}`}</CardTitle>
                      <p className="text-sm text-muted-foreground">
                        ID {group.user_id}
                        {" · "}
                        {count} {pluralRu(count, "уведомление", "уведомления", "уведомлений")}
                        {" · "}
                        последнее {formatDate(group.latest_created_at)}
                      </p>
                    </div>
                    <ChevronRight
                      className="size-4 shrink-0 text-muted-foreground transition-transform group-data-[state=open]/collapsible:rotate-90"
                      aria-hidden
                    />
                  </button>
                </CollapsibleTrigger>
                <CollapsibleContent>
                  <CardContent className="flex flex-col gap-3 pt-2">
                    {notifications.map((item) => (
                      <div key={item.id} className="rounded-lg border p-3">
                        <div className="flex items-start justify-between gap-2">
                          <p className="min-w-0 flex-1 font-medium break-all">{item.title}</p>
                          <Button
                            type="button"
                            variant="outline"
                            size="icon-sm"
                            aria-label="Изменить"
                            onClick={() => openEdit(item)}
                          >
                            <Pencil />
                          </Button>
                        </div>
                        <p className="mt-2 select-text whitespace-pre-wrap text-sm text-foreground">{item.body}</p>
                        <p className="mt-2 text-sm text-muted-foreground">Создано: {formatDate(item.created_at)}</p>
                      </div>
                    ))}
                  </CardContent>
                </CollapsibleContent>
              </Card>
            </Collapsible>
          );
        })}
      </PaginatedList>

      <Dialog open={Boolean(editing)} onOpenChange={(open) => !open && setEditing(null)}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Изменить уведомление</DialogTitle>
          </DialogHeader>
          <form className="flex flex-col gap-4" onSubmit={onSaveEdit}>
            {editing ? (
              <p className="text-sm text-muted-foreground">
                Пользователь: <span className="text-foreground">{editing.username}</span>
              </p>
            ) : null}
            <div className="flex flex-col gap-2">
              <Label htmlFor="edit-notification-title">Заголовок</Label>
              <Input
                id="edit-notification-title"
                value={editForm.title}
                maxLength={200}
                onChange={(event) => setEditForm((prev) => ({ ...prev, title: event.target.value }))}
              />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="edit-notification-body">Текст</Label>
              <textarea
                id="edit-notification-body"
                className={textareaClassName}
                value={editForm.body}
                maxLength={4000}
                rows={4}
                onChange={(event) => setEditForm((prev) => ({ ...prev, body: event.target.value }))}
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setEditing(null)}>
                Отмена
              </Button>
              <Button type="submit" disabled={editLoading}>
                {editLoading ? <Loader2 className="animate-spin" /> : null}
                Сохранить
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
