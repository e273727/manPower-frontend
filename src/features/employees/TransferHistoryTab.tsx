import React, { useState } from 'react';
import { extractErrorMessage } from '../../api/client';
import { employeesApi } from '../../api/employees.api';
import { FormError } from '../../components/form/FormError';
import { FormField } from '../../components/form/FormField';
import { Button } from '../../components/ui/Button';
import { DatePicker } from '../../components/ui/DatePicker';
import { Input } from '../../components/ui/Input';
import { Select } from '../../components/ui/Select';
import { ApproverUserOption, MasterItem, TransferRecord } from '../../types';
import { toDateInput } from '../../utils/formatDate';

interface TransferHistoryTabProps {
  employeeId: number;
  currentUnitId: number;
  currentDesignationId: number;
  isActiveEmployee: boolean;
  transfers: TransferRecord[];
  units: MasterItem[];
  designations: MasterItem[];
  approvers: ApproverUserOption[];
  onUpdated: () => Promise<void>;
}

export function TransferHistoryTab({
  employeeId,
  currentUnitId,
  currentDesignationId,
  isActiveEmployee,
  transfers,
  units,
  designations,
  approvers,
  onUpdated,
}: TransferHistoryTabProps) {
  const [toUnitId, setToUnitId] = useState(String(currentUnitId));
  const [toDesignationId, setToDesignationId] = useState(String(currentDesignationId));
  const [effectiveDate, setEffectiveDate] = useState('');
  const [approvedBy, setApprovedBy] = useState('');
  const [transferReason, setTransferReason] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function handleSaveTransfer(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!toUnitId || !toDesignationId || !effectiveDate || !approvedBy) {
      setError('Target unit, designation, effective date, and approver are required.');
      return;
    }

    setSaving(true);
    try {
      await employeesApi.recordTransfer(employeeId, {
        to_unit_id: Number(toUnitId),
        to_designation_id: Number(toDesignationId),
        effective_date: effectiveDate,
        approved_by: Number(approvedBy),
        transfer_reason: transferReason.trim() || null,
      });
      setEffectiveDate('');
      setTransferReason('');
      await onUpdated();
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="bg-surface-container-lowest border border-outline-variant rounded p-gutter-lg flex flex-col gap-gutter-md">
      <h3 className="font-headline text-headline-md text-on-surface">Transfer history</h3>

      {isActiveEmployee ? (
        <form
          onSubmit={handleSaveTransfer}
          className="bg-surface border border-outline-variant rounded p-gutter-md flex flex-col gap-gutter-md max-w-xl"
        >
          <p className="font-label text-label-md text-on-surface">Record unit or designation transfer</p>

          <FormError message={error} />

          <FormField label="New unit" htmlFor="tr-unit" required>
            <Select id="tr-unit" value={toUnitId} onChange={(e) => setToUnitId(e.target.value)}>
              {units.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.department_name} · {u.name}
                </option>
              ))}
            </Select>
          </FormField>

          <FormField label="New designation" htmlFor="tr-desig" required>
            <Select
              id="tr-desig"
              value={toDesignationId}
              onChange={(e) => setToDesignationId(e.target.value)}
            >
              {designations.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </Select>
          </FormField>

          <FormField label="Effective date" htmlFor="tr-date" required>
            <DatePicker
              id="tr-date"
              value={effectiveDate}
              onChange={(e) => setEffectiveDate(e.target.value)}
            />
          </FormField>

          <FormField label="Approved by" htmlFor="tr-approver" required>
            <Select id="tr-approver" value={approvedBy} onChange={(e) => setApprovedBy(e.target.value)}>
              <option value="">Select approver...</option>
              {approvers.map((a) => (
                <option key={a.user_id} value={a.user_id}>
                  {a.employee.employee_name} ({a.role.role_name})
                </option>
              ))}
            </Select>
          </FormField>

          <FormField label="Transfer reason" htmlFor="tr-reason">
            <Input
              id="tr-reason"
              type="text"
              maxLength={255}
              value={transferReason}
              onChange={(e) => setTransferReason(e.target.value)}
            />
          </FormField>

          <div className="flex justify-end">
            <Button type="submit" loading={saving}>
              Record transfer
            </Button>
          </div>
        </form>
      ) : null}

      <div className="overflow-x-auto border border-outline-variant rounded">
        <table className="w-full text-left border-collapse">
          <thead className="bg-surface-container-low border-b border-outline-variant">
            <tr>
              <th className="px-gutter-md py-gutter-sm font-label text-label-md text-on-surface-variant">Effective date</th>
              <th className="px-gutter-md py-gutter-sm font-label text-label-md text-on-surface-variant">Unit change</th>
              <th className="px-gutter-md py-gutter-sm font-label text-label-md text-on-surface-variant">Designation change</th>
              <th className="px-gutter-md py-gutter-sm font-label text-label-md text-on-surface-variant">Approved by</th>
              <th className="px-gutter-md py-gutter-sm font-label text-label-md text-on-surface-variant">Reason</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-outline-variant">
            {transfers.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-gutter-md py-gutter-lg text-center text-body-sm text-on-surface-variant">
                  No transfer history recorded.
                </td>
              </tr>
            ) : (
              transfers.map((t) => (
                <tr key={t.transfer_id}>
                  <td className="px-gutter-md py-2.5 text-body-sm text-on-surface-variant tabular-nums whitespace-nowrap">
                    {toDateInput(t.effective_date)}
                  </td>
                  <td className="px-gutter-md py-2.5 text-body-sm text-on-surface">
                    {t.fromUnit ? `${t.fromUnit.unit_name} → ` : 'Onboarding → '}
                    {t.toUnit.unit_name}
                  </td>
                  <td className="px-gutter-md py-2.5 text-body-sm text-on-surface">
                    {t.fromDesignation ? `${t.fromDesignation.designation_name} → ` : 'Onboarding → '}
                    {t.toDesignation.designation_name}
                  </td>
                  <td className="px-gutter-md py-2.5 text-body-sm text-on-surface-variant">
                    {t.approvedByUser.employee.employee_name}
                  </td>
                  <td className="px-gutter-md py-2.5 text-body-sm text-on-surface-variant">
                    {t.transfer_reason || '—'}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
