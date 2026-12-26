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
  { key: 'genders', label: 'Genders', singular: 'Gender' },
  { key: 'states', label: 'States', singular: 'State' },
  { key: 'districts', label: 'Districts', singular: 'District' },
  { key: 'pincodes', label: 'PIN codes', singular: 'PIN code' },
  { key: 'roles', label: 'Roles', singular: 'Role', superAdminOnly: true },
];

export function MastersPage() {
  const { user } = useAuth();
  const visibleTabs = ALL_TABS.filter((t) => !t.superAdminOnly || user?.role_name === 'Super Admin');
  const [activeTab, setActiveTab] = useState<MasterType>('departments');
  const [items, setItems] = useState<MasterItem[]>([]);
  const [departments, setDepartments] = useState<MasterItem[]>([]);
  const [states, setStates] = useState<MasterItem[]>([]);
  const [districts, setDistricts] = useState<MasterItem[]>([]);
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [showForm, setShowForm] = useState(false);
  const [name, setName] = useState('');
  const [departmentId, setDepartmentId] = useState('');
  const [stateId, setStateId] = useState('');
  const [districtId, setDistrictId] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<MasterItem | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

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
        is_active: 'true',
      });
      setItems(data);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [activeTab, debouncedSearch]);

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
    if (activeTab === 'districts' || activeTab === 'pincodes') {
      mastersApi
        .list('states', { is_active: 'true' })
        .then(setStates)
        .catch(() => {});
    }
  }, [activeTab, loadDepartments]);

  useEffect(() => {
    if (activeTab === 'pincodes' && stateId) {
      mastersApi
        .list('districts', { is_active: 'true', state_id: stateId })
        .then(setDistricts)
        .catch(() => setDistricts([]));
    } else if (!stateId) {
      setDistricts([]);
    }
  }, [activeTab, stateId]);

  function openCreateForm() {
    setName('');
    setDepartmentId('');
    setStateId('');
    setDistrictId('');
    setFieldErrors({});
    setFormError(null);
    setShowForm(true);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);
    const errs: Record<string, string> = {};
    if (!name.trim()) errs.name = `${tabMeta.singular} name is required.`;
    if (activeTab === 'pincodes' && !/^\d{6}$/.test(name.trim())) {
      errs.name = 'PIN code must be exactly 6 digits.';
    }
    if (activeTab === 'units' && !departmentId) errs.departmentId = 'Parent department is required.';
    if ((activeTab === 'districts' || activeTab === 'pincodes') && !stateId) {
      errs.stateId = 'State is required.';
    }
    if (activeTab === 'pincodes' && !districtId) {
      errs.districtId = 'District is required.';
    }
    setFieldErrors(errs);
    if (Object.keys(errs).length > 0) return;

    setSaving(true);
    try {
      const payload =
        activeTab === 'units'
          ? { name: name.trim(), department_id: Number(departmentId) }
          : activeTab === 'districts'
            ? { name: name.trim(), state_id: Number(stateId) }
            : activeTab === 'pincodes'
              ? { name: name.trim(), state_id: Number(stateId), district_id: Number(districtId) }
              : { name: name.trim() };

      await mastersApi.create(activeTab, payload);
      setShowForm(false);
      await loadItems();
    } catch (err) {
      setFormError(extractErrorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  async function handleConfirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      const deletedId = deleteTarget.id;
      await mastersApi.toggleStatus(activeTab, deletedId, false);
      setItems((prev) => prev.filter((item) => item.id !== deletedId));
      setDeleteTarget(null);
    } catch (err) {
      setDeleteError(extractErrorMessage(err));
    } finally {
      setDeleting(false);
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
    ...(activeTab === 'districts'
      ? [
          {
            key: 'state',
            header: 'State',
            render: (r: MasterItem) => (
              <span className="text-on-surface-variant">{r.state_name || '—'}</span>
            ),
          },
        ]
      : []),
    ...(activeTab === 'pincodes'
      ? [
          {
            key: 'district',
            header: 'District',
            render: (r: MasterItem) => (
              <span className="text-on-surface-variant">{r.district_name || '—'}</span>
            ),
          },
          {
            key: 'state',
            header: 'State',
            render: (r: MasterItem) => (
              <span className="text-on-surface-variant">{r.state_name || '—'}</span>
            ),
          },
        ]
      : []),
    ...(canManageCurrentTab
      ? [
          {
            key: 'delete',
            header: '',
            align: 'right' as const,
            nowrap: true,
            render: (r: MasterItem) => (
              <button
                type="button"
                onClick={() => {
                  setDeleteTarget(r);
                  setDeleteError(null);
                }}
                className="font-label text-label-md text-error hover:underline"
              >
                Delete
              </button>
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
            Add {tabMeta.singular.toLowerCase()}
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

          {activeTab === 'districts' || activeTab === 'pincodes' ? (
            <FormField label="State" htmlFor="master-state" required error={fieldErrors.stateId}>
              <Select
                id="master-state"
                hasError={Boolean(fieldErrors.stateId)}
                value={stateId}
                onChange={(e) => {
                  setStateId(e.target.value);
                  setDistrictId('');
                }}
              >
                <option value="">Select state...</option>
                {states.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </Select>
            </FormField>
          ) : null}

          {activeTab === 'pincodes' ? (
            <FormField label="District" htmlFor="master-district" required error={fieldErrors.districtId}>
              <Select
                id="master-district"
                hasError={Boolean(fieldErrors.districtId)}
                disabled={!stateId}
                value={districtId}
                onChange={(e) => setDistrictId(e.target.value)}
              >
                <option value="">{stateId ? 'Select district...' : 'Select state first'}</option>
                {districts.map((d) => (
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
                <option value="Project Incharge">Project Incharge</option>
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
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title={`Delete ${tabMeta.singular.toLowerCase()}`}
        description={
          deleteTarget
            ? `Delete "${deleteTarget.name}"? It will be removed from active lists and dropdowns, while existing history is kept.`
            : undefined
        }
        confirmLabel="Delete"
        variant="destructive"
        loading={deleting}
        error={deleteError}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </AppLayout>
  );
}
