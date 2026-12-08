export function FormError({ message }: { message?: string | null }) {
  if (!message) return null;
  return (
    <div
      role="alert"
      className="px-3 py-2 rounded bg-error-container border border-error text-on-error-container text-body-sm"
    >
      {message}
    </div>
  );
}
