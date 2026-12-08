import { useCallback, useEffect, useState } from 'react';
import { Plus } from 'lucide-react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { extractErrorMessage } from '../../api/client';
import { allocationsApi } from '../../api/allocations.api';
import { projectsApi } from '../../api/projects.api';
import { FormError } from '../../components/form/FormError';
import { FormField } from '../../components/form/FormField';
import { DataTable, DataTableColumn } from '../../components/table/DataTable';
import { Button } from '../../components/ui/Button';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { DatePicker } from '../../components/ui/DatePicker';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { useAuth } from '../../hooks/useAuth';
import { useDebounce } from '../../hooks/useDebounce';
import { AppLayout } from '../../layouts/AppLayout';
import { AllocationRecord, AllocationStatus, ProjectRecord } from '../../types';
import { toDateInput } from '../../utils/formatDate';

const STATUSES: AllocationStatus[] = ['ALLOCATED', 'RELEASED'];

export function AllocationListPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const isHR = user?.role_name === 'HR Manager';

  const [allocations, setAllocations] = useState<AllocationRecord[]>([]);
  const [projects, setProjects] = useState<ProjectRecord[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search);

  const [projectFilter, setProjectFilter] = useState(searchParams.get('project_id') || '');
  const [statusFilter, setStatusFilter] = useState('');
  const [activeFilter, setActiveFilter] = useState('true');

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [releaseTarget, setReleaseTarget] = useState<AllocationRecord | null>(null);
  const [releaseDate, setReleaseDate] = useState('');
  const [releaseSaving, setReleaseSaving] = useState(false);
  const [releaseError, setReleaseError] = useState<string | null>(null);

  const [archiveTarget, setArchiveTarget] = useState<AllocationRecord | null>(null);
  const [archiveSaving, setArchiveSaving] = useState(false);
  const [archiveError, setArchiveError] = useState<string | null>(null);

  useEffect(() => {
    projectsApi
      .list({ page: 1, pageSize: 100, is_active: 'true' })
      .then((res) => setProjects(res.items))
      .catch(() => {});
  }, []);

  useEffect(() => {
    setProjectFilter(searchParams.get('project_id') || '');
    setPage(1);
  }, [searchParams]);

  const loadAllocations = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await allocationsApi.list({
        page,
        pageSize: 20,
        ...(debouncedSearch.trim() ? { search: debouncedSearch.trim() } : {}),
        ...(projectFilter ? { project_id: projectFilter } : {}),
        ...(statusFilter ? { allocation_status: statusFilter } : {}),
        ...(activeFilter ? { is_active: activeFilter } : {}),
      });
      setAllocations(res.items);
      setTotal(res.total);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [page, debouncedSearch, projectFilter, statusFilter, activeFilter]);

  useEffect(() => {
    void loadAllocations();
  }, [loadAllocations]);

  function updateProjectFilter(value: string) {
    const next = new URLSearchParams(searchParams);
    if (value) next.set('project_id', value);
    else next.delete('project_id');
    setSearchParams(next, { replace: true });
  }

  async function handleConfirmRelease() {
    if (!releaseTarget) return;
    if (!releaseDate) {
      setReleaseError('Release end date is required.');
      return;
    }
    setReleaseSaving(true);
    setReleaseError(null);
    try {
      await allocationsApi.release(releaseTarget.allocation_id, releaseDate);
      setReleaseTarget(null);
      await loadAllocations();
    } catch (err) {
      setReleaseError(extractErrorMessage(err));
    } finally {
      setReleaseSaving(false);
    }
  }

  async function handleConfirmArchive() {
    if (!archiveTarget) return;
    setArchiveSaving(true);
    setArchiveError(null);
    try {
      await allocationsApi.toggleStatus(archiveTarget.allocation_id, !archiveTarget.is_active);
      setArchiveTarget(null);
      await loadAllocations();
    } catch (err) {
      setArchiveError(extractErrorMessage(err));
    } finally {
      setArchiveSaving(false);
    }
  }

  const columns: DataTableColumn<AllocationRecord>[] = [
    {
      key: 'employee',
      header: 'Employee',
      render: (r) => (
        <div className="flex flex-col">
          <span className="font-label text-label-md text-on-surface">{r.employee.employee_name}</span>
          <span className="text-label-sm text-on-surface-variant tabular-nums">
            {r.employee.employee_code} · {r.employee.designation.designation_name}
          </span>
        </div>
      ),
    },
    {
      key: 'project',
      header: 'Project',
      render: (r) => (
        <div className="flex flex-col">
          <button
            type="button"
            onClick={() => navigate(`/projects/${r.project_id}`)}
            className="text-left font-label text-label-md text-on-surface hover:text-primary"
          >
            {r.project.project_name}
          </button>
          <span className="text-label-sm text-on-surface-variant tabular-nums">
            {r.project.project_code}
            {r.requisition ? ` · REQ-${r.requisition.requisition_id} (${r.requisition.skill.skill_name})` : ''}
          </span>
        </div>
      ),
    },
    {
      key: 'role',
      header: 'Project role',
      render: (r) => <span className="text-on-surface">{r.project_role}</span>,
    },
    {
      key: 'dates',
      header: 'Allocation dates',
      nowrap: true,
      render: (r) => (
        <span className="tabular-nums text-on-surface-variant">
          {toDateInput(r.allocation_start_date)}
          {r.allocation_end_date ? ` → ${toDateInput(r.allocation_end_date)}` : ' → Open'}
        </span>
      ),
    },
    {
      key: 'remuneration',
      header: 'Remuneration',
      nowrap: true,
      render: (r) => (
        <span className="tabular-nums text-on-surface-variant">
          {r.remuneration !== null ? r.remuneration : '—'}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      nowrap: true,
      render: (r) => <StatusBadge status={r.allocation_status} />,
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
      render: (r) =>
        isHR ? (
          <div className="inline-flex items-center gap-gutter-md">
            {r.is_active ? (
              <button
                type="button"
                onClick={() => navigate(`/allocations/${r.allocation_id}/edit`)}
                className="font-label text-label-md text-primary hover:underline"
              >
                Edit
              </button>
            ) : null}
            {r.is_active && r.allocation_status === 'ALLOCATED' ? (
              <button
                type="button"
                onClick={() => {
                  setReleaseTarget(r);
                  setReleaseDate(toDateInput(new Date().toISOString()));
                  setReleaseError(null);
                }}
                className="font-label text-label-md text-primary hover:underline"
              >
                Release
              </button>
            ) : null}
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
          </div>
        ) : (
          <span className="text-label-sm text-on-surface-variant">Read only</span>
        ),
    },
  ];

  return (
    <AppLayout title="Allocations">
      <div className="flex flex-wrap items-center justify-between gap-gutter-md">
        <div>
          <h2 className="font-headline text-headline-lg text-on-surface">Project allocations</h2>
          <p className="font-body text-body-md text-on-surface-variant">
            Assign employees against approved manpower requisitions.
          </p>
        </div>
        {isHR ? (
          <Button onClick={() => navigate('/allocations/new')}>
            <Plus className="w-4 h-4" />
            New allocation
          </Button>
        ) : null}
      </div>

      <FormError message={error} />

      <DataTable
        columns={columns}
        data={allocations}
        rowKey={(r) => r.allocation_id}
        loading={loading}
        emptyMessage="No allocations match the current filters."
        searchValue={search}
        onSearchChange={(v) => {
          setSearch(v);
          setPage(1);
        }}
        searchPlaceholder="Search by employee, project, or role..."
        filters={[
          {
            key: 'project',
            label: 'Filter by project',
            value: projectFilter,
            onChange: (v) => {
              setProjectFilter(v);
              updateProjectFilter(v);
              setPage(1);
            },
            options: [
              { label: 'All projects', value: '' },
              ...projects.map((p) => ({
                label: `${p.project_code} — ${p.project_name}`,
                value: String(p.project_id),
              })),
            ],
          },
          {
            key: 'status',
            label: 'Filter by status',
            value: statusFilter,
            onChange: (v) => {
              setStatusFilter(v);
              setPage(1);
            },
            options: [
              { label: 'All statuses', value: '' },
              ...STATUSES.map((s) => ({ label: s === 'ALLOCATED' ? 'Allocated' : 'Released', value: s })),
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
        open={Boolean(releaseTarget)}
        title="Release employee from project"
        description={
          releaseTarget
            ? `Release ${releaseTarget.employee.employee_name} from ${releaseTarget.project.project_name}.`
            : undefined
        }
        confirmLabel="Confirm release"
        loading={releaseSaving}
        error={releaseError}
        onConfirm={handleConfirmRelease}
        onCancel={() => setReleaseTarget(null)}
      >
        <FormField label="Release end date" htmlFor="release-end-date" required>
          <DatePicker
            id="release-end-date"
            value={releaseDate}
            onChange={(e) => setReleaseDate(e.target.value)}
          />
        </FormField>
      </ConfirmDialog>

      <ConfirmDialog
        open={Boolean(archiveTarget)}
        title={archiveTarget?.is_active ? 'Archive allocation' : 'Restore allocation'}
        description={
          archiveTarget
            ? archiveTarget.is_active
              ? `Archive this allocation for ${archiveTarget.employee.employee_name}? It will be hidden from default lists while its history is kept.`
              : `Restore this allocation for ${archiveTarget.employee.employee_name}? It will become visible again in default lists.`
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
