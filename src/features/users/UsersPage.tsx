import React, { useCallback, useEffect, useState } from 'react';
import { Plus } from 'lucide-react';
import { extractErrorMessage } from '../../api/client';
import { mastersApi } from '../../api/masters.api';
import { usersApi } from '../../api/users.api';
import { FormError } from '../../components/form/FormError';
import { FormField } from '../../components/form/FormField';
import { DataTable, DataTableColumn } from '../../components/table/DataTable';
import { Button } from '../../components/ui/Button';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { Input } from '../../components/ui/Input';
import { Select } from '../../components/ui/Select';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { useAuth } from '../../hooks/useAuth';
import { useDebounce } from '../../hooks/useDebounce';
import { AppLayout } from '../../layouts/AppLayout';
import { MasterItem, UnlinkedEmployeeOption, UserRecord } from '../../types';
import { formatDisplayDateTime } from '../../utils/formatDate';
import { formatRoleLabel } from '../../utils/roles';

export function UsersPage() {
  const { user: currentUser } = useAuth();
  const [users, setUsers] = useState<UserRecord[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search);
  const [roleFilter, setRoleFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('true');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [roles, setRoles] = useState<MasterItem[]>([]);
  const [unlinkedEmployees, setUnlinkedEmployees] = useState<UnlinkedEmployeeOption[]>([]);

  const [showCreate, setShowCreate] = useState(false);
  const [employeeId, setEmployeeId] = useState('');
  const [roleId, setRoleId] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [roleEditTarget, setRoleEditTarget] = useState<UserRecord | null>(null);
  const [editRoleId, setEditRoleId] = useState('');
  const [roleSaving, setRoleSaving] = useState(false);
  const [roleEditError, setRoleEditError] = useState<string | null>(null);

  const [statusTarget, setStatusTarget] = useState<UserRecord | null>(null);
  const [statusSaving, setStatusSaving] = useState(false);
  const [statusError, setStatusError] = useState<string | null>(null);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await usersApi.list({
        page,
        pageSize: 20,
        ...(debouncedSearch.trim() ? { search: debouncedSearch.trim() } : {}),
        ...(roleFilter ? { role_id: roleFilter } : {}),
        ...(statusFilter ? { is_active: statusFilter } : {}),
      });
      setUsers(res.items);
      setTotal(res.total);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [page, debouncedSearch, roleFilter, statusFilter]);

  const loadReferenceData = useCallback(async () => {
    try {
      const [rolesList, empList] = await Promise.all([
        mastersApi.list('roles', { is_active: 'true' }),
        usersApi.listUnlinkedEmployees(),
      ]);
      setRoles(rolesList);
      setUnlinkedEmployees(empList);
    } catch {
      // handled gracefully
    }
  }, []);

  useEffect(() => {
    void loadUsers();
  }, [loadUsers]);

  useEffect(() => {
    void loadReferenceData();
  }, [loadReferenceData]);

  async function handleCreateSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);
    const errs: Record<string, string> = {};
    if (!employeeId) errs.employeeId = 'Select an employee to link 1-to-1.';
    if (!roleId) errs.roleId = 'Select a role.';
    if (!username.trim() || username.trim().length < 3) {
      errs.username = 'Username must be at least 3 characters.';
    }
    if (!password || password.length < 8) {
      errs.password = 'Password must be at least 8 characters.';
    }
    setFormErrors(errs);
    if (Object.keys(errs).length > 0) return;

    setSaving(true);
    try {
      await usersApi.create({
        employee_id: Number(employeeId),
        role_id: Number(roleId),
        username: username.trim(),
        password,
      });
      setShowCreate(false);
      setEmployeeId('');
      setRoleId('');
      setUsername('');
      setPassword('');
      await Promise.all([loadUsers(), loadReferenceData()]);
    } catch (err) {
      setFormError(extractErrorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  async function handleConfirmRoleChange() {
    if (!roleEditTarget || !editRoleId) return;
    setRoleSaving(true);
    setRoleEditError(null);
    try {
      await usersApi.updateRole(roleEditTarget.user_id, Number(editRoleId));
      setRoleEditTarget(null);
      await loadUsers();
    } catch (err) {
      setRoleEditError(extractErrorMessage(err));
    } finally {
      setRoleSaving(false);
    }
  }

  async function handleConfirmStatusToggle() {
    if (!statusTarget) return;
    const nextIsActive = !statusTarget.is_active || !statusTarget.employee.is_active;
    setStatusSaving(true);
    setStatusError(null);
    try {
      await usersApi.updateStatus(statusTarget.user_id, nextIsActive);
      setStatusTarget(null);
      await loadUsers();
    } catch (err) {
      setStatusError(extractErrorMessage(err));
    } finally {
      setStatusSaving(false);
    }
  }

  const columns: DataTableColumn<UserRecord>[] = [
    {
      key: 'username',
      header: 'Username',
      nowrap: true,
      render: (r) => <span className="font-label text-label-md text-on-surface">{r.username}</span>,
    },
    {
      key: 'employee',
      header: 'Linked employee',
      render: (r) => (
        <div className="flex flex-col">
          <span>{r.employee.employee_name}</span>
          <span className="text-label-sm text-on-surface-variant tabular-nums">
            {r.employee.employee_code} · {r.employee.employee_email}
            {!r.employee.is_active ? ' · Employee archived' : ''}
          </span>
        </div>
      ),
    },
    {
      key: 'role',
      header: 'Role',
      nowrap: true,
      render: (r) => <span className="text-on-surface-variant">{formatRoleLabel(r.role.role_name)}</span>,
    },
    {
      key: 'last_login',
      header: 'Last login',
      nowrap: true,
      render: (r) => <span className="text-on-surface-variant tabular-nums">{formatDisplayDateTime(r.last_login_at)}</span>,
    },
    {
      key: 'status',
      header: 'Visibility',
      nowrap: true,
      render: (r) => <StatusBadge status={r.is_active} />,
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      nowrap: true,
      render: (r) => (
        <div className="inline-flex items-center gap-gutter-md">
          <button
            type="button"
            onClick={() => {
              setRoleEditTarget(r);
              setEditRoleId(String(r.role_id));
              setRoleEditError(null);
            }}
            className="font-label text-label-md text-primary hover:underline"
          >
            Edit role
          </button>
          {r.user_id !== currentUser?.user_id ? (
            <button
              type="button"
              onClick={() => {
                setStatusTarget(r);
                setStatusError(null);
              }}
              className="font-label text-label-md text-on-surface-variant hover:text-on-surface hover:underline"
            >
              {r.is_active && r.employee.is_active ? 'Archive' : 'Restore'}
            </button>
          ) : null}
        </div>
      ),
    },
  ];

  return (
    <AppLayout title="Users">
      <div className="flex flex-wrap items-center justify-between gap-gutter-md">
        <div>
          <h2 className="font-headline text-headline-lg text-on-surface">User accounts</h2>
          <p className="font-body text-body-md text-on-surface-variant">
            Manage RBAC accounts linked 1-to-1 to employee records.
          </p>
        </div>
        <Button onClick={() => setShowCreate((prev) => !prev)}>
          <Plus className="w-4 h-4" />
          {showCreate ? 'Close form' : 'New user'}
        </Button>
      </div>

      {showCreate ? (
        <form
          onSubmit={handleCreateSubmit}
          noValidate
          className="bg-surface-container-lowest border border-outline-variant rounded p-gutter-lg max-w-xl flex flex-col gap-gutter-md"
        >
          <h3 className="font-headline text-headline-md text-on-surface">Create user account</h3>

          <FormError message={formError} />

          <FormField
            label="Employee"
            htmlFor="user-employee"
            required
            error={formErrors.employeeId}
            hint={unlinkedEmployees.length === 0 ? 'All active employees already have user accounts.' : undefined}
          >
            <Select
              id="user-employee"
              hasError={Boolean(formErrors.employeeId)}
              value={employeeId}
              onChange={(e) => setEmployeeId(e.target.value)}
            >
              <option value="">Select active employee...</option>
              {unlinkedEmployees.map((emp) => (
                <option key={emp.employee_id} value={emp.employee_id}>
                  {emp.employee_code} — {emp.employee_name} ({emp.employee_email})
                </option>
              ))}
            </Select>
          </FormField>

          <FormField label="Role" htmlFor="user-role" required error={formErrors.roleId}>
            <Select
              id="user-role"
              hasError={Boolean(formErrors.roleId)}
              value={roleId}
              onChange={(e) => setRoleId(e.target.value)}
            >
              <option value="">Select role...</option>
              {roles.map((r) => (
                <option key={r.id} value={r.id}>
                  {formatRoleLabel(r.name)}
                </option>
              ))}
            </Select>
          </FormField>

          <FormField label="Username" htmlFor="user-username" required error={formErrors.username}>
            <Input
              id="user-username"
              type="text"
              placeholder="e.g. meera.nair"
              hasError={Boolean(formErrors.username)}
              value={username}
              onChange={(e) => setUsername(e.target.value)}
            />
          </FormField>

          <FormField
            label="Initial password"
            htmlFor="user-password"
            required
            hint="Minimum 8 characters. Stored as a bcrypt hash."
            error={formErrors.password}
          >
            <Input
              id="user-password"
              type="password"
              hasError={Boolean(formErrors.password)}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </FormField>

          <div className="flex items-center justify-end gap-gutter-sm pt-gutter-xs">
            <Button variant="secondary" onClick={() => setShowCreate(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={saving}>
              Create user
            </Button>
          </div>
        </form>
      ) : null}

      <FormError message={error} />

      <DataTable
        columns={columns}
        data={users}
        rowKey={(r) => r.user_id}
        loading={loading}
        emptyMessage="No users match the current filters."
        searchValue={search}
        searchPlaceholder="Search by username, employee, or email..."
        onSearchChange={(v) => {
          setSearch(v);
          setPage(1);
        }}
        filters={[
          {
            key: 'role',
            label: 'Filter by role',
            value: roleFilter,
            onChange: (v) => {
              setRoleFilter(v);
              setPage(1);
            },
            options: [
              { label: 'All roles', value: '' },
              ...roles.map((r) => ({ label: formatRoleLabel(r.name), value: String(r.id) })),
            ],
          },
          {
            key: 'status',
            label: 'Filter by visibility',
            value: statusFilter,
            onChange: (v) => {
              setStatusFilter(v);
              setPage(1);
            },
            options: [
              { label: 'Visible only', value: 'true' },
              { label: 'Archived only', value: 'false' },
              { label: 'All', value: '' },
            ],
          },
        ]}
        page={page}
        pageSize={20}
        total={total}
        onPageChange={setPage}
      />

      <ConfirmDialog
        open={Boolean(roleEditTarget)}
        title="Update user role"
        description={
          roleEditTarget
            ? `Assign a new role to ${roleEditTarget.employee.employee_name} (${roleEditTarget.username}).`
            : undefined
        }
        confirmLabel="Save role"
        loading={roleSaving}
        error={roleEditError}
        onConfirm={handleConfirmRoleChange}
        onCancel={() => setRoleEditTarget(null)}
      >
        <FormField label="Role" htmlFor="edit-user-role" required>
          <Select
            id="edit-user-role"
            value={editRoleId}
            onChange={(e) => setEditRoleId(e.target.value)}
          >
            {roles.map((r) => (
              <option key={r.id} value={r.id}>
                {formatRoleLabel(r.name)}
              </option>
            ))}
          </Select>
        </FormField>
      </ConfirmDialog>

      <ConfirmDialog
        open={Boolean(statusTarget)}
        title={statusTarget?.is_active && statusTarget?.employee.is_active ? 'Archive user' : 'Restore user'}
        description={
          statusTarget
            ? statusTarget.is_active && statusTarget.employee.is_active
              ? `Archive "${statusTarget.username}"? It will be hidden from default lists and login access will be disabled, while history is kept.`
              : `Restore "${statusTarget.username}"? It will become visible again in default lists and login access will be re-enabled.`
            : undefined
        }
        confirmLabel={statusTarget?.is_active && statusTarget?.employee.is_active ? 'Archive' : 'Restore'}
        variant={statusTarget?.is_active && statusTarget?.employee.is_active ? 'destructive' : 'primary'}
        loading={statusSaving}
        error={statusError}
        onConfirm={handleConfirmStatusToggle}
        onCancel={() => setStatusTarget(null)}
      />
    </AppLayout>
  );
}
