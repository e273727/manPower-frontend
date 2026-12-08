type Tone = 'neutral' | 'success' | 'warning' | 'error' | 'info';

const TONE_CLASSES: Record<Tone, string> = {
  neutral: 'bg-status-neutral text-on-status-neutral',
  success: 'bg-status-success text-on-status-success',
  warning: 'bg-status-warning text-on-status-warning',
  error: 'bg-error-container text-on-error-container',
  info: 'bg-info-container text-on-info-container',
};

const STATUS_MAP: Record<string, { label: string; tone: Tone }> = {
  ACTIVE: { label: 'Active', tone: 'success' },
  PLANNED: { label: 'Planned', tone: 'info' },
  ON_HOLD: { label: 'On hold', tone: 'warning' },
  COMPLETED: { label: 'Completed', tone: 'neutral' },
  CANCELLED: { label: 'Cancelled', tone: 'error' },
  RESIGNED: { label: 'Resigned', tone: 'warning' },
  TERMINATED: { label: 'Terminated', tone: 'error' },
  INSERT: { label: 'Insert', tone: 'success' },
  UPDATE: { label: 'Update', tone: 'info' },
  SOFT_DELETE: { label: 'Soft delete', tone: 'warning' },
  DELETE: { label: 'Delete', tone: 'error' },
  PENDING_APPROVAL: { label: 'Pending approval', tone: 'warning' },
  PENDING: { label: 'Pending', tone: 'warning' },
  APPROVED: { label: 'Approved', tone: 'success' },
  REJECTED: { label: 'Rejected', tone: 'error' },
  PARTIALLY_FULFILLED: { label: 'Partially fulfilled', tone: 'info' },
  FULFILLED: { label: 'Fulfilled', tone: 'success' },
  NEW_HIRE: { label: 'New hire', tone: 'info' },
  RESHUFFLE: { label: 'Reshuffle', tone: 'neutral' },
  ALLOCATED: { label: 'Allocated', tone: 'success' },
  RELEASED: { label: 'Released', tone: 'neutral' },
  true: { label: 'Visible', tone: 'success' },
  false: { label: 'Archived', tone: 'neutral' },
};

interface StatusBadgeProps {
  status: string | boolean;
  label?: string;
}

export function StatusBadge({ status, label }: StatusBadgeProps) {
  const key = String(status);
  const mapped = STATUS_MAP[key] || { label: key, tone: 'neutral' as Tone };

  return (
    <span
      role="status"
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full font-label text-label-sm whitespace-nowrap ${TONE_CLASSES[mapped.tone]}`}
    >
      {label ?? mapped.label}
    </span>
  );
}
