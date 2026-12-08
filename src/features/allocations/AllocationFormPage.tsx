import React, { useEffect, useMemo, useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { allocationsApi } from '../../api/allocations.api';
import { extractErrorMessage } from '../../api/client';
import { requisitionsApi } from '../../api/requisitions.api';
import { FormError } from '../../components/form/FormError';
import { FormField } from '../../components/form/FormField';
import { Button } from '../../components/ui/Button';
import { DatePicker } from '../../components/ui/DatePicker';
import { Input } from '../../components/ui/Input';
import { Select } from '../../components/ui/Select';
import { Spinner } from '../../components/ui/Spinner';
import { AppLayout } from '../../layouts/AppLayout';
import { RequisitionRecord } from '../../types';
import { toDateInput } from '../../utils/formatDate';
import { isNonNegativeNumber } from '../../utils/validators';
import { RequisitionAllocationForm } from './RequisitionAllocationForm';

export function AllocationFormPage() {
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();

  const initialRequisitionId = searchParams.get('requisition_id') || '';

  const [requisitions, setRequisitions] = useState<RequisitionRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [requisitionId, setRequisitionId] = useState(initialRequisitionId);

  const [projectRole, setProjectRole] = useState('');
  const [remuneration, setRemuneration] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  const [editProjectLabel, setEditProjectLabel] = useState('');
  const [editEmployeeLabel, setEditEmployeeLabel] = useState('');
  const [editSkillName, setEditSkillName] = useState('');

  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const selectedRequisition = useMemo(
    () => requisitions.find((r) => String(r.requisition_id) === requisitionId) || null,
    [requisitions, requisitionId],
  );

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      try {
        if (isEdit && id) {
          const alloc = await allocationsApi.getById(Number(id));
          if (cancelled) return;
          setProjectRole(alloc.project_role);
          setRemuneration(alloc.remuneration !== null ? String(alloc.remuneration) : '');
          setStartDate(toDateInput(alloc.allocation_start_date));
          setEndDate(toDateInput(alloc.allocation_end_date));
          setEditProjectLabel(`${alloc.project.project_code} — ${alloc.project.project_name}`);
          setEditEmployeeLabel(`${alloc.employee.employee_code} — ${alloc.employee.employee_name}`);
          setEditSkillName(alloc.requisition?.skill.skill_name || '');
        } else {
          const [approvedRes, partialRes, directReq] = await Promise.all([
            requisitionsApi.list({
              page: 1,
              pageSize: 100,
              requisition_status: 'APPROVED',
              is_active: 'true',
            }),
            requisitionsApi.list({
              page: 1,
              pageSize: 100,
              requisition_status: 'PARTIALLY_FULFILLED',
              is_active: 'true',
            }),
            initialRequisitionId ? requisitionsApi.getById(Number(initialRequisitionId)) : Promise.resolve(null),
          ]);
          if (cancelled) return;

          const merged = [...approvedRes.items, ...partialRes.items].filter(
            (r) => r.filled_count < r.headcount,
          );
          if (directReq && !merged.some((r) => r.requisition_id === directReq.requisition_id)) {
            merged.unshift(directReq);
          }
          setRequisitions(merged);
          if (directReq) {
            setRequisitionId(String(directReq.requisition_id));
          }
        }
      } catch (err) {
        if (!cancelled) setFormError(extractErrorMessage(err));
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [id, isEdit, initialRequisitionId]);

  async function handleEditSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!id) return;
    setFormError(null);

    const errs: Record<string, string> = {};
    if (!projectRole.trim()) errs.projectRole = 'Project role is required.';
    if (!startDate) errs.startDate = 'Start date is required.';
    if (endDate && startDate && endDate < startDate) {
      errs.endDate = 'End date cannot be before start date.';
    }
    if (!isNonNegativeNumber(remuneration)) {
      errs.remuneration = 'Remuneration cannot be negative.';
    }

    setFieldErrors(errs);
    if (Object.keys(errs).length > 0) return;

    setSaving(true);
    try {
      await allocationsApi.update(Number(id), {
        project_role: projectRole.trim(),
        remuneration: remuneration !== '' ? Number(remuneration) : null,
        allocation_start_date: startDate,
        allocation_end_date: endDate || null,
      });
      navigate('/allocations');
    } catch (err) {
      setFormError(extractErrorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <AppLayout title={isEdit ? 'Edit allocation' : 'Allocate employee'}>
      <div className="flex flex-col gap-gutter-lg max-w-2xl">
        <button
          type="button"
          onClick={() =>
            initialRequisitionId ? navigate(`/requisitions/${initialRequisitionId}`) : navigate('/allocations')
          }
          className="inline-flex items-center gap-1.5 font-label text-label-md text-on-surface-variant hover:text-on-surface w-fit"
        >
          <ArrowLeft className="w-4 h-4" />
          {initialRequisitionId ? `Back to REQ-${initialRequisitionId}` : 'Back to allocations'}
        </button>

        {loading ? (
          <div className="bg-surface-container-lowest border border-outline-variant rounded">
            <Spinner label="Loading allocation form..." />
          </div>
        ) : isEdit ? (
          <form
            onSubmit={handleEditSubmit}
            noValidate
            className="bg-surface-container-lowest border border-outline-variant rounded p-gutter-lg flex flex-col gap-gutter-md"
          >
            <h2 className="font-headline text-headline-md text-on-surface">Edit project allocation</h2>

            <FormError message={formError} />

            <div className="bg-surface border border-outline-variant rounded p-gutter-md grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm">
              <div>
                <p className="font-label text-label-sm text-on-surface-variant">Project</p>
                <p className="font-body text-body-md text-on-surface">{editProjectLabel}</p>
              </div>
              <div>
                <p className="font-label text-label-sm text-on-surface-variant">Employee</p>
                <p className="font-body text-body-md text-on-surface">{editEmployeeLabel}</p>
              </div>
              {editSkillName ? (
                <div>
                  <p className="font-label text-label-sm text-on-surface-variant">Required skill</p>
                  <p className="font-body text-body-md text-on-surface">{editSkillName}</p>
                </div>
              ) : null}
            </div>

            <FormField label="Project role" htmlFor="alloc-role" required error={fieldErrors.projectRole}>
              <Input
                id="alloc-role"
                type="text"
                hasError={Boolean(fieldErrors.projectRole)}
                value={projectRole}
                onChange={(e) => setProjectRole(e.target.value)}
              />
            </FormField>

            <FormField
              label="Allocation start date"
              htmlFor="alloc-start"
              required
              error={fieldErrors.startDate}
            >
              <DatePicker
                id="alloc-start"
                hasError={Boolean(fieldErrors.startDate)}
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
              />
            </FormField>

            <FormField
              label="Allocation end date"
              htmlFor="alloc-end"
              hint="Optional for open-ended allocations."
              error={fieldErrors.endDate}
            >
              <DatePicker
                id="alloc-end"
                hasError={Boolean(fieldErrors.endDate)}
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
              />
            </FormField>

            <FormField
              label="Remuneration"
              htmlFor="alloc-remuneration"
              hint="Stored figure only (no budget or cost tracking)."
              error={fieldErrors.remuneration}
            >
              <Input
                id="alloc-remuneration"
                type="number"
                step="0.01"
                min="0"
                hasError={Boolean(fieldErrors.remuneration)}
                value={remuneration}
                onChange={(e) => setRemuneration(e.target.value)}
              />
            </FormField>

            <div className="flex items-center justify-end gap-gutter-sm pt-gutter-xs">
              <Button variant="secondary" onClick={() => navigate('/allocations')}>
                Cancel
              </Button>
              <Button type="submit" loading={saving}>
                Save allocation
              </Button>
            </div>
          </form>
        ) : (
          <div className="bg-surface-container-lowest border border-outline-variant rounded p-gutter-lg flex flex-col gap-gutter-md">
            <h2 className="font-headline text-headline-md text-on-surface">
              Allocate employee to project
            </h2>

            <FormError message={formError} />

            <FormField label="Approved requisition" htmlFor="alloc-req" required>
              <Select
                id="alloc-req"
                value={requisitionId}
                onChange={(e) => setRequisitionId(e.target.value)}
              >
                <option value="">Select approved requisition...</option>
                {requisitions.map((r) => (
                  <option key={r.requisition_id} value={r.requisition_id}>
                    REQ-{r.requisition_id} · {r.project.project_code} — {r.designation.designation_name} ({r.skill.skill_name}, {r.filled_count}/{r.headcount} filled)
                  </option>
                ))}
              </Select>
            </FormField>

            {selectedRequisition ? (
              <>
                <div className="bg-surface border border-outline-variant rounded p-gutter-md grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm">
                  <div>
                    <p className="font-label text-label-sm text-on-surface-variant">Project</p>
                    <p className="font-body text-body-md text-on-surface">
                      {selectedRequisition.project.project_code} — {selectedRequisition.project.project_name}
                    </p>
                  </div>
                  <div>
                    <p className="font-label text-label-sm text-on-surface-variant">Required skill</p>
                    <p className="font-body text-body-md text-on-surface">
                      {selectedRequisition.skill.skill_name}
                    </p>
                  </div>
                  <div>
                    <p className="font-label text-label-sm text-on-surface-variant">Fulfilment</p>
                    <p className="font-body text-body-md text-on-surface tabular-nums">
                      {selectedRequisition.filled_count} of {selectedRequisition.headcount} filled
                    </p>
                  </div>
                  <div>
                    <p className="font-label text-label-sm text-on-surface-variant">Requested dates</p>
                    <p className="font-body text-body-md text-on-surface tabular-nums">
                      {toDateInput(selectedRequisition.required_from)}
                      {selectedRequisition.required_to
                        ? ` → ${toDateInput(selectedRequisition.required_to)}`
                        : ' → Open'}
                    </p>
                  </div>
                </div>

                <RequisitionAllocationForm
                  requisition={selectedRequisition}
                  onSuccess={() =>
                    initialRequisitionId
                      ? navigate(`/requisitions/${selectedRequisition.requisition_id}`)
                      : navigate('/allocations')
                  }
                  onCancel={() =>
                    initialRequisitionId
                      ? navigate(`/requisitions/${initialRequisitionId}`)
                      : navigate('/allocations')
                  }
                />
              </>
            ) : null}
          </div>
        )}
      </div>
    </AppLayout>
  );
}
