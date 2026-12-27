import { LayoutGrid, List } from "lucide-react";
import { useState, type ReactNode } from "react";

import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { cn } from "@/lib/utils";
import type { ListViewMode } from "@/enums";

export type ListColumn<T> = {
  label: string;
  render: (item: T) => ReactNode;
  align?: "right";
};

export type { ListViewMode } from "@/enums";

export function ListViewToggle({ value, onChange }: { value: ListViewMode; onChange: (value: ListViewMode) => void }) {
  return (
    <ToggleGroup type="single" variant="outline" size="sm" value={value} aria-label="Вид списка" className="hidden lg:inline-flex"
      onValueChange={(next) => { if (next === "table" || next === "cards") onChange(next); }}>
      <ToggleGroupItem value="table"><List aria-hidden /> Таблица</ToggleGroupItem>
      <ToggleGroupItem value="cards"><LayoutGrid aria-hidden /> Карточки</ToggleGroupItem>
    </ToggleGroup>
  );
}

export function ResponsiveDataList<T>({ items, columns, rowKey, renderCard, label, view, onOpen }: {
  items: T[];
  columns: ListColumn<T>[];
  rowKey: (item: T) => string | number;
  renderCard: (item: T) => ReactNode;
  label: string;
  view?: ListViewMode;
  onOpen?: (item: T) => void;
}) {
  const wide = useMediaQuery("(min-width: 1024px)");
  const [mode, setMode] = useState<ListViewMode>("table");
  const table = wide && (view ?? mode) === "table";

  return (
    <div className="flex min-w-0 flex-col gap-3">
      {wide && view === undefined ? (
        <div className="flex justify-end">
          <ListViewToggle value={mode} onChange={setMode} />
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
                  <TableRow key={rowKey(item)} tabIndex={onOpen ? 0 : undefined} className={onOpen ? "cursor-pointer" : undefined}
                    onClick={(event) => {
                      if (event.target instanceof Element && event.target.closest("tr") === event.currentTarget && !event.target.closest("button,a,input,[role=menuitem]")) onOpen?.(item);
                    }}
                    onKeyDown={(event) => {
                      if (onOpen && event.target === event.currentTarget && (event.key === "Enter" || event.key === " ")) {
                        event.preventDefault();
                        onOpen(item);
                      }
                    }}>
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
