import { useCallback, useEffect, useState } from 'react';
import { Plus } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { extractErrorMessage } from '../../api/client';
import { projectsApi } from '../../api/projects.api';
import { FormError } from '../../components/form/FormError';
import { DataTable, DataTableColumn } from '../../components/table/DataTable';
import { Button } from '../../components/ui/Button';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { useAuth } from '../../hooks/useAuth';
import { useDebounce } from '../../hooks/useDebounce';
import { AppLayout } from '../../layouts/AppLayout';
import { ProjectRecord, ProjectStatus } from '../../types';
import { toDateInput } from '../../utils/formatDate';

const STATUSES: ProjectStatus[] = ['PLANNED', 'ACTIVE', 'ON_HOLD', 'COMPLETED', 'CANCELLED'];

export function ProjectListPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const isPM = user?.role_name === 'Project Manager';
  const isSuperAdmin = user?.role_name === 'Super Admin';
  const canEditProjects = user?.role_name === 'HR Manager';
  const pageTitle = isPM ? 'My projects' : 'Projects';

  const [projects, setProjects] = useState<ProjectRecord[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search);
  const [statusFilter, setStatusFilter] = useState('');
  const [activeFilter, setActiveFilter] = useState('true');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [archiveTarget, setArchiveTarget] = useState<ProjectRecord | null>(null);
  const [archiveSaving, setArchiveSaving] = useState(false);
  const [archiveError, setArchiveError] = useState<string | null>(null);

  const loadProjects = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await projectsApi.list({
        page,
        pageSize: 20,
        ...(debouncedSearch.trim() ? { search: debouncedSearch.trim() } : {}),
        ...(statusFilter ? { activity_status: statusFilter } : {}),
        ...(activeFilter ? { is_active: activeFilter } : {}),
      });
      setProjects(res.items);
      setTotal(res.total);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [page, debouncedSearch, statusFilter, activeFilter]);

  useEffect(() => {
    void loadProjects();
  }, [loadProjects]);

  async function handleConfirmArchive() {
    if (!archiveTarget) return;
    setArchiveSaving(true);
    setArchiveError(null);
    try {
      await projectsApi.toggleStatus(archiveTarget.project_id, !archiveTarget.is_active);
      setArchiveTarget(null);
      await loadProjects();
    } catch (err) {
      setArchiveError(extractErrorMessage(err));
    } finally {
      setArchiveSaving(false);
    }
  }

  const columns: DataTableColumn<ProjectRecord>[] = [
    {
      key: 'code',
      header: 'Code',
      nowrap: true,
      render: (r) => <span className="tabular-nums text-on-surface-variant">{r.project_code}</span>,
    },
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
          {(r._count?.documents ?? 0) > 0 ? (
            <button
              type="button"
              onClick={() => navigate(`/projects/${r.project_id}?tab=documents`)}
              className="text-left text-label-sm text-primary hover:underline tabular-nums w-fit"
            >
              {r._count!.documents} {r._count!.documents === 1 ? 'document' : 'documents'}
            </button>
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
          {toDateInput(r.project_starting_date)}
          {r.project_ending_date ? ` → ${toDateInput(r.project_ending_date)}` : ' → Open'}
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
      key: 'active',
      header: 'Visibility',
      nowrap: true,
      render: (r) => <StatusBadge status={r.is_active} />,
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
          {isSuperAdmin ? (
            <button
              type="button"
              onClick={() => {
                setArchiveTarget(r);
                setArchiveError(null);
              }}
              className="font-label text-label-md text-on-surface-variant hover:text-on-surface hover:underline"
            >
              {r.is_active ? 'Archive' : 'Restore'}
            </button>
          ) : null}
        </div>
      ),
    },
  ];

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
        {canEditProjects ? (
          <Button onClick={() => navigate('/projects/new')}>
            <Plus className="w-4 h-4" />
            New project
          </Button>
        ) : null}
      </div>

      <FormError message={error} />

      <DataTable
        columns={columns}
        data={projects}
        rowKey={(r) => r.project_id}
        loading={loading}
        emptyMessage="No projects match the current filters."
        searchValue={search}
        searchPlaceholder="Search by code, title, or sponsor..."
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
          {
            key: 'active',
            label: 'Filter by visibility',
            value: activeFilter,
            onChange: (v) => {
              setActiveFilter(v);
              setPage(1);
            },
            options: [
              { label: 'Visible only', value: 'true' },
              { label: 'Archived only', value: 'false' },
              { label: 'All', value: '' },
            ],
          },
        ]}
        page={page}
        pageSize={20}
        total={total}
        onPageChange={setPage}
      />

      <ConfirmDialog
        open={Boolean(archiveTarget)}
        title={archiveTarget?.is_active ? 'Archive project' : 'Restore project'}
        description={
          archiveTarget
            ? archiveTarget.is_active
              ? `Archive "${archiveTarget.project_code} · ${archiveTarget.project_name}"? It will be hidden from default lists, but its history is kept.`
              : `Restore "${archiveTarget.project_code} · ${archiveTarget.project_name}"? It will become visible again in default lists.`
            : undefined
        }
        confirmLabel={archiveTarget?.is_active ? 'Archive' : 'Restore'}
        variant={archiveTarget?.is_active ? 'destructive' : 'primary'}
        loading={archiveSaving}
        error={archiveError}
        onConfirm={handleConfirmArchive}
        onCancel={() => setArchiveTarget(null)}
      />
    </AppLayout>
  );
}
