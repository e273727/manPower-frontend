import React from 'react';

export function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className="min-h-screen flex flex-col items-center justify-center p-gutter-lg bg-surface gap-gutter-md">
      <div className="w-full max-w-md bg-surface-container-lowest border border-outline-variant border-t-2 border-t-primary rounded p-gutter-xl flex flex-col gap-gutter-lg">
        {children}
      </div>
      <p className="font-body text-body-sm text-on-surface-variant text-center">
        Swami Rama Himalayan University · Manpower Management Portal
      </p>
    </main>
  );
}
