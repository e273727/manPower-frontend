import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, FileText, Trash2, Upload } from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import { extractErrorMessage } from '../../api/client';
import { employeesApi } from '../../api/employees.api';
import { projectsApi } from '../../api/projects.api';
import { FormError } from '../../components/form/FormError';
import { FormField } from '../../components/form/FormField';
import { Button } from '../../components/ui/Button';
import { DatePicker } from '../../components/ui/DatePicker';
import { Input } from '../../components/ui/Input';
import { Select } from '../../components/ui/Select';
import { ProjectFormSkeleton } from '../../components/ui/Skeleton';
import { useAuth } from '../../hooks/useAuth';
import { AppLayout } from '../../layouts/AppLayout';
import { EmployeeOption, ProjectDocumentRecord, ProjectStatus } from '../../types';
import { toDateInput } from '../../utils/formatDate';
import { goBack } from '../../utils/navigation';
import { formatRoleLabel } from '../../utils/roles';
import {
  ACCEPTED_DOCUMENT_EXTENSIONS,
  formatFileSize,
  validateDocumentFile,
} from '../../utils/projectDocuments';
import { isNonNegativeNumber } from '../../utils/validators';
import { ProjectDocumentsSection } from './ProjectDocumentsSection';

const STATUSES: ProjectStatus[] = ['ACTIVE', 'ON_HOLD', 'COMPLETED', 'CANCELLED'];

const PROJECT_DURATION_OPTIONS = [
  { label: '3 months', months: 3 },
  { label: '6 months', months: 6 },
  { label: '12 months', months: 12 },
  { label: '24 months', months: 24 },
];

function addMonthsToIsoDate(isoDate: string, months: number): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate.slice(0, 10));
  if (!match || !Number.isInteger(months) || months <= 0) return '';
  const y = Number(match[1]);
  const m = Number(match[2]) - 1;
  const d = Number(match[3]);
  const target = new Date(Date.UTC(y, m + months, 1));
  const lastDay = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)).getUTCDate();
  target.setUTCDate(Math.min(d, lastDay));
  return target.toISOString().slice(0, 10);
}

function suggestPhaseName(index: number, startingDate: string): string {
  const match = /^(\d{4})-(\d{2})/.exec(startingDate || '');
  const now = new Date();
  const baseYear = match ? Number(match[1]) : now.getFullYear();
  const baseMonth = match ? Number(match[2]) : now.getMonth() + 1;
  const fyStart = (baseMonth >= 4 ? baseYear : baseYear - 1) + index;
  return `Phase ${index + 1} FY${fyStart}-${fyStart + 1}`;
}

function formatINR(value: number): string {
  return `₹${new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2 }).format(value)}`;
}

interface StagedDocument {
  key: string;
  file: File;
  description: string;
}

export function ProjectFormPage() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const { user } = useAuth();
  const isPM = user?.role_name === 'Project Incharge';

  const [managerOptions, setManagerOptions] = useState<EmployeeOption[]>([]);
  const [loading, setLoading] = useState(isEdit);

  const [projectName, setProjectName] = useState('');
  const [projectDescription, setProjectDescription] = useState('');
  const [fundedBy, setFundedBy] = useState('');
  const [fundAllocated, setFundAllocated] = useState('');
  const [fundPhases, setFundPhases] = useState<Array<{ phase_name: string; allocated_amount: string }>>([]);
  const [startingDate, setStartingDate] = useState('');
  const [endingDate, setEndingDate] = useState('');
  const [customMonths, setCustomMonths] = useState('');
  const [activityStatus, setActivityStatus] = useState<ProjectStatus>('ACTIVE');
  const [managerId, setManagerId] = useState(isPM && user ? String(user.employee_id) : '');

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [stagedDocs, setStagedDocs] = useState<StagedDocument[]>([]);
  const [stagedDocError, setStagedDocError] = useState<string | null>(null);
  const [createdProjectId, setCreatedProjectId] = useState<number | null>(null);

  const [existingDocs, setExistingDocs] = useState<ProjectDocumentRecord[]>([]);
  const [editProjectIsActive, setEditProjectIsActive] = useState(true);

  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const loadEditDocuments = useCallback(async (projectIdNum: number) => {
    try {
      const items = await projectsApi.listDocuments(projectIdNum, { is_active: 'true' });
      setExistingDocs(items);
    } catch {
      // Non-fatal on initial edit load; main form error handles access issues
    }
  }, []);

  useEffect(() => {
    employeesApi
      .listProjectInchargeOptions()
      .then(setManagerOptions)
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!id) return;
    setLoading(true);
    Promise.all([
      projectsApi.getById(Number(id)),
      projectsApi.listDocuments(Number(id), { is_active: 'true' }),
    ])
      .then(([proj, docs]) => {
        setProjectName(proj.project_name);
        setProjectDescription(proj.project_description || '');
        setFundedBy(proj.project_funded_by || '');
        setFundAllocated(proj.project_fund_allocated !== null ? String(proj.project_fund_allocated) : '');
        setFundPhases(
          (proj.fundPhases ?? []).map((p) => ({
            phase_name: p.phase_name,
            allocated_amount: String(p.allocated_amount),
          })),
        );
        setStartingDate(toDateInput(proj.project_starting_date));
        setEndingDate(toDateInput(proj.project_ending_date));
        setActivityStatus(proj.activity_status);
        setManagerId(proj.project_manager_id ? String(proj.project_manager_id) : '');
        setEditProjectIsActive(proj.is_active);
        setExistingDocs(docs);
      })
      .catch((err) => setFormError(extractErrorMessage(err)))
      .finally(() => setLoading(false));
  }, [id]);

  function handleStageFiles(e: React.ChangeEvent<HTMLInputElement>) {
    setStagedDocError(null);
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;

    const validToAdd: StagedDocument[] = [];
    for (const file of files) {
      const errMsg = validateDocumentFile(file);
      if (errMsg) {
        setStagedDocError(errMsg);
        continue;
      }
      validToAdd.push({
        key: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}-${file.name}`,
        file,
        description: '',
      });
    }

    if (validToAdd.length > 0) {
      setStagedDocs((prev) => [...prev, ...validToAdd]);
    }
    if (fileInputRef.current) fileInputRef.current.value = '';
  }

  function handleRemoveStagedDoc(key: string) {
    setStagedDocs((prev) => prev.filter((item) => item.key !== key));
  }

  function handleUpdateStagedDescription(key: string, value: string) {
    setStagedDocs((prev) =>
      prev.map((item) => (item.key === key ? { ...item, description: value } : item)),
    );
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);

    const errs: Record<string, string> = {};
    if (!projectName.trim()) errs.projectName = 'Project name is required.';
    if (!startingDate) errs.startingDate = 'Starting date is required.';
    if (!managerId) errs.managerId = 'Project Incharge is required.';
    if (endingDate && startingDate && endingDate <= startingDate) {
      errs.endingDate = 'Ending date must be strictly after starting date.';
    }
    if (!isNonNegativeNumber(fundAllocated)) {
      errs.fundAllocated = 'Fund allocated cannot be negative.';
    }

    const activePhases = fundPhases.filter(
      (p) => p.phase_name.trim() !== '' || p.allocated_amount.trim() !== '',
    );
    for (const p of activePhases) {
      if (!p.phase_name.trim()) {
        errs.fundPhases = 'Every phase row needs a phase name.';
        break;
      }
      if (p.allocated_amount.trim() === '' || !isNonNegativeNumber(p.allocated_amount)) {
        errs.fundPhases = 'Enter a valid non-negative amount for every phase.';
        break;
      }
    }
    const phaseSum = activePhases.reduce((acc, p) => acc + (Number(p.allocated_amount) || 0), 0);
    if (!errs.fundPhases && fundAllocated !== '' && activePhases.length > 0) {
      if (phaseSum > Number(fundAllocated) + 0.01) {
        errs.fundPhases = `Phase-wise total (${formatINR(phaseSum)}) cannot exceed total sanctioned fund (${formatINR(Number(fundAllocated))}).`;
      }
    }

    setFieldErrors(errs);
    if (Object.keys(errs).length > 0) return;

    setSaving(true);
    try {
      const basePayload = {
        project_name: projectName.trim(),
        project_description: projectDescription.trim() || null,
        project_funded_by: fundedBy.trim() || null,
        project_fund_allocated: fundAllocated !== '' ? Number(fundAllocated) : null,
        fund_phases: activePhases.map((p) => ({
          phase_name: p.phase_name.trim(),
          allocated_amount: Number(p.allocated_amount),
        })),
        project_starting_date: startingDate,
        project_ending_date: endingDate || null,
        project_manager_id: Number(managerId),
      };

      if (isEdit && id) {
        await projectsApi.update(Number(id), {
          ...basePayload,
          activity_status: activityStatus,
        });
        navigate(`/projects/${id}`);
      } else {
        const targetProjectId =
          createdProjectId ?? (await projectsApi.create(basePayload)).project_id;
        if (!createdProjectId) {
          setCreatedProjectId(targetProjectId);
        }

        const remaining = [...stagedDocs];
        while (remaining.length > 0) {
          const current = remaining[0];
          await projectsApi.uploadDocument(targetProjectId, current.file, current.description);
          remaining.shift();
          setStagedDocs([...remaining]);
        }

        navigate(`/projects/${targetProjectId}`);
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
          onClick={() => goBack(navigate, isEdit && id ? `/projects/${id}` : '/projects')}
          className="inline-flex items-center gap-1.5 font-label text-label-md text-on-surface-variant hover:text-on-surface w-fit"
        >
          <ArrowLeft className="w-4 h-4" />
          Back
        </button>

        {loading ? (
          <ProjectFormSkeleton />
        ) : (
          <form
            onSubmit={handleSubmit}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && e.target instanceof HTMLInputElement) {
                e.preventDefault();
              }
            }}
            noValidate
            className="bg-surface-container-lowest border border-outline-variant rounded p-gutter-lg flex flex-col gap-gutter-md"
          >
            <h2 className="font-headline text-headline-md text-on-surface">
              {isEdit ? 'Edit project' : 'New project'}
            </h2>

            <FormError message={formError} />

            <div className="max-w-xl flex flex-col gap-gutter-md">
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
                hint="Informational total sanctioned budget (not expense tracking)."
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

              <section
                aria-label="Phase-wise fund allocation"
                className="border border-outline-variant rounded p-gutter-md flex flex-col gap-gutter-sm"
              >
                <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
                  <div>
                    <h4 className="font-label text-label-md text-on-surface">
                      Phase-wise fund allocation
                    </h4>
                    <p className="font-body text-body-sm text-on-surface-variant">
                      Optional. Split total sanctioned fund into phases (e.g. Phase 1 FY2026-2027).
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() =>
                      setFundPhases((prev) => [
                        ...prev,
                        {
                          phase_name: suggestPhaseName(prev.length, startingDate),
                          allocated_amount: '',
                        },
                      ])
                    }
                  >
                    + Add phase
                  </Button>
                </div>

                {fundPhases.map((phase, idx) => (
                  <div
                    key={idx}
                    className="grid grid-cols-1 sm:grid-cols-[1fr_160px_auto] gap-gutter-sm items-end border-t border-outline-variant pt-gutter-sm"
                  >
                    <FormField label="Phase name" htmlFor={`prj-phase-name-${idx}`}>
                      <Input
                        id={`prj-phase-name-${idx}`}
                        type="text"
                        maxLength={100}
                        placeholder="e.g. Phase 1 FY2026-2027"
                        value={phase.phase_name}
                        onChange={(e) => {
                          const nextVal = e.target.value;
                          setFundPhases((prev) =>
                            prev.map((item, i) => (i === idx ? { ...item, phase_name: nextVal } : item)),
                          );
                        }}
                      />
                    </FormField>

                    <FormField label="Allocated (₹)" htmlFor={`prj-phase-amt-${idx}`}>
                      <Input
                        id={`prj-phase-amt-${idx}`}
                        type="number"
                        step="0.01"
                        min="0"
                        placeholder="e.g. 2000000"
                        value={phase.allocated_amount}
                        onChange={(e) => {
                          const nextVal = e.target.value;
                          setFundPhases((prev) =>
                            prev.map((item, i) =>
                              i === idx ? { ...item, allocated_amount: nextVal } : item,
                            ),
                          );
                        }}
                      />
                    </FormField>

                    <button
                      type="button"
                      onClick={() => setFundPhases((prev) => prev.filter((_, i) => i !== idx))}
                      className="h-10 px-2 font-label text-label-sm text-error hover:underline"
                    >
                      Remove
                    </button>
                  </div>
                ))}

                {fundPhases.length > 0 ? (() => {
                  const totalAssigned = fundPhases.reduce(
                    (acc, p) => acc + (Number(p.allocated_amount) || 0),
                    0,
                  );
                  const totalFund = fundAllocated !== '' ? Number(fundAllocated) : null;
                  const remaining = totalFund !== null ? totalFund - totalAssigned : null;
                  const isOver = remaining !== null && remaining < -0.01;
                  return (
                    <div
                      className={`border-t border-outline-variant pt-gutter-sm flex flex-wrap items-center justify-between gap-2 font-body text-body-sm tabular-nums ${
                        isOver ? 'text-error' : 'text-on-surface-variant'
                      }`}
                    >
                      <span>
                        Assigned: <strong className="text-on-surface">{formatINR(totalAssigned)}</strong>
                      </span>
                      {remaining !== null ? (
                        <span>
                          {isOver ? 'Exceeds total by: ' : 'Unallocated: '}
                          <strong className={isOver ? 'text-error' : 'text-on-surface'}>
                            {formatINR(Math.abs(remaining))}
                          </strong>
                        </span>
                      ) : null}
                    </div>
                  );
                })() : null}

                {fieldErrors.fundPhases ? (
                  <p role="alert" className="font-body text-body-sm text-error">
                    {fieldErrors.fundPhases}
                  </p>
                ) : null}
              </section>

              <FormField label="Starting date" htmlFor="prj-start" required error={fieldErrors.startingDate}>
                <DatePicker
                  id="prj-start"
                  hasError={Boolean(fieldErrors.startingDate)}
                  value={startingDate}
                  onChange={(e) => setStartingDate(e.target.value)}
                />
              </FormField>

              <FormField label="Ending date" htmlFor="prj-end" error={fieldErrors.endingDate}>
                <div className="flex flex-col gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    {PROJECT_DURATION_OPTIONS.map((opt) => {
                      const targetIso = startingDate ? addMonthsToIsoDate(startingDate, opt.months) : '';
                      const isActive = Boolean(targetIso && endingDate === targetIso);
                      return (
                        <button
                          key={opt.months}
                          type="button"
                          disabled={!startingDate}
                          onClick={() => {
                            if (!startingDate) return;
                            setCustomMonths('');
                            setEndingDate(addMonthsToIsoDate(startingDate, opt.months));
                          }}
                          className={`px-2.5 py-1 rounded border font-label text-label-sm transition-colors disabled:opacity-50 disabled:cursor-not-allowed ${
                            isActive
                              ? 'bg-primary text-on-primary border-primary'
                              : 'bg-surface-container-low text-on-surface border-outline-variant hover:border-primary hover:text-primary'
                          }`}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                    <div className="inline-flex items-center gap-1.5">
                      <input
                        id="prj-custom-months"
                        type="text"
                        inputMode="numeric"
                        maxLength={3}
                        autoComplete="off"
                        disabled={!startingDate}
                        placeholder="Months"
                        aria-label="Custom duration in months"
                        value={customMonths}
                        onChange={(e) => {
                          const digits = e.target.value.replace(/\D/g, '').slice(0, 3);
                          setCustomMonths(digits);
                          const m = Number(digits);
                          if (startingDate && Number.isInteger(m) && m > 0) {
                            setEndingDate(addMonthsToIsoDate(startingDate, m));
                          }
                        }}
                        className="w-20 px-2 py-1 rounded border border-outline-variant bg-surface-container-lowest text-body-sm text-on-surface placeholder:text-outline focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary disabled:opacity-50 disabled:cursor-not-allowed"
                      />
                      <span className="font-body text-body-sm text-on-surface-variant">months</span>
                    </div>
                    {endingDate ? (
                      <button
                        type="button"
                        onClick={() => {
                          setCustomMonths('');
                          setEndingDate('');
                        }}
                        className="px-2 py-1 font-label text-label-sm text-on-surface-variant hover:text-on-surface hover:underline"
                      >
                        Clear
                      </button>
                    ) : null}
                  </div>
                  <DatePicker
                    id="prj-end"
                    hasError={Boolean(fieldErrors.endingDate)}
                    value={endingDate}
                    onChange={(e) => {
                      setCustomMonths('');
                      setEndingDate(e.target.value);
                    }}
                  />
                </div>
              </FormField>

              {isEdit ? (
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
              ) : null}

              <FormField
                label="Project Incharge"
                htmlFor="prj-manager"
                required
                error={fieldErrors.managerId}
              >
                <Select
                  id="prj-manager"
                  disabled={isPM}
                  hasError={Boolean(fieldErrors.managerId)}
                  value={managerId}
                  onChange={(e) => setManagerId(e.target.value)}
                >
                  <option value="">Select active Project Incharge...</option>
                  {managerOptions.map((m) => (
                    <option key={m.employee_id} value={m.employee_id}>
                      {m.employee_code} — {m.employee_name} ({formatRoleLabel(m.designation.designation_name)})
                    </option>
                  ))}
                </Select>
              </FormField>
            </div>

            {!isEdit ? (
              <section
                aria-label="Project documents"
                className="border-t border-outline-variant pt-gutter-md flex flex-col gap-gutter-md"
              >
                <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
                  <div>
                    <h3 className="font-headline text-headline-md text-on-surface">Project documents</h3>
                    <p className="font-body text-body-sm text-on-surface-variant">
                      Optional. Upload SOWs, proposals, approvals, or reference files so HR can review them (PDF, Word, Excel, CSV, TXT, MD, or images up to 3 MB each).
                    </p>
                  </div>
                  <label className="inline-flex items-center gap-2 px-gutter-md py-gutter-sm rounded border border-outline-variant bg-surface-container-lowest font-label text-label-md text-on-surface hover:bg-surface-container-low cursor-pointer">
                    <Upload className="w-4 h-4" />
                    Add documents
                    <input
                      ref={fileInputRef}
                      type="file"
                      multiple
                      accept={ACCEPTED_DOCUMENT_EXTENSIONS}
                      onChange={handleStageFiles}
                      className="sr-only"
                    />
                  </label>
                </div>

                {createdProjectId ? (
                  <p className="font-body text-body-sm text-on-status-warning bg-status-warning border border-outline-variant rounded px-3 py-2">
                    Project was created (ID {createdProjectId}), but at least one document upload failed. Remove or retry below, or{' '}
                    <button
                      type="button"
                      onClick={() => navigate(`/projects/${createdProjectId}?tab=documents`)}
                      className="font-label underline"
                    >
                      open the project now
                    </button>
                    .
                  </p>
                ) : null}

                <FormError message={stagedDocError} />

                {stagedDocs.length === 0 ? (
                  <p className="font-body text-body-sm text-on-surface-variant">
                    No documents attached yet. You can also upload documents after saving the project.
                  </p>
                ) : (
                  <div className="flex flex-col gap-gutter-sm">
                    {stagedDocs.map((doc) => (
                      <div
                        key={doc.key}
                        className="border border-outline-variant rounded p-gutter-sm bg-surface flex flex-col sm:flex-row sm:items-center gap-gutter-sm"
                      >
                        <div className="flex items-center gap-2 min-w-0 sm:w-64 shrink-0">
                          <FileText className="w-4 h-4 text-on-surface-variant shrink-0" />
                          <div className="min-w-0">
                            <p className="font-label text-label-md text-on-surface truncate">
                              {doc.file.name}
                            </p>
                            <p className="font-body text-label-sm text-on-surface-variant tabular-nums">
                              {formatFileSize(doc.file.size)}
                            </p>
                          </div>
                        </div>
                        <div className="flex-1">
                          <Input
                            type="text"
                            maxLength={255}
                            placeholder="Optional notes / label (e.g. Approved Proposal)"
                            value={doc.description}
                            onChange={(e) => handleUpdateStagedDescription(doc.key, e.target.value)}
                          />
                        </div>
                        <button
                          type="button"
                          aria-label={`Remove ${doc.file.name}`}
                          onClick={() => handleRemoveStagedDoc(doc.key)}
                          className="p-1.5 rounded text-on-surface-variant hover:text-error hover:bg-error-container transition-colors self-end sm:self-center"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            ) : null}

            <div className="flex items-center justify-end gap-gutter-sm pt-gutter-xs">
              <Button
                variant="secondary"
                onClick={() => goBack(navigate, isEdit && id ? `/projects/${id}` : '/projects')}
              >
                Cancel
              </Button>
              <Button type="submit" loading={saving}>
                Save project
              </Button>
            </div>
          </form>
        )}

        {!loading && isEdit && id ? (
          <ProjectDocumentsSection
            projectId={Number(id)}
            documents={existingDocs}
            canManage={true}
            canArchive={true}
            projectIsActive={editProjectIsActive}
            onChanged={() => loadEditDocuments(Number(id))}
          />
        ) : null}
      </div>
    </AppLayout>
  );
}
