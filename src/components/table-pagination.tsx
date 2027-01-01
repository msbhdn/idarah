import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { buildPaginationItems, TX_PAGE_SIZES } from "@/modules/keuangan/rules";

export function TablePagination({
  page,
  pageSize,
  totalCount,
  totalPages,
  startItem,
  endItem,
  pageSizeOptions = TX_PAGE_SIZES,
  itemLabel = "data",
  onPageChange,
  onPageSizeChange,
}: {
  page: number;
  pageSize: number;
  totalCount: number;
  totalPages: number;
  startItem: number;
  endItem: number;
  pageSizeOptions?: readonly number[];
  itemLabel?: string;
  onPageChange: (page: number) => void;
  onPageSizeChange: (pageSize: number) => void;
}) {
  const sizeItems = Object.fromEntries(
    pageSizeOptions.map((size) => [String(size), `${size} / halaman`])
  );
  const items = buildPaginationItems(page, totalPages);

  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <p className="text-xs text-muted-foreground tabular-nums">
        Menampilkan {startItem}-{endItem} dari {totalCount} {itemLabel}
      </p>

      <div className="flex flex-wrap items-center gap-3">
        <Select
          items={sizeItems}
          value={String(pageSize)}
          onValueChange={(v) => {
            if (v) onPageSizeChange(Number(v));
          }}
        >
          <SelectTrigger className="w-36" aria-label="Jumlah baris per halaman">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              {pageSizeOptions.map((size) => (
                <SelectItem key={size} value={String(size)}>
                  {size} / halaman
                </SelectItem>
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>

        <nav aria-label="Paginasi" className="flex items-center gap-1">
          <Button
            variant="outline"
            size="icon-sm"
            disabled={page <= 1}
            onClick={() => onPageChange(page - 1)}
            aria-label="Halaman sebelumnya"
          >
            <ChevronLeft />
          </Button>
          {items.map((item, idx) =>
            item === "ellipsis" ? (
              <span key={`ellipsis-${idx}`} className="px-1.5 text-xs text-muted-foreground">
                ...
              </span>
            ) : (
              <Button
                key={item}
                variant={item === page ? "default" : "outline"}
                size="icon-sm"
                className="tabular-nums"
                aria-label={`Halaman ${item}`}
                aria-current={item === page ? "page" : undefined}
                onClick={() => onPageChange(item)}
              >
                {item}
              </Button>
            )
          )}
          <Button
            variant="outline"
            size="icon-sm"
            disabled={page >= totalPages}
            onClick={() => onPageChange(page + 1)}
            aria-label="Halaman berikutnya"
          >
            <ChevronRight />
          </Button>
        </nav>
      </div>
    </div>
  );
}
