import React from 'react';

export function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className="min-h-screen flex items-center justify-center p-gutter-lg bg-surface">
      <div className="w-full max-w-sm bg-surface-container-lowest border border-outline-variant rounded p-gutter-xl flex flex-col gap-gutter-lg">
        {children}
      </div>
    </main>
  );
}
