import { useEffect, useMemo, useState } from 'react';
import { X } from 'lucide-react';
import { allocationsApi } from '../../api/allocations.api';
import { extractErrorMessage } from '../../api/client';
import { projectsApi } from '../../api/projects.api';
import { FormError } from '../../components/form/FormError';
import { FormField } from '../../components/form/FormField';
import { Button } from '../../components/ui/Button';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { DatePicker } from '../../components/ui/DatePicker';
import { Input } from '../../components/ui/Input';
import { Select } from '../../components/ui/Select';
import { AllocationRecord, ProjectRecord } from '../../types';
import { formatDisplayDate, toDateInput } from '../../utils/formatDate';
import { isNonNegativeNumber } from '../../utils/validators';

export interface AllocationActionTarget {
  allocation_id: number;
  employee_id: number;
  employee_name: string;
  employee_code: string;
  contract_end_date?: string | null;
  project_id: number;
  project_name: string;
  project_role: string;
  remuneration: string | number | null;
  allocation_start_date: string;
  allocation_end_date: string | null;
}

function addOneDay(isoDate: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate);
  if (!m) return isoDate;
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]) + 1));
  return d.toISOString().slice(0, 10);
}

function getDefaultReleaseDate(startDateIso: string): string {
  const today = toDateInput(new Date().toISOString());
  const start = toDateInput(startDateIso);
  if (start && today < start) return start;
  return today;
}

function computeTargetDates(
  releaseDate: string,
  targetProject: ProjectRecord | null,
  contractEndDateIso?: string | null,
): { start: string; end: string } {
  const nextDay = releaseDate ? addOneDay(releaseDate) : '';
  const projStart = targetProject ? toDateInput(targetProject.project_starting_date) : '';
  const projEnd = targetProject ? toDateInput(targetProject.project_ending_date) : '';
  const empContractEnd = toDateInput(contractEndDateIso);

  let start = nextDay;
  if (projStart && (!start || start < projStart)) {
    start = projStart;
  }

  let end = projEnd;
  if (empContractEnd && (!end || empContractEnd < end)) {
    end = empContractEnd;
  }
  if (end && start && end < start) {
    end = projEnd;
  }

  return { start, end };
}

interface DeallocateDialogProps {
  target: AllocationActionTarget | null;
  onSuccess: (released: AllocationRecord) => Promise<void> | void;
  onCancel: () => void;
}

export function DeallocateDialog({ target, onSuccess, onCancel }: DeallocateDialogProps) {
  const [endDate, setEndDate] = useState('');
  const [remarks, setRemarks] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!target) return;
    setEndDate(getDefaultReleaseDate(target.allocation_start_date));
    setRemarks('');
    setError(null);
  }, [target]);

  async function handleConfirm() {
    if (!target) return;
    if (!endDate) {
      setError('Deallocation end date is required.');
      return;
    }
    const start = toDateInput(target.allocation_start_date);
    if (start && endDate < start) {
      setError('Deallocation end date cannot be before allocation start date.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const released = await allocationsApi.release(target.allocation_id, endDate, remarks);
      await onSuccess(released);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <ConfirmDialog
      open={Boolean(target)}
      title="Deallocate employee from project"
      description={
        target
          ? `Deallocate ${target.employee_name} (${target.employee_code}) from ${target.project_name}.`
          : undefined
      }
      confirmLabel="Confirm deallocation"
      variant="destructive"
      loading={saving}
      error={error}
      onConfirm={() => void handleConfirm()}
      onCancel={onCancel}
    >
      <div className="flex flex-col gap-gutter-sm">
        {target ? (
          <p className="font-body text-body-sm text-on-surface-variant tabular-nums">
            Allocated since {formatDisplayDate(target.allocation_start_date)} as{' '}
            <strong className="text-on-surface">{target.project_role}</strong>
          </p>
        ) : null}
        <FormField label="Deallocation end date" htmlFor="dealloc-end-date" required>
          <DatePicker
            id="dealloc-end-date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
          />
        </FormField>
        <FormField label="Reason / remarks" htmlFor="dealloc-remarks" hint="Optional note saved in allocation history.">
          <Input
            id="dealloc-remarks"
            type="text"
            maxLength={500}
            placeholder="e.g. Project phase ended, staff reassigned"
            value={remarks}
            onChange={(e) => setRemarks(e.target.value)}
          />
        </FormField>
      </div>
    </ConfirmDialog>
  );
}

interface ReallocateDialogProps {
  target: AllocationActionTarget | null;
  onSuccess: (result: { released: AllocationRecord; created: AllocationRecord }) => Promise<void> | void;
  onCancel: () => void;
}

export function ReallocateDialog({ target, onSuccess, onCancel }: ReallocateDialogProps) {
  const [projects, setProjects] = useState<ProjectRecord[]>([]);
  const [loadingProjects, setLoadingProjects] = useState(false);

  const [releaseEndDate, setReleaseEndDate] = useState('');
  const [releaseRemarks, setReleaseRemarks] = useState('');
  const [targetProjectId, setTargetProjectId] = useState('');
  const [projectRole, setProjectRole] = useState('');
  const [remuneration, setRemuneration] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [remarks, setRemarks] = useState('');
  const [datesTouched, setDatesTouched] = useState(false);

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!target) return;
    const defaultRelease = getDefaultReleaseDate(target.allocation_start_date);
    setReleaseEndDate(defaultRelease);
    setReleaseRemarks('');
    setTargetProjectId('');
    setProjectRole(target.project_role);
    setRemuneration(target.remuneration !== null && target.remuneration !== undefined ? String(target.remuneration) : '');
    setStartDate(addOneDay(defaultRelease));
    setEndDate('');
    setRemarks('');
    setDatesTouched(false);
    setError(null);
    setFieldErrors({});

    let cancelled = false;
    setLoadingProjects(true);
    projectsApi
      .list({ is_active: 'true', activity_status: 'ACTIVE', page: 1, pageSize: 100 })
      .then((res) => {
        if (cancelled) return;
        setProjects(
          res.items.filter(
            (p) => p.project_id !== target.project_id && p.is_active && p.activity_status === 'ACTIVE',
          ),
        );
      })
      .catch((err) => {
        if (!cancelled) setError(extractErrorMessage(err));
      })
      .finally(() => {
        if (!cancelled) setLoadingProjects(false);
      });

    return () => {
      cancelled = true;
    };
  }, [target]);

  useEffect(() => {
    if (!target) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !saving) onCancel();
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [target, saving, onCancel]);

  const selectedProject = useMemo(
    () => projects.find((p) => String(p.project_id) === targetProjectId) || null,
    [projects, targetProjectId],
  );

  if (!target) return null;

  function handleTargetProjectChange(nextId: string) {
    setTargetProjectId(nextId);
    setFieldErrors((prev) => ({ ...prev, targetProjectId: '' }));
    if (!datesTouched && target) {
      const matched = projects.find((p) => String(p.project_id) === nextId) || null;
      const smart = computeTargetDates(releaseEndDate, matched, target.contract_end_date);
      setStartDate(smart.start);
      setEndDate(smart.end);
    }
  }

  function handleReleaseDateChange(nextDate: string) {
    setReleaseEndDate(nextDate);
    setFieldErrors((prev) => ({ ...prev, releaseEndDate: '' }));
    if (!datesTouched && target) {
      const smart = computeTargetDates(nextDate, selectedProject, target.contract_end_date);
      setStartDate(smart.start);
      setEndDate(smart.end);
    }
  }

  async function handleSubmit() {
    if (!target) return;
    setError(null);

    const errs: Record<string, string> = {};
    const currentStart = toDateInput(target.allocation_start_date);
    if (!releaseEndDate) {
      errs.releaseEndDate = 'Deallocation end date is required.';
    } else if (currentStart && releaseEndDate < currentStart) {
      errs.releaseEndDate = 'Cannot be before the current allocation start date.';
    }
    if (!targetProjectId) {
      errs.targetProjectId = 'Select a target project.';
    } else if (selectedProject && !selectedProject.project_manager_id) {
      errs.targetProjectId = 'Assign a Project Incharge to this project first.';
    }
    if (!projectRole.trim()) {
      errs.projectRole = 'Project role is required.';
    }
    if (!startDate) {
      errs.startDate = 'New start date is required.';
    } else if (releaseEndDate && startDate < releaseEndDate) {
      errs.startDate = 'New start date cannot be before deallocation end date.';
    }
    if (endDate && startDate && endDate < startDate) {
      errs.endDate = 'New end date cannot be before new start date.';
    }
    if (selectedProject) {
      const projStart = toDateInput(selectedProject.project_starting_date);
      const projEnd = toDateInput(selectedProject.project_ending_date);
      if (startDate && projStart && startDate < projStart) {
        errs.startDate = 'Start date cannot be before the target project starting date.';
      }
      if (startDate && projEnd && startDate > projEnd) {
        errs.startDate = 'Start date cannot be after the target project ending date.';
      }
      if (endDate && projEnd && endDate > projEnd) {
        errs.endDate = 'End date cannot be after the target project ending date.';
      }
    }
    if (!isNonNegativeNumber(remuneration)) {
      errs.remuneration = 'Remuneration cannot be negative.';
    }

    setFieldErrors(errs);
    if (Object.keys(errs).length > 0) return;

    setSaving(true);
    try {
      const result = await allocationsApi.reallocate(target.allocation_id, {
        release_end_date: releaseEndDate,
        release_remarks: releaseRemarks.trim() || null,
        target_project_id: Number(targetProjectId),
        project_role: projectRole.trim(),
        remuneration: remuneration !== '' ? Number(remuneration) : null,
        allocation_start_date: startDate,
        allocation_end_date: endDate || null,
        remarks: remarks.trim() || null,
      });
      await onSuccess(result);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  const empContractEnd = toDateInput(target.contract_end_date);
  const contractWarning =
    empContractEnd && (!endDate || endDate > empContractEnd)
      ? `New allocation runs beyond the employee's contract end date (${formatDisplayDate(empContractEnd)}).`
      : null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="reallocate-dialog-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-gutter-md bg-on-surface/30"
    >
      <div className="w-full max-w-xl max-h-[90vh] overflow-y-auto bg-surface-container-lowest border border-outline-variant rounded p-gutter-lg flex flex-col gap-gutter-md">
        <div className="flex items-start justify-between gap-gutter-md">
          <div>
            <h2 id="reallocate-dialog-title" className="font-headline text-headline-md text-on-surface">
              Reallocate employee
            </h2>
            <p className="font-body text-body-sm text-on-surface-variant mt-0.5">
              Move <strong className="text-on-surface">{target.employee_name}</strong> ({target.employee_code}) from{' '}
              <strong className="text-on-surface">{target.project_name}</strong> to another active project in one step.
            </p>
          </div>
          <button
            type="button"
            onClick={onCancel}
            disabled={saving}
            aria-label="Close dialog"
            className="inline-flex items-center justify-center w-8 h-8 rounded text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <FormError message={error} />

        <div className="bg-surface border border-outline-variant rounded p-gutter-md flex flex-col gap-gutter-sm">
          <p className="font-label text-label-md text-on-surface">
            1. Deallocate from {target.project_name}
          </p>
          <p className="font-body text-body-sm text-on-surface-variant tabular-nums">
            Current role: {target.project_role} · Started {formatDisplayDate(target.allocation_start_date)}
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm">
            <FormField
              label="Deallocation end date"
              htmlFor="realloc-release-date"
              required
              error={fieldErrors.releaseEndDate}
            >
              <DatePicker
                id="realloc-release-date"
                hasError={Boolean(fieldErrors.releaseEndDate)}
                value={releaseEndDate}
                onChange={(e) => handleReleaseDateChange(e.target.value)}
              />
            </FormField>
            <FormField label="Deallocation reason" htmlFor="realloc-release-remarks" hint="Optional">
              <Input
                id="realloc-release-remarks"
                type="text"
                maxLength={500}
                placeholder="e.g. Shifted to new grant"
                value={releaseRemarks}
                onChange={(e) => setReleaseRemarks(e.target.value)}
              />
            </FormField>
          </div>
        </div>

        <div className="bg-surface border border-outline-variant rounded p-gutter-md flex flex-col gap-gutter-sm">
          <p className="font-label text-label-md text-on-surface">
            2. Allocate to target project
          </p>
          <FormField
            label="Target project"
            htmlFor="realloc-target-project"
            required
            hint={loadingProjects ? 'Loading active projects...' : 'Only Active projects are listed.'}
            error={fieldErrors.targetProjectId}
          >
            <Select
              id="realloc-target-project"
              disabled={loadingProjects}
              hasError={Boolean(fieldErrors.targetProjectId)}
              value={targetProjectId}
              onChange={(e) => handleTargetProjectChange(e.target.value)}
            >
              <option value="">Select target project...</option>
              {projects.map((p) => (
                <option key={p.project_id} value={p.project_id}>
                  {p.project_name}
                </option>
              ))}
            </Select>
          </FormField>

          {selectedProject ? (
            <p className="font-body text-body-sm text-on-surface-variant tabular-nums">
              Project dates: {formatDisplayDate(selectedProject.project_starting_date)}
              {selectedProject.project_ending_date
                ? ` → ${formatDisplayDate(selectedProject.project_ending_date)}`
                : ' → Open'}
            </p>
          ) : null}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm">
            <FormField
              label="Project role"
              htmlFor="realloc-role"
              required
              error={fieldErrors.projectRole}
            >
              <Input
                id="realloc-role"
                type="text"
                hasError={Boolean(fieldErrors.projectRole)}
                value={projectRole}
                onChange={(e) => setProjectRole(e.target.value)}
              />
            </FormField>
            <FormField
              label="Remuneration"
              htmlFor="realloc-remuneration"
              hint="Stored figure only."
              error={fieldErrors.remuneration}
            >
              <Input
                id="realloc-remuneration"
                type="number"
                step="0.01"
                min="0"
                hasError={Boolean(fieldErrors.remuneration)}
                value={remuneration}
                onChange={(e) => setRemuneration(e.target.value)}
              />
            </FormField>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm">
            <FormField
              label="New start date"
              htmlFor="realloc-start-date"
              required
              error={fieldErrors.startDate}
            >
              <DatePicker
                id="realloc-start-date"
                hasError={Boolean(fieldErrors.startDate)}
                value={startDate}
                onChange={(e) => {
                  setDatesTouched(true);
                  setStartDate(e.target.value);
                }}
              />
            </FormField>
            <FormField
              label="New end date"
              htmlFor="realloc-end-date"
              hint="Optional for open-ended allocations."
              error={fieldErrors.endDate}
            >
              <DatePicker
                id="realloc-end-date"
                hasError={Boolean(fieldErrors.endDate)}
                value={endDate}
                onChange={(e) => {
                  setDatesTouched(true);
                  setEndDate(e.target.value);
                }}
              />
            </FormField>
          </div>

          <FormField label="Remarks" htmlFor="realloc-remarks" hint="Optional note for the new allocation.">
            <Input
              id="realloc-remarks"
              type="text"
              maxLength={500}
              placeholder={`Defaults to "Reallocated from ${target.project_name}"`}
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
            />
          </FormField>

          {contractWarning ? (
            <div className="bg-status-warning text-on-status-warning border border-outline-variant rounded px-3 py-2 font-body text-body-sm">
              {contractWarning}
            </div>
          ) : null}
        </div>

        <div className="flex items-center justify-end gap-gutter-sm pt-gutter-xs">
          <Button variant="secondary" onClick={onCancel} disabled={saving}>
            Cancel
          </Button>
          <Button loading={saving} onClick={() => void handleSubmit()}>
            Confirm reallocation
          </Button>
        </div>
      </div>
    </div>
  );
}
