export function EmptyState({ message = 'No records match the current filters.' }: { message?: string }) {
  return (
    <div className="px-gutter-md py-gutter-xl text-center font-body text-body-md text-on-surface-variant">
      {message}
    </div>
  );
}
