import React, { useState } from 'react';
import { extractErrorMessage } from '../../api/client';
import { employeesApi } from '../../api/employees.api';
import { FormError } from '../../components/form/FormError';
import { FormField } from '../../components/form/FormField';
import { Button } from '../../components/ui/Button';
import { DatePicker } from '../../components/ui/DatePicker';
import { Input } from '../../components/ui/Input';
import { ContractExtensionRecord } from '../../types';
import { formatDisplayDate, formatDisplayDateTime, toDateInput } from '../../utils/formatDate';

interface ContractExtensionTabProps {
  employeeId: number;
  joiningDate: string;
  currentContractEndDate: string | null;
  isActiveEmployee: boolean;
  history: ContractExtensionRecord[];
  onUpdated: () => Promise<void>;
}

const PRESET_MONTHS = [
  { label: '+3 months', months: 3 },
  { label: '+6 months', months: 6 },
  { label: '+1 year', months: 12 },
] as const;

function addMonthsIso(baseIso: string, months: number): string {
  const [y, m, d] = baseIso.split('-').map(Number);
  const target = new Date(Date.UTC(y, m - 1 + months, 1));
  const lastDayOfTargetMonth = new Date(
    Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0),
  ).getUTCDate();
  target.setUTCDate(Math.min(d, lastDayOfTargetMonth));
  return target.toISOString().slice(0, 10);
}

function getContractBadge(contractEndDate: string | null): { label: string; className: string } {
  const iso = toDateInput(contractEndDate);
  if (!iso) {
    return {
      label: 'Open-ended',
      className: 'bg-surface-container-low text-on-surface-variant',
    };
  }

  const today = new Date();
  const todayUtc = Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate());
  const [y, m, d] = iso.split('-').map(Number);
  const endUtc = Date.UTC(y, m - 1, d);
  const diffDays = Math.ceil((endUtc - todayUtc) / (1000 * 60 * 60 * 24));

  if (diffDays < 0) {
    return {
      label: 'Expired',
      className: 'bg-error-container text-on-error-container',
    };
  }
  if (diffDays <= 30) {
    return {
      label: diffDays === 0 ? 'Expires today' : `Expiring in ${diffDays}d`,
      className: 'bg-status-warning text-on-status-warning',
    };
  }
  return {
    label: 'Active',
    className: 'bg-status-success text-on-status-success',
  };
}

export function ContractExtensionTab({
  employeeId,
  joiningDate,
  currentContractEndDate,
  isActiveEmployee,
  history,
  onUpdated,
}: ContractExtensionTabProps) {
  const currentEndIso = toDateInput(currentContractEndDate);
  const joiningIso = toDateInput(joiningDate);
  const badge = getContractBadge(currentContractEndDate);

  const [newEndDate, setNewEndDate] = useState('');
  const [extensionMonths, setExtensionMonths] = useState<number | null>(null);
  const [extensionReason, setExtensionReason] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function handlePresetClick(months: number) {
    setError(null);
    const todayIso = new Date().toISOString().slice(0, 10);
    const baseIso =
      currentEndIso && currentEndIso > todayIso
        ? currentEndIso
        : joiningIso > todayIso
          ? joiningIso
          : todayIso;
    setNewEndDate(addMonthsIso(baseIso, months));
    setExtensionMonths(months);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!newEndDate) {
      setError('New contract end date is required.');
      return;
    }
    if (joiningIso && newEndDate <= joiningIso) {
      setError('New contract end date must be strictly after the joining date.');
      return;
    }
    if (currentEndIso && newEndDate <= currentEndIso) {
      setError('New contract end date must be strictly after the current contract end date.');
      return;
    }

    setSaving(true);
    try {
      await employeesApi.extendContract(employeeId, {
        new_contract_end_date: newEndDate,
        extension_months: extensionMonths,
        extension_reason: extensionReason.trim() || null,
      });
      setNewEndDate('');
      setExtensionMonths(null);
      setExtensionReason('');
      await onUpdated();
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="bg-surface-container-lowest border border-outline-variant rounded overflow-hidden">
      <div className="px-gutter-lg py-gutter-md border-b border-outline-variant flex flex-wrap items-center justify-between gap-gutter-sm">
        <div>
          <h3 className="font-headline text-headline-md text-on-surface">Contract extension</h3>
          <p className="font-body text-body-sm text-on-surface-variant">
            Extend the employee&apos;s contract period and track formal renewals.
          </p>
        </div>
        <div className="flex items-center gap-gutter-sm">
          <span className="font-body text-body-sm text-on-surface-variant tabular-nums">
            Current end date: <strong className="text-on-surface">{currentEndIso || 'Open-ended'}</strong>
          </span>
          <span className={`inline-flex px-2 py-0.5 rounded font-label text-label-sm ${badge.className}`}>
            {badge.label}
          </span>
        </div>
      </div>

      {isActiveEmployee ? (
        <form onSubmit={handleSubmit} className="p-gutter-lg border-b border-outline-variant flex flex-col gap-gutter-md">
          <FormError message={error} />

          <div className="flex flex-wrap items-center gap-gutter-sm">
            <span className="font-label text-label-sm text-on-surface-variant">Quick extend:</span>
            {PRESET_MONTHS.map((preset) => {
              const selected = extensionMonths === preset.months;
              return (
                <button
                  key={preset.months}
                  type="button"
                  onClick={() => handlePresetClick(preset.months)}
                  className={`px-gutter-sm py-1 rounded border font-label text-label-sm transition-colors ${
                    selected
                      ? 'border-primary bg-primary/10 text-primary'
                      : 'border-outline-variant bg-surface text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface'
                  }`}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-gutter-md items-end">
            <FormField
              label="New contract end date"
              htmlFor="contract-new-end"
              required
              hint={currentEndIso ? `Must be after ${currentEndIso}` : undefined}
            >
              <DatePicker
                id="contract-new-end"
                value={newEndDate}
                onChange={(e) => {
                  setNewEndDate(e.target.value);
                  setExtensionMonths(null);
                }}
              />
            </FormField>

            <div className="md:col-span-2">
              <FormField label="Extension reason" htmlFor="contract-reason">
                <Input
                  id="contract-reason"
                  type="text"
                  maxLength={255}
                  placeholder="Optional (e.g. Project renewal or performance extension)"
                  value={extensionReason}
                  onChange={(e) => setExtensionReason(e.target.value)}
                />
              </FormField>
            </div>
          </div>

          <div className="flex justify-end">
            <Button type="submit" loading={saving}>
              Extend contract
            </Button>
          </div>
        </form>
      ) : null}

      {history.length === 0 ? (
        <p className="p-gutter-lg font-body text-body-md text-on-surface-variant">
          No contract extensions recorded yet.
        </p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-surface-container-low border-b border-outline-variant">
                <th className="px-gutter-md py-gutter-sm font-label text-label-md text-on-surface-variant">Previous end</th>
                <th className="px-gutter-md py-gutter-sm font-label text-label-md text-on-surface-variant">New end date</th>
                <th className="px-gutter-md py-gutter-sm font-label text-label-md text-on-surface-variant">Duration</th>
                <th className="px-gutter-md py-gutter-sm font-label text-label-md text-on-surface-variant">Reason</th>
                <th className="px-gutter-md py-gutter-sm font-label text-label-md text-on-surface-variant">Extended by</th>
                <th className="px-gutter-md py-gutter-sm font-label text-label-md text-on-surface-variant">Recorded</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-variant font-body text-body-sm">
              {history.map((item) => (
                <tr key={item.extension_id}>
                  <td className="px-gutter-md py-gutter-sm tabular-nums text-on-surface-variant whitespace-nowrap">
                    {item.previous_end_date ? formatDisplayDate(item.previous_end_date) : 'Open-ended'}
                  </td>
                  <td className="px-gutter-md py-gutter-sm tabular-nums font-label text-label-md text-on-surface whitespace-nowrap">
                    {formatDisplayDate(item.new_end_date)}
                  </td>
                  <td className="px-gutter-md py-gutter-sm tabular-nums text-on-surface-variant whitespace-nowrap">
                    {item.extension_months ? `+${item.extension_months} mo` : 'Custom date'}
                  </td>
                  <td className="px-gutter-md py-gutter-sm text-on-surface-variant">
                    {item.extension_reason || '—'}
                  </td>
                  <td className="px-gutter-md py-gutter-sm text-on-surface-variant whitespace-nowrap">
                    {item.createdByUser.employee.employee_name}
                  </td>
                  <td className="px-gutter-md py-gutter-sm tabular-nums text-on-surface-variant whitespace-nowrap">
                    {formatDisplayDateTime(item.created_at)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
