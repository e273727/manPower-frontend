import { apiClient } from './client';
import { PaginatedResponse, UnlinkedEmployeeOption, UserRecord } from '../types';

export const usersApi = {
  async list(params: Record<string, unknown>) {
    const res = await apiClient.get<PaginatedResponse<UserRecord>>('/users', { params });
    return res.data;
  },
  async listUnlinkedEmployees() {
    const res = await apiClient.get<{ items: UnlinkedEmployeeOption[] }>('/users/unlinked-employees');
    return res.data.items;
  },
  async create(payload: { employee_id: number; role_id: number; username: string; password: string }) {
    const res = await apiClient.post<{ user: UserRecord }>('/users', payload);
    return res.data.user;
  },
  async createProjectIncharge(payload: { employee_id: number; username: string; password: string }) {
    const res = await apiClient.post<{ user: UserRecord }>('/users/project-incharge', payload);
    return res.data.user;
  },
  async updateRole(userId: number, roleId: number) {
    const res = await apiClient.patch<{ user: UserRecord }>(`/users/${userId}/role`, { role_id: roleId });
    return res.data.user;
  },
  async updateStatus(userId: number, isActive: boolean) {
    const res = await apiClient.patch<{ user: UserRecord }>(`/users/${userId}/status`, { is_active: isActive });
    return res.data.user;
  },
};
