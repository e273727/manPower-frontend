import React, { useEffect, useMemo, useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { extractErrorMessage } from '../../api/client';
import { mastersApi } from '../../api/masters.api';
import { projectsApi } from '../../api/projects.api';
import { requisitionsApi } from '../../api/requisitions.api';
import { FormError } from '../../components/form/FormError';
import { FormField } from '../../components/form/FormField';
import { Button } from '../../components/ui/Button';
import { DatePicker } from '../../components/ui/DatePicker';
import { Input } from '../../components/ui/Input';
import { Select } from '../../components/ui/Select';
import { Spinner } from '../../components/ui/Spinner';
import { AppLayout } from '../../layouts/AppLayout';
import { MasterItem, ProjectRecord, RequisitionType } from '../../types';
import { toDateInput } from '../../utils/formatDate';
import { validateRequisitionFields } from '../../utils/requisitionValidation';

const REQUISITION_TYPES: Array<{ label: string; value: RequisitionType }> = [
  { label: 'New hire', value: 'NEW_HIRE' },
  { label: 'Reshuffle', value: 'RESHUFFLE' },
];

export function RequisitionFormPage() {
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();

  const initialProjectId = searchParams.get('project_id') || '';

  const [projects, setProjects] = useState<ProjectRecord[]>([]);
  const [designations, setDesignations] = useState<MasterItem[]>([]);
  const [skills, setSkills] = useState<MasterItem[]>([]);
  const [loading, setLoading] = useState(true);

  const [projectId, setProjectId] = useState(initialProjectId);
  const [requisitionType, setRequisitionType] = useState<RequisitionType>('NEW_HIRE');
  const [designationId, setDesignationId] = useState('');
  const [skillId, setSkillId] = useState('');
  const [headcount, setHeadcount] = useState('1');
  const [requiredFrom, setRequiredFrom] = useState('');
  const [requiredTo, setRequiredTo] = useState('');

  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const selectedProject = useMemo(
    () => projects.find((p) => String(p.project_id) === projectId) || null,
    [projects, projectId],
  );

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      try {
        const [projRes, desigList, skillList, existingReq] = await Promise.all([
          projectsApi.list({ page: 1, pageSize: 100, is_active: 'true' }),
          mastersApi.list('designations', { is_active: 'true' }),
          mastersApi.list('skills', { is_active: 'true' }),
          id ? requisitionsApi.getById(Number(id)) : Promise.resolve(null),
        ]);
        if (cancelled) return;

        setProjects(projRes.items);
        setDesignations(desigList);
        setSkills(skillList);

        if (existingReq) {
          setProjectId(String(existingReq.project_id));
          setRequisitionType(existingReq.requisition_type);
          setDesignationId(String(existingReq.designation_id));
          setSkillId(String(existingReq.skill_id));
          setHeadcount(String(existingReq.headcount));
          setRequiredFrom(toDateInput(existingReq.required_from));
          setRequiredTo(toDateInput(existingReq.required_to));
        } else if (initialProjectId) {
          const match = projRes.items.find((p) => String(p.project_id) === initialProjectId);
          if (match) {
            setRequiredFrom(toDateInput(match.project_starting_date));
            setRequiredTo(toDateInput(match.project_ending_date));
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
  }, [id, initialProjectId]);

  function handleProjectChange(nextId: string) {
    setProjectId(nextId);
    if (!isEdit) {
      const match = projects.find((p) => String(p.project_id) === nextId);
      if (match) {
        if (!requiredFrom) setRequiredFrom(toDateInput(match.project_starting_date));
        if (!requiredTo && match.project_ending_date) {
          setRequiredTo(toDateInput(match.project_ending_date));
        }
      }
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);

    const errs = validateRequisitionFields(
      {
        requisition_type: requisitionType,
        designation_id: designationId,
        skill_id: skillId,
        headcount,
        required_from: requiredFrom,
        required_to: requiredTo,
      },
      selectedProject
        ? {
            projectStartingDate: selectedProject.project_starting_date,
            projectEndingDate: selectedProject.project_ending_date,
          }
        : undefined,
    );

    if (!projectId) {
      errs.project_id = 'Project is required.';
    }

    setFieldErrors(errs as Record<string, string>);
    if (Object.keys(errs).length > 0) return;

    setSaving(true);
    try {
      if (isEdit && id) {
        await requisitionsApi.update(Number(id), {
          requisition_type: requisitionType,
          designation_id: Number(designationId),
          skill_id: Number(skillId),
          headcount: Number(headcount),
          required_from: requiredFrom,
          required_to: requiredTo || null,
        });
        navigate(`/requisitions/${id}`);
      } else {
        const created = await requisitionsApi.create({
          project_id: Number(projectId),
          requisition_type: requisitionType,
          designation_id: Number(designationId),
          skill_id: Number(skillId),
          headcount: Number(headcount),
          required_from: requiredFrom,
          required_to: requiredTo || null,
        });
        navigate(`/requisitions/${created.requisition_id}`);
      }
    } catch (err) {
      setFormError(extractErrorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <AppLayout title={isEdit ? 'Edit requisition' : 'New requisition'}>
      <div className="flex flex-col gap-gutter-lg max-w-xl">
        <button
          type="button"
          onClick={() => navigate('/requisitions')}
          className="inline-flex items-center gap-1.5 font-label text-label-md text-on-surface-variant hover:text-on-surface w-fit"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to requisitions
        </button>

        {loading ? (
          <div className="bg-surface-container-lowest border border-outline-variant rounded">
            <Spinner label="Loading requisition form..." />
          </div>
        ) : (
          <form
            onSubmit={handleSubmit}
            noValidate
            className="bg-surface-container-lowest border border-outline-variant rounded p-gutter-lg flex flex-col gap-gutter-md"
          >
            <h2 className="font-headline text-headline-md text-on-surface">
              {isEdit ? `Edit requisition REQ-${id}` : 'New manpower requisition'}
            </h2>

            <FormError message={formError} />

            <FormField label="Project" htmlFor="req-project" required error={fieldErrors.project_id}>
              <Select
                id="req-project"
                disabled={isEdit}
                hasError={Boolean(fieldErrors.project_id)}
                value={projectId}
                onChange={(e) => handleProjectChange(e.target.value)}
              >
                <option value="">Select active project...</option>
                {projects.map((p) => (
                  <option key={p.project_id} value={p.project_id}>
                    {p.project_code} — {p.project_name}
                  </option>
                ))}
              </Select>
            </FormField>

            {selectedProject ? (
              <p className="font-body text-body-sm text-on-surface-variant tabular-nums -mt-2">
                Project window: {toDateInput(selectedProject.project_starting_date)} →{' '}
                {selectedProject.project_ending_date
                  ? toDateInput(selectedProject.project_ending_date)
                  : 'Open-ended'}
              </p>
            ) : null}

            <FormField label="Requisition type" htmlFor="req-type" required>
              <Select
                id="req-type"
                value={requisitionType}
                onChange={(e) => setRequisitionType(e.target.value as RequisitionType)}
              >
                {REQUISITION_TYPES.map((t) => (
                  <option key={t.value} value={t.value}>
                    {t.label}
                  </option>
                ))}
              </Select>
            </FormField>

            <FormField label="Designation" htmlFor="req-desig" required error={fieldErrors.designation_id}>
              <Select
                id="req-desig"
                hasError={Boolean(fieldErrors.designation_id)}
                value={designationId}
                onChange={(e) => setDesignationId(e.target.value)}
              >
                <option value="">Select designation...</option>
                {designations.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </Select>
            </FormField>

            <FormField label="Skill" htmlFor="req-skill" required error={fieldErrors.skill_id}>
              <Select
                id="req-skill"
                hasError={Boolean(fieldErrors.skill_id)}
                value={skillId}
                onChange={(e) => setSkillId(e.target.value)}
              >
                <option value="">Select skill...</option>
                {skills.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </Select>
            </FormField>

            <FormField label="Headcount" htmlFor="req-headcount" required error={fieldErrors.headcount}>
              <Input
                id="req-headcount"
                type="number"
                min="1"
                step="1"
                hasError={Boolean(fieldErrors.headcount)}
                value={headcount}
                onChange={(e) => setHeadcount(e.target.value)}
              />
            </FormField>

            <FormField label="Required from" htmlFor="req-from" required error={fieldErrors.required_from}>
              <DatePicker
                id="req-from"
                hasError={Boolean(fieldErrors.required_from)}
                value={requiredFrom}
                onChange={(e) => setRequiredFrom(e.target.value)}
              />
            </FormField>

            <FormField label="Required to" htmlFor="req-to" hint="Optional." error={fieldErrors.required_to}>
              <DatePicker
                id="req-to"
                hasError={Boolean(fieldErrors.required_to)}
                value={requiredTo}
                onChange={(e) => setRequiredTo(e.target.value)}
              />
            </FormField>

            <div className="flex items-center justify-end gap-gutter-sm pt-gutter-xs">
              <Button variant="secondary" onClick={() => navigate('/requisitions')}>
                Cancel
              </Button>
              <Button type="submit" loading={saving}>
                {isEdit ? 'Save changes' : 'Submit requisition'}
              </Button>
            </div>
          </form>
        )}
      </div>
    </AppLayout>
  );
}
