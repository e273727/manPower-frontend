import React, { useCallback, useEffect, useState } from 'react';
import { Plus } from 'lucide-react';
import { extractErrorMessage } from '../../api/client';
import { mastersApi } from '../../api/masters.api';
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
import { MasterItem, MasterType } from '../../types';
import { formatRoleLabel } from '../../utils/roles';

const ALL_TABS: Array<{ key: MasterType; label: string; singular: string; superAdminOnly?: boolean }> = [
  { key: 'departments', label: 'Departments', singular: 'Department' },
  { key: 'units', label: 'Units', singular: 'Unit' },
  { key: 'designations', label: 'Designations', singular: 'Designation' },
  { key: 'skills', label: 'Skills', singular: 'Skill' },
  { key: 'educations', label: 'Education', singular: 'Education qualification' },
  { key: 'roles', label: 'Roles', singular: 'Role', superAdminOnly: true },
];

export function MastersPage() {
  const { user } = useAuth();
  const visibleTabs = ALL_TABS.filter((t) => !t.superAdminOnly || user?.role_name === 'Super Admin');
  const [activeTab, setActiveTab] = useState<MasterType>('departments');
  const [items, setItems] = useState<MasterItem[]>([]);
  const [departments, setDepartments] = useState<MasterItem[]>([]);
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search);
  const [statusFilter, setStatusFilter] = useState('true');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [showForm, setShowForm] = useState(false);
  const [editingItem, setEditingItem] = useState<MasterItem | null>(null);
  const [name, setName] = useState('');
  const [departmentId, setDepartmentId] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [statusTarget, setStatusTarget] = useState<MasterItem | null>(null);
  const [statusSaving, setStatusSaving] = useState(false);
  const [statusError, setStatusError] = useState<string | null>(null);

  const canManageCurrentTab =
    activeTab === 'roles'
      ? user?.role_name === 'Super Admin'
      : user?.role_name === 'Super Admin' || user?.role_name === 'HR Manager';

  const tabMeta = visibleTabs.find((t) => t.key === activeTab) || visibleTabs[0];

  const loadItems = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await mastersApi.list(activeTab, {
        ...(debouncedSearch.trim() ? { search: debouncedSearch.trim() } : {}),
        ...(statusFilter ? { is_active: statusFilter } : {}),
      });
      setItems(data);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [activeTab, debouncedSearch, statusFilter]);

  const loadDepartments = useCallback(async () => {
    try {
      const data = await mastersApi.list('departments', { is_active: 'true' });
      setDepartments(data);
    } catch {
      // handled gracefully
    }
  }, []);

  useEffect(() => {
    void loadItems();
  }, [loadItems]);

  useEffect(() => {
    if (activeTab === 'units') {
      void loadDepartments();
    }
  }, [activeTab, loadDepartments]);

  function openCreateForm() {
    setEditingItem(null);
    setName('');
    setDepartmentId('');
    setFieldErrors({});
    setFormError(null);
    setShowForm(true);
  }

  function openEditForm(item: MasterItem) {
    setEditingItem(item);
    setName(item.name);
    setDepartmentId(item.department_id ? String(item.department_id) : '');
    setFieldErrors({});
    setFormError(null);
    setShowForm(true);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);
    const errs: Record<string, string> = {};
    if (!name.trim()) errs.name = `${tabMeta.singular} name is required.`;
    if (activeTab === 'units' && !departmentId) errs.departmentId = 'Parent department is required.';
    setFieldErrors(errs);
    if (Object.keys(errs).length > 0) return;

    setSaving(true);
    try {
      const payload =
        activeTab === 'units'
          ? { name: name.trim(), department_id: Number(departmentId) }
          : { name: name.trim() };

      if (editingItem) {
        await mastersApi.update(activeTab, editingItem.id, payload);
      } else {
        await mastersApi.create(activeTab, payload);
      }
      setShowForm(false);
      await loadItems();
    } catch (err) {
      setFormError(extractErrorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  async function handleConfirmStatus() {
    if (!statusTarget) return;
    setStatusSaving(true);
    setStatusError(null);
    try {
      await mastersApi.toggleStatus(activeTab, statusTarget.id, !statusTarget.is_active);
      setStatusTarget(null);
      await loadItems();
    } catch (err) {
      setStatusError(extractErrorMessage(err));
    } finally {
      setStatusSaving(false);
    }
  }

  const columns: DataTableColumn<MasterItem>[] = [
    {
      key: 'name',
      header: `${tabMeta.singular} name`,
      render: (r) => (
        <span className="font-label text-label-md text-on-surface">
          {activeTab === 'roles' ? formatRoleLabel(r.name) : r.name}
        </span>
      ),
    },
    ...(activeTab === 'units'
      ? [
          {
            key: 'department',
            header: 'Department',
            render: (r: MasterItem) => (
              <span className="text-on-surface-variant">{r.department_name || '—'}</span>
            ),
          },
        ]
      : []),
    {
      key: 'status',
      header: 'Visibility',
      nowrap: true,
      render: (r) => <StatusBadge status={r.is_active} />,
    },
    ...(canManageCurrentTab
      ? [
          {
            key: 'actions',
            header: 'Actions',
            align: 'right' as const,
            nowrap: true,
            render: (r: MasterItem) => (
              <div className="inline-flex items-center gap-gutter-md">
                {activeTab !== 'roles' ? (
                  <button
                    type="button"
                    onClick={() => openEditForm(r)}
                    className="font-label text-label-md text-primary hover:underline"
                  >
                    Edit
                  </button>
                ) : null}
                <button
                  type="button"
                  onClick={() => {
                    setStatusTarget(r);
                    setStatusError(null);
                  }}
                  className="font-label text-label-md text-on-surface-variant hover:text-on-surface hover:underline"
                >
                  {r.is_active ? 'Archive' : 'Restore'}
                </button>
              </div>
            ),
          },
        ]
      : []),
  ];

  return (
    <AppLayout title="Masters">
      <div className="flex flex-wrap items-center justify-between gap-gutter-md">
        <div>
          <h2 className="font-headline text-headline-lg text-on-surface">Master tables</h2>
          <p className="font-body text-body-md text-on-surface-variant">
            Manage standardized departments, units, designations, skills, and roles.
          </p>
        </div>
        {canManageCurrentTab ? (
          <Button onClick={openCreateForm}>
            <Plus className="w-4 h-4" />
            Add {tabMeta.singular.toLowerCase()}
          </Button>
        ) : null}
      </div>

      <div className="border-b border-outline-variant flex flex-wrap gap-gutter-sm">
        {visibleTabs.map((tab) => {
          const active = tab.key === activeTab;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => {
                setActiveTab(tab.key);
                setShowForm(false);
                setSearch('');
                setStatusFilter('true');
              }}
              className={`px-gutter-md py-gutter-sm font-label text-label-md border-b-2 transition-colors duration-state-change ${
                active
                  ? 'border-primary text-primary'
                  : 'border-transparent text-on-surface-variant hover:text-on-surface'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {showForm ? (
        <form
          onSubmit={handleSave}
          noValidate
          className="bg-surface-container-lowest border border-outline-variant rounded p-gutter-lg max-w-lg flex flex-col gap-gutter-md"
        >
          <h3 className="font-headline text-headline-md text-on-surface">
            {editingItem ? `Edit ${tabMeta.singular.toLowerCase()}` : `Add ${tabMeta.singular.toLowerCase()}`}
          </h3>

          <FormError message={formError} />

          {activeTab === 'units' ? (
            <FormField label="Department" htmlFor="master-dept" required error={fieldErrors.departmentId}>
              <Select
                id="master-dept"
                hasError={Boolean(fieldErrors.departmentId)}
                value={departmentId}
                onChange={(e) => setDepartmentId(e.target.value)}
              >
                <option value="">Select department...</option>
                {departments.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </Select>
            </FormField>
          ) : null}

          {activeTab === 'roles' ? (
            <FormField label="Role name" htmlFor="master-role-select" required error={fieldErrors.name}>
              <Select
                id="master-role-select"
                hasError={Boolean(fieldErrors.name)}
                value={name}
                onChange={(e) => setName(e.target.value)}
              >
                <option value="">Select allowed role...</option>
                <option value="Super Admin">Super Admin</option>
                <option value="HR Manager">HR Manager</option>
                <option value="Project Manager">Project Incharge</option>
              </Select>
            </FormField>
          ) : (
            <FormField label={`${tabMeta.singular} name`} htmlFor="master-name" required error={fieldErrors.name}>
              <Input
                id="master-name"
                type="text"
                hasError={Boolean(fieldErrors.name)}
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </FormField>
          )}

          <div className="flex items-center justify-end gap-gutter-sm pt-gutter-xs">
            <Button variant="secondary" onClick={() => setShowForm(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={saving}>
              Save {tabMeta.singular.toLowerCase()}
            </Button>
          </div>
        </form>
      ) : null}

      <FormError message={error} />

      <DataTable
        columns={columns}
        data={items}
        rowKey={(r) => r.id}
        loading={loading}
        emptyMessage={`No ${tabMeta.label.toLowerCase()} match the current filters.`}
        searchValue={search}
        searchPlaceholder={`Search ${tabMeta.label.toLowerCase()}...`}
        onSearchChange={setSearch}
        filters={[
          {
            key: 'status',
            label: 'Filter by visibility',
            value: statusFilter,
            onChange: setStatusFilter,
            options: [
              { label: 'Visible only', value: 'true' },
              { label: 'Archived only', value: 'false' },
              { label: 'All', value: '' },
            ],
          },
        ]}
      />

      <ConfirmDialog
        open={Boolean(statusTarget)}
        title={
          statusTarget?.is_active
            ? `Archive ${tabMeta.singular.toLowerCase()}`
            : `Restore ${tabMeta.singular.toLowerCase()}`
        }
        description={
          statusTarget
            ? statusTarget.is_active
              ? `Archive "${statusTarget.name}"? It will be hidden from default lists, but its history is kept.`
              : `Restore "${statusTarget.name}"? It will become visible again in default lists.`
            : undefined
        }
        confirmLabel={statusTarget?.is_active ? 'Archive' : 'Restore'}
        variant={statusTarget?.is_active ? 'destructive' : 'primary'}
        loading={statusSaving}
        error={statusError}
        onConfirm={handleConfirmStatus}
        onCancel={() => setStatusTarget(null)}
      />
    </AppLayout>
  );
}
