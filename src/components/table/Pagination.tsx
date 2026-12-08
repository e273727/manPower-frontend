interface PaginationProps {
  page: number;
  pageSize: number;
  total: number;
  onPageChange: (page: number) => void;
}

export function Pagination({ page, pageSize, total, onPageChange }: PaginationProps) {
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const startIdx = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const endIdx = Math.min(total, page * pageSize);

  return (
    <div className="px-gutter-md py-gutter-sm border-t border-outline-variant flex items-center justify-between text-body-sm text-on-surface-variant">
      <span className="tabular-nums">
        {total === 0 ? 'Showing 0 of 0' : `Showing ${startIdx}–${endIdx} of ${total}`}
      </span>
      <div className="flex items-center gap-gutter-xs">
        <button
          type="button"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
          className="px-gutter-sm py-1 rounded border border-outline-variant font-label text-label-sm text-on-surface hover:bg-surface-container-low disabled:text-outline disabled:cursor-not-allowed"
        >
          Previous
        </button>
        <button
          type="button"
          disabled={page >= totalPages}
          onClick={() => onPageChange(page + 1)}
          className="px-gutter-sm py-1 rounded border border-outline-variant font-label text-label-sm text-on-surface hover:bg-surface-container-low disabled:text-outline disabled:cursor-not-allowed"
        >
          Next
        </button>
      </div>
    </div>
  );
}
