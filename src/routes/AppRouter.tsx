import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AllocationFormPage } from '../features/allocations/AllocationFormPage';
import { AllocationListPage } from '../features/allocations/AllocationListPage';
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
import { ApprovalPage } from '../features/requisitions/ApprovalPage';
import { RequisitionFormPage } from '../features/requisitions/RequisitionFormPage';
import { RequisitionListPage } from '../features/requisitions/RequisitionListPage';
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
              <RoleRoute allowedRoles={['HR Manager']}>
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
              <RoleRoute allowedRoles={['Super Admin', 'HR Manager', 'Project Manager']}>
                <ProjectListPage />
              </RoleRoute>
            </ProtectedRoute>
          }
        />
        <Route
          path="/projects/new"
          element={
            <ProtectedRoute>
              <RoleRoute allowedRoles={['HR Manager', 'Project Manager']}>
                <ProjectFormPage />
              </RoleRoute>
            </ProtectedRoute>
          }
        />
        <Route
          path="/projects/:id"
          element={
            <ProtectedRoute>
              <RoleRoute allowedRoles={['Super Admin', 'HR Manager', 'Project Manager']}>
                <ProjectDetailPage />
              </RoleRoute>
            </ProtectedRoute>
          }
        />
        <Route
          path="/projects/:id/edit"
          element={
            <ProtectedRoute>
              <RoleRoute allowedRoles={['HR Manager', 'Project Manager']}>
                <ProjectFormPage />
              </RoleRoute>
            </ProtectedRoute>
          }
        />

        <Route
          path="/requisitions"
          element={
            <ProtectedRoute>
              <RoleRoute allowedRoles={['Super Admin', 'HR Manager', 'Project Manager']}>
                <RequisitionListPage />
              </RoleRoute>
            </ProtectedRoute>
          }
        />
        <Route
          path="/requisitions/new"
          element={
            <ProtectedRoute>
              <RoleRoute allowedRoles={['HR Manager', 'Project Manager']}>
                <RequisitionFormPage />
              </RoleRoute>
            </ProtectedRoute>
          }
        />
        <Route
          path="/requisitions/:id"
          element={
            <ProtectedRoute>
              <RoleRoute allowedRoles={['Super Admin', 'HR Manager', 'Project Manager']}>
                <ApprovalPage />
              </RoleRoute>
            </ProtectedRoute>
          }
        />
        <Route
          path="/requisitions/:id/edit"
          element={
            <ProtectedRoute>
              <RoleRoute allowedRoles={['HR Manager', 'Project Manager']}>
                <RequisitionFormPage />
              </RoleRoute>
            </ProtectedRoute>
          }
        />

        <Route
          path="/allocations"
          element={
            <ProtectedRoute>
              <RoleRoute allowedRoles={['Super Admin', 'HR Manager', 'Project Manager']}>
                <AllocationListPage />
              </RoleRoute>
            </ProtectedRoute>
          }
        />
        <Route
          path="/allocations/new"
          element={
            <ProtectedRoute>
              <RoleRoute allowedRoles={['HR Manager']}>
                <AllocationFormPage />
              </RoleRoute>
            </ProtectedRoute>
          }
        />
        <Route
          path="/allocations/:id/edit"
          element={
            <ProtectedRoute>
              <RoleRoute allowedRoles={['HR Manager']}>
                <AllocationFormPage />
              </RoleRoute>
            </ProtectedRoute>
          }
        />

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
