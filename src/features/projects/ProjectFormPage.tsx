import React, { useEffect, useState } from 'react';
import { ArrowLeft, Plus, Trash2 } from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { extractErrorMessage } from '../../api/client';
import { employeesApi } from '../../api/employees.api';
import { mastersApi } from '../../api/masters.api';
import { projectsApi } from '../../api/projects.api';
import { FormError } from '../../components/form/FormError';
import { FormField } from '../../components/form/FormField';
import { Button } from '../../components/ui/Button';
import { DatePicker } from '../../components/ui/DatePicker';
import { Input } from '../../components/ui/Input';
import { Select } from '../../components/ui/Select';
import { Spinner } from '../../components/ui/Spinner';
import { useAuth } from '../../hooks/useAuth';
import { AppLayout } from '../../layouts/AppLayout';
import { EmployeeOption, MasterItem, ProjectStatus, RequisitionType } from '../../types';
import { toDateInput } from '../../utils/formatDate';
import {
  RequisitionDraftValues,
  RequisitionFieldErrors,
  validateRequisitionFields,
} from '../../utils/requisitionValidation';
import { isNonNegativeNumber } from '../../utils/validators';

const STATUSES: ProjectStatus[] = ['PLANNED', 'ACTIVE', 'ON_HOLD', 'COMPLETED', 'CANCELLED'];

const REQUISITION_TYPES: Array<{ label: string; value: RequisitionType }> = [
  { label: 'New hire', value: 'NEW_HIRE' },
  { label: 'Reshuffle', value: 'RESHUFFLE' },
];

interface ManpowerRow extends RequisitionDraftValues {
  rowKey: string;
}

export function ProjectFormPage() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const { user } = useAuth();
  const isPM = user?.role_name === 'Project Manager';

  const [managerOptions, setManagerOptions] = useState<EmployeeOption[]>([]);
  const [designations, setDesignations] = useState<MasterItem[]>([]);
  const [skills, setSkills] = useState<MasterItem[]>([]);
  const [loading, setLoading] = useState(isEdit);

  const [projectCode, setProjectCode] = useState('');
  const [projectName, setProjectName] = useState('');
  const [projectDescription, setProjectDescription] = useState('');
  const [fundedBy, setFundedBy] = useState('');
  const [fundAllocated, setFundAllocated] = useState('');
  const [startingDate, setStartingDate] = useState('');
  const [endingDate, setEndingDate] = useState('');
  const [activityStatus, setActivityStatus] = useState<ProjectStatus>('PLANNED');
  const [managerId, setManagerId] = useState(isPM && user ? String(user.employee_id) : '');

  const [manpowerRows, setManpowerRows] = useState<ManpowerRow[]>([]);
  const [manpowerErrors, setManpowerErrors] = useState<Record<string, RequisitionFieldErrors>>({});

  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    employeesApi
      .listOptions()
      .then(setManagerOptions)
      .catch(() => {});

    if (!isEdit) {
      Promise.all([
        mastersApi.list('designations', { is_active: 'true' }),
        mastersApi.list('skills', { is_active: 'true' }),
      ])
        .then(([desigList, skillList]) => {
          setDesignations(desigList);
          setSkills(skillList);
        })
        .catch(() => {});
    }
  }, [isEdit]);

  useEffect(() => {
    if (!id) return;
    setLoading(true);
    projectsApi
      .getById(Number(id))
      .then((proj) => {
        setProjectCode(proj.project_code);
        setProjectName(proj.project_name);
        setProjectDescription(proj.project_description || '');
        setFundedBy(proj.project_funded_by || '');
        setFundAllocated(proj.project_fund_allocated !== null ? String(proj.project_fund_allocated) : '');
        setStartingDate(toDateInput(proj.project_starting_date));
        setEndingDate(toDateInput(proj.project_ending_date));
        setActivityStatus(proj.activity_status);
        setManagerId(String(proj.project_manager_id));
      })
      .catch((err) => setFormError(extractErrorMessage(err)))
      .finally(() => setLoading(false));
  }, [id]);

  function handleAddManpowerRow() {
    const rowKey = `row-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setManpowerRows((prev) => [
      ...prev,
      {
        rowKey,
        requisition_type: 'NEW_HIRE',
        designation_id: '',
        skill_id: '',
        headcount: '1',
        required_from: startingDate,
        required_to: endingDate,
      },
    ]);
  }

  function handleUpdateManpowerRow<K extends keyof RequisitionDraftValues>(
    rowKey: string,
    field: K,
    value: RequisitionDraftValues[K],
  ) {
    setManpowerRows((prev) =>
      prev.map((row) => (row.rowKey === rowKey ? { ...row, [field]: value } : row)),
    );
  }

  function handleRemoveManpowerRow(rowKey: string) {
    setManpowerRows((prev) => prev.filter((row) => row.rowKey !== rowKey));
    setManpowerErrors((prev) => {
      const next = { ...prev };
      delete next[rowKey];
      return next;
    });
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);

    const errs: Record<string, string> = {};
    if (!projectCode.trim()) errs.projectCode = 'Project code is required.';
    if (!projectName.trim()) errs.projectName = 'Project name is required.';
    if (!startingDate) errs.startingDate = 'Starting date is required.';
    if (endingDate && startingDate && endingDate <= startingDate) {
      errs.endingDate = 'Ending date must be strictly after starting date.';
    }
    if (!isNonNegativeNumber(fundAllocated)) {
      errs.fundAllocated = 'Fund allocated cannot be negative.';
    }
    if (!managerId) errs.managerId = 'Project manager is required.';

    const rowErrs: Record<string, RequisitionFieldErrors> = {};
    if (!isEdit) {
      for (const row of manpowerRows) {
        const result = validateRequisitionFields(row, {
          projectStartingDate: startingDate,
          projectEndingDate: endingDate || null,
        });
        if (Object.keys(result).length > 0) {
          rowErrs[row.rowKey] = result;
        }
      }
    }

    setFieldErrors(errs);
    setManpowerErrors(rowErrs);
    if (Object.keys(errs).length > 0 || Object.keys(rowErrs).length > 0) return;

    setSaving(true);
    try {
      const basePayload = {
        project_code: projectCode.trim(),
        project_name: projectName.trim(),
        project_description: projectDescription.trim() || null,
        project_funded_by: fundedBy.trim() || null,
        project_fund_allocated: fundAllocated !== '' ? Number(fundAllocated) : null,
        project_starting_date: startingDate,
        project_ending_date: endingDate || null,
        activity_status: activityStatus,
        project_manager_id: Number(managerId),
      };

      if (isEdit && id) {
        await projectsApi.update(Number(id), basePayload);
        navigate(`/projects/${id}`);
      } else {
        const created = await projectsApi.create({
          ...basePayload,
          ...(manpowerRows.length > 0
            ? {
                manpower: manpowerRows.map((row) => ({
                  requisition_type: row.requisition_type,
                  designation_id: Number(row.designation_id),
                  skill_id: Number(row.skill_id),
                  headcount: Number(row.headcount),
                  required_from: row.required_from,
                  required_to: row.required_to || null,
                })),
              }
            : {}),
        });
        navigate(`/projects/${created.project_id}`);
      }
    } catch (err) {
      setFormError(extractErrorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <AppLayout title={isEdit ? 'Edit project' : 'New project'}>
      <div className="flex flex-col gap-gutter-lg max-w-3xl">
        <button
          type="button"
          onClick={() => navigate('/projects')}
          className="inline-flex items-center gap-1.5 font-label text-label-md text-on-surface-variant hover:text-on-surface w-fit"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to projects
        </button>

        {loading ? (
          <div className="bg-surface-container-lowest border border-outline-variant rounded">
            <Spinner label="Loading project..." />
          </div>
        ) : (
          <form
            onSubmit={handleSubmit}
            noValidate
            className="bg-surface-container-lowest border border-outline-variant rounded p-gutter-lg flex flex-col gap-gutter-md"
          >
            <h2 className="font-headline text-headline-md text-on-surface">
              {isEdit ? 'Edit project' : 'New project'}
            </h2>

            <FormError message={formError} />

            <div className="max-w-xl flex flex-col gap-gutter-md">
              <FormField label="Project code" htmlFor="prj-code" required error={fieldErrors.projectCode}>
                <Input
                  id="prj-code"
                  type="text"
                  placeholder="e.g. PRJ-104"
                  hasError={Boolean(fieldErrors.projectCode)}
                  value={projectCode}
                  onChange={(e) => setProjectCode(e.target.value)}
                />
              </FormField>

              <FormField label="Project name" htmlFor="prj-name" required error={fieldErrors.projectName}>
                <Input
                  id="prj-name"
                  type="text"
                  hasError={Boolean(fieldErrors.projectName)}
                  value={projectName}
                  onChange={(e) => setProjectName(e.target.value)}
                />
              </FormField>

              <FormField label="Description" htmlFor="prj-desc">
                <textarea
                  id="prj-desc"
                  rows={3}
                  value={projectDescription}
                  onChange={(e) => setProjectDescription(e.target.value)}
                  className="w-full px-3 py-2 text-body-md bg-surface-container-lowest border border-outline-variant rounded text-on-surface placeholder:text-outline focus:outline-none focus:ring-2 focus:ring-primary focus:border-primary"
                />
              </FormField>

              <FormField label="Funded by" htmlFor="prj-funded">
                <Input
                  id="prj-funded"
                  type="text"
                  placeholder="Funding agency, client, or internal sponsor"
                  value={fundedBy}
                  onChange={(e) => setFundedBy(e.target.value)}
                />
              </FormField>

              <FormField
                label="Fund allocated"
                htmlFor="prj-fund"
                hint="Informational total budget only (not expense tracking)."
                error={fieldErrors.fundAllocated}
              >
                <Input
                  id="prj-fund"
                  type="number"
                  step="0.01"
                  min="0"
                  hasError={Boolean(fieldErrors.fundAllocated)}
                  value={fundAllocated}
                  onChange={(e) => setFundAllocated(e.target.value)}
                />
              </FormField>

              <FormField label="Starting date" htmlFor="prj-start" required error={fieldErrors.startingDate}>
                <DatePicker
                  id="prj-start"
                  hasError={Boolean(fieldErrors.startingDate)}
                  value={startingDate}
                  onChange={(e) => setStartingDate(e.target.value)}
                />
              </FormField>

              <FormField label="Ending date" htmlFor="prj-end" error={fieldErrors.endingDate}>
                <DatePicker
                  id="prj-end"
                  hasError={Boolean(fieldErrors.endingDate)}
                  value={endingDate}
                  onChange={(e) => setEndingDate(e.target.value)}
                />
              </FormField>

              <FormField label="Activity status" htmlFor="prj-status" required>
                <Select
                  id="prj-status"
                  value={activityStatus}
                  onChange={(e) => setActivityStatus(e.target.value as ProjectStatus)}
                >
                  {STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </Select>
              </FormField>

              <FormField label="Project manager" htmlFor="prj-manager" required error={fieldErrors.managerId}>
                <Select
                  id="prj-manager"
                  disabled={isPM}
                  hasError={Boolean(fieldErrors.managerId)}
                  value={managerId}
                  onChange={(e) => setManagerId(e.target.value)}
                >
                  <option value="">Select active employee...</option>
                  {managerOptions.map((m) => (
                    <option key={m.employee_id} value={m.employee_id}>
                      {m.employee_code} — {m.employee_name} ({m.designation.designation_name})
                    </option>
                  ))}
                </Select>
              </FormField>
            </div>

            {isEdit ? (
              <div className="border-t border-outline-variant pt-gutter-md flex items-center justify-between gap-gutter-md">
                <p className="font-body text-body-sm text-on-surface-variant">
                  Manpower requests for existing projects are managed in Requisitions.
                </p>
                <Link
                  to={`/requisitions?project_id=${id}`}
                  className="font-label text-label-md text-primary hover:underline whitespace-nowrap"
                >
                  Manage manpower in Requisitions
                </Link>
              </div>
            ) : (
              <section
                aria-label="Manpower needed"
                className="border-t border-outline-variant pt-gutter-md flex flex-col gap-gutter-md"
              >
                <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
                  <div>
                    <h3 className="font-headline text-headline-md text-on-surface">Manpower needed</h3>
                    <p className="font-body text-body-sm text-on-surface-variant">
                      Optional. Each row creates a requisition in Pending approval status.
                    </p>
                  </div>
                  <Button type="button" variant="secondary" onClick={handleAddManpowerRow}>
                    <Plus className="w-4 h-4" />
                    Add row
                  </Button>
                </div>

                {manpowerRows.length === 0 ? (
                  <p className="font-body text-body-sm text-on-surface-variant">
                    No manpower rows added. You can save the project now and raise requisitions later.
                  </p>
                ) : (
                  <div className="flex flex-col gap-gutter-md">
                    {manpowerRows.map((row, index) => {
                      const errs = manpowerErrors[row.rowKey] || {};
                      return (
                        <div
                          key={row.rowKey}
                          className="border border-outline-variant rounded p-gutter-md bg-surface flex flex-col gap-gutter-md"
                        >
                          <div className="flex items-center justify-between">
                            <span className="font-label text-label-md text-on-surface tabular-nums">
                              Requirement {index + 1}
                            </span>
                            <button
                              type="button"
                              aria-label="Remove row"
                              onClick={() => handleRemoveManpowerRow(row.rowKey)}
                              className="p-1.5 rounded text-on-surface-variant hover:text-error hover:bg-error-container transition-colors"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-gutter-md">
                            <FormField label="Requisition type" htmlFor={`mp-type-${row.rowKey}`} required>
                              <Select
                                id={`mp-type-${row.rowKey}`}
                                value={row.requisition_type}
                                onChange={(e) =>
                                  handleUpdateManpowerRow(
                                    row.rowKey,
                                    'requisition_type',
                                    e.target.value as RequisitionType,
                                  )
                                }
                              >
                                {REQUISITION_TYPES.map((t) => (
                                  <option key={t.value} value={t.value}>
                                    {t.label}
                                  </option>
                                ))}
                              </Select>
                            </FormField>

                            <FormField
                              label="Designation"
                              htmlFor={`mp-desig-${row.rowKey}`}
                              required
                              error={errs.designation_id}
                            >
                              <Select
                                id={`mp-desig-${row.rowKey}`}
                                hasError={Boolean(errs.designation_id)}
                                value={row.designation_id}
                                onChange={(e) =>
                                  handleUpdateManpowerRow(row.rowKey, 'designation_id', e.target.value)
                                }
                              >
                                <option value="">Select designation...</option>
                                {designations.map((d) => (
                                  <option key={d.id} value={d.id}>
                                    {d.name}
                                  </option>
                                ))}
                              </Select>
                            </FormField>

                            <FormField
                              label="Skill"
                              htmlFor={`mp-skill-${row.rowKey}`}
                              required
                              error={errs.skill_id}
                            >
                              <Select
                                id={`mp-skill-${row.rowKey}`}
                                hasError={Boolean(errs.skill_id)}
                                value={row.skill_id}
                                onChange={(e) =>
                                  handleUpdateManpowerRow(row.rowKey, 'skill_id', e.target.value)
                                }
                              >
                                <option value="">Select skill...</option>
                                {skills.map((s) => (
                                  <option key={s.id} value={s.id}>
                                    {s.name}
                                  </option>
                                ))}
                              </Select>
                            </FormField>

                            <FormField
                              label="Headcount"
                              htmlFor={`mp-headcount-${row.rowKey}`}
                              required
                              error={errs.headcount}
                            >
                              <Input
                                id={`mp-headcount-${row.rowKey}`}
                                type="number"
                                min="1"
                                step="1"
                                hasError={Boolean(errs.headcount)}
                                value={row.headcount}
                                onChange={(e) =>
                                  handleUpdateManpowerRow(row.rowKey, 'headcount', e.target.value)
                                }
                              />
                            </FormField>

                            <FormField
                              label="Required from"
                              htmlFor={`mp-from-${row.rowKey}`}
                              required
                              error={errs.required_from}
                            >
                              <DatePicker
                                id={`mp-from-${row.rowKey}`}
                                hasError={Boolean(errs.required_from)}
                                value={row.required_from}
                                onChange={(e) =>
                                  handleUpdateManpowerRow(row.rowKey, 'required_from', e.target.value)
                                }
                              />
                            </FormField>

                            <FormField
                              label="Required to"
                              htmlFor={`mp-to-${row.rowKey}`}
                              error={errs.required_to}
                            >
                              <DatePicker
                                id={`mp-to-${row.rowKey}`}
                                hasError={Boolean(errs.required_to)}
                                value={row.required_to}
                                onChange={(e) =>
                                  handleUpdateManpowerRow(row.rowKey, 'required_to', e.target.value)
                                }
                              />
                            </FormField>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            )}

            <div className="flex items-center justify-end gap-gutter-sm pt-gutter-xs">
              <Button variant="secondary" onClick={() => navigate('/projects')}>
                Cancel
              </Button>
              <Button type="submit" loading={saving}>
                Save project
              </Button>
            </div>
          </form>
        )}
      </div>
    </AppLayout>
  );
}
