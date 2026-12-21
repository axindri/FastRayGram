import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from "@/components/ui/table";
import { RefreshCw } from "lucide-react";
import { useCallback, useEffect, useState, type ReactNode } from "react";

import { fetchChallenges } from "@/features/security/api";
import { PaginatedList } from "@/components/PaginatedList";
import { SectionCard } from "@/components/SectionCard";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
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
  const [listError, setListError] = useState(false);
  const load = useCallback(async (page: number) => {
    setLoading(true);
      setListError(false);
    try {
      setData(await fetchPage(page, 20));
    } catch {
        setListError(true);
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
          error={listError}
          onRetry={() => void load(data.page)}
        empty={data.items.length === 0}
        emptyDescription="Записей нет"
        entity="записей"
        onPageChange={(page) => void load(page)}
      >
        <Table>
            <TableHeader>
              <TableRow>
                {headers.map((header) => <TableHead key={header} scope="col">{header}</TableHead>)}
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.items.map((item) => (
                <TableRow key={rowKey(item)}>
                  {cells(item).map((cell, index) => <TableCell key={headers[index]}>{cell}</TableCell>)}
                </TableRow>
              ))}
            </TableBody>
          </Table>
      </PaginatedList>
    </SectionCard>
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
