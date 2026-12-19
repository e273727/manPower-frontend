import { useCallback, useEffect, useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { extractErrorMessage } from '../../api/client';
import { employeesApi } from '../../api/employees.api';
import { mastersApi } from '../../api/masters.api';
import { FormError } from '../../components/form/FormError';
import { FormField } from '../../components/form/FormField';
import { Button } from '../../components/ui/Button';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { DatePicker } from '../../components/ui/DatePicker';
import { Select } from '../../components/ui/Select';
import { Spinner } from '../../components/ui/Spinner';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { AppLayout } from '../../layouts/AppLayout';
import { EmployeeDetail, MasterItem } from '../../types';
import { toDateInput } from '../../utils/formatDate';
import { formatRoleLabel } from '../../utils/roles';
import { ContractExtensionTab } from './ContractExtensionTab';
import { SkillsTab } from './SkillsTab';

export function EmployeeProfilePage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const employeeId = Number(id);

  const [profile, setProfile] = useState<EmployeeDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [skillsMaster, setSkillsMaster] = useState<MasterItem[]>([]);

  const [exitOpen, setExitOpen] = useState(false);
  const [exitStatus, setExitStatus] = useState<'RESIGNED' | 'TERMINATED'>('RESIGNED');
  const [exitDate, setExitDate] = useState('');
  const [exitError, setExitError] = useState<string | null>(null);
  const [exitSaving, setExitSaving] = useState(false);

  const loadProfile = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await employeesApi.getById(employeeId);
      setProfile(data);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [employeeId]);

  useEffect(() => {
    void loadProfile();
  }, [loadProfile]);

  useEffect(() => {
    mastersApi
      .list('skills', { is_active: 'true' })
      .then(setSkillsMaster)
      .catch(() => {});
  }, []);

  async function handleConfirmExit() {
    if (!profile) return;
    if (!exitDate) {
      setExitError('Exit date is required.');
      return;
    }
    setExitSaving(true);
    setExitError(null);
    try {
      await employeesApi.processExit(profile.employee_id, {
        employee_activity_status: exitStatus,
        exit_date: exitDate,
      });
      setExitOpen(false);
      await loadProfile();
    } catch (err) {
      setExitError(extractErrorMessage(err));
    } finally {
      setExitSaving(false);
    }
  }

  return (
    <AppLayout title="Employee profile">
      <FormError message={error} />

      {loading || !profile ? (
        <div className="bg-surface-container-lowest border border-outline-variant rounded">
          <Spinner label="Loading employee profile..." />
        </div>
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-gutter-md">
            <div className="flex flex-col gap-1">
              <button
                type="button"
                onClick={() => navigate('/employees')}
                className="inline-flex items-center gap-1.5 font-label text-label-md text-on-surface-variant hover:text-on-surface w-fit"
              >
                <ArrowLeft className="w-4 h-4" />
                All employees
              </button>
              <div className="flex items-center gap-gutter-sm pt-1">
                <h2 className="font-headline text-headline-lg text-on-surface">{profile.employee_name}</h2>
                <StatusBadge status={profile.employee_activity_status} />
              </div>
              <p className="font-body text-body-sm text-on-surface-variant tabular-nums">
                {profile.employee_code}
                {profile.employee_email ? ` · ${profile.employee_email}` : ''}
              </p>
            </div>

            <div className="flex items-center gap-gutter-sm">
              <Button variant="secondary" onClick={() => navigate(`/employees/${profile.employee_id}/edit`)}>
                Edit details
              </Button>
              {profile.employee_activity_status === 'ACTIVE' ? (
                <Button
                  variant="destructive"
                  onClick={() => {
                    setExitStatus('RESIGNED');
                    setExitDate('');
                    setExitError(null);
                    setExitOpen(true);
                  }}
                >
                  Process exit
                </Button>
              ) : null}
            </div>
          </div>

          <section className="bg-surface-container-lowest border border-outline-variant rounded p-gutter-lg grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-gutter-md">
            <div>
              <p className="font-label text-label-sm text-on-surface-variant">Designation</p>
              <p className="font-body text-body-md text-on-surface mt-0.5">{profile.designation.designation_name}</p>
            </div>
            <div>
              <p className="font-label text-label-sm text-on-surface-variant">System role</p>
              {profile.userAccount ? (
                <p className="font-body text-body-md text-on-surface mt-0.5">
                  {formatRoleLabel(profile.userAccount.role.role_name)}{' '}
                  <span className="text-body-sm text-on-surface-variant">
                    ({profile.userAccount.username}
                    {!profile.userAccount.is_active ? ' · Disabled' : ''})
                  </span>
                </p>
              ) : (
                <p className="font-body text-body-md text-on-surface-variant mt-0.5">No login account</p>
              )}
            </div>
            <div>
              <p className="font-label text-label-sm text-on-surface-variant">Department &amp; Unit</p>
              <p className="font-body text-body-md text-on-surface mt-0.5">
                {profile.unit.department.department_name} · {profile.unit.unit_name}
              </p>
            </div>
            <div>
              <p className="font-label text-label-sm text-on-surface-variant">Job posting location</p>
              <p className="font-body text-body-md text-on-surface mt-0.5">
                {profile.job_posting_location || '—'}
              </p>
            </div>
            <div>
              <p className="font-label text-label-sm text-on-surface-variant">Joining date</p>
              <p className="font-body text-body-md text-on-surface tabular-nums mt-0.5">
                {toDateInput(profile.employee_joining_date)}
              </p>
            </div>
            <div>
              <p className="font-label text-label-sm text-on-surface-variant">Contract end date</p>
              <p className="font-body text-body-md text-on-surface tabular-nums mt-0.5">
                {profile.contract_end_date ? toDateInput(profile.contract_end_date) : 'Open-ended / —'}
              </p>
            </div>
            <div>
              <p className="font-label text-label-sm text-on-surface-variant">Education</p>
              <p className="font-body text-body-md text-on-surface mt-0.5">
                {profile.education
                  ? `${profile.education.education_name}${
                      profile.education_specialization ? ` (${profile.education_specialization})` : ''
                    }`
                  : profile.employee_higher_education || '—'}
              </p>
            </div>
            <div>
              <p className="font-label text-label-sm text-on-surface-variant">Telephone</p>
              <p className="font-body text-body-md text-on-surface tabular-nums mt-0.5">
                {profile.employee_telephone || '—'}
              </p>
            </div>
            <div>
              <p className="font-label text-label-sm text-on-surface-variant">Guardian&apos;s name</p>
              <p className="font-body text-body-md text-on-surface mt-0.5">
                {profile.guardian_name || '—'}
              </p>
            </div>
            <div>
              <p className="font-label text-label-sm text-on-surface-variant">Staff category</p>
              <p className="font-body text-body-md text-on-surface mt-0.5">
                {profile.employment_type ? profile.employment_type.replace(/_/g, ' ') : 'PROJECT STAFF'}
              </p>
            </div>
            <div>
              <p className="font-label text-label-sm text-on-surface-variant">Exit date</p>
              <p className="font-body text-body-md text-on-surface tabular-nums mt-0.5">
                {profile.exit_date ? toDateInput(profile.exit_date) : '—'}
              </p>
            </div>
          </section>

          <SkillsTab
            employeeId={profile.employee_id}
            skills={profile.skills}
            skillsMaster={skillsMaster}
            onUpdated={loadProfile}
          />

          {profile.managedProjects.length > 0 ? (
            <section className="bg-surface-container-lowest border border-outline-variant rounded overflow-hidden">
              <div className="px-gutter-lg py-gutter-md border-b border-outline-variant flex items-center justify-between gap-gutter-md">
                <div>
                  <h3 className="font-headline text-headline-md text-on-surface tabular-nums">
                    Projects as Project Incharge ({profile.managedProjects.length})
                  </h3>
                  <p className="font-body text-body-sm text-on-surface-variant">
                    Projects overseen by this employee as Project Incharge.
                  </p>
                </div>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-surface-container-low border-b border-outline-variant">
                      <th className="px-gutter-md py-gutter-sm font-label text-label-md text-on-surface-variant">Project</th>
                      <th className="px-gutter-md py-gutter-sm font-label text-label-md text-on-surface-variant">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-outline-variant font-body text-body-sm">
                    {profile.managedProjects.map((mp) => (
                      <tr key={mp.project_id}>
                        <td className="px-gutter-md py-gutter-sm">
                          <Link
                            to={`/projects/${mp.project_id}`}
                            className="font-label text-label-md text-primary hover:underline"
                          >
                            {mp.project_name}
                          </Link>
                        </td>
                        <td className="px-gutter-md py-gutter-sm whitespace-nowrap">
                          <StatusBadge status={mp.activity_status} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          ) : null}

          <section className="bg-surface-container-lowest border border-outline-variant rounded overflow-hidden">
            <div className="px-gutter-lg py-gutter-md border-b border-outline-variant flex items-center justify-between gap-gutter-md">
              <div>
                <h3 className="font-headline text-headline-md text-on-surface tabular-nums">
                  Current projects ({profile.allocations.length})
                </h3>
                <p className="font-body text-body-sm text-on-surface-variant">
                  Active project allocations (informational).
                </p>
              </div>
            </div>
            {profile.allocations.length === 0 ? (
              <p className="p-gutter-lg font-body text-body-md text-on-surface-variant">
                Not currently allocated to any projects.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-surface-container-low border-b border-outline-variant">
                      <th className="px-gutter-md py-gutter-sm font-label text-label-md text-on-surface-variant">Project</th>
                      <th className="px-gutter-md py-gutter-sm font-label text-label-md text-on-surface-variant">Project role</th>
                      <th className="px-gutter-md py-gutter-sm font-label text-label-md text-on-surface-variant">Dates</th>
                      <th className="px-gutter-md py-gutter-sm font-label text-label-md text-on-surface-variant">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-outline-variant font-body text-body-sm">
                    {profile.allocations.map((a) => (
                      <tr key={a.allocation_id}>
                        <td className="px-gutter-md py-gutter-sm">
                          <Link
                            to={`/projects/${a.project_id}`}
                            className="font-label text-label-md text-primary hover:underline"
                          >
                            {a.project.project_name}
                          </Link>
                        </td>
                        <td className="px-gutter-md py-gutter-sm text-on-surface">{a.project_role}</td>
                        <td className="px-gutter-md py-gutter-sm tabular-nums text-on-surface-variant whitespace-nowrap">
                          {toDateInput(a.allocation_start_date)}
                          {a.allocation_end_date ? ` → ${toDateInput(a.allocation_end_date)}` : ' → Open'}
                        </td>
                        <td className="px-gutter-md py-gutter-sm whitespace-nowrap">
                          <StatusBadge status={a.project.activity_status} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <ContractExtensionTab
            employeeId={profile.employee_id}
            joiningDate={profile.employee_joining_date}
            currentContractEndDate={profile.contract_end_date}
            isActiveEmployee={profile.employee_activity_status === 'ACTIVE'}
            history={profile.contractHistory}
            onUpdated={loadProfile}
          />
        </>
      )}

      <ConfirmDialog
        open={exitOpen}
        title="Process employee exit"
        description={
          profile
            ? `Mark ${profile.employee_name} (${profile.employee_code}) as resigned or terminated. Their linked user account will be deactivated.`
            : undefined
        }
        confirmLabel="Confirm exit"
        variant="destructive"
        loading={exitSaving}
        error={exitError}
        onConfirm={handleConfirmExit}
        onCancel={() => setExitOpen(false)}
      >
        <div className="flex flex-col gap-gutter-md">
          <FormField label="Exit status" htmlFor="exit-status" required>
            <Select
              id="exit-status"
              value={exitStatus}
              onChange={(e) => setExitStatus(e.target.value as 'RESIGNED' | 'TERMINATED')}
            >
              <option value="RESIGNED">RESIGNED</option>
              <option value="TERMINATED">TERMINATED</option>
            </Select>
          </FormField>

          <FormField label="Exit date" htmlFor="exit-date" required>
            <DatePicker id="exit-date" value={exitDate} onChange={(e) => setExitDate(e.target.value)} />
          </FormField>
        </div>
      </ConfirmDialog>
    </AppLayout>
  );
}
