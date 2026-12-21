import { ChevronRight } from "lucide-react";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";

import { createNotification, fetchAdminNotifications } from "@/api";
import { PaginatedList } from "@/components/PaginatedList";
import { SectionCard } from "@/components/SectionCard";
import { UsernameAutocomplete } from "@/components/UsernameAutocomplete";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardTitle } from "@/components/ui/card";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import type { Paginated, UserNotification, UserNotificationGroup } from "@/types";
import { formatDate } from "@/utils/datetime";
import { emptyPaginated } from "@/utils/pagination";

type RecipientMode = "user" | "all";

type FormState = {
  recipient: RecipientMode;
  username: string;
  title: string;
  body: string;
};

const NOTIFICATION_TITLE_MAX_LENGTH = 80;
const NOTIFICATION_PERSONAL_BODY_MAX_LENGTH = 1000;
const NOTIFICATION_BROADCAST_BODY_MAX_LENGTH = 200;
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

function CharacterCount({ value, max }: { value: number; max: number }) {
  return (
    <span className="text-xs tabular-nums text-muted-foreground" aria-live="polite">
      {value} / {max}
    </span>
  );
}

const TELEGRAM_ERRORS: Record<string, string> = {
  telegram_400: "Чат недоступен",
  telegram_403: "Бот заблокирован или чат недоступен",
  disabled: "Доставка отключена",
  binding_changed: "Привязка Telegram изменилась",
  subscription_changed: "Срок подписки изменился",
  subscription_expired: "Срок подписки истёк",
  subscription_superseded: "Напоминание устарело",
};

function TelegramDelivery({ item }: { item: UserNotification }) {
  if (item.telegram_sent_at) {
    return <p className="text-sm text-muted-foreground">Telegram · отправлено {formatDate(item.telegram_sent_at)}</p>;
  }
  if (item.telegram_failed_at) {
    const reason = TELEGRAM_ERRORS[item.telegram_error ?? ""] ?? "Не доставлено";
    return <p className="text-sm text-muted-foreground">Telegram · {reason} · {formatDate(item.telegram_failed_at)}</p>;
  }
  return <p className="text-sm text-muted-foreground">Telegram · {item.telegram_pending ? "Ожидает отправки" : "Нет данных об отправке"}</p>;
}

export function NotificationsPage() {
  const [form, setForm] = useState<FormState>(emptyForm);
  const [createLoading, setCreateLoading] = useState(false);
  const [items, setItems] = useState<Paginated<UserNotificationGroup>>(() => emptyPaginated(20));
  const [loading, setLoading] = useState(false);
  const [expandedIds, setExpandedIds] = useState<Set<number>>(() => new Set());
  const bodyMaxLength = form.recipient === "user"
    ? NOTIFICATION_PERSONAL_BODY_MAX_LENGTH
    : NOTIFICATION_BROADCAST_BODY_MAX_LENGTH;

  const loadItems = useCallback(
    async (page: number) => {
      setLoading(true);
      try {
        setItems(await fetchAdminNotifications(page, items.limit));
      } catch {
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
    if (body.length > bodyMaxLength) {
      toast.error(`Текст уведомления должен быть не длиннее ${bodyMaxLength} символов`);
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
    } catch {
    } finally {
      setCreateLoading(false);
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
    <div className="flex w-full min-w-0 flex-col gap-6">
      <SectionCard title="Создать уведомление" hint="Отправьте сообщение одному пользователю или всем сразу">
        <form onSubmit={onCreate}>
          <FieldGroup className="gap-4">
            <Field>
              <FieldLabel htmlFor="notification-recipient">Получатель</FieldLabel>
              <Select
                value={form.recipient}
                onValueChange={(value) => setForm((prev) => ({ ...prev, recipient: value as RecipientMode }))}
              >
                <SelectTrigger id="notification-recipient" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    <SelectItem value="user">Один пользователь</SelectItem>
                    <SelectItem value="all">Все пользователи</SelectItem>
                  </SelectGroup>
                </SelectContent>
              </Select>
            </Field>
            {form.recipient === "user" ? (
              <Field>
                <FieldLabel htmlFor="notification-username">Имя пользователя</FieldLabel>
                <UsernameAutocomplete
                  id="notification-username"
                  value={form.username}
                  onChange={(username) => setForm((prev) => ({ ...prev, username }))}
                />
              </Field>
            ) : null}
            <Field>
              <div className="flex items-center justify-between gap-2">
                <FieldLabel htmlFor="notification-title">Заголовок</FieldLabel>
                <CharacterCount value={form.title.length} max={NOTIFICATION_TITLE_MAX_LENGTH} />
              </div>
              <Input
                id="notification-title"
                value={form.title}
                maxLength={NOTIFICATION_TITLE_MAX_LENGTH}
                onChange={(event) => setForm((prev) => ({ ...prev, title: event.target.value }))}
              />
              <FieldDescription>Не больше {NOTIFICATION_TITLE_MAX_LENGTH} символов.</FieldDescription>
            </Field>
            <Field>
              <div className="flex items-center justify-between gap-2">
                <FieldLabel htmlFor="notification-body">Текст</FieldLabel>
                <CharacterCount value={form.body.length} max={bodyMaxLength} />
              </div>
              <Textarea
                id="notification-body"
                value={form.body}
                  maxLength={bodyMaxLength}
                rows={4}
                onChange={(event) => setForm((prev) => ({ ...prev, body: event.target.value }))}
              />
                <FieldDescription>Не больше {bodyMaxLength} символов.</FieldDescription>
            </Field>
            <Field orientation="horizontal">
              <Button type="submit" disabled={createLoading}>
                {createLoading ? <Spinner data-icon="inline-start" /> : null}
                Создать
              </Button>
            </Field>
          </FieldGroup>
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
                    <div className="flex min-w-0 flex-1 flex-col gap-1">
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
                        <p className="min-w-0 flex-1 font-medium break-all">{item.title}</p>
                        <p className="mt-2 select-text whitespace-pre-wrap text-sm text-foreground">{item.body}</p>
                        <p className="mt-2 text-sm text-muted-foreground">Создано: {formatDate(item.created_at)}</p>
                        <TelegramDelivery item={item} />
                      </div>
                    ))}
                  </CardContent>
                </CollapsibleContent>
              </Card>
            </Collapsible>
          );
        })}
      </PaginatedList>

    </div>
  );
}
