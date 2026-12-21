import { CardMetric } from "@/components/CardMetric";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Separator } from "@/components/ui/separator";
import type { UserStats } from "@/types";

type UserStatsSummaryProps = {
  stats: UserStats | null;
  loading?: boolean;
};

export function UserStatsSummary({ stats, loading = false }: UserStatsSummaryProps) {
  return (
    <Card>
      <CardHeader>
        <CardDescription>Всего на сервере</CardDescription>
        <CardTitle className="text-3xl tabular-nums">
          {loading ? <Skeleton className="h-9 w-24" /> : stats?.total ?? "—"}
        </CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        <Separator />
        <div className="grid grid-cols-2 gap-4">
          <CardMetric label="Пользователи" value={stats?.users ?? "—"} loading={loading} />
          <CardMetric label="Администраторы" value={stats?.admins ?? "—"} loading={loading} />
        </div>
      </CardContent>
    </Card>
  );
}
