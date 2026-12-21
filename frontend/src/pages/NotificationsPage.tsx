import { AlertDialog } from "@/components/ui/alert-dialog";
import { ConfirmationContent } from "@/components/ConfirmationContent";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useSearchParams } from "react-router-dom";
import { CountedField } from "@/components/CountedField";
import { PageShell } from "@/components/PageShell";
import { ChevronRight } from "lucide-react";
import { Fragment, useCallback, useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";

import { createNotification, fetchAdminNotifications } from "@/api";
import { PaginatedList } from "@/components/PaginatedList";
import { SectionCard } from "@/components/SectionCard";
import { UsernameAutocomplete } from "@/components/UsernameAutocomplete";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardTitle, CardHeader, CardDescription } from "@/components/ui/card";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { Badge } from "@/components/ui/badge";
import { Item, ItemContent, ItemTitle, ItemDescription, ItemHeader, ItemFooter, ItemGroup, ItemSeparator } from "@/components/ui/item";
import { BADGE_STYLES } from "@/lib/badge-styles";
import { Spinner } from "@/components/ui/spinner";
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
    return (
      <div className="flex flex-wrap items-center gap-2">
        <Badge variant="outline" className={BADGE_STYLES.success}>Telegram · доставлено</Badge>
        <span className="text-xs text-muted-foreground">{formatDate(item.telegram_sent_at)}</span>
      </div>
    );
  }
  if (item.telegram_failed_at) {
    const reason = TELEGRAM_ERRORS[item.telegram_error ?? ""] ?? "Не доставлено";
    return (
      <div className="flex flex-wrap items-center gap-2">
        <Badge variant="outline" className={BADGE_STYLES.error}>Telegram · не доставлено</Badge>
        <span className="text-xs text-muted-foreground">{reason} · {formatDate(item.telegram_failed_at)}</span>
      </div>
    );
  }
  return <Badge variant="secondary">Telegram · {item.telegram_pending ? "Ожидает отправки" : "Нет данных об отправке"}</Badge>;
}

export function NotificationsPage() {
  const [form, setForm] = useState<FormState>(emptyForm);
  const [createLoading, setCreateLoading] = useState(false);
  const [confirmBroadcast, setConfirmBroadcast] = useState(false);
  const [searchParams, setSearchParams] = useSearchParams();
  const activeTab = searchParams.get("tab") === "history" ? "history" : "create";
  const setTab = (tab: string) => setSearchParams((prev) => {
    const next = new URLSearchParams(prev);
    if (tab === "history") next.set("tab", tab); else next.delete("tab");
    return next;
  });
  const [items, setItems] = useState<Paginated<UserNotificationGroup>>(() => emptyPaginated(20));
  const [loading, setLoading] = useState(true);
  const [listError, setListError] = useState(false);
  const [expandedIds, setExpandedIds] = useState<Set<number>>(() => new Set());
  const bodyMaxLength = form.recipient === "user"
    ? NOTIFICATION_PERSONAL_BODY_MAX_LENGTH
    : NOTIFICATION_BROADCAST_BODY_MAX_LENGTH;

  const loadItems = useCallback(
    async (page: number) => {
      setLoading(true);
      setListError(false);
      try {
        setItems(await fetchAdminNotifications(page, items.limit));
      } catch {
        setListError(true);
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
    await submitNotification(false);
  };

  const submitNotification = async (confirmed: boolean) => {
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

    if (allUsers && !confirmed) {
      setConfirmBroadcast(true);
      return;
    }
    setConfirmBroadcast(false);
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
      setTab("history");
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
    <PageShell>
      <Tabs value={activeTab} onValueChange={setTab}>
        <TabsList aria-label="Раздел уведомлений">
          <TabsTrigger value="create">Создать</TabsTrigger>
          <TabsTrigger value="history">История</TabsTrigger>
        </TabsList>
        <TabsContent value="create">
      <SectionCard title="Создать уведомление" hint="Отправьте сообщение одному пользователю или всем сразу"
        footer={<Button type="submit" form="notification-form" disabled={createLoading}>
          {createLoading ? <Spinner data-icon="inline-start" /> : null}
          Создать
        </Button>}>
        <form id="notification-form" onSubmit={onCreate}>
          <FieldGroup className="gap-4">
            <Field>
              <FieldLabel id="notification-recipient-label">Получатель</FieldLabel>
              <ToggleGroup type="single" variant="outline" spacing={2} value={form.recipient}
                aria-labelledby="notification-recipient-label"
                className="flex-wrap"
                onValueChange={(value) => {
                  if (value === "all" || value === "user") setForm((prev) => ({ ...prev, recipient: value }));
                }}>
                <ToggleGroupItem value="user">Один пользователь</ToggleGroupItem>
                <ToggleGroupItem value="all">Все пользователи</ToggleGroupItem>
              </ToggleGroup>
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
            <CountedField id="notification-title" label="Заголовок" value={form.title} maxLength={NOTIFICATION_TITLE_MAX_LENGTH}
              onChange={(title) => setForm((prev) => ({ ...prev, title }))} />
            <CountedField id="notification-body" label="Текст" value={form.body} maxLength={bodyMaxLength} multiline
              onChange={(body) => setForm((prev) => ({ ...prev, body }))} />
          </FieldGroup>
        </form>
      </SectionCard>
        </TabsContent>
        <TabsContent value="history">
      <PaginatedList
        page={items.page}
        pages={items.pages}
        total={items.total}
        loading={loading}
          error={listError}
          onRetry={() => void loadItems(items.page)}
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
                <CardHeader>
                  <CollapsibleTrigger asChild>
                    <Button variant="ghost" className="h-auto w-full justify-between whitespace-normal text-left">
                      <div className="flex min-w-0 flex-col gap-2">
                        <CardTitle>{group.username || `ID ${group.user_id}`}</CardTitle>
                        <CardDescription>
                          ID {group.user_id}
                          {" · "}
                          {count} {pluralRu(count, "уведомление", "уведомления", "уведомлений")}
                          {" · "}
                          последнее {formatDate(group.latest_created_at)}
                        </CardDescription>
                      </div>
                      <ChevronRight className="transition-transform group-data-[state=open]/collapsible:rotate-90" />
                    </Button>
                  </CollapsibleTrigger>
                </CardHeader>
                <CollapsibleContent>
                  <CardContent>
                    <ItemGroup>
                      {notifications.map((item, index) => (
                        <Fragment key={item.id}>
                          {index > 0 ? <ItemSeparator /> : null}
                          <Item className="px-0">
                            <ItemHeader className="flex-wrap">
                              <ItemTitle className="min-w-0 wrap-break-word">{item.title}</ItemTitle>
                              <ItemDescription>{formatDate(item.created_at)}</ItemDescription>
                            </ItemHeader>
                            <ItemContent className="min-w-0 basis-full">
                              <p className="select-text whitespace-pre-wrap wrap-break-word text-sm">{item.body}</p>
                            </ItemContent>
                            <ItemFooter>
                              <TelegramDelivery item={item} />
                            </ItemFooter>
                          </Item>
                        </Fragment>
                      ))}
                    </ItemGroup>
                  </CardContent>
                </CollapsibleContent>
              </Card>
            </Collapsible>
          );
        })}
      </PaginatedList>
        </TabsContent>
      </Tabs>
      <AlertDialog open={confirmBroadcast} onOpenChange={setConfirmBroadcast}>
        <ConfirmationContent title="Отправить уведомление всем пользователям?"
          description="После создания сообщение нельзя изменить."
          confirmLabel="Отправить всем" cancelLabel="Отмена"
          onConfirm={() => void submitNotification(true)} />
      </AlertDialog>
    </PageShell>
  );
}
