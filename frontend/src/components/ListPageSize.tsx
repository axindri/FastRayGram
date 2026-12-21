import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

export function ListPageSize({ limit, onChange }: { limit: number; onChange: (limit: number) => void }) {
  return (
    <div className="flex items-center gap-2 text-sm text-muted-foreground">
      <span>На странице</span>
      <Select value={String(limit)} onValueChange={(value) => onChange(Number(value))}>
        <SelectTrigger size="sm" aria-label="Записей на странице"><SelectValue /></SelectTrigger>
        <SelectContent><SelectGroup>
          {[5, 10, 20, 50].map((size) => <SelectItem key={size} value={String(size)}>{size}</SelectItem>)}
        </SelectGroup></SelectContent>
      </Select>
    </div>
  );
}
