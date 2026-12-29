import { useCallback, useEffect, useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { extractErrorMessage } from '../../api/client';
import { employeesApi } from '../../api/employees.api';
import { mastersApi } from '../../api/masters.api';
import { usersApi } from '../../api/users.api';
import { FormError } from '../../components/form/FormError';
import { FormField } from '../../components/form/FormField';
import { Button } from '../../components/ui/Button';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { DatePicker } from '../../components/ui/DatePicker';
import { Input } from '../../components/ui/Input';
import { Select } from '../../components/ui/Select';
import { ProfilePageSkeleton } from '../../components/ui/Skeleton';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { useAuth } from '../../hooks/useAuth';
import { AppLayout } from '../../layouts/AppLayout';
import { EmployeeDetail, MasterItem } from '../../types';
import { formatDisplayDate } from '../../utils/formatDate';
import { goBack } from '../../utils/navigation';
import { formatRoleLabel } from '../../utils/roles';
import {
  AllocationActionTarget,
  DeallocateDialog,
  ReallocateDialog,
} from '../allocations/AllocationActionDialogs';
import { SkillsTab } from './SkillsTab';

export function EmployeeProfilePage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const employeeId = Number(id);
  const canCreatePiLogin = user?.role_name === 'HR Manager' || user?.role_name === 'Super Admin';
  const isHR = user?.role_name === 'HR Manager';

  const [profile, setProfile] = useState<EmployeeDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [skillsMaster, setSkillsMaster] = useState<MasterItem[]>([]);

  const [piLoginOpen, setPiLoginOpen] = useState(false);
  const [piUsername, setPiUsername] = useState('');
  const [piPassword, setPiPassword] = useState('');
  const [piLoginError, setPiLoginError] = useState<string | null>(null);
  const [piLoginSaving, setPiLoginSaving] = useState(false);

  const [exitOpen, setExitOpen] = useState(false);
  const [exitStatus, setExitStatus] = useState<'RESIGNED' | 'TERMINATED'>('RESIGNED');
  const [exitDate, setExitDate] = useState('');
  const [exitError, setExitError] = useState<string | null>(null);
  const [exitSaving, setExitSaving] = useState(false);
  const [deallocateTarget, setDeallocateTarget] = useState<AllocationActionTarget | null>(null);
  const [reallocateTarget, setReallocateTarget] = useState<AllocationActionTarget | null>(null);
  const [allocationNotice, setAllocationNotice] = useState<{
    message: string;
    projectId?: number;
    projectName?: string;
  } | null>(null);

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
        <ProfilePageSkeleton />
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-gutter-md">
            <div className="flex flex-col gap-1">
              <button
                type="button"
                onClick={() => goBack(navigate, isHR ? '/employees' : '/projects')}
                className="inline-flex items-center gap-1.5 font-label text-label-md text-on-surface-variant hover:text-on-surface w-fit"
              >
                <ArrowLeft className="w-4 h-4" />
                Back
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

            {isHR ? (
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
            ) : null}
          </div>

          <section className="bg-surface-container-lowest border border-outline-variant rounded p-gutter-lg grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-gutter-md">
            <div>
              <p className="font-label text-label-sm text-on-surface-variant">Employee code</p>
              <p className="font-body text-body-md text-on-surface tabular-nums mt-0.5">{profile.employee_code}</p>
            </div>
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
                <div className="flex flex-wrap items-center gap-gutter-sm mt-0.5">
                  <span className="font-body text-body-md text-on-surface-variant">No login account</span>
                  {canCreatePiLogin && profile.is_active && profile.employee_activity_status === 'ACTIVE' ? (
                    <button
                      type="button"
                      onClick={() => {
                        setPiUsername(
                          profile.employee_email
                            ? profile.employee_email.split('@')[0].replace(/[^a-zA-Z0-9._-]/g, '')
                            : profile.employee_code.toLowerCase(),
                        );
                        setPiPassword('');
                        setPiLoginError(null);
                        setPiLoginOpen(true);
                      }}
                      className="font-label text-label-sm text-primary hover:underline"
                    >
                      Create PI login
                    </button>
                  ) : null}
                </div>
              )}
            </div>
            <div>
              <p className="font-label text-label-sm text-on-surface-variant">Unit</p>
              <p className="font-body text-body-md text-on-surface mt-0.5">
                {profile.unit.unit_name}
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
                {formatDisplayDate(profile.employee_joining_date)}
              </p>
            </div>
            <div>
              <p className="font-label text-label-sm text-on-surface-variant">Contract end date</p>
              <p className="font-body text-body-md text-on-surface tabular-nums mt-0.5">
                {profile.contract_end_date ? formatDisplayDate(profile.contract_end_date) : 'Open-ended / —'}
              </p>
            </div>
            <div>
              <p className="font-label text-label-sm text-on-surface-variant">Education</p>
              <p className="font-body text-body-md text-on-surface mt-0.5">
                {profile.education?.education_name.trim().toLowerCase() === 'other' &&
                profile.employee_higher_education
                  ? profile.employee_higher_education
                  : profile.education
                    ? `${profile.education.education_name}${
                        profile.education_specialization ? ` (${profile.education_specialization})` : ''
                      }`
                    : profile.employee_higher_education || '—'}
              </p>
              {(profile.additionalEducations ?? []).map((q) => {
                const label =
                  q.education?.education_name.trim().toLowerCase() === 'other' && q.custom_name
                    ? q.custom_name
                    : q.education?.education_name || q.custom_name || '';
                if (!label) return null;
                return (
                  <p key={q.employee_education_id} className="font-body text-body-sm text-on-surface-variant mt-0.5">
                    {label}
                    {q.specialization ? ` (${q.specialization})` : ''}
                  </p>
                );
              })}
            </div>
            <div>
              <p className="font-label text-label-sm text-on-surface-variant">Telephone</p>
              <p className="font-body text-body-md text-on-surface tabular-nums mt-0.5">
                {profile.employee_telephone || '—'}
              </p>
            </div>
            <div>
              <p className="font-label text-label-sm text-on-surface-variant">Gender</p>
              <p className="font-body text-body-md text-on-surface mt-0.5">
                {profile.gender?.gender_name || '—'}
              </p>
            </div>
            <div className="sm:col-span-2 lg:col-span-3">
              <p className="font-label text-label-sm text-on-surface-variant">Address</p>
              {profile.address_line_1 ||
              profile.address_line_2 ||
              profile.district ||
              profile.state ||
              profile.pincode ? (
                <p className="font-body text-body-md text-on-surface whitespace-pre-line mt-0.5">
                  {[profile.address_line_1, profile.address_line_2].filter(Boolean).join(', ')}
                  {(profile.address_line_1 || profile.address_line_2) &&
                  (profile.district || profile.state || profile.pincode)
                    ? '\n'
                    : ''}
                  {[profile.district?.district_name, profile.state?.state_name].filter(Boolean).join(', ')}
                  {profile.pincode ? ` - ${profile.pincode.pincode}` : ''}
                </p>
              ) : (
                <p className="font-body text-body-md text-on-surface whitespace-pre-line mt-0.5">
                  {profile.employee_address || '—'}
                </p>
              )}
            </div>
            <div>
              <p className="font-label text-label-sm text-on-surface-variant">Exit date</p>
              <p className="font-body text-body-md text-on-surface tabular-nums mt-0.5">
                {profile.exit_date ? formatDisplayDate(profile.exit_date) : '—'}
              </p>
            </div>
          </section>

          <section className="bg-surface-container-lowest border border-outline-variant rounded p-gutter-lg">
            <div className="mb-gutter-md">
              <h3 className="font-headline text-headline-md text-on-surface">Guardian details</h3>
              <p className="font-body text-body-sm text-on-surface-variant">
                The employee&apos;s guardian and their relationship to the employee.
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-gutter-md">
              <div>
                <p className="font-label text-label-sm text-on-surface-variant">Guardian name</p>
                <p className="font-body text-body-md text-on-surface mt-0.5">
                  {profile.guardian_name || '—'}
                </p>
              </div>
              <div>
                <p className="font-label text-label-sm text-on-surface-variant">Relationship to employee</p>
                <p className="font-body text-body-md text-on-surface mt-0.5">
                  {profile.guardian_relationship || '—'}
                </p>
              </div>
              <div>
                <p className="font-label text-label-sm text-on-surface-variant">Emergency contact number</p>
                <p className="font-body text-body-md text-on-surface tabular-nums mt-0.5">
                  {profile.emergency_contact_number || '—'}
                </p>
              </div>
            </div>
          </section>

          {canCreatePiLogin ? (
            <section className="bg-surface-container-lowest border border-outline-variant rounded p-gutter-lg">
              <div className="mb-gutter-md">
                <h3 className="font-headline text-headline-md text-on-surface">Identity proof</h3>
                <p className="font-body text-body-sm text-on-surface-variant">
                  Government-issued identity details (visible to HR Manager and Super Admin only).
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
                <div>
                  <p className="font-label text-label-sm text-on-surface-variant">Aadhaar number</p>
                  <p className="font-body text-body-md text-on-surface tabular-nums mt-0.5">
                    {profile.aadhaar_number
                      ? profile.aadhaar_number.replace(/(\d{4})(\d{4})(\d{4})/, '$1 $2 $3')
                      : '—'}
                  </p>
                </div>
                <div>
                  <p className="font-label text-label-sm text-on-surface-variant">PAN number</p>
                  <p className="font-body text-body-md text-on-surface tabular-nums mt-0.5">
                    {profile.pan_number || '—'}
                  </p>
                </div>
              </div>
            </section>
          ) : null}

          <SkillsTab
            employeeId={profile.employee_id}
            skills={profile.skills}
            skillsMaster={skillsMaster}
            onUpdated={loadProfile}
            readOnly={!isHR}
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
            {allocationNotice ? (
              <div className="px-gutter-lg py-gutter-sm border-b border-outline-variant bg-status-success text-on-status-success font-body text-body-sm flex flex-wrap items-center justify-between gap-2">
                <span>
                  {allocationNotice.message}{' '}
                  {allocationNotice.projectId && allocationNotice.projectName ? (
                    <Link
                      to={`/projects/${allocationNotice.projectId}?tab=allocations`}
                      className="font-label underline"
                    >
                      Open {allocationNotice.projectName}
                    </Link>
                  ) : null}
                </span>
                <button
                  type="button"
                  onClick={() => setAllocationNotice(null)}
                  className="font-label text-label-sm underline"
                >
                  Dismiss
                </button>
              </div>
            ) : null}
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
                      {isHR ? (
                        <th className="px-gutter-md py-gutter-sm font-label text-label-md text-on-surface-variant text-right">Actions</th>
                      ) : null}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-outline-variant font-body text-body-sm">
                    {profile.allocations.map((a) => {
                      const target: AllocationActionTarget = {
                        allocation_id: a.allocation_id,
                        employee_id: profile.employee_id,
                        employee_name: profile.employee_name,
                        employee_code: profile.employee_code,
                        contract_end_date: profile.contract_end_date,
                        project_id: a.project_id,
                        project_name: a.project.project_name,
                        project_role: a.project_role,
                        remuneration: a.remuneration ?? null,
                        allocation_start_date: a.allocation_start_date,
                        allocation_end_date: a.allocation_end_date,
                      };
                      return (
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
                            {formatDisplayDate(a.allocation_start_date)}
                            {a.allocation_end_date ? ` → ${formatDisplayDate(a.allocation_end_date)}` : ' → Open'}
                          </td>
                          <td className="px-gutter-md py-gutter-sm whitespace-nowrap">
                            <StatusBadge status={a.project.activity_status} />
                          </td>
                          {isHR ? (
                            <td className="px-gutter-md py-gutter-sm text-right whitespace-nowrap">
                              <div className="inline-flex items-center gap-gutter-md">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setAllocationNotice(null);
                                    setReallocateTarget(target);
                                  }}
                                  className="font-label text-label-md text-primary hover:underline"
                                >
                                  Reallocate
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setAllocationNotice(null);
                                    setDeallocateTarget(target);
                                  }}
                                  className="font-label text-label-md text-error hover:underline"
                                >
                                  Deallocate
                                </button>
                              </div>
                            </td>
                          ) : null}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}

      <DeallocateDialog
        target={deallocateTarget}
        onSuccess={async (released) => {
          setDeallocateTarget(null);
          setAllocationNotice({
            message: `Deallocated ${released.employee.employee_name} from ${released.project.project_name}.`,
          });
          await loadProfile();
        }}
        onCancel={() => setDeallocateTarget(null)}
      />

      <ReallocateDialog
        target={reallocateTarget}
        onSuccess={async ({ released, created }) => {
          setReallocateTarget(null);
          setAllocationNotice({
            message: `Reallocated ${released.employee.employee_name} from ${released.project.project_name} to ${created.project.project_name}.`,
            projectId: created.project_id,
            projectName: created.project.project_name,
          });
          await loadProfile();
        }}
        onCancel={() => setReallocateTarget(null)}
      />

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

      <ConfirmDialog
        open={piLoginOpen}
        title="Create Project Incharge login"
        description={
          profile
            ? `Create login credentials for ${profile.employee_name} (${profile.employee_code}) with the Project Incharge role. They will be required to change this temporary password on first login.`
            : undefined
        }
        confirmLabel="Create PI login"
        loading={piLoginSaving}
        error={piLoginError}
        onConfirm={async () => {
          setPiLoginError(null);
          if (piUsername.trim().length < 3) {
            setPiLoginError('Username must be at least 3 characters.');
            return;
          }
          if (piPassword.length < 8) {
            setPiLoginError('Temporary password must be at least 8 characters.');
            return;
          }
          setPiLoginSaving(true);
          try {
            await usersApi.createProjectIncharge({
              employee_id: employeeId,
              username: piUsername.trim(),
              password: piPassword,
            });
            setPiLoginOpen(false);
            await loadProfile();
          } catch (err) {
            setPiLoginError(extractErrorMessage(err));
          } finally {
            setPiLoginSaving(false);
          }
        }}
        onCancel={() => setPiLoginOpen(false)}
      >
        <div className="flex flex-col gap-gutter-md">
          <FormField label="Username" htmlFor="pi-login-username" required>
            <Input
              id="pi-login-username"
              type="text"
              placeholder="e.g. rohit.negi"
              value={piUsername}
              onChange={(e) => setPiUsername(e.target.value)}
            />
          </FormField>

          <FormField
            label="Temporary password"
            htmlFor="pi-login-password"
            required
            hint="Minimum 8 characters. Must be changed on first login."
          >
            <Input
              id="pi-login-password"
              type="password"
              placeholder="Enter temporary password"
              value={piPassword}
              onChange={(e) => setPiPassword(e.target.value)}
            />
          </FormField>
        </div>
      </ConfirmDialog>
    </AppLayout>
  );
}
