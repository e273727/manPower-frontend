import { useCallback, useEffect, useState } from 'react';
import { Plus } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { extractErrorMessage } from '../../api/client';
import { employeesApi } from '../../api/employees.api';
import { mastersApi } from '../../api/masters.api';
import { FormError } from '../../components/form/FormError';
import { DataTable, DataTableColumn } from '../../components/table/DataTable';
import { Button } from '../../components/ui/Button';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { useDebounce } from '../../hooks/useDebounce';
import { AppLayout } from '../../layouts/AppLayout';
import { EmployeeRecord, MasterItem } from '../../types';
import { formatDisplayDate } from '../../utils/formatDate';
import { formatRoleLabel } from '../../utils/roles';

export function EmployeeListPage() {
  const navigate = useNavigate();
  const [employees, setEmployees] = useState<EmployeeRecord[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search);
  const [unitFilter, setUnitFilter] = useState('');
  const [designationFilter, setDesignationFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [units, setUnits] = useState<MasterItem[]>([]);
  const [designations, setDesignations] = useState<MasterItem[]>([]);

  const loadEmployees = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await employeesApi.list({
        page,
        pageSize: 20,
        ...(debouncedSearch.trim() ? { search: debouncedSearch.trim() } : {}),
        ...(unitFilter ? { unit_id: unitFilter } : {}),
        ...(designationFilter ? { designation_id: designationFilter } : {}),
        ...(statusFilter ? { activity_status: statusFilter } : {}),
      });
      setEmployees(res.items);
      setTotal(res.total);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [page, debouncedSearch, unitFilter, designationFilter, statusFilter]);

  useEffect(() => {
    void loadEmployees();
  }, [loadEmployees]);

  useEffect(() => {
    Promise.all([
      mastersApi.list('units', { is_active: 'true' }),
      mastersApi.list('designations', { is_active: 'true' }),
    ])
      .then(([u, d]) => {
        setUnits(u);
        setDesignations(d);
      })
      .catch(() => {});
  }, []);

  const columns: DataTableColumn<EmployeeRecord>[] = [
    {
      key: 'code',
      header: 'Code',
      nowrap: true,
      render: (r) => <span className="tabular-nums font-label text-label-md text-on-surface">{r.employee_code}</span>,
    },
    {
      key: 'name',
      header: 'Employee',
      render: (r) => (
        <div className="flex flex-col">
          <span className="font-label text-label-md text-on-surface">{r.employee_name}</span>
          <span className="text-label-sm text-on-surface-variant">
            {r.employee_email ||
              (r.guardian_name
                ? `${r.guardian_relationship || 'Guardian'}: ${r.guardian_name}`
                : '—')}
          </span>
        </div>
      ),
    },
    {
      key: 'designation',
      header: 'Designation',
      render: (r) => (
        <div className="flex flex-col">
          <span className="text-on-surface-variant">{r.designation.designation_name}</span>
          {r.userAccount ? (
            <span className="text-label-sm text-primary">
              Role: {formatRoleLabel(r.userAccount.role.role_name)}
              {!r.userAccount.is_active ? ' (Disabled)' : ''}
            </span>
          ) : null}
        </div>
      ),
    },
    {
      key: 'unit',
      header: 'Unit & Location',
      render: (r) => (
        <div className="flex flex-col">
          <span className="text-on-surface-variant">
            {r.unit.unit_name}
          </span>
          <span className="text-label-sm text-on-surface-variant">
            {r.job_posting_location || '—'}
          </span>
        </div>
      ),
    },
    {
      key: 'projects',
      header: 'Projects',
      render: (r) => {
        const count = r.active_projects_count ?? 0;
        const names = (r.active_projects ?? []).map((p) => p.project_name).join(', ');
        return (
          <div className="flex flex-col max-w-[220px]">
            <span className="tabular-nums text-on-surface whitespace-nowrap">
              {count === 1 ? '1 active' : `${count} active`}
            </span>
            {names ? (
              <span className="text-label-sm text-on-surface-variant truncate" title={names}>
                {names}
              </span>
            ) : null}
          </div>
        );
      },
    },
    {
      key: 'joining',
      header: 'Joining / Contract',
      nowrap: true,
      render: (r) => (
        <div className="flex flex-col tabular-nums">
          <span className="text-on-surface-variant">{formatDisplayDate(r.employee_joining_date)}</span>
          {r.contract_end_date ? (
            <span className="text-label-sm text-on-surface-variant">
              End: {formatDisplayDate(r.contract_end_date)}
            </span>
          ) : null}
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Activity status',
      nowrap: true,
      render: (r) => <StatusBadge status={r.employee_activity_status} />,
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      nowrap: true,
      render: (r) => (
        <button
          type="button"
          onClick={() => navigate(`/employees/${r.employee_id}`)}
          className="font-label text-label-md text-primary hover:underline"
        >
          View
        </button>
      ),
    },
  ];

  return (
    <AppLayout title="Employees">
      <div className="flex flex-wrap items-center justify-between gap-gutter-md">
        <div>
          <h2 className="font-headline text-headline-lg text-on-surface">Employees</h2>
          <p className="font-body text-body-md text-on-surface-variant">
            Directory of employees, skills, unit transfers, and lifecycle status.
          </p>
        </div>
        <Button onClick={() => navigate('/employees/new')}>
          <Plus className="w-4 h-4" />
          Add employee
        </Button>
      </div>

      <FormError message={error} />

      <DataTable
        columns={columns}
        data={employees}
        rowKey={(r) => r.employee_id}
        loading={loading}
        emptyMessage="No employees match the current filters."
        searchValue={search}
        searchPlaceholder="Search by code, name, email, or location..."
        onSearchChange={(v) => {
          setSearch(v);
          setPage(1);
        }}
        filters={[
          {
            key: 'unit',
            label: 'Filter by unit',
            value: unitFilter,
            onChange: (v) => {
              setUnitFilter(v);
              setPage(1);
            },
            options: [
              { label: 'All units', value: '' },
              ...units.map((u) => ({
                label: u.name,
                value: String(u.id),
              })),
            ],
          },
          {
            key: 'designation',
            label: 'Filter by designation',
            value: designationFilter,
            onChange: (v) => {
              setDesignationFilter(v);
              setPage(1);
            },
            options: [
              { label: 'All designations', value: '' },
              ...designations.map((d) => ({ label: d.name, value: String(d.id) })),
            ],
          },
          {
            key: 'status',
            label: 'Filter by activity status',
            value: statusFilter,
            onChange: (v) => {
              setStatusFilter(v);
              setPage(1);
            },
            options: [
              { label: 'All activity statuses', value: '' },
              { label: 'Active', value: 'ACTIVE' },
              { label: 'Resigned', value: 'RESIGNED' },
              { label: 'Terminated', value: 'TERMINATED' },
            ],
          },
        ]}
        page={page}
        pageSize={20}
        total={total}
        onPageChange={setPage}
      />
    </AppLayout>
  );
}
