import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import { allocationsApi } from '../../api/allocations.api';
import { extractErrorMessage } from '../../api/client';
import { mastersApi } from '../../api/masters.api';
import { FormError } from '../../components/form/FormError';
import { FormField } from '../../components/form/FormField';
import { Button } from '../../components/ui/Button';
import { DatePicker } from '../../components/ui/DatePicker';
import { Input } from '../../components/ui/Input';
import { Select } from '../../components/ui/Select';
import { StatusBadge } from '../../components/ui/StatusBadge';
import {
  AllocationRecord,
  EligibleEmployeeOption,
  MasterItem,
  ProjectRecord,
} from '../../types';
import { formatDisplayDate, toDateInput } from '../../utils/formatDate';
import { isNonNegativeNumber } from '../../utils/validators';

const EMPTY_PROJECTS: ProjectRecord[] = [];

function formatEmployeeOptionLabel(emp: EligibleEmployeeOption): string {
  const count = emp.current_projects.length;
  const projectCountLabel = count === 1 ? '1 active project' : `${count} active projects`;
  return `${emp.employee_code} — ${emp.employee_name} (${emp.designation.designation_name}, ${projectCountLabel})`;
}

function computeSmartAllocationDates(
  project: ProjectRecord | null,
  employee: EligibleEmployeeOption | null,
): { start: string; end: string } {
  const projStart = project ? toDateInput(project.project_starting_date) : '';
  const projEnd = project ? toDateInput(project.project_ending_date) : '';
  const empJoin = employee ? toDateInput(employee.employee_joining_date) : '';
  const empContractEnd = employee ? toDateInput(employee.contract_end_date) : '';

  let start = projStart;
  if (empJoin) {
    if (!start || empJoin > start) {
      start = projEnd && empJoin > projEnd ? start : empJoin;
    }
  }

  let end = projEnd;
  if (empContractEnd) {
    if (!end || empContractEnd < end) {
      end = empContractEnd;
    }
  }
  if (end && start && end < start) {
    end = projEnd;
  }

  return { start, end };
}

interface DirectAllocationFormProps {
  lockedProject?: ProjectRecord;
  projects?: ProjectRecord[];
  initialProjectId?: string;
  onSuccess: (created: AllocationRecord, addAnother: boolean) => Promise<void> | void;
  onCancel: () => void;
}

export function DirectAllocationForm({
  lockedProject,
  projects = EMPTY_PROJECTS,
  initialProjectId = '',
  onSuccess,
  onCancel,
}: DirectAllocationFormProps) {
  const [skills, setSkills] = useState<MasterItem[]>([]);
  const [employees, setEmployees] = useState<EligibleEmployeeOption[]>([]);
  const [loadingOptions, setLoadingOptions] = useState(true);
  const [loadingEmployees, setLoadingEmployees] = useState(false);

  const [projectId, setProjectId] = useState(
    lockedProject ? String(lockedProject.project_id) : initialProjectId,
  );
  const [skillId, setSkillId] = useState('');
  const [onlyMatching, setOnlyMatching] = useState(true);
  const [employeeSearch, setEmployeeSearch] = useState('');
  const [employeeId, setEmployeeId] = useState('');
  const [employeeDropdownOpen, setEmployeeDropdownOpen] = useState(false);
  const employeeComboRef = useRef<HTMLDivElement | null>(null);
  const employeeInputRef = useRef<HTMLInputElement | null>(null);

  const [projectRole, setProjectRole] = useState('');
  const [roleTouched, setRoleTouched] = useState(false);
  const [remuneration, setRemuneration] = useState('');
  const [remarks, setRemarks] = useState('');
  const [startDate, setStartDate] = useState(
    lockedProject ? toDateInput(lockedProject.project_starting_date) : '',
  );
  const [endDate, setEndDate] = useState(
    lockedProject ? toDateInput(lockedProject.project_ending_date) : '',
  );
  const [datesTouched, setDatesTouched] = useState(false);

  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const selectedProject = useMemo(() => {
    if (lockedProject) return lockedProject;
    return projects.find((p) => String(p.project_id) === projectId) || null;
  }, [lockedProject, projects, projectId]);

  const selectedEmployee = useMemo(
    () => employees.find((emp) => String(emp.employee_id) === employeeId) || null,
    [employees, employeeId],
  );

  const selectedEmployeeLabel = useMemo(
    () => (selectedEmployee ? formatEmployeeOptionLabel(selectedEmployee) : ''),
    [selectedEmployee],
  );

  const filteredEmployees = useMemo(() => {
    if (selectedEmployee && employeeSearch === selectedEmployeeLabel) {
      return employees;
    }
    const q = employeeSearch.trim().toLowerCase();
    if (!q) return employees;
    return employees.filter((emp) => {
      const skillNames = emp.skills.map((s) => s.skill_name.toLowerCase()).join(' ');
      return (
        emp.employee_name.toLowerCase().includes(q) ||
        emp.employee_code.toLowerCase().includes(q) ||
        emp.designation.designation_name.toLowerCase().includes(q) ||
        skillNames.includes(q)
      );
    });
  }, [employees, employeeSearch, selectedEmployee, selectedEmployeeLabel]);

  useEffect(() => {
    function handleOutsideClick(e: MouseEvent) {
      if (employeeComboRef.current && !employeeComboRef.current.contains(e.target as Node)) {
        setEmployeeDropdownOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  const loadEligibleEmployees = useCallback(
    async (nextSkillId: string, nextOnlyMatching: boolean) => {
      setLoadingEmployees(true);
      try {
        const list = await allocationsApi.listEligibleEmployees({
          ...(nextSkillId
            ? { skill_id: Number(nextSkillId), only_matching: nextOnlyMatching }
            : {}),
        });
        setEmployees(list);
      } catch (err) {
        setFormError(extractErrorMessage(err));
      } finally {
        setLoadingEmployees(false);
      }
    },
    [],
  );

  useEffect(() => {
    let cancelled = false;
    async function init() {
      setLoadingOptions(true);
      try {
        const [skillList, employeeList] = await Promise.all([
          mastersApi.list('skills', { is_active: 'true' }),
          allocationsApi.listEligibleEmployees(),
        ]);
        if (cancelled) return;
        setSkills(skillList);
        setEmployees(employeeList);
      } catch (err) {
        if (!cancelled) setFormError(extractErrorMessage(err));
      } finally {
        if (!cancelled) setLoadingOptions(false);
      }
    }
    void init();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (lockedProject) {
      setProjectId(String(lockedProject.project_id));
      setStartDate(toDateInput(lockedProject.project_starting_date));
      setEndDate(toDateInput(lockedProject.project_ending_date));
      return;
    }
    if (initialProjectId) {
      const matched = projects.find((p) => String(p.project_id) === initialProjectId);
      if (matched) {
        setProjectId(String(matched.project_id));
        setStartDate(toDateInput(matched.project_starting_date));
        setEndDate(toDateInput(matched.project_ending_date));
      }
    }
  }, [lockedProject, projects, initialProjectId]);

  function handleProjectChange(nextProjectId: string) {
    setProjectId(nextProjectId);
    setDatesTouched(false);
    const matched = projects.find((p) => String(p.project_id) === nextProjectId) || null;
    const smart = computeSmartAllocationDates(matched, selectedEmployee);
    setStartDate(smart.start);
    setEndDate(smart.end);
  }

  function handleSkillFilterChange(nextSkillId: string) {
    setSkillId(nextSkillId);
    void loadEligibleEmployees(nextSkillId, onlyMatching);
  }

  function handleOnlyMatchingChange(checked: boolean) {
    setOnlyMatching(checked);
    if (skillId) {
      void loadEligibleEmployees(skillId, checked);
    }
  }

  function handleEmployeeChange(nextEmployeeId: string) {
    setEmployeeId(nextEmployeeId);
    const emp = employees.find((item) => String(item.employee_id) === nextEmployeeId) || null;
    setEmployeeSearch(emp ? formatEmployeeOptionLabel(emp) : '');
    setEmployeeDropdownOpen(false);
    setFieldErrors((prev) => {
      if (!prev.employeeId) return prev;
      const next = { ...prev };
      delete next.employeeId;
      return next;
    });
    if (emp && (!roleTouched || !projectRole.trim())) {
      setProjectRole(emp.designation.designation_name);
    }
    if (!datesTouched) {
      const smart = computeSmartAllocationDates(selectedProject, emp);
      setStartDate(smart.start);
      setEndDate(smart.end);
    }
  }

  async function submitAllocation(addAnother: boolean) {
    setFormError(null);
    setSuccessMessage(null);

    const effectiveProjectId = lockedProject ? String(lockedProject.project_id) : projectId;
    const errs: Record<string, string> = {};
    if (!effectiveProjectId) errs.projectId = 'Project is required.';
    if (!employeeId) errs.employeeId = 'Employee is required.';
    if (!projectRole.trim()) errs.projectRole = 'Project role is required.';
    if (!startDate) errs.startDate = 'Start date is required.';
    if (endDate && startDate && endDate < startDate) {
      errs.endDate = 'End date cannot be before start date.';
    }
    if (selectedProject) {
      const projStart = toDateInput(selectedProject.project_starting_date);
      const projEnd = toDateInput(selectedProject.project_ending_date);
      if (startDate && projStart && startDate < projStart) {
        errs.startDate = 'Start date cannot be before the project starting date.';
      }
      if (startDate && projEnd && startDate > projEnd) {
        errs.startDate = 'Start date cannot be after the project ending date.';
      }
      if (endDate && projEnd && endDate > projEnd) {
        errs.endDate = 'End date cannot be after the project ending date.';
      }
    }
    if (!isNonNegativeNumber(remuneration)) {
      errs.remuneration = 'Remuneration cannot be negative.';
    }

    setFieldErrors(errs);
    if (Object.keys(errs).length > 0) return;

    setSaving(true);
    try {
      const created = await allocationsApi.create({
        project_id: Number(effectiveProjectId),
        employee_id: Number(employeeId),
        project_role: projectRole.trim(),
        remuneration: remuneration !== '' ? Number(remuneration) : null,
        allocation_start_date: startDate,
        allocation_end_date: endDate || null,
        remarks: remarks.trim() || null,
      });

      if (addAnother) {
        setSuccessMessage(
          `Allocated ${created.employee.employee_name} to ${created.project.project_name}.`,
        );
        setEmployeeId('');
        setEmployeeSearch('');
        setEmployeeDropdownOpen(false);
        setProjectRole('');
        setRoleTouched(false);
        setRemuneration('');
        setRemarks('');
        setDatesTouched(false);
        if (selectedProject) {
          setStartDate(toDateInput(selectedProject.project_starting_date));
          setEndDate(toDateInput(selectedProject.project_ending_date));
        }
        await loadEligibleEmployees(skillId, onlyMatching);
      }

      await onSuccess(created, addAnother);
    } catch (err) {
      setFormError(extractErrorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  const uid = lockedProject ? `proj-${lockedProject.project_id}` : 'alloc-page';

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void submitAllocation(false);
      }}
      noValidate
      className="flex flex-col gap-gutter-md"
    >
      {successMessage ? (
        <div className="bg-status-success text-on-status-success border border-outline-variant rounded px-3 py-2 font-body text-body-sm">
          {successMessage}
        </div>
      ) : null}

      <FormError message={formError} />

      {!lockedProject ? (
        <>
          <FormField
            label="Project"
            htmlFor={`${uid}-project`}
            required
            hint="Only Active projects can receive allocations."
            error={fieldErrors.projectId}
          >
            <Select
              id={`${uid}-project`}
              hasError={Boolean(fieldErrors.projectId)}
              value={projectId}
              onChange={(e) => handleProjectChange(e.target.value)}
            >
              <option value="">Select project...</option>
              {projects.map((p) => (
                <option key={p.project_id} value={p.project_id}>
                  {p.project_name} ({p.activity_status})
                </option>
              ))}
            </Select>
          </FormField>

          {selectedProject ? (
            <div className="bg-surface border border-outline-variant rounded p-gutter-md grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm">
              <div>
                <p className="font-label text-label-sm text-on-surface-variant">Activity status</p>
                <div className="pt-0.5">
                  <StatusBadge status={selectedProject.activity_status} />
                </div>
              </div>
              <div>
                <p className="font-label text-label-sm text-on-surface-variant">Project dates</p>
                <p className="font-body text-body-md text-on-surface tabular-nums">
                  {formatDisplayDate(selectedProject.project_starting_date)}
                  {selectedProject.project_ending_date
                    ? ` → ${formatDisplayDate(selectedProject.project_ending_date)}`
                    : ' → Open'}
                </p>
              </div>
            </div>
          ) : null}
        </>
      ) : null}

      <div className="flex flex-col gap-gutter-sm">
        <div className="w-full sm:w-80">
          <FormField label="Filter by skill" htmlFor={`${uid}-skill`} hint="Optional skill filter">
            <Select
              id={`${uid}-skill`}
              disabled={loadingOptions}
              value={skillId}
              onChange={(e) => handleSkillFilterChange(e.target.value)}
            >
              <option value="">All skills</option>
              {skills.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </Select>
          </FormField>
        </div>

        {skillId ? (
          <label className="inline-flex items-center gap-2 font-body text-body-sm text-on-surface-variant cursor-pointer w-fit">
            <input
              type="checkbox"
              checked={onlyMatching}
              onChange={(e) => handleOnlyMatchingChange(e.target.checked)}
            />
            Only show employees with the selected skill
          </label>
        ) : null}
      </div>

      <FormField
        label="Employee"
        htmlFor={`${uid}-employee`}
        required
        hint={
          loadingOptions || loadingEmployees
            ? 'Loading eligible employees...'
            : 'Type name, code, designation, or skill to search and select an employee.'
        }
        error={fieldErrors.employeeId}
      >
        <div ref={employeeComboRef} className="relative">
          <div className="relative">
            <Input
              ref={employeeInputRef}
              id={`${uid}-employee`}
              type="text"
              role="combobox"
              aria-expanded={employeeDropdownOpen}
              aria-autocomplete="list"
              aria-controls={`${uid}-employee-listbox`}
              autoComplete="off"
              disabled={loadingOptions}
              hasError={Boolean(fieldErrors.employeeId)}
              placeholder="Search and select employee by name, code, designation, or skill..."
              className="pr-16"
              value={employeeSearch}
              onFocus={() => setEmployeeDropdownOpen(true)}
              onKeyDown={(e) => {
                if (e.key === 'Escape') {
                  setEmployeeDropdownOpen(false);
                } else if (e.key === 'ArrowDown') {
                  setEmployeeDropdownOpen(true);
                } else if (e.key === 'Enter' && employeeDropdownOpen && filteredEmployees.length > 0 && !employeeId) {
                  e.preventDefault();
                  handleEmployeeChange(String(filteredEmployees[0].employee_id));
                }
              }}
              onChange={(e) => {
                const next = e.target.value;
                setEmployeeSearch(next);
                if (employeeId) {
                  setEmployeeId('');
                }
                setEmployeeDropdownOpen(true);
              }}
            />
            <div className="absolute inset-y-0 right-2 flex items-center gap-1">
              {employeeSearch || employeeId ? (
                <button
                  type="button"
                  aria-label="Clear selected employee"
                  onClick={() => {
                    setEmployeeId('');
                    setEmployeeSearch('');
                    setEmployeeDropdownOpen(true);
                    employeeInputRef.current?.focus();
                  }}
                  className="p-1 text-on-surface-variant hover:text-on-surface rounded"
                >
                  <X className="w-4 h-4" />
                </button>
              ) : null}
              <button
                type="button"
                aria-label="Toggle employee options"
                onClick={() => {
                  setEmployeeDropdownOpen((prev) => !prev);
                  employeeInputRef.current?.focus();
                }}
                className="p-1 text-on-surface-variant hover:text-on-surface rounded"
              >
                <ChevronDown className="w-4 h-4" />
              </button>
            </div>
          </div>

          {employeeDropdownOpen ? (
            <div
              id={`${uid}-employee-listbox`}
              role="listbox"
              className="absolute z-30 mt-1 w-full max-h-64 overflow-y-auto bg-surface-container-lowest border border-outline-variant rounded shadow-md divide-y divide-outline-variant"
            >
              {filteredEmployees.length === 0 ? (
                <p className="px-gutter-md py-gutter-sm font-body text-body-sm text-on-surface-variant">
                  No matching active employees found.
                </p>
              ) : (
                filteredEmployees.map((emp) => {
                  const isSelected = String(emp.employee_id) === employeeId;
                  const count = emp.current_projects.length;
                  const projectCountLabel = count === 1 ? '1 active project' : `${count} active projects`;
                  return (
                    <button
                      key={emp.employee_id}
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      onMouseDown={(e) => {
                        e.preventDefault();
                        handleEmployeeChange(String(emp.employee_id));
                      }}
                      className={`w-full text-left px-gutter-md py-gutter-sm flex flex-wrap items-center justify-between gap-2 transition-colors ${
                        isSelected
                          ? 'bg-primary/10 text-primary'
                          : 'hover:bg-surface-container-low text-on-surface'
                      }`}
                    >
                      <div className="flex flex-col">
                        <span className="font-label text-label-md">
                          {emp.employee_code} — {emp.employee_name}
                        </span>
                        <span className="font-body text-body-sm text-on-surface-variant">
                          {emp.designation.designation_name}
                          {emp.skills.length > 0
                            ? ` · ${emp.skills.map((s) => s.skill_name).join(', ')}`
                            : ''}
                        </span>
                      </div>
                      <span className="font-label text-label-sm text-on-surface-variant tabular-nums whitespace-nowrap">
                        {projectCountLabel}
                      </span>
                    </button>
                  );
                })
              )}
            </div>
          ) : null}
        </div>
      </FormField>

      {selectedEmployee ? (
        <div className="bg-surface border border-outline-variant rounded p-gutter-md flex flex-col gap-gutter-sm">
          <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
            <span className="font-label text-label-md text-on-surface">
              Current projects ({selectedEmployee.current_projects.length})
            </span>
            <Link
              to={`/employees/${selectedEmployee.employee_id}`}
              className="font-label text-label-sm text-primary hover:underline"
            >
              View employee profile
            </Link>
          </div>

          {selectedEmployee.skills.length > 0 ? (
            <p className="font-body text-body-sm text-on-surface-variant">
              Skills:{' '}
              <span className="text-on-surface">
                {selectedEmployee.skills
                  .map((s) => `${s.skill_name} (${s.year_of_experience} yrs)`)
                  .join(', ')}
              </span>
            </p>
          ) : null}

          <div className="flex flex-wrap items-center justify-between gap-gutter-sm font-body text-body-sm text-on-surface-variant tabular-nums">
            <span>
              Joining date:{' '}
              <strong className="text-on-surface">
                {formatDisplayDate(selectedEmployee.employee_joining_date)}
              </strong>{' '}
              · Contract end:{' '}
              <strong className="text-on-surface">
                {selectedEmployee.contract_end_date
                  ? formatDisplayDate(selectedEmployee.contract_end_date)
                  : 'Open-ended'}
              </strong>
            </span>
            <button
              type="button"
              onClick={() => {
                const smart = computeSmartAllocationDates(selectedProject, selectedEmployee);
                setStartDate(smart.start);
                setEndDate(smart.end);
                setDatesTouched(false);
              }}
              className="font-label text-label-sm text-primary hover:underline"
            >
              Use employee dates
            </button>
          </div>

          {selectedEmployee.current_projects.length === 0 ? (
            <p className="font-body text-body-sm text-on-surface-variant">
              No active project allocations right now.
            </p>
          ) : (
            <ul className="divide-y divide-outline-variant border-t border-outline-variant pt-1">
              {selectedEmployee.current_projects.map((cp) => (
                <li
                  key={cp.allocation_id}
                  className="py-1.5 flex flex-wrap items-center justify-between gap-2 font-body text-body-sm"
                >
                  <span className="text-on-surface">
                    <span className="font-label">{cp.project_name}</span> ({cp.project_role})
                  </span>
                  <span className="text-label-sm text-on-surface-variant tabular-nums">
                    {formatDisplayDate(cp.allocation_start_date)}
                    {cp.allocation_end_date
                      ? ` → ${formatDisplayDate(cp.allocation_end_date)}`
                      : ' → Open'}
                  </span>
                </li>
              ))}
            </ul>
          )}

          <p className="font-body text-body-sm text-on-surface-variant">
            Informational only: employees can hold concurrent allocations across different projects.
          </p>
        </div>
      ) : null}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
        <FormField label="Project role" htmlFor={`${uid}-role`} required error={fieldErrors.projectRole}>
          <Input
            id={`${uid}-role`}
            type="text"
            placeholder="Defaults from employee designation"
            hasError={Boolean(fieldErrors.projectRole)}
            value={projectRole}
            onChange={(e) => {
              setRoleTouched(true);
              setProjectRole(e.target.value);
            }}
          />
        </FormField>

        <FormField
          label="Remuneration"
          htmlFor={`${uid}-remuneration`}
          hint="Stored figure only (no budget or cost tracking)."
          error={fieldErrors.remuneration}
        >
          <Input
            id={`${uid}-remuneration`}
            type="number"
            step="0.01"
            min="0"
            hasError={Boolean(fieldErrors.remuneration)}
            value={remuneration}
            onChange={(e) => setRemuneration(e.target.value)}
          />
        </FormField>
      </div>

      <FormField label="Remarks" htmlFor="alloc-remarks">
        <Input
          id="alloc-remarks"
          type="text"
          maxLength={500}
          placeholder="Optional note (e.g. Yearly Renewal, Extension letter)"
          value={remarks}
          onChange={(e) => setRemarks(e.target.value)}
        />
      </FormField>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
        <FormField
          label="Allocation start date"
          htmlFor={`${uid}-start`}
          required
          hint="Defaults to the later of project start and employee joining date."
          error={fieldErrors.startDate}
        >
          <DatePicker
            id={`${uid}-start`}
            hasError={Boolean(fieldErrors.startDate)}
            value={startDate}
            onChange={(e) => {
              setDatesTouched(true);
              setStartDate(e.target.value);
            }}
          />
        </FormField>

        <FormField
          label="Allocation end date"
          htmlFor={`${uid}-end`}
          hint="Defaults to earlier of project end and employee contract end date."
          error={fieldErrors.endDate}
        >
          <DatePicker
            id={`${uid}-end`}
            hasError={Boolean(fieldErrors.endDate)}
            value={endDate}
            onChange={(e) => {
              setDatesTouched(true);
              setEndDate(e.target.value);
            }}
          />
        </FormField>
      </div>

      {selectedEmployee ? (() => {
        const empJoin = toDateInput(selectedEmployee.employee_joining_date);
        const empContractEnd = toDateInput(selectedEmployee.contract_end_date);
        const warnings: string[] = [];
        if (startDate && empJoin && startDate < empJoin) {
          warnings.push(`Start date is earlier than the employee's joining date (${empJoin}).`);
        }
        if (empContractEnd && (!endDate || endDate > empContractEnd)) {
          warnings.push(
            `Allocation runs beyond the employee's contract end date (${empContractEnd}). Extend their contract in Employee Profile if needed.`,
          );
        }
        return warnings.length > 0 ? (
          <div className="bg-status-warning text-on-status-warning border border-outline-variant rounded px-3 py-2 font-body text-body-sm">
            {warnings.join(' ')}
          </div>
        ) : null;
      })() : null}

      <div className="flex flex-wrap items-center justify-end gap-gutter-sm pt-gutter-xs">
        <Button type="button" variant="secondary" onClick={onCancel}>
          Cancel
        </Button>
        <Button
          type="button"
          variant="secondary"
          loading={saving}
          onClick={() => void submitAllocation(true)}
        >
          Save and add another
        </Button>
        <Button type="submit" loading={saving}>
          Save allocation
        </Button>
      </div>
    </form>
  );
}
