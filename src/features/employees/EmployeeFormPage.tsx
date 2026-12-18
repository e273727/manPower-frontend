import React, { useEffect, useState } from 'react';
import { ArrowLeft, Plus, Trash2 } from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { extractErrorMessage } from '../../api/client';
import { employeesApi } from '../../api/employees.api';
import { mastersApi } from '../../api/masters.api';
import { FormError } from '../../components/form/FormError';
import { FormField } from '../../components/form/FormField';
import { Button } from '../../components/ui/Button';
import { DatePicker } from '../../components/ui/DatePicker';
import { Input } from '../../components/ui/Input';
import { Select } from '../../components/ui/Select';
import { Spinner } from '../../components/ui/Spinner';
import { AppLayout } from '../../layouts/AppLayout';
import { EmployeeActivityStatus, MasterItem } from '../../types';
import { toDateInput } from '../../utils/formatDate';
import { isValidEmail } from '../../utils/validators';

interface SkillDraftRow {
  rowKey: string;
  skill_id: string;
  year_of_experience: string;
}

interface SkillRowError {
  skill_id?: string;
  year_of_experience?: string;
}

function splitFullName(fullName: string): { first: string; middle: string; last: string } {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return { first: '', middle: '', last: '' };
  if (parts.length === 1) return { first: parts[0], middle: '', last: '' };
  if (parts.length === 2) return { first: parts[0], middle: '', last: parts[1] };

  const hasHonorific = /^(mr\.?|ms\.?|mrs\.?|dr\.?|shri|lt\.?)$/i.test(parts[0]);
  if (hasHonorific) {
    if (parts.length === 3) {
      return { first: `${parts[0]} ${parts[1]}`, middle: '', last: parts[2] };
    }
    return {
      first: `${parts[0]} ${parts[1]}`,
      middle: parts.slice(2, -1).join(' '),
      last: parts[parts.length - 1],
    };
  }

  return {
    first: parts[0],
    middle: parts.slice(1, -1).join(' '),
    last: parts[parts.length - 1],
  };
}

export function EmployeeFormPage() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();

  const [units, setUnits] = useState<MasterItem[]>([]);
  const [designations, setDesignations] = useState<MasterItem[]>([]);
  const [educations, setEducations] = useState<MasterItem[]>([]);
  const [skillsMaster, setSkillsMaster] = useState<MasterItem[]>([]);
  const [loading, setLoading] = useState(isEdit);

  const [employeeCode, setEmployeeCode] = useState('');
  const [firstName, setFirstName] = useState('');
  const [middleName, setMiddleName] = useState('');
  const [lastName, setLastName] = useState('');
  const [employeeEmail, setEmployeeEmail] = useState('');
  const [educationId, setEducationId] = useState('');
  const [educationSpec, setEducationSpec] = useState('');
  const [higherEd, setHigherEd] = useState('');
  const [telephone, setTelephone] = useState('');
  const [dob, setDob] = useState('');
  const [jobPostingLocation, setJobPostingLocation] = useState(isEdit ? '' : 'SRHU');
  const [designationId, setDesignationId] = useState('');
  const [unitId, setUnitId] = useState('');
  const [joiningDate, setJoiningDate] = useState('');
  const [contractEndDate, setContractEndDate] = useState('');
  const [activityStatus, setActivityStatus] = useState<EmployeeActivityStatus>('ACTIVE');
  const [exitDate, setExitDate] = useState<string | null>(null);

  const [skillRows, setSkillRows] = useState<SkillDraftRow[]>([]);
  const [skillErrors, setSkillErrors] = useState<Record<string, SkillRowError>>({});

  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    Promise.all([
      mastersApi.list('units', { is_active: 'true' }),
      mastersApi.list('designations', { is_active: 'true' }),
      mastersApi.list('educations', { is_active: 'true' }),
      !isEdit ? mastersApi.list('skills', { is_active: 'true' }) : Promise.resolve([] as MasterItem[]),
    ])
      .then(([u, d, ed, s]) => {
        setUnits(u);
        setDesignations(d);
        setEducations(ed);
        setSkillsMaster(s);
      })
      .catch(() => {});
  }, [isEdit]);

  useEffect(() => {
    if (!id) return;
    setLoading(true);
    employeesApi
      .getById(Number(id))
      .then((emp) => {
        setEmployeeCode(emp.employee_code);
        const nameParts = splitFullName(emp.employee_name);
        setFirstName(nameParts.first);
        setMiddleName(nameParts.middle);
        setLastName(nameParts.last);
        setEmployeeEmail(emp.employee_email || '');
        setEducationId(emp.education_id ? String(emp.education_id) : '');
        setEducationSpec(emp.education_specialization || '');
        setHigherEd(emp.employee_higher_education || '');
        if (emp.education) {
          setEducations((prev) =>
            prev.some((item) => item.id === emp.education!.education_id)
              ? prev
              : [
                  ...prev,
                  {
                    id: emp.education!.education_id,
                    name: `${emp.education!.education_name} (Archived)`,
                    is_active: false,
                    created_at: '',
                    updated_at: '',
                  },
                ],
          );
        }
        setTelephone(emp.employee_telephone || '');
        setDob(toDateInput(emp.employee_dob));
        setJobPostingLocation(emp.job_posting_location ?? '');
        setDesignationId(String(emp.designation_id));
        setUnitId(String(emp.unit_id));
        setJoiningDate(toDateInput(emp.employee_joining_date));
        setContractEndDate(toDateInput(emp.contract_end_date));
        setActivityStatus(emp.employee_activity_status);
        setExitDate(emp.exit_date ? toDateInput(emp.exit_date) : null);
      })
      .catch((err) => setFormError(extractErrorMessage(err)))
      .finally(() => setLoading(false));
  }, [id]);

  function handleAddSkillRow() {
    const rowKey = `skill-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setSkillRows((prev) => [...prev, { rowKey, skill_id: '', year_of_experience: '1' }]);
  }

  function handleUpdateSkillRow(rowKey: string, field: 'skill_id' | 'year_of_experience', value: string) {
    setSkillRows((prev) =>
      prev.map((row) => (row.rowKey === rowKey ? { ...row, [field]: value } : row)),
    );
  }

  function handleRemoveSkillRow(rowKey: string) {
    setSkillRows((prev) => prev.filter((row) => row.rowKey !== rowKey));
    setSkillErrors((prev) => {
      const next = { ...prev };
      delete next[rowKey];
      return next;
    });
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);

    const combinedName = [firstName.trim(), middleName.trim(), lastName.trim()]
      .filter(Boolean)
      .join(' ');

    const errs: Record<string, string> = {};
    if (!employeeCode.trim()) errs.employeeCode = 'Employee code is required.';
    if (!firstName.trim()) {
      errs.firstName = 'First name is required.';
    } else if (combinedName.length < 2) {
      errs.firstName = 'Name must be at least 2 characters.';
    }
    if (!isValidEmail(employeeEmail)) errs.employeeEmail = 'Valid email is required.';
    if (!designationId) errs.designationId = 'Designation is required.';
    if (!unitId) errs.unitId = 'Unit is required.';
    if (!joiningDate) errs.joiningDate = 'Joining date is required.';
    if (dob && joiningDate && dob >= joiningDate) {
      errs.dob = 'Date of birth must be strictly before joining date.';
    }
    if (contractEndDate && joiningDate && contractEndDate < joiningDate) {
      errs.contractEndDate = 'Contract end date cannot be before joining date.';
    }

    const rowErrs: Record<string, SkillRowError> = {};
    if (!isEdit) {
      const seenSkills = new Set<string>();
      for (const row of skillRows) {
        const currentErr: SkillRowError = {};
        if (!row.skill_id) {
          currentErr.skill_id = 'Skill is required.';
        } else if (seenSkills.has(row.skill_id)) {
          currentErr.skill_id = 'Duplicate skill selected.';
        } else {
          seenSkills.add(row.skill_id);
        }

        const numYoe = Number(row.year_of_experience);
        if (row.year_of_experience === '' || Number.isNaN(numYoe) || numYoe < 0 || numYoe > 60) {
          currentErr.year_of_experience = 'Experience must be between 0 and 60.';
        }

        if (currentErr.skill_id || currentErr.year_of_experience) {
          rowErrs[row.rowKey] = currentErr;
        }
      }
    }

    setFieldErrors(errs);
    setSkillErrors(rowErrs);
    if (Object.keys(errs).length > 0 || Object.keys(rowErrs).length > 0) return;

    setSaving(true);
    try {
      const payload = {
        employee_code: employeeCode.trim(),
        employee_name: combinedName,
        employee_email: employeeEmail.trim(),
        education_id: educationId ? Number(educationId) : null,
        education_specialization: educationId ? educationSpec.trim() || null : null,
        employee_higher_education: educationId ? null : higherEd.trim() || null,
        employee_telephone: telephone.trim() || null,
        employee_dob: dob || null,
        job_posting_location: jobPostingLocation.trim() || null,
        designation_id: Number(designationId),
        unit_id: Number(unitId),
        employee_joining_date: joiningDate,
        contract_end_date: contractEndDate || null,
      };

      if (isEdit && id) {
        await employeesApi.update(Number(id), {
          ...payload,
          employee_activity_status: activityStatus,
          exit_date: exitDate,
        });
        navigate(`/employees/${id}`);
      } else {
        const created = await employeesApi.create({
          ...payload,
          ...(skillRows.length > 0
            ? {
                skills: skillRows.map((row) => ({
                  skill_id: Number(row.skill_id),
                  year_of_experience: Number(row.year_of_experience),
                })),
              }
            : {}),
        });
        navigate(`/employees/${created.employee_id}`);
      }
    } catch (err) {
      setFormError(extractErrorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <AppLayout title={isEdit ? 'Edit employee' : 'Add employee'}>
      <div className="flex flex-col gap-gutter-lg max-w-2xl">
        <button
          type="button"
          onClick={() => navigate(isEdit && id ? `/employees/${id}` : '/employees')}
          className="inline-flex items-center gap-1.5 font-label text-label-md text-on-surface-variant hover:text-on-surface w-fit"
        >
          <ArrowLeft className="w-4 h-4" />
          Back
        </button>

        {loading ? (
          <div className="bg-surface-container-lowest border border-outline-variant rounded">
            <Spinner label="Loading employee..." />
          </div>
        ) : (
          <form
            onSubmit={handleSubmit}
            noValidate
            className="bg-surface-container-lowest border border-outline-variant rounded p-gutter-lg flex flex-col gap-gutter-md"
          >
            <h2 className="font-headline text-headline-md text-on-surface">
              {isEdit ? 'Edit employee' : 'Add employee'}
            </h2>

            <FormError message={formError} />

            <div className="max-w-xl flex flex-col gap-gutter-md">
              <FormField label="Employee code" htmlFor="emp-code" required error={fieldErrors.employeeCode}>
                <Input
                  id="emp-code"
                  type="text"
                  placeholder="e.g. EMP-042"
                  hasError={Boolean(fieldErrors.employeeCode)}
                  value={employeeCode}
                  onChange={(e) => setEmployeeCode(e.target.value)}
                />
              </FormField>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-gutter-md">
                <FormField label="First name" htmlFor="emp-first-name" required error={fieldErrors.firstName}>
                  <Input
                    id="emp-first-name"
                    type="text"
                    hasError={Boolean(fieldErrors.firstName)}
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value)}
                  />
                </FormField>

                <FormField label="Middle name" htmlFor="emp-middle-name">
                  <Input
                    id="emp-middle-name"
                    type="text"
                    value={middleName}
                    onChange={(e) => setMiddleName(e.target.value)}
                  />
                </FormField>

                <FormField label="Last name" htmlFor="emp-last-name">
                  <Input
                    id="emp-last-name"
                    type="text"
                    value={lastName}
                    onChange={(e) => setLastName(e.target.value)}
                  />
                </FormField>
              </div>

              <FormField label="Email" htmlFor="emp-email" required error={fieldErrors.employeeEmail}>
                <Input
                  id="emp-email"
                  type="email"
                  hasError={Boolean(fieldErrors.employeeEmail)}
                  value={employeeEmail}
                  onChange={(e) => setEmployeeEmail(e.target.value)}
                />
              </FormField>

              <FormField label="Designation" htmlFor="emp-designation" required error={fieldErrors.designationId}>
                <Select
                  id="emp-designation"
                  hasError={Boolean(fieldErrors.designationId)}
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

              <FormField label="Organizational unit" htmlFor="emp-unit" required error={fieldErrors.unitId}>
                <Select
                  id="emp-unit"
                  hasError={Boolean(fieldErrors.unitId)}
                  value={unitId}
                  onChange={(e) => setUnitId(e.target.value)}
                >
                  <option value="">Select unit...</option>
                  {units.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.department_name} · {u.name}
                    </option>
                  ))}
                </Select>
              </FormField>

              <FormField label="Joining date" htmlFor="emp-joining" required error={fieldErrors.joiningDate}>
                <DatePicker
                  id="emp-joining"
                  hasError={Boolean(fieldErrors.joiningDate)}
                  value={joiningDate}
                  onChange={(e) => setJoiningDate(e.target.value)}
                />
              </FormField>

              <FormField
                label="Contract end date"
                htmlFor="emp-contract-end"
                hint="Optional for open-ended staff."
                error={fieldErrors.contractEndDate}
              >
                <DatePicker
                  id="emp-contract-end"
                  hasError={Boolean(fieldErrors.contractEndDate)}
                  value={contractEndDate}
                  onChange={(e) => setContractEndDate(e.target.value)}
                />
              </FormField>

              <FormField label="Date of birth" htmlFor="emp-dob" error={fieldErrors.dob}>
                <DatePicker
                  id="emp-dob"
                  hasError={Boolean(fieldErrors.dob)}
                  value={dob}
                  onChange={(e) => setDob(e.target.value)}
                />
              </FormField>

              <FormField
                label="Highest education"
                htmlFor="emp-edu"
                hint={
                  !educationId && higherEd
                    ? `Legacy value: "${higherEd}". Select a qualification to standardize.`
                    : undefined
                }
              >
                <Select
                  id="emp-edu"
                  value={educationId}
                  onChange={(e) => {
                    const nextId = e.target.value;
                    setEducationId(nextId);
                    if (!nextId) {
                      setEducationSpec('');
                    }
                  }}
                >
                  <option value="">Select qualification...</option>
                  {educations.map((ed) => (
                    <option key={ed.id} value={ed.id}>
                      {ed.name}
                    </option>
                  ))}
                </Select>
              </FormField>

              <FormField
                label="Specialization / branch"
                htmlFor="emp-edu-spec"
                hint="Optional subject or stream (e.g. Computer Science, Finance)"
              >
                <Input
                  id="emp-edu-spec"
                  type="text"
                  maxLength={100}
                  disabled={!educationId}
                  placeholder={educationId ? 'e.g. Computer Science' : 'Select a qualification first'}
                  value={educationSpec}
                  onChange={(e) => setEducationSpec(e.target.value)}
                />
              </FormField>

              <FormField label="Telephone" htmlFor="emp-phone" hint="Up to 15 characters (E.164 format)">
                <Input
                  id="emp-phone"
                  type="text"
                  maxLength={15}
                  value={telephone}
                  onChange={(e) => setTelephone(e.target.value)}
                />
              </FormField>

              <FormField
                label="Job posting location"
                htmlFor="emp-posting-loc"
                hint="Optional open text. Defaults to SRHU."
              >
                <Input
                  id="emp-posting-loc"
                  type="text"
                  maxLength={150}
                  placeholder="e.g. SRHU, HIMS - Department of Surgery"
                  value={jobPostingLocation}
                  onChange={(e) => setJobPostingLocation(e.target.value)}
                />
              </FormField>
            </div>

            {isEdit ? (
              <div className="border-t border-outline-variant pt-gutter-md flex items-center justify-between gap-gutter-md">
                <p className="font-body text-body-sm text-on-surface-variant">
                  Skills for existing employees are managed on the employee profile.
                </p>
                <Link
                  to={`/employees/${id}`}
                  className="font-label text-label-md text-primary hover:underline whitespace-nowrap"
                >
                  Manage skills on profile
                </Link>
              </div>
            ) : (
              <section
                aria-label="Employee skills"
                className="border-t border-outline-variant pt-gutter-md flex flex-col gap-gutter-md"
              >
                <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
                  <div>
                    <h3 className="font-headline text-headline-md text-on-surface">Skills</h3>
                    <p className="font-body text-body-sm text-on-surface-variant">
                      Optional. Add skills and years of experience while creating this employee.
                    </p>
                  </div>
                  <Button type="button" variant="secondary" onClick={handleAddSkillRow}>
                    <Plus className="w-4 h-4" />
                    Add skill
                  </Button>
                </div>

                {skillRows.length === 0 ? (
                  <p className="font-body text-body-sm text-on-surface-variant">
                    No skills added yet. You can add skills now or later on the employee profile.
                  </p>
                ) : (
                  <div className="flex flex-col gap-gutter-sm">
                    {skillRows.map((row) => {
                      const rowErr = skillErrors[row.rowKey] || {};
                      return (
                        <div
                          key={row.rowKey}
                          className="border border-outline-variant rounded p-gutter-md bg-surface flex flex-wrap sm:flex-nowrap items-start gap-gutter-md"
                        >
                          <div className="flex-1 min-w-[200px]">
                            <FormField
                              label="Skill"
                              htmlFor={`emp-skill-${row.rowKey}`}
                              required
                              error={rowErr.skill_id}
                            >
                              <Select
                                id={`emp-skill-${row.rowKey}`}
                                hasError={Boolean(rowErr.skill_id)}
                                value={row.skill_id}
                                onChange={(e) => handleUpdateSkillRow(row.rowKey, 'skill_id', e.target.value)}
                              >
                                <option value="">Select skill...</option>
                                {skillsMaster.map((s) => (
                                  <option key={s.id} value={s.id}>
                                    {s.name}
                                  </option>
                                ))}
                              </Select>
                            </FormField>
                          </div>

                          <div className="w-full sm:w-44">
                            <FormField
                              label="Years of experience"
                              htmlFor={`emp-yoe-${row.rowKey}`}
                              required
                              error={rowErr.year_of_experience}
                            >
                              <Input
                                id={`emp-yoe-${row.rowKey}`}
                                type="number"
                                step="0.5"
                                min="0"
                                max="60"
                                placeholder="e.g. 3.5"
                                hasError={Boolean(rowErr.year_of_experience)}
                                value={row.year_of_experience}
                                onChange={(e) =>
                                  handleUpdateSkillRow(row.rowKey, 'year_of_experience', e.target.value)
                                }
                              />
                            </FormField>
                          </div>

                          <div className="pt-6">
                            <button
                              type="button"
                              aria-label="Remove skill"
                              onClick={() => handleRemoveSkillRow(row.rowKey)}
                              className="p-2 rounded text-on-surface-variant hover:text-error hover:bg-error-container transition-colors"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            )}

            <div className="flex items-center justify-end gap-gutter-sm pt-gutter-xs">
              <Button variant="secondary" onClick={() => navigate('/employees')}>
                Cancel
              </Button>
              <Button type="submit" loading={saving}>
                Save employee
              </Button>
            </div>
          </form>
        )}
      </div>
    </AppLayout>
  );
}
