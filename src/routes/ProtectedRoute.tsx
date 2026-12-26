import React, { useState } from 'react';
import { Navigate } from 'react-router-dom';
import { extractErrorMessage } from '../api/client';
import { FormError } from '../components/form/FormError';
import { FormField } from '../components/form/FormField';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { useAuth } from '../hooks/useAuth';

function ForcePasswordChangeScreen() {
  const { user, changePassword, logout } = useAuth();
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!currentPassword) {
      setError('Enter the temporary password you signed in with.');
      return;
    }
    if (newPassword.length < 8) {
      setError('New password must be at least 8 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('New password and confirm password do not match.');
      return;
    }
    setSaving(true);
    try {
      await changePassword(currentPassword, newPassword);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-surface p-gutter-md">
      <form
        onSubmit={handleSubmit}
        noValidate
        className="w-full max-w-md bg-surface-container-lowest border border-outline-variant rounded p-gutter-lg flex flex-col gap-gutter-md"
      >
        <div>
          <h1 className="font-headline text-headline-md text-on-surface">Set your new password</h1>
          <p className="font-body text-body-sm text-on-surface-variant mt-1">
            Signed in as <strong>{user?.username}</strong>. Please replace your temporary password before continuing.
          </p>
        </div>

        <FormError message={error} />

        <FormField label="Temporary password" htmlFor="force-current-pw" required>
          <Input
            id="force-current-pw"
            type="password"
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            autoComplete="current-password"
          />
        </FormField>

        <FormField label="New password" htmlFor="force-new-pw" required hint="Minimum 8 characters">
          <Input
            id="force-new-pw"
            type="password"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            autoComplete="new-password"
          />
        </FormField>

        <FormField label="Confirm new password" htmlFor="force-confirm-pw" required>
          <Input
            id="force-confirm-pw"
            type="password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            autoComplete="new-password"
          />
        </FormField>

        <div className="flex items-center justify-between gap-gutter-sm pt-gutter-xs">
          <Button variant="secondary" type="button" onClick={() => void logout()} disabled={saving}>
            Sign out
          </Button>
          <Button type="submit" loading={saving}>
            Update password
          </Button>
        </div>
      </form>
    </div>
  );
}

export function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-surface text-body-md text-on-surface-variant">
        Loading session...
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (user.must_change_password) {
    return <ForcePasswordChangeScreen />;
  }

  return <>{children}</>;
}
