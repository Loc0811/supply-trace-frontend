import { ChevronLeft, ChevronRight } from 'lucide-react';

interface PaginationProps {
  /** 0-indexed page matching Spring PageResponse */
  page: number;
  totalPages: number;
  onPageChange: (nextPage: number) => void;
}

function buildPages(current: number, total: number): Array<number | '...'> {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i);
  const pages: Array<number | '...'> = [0];
  const start = Math.max(1, current - 1);
  const end = Math.min(total - 2, current + 1);
  if (start > 1) pages.push('...');
  for (let i = start; i <= end; i += 1) pages.push(i);
  if (end < total - 2) pages.push('...');
  pages.push(total - 1);
  return pages;
}

export function Pagination({ page, totalPages, onPageChange }: PaginationProps) {
  if (totalPages <= 1) return null;

  const items = buildPages(page, totalPages);

  return (
    <div className="flex items-center justify-center gap-1.5 mt-6">
      <button
        type="button"
        onClick={() => onPageChange(Math.max(0, page - 1))}
        disabled={page <= 0}
        className="p-2 rounded-xl text-on-surface-variant hover:bg-surface-container-high disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
        aria-label="Trang trước"
      >
        <ChevronLeft size={18} />
      </button>

      {items.map((item, idx) =>
        item === '...' ? (
          <span key={`dots-${idx}`} className="w-8 text-center text-on-surface-variant text-sm">
            …
          </span>
        ) : (
          <button
            type="button"
            key={item}
            onClick={() => onPageChange(item)}
            className={`w-9 h-9 rounded-xl text-sm font-bold transition-all ${
              page === item
                ? 'bg-primary text-on-primary shadow-md shadow-primary/20'
                : 'text-on-surface-variant hover:bg-surface-container-high'
            }`}
          >
            {item + 1}
          </button>
        ),
      )}

      <button
        type="button"
        onClick={() => onPageChange(Math.min(totalPages - 1, page + 1))}
        disabled={page >= totalPages - 1}
        className="p-2 rounded-xl text-on-surface-variant hover:bg-surface-container-high disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
        aria-label="Trang sau"
      >
        <ChevronRight size={18} />
      </button>
    </div>
  );
}
