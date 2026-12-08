import { useCallback, useEffect, useState } from 'react';
import { Plus } from 'lucide-react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { extractErrorMessage } from '../../api/client';
import { projectsApi } from '../../api/projects.api';
import { requisitionsApi } from '../../api/requisitions.api';
import { FormError } from '../../components/form/FormError';
import { DataTable, DataTableColumn } from '../../components/table/DataTable';
import { Button } from '../../components/ui/Button';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { useAuth } from '../../hooks/useAuth';
import { useDebounce } from '../../hooks/useDebounce';
import { AppLayout } from '../../layouts/AppLayout';
import { ProjectRecord, RequisitionRecord, RequisitionStatus, RequisitionType } from '../../types';
import { toDateInput } from '../../utils/formatDate';

const STATUSES: RequisitionStatus[] = [
  'PENDING_APPROVAL',
  'APPROVED',
  'PARTIALLY_FULFILLED',
  'FULFILLED',
  'REJECTED',
  'CANCELLED',
];

const TYPES: Array<{ label: string; value: RequisitionType }> = [
  { label: 'New hire', value: 'NEW_HIRE' },
  { label: 'Reshuffle', value: 'RESHUFFLE' },
];

export function RequisitionListPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const canCreateOrEdit =
    user?.role_name === 'HR Manager' || user?.role_name === 'Project Manager';
  const canDecide =
    user?.role_name === 'HR Manager' || user?.role_name === 'Super Admin';

  const [requisitions, setRequisitions] = useState<RequisitionRecord[]>([]);
  const [projects, setProjects] = useState<ProjectRecord[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search);

  const [projectFilter, setProjectFilter] = useState(searchParams.get('project_id') || '');
  const [typeFilter, setTypeFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState(searchParams.get('status') || '');
  const [activeFilter, setActiveFilter] = useState('true');

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [archiveTarget, setArchiveTarget] = useState<RequisitionRecord | null>(null);
  const [archiveSaving, setArchiveSaving] = useState(false);
  const [archiveError, setArchiveError] = useState<string | null>(null);

  useEffect(() => {
    projectsApi
      .list({ page: 1, pageSize: 100, is_active: 'true' })
      .then((res) => setProjects(res.items))
      .catch(() => {});
  }, []);

  useEffect(() => {
    const urlProject = searchParams.get('project_id') || '';
    const urlStatus = searchParams.get('status') || '';
    setProjectFilter(urlProject);
    setStatusFilter(urlStatus);
    setPage(1);
  }, [searchParams]);

  const loadRequisitions = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await requisitionsApi.list({
        page,
        pageSize: 20,
        ...(debouncedSearch.trim() ? { search: debouncedSearch.trim() } : {}),
        ...(projectFilter ? { project_id: projectFilter } : {}),
        ...(typeFilter ? { requisition_type: typeFilter } : {}),
        ...(statusFilter ? { requisition_status: statusFilter } : {}),
        ...(activeFilter ? { is_active: activeFilter } : {}),
      });
      setRequisitions(res.items);
      setTotal(res.total);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [page, debouncedSearch, projectFilter, typeFilter, statusFilter, activeFilter]);

  useEffect(() => {
    void loadRequisitions();
  }, [loadRequisitions]);

  function updateQueryFilter(key: 'project_id' | 'status', value: string) {
    const next = new URLSearchParams(searchParams);
    if (value) {
      next.set(key, value);
    } else {
      next.delete(key);
    }
    setSearchParams(next, { replace: true });
  }

  async function handleConfirmArchive() {
    if (!archiveTarget) return;
    setArchiveSaving(true);
    setArchiveError(null);
    try {
      await requisitionsApi.toggleStatus(archiveTarget.requisition_id, !archiveTarget.is_active);
      setArchiveTarget(null);
      await loadRequisitions();
    } catch (err) {
      setArchiveError(extractErrorMessage(err));
    } finally {
      setArchiveSaving(false);
    }
  }

  const columns: DataTableColumn<RequisitionRecord>[] = [
    {
      key: 'id',
      header: 'Req #',
      nowrap: true,
      render: (r) => (
        <button
          type="button"
          onClick={() => navigate(`/requisitions/${r.requisition_id}`)}
          className="font-label text-label-md text-primary hover:underline tabular-nums"
        >
          REQ-{r.requisition_id}
        </button>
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
          </span>
        </div>
      ),
    },
    {
      key: 'role_skill',
      header: 'Designation & skill',
      render: (r) => (
        <div className="flex flex-col">
          <span className="text-on-surface">{r.designation.designation_name}</span>
          <span className="text-label-sm text-on-surface-variant">{r.skill.skill_name}</span>
        </div>
      ),
    },
    {
      key: 'type',
      header: 'Type',
      nowrap: true,
      render: (r) => <StatusBadge status={r.requisition_type} />,
    },
    {
      key: 'fulfilment',
      header: 'Fulfilment',
      nowrap: true,
      render: (r) => (
        <span className="tabular-nums text-on-surface">
          {r.filled_count} of {r.headcount}
        </span>
      ),
    },
    {
      key: 'dates',
      header: 'Required dates',
      nowrap: true,
      render: (r) => (
        <span className="tabular-nums text-on-surface-variant">
          {toDateInput(r.required_from)}
          {r.required_to ? ` → ${toDateInput(r.required_to)}` : ' → Open'}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      nowrap: true,
      render: (r) => <StatusBadge status={r.requisition_status} />,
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
            onClick={() => navigate(`/requisitions/${r.requisition_id}`)}
            className="font-label text-label-md text-primary hover:underline"
          >
            {canDecide && r.requisition_status === 'PENDING_APPROVAL' && r.is_active ? 'Review' : 'View'}
          </button>
          {canCreateOrEdit && r.requisition_status === 'PENDING_APPROVAL' && r.is_active ? (
            <button
              type="button"
              onClick={() => navigate(`/requisitions/${r.requisition_id}/edit`)}
              className="font-label text-label-md text-primary hover:underline"
            >
              Edit
            </button>
          ) : null}
          {canDecide ? (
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
    <AppLayout title="Requisitions">
      <div className="flex flex-wrap items-center justify-between gap-gutter-md">
        <div>
          <h2 className="font-headline text-headline-lg text-on-surface">Manpower requisitions</h2>
          <p className="font-body text-body-md text-on-surface-variant">
            Raise, review, and track manpower requests across projects.
          </p>
        </div>
        {canCreateOrEdit ? (
          <Button
            onClick={() =>
              navigate(
                projectFilter ? `/requisitions/new?project_id=${projectFilter}` : '/requisitions/new',
              )
            }
          >
            <Plus className="w-4 h-4" />
            New requisition
          </Button>
        ) : null}
      </div>

      <FormError message={error} />

      <DataTable
        columns={columns}
        data={requisitions}
        rowKey={(r) => r.requisition_id}
        loading={loading}
        emptyMessage="No requisitions match the current filters."
        searchValue={search}
        onSearchChange={(v) => {
          setSearch(v);
          setPage(1);
        }}
        searchPlaceholder="Search by project, designation, or skill..."
        filters={[
          {
            key: 'project',
            label: 'Filter by project',
            value: projectFilter,
            onChange: (v) => {
              setProjectFilter(v);
              updateQueryFilter('project_id', v);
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
            key: 'type',
            label: 'Filter by type',
            value: typeFilter,
            onChange: (v) => {
              setTypeFilter(v);
              setPage(1);
            },
            options: [
              { label: 'All types', value: '' },
              ...TYPES.map((t) => ({ label: t.label, value: t.value })),
            ],
          },
          {
            key: 'status',
            label: 'Filter by status',
            value: statusFilter,
            onChange: (v) => {
              setStatusFilter(v);
              updateQueryFilter('status', v);
              setPage(1);
            },
            options: [
              { label: 'All statuses', value: '' },
              ...STATUSES.map((s) => ({ label: s.replace(/_/g, ' '), value: s })),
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
        title={archiveTarget?.is_active ? 'Archive requisition' : 'Restore requisition'}
        description={
          archiveTarget
            ? archiveTarget.is_active
              ? `Archive requisition REQ-${archiveTarget.requisition_id}? It will be hidden from default lists while its history is kept.`
              : `Restore requisition REQ-${archiveTarget.requisition_id}? It will become visible again in default lists.`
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
