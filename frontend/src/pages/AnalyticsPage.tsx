import { useEffect, useState } from "react";
import { Trash2 } from "lucide-react";
import { toast } from "sonner";
import { ConfirmationContent } from "@/components/ConfirmationContent";
import { AlertDialog, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { Spinner } from "@/components/ui/spinner";
import { resetUserAnalytics } from "@/features/subscriptions/api";
import { PageShell } from "@/components/PageShell";
import { SectionCard } from "@/components/SectionCard";
import { UsernameAutocomplete } from "@/components/UsernameAutocomplete";
import { Button } from "@/components/ui/button";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { request } from "@/shared/api/client";
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts";
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart";

type Row = { id: number; username: string; bytes: number | null; average: number | null; peak: number | null };
const speed = new Intl.NumberFormat("ru-RU", { maximumFractionDigits: 3 });
const chartConfig = { bytes: { label: "Трафик", color: "var(--chart-1)" } } satisfies ChartConfig;
function formatSpeed(value: number | null) {
  return value === null ? "—" : speed.format(value / 1_000_000);
}

export function AnalyticsPage() {
  const [days, setDays] = useState("1");
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<{id: number; username: string} | null>(null);
  const [view, setView] = useState("chart");
  const [rows, setRows] = useState<Row[]>([]);
  const [status, setStatus] = useState("Загрузка…");
  const [resetting, setResetting] = useState(false);
  const [revision, setRevision] = useState(0);

  async function handleReset() {
    if (!selected || resetting) return;
    setResetting(true);
    try {
      await resetUserAnalytics(selected.id);
      setRevision(value => value + 1);
      toast.success(`Аналитика сброшена для ${selected.username}`);
    } catch {
      return;
    } finally {
      setResetting(false);
    }
  }
  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const data = await request<Row[]>(`/api/admin/analytics?days=${days}${selected ? "&user_id=" + selected.id : ""}`);
        if (active) { setRows(data); setStatus(""); }
      } catch {
        if (active) setStatus("Не удалось загрузить аналитику");
      }
    }
    setStatus("Загрузка…");
    void load();
    const timer = window.setInterval(load, 30000);
    return () => { active = false; window.clearInterval(timer); };
  }, [days, selected, revision]);
  function volume(bytes: number | null) {
    if (bytes === null) return "—";
    if (bytes < 1e6) return speed.format(bytes / 1000) + " КБ";
    if (bytes < 1e9) return speed.format(bytes / 1e6) + " МБ";
    return speed.format(bytes / 1e9) + " ГБ";
  }
  return <PageShell>
    <SectionCard title="Трафик пользователей" hint="Входящий и исходящий трафик за выбранный период.">
      <ToggleGroup type="single" variant="outline" value={days} onValueChange={v => v && setDays(v)} aria-label="Период">
        <ToggleGroupItem value="1">24 часа</ToggleGroupItem><ToggleGroupItem value="7">7 дней</ToggleGroupItem><ToggleGroupItem value="30">30 дней</ToggleGroupItem>
      </ToggleGroup>
      <UsernameAutocomplete id="analytics-user" value={search} onChange={v => { setSearch(v); setSelected(null); }} onSelect={setSelected} />
      {selected && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Button variant="link" onClick={() => {setSelected(null); setSearch("");}}>Вернуться к топу</Button>
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button variant="outline" className="text-destructive" disabled={resetting}>
                {resetting ? <Spinner /> : <Trash2 data-icon="inline-start" />}
                Сбросить аналитику
              </Button>
            </AlertDialogTrigger>
            <ConfirmationContent
              title="Сбросить аналитику?"
              description={<span className="break-words">Замеры трафика и скорости для {selected.username} (ID {selected.id}) за все периоды будут удалены безвозвратно. Счётчики 3X-UI не изменятся.</span>}
              destructive
              disabled={resetting}
              confirmLabel="Сбросить"
              cancelLabel="Отмена"
              onConfirm={handleReset}
            />
          </AlertDialog>
        </div>
      )}
    </SectionCard>
    <SectionCard title={selected ? selected.username : "Топ-10 по трафику"}>
      <ToggleGroup type="single" value={view} onValueChange={v => v && setView(v)} variant="outline" aria-label="Вид аналитики">
        <ToggleGroupItem value="chart">График</ToggleGroupItem><ToggleGroupItem value="table">Таблица</ToggleGroupItem>
      </ToggleGroup>
      {status || !rows.length || rows.every(row => row.bytes === null) ? <p role="status">{status || "За этот период пока нет замеров"}</p> :
        view === "chart" ? <ChartContainer config={chartConfig} className="min-h-[240px] w-full aspect-auto" style={{ height: Math.max(240, rows.length * 42) }} role="img" aria-label={`Трафик пользователей: ${rows.map(row => `${row.username} ${volume(row.bytes)}`).join(", ")}`}>
          <BarChart accessibilityLayer data={rows.map(row => ({ ...row, label: row.username, bytes: row.bytes ?? 0 }))} layout="vertical" margin={{ left: 4, right: 16 }}>
            <CartesianGrid horizontal={false} />
            <XAxis type="number" tickFormatter={value => volume(value)} />
            <YAxis dataKey="label" type="category" width={100} tickLine={false} axisLine={false} tickFormatter={value => value.length > 13 ? `${value.slice(0, 12)}…` : value} />
            <ChartTooltip content={<ChartTooltipContent formatter={value => volume(Number(value))} labelFormatter={(_, payload) => payload?.[0]?.payload?.username ?? ""} />} />
            <Bar dataKey="bytes" fill="var(--color-bytes)" radius={4} />
          </BarChart>
        </ChartContainer> : <Table>
          <TableHeader><TableRow><TableHead>Пользователь</TableHead><TableHead>Трафик</TableHead><TableHead>Средняя, Мбит/с</TableHead><TableHead>Пик, Мбит/с</TableHead></TableRow></TableHeader>
          <TableBody>{rows.map(row => <TableRow key={row.id}><TableCell>{row.username} · {row.id}</TableCell><TableCell>{volume(row.bytes)}</TableCell><TableCell>{formatSpeed(row.average)}</TableCell><TableCell>{formatSpeed(row.peak)}</TableCell></TableRow>)}</TableBody>
        </Table>}
    </SectionCard>
  </PageShell>;
}
