import React from 'react';

interface FormFieldProps {
  label: string;
  htmlFor?: string;
  required?: boolean;
  hint?: string;
  error?: string;
  children: React.ReactNode;
}

export function FormField({ label, htmlFor, required, hint, error, children }: FormFieldProps) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={htmlFor} className="font-label text-label-md text-on-surface">
        {label}
        {required ? <span className="text-error ml-0.5">*</span> : null}
      </label>
      {children}
      {error ? (
        <span role="alert" className="font-label text-label-sm text-on-error-container">
          {error}
        </span>
      ) : hint ? (
        <span className="font-label text-label-sm text-on-surface-variant">{hint}</span>
      ) : null}
    </div>
  );
}

export const inputBaseClass =
  'w-full px-3 py-2 text-body-md bg-surface-container-lowest border border-outline-variant rounded text-on-surface placeholder:text-outline focus:outline-none focus:ring-2 focus:ring-primary focus:border-primary disabled:bg-surface-container-low disabled:text-on-surface-variant';

export const inputErrorClass =
  'w-full px-3 py-2 text-body-md bg-surface-container-lowest border border-error rounded text-on-surface placeholder:text-outline focus:outline-none focus:ring-2 focus:ring-error focus:border-error';
