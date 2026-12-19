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
      <div className="flex items-center gap-gutter-md pb-gutter-md border-b border-outline-variant">
        <img
          src="/srhu-logo.png"
          alt="Swami Rama Himalayan University — NAAC A+"
          className="w-16 h-16 object-contain shrink-0 rounded bg-surface-container-lowest border border-outline-variant p-1"
        />
        <div className="flex flex-col">
          <span className="font-label text-label-sm text-primary tracking-wide uppercase">
            SRHU · NAAC A+
          </span>
          <h1 className="font-headline text-headline-md text-on-surface">
            Project Manpower Management System
          </h1>
          <p className="font-body text-body-sm text-on-surface-variant">
            Swami Rama Himalayan University
          </p>
        </div>
      </div>

      <div className="flex flex-col gap-gutter-xs">
        <h2 className="font-headline text-headline-lg text-on-surface">Sign in</h2>
        <p className="font-body text-body-sm text-on-surface-variant">
          Enter your institutional username or email to continue.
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
            placeholder="username or name@srhu.edu.in"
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
