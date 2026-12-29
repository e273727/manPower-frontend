import { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, Plus } from 'lucide-react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { allocationsApi } from '../../api/allocations.api';
import { attendanceApi } from '../../api/attendance.api';
import { extractErrorMessage } from '../../api/client';
import { employeesApi } from '../../api/employees.api';
import { projectsApi } from '../../api/projects.api';
import { FormError } from '../../components/form/FormError';
import { FormField } from '../../components/form/FormField';
import { Button } from '../../components/ui/Button';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { DatePicker } from '../../components/ui/DatePicker';
import { Input } from '../../components/ui/Input';
import { Select } from '../../components/ui/Select';
import { ProjectDetailSkeleton } from '../../components/ui/Skeleton';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { useAuth } from '../../hooks/useAuth';
import { AppLayout } from '../../layouts/AppLayout';
import {
  AllocationRecord,
  AttendanceSubmissionSummary,
  EmployeeOption,
  ProjectDocumentRecord,
  ProjectRecord,
} from '../../types';
import { formatDisplayDate, toDateInput } from '../../utils/formatDate';
import { goBack } from '../../utils/navigation';
import { formatRoleLabel } from '../../utils/roles';
import { isNonNegativeNumber } from '../../utils/validators';
import {
  AllocationActionTarget,
  DeallocateDialog,
  ReallocateDialog,
} from '../allocations/AllocationActionDialogs';
import { DirectAllocationForm } from '../allocations/DirectAllocationForm';
import { ProjectDocumentsSection } from './ProjectDocumentsSection';

type TabKey = 'overview' | 'documents' | 'allocations' | 'attendance';

export function ProjectDetailPage() {
  const { id } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const canEdit = user?.role_name === 'HR Manager';
  const canArchiveDocs =
    user?.role_name === 'Super Admin' || user?.role_name === 'HR Manager';
  const isHR = user?.role_name === 'HR Manager';

  const tabParam = searchParams.get('tab');
  const activeTab: TabKey =
    tabParam === 'documents'
      ? 'documents'
      : tabParam === 'allocations'
        ? 'allocations'
        : tabParam === 'attendance'
          ? 'attendance'
          : 'overview';

  const [project, setProject] = useState<ProjectRecord | null>(null);
  const [documents, setDocuments] = useState<ProjectDocumentRecord[]>([]);
  const [allocations, setAllocations] = useState<AllocationRecord[]>([]);
  const [attendanceSubmissions, setAttendanceSubmissions] = useState<AttendanceSubmissionSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [deallocateTarget, setDeallocateTarget] = useState<AllocationActionTarget | null>(null);
  const [reallocateTarget, setReallocateTarget] = useState<AllocationActionTarget | null>(null);
  const [allocationNotice, setAllocationNotice] = useState<{
    message: string;
    projectId?: number;
    projectName?: string;
  } | null>(null);
  const [editTarget, setEditTarget] = useState<AllocationRecord | null>(null);
  const [editRole, setEditRole] = useState('');
  const [editStartDate, setEditStartDate] = useState('');
  const [editEndDate, setEditEndDate] = useState('');
  const [editRemuneration, setEditRemuneration] = useState('');
  const [editRemarks, setEditRemarks] = useState('');
  const [editSaving, setEditSaving] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);
  const [showAllocatePanel, setShowAllocatePanel] = useState(false);
  const [managerOptions, setManagerOptions] = useState<EmployeeOption[]>([]);
  const [assignModalOpen, setAssignModalOpen] = useState(false);
  const [selectedManagerId, setSelectedManagerId] = useState('');
  const [assignSaving, setAssignSaving] = useState(false);
  const [assignError, setAssignError] = useState<string | null>(null);

  const loadProjectData = useCallback(
    async (silent = false) => {
      if (!id) return;
      if (!silent) setLoading(true);
      setError(null);
      try {
        const [proj, docItems, allocRes, attRes] = await Promise.all([
          projectsApi.getById(Number(id)),
          projectsApi.listDocuments(Number(id), { is_active: 'true' }),
          allocationsApi.list({ project_id: Number(id), page: 1, pageSize: 100, is_active: 'true' }),
          attendanceApi.listSubmissions({
            project_id: Number(id),
            page: 1,
            pageSize: 50,
            is_active: 'true',
          }),
        ]);
        setProject(proj);
        setDocuments(docItems);
        setAllocations(allocRes.items);
        setAttendanceSubmissions(attRes.items);
      } catch (err) {
        setError(extractErrorMessage(err));
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [id],
  );

  useEffect(() => {
    setShowAllocatePanel(false);
  }, [id]);

  useEffect(() => {
    void loadProjectData();
  }, [loadProjectData]);

  useEffect(() => {
    if (!isHR) return;
    employeesApi
      .listProjectInchargeOptions()
      .then(setManagerOptions)
      .catch(() => {});
  }, [isHR]);

  async function handleAssignManager(managerIdStr: string, closeModal = false) {
    if (!project) return;
    if (!managerIdStr) {
      setAssignError('Select a Project Incharge first.');
      return;
    }
    setAssignSaving(true);
    setAssignError(null);
    try {
      await projectsApi.assignManager(project.project_id, Number(managerIdStr));
      if (closeModal) setAssignModalOpen(false);
      await loadProjectData(true);
    } catch (err) {
      setAssignError(extractErrorMessage(err));
    } finally {
      setAssignSaving(false);
    }
  }

  function toActionTarget(a: AllocationRecord): AllocationActionTarget {
    return {
      allocation_id: a.allocation_id,
      employee_id: a.employee_id,
      employee_name: a.employee.employee_name,
      employee_code: a.employee.employee_code,
      contract_end_date: a.employee.contract_end_date ?? null,
      project_id: a.project_id,
      project_name: a.project.project_name,
      project_role: a.project_role,
      remuneration: a.remuneration,
      allocation_start_date: a.allocation_start_date,
      allocation_end_date: a.allocation_end_date,
    };
  }

  function openEditDialog(alloc: AllocationRecord) {
    setEditTarget(alloc);
    setEditRole(alloc.project_role);
    setEditStartDate(toDateInput(alloc.allocation_start_date));
    setEditEndDate(toDateInput(alloc.allocation_end_date));
    setEditRemuneration(alloc.remuneration !== null ? String(alloc.remuneration) : '');
    setEditRemarks(alloc.remarks ?? '');
    setEditError(null);
  }

  async function handleConfirmEdit() {
    if (!editTarget) return;
    if (!editRole.trim()) {
      setEditError('Project role is required.');
      return;
    }
    if (!editStartDate) {
      setEditError('Allocation start date is required.');
      return;
    }
    if (editEndDate && editEndDate < editStartDate) {
      setEditError('Allocation end date cannot be before start date.');
      return;
    }
    if (!isNonNegativeNumber(editRemuneration)) {
      setEditError('Remuneration cannot be negative.');
      return;
    }
    setEditSaving(true);
    setEditError(null);
    try {
      await allocationsApi.update(editTarget.allocation_id, {
        project_role: editRole.trim(),
        allocation_start_date: editStartDate,
        allocation_end_date: editEndDate || null,
        remuneration: editRemuneration !== '' ? Number(editRemuneration) : null,
        remarks: editRemarks.trim() || null,
      });
      setEditTarget(null);
      await loadProjectData(true);
    } catch (err) {
      setEditError(extractErrorMessage(err));
    } finally {
      setEditSaving(false);
    }
  }

  function selectTab(tab: TabKey) {
    setShowAllocatePanel(false);
    const next = new URLSearchParams(searchParams);
    next.delete('allocate');
    if (tab === 'overview') {
      next.delete('tab');
    } else {
      next.set('tab', tab);
    }
    setSearchParams(next, { replace: true });
  }

  function openInlineAllocation() {
    if (activeTab !== 'allocations') {
      selectTab('allocations');
    }
    setShowAllocatePanel(true);
  }

  const canAllocate =
    isHR &&
    Boolean(project?.is_active) &&
    (project?.activity_status === 'PLANNED' || project?.activity_status === 'ACTIVE');

  const allocatedEmployeesCount = new Set(
    allocations
      .filter((a) => a.is_active && a.allocation_status === 'ALLOCATED')
      .map((a) => a.employee_id),
  ).size;

  return (
    <AppLayout title="Project detail">
      <FormError message={error} />

      {loading || !project ? (
        <ProjectDetailSkeleton />
      ) : (
        <div className="flex flex-col gap-gutter-lg">
          <div className="flex flex-wrap items-center justify-between gap-gutter-md">
            <div className="flex flex-col gap-1">
              <button
                type="button"
                onClick={() => goBack(navigate, '/projects')}
                className="inline-flex items-center gap-1.5 font-label text-label-md text-on-surface-variant hover:text-on-surface w-fit"
              >
                <ArrowLeft className="w-4 h-4" />
                Back
              </button>
              <div className="flex items-center gap-gutter-sm pt-1">
                <h2 className="font-headline text-headline-lg text-on-surface">{project.project_name}</h2>
                <StatusBadge status={project.activity_status} />
              </div>
              {user?.role_name === 'Super Admin' && project.project_code ? (
                <p className="font-body text-body-sm text-on-surface-variant tabular-nums">
                  {project.project_code}
                </p>
              ) : null}
            </div>

            <div className="flex flex-wrap items-center gap-gutter-sm">
              {canAllocate && !showAllocatePanel ? (
                <Button onClick={openInlineAllocation}>
                  <Plus className="w-4 h-4" />
                  Allocate employee
                </Button>
              ) : null}
              {canEdit ? (
                <Button variant="secondary" onClick={() => navigate(`/projects/${project.project_id}/edit`)}>
                  Edit project
                </Button>
              ) : null}
            </div>
          </div>

          <div className="border-b border-outline-variant flex items-center gap-gutter-lg" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'overview'}
              onClick={() => selectTab('overview')}
              className={`pb-gutter-sm font-label text-label-md border-b-2 transition-colors ${
                activeTab === 'overview'
                  ? 'border-primary text-primary'
                  : 'border-transparent text-on-surface-variant hover:text-on-surface'
              }`}
            >
              Overview
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'documents'}
              onClick={() => selectTab('documents')}
              className={`pb-gutter-sm font-label text-label-md border-b-2 transition-colors tabular-nums ${
                activeTab === 'documents'
                  ? 'border-primary text-primary'
                  : 'border-transparent text-on-surface-variant hover:text-on-surface'
              }`}
            >
              Documents ({documents.length})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'allocations'}
              onClick={() => selectTab('allocations')}
              className={`pb-gutter-sm font-label text-label-md border-b-2 transition-colors tabular-nums ${
                activeTab === 'allocations'
                  ? 'border-primary text-primary'
                  : 'border-transparent text-on-surface-variant hover:text-on-surface'
              }`}
            >
              Allocations ({allocations.length})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'attendance'}
              onClick={() => selectTab('attendance')}
              className={`pb-gutter-sm font-label text-label-md border-b-2 transition-colors tabular-nums ${
                activeTab === 'attendance'
                  ? 'border-primary text-primary'
                  : 'border-transparent text-on-surface-variant hover:text-on-surface'
              }`}
            >
              Attendance ({attendanceSubmissions.length})
            </button>
          </div>

          {activeTab === 'overview' ? (
            <>
              <section className="bg-surface-container-lowest border border-outline-variant rounded p-gutter-lg grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-gutter-md">
                <div>
                  <p className="font-label text-label-sm text-on-surface-variant">Project Incharge</p>
                  <div className="flex flex-wrap items-center gap-2 mt-0.5">
                    {project.projectManager ? (
                      <p className="font-body text-body-md text-on-surface">
                        {project.projectManager.employee_name} ({project.projectManager.employee_code})
                      </p>
                    ) : (
                      <span className="inline-flex px-2 py-0.5 rounded bg-status-warning text-on-status-warning font-label text-label-sm">
                        Unassigned
                      </span>
                    )}
                    {isHR && project.is_active ? (
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedManagerId(
                            project.project_manager_id ? String(project.project_manager_id) : '',
                          );
                          setAssignError(null);
                          setAssignModalOpen(true);
                        }}
                        className="font-label text-label-sm text-primary hover:underline"
                      >
                        {project.projectManager ? 'Change' : 'Assign Project Incharge'}
                      </button>
                    ) : null}
                  </div>
                </div>
                <div>
                  <p className="font-label text-label-sm text-on-surface-variant">Owner unit</p>
                  <p className="font-body text-body-md text-on-surface mt-0.5">
                    {project.ownerUnit ? project.ownerUnit.unit_name : '—'}
                  </p>
                </div>
                <div>
                  <p className="font-label text-label-sm text-on-surface-variant">Funded by</p>
                  <p className="font-body text-body-md text-on-surface mt-0.5">
                    {project.project_funded_by || '—'}
                  </p>
                </div>
                <div>
                  <p className="font-label text-label-sm text-on-surface-variant">Fund allocated</p>
                  <p className="font-body text-body-md text-on-surface tabular-nums mt-0.5">
                    {project.project_fund_allocated !== null
                      ? `₹${new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2 }).format(Number(project.project_fund_allocated))}`
                      : '—'}
                  </p>
                </div>
                <div>
                  <p className="font-label text-label-sm text-on-surface-variant">Starting date</p>
                  <p className="font-body text-body-md text-on-surface tabular-nums mt-0.5">
                    {formatDisplayDate(project.project_starting_date)}
                  </p>
                </div>
                <div>
                  <p className="font-label text-label-sm text-on-surface-variant">Ending date</p>
                  <p className="font-body text-body-md text-on-surface tabular-nums mt-0.5">
                    {project.project_ending_date ? formatDisplayDate(project.project_ending_date) : 'Open-ended'}
                  </p>
                </div>
                <div>
                  <p className="font-label text-label-sm text-on-surface-variant">Employees allocated</p>
                  <div className="flex flex-wrap items-center gap-2 mt-0.5">
                    <p className="font-body text-body-md text-on-surface tabular-nums">
                      {allocatedEmployeesCount}
                    </p>
                    <button
                      type="button"
                      onClick={() => selectTab('allocations')}
                      className="font-label text-label-sm text-primary hover:underline"
                    >
                      View allocations
                    </button>
                  </div>
                </div>
              </section>

              {project.fundPhases && project.fundPhases.length > 0 ? (() => {
                const phaseTotal = project.fundPhases.reduce(
                  (acc, p) => acc + Number(p.allocated_amount || 0),
                  0,
                );
                const sanctionTotal =
                  project.project_fund_allocated !== null ? Number(project.project_fund_allocated) : null;
                const formatInr = (n: number) =>
                  `₹${new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2 }).format(n)}`;
                return (
                  <section className="bg-surface-container-lowest border border-outline-variant rounded overflow-hidden">
                    <div className="px-gutter-lg py-gutter-md border-b border-outline-variant flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h3 className="font-headline text-headline-md text-on-surface">
                          Phase-wise fund allocation
                        </h3>
                        <p className="font-body text-body-sm text-on-surface-variant">
                          Allocated budget breakdown by financial year / phase.
                        </p>
                      </div>
                      <span className="font-body text-body-sm text-on-surface-variant tabular-nums">
                        Assigned: <strong className="text-on-surface">{formatInr(phaseTotal)}</strong>
                        {sanctionTotal !== null && sanctionTotal >= phaseTotal
                          ? ` · Remaining: ${formatInr(sanctionTotal - phaseTotal)}`
                          : ''}
                      </span>
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse">
                        <thead>
                          <tr className="bg-surface-container-low border-b border-outline-variant">
                            <th className="px-gutter-md py-gutter-sm font-label text-label-md text-on-surface-variant">
                              Phase
                            </th>
                            <th className="px-gutter-md py-gutter-sm font-label text-label-md text-on-surface-variant text-right">
                              Allocated amount
                            </th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-outline-variant font-body text-body-sm">
                          {project.fundPhases.map((p, idx) => (
                            <tr key={p.phase_id ?? idx}>
                              <td className="px-gutter-md py-gutter-sm font-label text-label-md text-on-surface">
                                {p.phase_name}
                              </td>
                              <td className="px-gutter-md py-gutter-sm text-right tabular-nums text-on-surface">
                                {formatInr(Number(p.allocated_amount))}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </section>
                );
              })() : null}

              {project.project_description ? (
                <section className="bg-surface-container-lowest border border-outline-variant rounded p-gutter-lg flex flex-col gap-gutter-sm">
                  <h3 className="font-headline text-headline-md text-on-surface">Scope &amp; objectives</h3>
                  <p className="font-body text-body-md text-on-surface-variant whitespace-pre-line">
                    {project.project_description}
                  </p>
                </section>
              ) : null}

              <ProjectDocumentsSection
                projectId={project.project_id}
                documents={documents}
                canManage={canEdit}
                canArchive={canArchiveDocs}
                projectIsActive={project.is_active}
                compact
                onManageClick={() => selectTab('documents')}
                onChanged={loadProjectData}
              />
            </>
          ) : activeTab === 'documents' ? (
            <ProjectDocumentsSection
              projectId={project.project_id}
              documents={documents}
              canManage={canEdit}
              canArchive={canArchiveDocs}
              projectIsActive={project.is_active}
              onChanged={loadProjectData}
            />
          ) : activeTab === 'allocations' ? (
            <section className="bg-surface-container-lowest border border-outline-variant rounded">
              <div className="px-gutter-lg py-gutter-md border-b border-outline-variant flex flex-wrap items-center justify-between gap-gutter-md">
                <div>
                  <h3 className="font-headline text-headline-md text-on-surface">Project allocations</h3>
                  <p className="font-body text-body-sm text-on-surface-variant">
                    Employees allocated to this project.
                  </p>
                </div>
              </div>

              {allocationNotice ? (
                <div className="px-gutter-lg py-gutter-sm border-b border-outline-variant bg-status-success text-on-status-success font-body text-body-sm flex flex-wrap items-center justify-between gap-2">
                  <span>
                    {allocationNotice.message}{' '}
                    {allocationNotice.projectId && allocationNotice.projectName ? (
                      <Link
                        to={`/projects/${allocationNotice.projectId}?tab=allocations`}
                        className="font-label underline"
                      >
                        Open {allocationNotice.projectName}
                      </Link>
                    ) : null}
                  </span>
                  <button
                    type="button"
                    onClick={() => setAllocationNotice(null)}
                    className="font-label text-label-sm underline"
                  >
                    Dismiss
                  </button>
                </div>
              ) : null}

              {canAllocate && !project.project_manager_id ? (
                <div className="p-gutter-lg border-b border-outline-variant bg-status-warning/40 flex flex-col gap-gutter-md">
                  <div>
                    <h4 className="font-headline text-title-md text-on-surface">
                      Assign a Project Incharge before allocating employees
                    </h4>
                    <p className="font-body text-body-sm text-on-surface-variant mt-0.5">
                      {project.project_name} does not have a Project Incharge yet. Select and assign a Project Incharge first to unlock employee allocations.
                    </p>
                  </div>
                  <FormError message={assignError} />
                  <div className="flex flex-wrap items-end gap-gutter-md">
                    <div className="w-full sm:w-80">
                      <FormField label="Project Incharge" htmlFor="inline-assign-pm" required>
                        <Select
                          id="inline-assign-pm"
                          value={selectedManagerId}
                          onChange={(e) => setSelectedManagerId(e.target.value)}
                        >
                          <option value="">Select active employee...</option>
                          {managerOptions.map((m) => (
                            <option key={m.employee_id} value={m.employee_id}>
                              {m.employee_code} — {m.employee_name} ({formatRoleLabel(m.designation.designation_name)})
                            </option>
                          ))}
                        </Select>
                      </FormField>
                    </div>
                    <Button
                      type="button"
                      loading={assignSaving}
                      onClick={() => void handleAssignManager(selectedManagerId)}
                    >
                      Assign Project Incharge
                    </Button>
                  </div>
                </div>
              ) : null}

              {canAllocate && project.project_manager_id && showAllocatePanel ? (
                <div className="p-gutter-lg border-b border-outline-variant bg-surface flex flex-col gap-gutter-md">
                  <div className="flex items-center justify-between gap-gutter-sm">
                    <h4 className="font-headline text-title-md text-on-surface">
                      Allocate employee to {project.project_name}
                    </h4>
                  </div>
                  <DirectAllocationForm
                    lockedProject={project}
                    onSuccess={async (_created, addAnother) => {
                      await loadProjectData(true);
                      if (!addAnother) {
                        setShowAllocatePanel(false);
                      }
                    }}
                    onCancel={() => setShowAllocatePanel(false)}
                  />
                </div>
              ) : null}

              {isHR && project.is_active && !canAllocate ? (
                <p className="px-gutter-lg py-gutter-sm border-b border-outline-variant bg-surface font-body text-body-sm text-on-surface-variant">
                  Only Active projects can receive new employee allocations.
                </p>
              ) : null}

              {allocations.length === 0 ? (
                <p className="p-gutter-lg font-body text-body-md text-on-surface-variant">
                  No employees allocated to this project yet.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-surface-container-low border-b border-outline-variant">
                        <th className="px-gutter-md py-gutter-sm font-label text-label-md text-on-surface-variant">Employee</th>
                        <th className="px-gutter-md py-gutter-sm font-label text-label-md text-on-surface-variant">Project role</th>
                        <th className="px-gutter-md py-gutter-sm font-label text-label-md text-on-surface-variant">Dates</th>
                        <th className="px-gutter-md py-gutter-sm font-label text-label-md text-on-surface-variant">Remuneration</th>
                        <th className="px-gutter-md py-gutter-sm font-label text-label-md text-on-surface-variant">Status</th>
                        {isHR ? (
                          <th className="px-gutter-md py-gutter-sm font-label text-label-md text-on-surface-variant text-right">Actions</th>
                        ) : null}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-outline-variant font-body text-body-sm">
                      {allocations.map((a) => (
                        <tr key={a.allocation_id} className="hover:bg-surface-container-low/50">
                          <td className="px-gutter-md py-gutter-sm">
                            <div className="flex flex-col">
                              <Link
                                to={`/employees/${a.employee_id}`}
                                className="font-label text-label-md text-on-surface hover:text-primary hover:underline"
                              >
                                {a.employee.employee_name}
                              </Link>
                              <span className="text-label-sm text-on-surface-variant tabular-nums">
                                {a.employee.employee_code}
                              </span>
                            </div>
                          </td>
                          <td className="px-gutter-md py-gutter-sm">
                            <div className="flex flex-col">
                              <span className="text-on-surface">{a.project_role}</span>
                              {a.posting_location ? (
                                <span className="text-label-sm text-on-surface-variant">
                                  Posting: {a.posting_location}
                                </span>
                              ) : null}
                              {a.remarks ? (
                                <span className="text-label-sm text-on-surface-variant break-all">
                                  {a.remarks}
                                </span>
                              ) : null}
                            </div>
                          </td>
                          <td className="px-gutter-md py-gutter-sm tabular-nums text-on-surface-variant whitespace-nowrap">
                            {formatDisplayDate(a.allocation_start_date)}
                            {a.allocation_end_date ? ` → ${formatDisplayDate(a.allocation_end_date)}` : ' → Open'}
                          </td>
                          <td className="px-gutter-md py-gutter-sm tabular-nums text-on-surface-variant whitespace-nowrap">
                            {a.remuneration !== null ? a.remuneration : '—'}
                          </td>
                          <td className="px-gutter-md py-gutter-sm whitespace-nowrap">
                            <StatusBadge status={a.allocation_status} />
                          </td>
                          {isHR ? (
                            <td className="px-gutter-md py-gutter-sm text-right whitespace-nowrap">
                              <div className="inline-flex items-center gap-gutter-md">
                                <button
                                  type="button"
                                  onClick={() => openEditDialog(a)}
                                  className="font-label text-label-md text-primary hover:underline"
                                >
                                  Edit
                                </button>
                                {a.allocation_status === 'ALLOCATED' ? (
                                  <>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setAllocationNotice(null);
                                        setReallocateTarget(toActionTarget(a));
                                      }}
                                      className="font-label text-label-md text-primary hover:underline"
                                    >
                                      Reallocate
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setAllocationNotice(null);
                                        setDeallocateTarget(toActionTarget(a));
                                      }}
                                      className="font-label text-label-md text-error hover:underline"
                                    >
                                      Deallocate
                                    </button>
                                  </>
                                ) : null}
                              </div>
                            </td>
                          ) : null}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          ) : (
            <section className="bg-surface-container-lowest border border-outline-variant rounded overflow-hidden">
              <div className="px-gutter-lg py-gutter-md border-b border-outline-variant flex flex-wrap items-center justify-between gap-gutter-md">
                <div>
                  <h3 className="font-headline text-headline-md text-on-surface">Project attendance</h3>
                  <p className="font-body text-body-sm text-on-surface-variant">
                    Monthly attendance submissions for employees allocated to this project.
                  </p>
                </div>
                <Button onClick={() => navigate(`/attendance?project_id=${project.project_id}`)}>
                  Open monthly attendance
                </Button>
              </div>

              {attendanceSubmissions.length === 0 ? (
                <p className="p-gutter-lg font-body text-body-md text-on-surface-variant">
                  No attendance submissions recorded for this project yet.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-surface-container-low border-b border-outline-variant">
                        <th className="px-gutter-md py-gutter-sm font-label text-label-md text-on-surface-variant">Month</th>
                        <th className="px-gutter-md py-gutter-sm font-label text-label-md text-on-surface-variant">Employees</th>
                        <th className="px-gutter-md py-gutter-sm font-label text-label-md text-on-surface-variant">Status</th>
                        <th className="px-gutter-md py-gutter-sm font-label text-label-md text-on-surface-variant text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-outline-variant font-body text-body-sm">
                      {attendanceSubmissions.map((s) => (
                        <tr key={s.submission_id} className="hover:bg-surface-container-low/50">
                          <td className="px-gutter-md py-gutter-sm tabular-nums text-on-surface">
                            {s.attendance_month.slice(0, 7)}
                          </td>
                          <td className="px-gutter-md py-gutter-sm tabular-nums text-on-surface">
                            {s.entries_count}
                          </td>
                          <td className="px-gutter-md py-gutter-sm">
                            <StatusBadge status={s.submission_status} />
                          </td>
                          <td className="px-gutter-md py-gutter-sm text-right">
                            <button
                              type="button"
                              onClick={() =>
                                navigate(
                                  `/attendance?project_id=${project.project_id}&month=${s.attendance_month.slice(0, 7)}`,
                                )
                              }
                              className="font-label text-label-md text-primary hover:underline"
                            >
                              Open sheet
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          )}
        </div>
      )}

      <DeallocateDialog
        target={deallocateTarget}
        onSuccess={async (released) => {
          setDeallocateTarget(null);
          setAllocationNotice({
            message: `Deallocated ${released.employee.employee_name} from ${released.project.project_name}.`,
          });
          await loadProjectData(true);
        }}
        onCancel={() => setDeallocateTarget(null)}
      />

      <ReallocateDialog
        target={reallocateTarget}
        onSuccess={async ({ released, created }) => {
          setReallocateTarget(null);
          setAllocationNotice({
            message: `Reallocated ${released.employee.employee_name} from ${released.project.project_name} to ${created.project.project_name}.`,
            projectId: created.project_id,
            projectName: created.project.project_name,
          });
          await loadProjectData(true);
        }}
        onCancel={() => setReallocateTarget(null)}
      />

      <ConfirmDialog
        open={Boolean(editTarget)}
        title="Edit allocation"
        description={
          editTarget
            ? `${editTarget.employee.employee_name} (${editTarget.employee.employee_code})`
            : undefined
        }
        confirmLabel="Save changes"
        loading={editSaving}
        error={editError}
        onConfirm={handleConfirmEdit}
        onCancel={() => setEditTarget(null)}
      >
        <div className="flex flex-col gap-gutter-sm">
          <FormField label="Project role" htmlFor="proj-edit-alloc-role" required>
            <Input
              id="proj-edit-alloc-role"
              type="text"
              value={editRole}
              onChange={(e) => setEditRole(e.target.value)}
            />
          </FormField>
          <FormField label="Start date" htmlFor="proj-edit-alloc-start" required>
            <DatePicker
              id="proj-edit-alloc-start"
              value={editStartDate}
              onChange={(e) => setEditStartDate(e.target.value)}
            />
          </FormField>
          <FormField label="End date" htmlFor="proj-edit-alloc-end" hint="Optional for open-ended allocations.">
            <DatePicker
              id="proj-edit-alloc-end"
              value={editEndDate}
              onChange={(e) => setEditEndDate(e.target.value)}
            />
          </FormField>
          <FormField label="Remuneration" htmlFor="proj-edit-alloc-remun" hint="Stored figure only.">
            <Input
              id="proj-edit-alloc-remun"
              type="number"
              step="0.01"
              min="0"
              value={editRemuneration}
              onChange={(e) => setEditRemuneration(e.target.value)}
            />
          </FormField>
          <FormField label="Remarks" htmlFor="edit-alloc-remarks">
            <Input
              id="edit-alloc-remarks"
              type="text"
              maxLength={500}
              placeholder="Optional note (e.g. Yearly Renewal)"
              value={editRemarks}
              onChange={(e) => setEditRemarks(e.target.value)}
            />
          </FormField>
        </div>
      </ConfirmDialog>
      <ConfirmDialog
        open={assignModalOpen}
        title="Assign Project Incharge"
        description={
          project
            ? `Choose the active employee responsible for managing ${project.project_name}.`
            : undefined
        }
        confirmLabel="Assign Project Incharge"
        loading={assignSaving}
        error={assignError}
        onConfirm={() => void handleAssignManager(selectedManagerId, true)}
        onCancel={() => setAssignModalOpen(false)}
      >
        <FormField label="Project Incharge" htmlFor="modal-assign-pm" required>
          <Select
            id="modal-assign-pm"
            value={selectedManagerId}
            onChange={(e) => setSelectedManagerId(e.target.value)}
          >
            <option value="">Select active employee...</option>
            {managerOptions.map((m) => (
              <option key={m.employee_id} value={m.employee_id}>
                {m.employee_code} — {m.employee_name} ({formatRoleLabel(m.designation.designation_name)})
              </option>
            ))}
          </Select>
        </FormField>
      </ConfirmDialog>
    </AppLayout>
  );
}
