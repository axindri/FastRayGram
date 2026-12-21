import { RefreshCw } from "lucide-react";
import { useCallback, useEffect, useState, type ReactNode } from "react";

import { fetchChallenges, fetchRateLimits, fetchTelegramBindings } from "@/api";
import { PaginatedList } from "@/components/PaginatedList";
import { SectionCard } from "@/components/SectionCard";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { BADGE_STYLES } from "@/lib/badge-styles";
import { cn } from "@/lib/utils";
import type { Paginated } from "@/types";
import { formatDate } from "@/utils/datetime";
import { emptyPaginated } from "@/utils/pagination";

type SecurityTableProps<T> = {
  title: string;
  fetchPage: (page: number, limit: number) => Promise<Paginated<T>>;
  headers: string[];
  rowKey: (item: T) => string | number;
  cells: (item: T) => ReactNode[];
};

function SecurityTable<T>({ title, fetchPage, headers, rowKey, cells }: SecurityTableProps<T>) {
  const [data, setData] = useState<Paginated<T>>(() => emptyPaginated(20));
  const [loading, setLoading] = useState(true);
  const load = useCallback(async (page: number) => {
    setLoading(true);
    try {
      setData(await fetchPage(page, 20));
    } catch {
      // API errors are shown by the shared request handler.
    } finally {
      setLoading(false);
    }
  }, [fetchPage]);

  useEffect(() => {
    void load(1);
  }, [load]);

  return (
    <SectionCard
      title={title}
      extra={<Button variant="outline" size="sm" disabled={loading} onClick={() => void load(data.page)}><RefreshCw /> Обновить</Button>}
    >
      <PaginatedList
        page={data.page}
        pages={data.pages}
        total={data.total}
        loading={loading}
        empty={data.items.length === 0}
        emptyDescription="Записей нет"
        entity="записей"
        onPageChange={(page) => void load(page)}
      >
        <div className="w-full min-w-0 overflow-x-auto rounded-md border">
          <table className="w-full text-left text-sm">
            <thead className="border-b bg-muted/50 text-muted-foreground">
              <tr>
                {headers.map((header) => <th key={header} scope="col" className="whitespace-nowrap px-3 py-2 font-medium">{header}</th>)}
              </tr>
            </thead>
            <tbody>
              {data.items.map((item) => (
                <tr key={rowKey(item)} className="border-b last:border-b-0 hover:bg-muted/30">
                  {cells(item).map((cell, index) => <td key={headers[index]} className="whitespace-nowrap px-3 py-3">{cell}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </PaginatedList>
    </SectionCard>
  );
}

export function TelegramBindingsPage() {
  return (
    <SecurityTable
      title="Привязки Telegram"
      fetchPage={fetchTelegramBindings}
      headers={["ID пользователя", "Пользователь", "Telegram ID", "Telegram", "Статус", "Подтверждено"]}
      rowKey={(item) => item.user_id}
      cells={(item) => [
        item.user_id, item.username, item.telegram_id,
        item.telegram_username ? `@${item.telegram_username}` : "—",
        <Badge
          variant="outline"
          className={cn(item.telegram_verified_at ? BADGE_STYLES.success : BADGE_STYLES.warning)}
        >
          {item.telegram_verified_at ? "Подключён" : "Ожидает подтверждения"}
        </Badge>,
        formatDate(item.telegram_verified_at),
      ]}
    />
  );
}

export function ChallengesPage() {
  return (
    <SecurityTable
      title="Challenges"
      fetchPage={fetchChallenges}
      headers={["Действие", "ID субъекта", "Имя субъекта", "Привязанный пользователь", "Статус", "Обновлено", "Действует до"]}
      rowKey={(item) => JSON.stringify([item.action, item.subject])}
      cells={(item) => [
        item.action, item.subject, item.subject_label || "—", item.username || "—",
        <Badge variant={item.active ? "default" : "outline"}>{item.active ? "Активен" : "Истёк"}</Badge>,
        formatDate(item.updated_at), formatDate(item.expires_at),
      ]}
    />
  );
}

export function RateLimitsPage() {
  return (
    <SecurityTable
      title="Лимиты попыток"
      fetchPage={fetchRateLimits}
      headers={["ID пользователя", "Пользователь", "Действие", "Попыток", "Статус", "Сброс"]}
      rowKey={(item) => JSON.stringify([item.user_id, item.action])}
      cells={(item) => [
        item.user_id, item.username, item.action, item.attempts,
        <Badge variant="outline" className={cn(item.active ? BADGE_STYLES.success : BADGE_STYLES.error)}>
          {item.active ? "Период активен" : "Период истёк"}
        </Badge>,
        formatDate(item.reset_at),
      ]}
    />
  );
}
