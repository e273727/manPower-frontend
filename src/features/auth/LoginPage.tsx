import React, { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { extractErrorMessage } from '../../api/client';
import { FormError } from '../../components/form/FormError';
import { FormField } from '../../components/form/FormField';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { useAuth } from '../../hooks/useAuth';
import { AuthLayout } from '../../layouts/AuthLayout';

export function LoginPage() {
  const { user, login } = useAuth();
  const navigate = useNavigate();

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState<{ identifier?: string; password?: string }>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  if (user) {
    return <Navigate to="/" replace />;
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setServerError(null);

    const errors: { identifier?: string; password?: string } = {};
    if (!identifier.trim()) errors.identifier = 'Username or work email is required.';
    if (!password) errors.password = 'Password is required.';
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;

    setSubmitting(true);
    try {
      await login(identifier.trim(), password);
      navigate('/', { replace: true });
    } catch (err) {
      setServerError(extractErrorMessage(err, 'Unable to sign in.'));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthLayout>
      <div className="flex flex-col gap-gutter-xs">
        <span className="font-label text-label-md text-on-surface-variant">PMMS</span>
        <h1 className="font-headline text-headline-lg text-on-surface">Sign in</h1>
        <p className="font-body text-body-md text-on-surface-variant">
          Project Manpower Management System
        </p>
      </div>

      <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-gutter-md">
        <FormError message={serverError} />

        <FormField
          label="Username or email"
          htmlFor="login-identifier"
          required
          error={fieldErrors.identifier}
        >
          <Input
            id="login-identifier"
            type="text"
            autoComplete="username"
            placeholder="admin or name@organization.org"
            hasError={Boolean(fieldErrors.identifier)}
            value={identifier}
            onChange={(e) => setIdentifier(e.target.value)}
          />
        </FormField>

        <FormField
          label="Password"
          htmlFor="login-password"
          required
          error={fieldErrors.password}
        >
          <Input
            id="login-password"
            type="password"
            autoComplete="current-password"
            placeholder="Enter password"
            hasError={Boolean(fieldErrors.password)}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </FormField>

        <div className="pt-gutter-sm flex justify-end">
          <Button type="submit" loading={submitting}>
            Sign in
          </Button>
        </div>
      </form>
    </AuthLayout>
  );
}
