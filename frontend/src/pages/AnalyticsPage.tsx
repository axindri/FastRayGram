import { useEffect, useState } from "react";
import { Trash2 } from "lucide-react";
import { toast } from "sonner";
import { ConfirmationContent } from "@/components/ConfirmationContent";
import { AlertDialog, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { Spinner } from "@/components/ui/spinner";
import { resetUserAnalytics } from "@/features/subscriptions/api";
import { PageShell } from "@/components/PageShell";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { UsernameAutocomplete } from "@/components/UsernameAutocomplete";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { request } from "@/shared/api/client";
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts";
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
  bytes: { label: "Всего", color: "var(--chart-1)" },
  average: { label: "Средняя", color: "var(--chart-1)" },
  peak: { label: "Пиковая", color: "var(--chart-2)" },
} satisfies ChartConfig;
const directions = ["bytes", "downloaded", "uploaded"] as const;
type Direction = typeof directions[number];
type Metric = keyof typeof chartConfig;
type Sample = Point & { bytes: number | null };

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

function MetricBars({ data, metric, timeline }: { data: Sample[]; metric: Metric; timeline: boolean }) {
  const speed = metric === "average" || metric === "peak";
  const horizontal = speed && !timeline;
  const format = (value: number) => speed ? formatSpeed(value) + " Мбит/с" : volume(value);
  const shortLabel = (label: string) => {
    if (timeline && data.length > 25) return label;
    if (timeline) return label.slice(label.lastIndexOf(" ") + 1);
    const limit = horizontal ? 12 : 8;
    return label.length > limit ? label.slice(0, limit - 1) + "…" : label;
  };
  const scrollable = timeline && data.length > 25;
  return <div className="min-w-0 overflow-x-auto" dir={scrollable ? "rtl" : "ltr"}>
    <ChartContainer dir="ltr" config={chartConfig} className="aspect-auto w-full min-w-0"
    style={{ minWidth: scrollable ? data.length * 10 : undefined, height: horizontal ? Math.max(160, data.length * 32) : speed ? 210 : 250 }}>
    <BarChart accessibilityLayer data={data} layout={horizontal ? "vertical" : "horizontal"}
      margin={{ left: 4, right: 8, top: 8 }}>
      <CartesianGrid horizontal={!horizontal} vertical={horizontal} />
      {horizontal ? <>
        <XAxis type="number" hide />
        <YAxis type="category" dataKey="label" width={84} interval={0} tickLine={false}
          axisLine={false} tickFormatter={shortLabel} />
      </> : <>
        <XAxis dataKey="label" tickLine={false} axisLine={false} tickMargin={8}
          minTickGap={12} tickFormatter={shortLabel} />
        <YAxis hide />
      </>}
      <ChartTooltip cursor={{ fill: "var(--muted)" }} content={<ChartTooltipContent
        labelFormatter={(_, payload) => payload[0]?.payload.label}
        formatter={value => <div className="flex w-full justify-between gap-4">
          <span>{chartConfig[metric].label}</span>
          <strong className="tabular-nums">{format(Number(value))}</strong>
        </div>}
      />} />
      <Bar dataKey={metric} fill={chartConfig[metric].color} maxBarSize={horizontal ? 19 : 52}
        radius={4} isAnimationActive={false} />
    </BarChart>
    </ChartContainer>
  </div>;
}

const periods = [
  { query: "minutes=60", label: "1 час", grouping: "По 5 минут" },
  { query: "days=1", label: "24 часа", grouping: "По часам" },
  { query: "days=7", label: "7 дней", grouping: "По часам" },
  { query: "days=30", label: "30 дней", grouping: "По часам" },
];

type Period = typeof periods[number];

function AnalyticsCharts({ rows, selected, period }: { rows: Row[]; selected: boolean; period: Period }) {
  const [direction, setDirection] = useState<Direction>("bytes");
  const data = selected ? (rows[0].history ?? []).map(point => ({
    ...point, bytes: (point.downloaded ?? 0) + (point.uploaded ?? 0) + (point.unknown ?? 0),
  })) : rows.map(row => ({ ...row, label: row.username }));
  const description = selected
    ? `${period.label} · ${period.grouping} · МСК`
    : "Топ-10 по трафику · " + period.label;
  const total = (key: Direction) => rows.some(row => row[key] != null)
    ? rows.reduce((sum, row) => sum + (row[key] ?? 0), 0) : null;
  const unknown = rows.reduce((sum, row) => sum + (row.unknown ?? 0), 0);
  const current = total(direction) === null ? "bytes" : direction;
  return <>
    <Card className="gap-0 overflow-hidden pt-0">
      <CardHeader className="flex flex-col gap-0 border-b p-0 [.border-b]:pb-0 @3xl:flex-row">
        <div className="flex min-w-0 flex-1 flex-col justify-center gap-2 px-6 py-5">
          <CardTitle>Трафик</CardTitle>
          <CardDescription>{description}</CardDescription>
        </div>
        <div className="grid grid-cols-3 divide-x border-t @3xl:border-t-0 @3xl:border-l" role="group" aria-label="Направление трафика">
          {directions.map(key => (
            <button key={key} type="button" aria-pressed={current === key} disabled={total(key) === null}
              onClick={() => setDirection(key)}
              className="flex min-w-0 flex-col justify-center gap-1 px-2 py-4 text-left hover:bg-muted/40 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring disabled:opacity-50 aria-pressed:bg-muted/60 @lg:px-5 @3xl:py-6">
              <span className="text-xs text-muted-foreground">{chartConfig[key].label}</span>
              <span className="text-sm font-bold tabular-nums @lg:text-xl">{volume(total(key))}</span>
            </button>
          ))}
        </div>
      </CardHeader>
      <CardContent className="px-3 pt-4 @lg:px-6">
        <MetricBars data={data} metric={current} timeline={selected} />
      </CardContent>
      {unknown > 0 && <CardFooter className="text-xs text-muted-foreground">
        В общий объём входит {volume(unknown)} без разбивки по направлениям.
      </CardFooter>}
    </Card>
    <div className="grid min-w-0 gap-4 @2xl:grid-cols-2">
      {(["average", "peak"] as const).map(metric => {
        const leader = rows.reduce((best, row) => (row[metric] ?? 0) > (best[metric] ?? 0) ? row : best);
        return <Card key={metric}>
          <CardHeader>
            <CardTitle>{chartConfig[metric].label} скорость</CardTitle>
            <CardDescription>{description}</CardDescription>
          </CardHeader>
          <CardContent>
            <MetricBars data={data} metric={metric} timeline={selected} />
          </CardContent>
          <CardFooter className="mt-auto flex-col items-start gap-1 text-sm">
            <span className="max-w-full truncate font-medium tabular-nums">
              {!selected && leader.username + " · "}{formatSpeed(leader[metric])} Мбит/с
            </span>
            <span className="text-muted-foreground">
              {metric === "peak" ? "Максимум за один замер (≈ 5 мин)" :
                selected ? "Средняя за весь период" : "Самая высокая средняя в топе"}
            </span>
          </CardFooter>
        </Card>;
      })}
    </div>
  </>;
}

export function AnalyticsPage() {
  const [period, setPeriod] = useState(periods[1]);
  function changePeriod(value: string) {
    const next = periods.find(item => item.query === value);
    if (next) setPeriod(next);
  }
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
        const data = await request<Row[]>(`/api/admin/analytics?${period.query}${selected ? "&user_id=" + selected.id : ""}`);
        if (active) { setRows(data); setStatus(""); }
      } catch {
        if (active) setStatus("Не удалось загрузить аналитику");
      }
    }
    setStatus("Загрузка…");
    void load();
    const timer = window.setInterval(load, 5 * 60 * 1000);
    return () => { active = false; window.clearInterval(timer); };
  }, [period, selected, revision]);
  return <PageShell className="@container">
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Select value={period.query} onValueChange={changePeriod}>
          <SelectTrigger aria-label="Период" className="@2xl:hidden"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectGroup>
              {periods.map(item => <SelectItem key={item.query} value={item.query}>{item.label}</SelectItem>)}
            </SelectGroup>
          </SelectContent>
        </Select>
        <ToggleGroup className="hidden @2xl:flex" type="single" variant="outline" value={period.query} onValueChange={changePeriod} aria-label="Период">
          {periods.map(item => <ToggleGroupItem key={item.query} value={item.query}>{item.label}</ToggleGroupItem>)}
        </ToggleGroup>
      <ToggleGroup type="single" value={view} onValueChange={v => v && setView(v)} variant="outline" aria-label="Вид аналитики">
        <ToggleGroupItem value="chart">Графики</ToggleGroupItem><ToggleGroupItem value="table">Таблица</ToggleGroupItem>
      </ToggleGroup>
      </div>
      <UsernameAutocomplete id="analytics-user" value={search} onChange={v => { setSearch(v); setSelected(null); }} onSelect={setSelected} browseUsers placeholder="Выберите пользователя для просмотра и сброса аналитики…" />
    </div>
    {selected && (
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <h2 className="min-w-0 truncate font-semibold">{selected.username} · ID {selected.id}</h2>
          <Button variant="link" onClick={() => { setSelected(null); setSearch(""); }}>Вернуться к топу</Button>
        </div>
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button variant="destructive" disabled={resetting}>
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
      {status || !rows.length || rows.every(row => row.bytes === null) ? <p role="status">{status || "За этот период пока нет замеров"}</p> :
        view === "chart" ? <AnalyticsCharts rows={rows} selected={!!selected} period={period} /> : <Card><CardHeader><CardTitle>{selected ? "За выбранный период" : "Топ-10 по трафику"}</CardTitle></CardHeader><CardContent><Table>
          <TableHeader><TableRow><TableHead>Пользователь</TableHead><TableHead>Всего</TableHead><TableHead>Скачано</TableHead><TableHead>Отправлено</TableHead><TableHead>Средняя, Мбит/с</TableHead><TableHead>Пик, Мбит/с</TableHead></TableRow></TableHeader>
          <TableBody>{rows.map(row => <TableRow key={row.id}><TableCell>{row.username} · {row.id}</TableCell><TableCell>{volume(row.bytes)}</TableCell><TableCell>{volume(row.downloaded)}</TableCell><TableCell>{volume(row.uploaded)}</TableCell><TableCell>{formatSpeed(row.average)}</TableCell><TableCell>{formatSpeed(row.peak)}</TableCell></TableRow>)}</TableBody>
        </Table></CardContent></Card>}
  </PageShell>;
}
