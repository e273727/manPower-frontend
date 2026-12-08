export function Spinner({ label = 'Loading records...' }: { label?: string }) {
  return (
    <div className="px-gutter-md py-gutter-xl text-center font-body text-body-md text-on-surface-variant">
      {label}
    </div>
  );
}
