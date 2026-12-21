import { Pagination, PaginationContent, PaginationItem } from "@/components/ui/pagination";
import { Button } from "@/components/ui/button";
import { ChevronLeft, ChevronRight } from "lucide-react";

type PaginationFooterProps = {
  page: number;
  pages: number;
  total: number;
  loading: boolean;
  entity: string;
  onPageChange: (page: number) => void;
};

export function PaginationFooter({ page, pages, total, loading, entity, onPageChange }: PaginationFooterProps) {
  if (total <= 0 || pages <= 1) {
    return null;
  }

  const prevDisabled = page <= 1 || loading;
  const nextDisabled = page >= pages || loading;

  return (
    <Pagination aria-label="Пагинация">
      <PaginationContent className="flex-wrap">
        <PaginationItem>
          <Button variant="outline" size="icon" type="button" aria-label="Предыдущая страница" disabled={prevDisabled} onClick={() => onPageChange(page - 1)}>
            <ChevronLeft aria-hidden />
          </Button>
        </PaginationItem>
        <PaginationItem>
          <span aria-live="polite" className="text-center text-sm tabular-nums text-muted-foreground">
            Страница <span className="text-foreground">{page}</span> из <span className="text-foreground">{pages}</span>
            {" · "}
            <span className="text-foreground">
              {total} {entity}
            </span>
          </span>
        </PaginationItem>
        <PaginationItem>
          <Button variant="outline" size="icon" type="button" aria-label="Следующая страница" disabled={nextDisabled} onClick={() => onPageChange(page + 1)}>
            <ChevronRight aria-hidden />
          </Button>
        </PaginationItem>
      </PaginationContent>
    </Pagination>
  );
}
