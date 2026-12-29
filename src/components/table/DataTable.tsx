import React from 'react';
import { Skeleton } from '../ui/Skeleton';
import { Pagination } from './Pagination';
import { TableFilterOption, TableToolbar } from './TableToolbar';

export interface DataTableColumn<T> {
  key: string;
  header: string;
  align?: 'left' | 'right';
  nowrap?: boolean;
  render: (row: T) => React.ReactNode;
}

export type DataTableFilter = TableFilterOption;

interface DataTableProps<T> {
  columns: DataTableColumn<T>[];
  data: T[];
  rowKey: (row: T) => string | number;
  loading?: boolean;
  emptyMessage?: string;
  searchValue?: string;
  searchPlaceholder?: string;
  onSearchChange?: (value: string) => void;
  filters?: DataTableFilter[];
  page?: number;
  pageSize?: number;
  total?: number;
  onPageChange?: (page: number) => void;
  toolbarExtra?: React.ReactNode;
}

export function DataTable<T>({
  columns,
  data,
  rowKey,
  loading = false,
  emptyMessage = 'No records match the current filters.',
  searchValue,
  searchPlaceholder = 'Search records...',
  onSearchChange,
  filters,
  page = 1,
  pageSize = 20,
  total,
  onPageChange,
  toolbarExtra,
}: DataTableProps<T>) {
  const totalCount = total ?? data.length;
  const showToolbar = Boolean(onSearchChange || (filters && filters.length > 0) || toolbarExtra);

  return (
    <div className="bg-surface-container-lowest border border-outline-variant rounded overflow-hidden">
      {showToolbar ? (
        <TableToolbar
          searchValue={searchValue}
          searchPlaceholder={searchPlaceholder}
          onSearchChange={onSearchChange}
          filters={filters}
          extra={toolbarExtra}
        />
      ) : null}

      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead className="bg-surface-container-low border-b border-outline-variant sticky top-0 z-10">
            <tr>
              {columns.map((col) => (
                <th
                  key={col.key}
                  scope="col"
                  className={`px-3 lg:px-gutter-md py-gutter-sm font-label text-label-md text-on-surface-variant ${
                    col.align === 'right' ? 'text-right' : 'text-left'
                  } ${col.nowrap ? 'whitespace-nowrap' : ''}`}
                >
                  {col.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-outline-variant">
            {loading ? (
              Array.from({ length: 6 }).map((_, rowIdx) => (
                <tr key={`skeleton-${rowIdx}`} aria-hidden="true">
                  {columns.map((col, colIdx) => (
                    <td key={col.key} className="px-3 lg:px-gutter-md py-3">
                      <Skeleton
                        className={`h-4 ${
                          col.align === 'right'
                            ? 'w-14 ml-auto'
                            : colIdx === 0
                              ? 'w-24'
                              : colIdx === 1
                                ? 'w-44 max-w-full'
                                : 'w-28 max-w-full'
                        }`}
                      />
                    </td>
                  ))}
                </tr>
              ))
            ) : data.length === 0 ? (
              <tr>
                <td
                  colSpan={columns.length}
                  className="px-gutter-md py-gutter-xl text-center font-body text-body-md text-on-surface-variant"
                >
                  {emptyMessage}
                </td>
              </tr>
            ) : (
              data.map((row) => (
                <tr key={rowKey(row)} className="hover:bg-surface-container-low transition-colors duration-state-change">
                  {columns.map((col) => (
                    <td
                      key={col.key}
                      className={`px-3 lg:px-gutter-md py-2.5 font-body text-body-sm text-on-surface ${
                        col.align === 'right' ? 'text-right' : 'text-left'
                      } ${col.nowrap ? 'whitespace-nowrap' : ''}`}
                    >
                      {col.render(row)}
                    </td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {onPageChange ? (
        <Pagination page={page} pageSize={pageSize} total={totalCount} onPageChange={onPageChange} />
      ) : null}
    </div>
  );
}
