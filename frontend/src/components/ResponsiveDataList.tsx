import { LayoutGrid, List } from "lucide-react";
import { useState, type ReactNode } from "react";

import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { cn } from "@/lib/utils";

export type ListColumn<T> = {
  label: string;
  render: (item: T) => ReactNode;
  align?: "right";
};

export function ResponsiveDataList<T>({ items, columns, rowKey, renderCard, label }: {
  items: T[];
  columns: ListColumn<T>[];
  rowKey: (item: T) => string | number;
  renderCard: (item: T) => ReactNode;
  label: string;
}) {
  const wide = useMediaQuery("(min-width: 1024px)");
  const [mode, setMode] = useState<"table" | "cards">("table");
  const table = wide && mode === "table";

  return (
    <div className="flex min-w-0 flex-col gap-3">
      {wide ? (
        <div className="flex justify-end">
          <ToggleGroup type="single" variant="outline" size="sm" value={mode} aria-label="Вид списка"
            onValueChange={(next) => { if (next === "table" || next === "cards") setMode(next); }}>
            <ToggleGroupItem value="table"><List aria-hidden /> Таблица</ToggleGroupItem>
            <ToggleGroupItem value="cards"><LayoutGrid aria-hidden /> Карточки</ToggleGroupItem>
          </ToggleGroup>
        </div>
      ) : null}
      {table ? (
        <Card>
          <CardContent className="px-3">
            <Table aria-label={label}>
              <TableHeader>
                <TableRow>
                  {columns.map((column) => <TableHead key={column.label} scope="col" className={cn(column.align === "right" && "text-right")}>{column.label}</TableHead>)}
                </TableRow>
              </TableHeader>
              <TableBody>
                {items.map((item) => (
                  <TableRow key={rowKey(item)}>
                    {columns.map((column) => <TableCell key={column.label} className={cn(column.align === "right" && "text-right")}>{column.render(item)}</TableCell>)}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      ) : <div className="flex flex-col gap-3">{items.map(renderCard)}</div>}
    </div>
  );
}
