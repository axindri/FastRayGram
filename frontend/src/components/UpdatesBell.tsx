import { Bell, CheckCheck } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";

import { fetchMyNotifications } from "@/features/notifications/api";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Item, ItemContent, ItemTitle, ItemDescription, ItemFooter, ItemGroup, ItemSeparator } from "@/components/ui/item";
import { Badge } from "@/components/ui/badge";
import { ListEmptyState } from "@/components/ListEmptyState";
import { RequestError } from "@/components/RequestError";
import { Skeleton } from "@/components/ui/skeleton";
import { Fragment } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { formatDate } from "@/utils/datetime";
import type { FeedTab } from "@/enums";
import {
  APP_LAST_READ_KEY,
  PROFILE_LAST_READ_KEY,
  countUnreadFeed,
  fetchChangelog,
  getFeedLastReadId,
  isFeedItemUnread,
  setFeedLastReadId,
  type FeedItem,
} from "@/utils/changelog";

function formatChangelogDate(value: string): string {
  const date = new Date(`${value}T00:00:00`);
  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return date.toLocaleDateString("ru-RU", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

function FeedList({ items, lastReadId, loading, error, emptyText, dateLabel, onReadUntil, onRetry }: {
  items: FeedItem[];
  lastReadId: string | null;
  loading: boolean;
  error: boolean;
  emptyText: string;
  dateLabel: (item: FeedItem) => string;
  onReadUntil: (id: string) => void;
  onRetry: () => void;
}) {
  if (loading && !items.length) {
    return <div className="flex flex-col gap-3 py-4" role="status" aria-label="Загрузка…">
      {[0, 1, 2].map((index) => <Skeleton key={index} className="h-16 w-full" />)}
    </div>;
  }
  if (error && !items.length) return <RequestError onRetry={onRetry} busy={loading} />;
  if (!items.length) return <ListEmptyState description={emptyText} />;
  return (
    <div aria-busy={loading}>
      {error ? <RequestError title="Не удалось обновить уведомления" onRetry={onRetry} busy={loading} /> : null}
      <ItemGroup>
        {items.map((item, index) => {
          const unread = isFeedItemUnread(items, item.id, lastReadId);
          return (
            <Fragment key={item.id}>
              {index > 0 ? <ItemSeparator /> : null}
              <Item className="px-0">
                <ItemContent className="min-w-0 basis-full">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <ItemTitle className="min-w-0 wrap-break-word">{item.title}</ItemTitle>
                    {unread ? <Badge variant="secondary">Новое</Badge> : null}
                  </div>
                  <ItemDescription>{dateLabel(item)}</ItemDescription>
                  <p className="whitespace-pre-wrap wrap-break-word text-sm">{item.body}</p>
                </ItemContent>
                {unread ? <ItemFooter>
                  <Button size="sm" variant="ghost" onClick={() => onReadUntil(item.id)}>Прочитано до этого</Button>
                </ItemFooter> : null}
              </Item>
            </Fragment>
          );
        })}
      </ItemGroup>
    </div>
  );
}

export function UpdatesBell() {
  const [tab, setTab] = useState<FeedTab>("profile");
  const [profileItems, setProfileItems] = useState<FeedItem[]>([]);
  const [appItems, setAppItems] = useState<FeedItem[]>([]);
  const [profileLastReadId, setProfileLastReadId] = useState<string | null>(() => getFeedLastReadId(PROFILE_LAST_READ_KEY));
  const [appLastReadId, setAppLastReadId] = useState<string | null>(() => getFeedLastReadId(APP_LAST_READ_KEY));
  const [open, setOpen] = useState(false);
  const [profileLoading, setProfileLoading] = useState(true);
  const [appLoading, setAppLoading] = useState(true);
  const [profileError, setProfileError] = useState(false);
  const [appError, setAppError] = useState(false);

  const loadProfile = useCallback(async () => {
    setProfileLoading(true);
    setProfileError(false);
    try {
      const rows = await fetchMyNotifications();
      setProfileItems(
        rows.map((row) => ({
          id: String(row.id),
          date: row.created_at,
          title: row.title,
          body: row.body,
        })),
      );
    } catch {
      setProfileError(true);
    } finally {
      setProfileLoading(false);
    }
  }, []);

  const loadApp = useCallback(async () => {
    setAppLoading(true);
    setAppError(false);
    try {
      setAppItems(await fetchChangelog());
    } catch {
      setAppError(true);
    } finally {
      setAppLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadProfile();
    void loadApp();
  }, [loadApp, loadProfile]);

  useEffect(() => {
    if (open) {
      void loadProfile();
    }
  }, [loadProfile, open]);

  const profileUnread = countUnreadFeed(profileItems, profileLastReadId);
  const appUnread = countUnreadFeed(appItems, appLastReadId);
  const totalUnread = profileUnread + appUnread;

  const activeItems = tab === "profile" ? profileItems : appItems;
  const activeUnread = tab === "profile" ? profileUnread : appUnread;
  const activeNewestId = activeItems[0]?.id;

  const markAllRead = useCallback(() => {
    if (!activeNewestId) {
      return;
    }
    if (tab === "profile") {
      setFeedLastReadId(PROFILE_LAST_READ_KEY, activeNewestId);
      setProfileLastReadId(activeNewestId);
      return;
    }
    setFeedLastReadId(APP_LAST_READ_KEY, activeNewestId);
    setAppLastReadId(activeNewestId);
  }, [activeNewestId, tab]);

  const readUntil = useCallback(
    (id: string) => {
      if (tab === "profile") {
        if (!isFeedItemUnread(profileItems, id, profileLastReadId)) return;
        setFeedLastReadId(PROFILE_LAST_READ_KEY, id);
        setProfileLastReadId(id);
        return;
      }
      if (!isFeedItemUnread(appItems, id, appLastReadId)) return;
      setFeedLastReadId(APP_LAST_READ_KEY, id);
      setAppLastReadId(id);
    },
    [tab, profileItems, profileLastReadId, appItems, appLastReadId],
  );

  const badgeLabel = useMemo(() => {
    if (!totalUnread) {
      return "Уведомления";
    }
    return `Уведомления, непрочитанных: ${totalUnread}`;
  }, [totalUnread]);

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button type="button" variant="ghost" size="icon-lg" className="relative" aria-label={badgeLabel}>
          <Bell aria-hidden />
          {totalUnread > 0 ? (
            <Badge variant="destructive" className="absolute -top-1 -right-1 min-w-5 px-1 tabular-nums" aria-hidden>
              {totalUnread > 99 ? "99+" : totalUnread}
            </Badge>
          ) : null}
        </Button>
      </SheetTrigger>
      <SheetContent className="w-full sm:max-w-md">
        <SheetHeader className="pr-12">
          <SheetTitle>Уведомления</SheetTitle>
          <SheetDescription>{totalUnread ? `Непрочитанных: ${totalUnread}` : "Все уведомления прочитаны"}</SheetDescription>
        </SheetHeader>
        <Tabs value={tab} onValueChange={(value) => setTab(value as FeedTab)} className="min-h-0 flex-1">
          <div className="flex flex-col gap-2 px-4">
            <TabsList variant="line" className="pb-1.5" aria-label="Тип уведомлений">
              <TabsTrigger value="profile">Профиль {profileUnread > 0 ? <Badge variant="secondary">{profileUnread}</Badge> : null}</TabsTrigger>
              <TabsTrigger value="app">Приложение {appUnread > 0 ? <Badge variant="secondary">{appUnread}</Badge> : null}</TabsTrigger>
            </TabsList>
            <Button variant="outline" size="sm" className="self-end" disabled={!activeNewestId || activeUnread === 0} onClick={markAllRead}>
              <CheckCheck data-icon="inline-start" aria-hidden /> Прочитать все
            </Button>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-6">
            <TabsContent value="profile">
              <FeedList items={profileItems} lastReadId={profileLastReadId} loading={profileLoading} error={profileError}
                emptyText="Пока нет уведомлений" dateLabel={(item) => formatDate(item.date)} onReadUntil={readUntil} onRetry={() => void loadProfile()} />
            </TabsContent>
            <TabsContent value="app">
              <FeedList items={appItems} lastReadId={appLastReadId} loading={appLoading} error={appError}
                emptyText="Пока нет обновлений" dateLabel={(item) => formatChangelogDate(item.date)} onReadUntil={readUntil} onRetry={() => void loadApp()} />
            </TabsContent>
          </div>
        </Tabs>
      </SheetContent>
    </Sheet>
  );
}
