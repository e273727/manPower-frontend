import { useEffect, useState } from 'react';
import { ArrowLeft, Plus } from 'lucide-react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { allocationsApi } from '../../api/allocations.api';
import { extractErrorMessage } from '../../api/client';
import { projectsApi } from '../../api/projects.api';
import { requisitionsApi } from '../../api/requisitions.api';
import { FormError } from '../../components/form/FormError';
import { Button } from '../../components/ui/Button';
import { Spinner } from '../../components/ui/Spinner';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { useAuth } from '../../hooks/useAuth';
import { AppLayout } from '../../layouts/AppLayout';
import { AllocationRecord, ProjectRecord, RequisitionRecord } from '../../types';
import { toDateInput } from '../../utils/formatDate';

type TabKey = 'overview' | 'requisitions' | 'allocations';

export function ProjectDetailPage() {
  const { id } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const canEdit = user?.role_name === 'HR Manager' || user?.role_name === 'Project Manager';
  const isHR = user?.role_name === 'HR Manager';

  const tabParam = searchParams.get('tab');
  const activeTab: TabKey =
    tabParam === 'requisitions'
      ? 'requisitions'
      : tabParam === 'allocations'
        ? 'allocations'
        : 'overview';

  const [project, setProject] = useState<ProjectRecord | null>(null);
  const [requisitions, setRequisitions] = useState<RequisitionRecord[]>([]);
  const [allocations, setAllocations] = useState<AllocationRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    let cancelled = false;
    setLoading(true);
    setError(null);

    Promise.all([
      projectsApi.getById(Number(id)),
      requisitionsApi.list({ project_id: Number(id), page: 1, pageSize: 100, is_active: 'true' }),
      allocationsApi.list({ project_id: Number(id), page: 1, pageSize: 100, is_active: 'true' }),
    ])
      .then(([proj, reqRes, allocRes]) => {
        if (cancelled) return;
        setProject(proj);
        setRequisitions(reqRes.items);
        setAllocations(allocRes.items);
      })
      .catch((err) => {
        if (!cancelled) setError(extractErrorMessage(err));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [id]);

  function selectTab(tab: TabKey) {
    const next = new URLSearchParams(searchParams);
    if (tab === 'overview') {
      next.delete('tab');
    } else {
      next.set('tab', tab);
    }
    setSearchParams(next, { replace: true });
  }

  return (
    <AppLayout title="Project detail">
      <FormError message={error} />

      {loading || !project ? (
        <div className="bg-surface-container-lowest border border-outline-variant rounded">
          <Spinner label="Loading project..." />
        </div>
      ) : (
        <div className="flex flex-col gap-gutter-lg">
          <div className="flex flex-wrap items-center justify-between gap-gutter-md">
            <div className="flex flex-col gap-1">
              <button
                type="button"
                onClick={() => navigate('/projects')}
                className="inline-flex items-center gap-1.5 font-label text-label-md text-on-surface-variant hover:text-on-surface w-fit"
              >
                <ArrowLeft className="w-4 h-4" />
                Back to projects
              </button>
              <div className="flex items-center gap-gutter-sm pt-1">
                <h2 className="font-headline text-headline-lg text-on-surface">{project.project_name}</h2>
                <StatusBadge status={project.activity_status} />
                <StatusBadge status={project.is_active} />
              </div>
              <p className="font-body text-body-sm text-on-surface-variant tabular-nums">
                {project.project_code}
              </p>
            </div>

            {canEdit ? (
              <Button variant="secondary" onClick={() => navigate(`/projects/${project.project_id}/edit`)}>
                Edit project
              </Button>
            ) : null}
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
              aria-selected={activeTab === 'requisitions'}
              onClick={() => selectTab('requisitions')}
              className={`pb-gutter-sm font-label text-label-md border-b-2 transition-colors tabular-nums ${
                activeTab === 'requisitions'
                  ? 'border-primary text-primary'
                  : 'border-transparent text-on-surface-variant hover:text-on-surface'
              }`}
            >
              Requisitions ({requisitions.length})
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
          </div>

          {activeTab === 'overview' ? (
            <>
              <section className="bg-surface-container-lowest border border-outline-variant rounded p-gutter-lg grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-gutter-md">
                <div>
                  <p className="font-label text-label-sm text-on-surface-variant">Project manager</p>
                  <p className="font-body text-body-md text-on-surface mt-0.5">
                    {project.projectManager.employee_name} ({project.projectManager.employee_code})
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
                    {project.project_fund_allocated !== null ? project.project_fund_allocated : '—'}
                  </p>
                </div>
                <div>
                  <p className="font-label text-label-sm text-on-surface-variant">Starting date</p>
                  <p className="font-body text-body-md text-on-surface tabular-nums mt-0.5">
                    {toDateInput(project.project_starting_date)}
                  </p>
                </div>
                <div>
                  <p className="font-label text-label-sm text-on-surface-variant">Ending date</p>
                  <p className="font-body text-body-md text-on-surface tabular-nums mt-0.5">
                    {project.project_ending_date ? toDateInput(project.project_ending_date) : 'Open-ended'}
                  </p>
                </div>
              </section>

              {project.project_description ? (
                <section className="bg-surface-container-lowest border border-outline-variant rounded p-gutter-lg flex flex-col gap-gutter-sm">
                  <h3 className="font-headline text-headline-md text-on-surface">Scope &amp; objectives</h3>
                  <p className="font-body text-body-md text-on-surface-variant whitespace-pre-line">
                    {project.project_description}
                  </p>
                </section>
              ) : null}
            </>
          ) : activeTab === 'requisitions' ? (
            <section className="bg-surface-container-lowest border border-outline-variant rounded overflow-hidden">
              <div className="px-gutter-lg py-gutter-md border-b border-outline-variant flex flex-wrap items-center justify-between gap-gutter-md">
                <div>
                  <h3 className="font-headline text-headline-md text-on-surface">Project requisitions</h3>
                  <p className="font-body text-body-sm text-on-surface-variant">
                    Manpower requests raised for this project and their current fulfilment.
                  </p>
                </div>
                {canEdit && project.is_active ? (
                  <Button
                    onClick={() => navigate(`/requisitions/new?project_id=${project.project_id}`)}
                  >
                    <Plus className="w-4 h-4" />
                    New requisition
                  </Button>
                ) : null}
              </div>

              {requisitions.length === 0 ? (
                <p className="p-gutter-lg font-body text-body-md text-on-surface-variant">
                  No requisitions have been raised for this project yet.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-surface-container-low border-b border-outline-variant">
                        <th className="px-gutter-md py-gutter-sm font-label text-label-md text-on-surface-variant">Req #</th>
                        <th className="px-gutter-md py-gutter-sm font-label text-label-md text-on-surface-variant">Type</th>
                        <th className="px-gutter-md py-gutter-sm font-label text-label-md text-on-surface-variant">Designation &amp; skill</th>
                        <th className="px-gutter-md py-gutter-sm font-label text-label-md text-on-surface-variant">Required dates</th>
                        <th className="px-gutter-md py-gutter-sm font-label text-label-md text-on-surface-variant">Fulfilment</th>
                        <th className="px-gutter-md py-gutter-sm font-label text-label-md text-on-surface-variant">Status</th>
                        <th className="px-gutter-md py-gutter-sm font-label text-label-md text-on-surface-variant text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-outline-variant font-body text-body-sm">
                      {requisitions.map((r) => (
                        <tr key={r.requisition_id} className="hover:bg-surface-container-low/50">
                          <td className="px-gutter-md py-gutter-sm tabular-nums whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => navigate(`/requisitions/${r.requisition_id}`)}
                              className="font-label text-label-md text-primary hover:underline"
                            >
                              REQ-{r.requisition_id}
                            </button>
                          </td>
                          <td className="px-gutter-md py-gutter-sm whitespace-nowrap">
                            <StatusBadge status={r.requisition_type} />
                          </td>
                          <td className="px-gutter-md py-gutter-sm">
                            <div className="flex flex-col">
                              <span className="text-on-surface">{r.designation.designation_name}</span>
                              <span className="text-label-sm text-on-surface-variant">{r.skill.skill_name}</span>
                            </div>
                          </td>
                          <td className="px-gutter-md py-gutter-sm tabular-nums text-on-surface-variant whitespace-nowrap">
                            {toDateInput(r.required_from)}
                            {r.required_to ? ` → ${toDateInput(r.required_to)}` : ' → Open'}
                          </td>
                          <td className="px-gutter-md py-gutter-sm tabular-nums text-on-surface whitespace-nowrap">
                            {r.filled_count} of {r.headcount}
                          </td>
                          <td className="px-gutter-md py-gutter-sm whitespace-nowrap">
                            <StatusBadge status={r.requisition_status} />
                          </td>
                          <td className="px-gutter-md py-gutter-sm text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-gutter-md">
                              {isHR &&
                              (r.requisition_status === 'APPROVED' ||
                                r.requisition_status === 'PARTIALLY_FULFILLED') &&
                              r.filled_count < r.headcount ? (
                                <button
                                  type="button"
                                  onClick={() =>
                                    navigate(`/allocations/new?requisition_id=${r.requisition_id}`)
                                  }
                                  className="font-label text-label-md text-primary hover:underline"
                                >
                                  Allocate
                                </button>
                              ) : null}
                              <button
                                type="button"
                                onClick={() => navigate(`/requisitions/${r.requisition_id}`)}
                                className="font-label text-label-md text-primary hover:underline"
                              >
                                View
                              </button>
                            </div>
                          </td>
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
                  <h3 className="font-headline text-headline-md text-on-surface">Project allocations</h3>
                  <p className="font-body text-body-sm text-on-surface-variant">
                    Employees allocated to this project against approved requisitions.
                  </p>
                </div>
                {isHR && project.is_active ? (
                  <Button onClick={() => navigate('/allocations/new')}>
                    <Plus className="w-4 h-4" />
                    Allocate employee
                  </Button>
                ) : null}
              </div>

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
                        <th className="px-gutter-md py-gutter-sm font-label text-label-md text-on-surface-variant">Skill / Req</th>
                        <th className="px-gutter-md py-gutter-sm font-label text-label-md text-on-surface-variant">Dates</th>
                        <th className="px-gutter-md py-gutter-sm font-label text-label-md text-on-surface-variant">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-outline-variant font-body text-body-sm">
                      {allocations.map((a) => (
                        <tr key={a.allocation_id} className="hover:bg-surface-container-low/50">
                          <td className="px-gutter-md py-gutter-sm">
                            <div className="flex flex-col">
                              <span className="font-label text-label-md text-on-surface">
                                {a.employee.employee_name}
                              </span>
                              <span className="text-label-sm text-on-surface-variant tabular-nums">
                                {a.employee.employee_code}
                              </span>
                            </div>
                          </td>
                          <td className="px-gutter-md py-gutter-sm text-on-surface">{a.project_role}</td>
                          <td className="px-gutter-md py-gutter-sm text-on-surface-variant">
                            {a.requisition
                              ? `REQ-${a.requisition.requisition_id} (${a.requisition.skill.skill_name})`
                              : '—'}
                          </td>
                          <td className="px-gutter-md py-gutter-sm tabular-nums text-on-surface-variant whitespace-nowrap">
                            {toDateInput(a.allocation_start_date)}
                            {a.allocation_end_date ? ` → ${toDateInput(a.allocation_end_date)}` : ' → Open'}
                          </td>
                          <td className="px-gutter-md py-gutter-sm whitespace-nowrap">
                            <StatusBadge status={a.allocation_status} />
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
    </AppLayout>
  );
}
