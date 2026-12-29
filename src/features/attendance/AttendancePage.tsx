import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Download, Plus, RefreshCw } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { attendanceApi } from '../../api/attendance.api';
import { extractErrorMessage } from '../../api/client';
import { projectsApi } from '../../api/projects.api';
import { FormError } from '../../components/form/FormError';
import { FormField } from '../../components/form/FormField';
import { Button } from '../../components/ui/Button';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { Input } from '../../components/ui/Input';
import { Select } from '../../components/ui/Select';
import { AttendanceSheetSkeleton } from '../../components/ui/Skeleton';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { useAuth } from '../../hooks/useAuth';
import { AppLayout } from '../../layouts/AppLayout';
import {
  AttendanceEntryRecord,
  AttendanceSubmissionDetail,
  AttendanceSubmissionSummary,
  ProjectRecord,
} from '../../types';
import { formatDisplayDateTime } from '../../utils/formatDate';

interface EntryDraft {
  days_present: string;
  paid_leave_days: string;
  unpaid_leave_days: string;
}

function defaultMonthValue(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

function buildDraftMap(entries: AttendanceEntryRecord[]): Record<number, EntryDraft> {
  const next: Record<number, EntryDraft> = {};
  for (const entry of entries) {
    next[entry.entry_id] = {
      days_present: String(entry.days_present),
      paid_leave_days: String(entry.paid_leave_days),
      unpaid_leave_days: String(entry.unpaid_leave_days),
    };
  }
  return next;
}

export function AttendancePage() {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();

  const isPM = user?.role_name === 'Project Incharge';
  const isHR = user?.role_name === 'HR Manager';

  const [projects, setProjects] = useState<ProjectRecord[]>([]);
  const [recentSubmissions, setRecentSubmissions] = useState<AttendanceSubmissionSummary[]>([]);

  const [projectId, setProjectId] = useState(searchParams.get('project_id') || '');
  const [month, setMonth] = useState(searchParams.get('month') || defaultMonthValue());
  const [employeeFilter, setEmployeeFilter] = useState('');

  const [submission, setSubmission] = useState<AttendanceSubmissionDetail | null>(null);
  const [drafts, setDrafts] = useState<Record<number, EntryDraft>>({});
  const [rowErrors, setRowErrors] = useState<Record<number, string>>({});

  const [loadingInit, setLoadingInit] = useState(true);
  const [loadingSheet, setLoadingSheet] = useState(false);
  const [saving, setSaving] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const [confirmAction, setConfirmAction] = useState<'submit' | 'verify' | 'delete' | null>(null);
  const [bulkScope, setBulkScope] = useState<'all' | 'verified_only'>('all');
  const [bulkExportLoading, setBulkExportLoading] = useState(false);

  const loadRecentSubmissions = useCallback(async () => {
    try {
      const res = await attendanceApi.listSubmissions({ page: 1, pageSize: 20, is_active: 'true' });
      setRecentSubmissions(res.items);
    } catch {
      // handled gracefully
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    setLoadingInit(true);
    const hasInitialProject = Boolean(searchParams.get('project_id'));
    Promise.all([
      projectsApi.list({ page: 1, pageSize: 100, is_active: 'true' }),
      attendanceApi.listSubmissions({ page: 1, pageSize: 20, is_active: 'true' }),
    ])
      .then(([projRes, subRes]) => {
        if (cancelled) return;
        setProjects(projRes.items);
        setRecentSubmissions(subRes.items);
        if (!hasInitialProject && projRes.items.length > 0) {
          setProjectId(String(projRes.items[0].project_id));
        }
      })
      .catch((err) => {
        if (!cancelled) setError(extractErrorMessage(err));
      })
      .finally(() => {
        if (!cancelled) setLoadingInit(false);
      });

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const applySubmission = useCallback((detail: AttendanceSubmissionDetail | null) => {
    setSubmission(detail);
    setRowErrors({});
    setDrafts(detail ? buildDraftMap(detail.entries) : {});
  }, []);

  const loadSubmissionForSelection = useCallback(async () => {
    if (!projectId || !month) {
      applySubmission(null);
      return;
    }
    setLoadingSheet(true);
    setError(null);
    try {
      const listRes = await attendanceApi.listSubmissions({
        project_id: Number(projectId),
        attendance_month: month,
        is_active: 'true',
        page: 1,
        pageSize: 1,
      });
      if (listRes.items.length === 0) {
        applySubmission(null);
      } else {
        const detail = await attendanceApi.getSubmission(listRes.items[0].submission_id);
        applySubmission(detail);
      }
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoadingSheet(false);
    }
  }, [projectId, month, applySubmission]);

  useEffect(() => {
    if (!loadingInit) {
      void loadSubmissionForSelection();
    }
  }, [loadingInit, loadSubmissionForSelection]);

  function handleProjectOrMonthChange(nextProjectId: string, nextMonth: string) {
    setProjectId(nextProjectId);
    setMonth(nextMonth);
    setEmployeeFilter('');
    setSuccessMsg(null);
    const next = new URLSearchParams(searchParams);
    if (nextProjectId) next.set('project_id', nextProjectId);
    else next.delete('project_id');
    if (nextMonth) next.set('month', nextMonth);
    else next.delete('month');
    setSearchParams(next, { replace: true });
  }

  function updateEntryDraft(
    entry: AttendanceEntryRecord,
    field: keyof EntryDraft,
    value: string,
  ) {
    const entryId = entry.entry_id;
    setSuccessMsg(null);
    setRowErrors((prev) => {
      if (!prev[entryId]) return prev;
      const next = { ...prev };
      delete next[entryId];
      return next;
    });
    setDrafts((prev) => {
      const current = prev[entryId] || {
        days_present: '0',
        paid_leave_days: '0',
        unpaid_leave_days: '0',
      };
      const updated: EntryDraft = {
        ...current,
        [field]: value,
      };
      if (field === 'days_present' || field === 'paid_leave_days') {
        if (updated.days_present === '') {
          updated.unpaid_leave_days = '';
        } else {
          const present = Number(updated.days_present);
          const paid = updated.paid_leave_days === '' ? 0 : Number(updated.paid_leave_days);
          if (!Number.isNaN(present) && present >= 0 && !Number.isNaN(paid) && paid >= 0) {
            const remaining = Math.max(0, Math.round(entry.eligible_days - present - paid));
            updated.unpaid_leave_days = String(remaining);
          }
        }
      }
      return {
        ...prev,
        [entryId]: updated,
      };
    });
  }

  async function handleInitializeDraft() {
    if (!projectId || !month) return;
    setActionLoading(true);
    setError(null);
    setSuccessMsg(null);
    try {
      const created = await attendanceApi.createSubmission({
        project_id: Number(projectId),
        attendance_month: month,
      });
      applySubmission(created);
      await loadRecentSubmissions();
      setSuccessMsg('Draft attendance initialized for this project and month.');
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setActionLoading(false);
    }
  }

  async function handleSyncAllocations() {
    if (!submission) return;
    setActionLoading(true);
    setError(null);
    setSuccessMsg(null);
    try {
      const updated = await attendanceApi.syncDraftEntries(submission.submission_id);
      applySubmission(updated);
      setSuccessMsg('Synced allocated employees for this month.');
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setActionLoading(false);
    }
  }

  function handleFillEligiblePresent() {
    if (!submission) return;
    setError(null);
    let filledCount = 0;
    setDrafts((prev) => {
      const next = { ...prev };
      for (const entry of submission.entries) {
        const cur = next[entry.entry_id] || {
          days_present: String(entry.days_present),
          paid_leave_days: String(entry.paid_leave_days),
          unpaid_leave_days: String(entry.unpaid_leave_days),
        };
        const isUntouched =
          (cur.days_present === '' || Number(cur.days_present) === 0) &&
          (cur.paid_leave_days === '' || Number(cur.paid_leave_days) === 0) &&
          (cur.unpaid_leave_days === '' || Number(cur.unpaid_leave_days) === 0);
        if (isUntouched) {
          next[entry.entry_id] = {
            days_present: String(entry.eligible_days),
            paid_leave_days: '0',
            unpaid_leave_days: '0',
          };
          filledCount += 1;
        }
      }
      return next;
    });
    if (filledCount === 0) {
      setSuccessMsg('All rows already have attendance entered.');
    } else {
      setSuccessMsg(
        `Filled ${filledCount} untouched ${filledCount === 1 ? 'row' : 'rows'} with eligible days as Present. Review any leaves before saving.`,
      );
    }
  }

  async function handleSaveAllAttendance(e?: React.FormEvent): Promise<boolean> {
    if (e) e.preventDefault();
    if (!submission || submission.entries.length === 0) return true;

    setError(null);
    setSuccessMsg(null);

    const nextErrors: Record<number, string> = {};
    const payloadEntries: Array<{
      entry_id: number;
      days_present: number;
      paid_leave_days: number;
      unpaid_leave_days: number;
    }> = [];

    for (const entry of submission.entries) {
      const entryMaxPaidLeave =
        entry.max_paid_leave_days ?? submission.max_paid_leave_days ?? 3;
      const row = drafts[entry.entry_id] || {
        days_present: String(entry.days_present),
        paid_leave_days: String(entry.paid_leave_days),
        unpaid_leave_days: String(entry.unpaid_leave_days),
      };
      const present = Number(row.days_present);
      const paidLeave = row.paid_leave_days === '' ? 0 : Number(row.paid_leave_days);
      const unpaidLeave = Number(row.unpaid_leave_days);

      if (
        row.days_present === '' ||
        Number.isNaN(present) ||
        present < 0 ||
        Number.isNaN(paidLeave) ||
        paidLeave < 0 ||
        row.unpaid_leave_days === '' ||
        Number.isNaN(unpaidLeave) ||
        unpaidLeave < 0
      ) {
        nextErrors[entry.entry_id] = 'Enter valid non-negative numbers for days.';
        continue;
      }

      if (
        !Number.isInteger(present) ||
        !Number.isInteger(paidLeave) ||
        !Number.isInteger(unpaidLeave)
      ) {
        nextErrors[entry.entry_id] = 'Use whole days only (half-days are not allowed).';
        continue;
      }

      if (paidLeave > entryMaxPaidLeave) {
        nextErrors[entry.entry_id] =
          entryMaxPaidLeave < (submission.max_paid_leave_days ?? 3)
            ? `Paid leave cannot exceed ${entryMaxPaidLeave} days (${entry.eligible_days} eligible days).`
            : `Paid leave cannot exceed ${entryMaxPaidLeave} days per month.`;
        continue;
      }

      const totalAccounted = present + paidLeave + unpaidLeave;
      if (totalAccounted > entry.eligible_days) {
        nextErrors[entry.entry_id] =
          `Total (${totalAccounted}) exceeds ${entry.eligible_days} eligible days.`;
        continue;
      }

      payloadEntries.push({
        entry_id: entry.entry_id,
        days_present: present,
        paid_leave_days: paidLeave,
        unpaid_leave_days: unpaidLeave,
      });
    }

    setRowErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      setError('Please fix the highlighted rows before saving.');
      return false;
    }

    setSaving(true);
    try {
      const updated = await attendanceApi.updateEntries(submission.submission_id, payloadEntries);
      applySubmission(updated);
      setSuccessMsg(`Saved attendance for ${payloadEntries.length} employees.`);
      return true;
    } catch (err) {
      setError(extractErrorMessage(err));
      return false;
    } finally {
      setSaving(false);
    }
  }

  async function handleConfirmWorkflow() {
    if (!submission || !confirmAction) return;
    setActionLoading(true);
    setError(null);
    setSuccessMsg(null);
    try {
      if (confirmAction === 'delete') {
        await attendanceApi.deleteDraft(submission.submission_id);
        setSubmission(null);
        setDrafts({});
        setRowErrors({});
        setConfirmAction(null);
        await loadRecentSubmissions();
        setSuccessMsg('Draft attendance deleted.');
        return;
      }

      if (canEditEntries && submission.entries.length > 0) {
        const savedOk = await handleSaveAllAttendance();
        if (!savedOk) {
          setActionLoading(false);
          setConfirmAction(null);
          return;
        }
      }

      const updated =
        confirmAction === 'submit'
          ? await attendanceApi.submit(submission.submission_id)
          : await attendanceApi.verify(submission.submission_id);
      applySubmission(updated);
      setConfirmAction(null);
      await loadRecentSubmissions();
      setSuccessMsg(
        confirmAction === 'submit'
          ? 'Attendance submitted for HR verification.'
          : 'Attendance verified by HR and ready for Finance export.',
      );
    } catch (err) {
      setError(extractErrorMessage(err));
      setConfirmAction(null);
    } finally {
      setActionLoading(false);
    }
  }

  function triggerBlobDownload(blob: Blob, filename: string) {
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }

  async function handleExportFinance(format: 'xlsx' | 'csv' = 'xlsx') {
    if (!submission) return;
    setActionLoading(true);
    setError(null);
    setSuccessMsg(null);
    try {
      const { blob, filename } = await attendanceApi.exportSubmission(
        submission.submission_id,
        format,
      );
      triggerBlobDownload(blob, filename);

      await Promise.all([loadSubmissionForSelection(), loadRecentSubmissions()]);
      setSuccessMsg(`Exported ${filename} for Finance.`);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setActionLoading(false);
    }
  }

  async function handleConsolidatedExport(format: 'xlsx' | 'csv') {
    if (!month) return;
    setBulkExportLoading(true);
    setError(null);
    setSuccessMsg(null);
    try {
      const { blob, filename } = await attendanceApi.exportConsolidated({
        attendance_month: month,
        format,
        scope: bulkScope,
      });
      triggerBlobDownload(blob, filename);
      setSuccessMsg(`Exported consolidated file ${filename}.`);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setBulkExportLoading(false);
    }
  }

  const canEditEntries = Boolean(
    submission &&
      ((isPM && submission.submission_status === 'DRAFT') ||
        (isHR && submission.submission_status === 'SUBMITTED')),
  );

  const visibleEntries = useMemo(() => {
    if (!submission) return [];
    const q = employeeFilter.trim().toLowerCase();
    if (!q) return submission.entries;
    return submission.entries.filter(
      (entry) =>
        entry.employee.employee_name.toLowerCase().includes(q) ||
        entry.employee.employee_code.toLowerCase().includes(q) ||
        entry.project_role.toLowerCase().includes(q),
    );
  }, [submission, employeeFilter]);

  return (
    <AppLayout title="Attendance">
      <div className="flex flex-wrap items-center justify-between gap-gutter-md">
        <div>
          <h2 className="font-headline text-headline-lg text-on-surface">Project attendance</h2>
          <p className="font-body text-body-md text-on-surface-variant">
            Select a project and month to enter or review attendance for all allocated employees in one table.
          </p>
        </div>
      </div>

      <FormError message={error} />
      {successMsg ? (
        <div
          role="status"
          className="bg-status-success text-on-status-success border border-outline-variant rounded px-gutter-md py-gutter-sm font-body text-body-sm"
        >
          {successMsg}
        </div>
      ) : null}

      {/* Step 1: Select Project & Month */}
      <section className="bg-surface-container-lowest border border-outline-variant rounded p-gutter-lg flex flex-col gap-gutter-md">
        <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
          <h3 className="font-headline text-headline-md text-on-surface">1. Select project &amp; month</h3>
          {submission ? <StatusBadge status={submission.submission_status} /> : null}
        </div>

        <div className="flex flex-wrap items-end gap-gutter-md">
          <div className="w-full sm:w-80">
            <FormField label="Project" htmlFor="att-project" required>
              <Select
                id="att-project"
                value={projectId}
                onChange={(e) => handleProjectOrMonthChange(e.target.value, month)}
              >
                <option value="">Select project...</option>
                {projects.map((p) => (
                  <option key={p.project_id} value={p.project_id}>
                    {p.project_code ? `${p.project_code} — ${p.project_name}` : p.project_name}
                  </option>
                ))}
              </Select>
            </FormField>
          </div>

          <div className="w-full sm:w-48">
            <FormField label="Month" htmlFor="att-month" required>
              <Input
                id="att-month"
                type="month"
                value={month}
                onChange={(e) => handleProjectOrMonthChange(projectId, e.target.value)}
              />
            </FormField>
          </div>
        </div>

        {isHR && month ? (
          <div className="border-t border-outline-variant pt-gutter-md flex flex-wrap items-end justify-between gap-gutter-md">
            <div>
              <p className="font-label text-label-md text-on-surface">
                Consolidated export — all projects ({month})
              </p>
              <p className="font-body text-body-sm text-on-surface-variant">
                Download every project&apos;s attendance for {month} in one file (includes project coverage and multi-project employee rollup in Excel).
              </p>
            </div>
            <div className="flex flex-wrap items-end gap-gutter-sm">
              <div className="w-56">
                <FormField label="Included sheets" htmlFor="att-bulk-scope">
                  <Select
                    id="att-bulk-scope"
                    value={bulkScope}
                    onChange={(e) => setBulkScope(e.target.value as 'all' | 'verified_only')}
                  >
                    <option value="all">All initialized sheets</option>
                    <option value="verified_only">Verified &amp; Exported only</option>
                  </Select>
                </FormField>
              </div>
              <Button
                type="button"
                variant="secondary"
                onClick={() => void handleConsolidatedExport('csv')}
                loading={bulkExportLoading}
              >
                <Download className="w-4 h-4" />
                Export All CSV
              </Button>
              <Button
                type="button"
                onClick={() => void handleConsolidatedExport('xlsx')}
                loading={bulkExportLoading}
              >
                <Download className="w-4 h-4" />
                Export All Excel (.xlsx)
              </Button>
            </div>
          </div>
        ) : null}
      </section>

      {loadingInit || loadingSheet ? (
        <AttendanceSheetSkeleton />
      ) : !projectId || !month ? (
        <div className="bg-surface-container-lowest border border-outline-variant rounded p-gutter-lg">
          <p className="font-body text-body-md text-on-surface-variant">
            Select a project and month above to continue.
          </p>
        </div>
      ) : !submission ? (
        <section className="bg-surface-container-lowest border border-outline-variant rounded p-gutter-lg flex flex-wrap items-center justify-between gap-gutter-md">
          <div>
            <h3 className="font-headline text-headline-md text-on-surface">
              No attendance sheet initialized for {month}
            </h3>
            <p className="font-body text-body-sm text-on-surface-variant mt-1">
              {isPM
                ? 'Initialize the draft sheet to load all employees allocated to this project for this month.'
                : 'Awaiting the Project Incharge to initialize and submit the attendance sheet.'}
            </p>
          </div>
          {isPM ? (
            <Button onClick={handleInitializeDraft} loading={actionLoading}>
              <Plus className="w-4 h-4" />
              Initialize draft attendance
            </Button>
          ) : null}
        </section>
      ) : (
        <div className="flex flex-col gap-gutter-lg">
          {/* Step 2: Tabular Attendance Grid for All Allocated Employees */}
          <form
            onSubmit={handleSaveAllAttendance}
            noValidate
            className="bg-surface-container-lowest border border-outline-variant rounded overflow-hidden flex flex-col"
          >
            <div className="px-gutter-lg py-gutter-md border-b border-outline-variant flex flex-wrap items-center justify-between gap-gutter-md">
              <div>
                <div className="flex flex-wrap items-center gap-gutter-sm">
                  <h3 className="font-headline text-headline-md text-on-surface">
                    2. Monthly attendance sheet ({submission.entries.length}{' '}
                    {submission.entries.length === 1 ? 'employee' : 'employees'})
                  </h3>
                  <StatusBadge status={submission.submission_status} />
                </div>
                <p className="font-body text-body-sm text-on-surface-variant tabular-nums">
                  {submission.project.project_code
                    ? `${submission.project.project_code} · `
                    : `${submission.project.project_name} · `}
                  {submission.attendance_month.slice(0, 7)} · {submission.total_days_in_month} total days in month
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-gutter-sm">
                {submission.entries.length > 5 ? (
                  <div className="w-56">
                    <Input
                      type="text"
                      aria-label="Filter employees in table"
                      placeholder="Filter employee..."
                      value={employeeFilter}
                      onChange={(e) => setEmployeeFilter(e.target.value)}
                    />
                  </div>
                ) : null}
                {canEditEntries && submission.entries.length > 0 ? (
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={handleFillEligiblePresent}
                    disabled={saving || actionLoading}
                  >
                    Fill eligible days as Present
                  </Button>
                ) : null}
                {isPM && submission.submission_status === 'DRAFT' ? (
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={handleSyncAllocations}
                    loading={actionLoading}
                  >
                    <RefreshCw className="w-4 h-4" />
                    Sync allocations
                  </Button>
                ) : null}
              </div>
            </div>

            {submission.entries.length === 0 ? (
              <p className="p-gutter-lg font-body text-body-md text-on-surface-variant">
                No employees were allocated to this project during {submission.attendance_month.slice(0, 7)}.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-surface-container-low border-b border-outline-variant">
                      <th className="px-gutter-md py-gutter-sm font-label text-label-md text-on-surface-variant">
                        Employee
                      </th>
                      <th className="px-gutter-md py-gutter-sm font-label text-label-md text-on-surface-variant whitespace-nowrap">
                        Eligible days
                      </th>
                      <th className="px-gutter-md py-gutter-sm font-label text-label-md text-on-surface-variant whitespace-nowrap">
                        Present days
                      </th>
                      <th className="px-gutter-md py-gutter-sm font-label text-label-md text-on-surface-variant whitespace-nowrap">
                        Paid leave days
                        <span className="block text-label-sm font-normal text-on-surface-variant">
                          Up to {submission.max_paid_leave_days ?? 3}/month (prorated)
                        </span>
                      </th>
                      <th className="px-gutter-md py-gutter-sm font-label text-label-md text-on-surface-variant whitespace-nowrap">
                        Unpaid leave days
                      </th>
                      <th className="px-gutter-md py-gutter-sm font-label text-label-md text-on-surface-variant whitespace-nowrap">
                        Total attendance
                        <span className="block text-label-sm font-normal text-on-surface-variant">
                          Present + Paid
                        </span>
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-outline-variant font-body text-body-sm">
                    {visibleEntries.map((entry) => {
                      const fullMaxPaidLeave = submission.max_paid_leave_days ?? 3;
                      const maxPaidLeave = entry.max_paid_leave_days ?? fullMaxPaidLeave;
                      const row = drafts[entry.entry_id] || {
                        days_present: String(entry.days_present),
                        paid_leave_days: String(entry.paid_leave_days),
                        unpaid_leave_days: String(entry.unpaid_leave_days),
                      };
                      const presentNum = Number(row.days_present || 0);
                      const paidNum = Number(row.paid_leave_days || 0);
                      const unpaidNum = Number(row.unpaid_leave_days || 0);
                      const accounted = presentNum + paidNum + unpaidNum;
                      const totalAttendance = presentNum + paidNum;
                      const rowError = rowErrors[entry.entry_id];
                      const exceedsEligible = accounted > entry.eligible_days;
                      const exceedsPaidLimit = paidNum > maxPaidLeave;
                      const isPartialMonth = entry.eligible_days < submission.total_days_in_month;
                      const isProratedPaidLeave = maxPaidLeave < fullMaxPaidLeave;

                      return (
                        <tr
                          key={entry.entry_id}
                          className={rowError ? 'bg-error-container/20' : 'hover:bg-surface-container-low/40'}
                        >
                          <td className="px-gutter-md py-gutter-sm align-top">
                            <div className="flex flex-col min-w-[200px]">
                              <span className="font-label text-label-md text-on-surface">
                                {entry.employee.employee_name}
                              </span>
                              <span className="text-label-sm text-on-surface-variant tabular-nums">
                                {entry.employee.employee_code} · {entry.project_role}
                              </span>
                              {entry.partial_month_note ? (
                                <span className="inline-flex w-fit mt-1 px-2 py-0.5 rounded bg-status-warning text-on-status-warning font-label text-label-sm tabular-nums">
                                  Partial month: {entry.partial_month_note}
                                </span>
                              ) : null}
                              {rowError ? (
                                <span className="text-label-sm text-error mt-1">{rowError}</span>
                              ) : null}
                            </div>
                          </td>

                          <td className="px-gutter-md py-gutter-sm align-top whitespace-nowrap tabular-nums">
                            <div>
                              <span className={exceedsEligible ? 'text-error font-label' : 'text-on-surface'}>
                                {accounted}
                              </span>
                              <span className="text-on-surface-variant">
                                {' '}
                                / {entry.eligible_days}
                              </span>
                            </div>
                            {isPartialMonth ? (
                              <span className="text-label-sm text-on-surface-variant">
                                Month: {submission.total_days_in_month} days
                              </span>
                            ) : null}
                          </td>

                          <td className="px-gutter-md py-gutter-sm align-top">
                            {canEditEntries ? (
                              <div className="w-24">
                                <Input
                                  type="number"
                                  aria-label={`Present days for ${entry.employee.employee_name}`}
                                  step="1"
                                  min="0"
                                  max={entry.eligible_days}
                                  hasError={Boolean(rowError || exceedsEligible)}
                                  value={row.days_present}
                                  onChange={(e) =>
                                    updateEntryDraft(entry, 'days_present', e.target.value)
                                  }
                                />
                              </div>
                            ) : (
                              <span className="tabular-nums text-on-surface">{entry.days_present}</span>
                            )}
                          </td>

                          <td className="px-gutter-md py-gutter-sm align-top">
                            {canEditEntries ? (
                              <div className="w-24">
                                <Input
                                  type="number"
                                  aria-label={`Paid leave days for ${entry.employee.employee_name}`}
                                  step="1"
                                  min="0"
                                  max={Math.min(maxPaidLeave, entry.eligible_days)}
                                  hasError={Boolean(rowError || exceedsEligible || exceedsPaidLimit)}
                                  value={row.paid_leave_days}
                                  onChange={(e) =>
                                    updateEntryDraft(entry, 'paid_leave_days', e.target.value)
                                  }
                                />
                                {isProratedPaidLeave ? (
                                  <span className="block text-label-sm text-on-surface-variant mt-0.5 tabular-nums">
                                    Max {maxPaidLeave} (prorated)
                                  </span>
                                ) : null}
                              </div>
                            ) : (
                              <div className="flex flex-col">
                                <span className="tabular-nums text-on-surface">
                                  {entry.paid_leave_days}
                                </span>
                                {isProratedPaidLeave ? (
                                  <span className="text-label-sm text-on-surface-variant tabular-nums">
                                    Max {maxPaidLeave}
                                  </span>
                                ) : null}
                              </div>
                            )}
                          </td>

                          <td className="px-gutter-md py-gutter-sm align-top">
                            {canEditEntries ? (
                              <div className="w-24">
                                <Input
                                  type="number"
                                  aria-label={`Unpaid leave days for ${entry.employee.employee_name}`}
                                  step="1"
                                  min="0"
                                  max={entry.eligible_days}
                                  hasError={Boolean(rowError || exceedsEligible)}
                                  value={row.unpaid_leave_days}
                                  onChange={(e) =>
                                    updateEntryDraft(entry, 'unpaid_leave_days', e.target.value)
                                  }
                                />
                              </div>
                            ) : (
                              <span className="tabular-nums text-on-surface">
                                {entry.unpaid_leave_days}
                              </span>
                            )}
                          </td>

                          <td className="px-gutter-md py-gutter-sm align-top whitespace-nowrap tabular-nums">
                            <span
                              className={`font-label text-label-md ${
                                exceedsEligible || exceedsPaidLimit
                                  ? 'text-error'
                                  : 'text-on-surface'
                              }`}
                            >
                              {totalAttendance}
                            </span>
                            <span className="text-on-surface-variant">
                              {' '}
                              / {submission.total_days_in_month}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}

            <div className="px-gutter-lg py-gutter-md border-t border-outline-variant flex flex-wrap items-center justify-between gap-gutter-md">
              <div className="font-body text-body-sm text-on-surface-variant">
                {canEditEntries
                  ? 'Whole days only (no half-days). Paid leave is up to 3 days/month, prorated for mid-month joiners/exits. Unpaid leave auto-calculates from eligible days and stays editable. Total attendance = Present + Paid leave.'
                  : ''}
              </div>

              <div className="flex flex-wrap items-center gap-gutter-sm">
                {canEditEntries && submission.entries.length > 0 ? (
                  <Button type="submit" loading={saving}>
                    Save attendance
                  </Button>
                ) : null}

                {isPM && submission.submission_status === 'DRAFT' ? (
                  <Button
                    type="button"
                    variant="destructive"
                    onClick={() => setConfirmAction('delete')}
                    loading={actionLoading}
                  >
                    Delete draft
                  </Button>
                ) : null}

                {isPM && submission.submission_status === 'DRAFT' && submission.entries.length > 0 ? (
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => setConfirmAction('submit')}
                    loading={actionLoading}
                  >
                    Submit project attendance
                  </Button>
                ) : null}

                {isHR && submission.submission_status === 'SUBMITTED' ? (
                  <Button type="button" onClick={() => setConfirmAction('verify')} loading={actionLoading}>
                    Verify attendance
                  </Button>
                ) : null}

                {isHR && submission.entries.length > 0 ? (
                  <>
                    <Button
                      type="button"
                      variant="secondary"
                      onClick={() => void handleExportFinance('csv')}
                      loading={actionLoading}
                    >
                      <Download className="w-4 h-4" />
                      {submission.submission_status === 'EXPORTED'
                        ? 'Download CSV'
                        : 'Export CSV'}
                    </Button>
                    <Button
                      type="button"
                      variant={
                        submission.submission_status === 'SUBMITTED' ? 'secondary' : 'primary'
                      }
                      onClick={() => void handleExportFinance('xlsx')}
                      loading={actionLoading}
                    >
                      <Download className="w-4 h-4" />
                      {submission.submission_status === 'EXPORTED'
                        ? 'Download Excel (.xlsx)'
                        : 'Export Excel (.xlsx)'}
                    </Button>
                  </>
                ) : null}
              </div>
            </div>
          </form>
        </div>
      )}

      {recentSubmissions.length > 0 ? (
        <section className="bg-surface-container-lowest border border-outline-variant rounded overflow-hidden">
          <div className="px-gutter-lg py-gutter-md border-b border-outline-variant">
            <h3 className="font-headline text-headline-md text-on-surface">Recent attendance submissions</h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-surface-container-low border-b border-outline-variant">
                  <th className="px-gutter-md py-gutter-sm font-label text-label-md text-on-surface-variant">Project</th>
                  <th className="px-gutter-md py-gutter-sm font-label text-label-md text-on-surface-variant">Month</th>
                  <th className="px-gutter-md py-gutter-sm font-label text-label-md text-on-surface-variant">Employees</th>
                  <th className="px-gutter-md py-gutter-sm font-label text-label-md text-on-surface-variant">Status</th>
                  <th className="px-gutter-md py-gutter-sm font-label text-label-md text-on-surface-variant">Updated</th>
                  <th className="px-gutter-md py-gutter-sm font-label text-label-md text-on-surface-variant text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant font-body text-body-sm">
                {recentSubmissions.map((s) => (
                  <tr key={s.submission_id} className="hover:bg-surface-container-low/50">
                    <td className="px-gutter-md py-gutter-sm">
                      <span className="font-label text-label-md text-on-surface">
                        {s.project.project_code
                          ? `${s.project.project_code} — ${s.project.project_name}`
                          : s.project.project_name}
                      </span>
                    </td>
                    <td className="px-gutter-md py-gutter-sm tabular-nums text-on-surface-variant">
                      {s.attendance_month.slice(0, 7)}
                    </td>
                    <td className="px-gutter-md py-gutter-sm tabular-nums text-on-surface">
                      {s.entries_count}
                    </td>
                    <td className="px-gutter-md py-gutter-sm">
                      <StatusBadge status={s.submission_status} />
                    </td>
                    <td className="px-gutter-md py-gutter-sm tabular-nums text-on-surface-variant">
                      {s.exported_at
                        ? `Exported ${formatDisplayDateTime(s.exported_at)}`
                        : s.verified_at
                          ? `Verified ${formatDisplayDateTime(s.verified_at)}`
                          : s.submitted_at
                            ? `Submitted ${formatDisplayDateTime(s.submitted_at)}`
                            : 'Draft'}
                    </td>
                    <td className="px-gutter-md py-gutter-sm text-right">
                      <button
                        type="button"
                        onClick={() =>
                          handleProjectOrMonthChange(
                            String(s.project_id),
                            s.attendance_month.slice(0, 7),
                          )
                        }
                        className="font-label text-label-md text-primary hover:underline"
                      >
                        Open
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}

      <ConfirmDialog
        open={Boolean(confirmAction)}
        title={
          confirmAction === 'delete'
            ? 'Delete draft attendance'
            : confirmAction === 'submit'
              ? 'Submit attendance'
              : 'Verify attendance'
        }
        description={
          confirmAction === 'delete'
            ? 'This permanently removes the draft attendance sheet and its entries for this month. You can initialize a new draft afterward.'
            : confirmAction === 'submit'
              ? 'Submitting locks days present and sends this monthly sheet to HR for verification.'
              : 'Verifying locks all attendance entries and marks the sheet ready for Finance export.'
        }
        confirmLabel={
          confirmAction === 'delete'
            ? 'Delete draft'
            : confirmAction === 'submit'
              ? 'Submit'
              : 'Verify'
        }
        variant={confirmAction === 'delete' ? 'destructive' : 'primary'}
        loading={actionLoading}
        onConfirm={handleConfirmWorkflow}
        onCancel={() => setConfirmAction(null)}
      />
    </AppLayout>
  );
}
