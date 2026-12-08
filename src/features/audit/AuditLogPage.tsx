import { useCallback, useEffect, useState } from 'react';
import { auditApi } from '../../api/audit.api';
import { extractErrorMessage } from '../../api/client';
import { FormError } from '../../components/form/FormError';
import { DataTable, DataTableColumn } from '../../components/table/DataTable';
import { Button } from '../../components/ui/Button';
import { Modal } from '../../components/ui/Modal';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { useDebounce } from '../../hooks/useDebounce';
import { AppLayout } from '../../layouts/AppLayout';
import { AuditLogRecord } from '../../types';
import { formatDisplayDateTime } from '../../utils/formatDate';

export function AuditLogPage() {
  const [items, setItems] = useState<AuditLogRecord[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search);
  const [actionFilter, setActionFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<AuditLogRecord | null>(null);

  const loadLogs = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await auditApi.list({
        page,
        pageSize: 25,
        ...(debouncedSearch.trim() ? { search: debouncedSearch.trim() } : {}),
        ...(actionFilter ? { action_type: actionFilter } : {}),
      });
      setItems(res.items);
      setTotal(res.total);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [page, debouncedSearch, actionFilter]);

  useEffect(() => {
    void loadLogs();
  }, [loadLogs]);

  const columns: DataTableColumn<AuditLogRecord>[] = [
    {
      key: 'changed_at',
      header: 'Timestamp',
      nowrap: true,
      render: (r) => (
        <span className="text-on-surface-variant tabular-nums">{formatDisplayDateTime(r.changed_at)}</span>
      ),
    },
    {
      key: 'table_name',
      header: 'Table',
      nowrap: true,
      render: (r) => <span className="font-label text-label-md text-on-surface">{r.table_name}</span>,
    },
    {
      key: 'record_id',
      header: 'Record ID',
      nowrap: true,
      render: (r) => <span className="tabular-nums text-on-surface-variant">{r.record_id}</span>,
    },
    {
      key: 'action_type',
      header: 'Action',
      nowrap: true,
      render: (r) => <StatusBadge status={r.action_type} />,
    },
    {
      key: 'changed_by',
      header: 'Actor',
      render: (r) =>
        r.changed_by_user ? (
          <span>
            {r.changed_by_user.employee.employee_name}{' '}
            <span className="text-on-surface-variant">({r.changed_by_user.username})</span>
          </span>
        ) : (
          <span className="text-on-surface-variant">System</span>
        ),
    },
    {
      key: 'ip',
      header: 'IP address',
      nowrap: true,
      render: (r) => <span className="text-on-surface-variant tabular-nums">{r.ip_address || '—'}</span>,
    },
    {
      key: 'details',
      header: 'Snapshot',
      align: 'right',
      nowrap: true,
      render: (r) => (
        <button
          type="button"
          onClick={() => setSelected(r)}
          className="font-label text-label-md text-primary hover:underline"
        >
          Inspect
        </button>
      ),
    },
  ];

  return (
    <AppLayout title="Audit log">
      <div>
        <h2 className="font-headline text-headline-lg text-on-surface">Audit log</h2>
        <p className="font-body text-body-md text-on-surface-variant">
          Immutable trail of create, update, and soft-delete events across all Phase 1 tables.
        </p>
      </div>

      <FormError message={error} />

      <DataTable
        columns={columns}
        data={items}
        rowKey={(r) => r.audit_id}
        loading={loading}
        emptyMessage="No audit log entries match the current filters."
        searchValue={search}
        searchPlaceholder="Search by table, record ID, or username..."
        onSearchChange={(v) => {
          setSearch(v);
          setPage(1);
        }}
        filters={[
          {
            key: 'action_type',
            label: 'Filter by action',
            value: actionFilter,
            onChange: (v) => {
              setActionFilter(v);
              setPage(1);
            },
            options: [
              { label: 'All actions', value: '' },
              { label: 'Insert', value: 'INSERT' },
              { label: 'Update', value: 'UPDATE' },
              { label: 'Soft delete', value: 'SOFT_DELETE' },
              { label: 'Delete', value: 'DELETE' },
            ],
          },
        ]}
        page={page}
        pageSize={25}
        total={total}
        onPageChange={setPage}
      />

      <Modal
        open={Boolean(selected)}
        title={selected ? `Audit #${selected.audit_id} · ${selected.table_name} (#${selected.record_id})` : ''}
        maxWidthClass="max-w-2xl"
        onClose={() => setSelected(null)}
      >
        {selected ? (
          <>
            <div className="flex items-center gap-gutter-sm">
              <StatusBadge status={selected.action_type} />
              <span className="font-body text-body-sm text-on-surface-variant tabular-nums">
                {formatDisplayDateTime(selected.changed_at)}
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md">
              <div className="flex flex-col gap-1.5">
                <span className="font-label text-label-md text-on-surface-variant">Old values</span>
                <pre className="p-gutter-sm bg-surface-container-low border border-outline-variant rounded text-body-sm overflow-x-auto">
                  {selected.old_values ? JSON.stringify(selected.old_values, null, 2) : 'null'}
                </pre>
              </div>
              <div className="flex flex-col gap-1.5">
                <span className="font-label text-label-md text-on-surface-variant">New values</span>
                <pre className="p-gutter-sm bg-surface-container-low border border-outline-variant rounded text-body-sm overflow-x-auto">
                  {selected.new_values ? JSON.stringify(selected.new_values, null, 2) : 'null'}
                </pre>
              </div>
            </div>

            <div className="flex justify-end">
              <Button variant="secondary" onClick={() => setSelected(null)}>
                Close
              </Button>
            </div>
          </>
        ) : null}
      </Modal>
    </AppLayout>
  );
}
