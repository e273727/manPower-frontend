import { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, Plus } from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { allocationsApi } from '../../api/allocations.api';
import { extractErrorMessage } from '../../api/client';
import { requisitionsApi } from '../../api/requisitions.api';
import { FormError } from '../../components/form/FormError';
import { FormField } from '../../components/form/FormField';
import { Button } from '../../components/ui/Button';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { Spinner } from '../../components/ui/Spinner';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { StepItem, Stepper } from '../../components/ui/Stepper';
import { useAuth } from '../../hooks/useAuth';
import { AppLayout } from '../../layouts/AppLayout';
import { AllocationRecord, RequisitionApprovalRecord, RequisitionRecord } from '../../types';
import { formatDisplayDateTime, toDateInput } from '../../utils/formatDate';
import { RequisitionAllocationForm } from '../allocations/RequisitionAllocationForm';

function buildSteps(req: RequisitionRecord): StepItem[] {
  const status = req.requisition_status;
  if (status === 'PENDING_APPROVAL') {
    return [
      { label: 'Submitted', state: 'done' },
      { label: 'Approval', state: 'current' },
      { label: 'Fulfilment', state: 'upcoming' },
    ];
  }
  if (status === 'APPROVED' || status === 'PARTIALLY_FULFILLED') {
    return [
      { label: 'Submitted', state: 'done' },
      { label: 'Approval', state: 'done' },
      { label: 'Fulfilment', state: 'current' },
    ];
  }
  if (status === 'FULFILLED') {
    return [
      { label: 'Submitted', state: 'done' },
      { label: 'Approval', state: 'done' },
      { label: 'Fulfilment', state: 'done' },
    ];
  }
  return [
    { label: 'Submitted', state: 'done' },
    { label: status === 'REJECTED' ? 'Rejected' : 'Cancelled', state: 'current' },
    { label: 'Fulfilment', state: 'upcoming' },
  ];
}

export function ApprovalPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();

  const canDecide = user?.role_name === 'HR Manager' || user?.role_name === 'Super Admin';
  const canModify = user?.role_name === 'HR Manager' || user?.role_name === 'Project Manager';
  const isHR = user?.role_name === 'HR Manager';

  const [requisition, setRequisition] = useState<RequisitionRecord | null>(null);
  const [approvals, setApprovals] = useState<RequisitionApprovalRecord[]>([]);
  const [allocations, setAllocations] = useState<AllocationRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [comments, setComments] = useState('');
  const [decisionError, setDecisionError] = useState<string | null>(null);
  const [submittingDecision, setSubmittingDecision] = useState(false);

  const [showCancelConfirm, setShowCancelConfirm] = useState(false);
  const [cancelError, setCancelError] = useState<string | null>(null);
  const [cancelling, setCancelling] = useState(false);

  const [showAllocateForm, setShowAllocateForm] = useState(true);

  const loadData = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setError(null);
    try {
      const [reqData, approvalRows, allocRes] = await Promise.all([
        requisitionsApi.getById(Number(id)),
        requisitionsApi.getApprovals(Number(id)),
        allocationsApi.list({ requisition_id: Number(id), page: 1, pageSize: 100, is_active: 'true' }),
      ]);
      setRequisition(reqData);
      setApprovals(approvalRows);
      setAllocations(allocRes.items);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  async function handleDecision(decision: 'APPROVED' | 'REJECTED') {
    if (!requisition) return;
    setDecisionError(null);
    if (decision === 'REJECTED' && !comments.trim()) {
      setDecisionError('Comments are required when rejecting a requisition.');
      return;
    }

    setSubmittingDecision(true);
    try {
      await requisitionsApi.decide(requisition.requisition_id, {
        decision,
        comments: comments.trim() || null,
      });
      setComments('');
      if (decision === 'APPROVED') {
        setShowAllocateForm(true);
      }
      await loadData();
    } catch (err) {
      setDecisionError(extractErrorMessage(err));
    } finally {
      setSubmittingDecision(false);
    }
  }

  async function handleConfirmCancel() {
    if (!requisition) return;
    setCancelling(true);
    setCancelError(null);
    try {
      await requisitionsApi.cancel(requisition.requisition_id);
      setShowCancelConfirm(false);
      await loadData();
    } catch (err) {
      setCancelError(extractErrorMessage(err));
    } finally {
      setCancelling(false);
    }
  }

  return (
    <AppLayout title={requisition ? `Requisition REQ-${requisition.requisition_id}` : 'Requisition detail'}>
      <FormError message={error} />

      {loading || !requisition ? (
        <div className="bg-surface-container-lowest border border-outline-variant rounded">
          <Spinner label="Loading requisition..." />
        </div>
      ) : (
        <div className="flex flex-col gap-gutter-xl">
          <div className="flex flex-wrap items-center justify-between gap-gutter-md">
            <div className="flex flex-col gap-1">
              <button
                type="button"
                onClick={() => navigate('/requisitions')}
                className="inline-flex items-center gap-1.5 font-label text-label-md text-on-surface-variant hover:text-on-surface w-fit"
              >
                <ArrowLeft className="w-4 h-4" />
                Back to requisitions
              </button>
              <div className="flex flex-wrap items-center gap-gutter-sm pt-1">
                <h2 className="font-headline text-headline-lg text-on-surface tabular-nums">
                  REQ-{requisition.requisition_id}
                </h2>
                <StatusBadge status={requisition.requisition_type} />
                <StatusBadge status={requisition.requisition_status} />
                <StatusBadge status={requisition.is_active} />
              </div>
              <p className="font-body text-body-sm text-on-surface-variant">
                <Link to={`/projects/${requisition.project_id}`} className="text-primary hover:underline">
                  {requisition.project.project_code} — {requisition.project.project_name}
                </Link>
              </p>
            </div>

            {isHR &&
            requisition.is_active &&
            (requisition.requisition_status === 'APPROVED' ||
              requisition.requisition_status === 'PARTIALLY_FULFILLED') &&
            requisition.filled_count < requisition.headcount ? (
              <div className="flex items-center gap-gutter-sm">
                <Button
                  onClick={() => setShowAllocateForm((prev) => !prev)}
                >
                  <Plus className="w-4 h-4" />
                  {showAllocateForm ? 'Hide allocate form' : 'Allocate employee'}
                </Button>
              </div>
            ) : null}

            {canModify && requisition.is_active ? (
              <div className="flex items-center gap-gutter-sm">
                {requisition.requisition_status === 'PENDING_APPROVAL' ? (
                  <Button
                    variant="secondary"
                    onClick={() => navigate(`/requisitions/${requisition.requisition_id}/edit`)}
                  >
                    Edit requisition
                  </Button>
                ) : null}
                {(requisition.requisition_status === 'PENDING_APPROVAL' ||
                  (requisition.requisition_status === 'APPROVED' && requisition.filled_count === 0)) ? (
                  <Button
                    variant="secondary"
                    onClick={() => {
                      setCancelError(null);
                      setShowCancelConfirm(true);
                    }}
                  >
                    Cancel requisition
                  </Button>
                ) : null}
              </div>
            ) : null}
          </div>

          <Stepper steps={buildSteps(requisition)} ariaLabel="Requisition progress" />

          <section className="bg-surface-container-lowest border border-outline-variant rounded p-gutter-lg grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-gutter-md">
            <div>
              <p className="font-label text-label-sm text-on-surface-variant">Designation</p>
              <p className="font-body text-body-md text-on-surface mt-0.5">
                {requisition.designation.designation_name}
              </p>
            </div>
            <div>
              <p className="font-label text-label-sm text-on-surface-variant">Skill</p>
              <p className="font-body text-body-md text-on-surface mt-0.5">
                {requisition.skill.skill_name}
              </p>
            </div>
            <div>
              <p className="font-label text-label-sm text-on-surface-variant">Fulfilment</p>
              <p className="font-body text-body-md text-on-surface tabular-nums mt-0.5">
                {requisition.filled_count} of {requisition.headcount} filled
              </p>
            </div>
            <div>
              <p className="font-label text-label-sm text-on-surface-variant">Required from</p>
              <p className="font-body text-body-md text-on-surface tabular-nums mt-0.5">
                {toDateInput(requisition.required_from)}
              </p>
            </div>
            <div>
              <p className="font-label text-label-sm text-on-surface-variant">Required to</p>
              <p className="font-body text-body-md text-on-surface tabular-nums mt-0.5">
                {requisition.required_to ? toDateInput(requisition.required_to) : 'Open-ended'}
              </p>
            </div>
            <div>
              <p className="font-label text-label-sm text-on-surface-variant">Requested by</p>
              <p className="font-body text-body-md text-on-surface mt-0.5">
                {requisition.requestedByUser.employee.employee_name} ({requisition.requestedByUser.username})
              </p>
            </div>
          </section>

          {canDecide && requisition.requisition_status === 'PENDING_APPROVAL' && requisition.is_active ? (
            <section className="bg-surface-container-lowest border border-outline-variant rounded p-gutter-lg flex flex-col gap-gutter-md max-w-2xl">
              <h3 className="font-headline text-headline-md text-on-surface">Approval decision</h3>
              <FormError message={decisionError} />
              <FormField
                label="Comments"
                htmlFor="approval-comments"
                hint="Optional when approving; required when rejecting."
              >
                <textarea
                  id="approval-comments"
                  rows={3}
                  maxLength={500}
                  value={comments}
                  onChange={(e) => setComments(e.target.value)}
                  className="w-full px-3 py-2 text-body-md bg-surface-container-lowest border border-outline-variant rounded text-on-surface placeholder:text-outline focus:outline-none focus:ring-2 focus:ring-primary focus:border-primary"
                  placeholder="Enter review notes or rejection reason..."
                />
              </FormField>
              <div className="flex items-center justify-end gap-gutter-sm">
                <Button
                  variant="destructive"
                  loading={submittingDecision}
                  onClick={() => handleDecision('REJECTED')}
                >
                  Reject
                </Button>
                <Button loading={submittingDecision} onClick={() => handleDecision('APPROVED')}>
                  Approve
                </Button>
              </div>
            </section>
          ) : null}

          <section className="bg-surface-container-lowest border border-outline-variant rounded overflow-hidden">
            <div className="px-gutter-lg py-gutter-md border-b border-outline-variant flex flex-wrap items-center justify-between gap-gutter-md">
              <div>
                <h3 className="font-headline text-headline-md text-on-surface">Allocated employees</h3>
                <p className="font-body text-body-sm text-on-surface-variant tabular-nums">
                  {requisition.filled_count} of {requisition.headcount} positions filled (Skill:{' '}
                  {requisition.skill.skill_name})
                </p>
              </div>
              {isHR &&
              requisition.is_active &&
              (requisition.requisition_status === 'APPROVED' ||
                requisition.requisition_status === 'PARTIALLY_FULFILLED') &&
              requisition.filled_count < requisition.headcount ? (
                <Button
                  variant="secondary"
                  onClick={() => setShowAllocateForm((prev) => !prev)}
                >
                  <Plus className="w-4 h-4" />
                  {showAllocateForm ? 'Hide form' : 'Allocate employee'}
                </Button>
              ) : null}
            </div>
            {isHR &&
            showAllocateForm &&
            requisition.is_active &&
            (requisition.requisition_status === 'APPROVED' ||
              requisition.requisition_status === 'PARTIALLY_FULFILLED') &&
            requisition.filled_count < requisition.headcount ? (
              <div className="p-gutter-lg border-b border-outline-variant bg-surface">
                <h4 className="font-headline text-title-md text-on-surface mb-gutter-md">
                  Assign employee matching {requisition.skill.skill_name}
                </h4>
                <RequisitionAllocationForm
                  requisition={requisition}
                  onSuccess={loadData}
                  onCancel={() => setShowAllocateForm(false)}
                />
              </div>
            ) : null}
            {allocations.length === 0 ? (
              <p className="p-gutter-lg font-body text-body-md text-on-surface-variant">
                {requisition.requisition_status === 'APPROVED' ||
                requisition.requisition_status === 'PARTIALLY_FULFILLED'
                  ? 'No employees allocated yet. Use Allocate employee to assign staff matching the required skill.'
                  : 'Allocations can be created once this requisition is approved.'}
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-surface-container-low border-b border-outline-variant">
                      <th className="px-gutter-md py-gutter-sm font-label text-label-md text-on-surface-variant">Employee</th>
                      <th className="px-gutter-md py-gutter-sm font-label text-label-md text-on-surface-variant">Project role</th>
                      <th className="px-gutter-md py-gutter-sm font-label text-label-md text-on-surface-variant">Dates</th>
                      <th className="px-gutter-md py-gutter-sm font-label text-label-md text-on-surface-variant">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-outline-variant font-body text-body-sm">
                    {allocations.map((a) => (
                      <tr key={a.allocation_id}>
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
                        <td className="px-gutter-md py-gutter-sm tabular-nums text-on-surface-variant">
                          {toDateInput(a.allocation_start_date)}
                          {a.allocation_end_date ? ` → ${toDateInput(a.allocation_end_date)}` : ' → Open'}
                        </td>
                        <td className="px-gutter-md py-gutter-sm">
                          <StatusBadge status={a.allocation_status} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <section className="bg-surface-container-lowest border border-outline-variant rounded overflow-hidden">
            <div className="px-gutter-lg py-gutter-md border-b border-outline-variant">
              <h3 className="font-headline text-headline-md text-on-surface">Approval history</h3>
            </div>
            {approvals.length === 0 ? (
              <p className="p-gutter-lg font-body text-body-md text-on-surface-variant">
                No approval records found.
              </p>
            ) : (
              <div className="divide-y divide-outline-variant">
                {approvals.map((a) => (
                  <div
                    key={a.approval_id}
                    className="px-gutter-lg py-gutter-md flex flex-wrap items-start justify-between gap-gutter-md"
                  >
                    <div className="flex flex-col gap-1">
                      <div className="flex items-center gap-gutter-sm">
                        <span className="font-label text-label-md text-on-surface tabular-nums">
                          Level {a.approval_level}
                        </span>
                        <StatusBadge status={a.decision} />
                      </div>
                      <p className="font-body text-body-sm text-on-surface-variant">
                        {a.approver
                          ? `Decided by ${a.approver.employee.employee_name} (${a.approver.username})`
                          : 'Awaiting HR Manager or Super Admin decision'}
                      </p>
                      {a.comments ? (
                        <p className="font-body text-body-md text-on-surface pt-1">{a.comments}</p>
                      ) : null}
                    </div>
                    <span className="font-body text-body-sm text-on-surface-variant tabular-nums">
                      {a.decided_at ? formatDisplayDateTime(a.decided_at) : 'Pending'}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      <ConfirmDialog
        open={showCancelConfirm}
        title="Cancel requisition"
        description={
          requisition
            ? `Cancel requisition REQ-${requisition.requisition_id}? Cancelled requisitions cannot be approved or fulfilled.`
            : undefined
        }
        confirmLabel="Cancel requisition"
        variant="destructive"
        loading={cancelling}
        error={cancelError}
        onConfirm={handleConfirmCancel}
        onCancel={() => setShowCancelConfirm(false)}
      />
    </AppLayout>
  );
}
