import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AttendancePage } from '../features/attendance/AttendancePage';
import { AuditLogPage } from '../features/audit/AuditLogPage';
import { LoginPage } from '../features/auth/LoginPage';
import { DashboardPage } from '../features/dashboard/DashboardPage';
import { EmployeeFormPage } from '../features/employees/EmployeeFormPage';
import { EmployeeListPage } from '../features/employees/EmployeeListPage';
import { EmployeeProfilePage } from '../features/employees/EmployeeProfilePage';
import { MastersPage } from '../features/masters/MastersPage';
import { ProjectDetailPage } from '../features/projects/ProjectDetailPage';
import { ProjectFormPage } from '../features/projects/ProjectFormPage';
import { ProjectListPage } from '../features/projects/ProjectListPage';
import { UsersPage } from '../features/users/UsersPage';
import { ProtectedRoute } from './ProtectedRoute';
import { RoleRoute } from './RoleRoute';

export function AppRouter() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<LoginPage />} />

        <Route
          path="/"
          element={
            <ProtectedRoute>
              <DashboardPage />
            </ProtectedRoute>
          }
        />

        <Route
          path="/users"
          element={
            <ProtectedRoute>
              <RoleRoute allowedRoles={['Super Admin']}>
                <UsersPage />
              </RoleRoute>
            </ProtectedRoute>
          }
        />

        <Route
          path="/masters"
          element={
            <ProtectedRoute>
              <RoleRoute allowedRoles={['Super Admin', 'HR Manager']}>
                <MastersPage />
              </RoleRoute>
            </ProtectedRoute>
          }
        />

        <Route
          path="/audit-log"
          element={
            <ProtectedRoute>
              <RoleRoute allowedRoles={['Super Admin']}>
                <AuditLogPage />
              </RoleRoute>
            </ProtectedRoute>
          }
        />

        <Route
          path="/employees"
          element={
            <ProtectedRoute>
              <RoleRoute allowedRoles={['HR Manager']}>
                <EmployeeListPage />
              </RoleRoute>
            </ProtectedRoute>
          }
        />
        <Route
          path="/employees/new"
          element={
            <ProtectedRoute>
              <RoleRoute allowedRoles={['HR Manager']}>
                <EmployeeFormPage />
              </RoleRoute>
            </ProtectedRoute>
          }
        />
        <Route
          path="/employees/:id"
          element={
            <ProtectedRoute>
              <RoleRoute allowedRoles={['Super Admin', 'HR Manager', 'Project Incharge']}>
                <EmployeeProfilePage />
              </RoleRoute>
            </ProtectedRoute>
          }
        />
        <Route
          path="/employees/:id/edit"
          element={
            <ProtectedRoute>
              <RoleRoute allowedRoles={['HR Manager']}>
                <EmployeeFormPage />
              </RoleRoute>
            </ProtectedRoute>
          }
        />

        <Route
          path="/projects"
          element={
            <ProtectedRoute>
              <RoleRoute allowedRoles={['Super Admin', 'HR Manager', 'Project Incharge']}>
                <ProjectListPage />
              </RoleRoute>
            </ProtectedRoute>
          }
        />
        <Route
          path="/projects/new"
          element={
            <ProtectedRoute>
              <RoleRoute allowedRoles={['HR Manager']}>
                <ProjectFormPage />
              </RoleRoute>
            </ProtectedRoute>
          }
        />
        <Route
          path="/projects/:id"
          element={
            <ProtectedRoute>
              <RoleRoute allowedRoles={['Super Admin', 'HR Manager', 'Project Incharge']}>
                <ProjectDetailPage />
              </RoleRoute>
            </ProtectedRoute>
          }
        />
        <Route
          path="/projects/:id/edit"
          element={
            <ProtectedRoute>
              <RoleRoute allowedRoles={['HR Manager']}>
                <ProjectFormPage />
              </RoleRoute>
            </ProtectedRoute>
          }
        />

        <Route
          path="/attendance"
          element={
            <ProtectedRoute>
              <RoleRoute allowedRoles={['Super Admin', 'HR Manager', 'Project Incharge']}>
                <AttendancePage />
              </RoleRoute>
            </ProtectedRoute>
          }
        />

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
