import React from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { RoleName } from '../types';

export function RoleRoute({
  allowedRoles,
  children,
}: {
  allowedRoles: RoleName[];
  children: React.ReactNode;
}) {
  const { user } = useAuth();

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (!allowedRoles.includes(user.role_name)) {
    return <Navigate to="/" replace />;
  }

  return <>{children}</>;
}
