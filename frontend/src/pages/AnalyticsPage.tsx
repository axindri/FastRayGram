import { useEffect, useState } from "react";
import { PageShell } from "@/components/PageShell";
import { SectionCard } from "@/components/SectionCard";
import { Input } from "@/components/ui/input";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { request } from "@/shared/api/client";

type Row = { id: number; username: string; average: number | null; peak: number | null };
const speed = new Intl.NumberFormat("ru-RU", { maximumFractionDigits: 3 });
function formatSpeed(value: number | null) {
  return value === null ? "—" : speed.format(value / 1_000_000);
}

export function AnalyticsPage() {
  const [days, setDays] = useState("1");
  const [search, setSearch] = useState("");
  const [rows, setRows] = useState<Row[]>([]);
  const [status, setStatus] = useState("Загрузка…");
  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const data = await request<Row[]>(`/api/admin/analytics?days=${days}`);
        if (active) { setRows(data); setStatus(""); }
      } catch {
        if (active) setStatus("Не удалось загрузить аналитику");
      }
    }
    setStatus("Загрузка…");
    void load();
    const timer = window.setInterval(load, 60000);
    return () => { active = false; window.clearInterval(timer); };
  }, [days]);
  const query = search.trim().toLowerCase();
  const visible = rows.filter(row => row.username.toLowerCase().includes(query) || String(row.id) === query);
  return <PageShell><SectionCard title="Скорость клиентов" hint="Средняя и максимальная скорость между замерами, Мбит/с.">
    <div className="grid gap-3">
      <ToggleGroup type="single" variant="outline" value={days} onValueChange={v => v && setDays(v)} aria-label="Период">
        <ToggleGroupItem value="1">24 часа</ToggleGroupItem><ToggleGroupItem value="7">7 дней</ToggleGroupItem><ToggleGroupItem value="30">30 дней</ToggleGroupItem>
      </ToggleGroup>
      <Input aria-label="Поиск пользователя" placeholder="Имя или ID пользователя" value={search} onChange={e => setSearch(e.target.value)} />
      {status || !visible.length ? <p role="status">{status || "Пользователи не найдены"}</p> : <Table>
        <TableHeader><TableRow><TableHead>Пользователь</TableHead><TableHead>Средняя</TableHead><TableHead>Максимум</TableHead></TableRow></TableHeader>
        <TableBody>{visible.map(row => <TableRow key={row.id}><TableCell>{row.username} · {row.id}</TableCell><TableCell>{formatSpeed(row.average)}</TableCell><TableCell>{formatSpeed(row.peak)}</TableCell></TableRow>)}</TableBody>
      </Table>}
    </div>
  </SectionCard></PageShell>;
}
