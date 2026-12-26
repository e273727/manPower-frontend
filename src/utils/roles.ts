import { RoleName } from '../types';

export const ROLES: Record<'SUPER_ADMIN' | 'HR_MANAGER' | 'PROJECT_MANAGER', RoleName> = {
  SUPER_ADMIN: 'Super Admin',
  HR_MANAGER: 'HR Manager',
  PROJECT_MANAGER: 'Project Incharge',
};

export interface NavItem {
  label: string;
  to: string;
}

export const ROLE_MENU: Record<RoleName, NavItem[]> = {
  'Super Admin': [
    { label: 'Dashboard', to: '/' },
    { label: 'Projects', to: '/projects' },
    { label: 'Attendance', to: '/attendance' },
    { label: 'Users', to: '/users' },
    { label: 'Masters', to: '/masters' },
    { label: 'Audit log', to: '/audit-log' },
  ],
  'HR Manager': [
    { label: 'Dashboard', to: '/' },
    { label: 'Employees', to: '/employees' },
    { label: 'Projects', to: '/projects' },
    { label: 'Attendance', to: '/attendance' },
    { label: 'Masters', to: '/masters' },
  ],
  'Project Incharge': [
    { label: 'Dashboard', to: '/' },
    { label: 'My projects', to: '/projects' },
    { label: 'Attendance', to: '/attendance' },
  ],
};

export function formatRoleLabel(roleName: string | undefined | null): string {
  if (roleName === 'Project Manager') return 'Project Incharge';
  return roleName || '';
}
