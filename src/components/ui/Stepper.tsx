export interface StepItem {
  label: string;
  state: 'done' | 'current' | 'upcoming';
}

export function Stepper({ steps, ariaLabel = 'Workflow progress' }: { steps: StepItem[]; ariaLabel?: string }) {
  return (
    <nav aria-label={ariaLabel} className="bg-surface-container-lowest border border-outline-variant rounded p-gutter-md">
      <ol className="flex flex-wrap items-center gap-gutter-sm">
        {steps.map((step, idx) => {
          const badgeClass =
            step.state === 'done'
              ? 'bg-status-success text-on-status-success'
              : step.state === 'current'
                ? 'bg-primary text-on-primary'
                : 'bg-surface-container-low border border-outline-variant text-on-surface-variant';
          const textClass =
            step.state === 'current'
              ? 'text-primary'
              : step.state === 'done'
                ? 'text-on-surface'
                : 'text-on-surface-variant';

          return (
            <li key={step.label} className="flex items-center gap-gutter-sm">
              <span className={`inline-flex items-center justify-center w-6 h-6 rounded-full font-label text-label-sm tabular-nums ${badgeClass}`}>
                {idx + 1}
              </span>
              <span className={`font-label text-label-md ${textClass}`}>{step.label}</span>
              {idx < steps.length - 1 ? <span className="w-8 h-px bg-outline-variant" aria-hidden="true" /> : null}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
