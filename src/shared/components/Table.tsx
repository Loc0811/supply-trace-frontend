import type { ComponentProps, Key, ReactNode } from 'react';
import { Button } from './Button';
import { Pagination } from './Pagination';

export interface TableColumn<T> {
  key: string;
  title: ReactNode;
  render: (record: T, index: number) => ReactNode;
  align?: 'left' | 'center' | 'right';
  className?: string;
}

export interface TableProps<T> {
  caption: string;
  columns: readonly TableColumn<T>[];
  /** Already paginated by the server; the table never slices this array. */
  dataSource: readonly T[];
  rowKey: (record: T) => Key;
  onRow?: (record: T, index: number) => ComponentProps<'tr'>;
  loading?: boolean;
  error?: string;
  onRetry?: () => void;
  emptyText?: ReactNode;
  pagination?: ComponentProps<typeof Pagination>;
  className?: string;
}

const alignment = { left: 'text-left', center: 'text-center', right: 'text-right' };

export function Table<T>({ caption, columns, dataSource, rowKey, onRow, loading = false, error,
  onRetry, emptyText = 'Không có dữ liệu.', pagination, className }: TableProps<T>) {
  const showRows = !loading && !error && dataSource.length > 0;

  return (
    <div className={className}>
      <div role="region" aria-label={caption} tabIndex={0}
        className="relative overflow-x-auto rounded-lg border border-outline-variant bg-white focus-visible:outline-2 focus-visible:outline-offset-2">
        <table aria-busy={loading} className="w-full border-collapse text-sm">
          <caption className="sr-only">{caption}</caption>
          <thead className="border-b border-outline-variant bg-surface text-on-surface-variant">
            <tr>{columns.map((column) => (
              <th key={column.key} scope="col" className={['px-4 py-3 font-semibold', alignment[column.align ?? 'left'], column.className].filter(Boolean).join(' ')}>{column.title}</th>
            ))}</tr>
          </thead>
          <tbody className="divide-y divide-outline-variant text-on-surface">
            {showRows ? dataSource.map((record, index) => {
              const { className: rowClassName, ...rowProps } = onRow?.(record, index) ?? {};
              return <tr {...rowProps} key={rowKey(record)} className={['hover:bg-surface/60', rowClassName].filter(Boolean).join(' ')}>
                {columns.map((column) => (
                  <td key={column.key} className={['px-4 py-3', alignment[column.align ?? 'left'], column.className].filter(Boolean).join(' ')}>{column.render(record, index)}</td>
                ))}
              </tr>;
            }) : (
              <tr><td colSpan={Math.max(1, columns.length)} className="px-4 py-10 text-center text-on-surface-variant">
                {loading ? <p role="status">Đang tải dữ liệu…</p> : error ? (
                  <div role="alert" className="flex flex-col items-center gap-3">
                    <p>{error}</p>
                    {onRetry && <Button variant="secondary" onClick={onRetry}>Thử lại</Button>}
                  </div>
                ) : <div role="status">{emptyText}</div>}
              </td></tr>
            )}
          </tbody>
        </table>
      </div>
      {pagination && !loading && !error && <Pagination {...pagination} />}
    </div>
  );
}
