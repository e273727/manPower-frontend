import { useCallback, useEffect, useState } from 'react';
import { Download, Plus } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { extractErrorMessage } from '../../api/client';
import { dashboardApi } from '../../api/dashboard.api';
import { projectsApi } from '../../api/projects.api';
import { FormError } from '../../components/form/FormError';
import { DataTable, DataTableColumn } from '../../components/table/DataTable';
import { Button } from '../../components/ui/Button';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { useAuth } from '../../hooks/useAuth';
import { useDebounce } from '../../hooks/useDebounce';
import { AppLayout } from '../../layouts/AppLayout';
import { DashboardCounts, ProjectRecord, ProjectStatus } from '../../types';
import { formatDisplayDate } from '../../utils/formatDate';

const STATUSES: ProjectStatus[] = ['ACTIVE', 'ON_HOLD', 'COMPLETED', 'CANCELLED'];

export function ProjectListPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const isPM = user?.role_name === 'Project Incharge';
  const isSuperAdmin = user?.role_name === 'Super Admin';
  const canEditProjects = user?.role_name === 'HR Manager';
  const pageTitle = isPM ? 'My projects' : 'Projects';

  const [projects, setProjects] = useState<ProjectRecord[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search);
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [counts, setCounts] = useState<DashboardCounts | null>(null);

  const loadProjects = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await projectsApi.list({
        page,
        pageSize: 20,
        ...(debouncedSearch.trim() ? { search: debouncedSearch.trim() } : {}),
        ...(statusFilter ? { activity_status: statusFilter } : {}),
        is_active: 'true',
      });
      setProjects(res.items);
      setTotal(res.total);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [page, debouncedSearch, statusFilter]);

  const loadCounts = useCallback(async () => {
    try {
      const data = await dashboardApi.getCounts();
      setCounts(data);
    } catch {
      // non-blocking summary strip
    }
  }, []);

  useEffect(() => {
    void loadProjects();
  }, [loadProjects]);

  useEffect(() => {
    void loadCounts();
  }, [loadCounts]);

  const columns: DataTableColumn<ProjectRecord>[] = [
    ...(isSuperAdmin
      ? [
          {
            key: 'code',
            header: 'Code',
            nowrap: true,
            render: (r: ProjectRecord) => (
              <span className="tabular-nums text-on-surface-variant">{r.project_code || '—'}</span>
            ),
          },
        ]
      : []),
    {
      key: 'name',
      header: 'Project',
      render: (r) => (
        <div className="flex flex-col">
          <button
            type="button"
            onClick={() => navigate(`/projects/${r.project_id}`)}
            className="text-left font-label text-label-md text-on-surface hover:text-primary"
          >
            {r.project_name}
          </button>
          {r.project_funded_by ? (
            <span className="text-label-sm text-on-surface-variant">Funded by {r.project_funded_by}</span>
          ) : null}
        </div>
      ),
    },
    {
      key: 'manager',
      header: 'Project Incharge',
      render: (r) =>
        r.projectManager ? (
          <span className="text-on-surface-variant">{r.projectManager.employee_name}</span>
        ) : (
          <span className="inline-flex px-2 py-0.5 rounded bg-status-warning text-on-status-warning font-label text-label-sm">
            Unassigned
          </span>
        ),
    },
    {
      key: 'dates',
      header: 'Timeline',
      nowrap: true,
      render: (r) => (
        <span className="tabular-nums text-on-surface-variant">
          {formatDisplayDate(r.project_starting_date)}
          {r.project_ending_date ? ` → ${formatDisplayDate(r.project_ending_date)}` : ' → Open'}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Activity status',
      nowrap: true,
      render: (r) => <StatusBadge status={r.activity_status} />,
    },
    {
      key: 'active_employees',
      header: 'Active employees',
      nowrap: true,
      render: (r) => (
        <span className="tabular-nums text-on-surface">
          {r.active_employees_count ?? 0}
        </span>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      nowrap: true,
      render: (r) => (
        <div className="inline-flex items-center gap-gutter-md">
          <button
            type="button"
            onClick={() => navigate(`/projects/${r.project_id}`)}
            className="font-label text-label-md text-primary hover:underline"
          >
            View
          </button>
          {canEditProjects ? (
            <button
              type="button"
              onClick={() => navigate(`/projects/${r.project_id}/edit`)}
              className="font-label text-label-md text-primary hover:underline"
            >
              Edit
            </button>
          ) : null}
        </div>
      ),
    },
  ];

  async function handleExportExcel() {
    setExporting(true);
    setError(null);
    try {
      const { blob, filename } = await projectsApi.exportExcel({
        ...(debouncedSearch.trim() ? { search: debouncedSearch.trim() } : {}),
        ...(statusFilter ? { activity_status: statusFilter } : {}),
        is_active: 'true',
      });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setExporting(false);
    }
  }

  return (
    <AppLayout title={pageTitle}>
      <div className="flex flex-wrap items-center justify-between gap-gutter-md">
        <div>
          <h2 className="font-headline text-headline-lg text-on-surface">{pageTitle}</h2>
          <p className="font-body text-body-md text-on-surface-variant">
            {isPM
              ? 'Projects assigned to you. Contact HR to create or update projects and upload documents.'
              : 'All organizational projects, timelines, sponsors, and assigned managers.'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-gutter-sm">
          <Button variant="secondary" loading={exporting} onClick={() => void handleExportExcel()}>
            <Download className="w-4 h-4" />
            Export Excel
          </Button>
          {canEditProjects ? (
            <Button onClick={() => navigate('/projects/new')}>
              <Plus className="w-4 h-4" />
              New project
            </Button>
          ) : null}
        </div>
      </div>

      <FormError message={error} />

      <section aria-label="Summary counts" className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
        {[
          {
            key: 'projects',
            label: isPM ? 'My projects' : 'Projects',
            value: counts ? counts.projects.total : '—',
            subtitle: counts ? `${counts.projects.active} active` : '',
          },
          {
            key: 'employees',
            label: isPM ? 'My employees' : 'Employees',
            value: counts ? counts.employees.total : '—',
            subtitle: counts ? `${counts.employees.active} active` : '',
          },
        ].map((card) => (
          <div
            key={card.key}
            className="bg-surface-container-lowest border border-outline-variant rounded p-gutter-md flex flex-col justify-between gap-gutter-sm"
          >
            <span className="font-label text-label-md text-on-surface-variant">{card.label}</span>
            <div className="flex items-baseline justify-between gap-gutter-sm">
              <span className="font-headline text-headline-lg text-on-surface tabular-nums">
                {card.value}
              </span>
              <span className="font-body text-body-sm text-on-surface-variant tabular-nums">
                {card.subtitle}
              </span>
            </div>
          </div>
        ))}
      </section>

      <DataTable
        columns={columns}
        data={projects}
        rowKey={(r) => r.project_id}
        loading={loading}
        emptyMessage="No projects match the current filters."
        searchValue={search}
        searchPlaceholder={isSuperAdmin ? 'Search by code, title, or sponsor...' : 'Search by project name or funded by...'}
        onSearchChange={(v) => {
          setSearch(v);
          setPage(1);
        }}
        filters={[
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
              ...STATUSES.map((s) => ({ label: s, value: s })),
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
