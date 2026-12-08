import React, { useEffect, useMemo, useState } from 'react';
import { allocationsApi } from '../../api/allocations.api';
import { extractErrorMessage } from '../../api/client';
import { FormError } from '../../components/form/FormError';
import { FormField } from '../../components/form/FormField';
import { Button } from '../../components/ui/Button';
import { DatePicker } from '../../components/ui/DatePicker';
import { Input } from '../../components/ui/Input';
import { Select } from '../../components/ui/Select';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { EligibleEmployeeOption, RequisitionRecord } from '../../types';
import { toDateInput } from '../../utils/formatDate';
import { isNonNegativeNumber } from '../../utils/validators';

interface RequisitionAllocationFormProps {
  requisition: RequisitionRecord;
  onSuccess: () => void | Promise<void>;
  onCancel?: () => void;
}

export function RequisitionAllocationForm({
  requisition,
  onSuccess,
  onCancel,
}: RequisitionAllocationFormProps) {
  const [eligibleEmployees, setEligibleEmployees] = useState<EligibleEmployeeOption[]>([]);
  const [loadingEmployees, setLoadingEmployees] = useState(false);
  const [onlyMatchingSkill, setOnlyMatchingSkill] = useState(true);

  const [employeeId, setEmployeeId] = useState('');
  const [projectRole, setProjectRole] = useState(requisition.designation.designation_name);
  const [remuneration, setRemuneration] = useState('');
  const [startDate, setStartDate] = useState(toDateInput(requisition.required_from));
  const [endDate, setEndDate] = useState(toDateInput(requisition.required_to));

  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setProjectRole(requisition.designation.designation_name);
    setStartDate(toDateInput(requisition.required_from));
    setEndDate(toDateInput(requisition.required_to));
  }, [requisition.requisition_id, requisition.designation.designation_name, requisition.required_from, requisition.required_to]);

  useEffect(() => {
    let cancelled = false;
    setLoadingEmployees(true);
    allocationsApi
      .listEligibleEmployees({
        skill_id: requisition.skill_id,
        only_matching: onlyMatchingSkill,
      })
      .then((items) => {
        if (cancelled) return;
        setEligibleEmployees(items);
        setEmployeeId((prev) =>
          items.some((e) => String(e.employee_id) === prev) ? prev : '',
        );
      })
      .catch((err) => {
        if (!cancelled) setFormError(extractErrorMessage(err));
      })
      .finally(() => {
        if (!cancelled) setLoadingEmployees(false);
      });

    return () => {
      cancelled = true;
    };
  }, [requisition.skill_id, onlyMatchingSkill]);

  const selectedEmployee = useMemo(
    () => eligibleEmployees.find((e) => String(e.employee_id) === employeeId) || null,
    [eligibleEmployees, employeeId],
  );

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);

    const errs: Record<string, string> = {};
    if (!employeeId) errs.employeeId = 'Select an employee.';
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
      await allocationsApi.create({
        requisition_id: requisition.requisition_id,
        project_id: requisition.project_id,
        employee_id: Number(employeeId),
        project_role: projectRole.trim(),
        remuneration: remuneration !== '' ? Number(remuneration) : null,
        allocation_start_date: startDate,
        allocation_end_date: endDate || null,
      });
      setEmployeeId('');
      setRemuneration('');
      await onSuccess();
    } catch (err) {
      setFormError(extractErrorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-gutter-md">
      <FormError message={formError} />

      <div className="flex flex-col gap-gutter-sm">
        <label className="inline-flex items-center gap-2 font-body text-body-sm text-on-surface cursor-pointer w-fit">
          <input
            type="checkbox"
            checked={onlyMatchingSkill}
            onChange={(e) => setOnlyMatchingSkill(e.target.checked)}
            className="rounded border-outline-variant text-primary focus:ring-primary"
          />
          Only show employees with required skill ({requisition.skill.skill_name})
        </label>

        <FormField
          label="Employee"
          htmlFor={`alloc-emp-${requisition.requisition_id}`}
          required
          error={fieldErrors.employeeId}
        >
          <Select
            id={`alloc-emp-${requisition.requisition_id}`}
            disabled={loadingEmployees}
            hasError={Boolean(fieldErrors.employeeId)}
            value={employeeId}
            onChange={(e) => setEmployeeId(e.target.value)}
          >
            <option value="">
              {loadingEmployees ? 'Loading matching employees...' : 'Select active employee...'}
            </option>
            {eligibleEmployees.map((emp) => {
              const projCount = new Set(emp.current_projects.map((p) => p.project_id)).size;
              return (
                <option key={emp.employee_id} value={emp.employee_id}>
                  {emp.employee_code} — {emp.employee_name} ({emp.designation.designation_name})
                  {emp.matched_skill
                    ? ` · ${emp.matched_skill.skill_name} (${emp.matched_skill.year_of_experience} yrs)`
                    : ''}
                  {` · ${projCount} ${projCount === 1 ? 'project' : 'projects'}`}
                </option>
              );
            })}
          </Select>
        </FormField>

        {!loadingEmployees && onlyMatchingSkill && eligibleEmployees.length === 0 ? (
          <p className="font-body text-body-sm text-on-status-warning bg-status-warning px-3 py-2 rounded">
            No active employees currently have {requisition.skill.skill_name} logged on their
            profile. Add the skill on their employee profile or uncheck the filter above to select from
            all active employees.
          </p>
        ) : null}

        {selectedEmployee ? (
          <div className="border border-outline-variant rounded p-gutter-md bg-surface flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2">
              <span className="font-label text-label-md text-on-surface tabular-nums">
                Current projects — {selectedEmployee.employee_name} ({selectedEmployee.current_projects.length} active)
              </span>
              <span className="font-body text-body-sm text-on-surface-variant">
                Informational only
              </span>
            </div>
            {selectedEmployee.current_projects.length === 0 ? (
              <p className="font-body text-body-sm text-on-surface-variant">
                Not currently allocated to any active projects.
              </p>
            ) : (
              <ul className="flex flex-col gap-1.5">
                {selectedEmployee.current_projects.map((cp) => (
                  <li
                    key={cp.allocation_id}
                    className="flex flex-wrap items-center justify-between gap-2 font-body text-body-sm text-on-surface"
                  >
                    <span>
                      <span className="tabular-nums text-on-surface-variant">{cp.project_code}</span>{' '}
                      {cp.project_name} — {cp.project_role}
                    </span>
                    <div className="flex items-center gap-2">
                      <span className="tabular-nums text-on-surface-variant">
                        {toDateInput(cp.allocation_start_date)}
                        {cp.allocation_end_date
                          ? ` → ${toDateInput(cp.allocation_end_date)}`
                          : ' → Open'}
                      </span>
                      <StatusBadge status={cp.activity_status} />
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        ) : null}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
        <FormField
          label="Project role"
          htmlFor={`alloc-role-${requisition.requisition_id}`}
          required
          error={fieldErrors.projectRole}
        >
          <Input
            id={`alloc-role-${requisition.requisition_id}`}
            type="text"
            hasError={Boolean(fieldErrors.projectRole)}
            value={projectRole}
            onChange={(e) => setProjectRole(e.target.value)}
          />
        </FormField>

        <FormField
          label="Remuneration"
          htmlFor={`alloc-rem-${requisition.requisition_id}`}
          hint="Stored figure only."
          error={fieldErrors.remuneration}
        >
          <Input
            id={`alloc-rem-${requisition.requisition_id}`}
            type="number"
            step="0.01"
            min="0"
            hasError={Boolean(fieldErrors.remuneration)}
            value={remuneration}
            onChange={(e) => setRemuneration(e.target.value)}
          />
        </FormField>

        <FormField
          label="Allocation start date"
          htmlFor={`alloc-start-${requisition.requisition_id}`}
          required
          error={fieldErrors.startDate}
        >
          <DatePicker
            id={`alloc-start-${requisition.requisition_id}`}
            hasError={Boolean(fieldErrors.startDate)}
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
          />
        </FormField>

        <FormField
          label="Allocation end date"
          htmlFor={`alloc-end-${requisition.requisition_id}`}
          hint="Optional for open-ended."
          error={fieldErrors.endDate}
        >
          <DatePicker
            id={`alloc-end-${requisition.requisition_id}`}
            hasError={Boolean(fieldErrors.endDate)}
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
          />
        </FormField>
      </div>

      <div className="flex items-center justify-end gap-gutter-sm pt-gutter-xs">
        {onCancel ? (
          <Button variant="secondary" onClick={onCancel}>
            Cancel
          </Button>
        ) : null}
        <Button type="submit" loading={saving}>
          Allocate employee
        </Button>
      </div>
    </form>
  );
}
