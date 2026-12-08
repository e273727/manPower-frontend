import React, { useEffect, useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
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

export function EmployeeFormPage() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();

  const [units, setUnits] = useState<MasterItem[]>([]);
  const [designations, setDesignations] = useState<MasterItem[]>([]);
  const [loading, setLoading] = useState(isEdit);

  const [employeeCode, setEmployeeCode] = useState('');
  const [employeeName, setEmployeeName] = useState('');
  const [employeeEmail, setEmployeeEmail] = useState('');
  const [higherEd, setHigherEd] = useState('');
  const [telephone, setTelephone] = useState('');
  const [dob, setDob] = useState('');
  const [designationId, setDesignationId] = useState('');
  const [unitId, setUnitId] = useState('');
  const [joiningDate, setJoiningDate] = useState('');
  const [activityStatus, setActivityStatus] = useState<EmployeeActivityStatus>('ACTIVE');
  const [exitDate, setExitDate] = useState<string | null>(null);

  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    Promise.all([
      mastersApi.list('units', { is_active: 'true' }),
      mastersApi.list('designations', { is_active: 'true' }),
    ])
      .then(([u, d]) => {
        setUnits(u);
        setDesignations(d);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!id) return;
    setLoading(true);
    employeesApi
      .getById(Number(id))
      .then((emp) => {
        setEmployeeCode(emp.employee_code);
        setEmployeeName(emp.employee_name);
        setEmployeeEmail(emp.employee_email);
        setHigherEd(emp.employee_higher_education || '');
        setTelephone(emp.employee_telephone || '');
        setDob(toDateInput(emp.employee_dob));
        setDesignationId(String(emp.designation_id));
        setUnitId(String(emp.unit_id));
        setJoiningDate(toDateInput(emp.employee_joining_date));
        setActivityStatus(emp.employee_activity_status);
        setExitDate(emp.exit_date ? toDateInput(emp.exit_date) : null);
      })
      .catch((err) => setFormError(extractErrorMessage(err)))
      .finally(() => setLoading(false));
  }, [id]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);

    const errs: Record<string, string> = {};
    if (!employeeCode.trim()) errs.employeeCode = 'Employee code is required.';
    if (!employeeName.trim()) errs.employeeName = 'Full legal name is required.';
    if (!isValidEmail(employeeEmail)) errs.employeeEmail = 'Valid corporate email is required.';
    if (!designationId) errs.designationId = 'Designation is required.';
    if (!unitId) errs.unitId = 'Unit is required.';
    if (!joiningDate) errs.joiningDate = 'Joining date is required.';
    if (dob && joiningDate && dob >= joiningDate) {
      errs.dob = 'Date of birth must be strictly before joining date.';
    }
    setFieldErrors(errs);
    if (Object.keys(errs).length > 0) return;

    setSaving(true);
    try {
      const payload = {
        employee_code: employeeCode.trim(),
        employee_name: employeeName.trim(),
        employee_email: employeeEmail.trim(),
        employee_higher_education: higherEd.trim() || null,
        employee_telephone: telephone.trim() || null,
        employee_dob: dob || null,
        designation_id: Number(designationId),
        unit_id: Number(unitId),
        employee_joining_date: joiningDate,
      };

      if (isEdit && id) {
        await employeesApi.update(Number(id), {
          ...payload,
          employee_activity_status: activityStatus,
          exit_date: exitDate,
        });
        navigate(`/employees/${id}`);
      } else {
        const created = await employeesApi.create(payload);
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
      <div className="flex flex-col gap-gutter-lg max-w-xl">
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

            <FormField label="Full legal name" htmlFor="emp-name" required error={fieldErrors.employeeName}>
              <Input
                id="emp-name"
                type="text"
                hasError={Boolean(fieldErrors.employeeName)}
                value={employeeName}
                onChange={(e) => setEmployeeName(e.target.value)}
              />
            </FormField>

            <FormField label="Corporate email" htmlFor="emp-email" required error={fieldErrors.employeeEmail}>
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

            <FormField label="Date of birth" htmlFor="emp-dob" error={fieldErrors.dob}>
              <DatePicker
                id="emp-dob"
                hasError={Boolean(fieldErrors.dob)}
                value={dob}
                onChange={(e) => setDob(e.target.value)}
              />
            </FormField>

            <FormField label="Highest education" htmlFor="emp-edu">
              <Input
                id="emp-edu"
                type="text"
                placeholder="e.g. B.Tech, MBA"
                value={higherEd}
                onChange={(e) => setHigherEd(e.target.value)}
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
