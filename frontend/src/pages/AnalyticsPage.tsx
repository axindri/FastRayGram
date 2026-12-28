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
import { Bar, BarChart, CartesianGrid, Line, LineChart, XAxis, YAxis } from "recharts";
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart";

type Point = {
  label: string;
  downloaded: number | null;
  uploaded: number | null;
  unknown: number | null;
  average: number | null;
  peak: number | null;
};
type Row = Omit<Point, "label"> & {
  id: number;
  username: string;
  bytes: number | null;
  history: Point[] | null;
};

const number = new Intl.NumberFormat("ru-RU", { maximumFractionDigits: 3 });
const chartConfig = {
  downloaded: { label: "Скачано", color: "var(--chart-1)" },
  uploaded: { label: "Отправлено", color: "var(--chart-2)" },
  unknown: { label: "Без разбивки", color: "var(--muted-foreground)" },
  average: { label: "Средняя", color: "var(--chart-1)" },
  peak: { label: "Пиковая", color: "var(--chart-2)" },
} satisfies ChartConfig;
type Metric = keyof typeof chartConfig;

function formatSpeed(value: number | null) {
  return value === null ? "—" : number.format(value / 1_000_000);
}

function volume(bytes: number | null) {
  if (bytes === null) return "—";
  if (bytes < 1000) return number.format(bytes) + " Б";
  if (bytes < 1e6) return number.format(bytes / 1000) + " КБ";
  if (bytes < 1e9) return number.format(bytes / 1e6) + " МБ";
  if (bytes < 1e12) return number.format(bytes / 1e9) + " ГБ";
  return number.format(bytes / 1e12) + " ТБ";
}

function AnalyticsChart({ data, timeline, speed }: { data: Point[]; timeline: boolean; speed: boolean }) {
  const metrics: Metric[] = speed ? ["average", "peak"] : ["downloaded", "uploaded", "unknown"];
  const visible = metrics.filter(key => data.some(point => point[key] != null));
  const title = speed ? "Скорость, Мбит/с" : "Объём трафика";
  const format = speed ? formatSpeed : volume;
  const axes = <>
    <CartesianGrid horizontal={timeline} vertical={!timeline} />
    {timeline ? <>
      <XAxis dataKey="label" axisLine={false} tickLine={false} minTickGap={16}
        tickFormatter={label => label.split(" ").at(-1)} />
      <YAxis width={74} axisLine={false} tickLine={false} tickFormatter={format} />
    </> : <>
      <XAxis type="number" tickCount={3} minTickGap={16} tickFormatter={format} />
      <YAxis type="category" dataKey="label" width={86} interval={0} axisLine={false} tickLine={false}
        tickFormatter={label => label.length > 11 ? label.slice(0, 10) + "…" : label} />
    </>}
    <ChartTooltip content={<ChartTooltipContent
      labelFormatter={(_, payload) => payload[0]?.payload.label}
      formatter={(value, name) => (
        <div className="flex w-full justify-between gap-4" key={name}>
          <span>{chartConfig[name as Metric].label}</span>
          <strong className="tabular-nums">{format(Number(value))}{speed && " Мбит/с"}</strong>
        </div>
      )}
    />} />
  </>;
  return <section className="grid min-w-0 gap-3" aria-label={title}>
    <h3 className="text-sm font-medium">{title}</h3>
    <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
      {visible.map(key => <span key={key} className="flex items-center gap-1.5">
        <span className="size-2.5 rounded-sm" style={{ backgroundColor: chartConfig[key].color }} />
        {chartConfig[key].label}
      </span>)}
    </div>
    <ChartContainer config={chartConfig} className="aspect-auto w-full min-w-0"
      style={{ height: timeline ? 230 : Math.max(128, data.length * (speed ? 42 : 34) + 36) }}>
      {timeline && speed ?
        <LineChart accessibilityLayer data={data} margin={{ right: 20 }}>
          {axes}
          {visible.map(key => <Line key={key} dataKey={key} stroke={chartConfig[key].color}
            strokeWidth={2} dot={{ r: 2 }} isAnimationActive={false} />)}
        </LineChart> :
        <BarChart accessibilityLayer data={data} layout={timeline ? "horizontal" : "vertical"} margin={{ right: 20 }}>
          {axes}
          {visible.map(key => <Bar key={key} dataKey={key} stackId={speed ? undefined : "traffic"}
            fill={chartConfig[key].color} maxBarSize={speed ? 12 : 24} radius={3} isAnimationActive={false} />)}
        </BarChart>}
    </ChartContainer>
  </section>;
}

function AnalyticsCharts({ rows, selected, days }: { rows: Row[]; selected: boolean; days: string }) {
  const user = rows[0];
  const data = selected ? user.history ?? [] : rows.map(row => ({ ...row, label: row.username }));
  return <div className="grid min-w-0 gap-6">
    {selected && <>
      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[["Скачано", volume(user.downloaded)], ["Отправлено", volume(user.uploaded)],
          ["Средняя", formatSpeed(user.average) + " Мбит/с"], ["Пиковая", formatSpeed(user.peak) + " Мбит/с"]]
          .map(([label, value]) => <div key={label}>
            <dt className="text-xs text-muted-foreground">{label}</dt>
            <dd className="text-sm font-semibold tabular-nums">{value}</dd>
          </div>)}
      </dl>
      <p className="text-xs text-muted-foreground">{days === "1" ? "По часам" : "По дням"} · МСК · Только периоды с замерами</p>
    </>}
    <AnalyticsChart data={data} timeline={selected} speed={false} />
    <AnalyticsChart data={data} timeline={selected} speed />
    <p className="text-xs text-muted-foreground">Пик — максимальная скорость за один замер, обычно около 30 секунд.</p>
  </div>;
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
        <ToggleGroupItem value="chart">Графики</ToggleGroupItem><ToggleGroupItem value="table">Таблица</ToggleGroupItem>
      </ToggleGroup>
      {status || !rows.length || rows.every(row => row.bytes === null) ? <p role="status">{status || "За этот период пока нет замеров"}</p> :
        view === "chart" ? <AnalyticsCharts rows={rows} selected={!!selected} days={days} /> : <Table>
          <TableHeader><TableRow><TableHead>Пользователь</TableHead><TableHead>Всего</TableHead><TableHead>Скачано</TableHead><TableHead>Отправлено</TableHead><TableHead>Средняя, Мбит/с</TableHead><TableHead>Пик, Мбит/с</TableHead></TableRow></TableHeader>
          <TableBody>{rows.map(row => <TableRow key={row.id}><TableCell>{row.username} · {row.id}</TableCell><TableCell>{volume(row.bytes)}</TableCell><TableCell>{volume(row.downloaded)}</TableCell><TableCell>{volume(row.uploaded)}</TableCell><TableCell>{formatSpeed(row.average)}</TableCell><TableCell>{formatSpeed(row.peak)}</TableCell></TableRow>)}</TableBody>
        </Table>}
    </SectionCard>
  </PageShell>;
}
