import { X } from 'lucide-react';

interface ToastProps {
  message: string | null;
  tone?: 'info' | 'success' | 'error';
  onDismiss?: () => void;
}

export function Toast({ message, tone = 'info', onDismiss }: ToastProps) {
  if (!message) return null;

  const toneClass =
    tone === 'error'
      ? 'bg-error-container border-error text-on-error-container'
      : tone === 'success'
        ? 'bg-status-success border-outline-variant text-on-status-success'
        : 'bg-info-container border-outline-variant text-on-info-container';

  return (
    <div
      role="status"
      className={`px-gutter-md py-gutter-sm rounded border text-body-sm flex items-center justify-between gap-gutter-md ${toneClass}`}
    >
      <span>{message}</span>
      {onDismiss ? (
        <button type="button" onClick={onDismiss} aria-label="Dismiss" className="hover:opacity-75">
          <X className="w-4 h-4" />
        </button>
      ) : null}
    </div>
  );
}
