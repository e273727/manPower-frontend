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
import { Spinner } from '../../components/ui/Spinner';
import { useAuth } from '../../hooks/useAuth';
import { AppLayout } from '../../layouts/AppLayout';
import { EmployeeOption, ProjectDocumentRecord, ProjectStatus } from '../../types';
import { toDateInput } from '../../utils/formatDate';
import { formatRoleLabel } from '../../utils/roles';
import {
  ACCEPTED_DOCUMENT_EXTENSIONS,
  formatFileSize,
  validateDocumentFile,
} from '../../utils/projectDocuments';
import { isNonNegativeNumber } from '../../utils/validators';
import { ProjectDocumentsSection } from './ProjectDocumentsSection';

const STATUSES: ProjectStatus[] = ['PLANNED', 'ACTIVE', 'ON_HOLD', 'COMPLETED', 'CANCELLED'];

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
  const isPM = user?.role_name === 'Project Manager';

  const [managerOptions, setManagerOptions] = useState<EmployeeOption[]>([]);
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
        setProjectCode(proj.project_code);
        setProjectName(proj.project_name);
        setProjectDescription(proj.project_description || '');
        setFundedBy(proj.project_funded_by || '');
        setFundAllocated(proj.project_fund_allocated !== null ? String(proj.project_fund_allocated) : '');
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
    if (!projectCode.trim()) errs.projectCode = 'Project code is required.';
    if (!projectName.trim()) errs.projectName = 'Project name is required.';
    if (!startingDate) errs.startingDate = 'Starting date is required.';
    if (!managerId) errs.managerId = 'Project Incharge is required.';
    if (endingDate && startingDate && endingDate <= startingDate) {
      errs.endingDate = 'Ending date must be strictly after starting date.';
    }
    if (!isNonNegativeNumber(fundAllocated)) {
      errs.fundAllocated = 'Fund allocated cannot be negative.';
    }

    setFieldErrors(errs);
    if (Object.keys(errs).length > 0) return;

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
              <Button variant="secondary" onClick={() => navigate('/projects')}>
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
