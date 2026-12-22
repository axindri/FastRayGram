import { AlertDialog } from "@/components/ui/alert-dialog";
import { ConfirmationContent } from "@/components/ConfirmationContent";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useSearchParams } from "react-router-dom";
import { CountedField } from "@/components/CountedField";
import { PageShell } from "@/components/PageShell";
import { TableIconAction } from "@/components/TableIconAction";
import { Eye, RefreshCw, UserRound, UsersRound } from "lucide-react";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";

import { createNotification, fetchAdminNotifications } from "@/features/notifications/api";
import { PaginatedList } from "@/components/PaginatedList";
import { SectionCard } from "@/components/SectionCard";
import { UsernameAutocomplete } from "@/components/UsernameAutocomplete";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardTitle, CardHeader, CardDescription, CardFooter } from "@/components/ui/card";
import { ListViewToggle, ResponsiveDataList, type ListViewMode } from "@/components/ResponsiveDataList";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { UserAvatar } from "@/components/UserAvatar";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { Badge } from "@/components/ui/badge";
import { BADGE_STYLES } from "@/lib/badge-styles";
import { Spinner } from "@/components/ui/spinner";
import type { Paginated, UserNotification, UserNotificationGroup } from "@/types";
import { formatDate } from "@/utils/datetime";
import { emptyPaginated } from "@/utils/pagination";
import type { RecipientMode } from "@/enums";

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

function TelegramDelivery({ item, compact = false }: { item: UserNotification; compact?: boolean }) {
  if (item.telegram_sent_at) {
    return (
      <div className="flex flex-wrap items-center gap-2">
        <Badge variant="outline" className={BADGE_STYLES.success}>Доставлено</Badge>
        {!compact ? <span className="text-xs text-muted-foreground">{formatDate(item.telegram_sent_at)}</span> : null}
      </div>
    );
  }
  if (item.telegram_failed_at) {
    const reason = TELEGRAM_ERRORS[item.telegram_error ?? ""] ?? "Не доставлено";
    return (
      <div className="flex flex-wrap items-center gap-2">
        <Badge variant="outline" className={BADGE_STYLES.error}>Не доставлено</Badge>
        {!compact ? <span className="text-xs text-muted-foreground">{reason} · {formatDate(item.telegram_failed_at)}</span> : null}
      </div>
    );
  }
  return <Badge variant="secondary">{item.telegram_pending ? "Ожидает отправки" : "Нет данных"}</Badge>;
}

function NotificationHistoryCard({ group, onOpen }: { group: UserNotificationGroup; onOpen: () => void }) {
  const latest = group.notifications[0];
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex min-w-0 items-center gap-2">
          <UserAvatar username={group.username} />
          <span className="min-w-0 truncate" title={group.username}>{group.username || `ID ${group.user_id}`}</span>
        </CardTitle>
        <CardDescription>ID {group.user_id}</CardDescription>
        <CardAction><Badge variant="secondary">{group.notifications.length} {pluralRu(group.notifications.length, "сообщение", "сообщения", "сообщений")}</Badge></CardAction>
      </CardHeader>
      {latest ? (
        <CardContent className="flex flex-col gap-2">
          <p className="text-xs text-muted-foreground">Последнее сообщение · {formatDate(latest.created_at)}</p>
          <p className="wrap-break-word text-sm font-medium">{latest.title}</p>
          <div className="flex flex-wrap items-center gap-2"><span className="text-xs text-muted-foreground">Telegram</span><TelegramDelivery item={latest} compact /></div>
        </CardContent>
      ) : null}
      <CardFooter><Button variant="outline" size="sm" onClick={onOpen}><Eye data-icon="inline-start" /> Открыть историю</Button></CardFooter>
    </Card>
  );
}

function NotificationDetails({ item }: { item: UserNotification }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{item.title}</CardTitle>
        <CardDescription>{formatDate(item.created_at)}</CardDescription>
      </CardHeader>
      <CardContent><p className="select-text whitespace-pre-wrap wrap-break-word text-sm">{item.body}</p></CardContent>
      <CardFooter className="flex-wrap gap-2">
        <span className="text-xs text-muted-foreground">Telegram</span>
        <TelegramDelivery item={item} />
      </CardFooter>
    </Card>
  );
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
  const [view, setView] = useState<ListViewMode>("table");
  const [detailId, setDetailId] = useState<number | null>(null);
  const detail = items.items.find((group) => group.user_id === detailId);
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
      setDetailId(null);
      setTab("history");
      await loadItems(1);
    } catch {
    } finally {
      setCreateLoading(false);
    }
  };

  return (
    <PageShell>
      <Tabs value={activeTab} onValueChange={setTab}>
        <TabsList variant="line" className="pb-1.5" aria-label="Раздел уведомлений">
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
                <ToggleGroupItem value="user"><UserRound data-icon="inline-start" /> Один пользователь</ToggleGroupItem>
                <ToggleGroupItem value="all"><UsersRound data-icon="inline-start" /> Все пользователи</ToggleGroupItem>
              </ToggleGroup>
            </Field>
            {form.recipient === "user" ? (
              <Field>
                <FieldLabel htmlFor="notification-username">Пользователь</FieldLabel>
                <UsernameAutocomplete
                  id="notification-username"
                  value={form.username}
                  browseUsers
                  placeholder="Выберите пользователя или введите имя / ID"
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
        <TabsContent value="history" className="flex flex-col gap-3 data-[state=inactive]:hidden">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Button size="sm" variant="outline" disabled={loading} onClick={() => void loadItems(items.page)}>
              {loading ? <Spinner /> : <RefreshCw data-icon="inline-start" />} Обновить
            </Button>
            <ListViewToggle value={view} onChange={setView} />
          </div>
          <PaginatedList
            page={items.page} pages={items.pages} total={items.total}
            loading={loading} error={listError} onRetry={() => void loadItems(items.page)}
            empty={!items.items.length} emptyDescription="Уведомлений пока нет" entity="пользователей"
            onPageChange={(page) => { setDetailId(null); void loadItems(page); }}
          >
            <ResponsiveDataList items={items.items} rowKey={(group) => group.user_id} label="История уведомлений" view={view}
              renderCard={(group) => <NotificationHistoryCard key={group.user_id} group={group} onOpen={() => setDetailId(group.user_id)} />}
              columns={[
                { label: "Пользователь", render: (group) => <div className="flex items-center gap-2"><UserAvatar username={group.username} /><div className="min-w-0"><p className="max-w-32 truncate font-medium" title={group.username}>{group.username || `ID ${group.user_id}`}</p><p className="text-xs text-muted-foreground">ID {group.user_id}</p></div></div> },
                { label: "Сообщений", render: (group) => group.notifications.length },
                { label: "Последнее сообщение", render: (group) => <div className="max-w-48"><p className="truncate font-medium" title={group.notifications[0]?.title}>{group.notifications[0]?.title || "—"}</p><p className="text-xs text-muted-foreground">{formatDate(group.latest_created_at)}</p></div> },
                { label: "Telegram", render: (group) => group.notifications[0] ? <TelegramDelivery item={group.notifications[0]} compact /> : "—" },
                { label: "Действия", align: "right", render: (group) => <TableIconAction label={`Открыть уведомления ${group.username || `ID ${group.user_id}`}`} icon={<Eye aria-hidden />} onClick={() => setDetailId(group.user_id)} /> },
              ]} />
          </PaginatedList>
        </TabsContent>
      </Tabs>
      <Sheet open={activeTab === "history" && Boolean(detail)} onOpenChange={(open) => { if (!open) setDetailId(null); }}>
        <SheetContent className="w-full sm:max-w-xl">
          <SheetHeader className="pr-12">
            <SheetTitle>{detail?.username || "История уведомлений"}</SheetTitle>
            <SheetDescription>{detail ? `ID ${detail.user_id} · ${detail.notifications.length} ${pluralRu(detail.notifications.length, "сообщение", "сообщения", "сообщений")}` : "История сообщений пользователя"}</SheetDescription>
          </SheetHeader>
          <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-4 pb-6">
            {detail ? sortNotificationsNewestFirst(detail.notifications).map((item) => <NotificationDetails key={item.id} item={item} />) : null}
          </div>
        </SheetContent>
      </Sheet>
      <AlertDialog open={confirmBroadcast} onOpenChange={setConfirmBroadcast}>
        <ConfirmationContent title="Отправить уведомление всем пользователям?"
          description="После создания сообщение нельзя изменить."
          confirmLabel="Отправить всем" cancelLabel="Отмена"
          onConfirm={() => void submitNotification(true)} />
      </AlertDialog>
    </PageShell>
  );
}
