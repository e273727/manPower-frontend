import React from 'react';
import { Search } from 'lucide-react';

export interface TableFilterOption {
  key: string;
  label: string;
  value: string;
  options: Array<{ label: string; value: string }>;
  onChange: (value: string) => void;
}

interface TableToolbarProps {
  searchValue?: string;
  searchPlaceholder?: string;
  onSearchChange?: (value: string) => void;
  filters?: TableFilterOption[];
  extra?: React.ReactNode;
}

export function TableToolbar({
  searchValue,
  searchPlaceholder = 'Search records...',
  onSearchChange,
  filters,
  extra,
}: TableToolbarProps) {
  return (
    <div className="p-gutter-md border-b border-outline-variant flex flex-wrap items-center justify-between gap-gutter-md">
      <div className="flex flex-wrap items-center gap-gutter-sm flex-1 min-w-0">
        {onSearchChange ? (
          <div className="relative w-full sm:w-72">
            <Search
              className="w-4 h-4 text-outline absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchValue ?? ''}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder={searchPlaceholder}
              aria-label={searchPlaceholder}
              className="w-full pl-8 pr-gutter-sm py-1.5 text-body-sm bg-surface-container-lowest border border-outline-variant rounded text-on-surface placeholder:text-outline focus:outline-none focus:ring-2 focus:ring-primary focus:border-primary"
            />
          </div>
        ) : null}

        {filters?.map((f) => (
          <select
            key={f.key}
            aria-label={f.label}
            value={f.value}
            onChange={(e) => f.onChange(e.target.value)}
            className="px-gutter-sm py-1.5 text-body-sm bg-surface-container-lowest border border-outline-variant rounded text-on-surface focus:outline-none focus:ring-2 focus:ring-primary"
          >
            {f.options.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        ))}
      </div>

      {extra ? <div className="flex items-center gap-gutter-sm">{extra}</div> : null}
    </div>
  );
}
