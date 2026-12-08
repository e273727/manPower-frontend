import { apiClient } from './client';
import { PaginatedResponse, ProjectRecord } from '../types';

export const projectsApi = {
  async list(params: Record<string, unknown>) {
    const res = await apiClient.get<PaginatedResponse<ProjectRecord>>('/projects', { params });
    return res.data;
  },
  async getById(id: number) {
    const res = await apiClient.get<{ project: ProjectRecord }>(`/projects/${id}`);
    return res.data.project;
  },
  async create(payload: Record<string, unknown>) {
    const res = await apiClient.post<{ project: ProjectRecord }>('/projects', payload);
    return res.data.project;
  },
  async update(id: number, payload: Record<string, unknown>) {
    const res = await apiClient.put<{ project: ProjectRecord }>(`/projects/${id}`, payload);
    return res.data.project;
  },
  async toggleStatus(id: number, isActive: boolean) {
    const res = await apiClient.patch<{ project: ProjectRecord }>(`/projects/${id}/status`, {
      is_active: isActive,
    });
    return res.data.project;
  },
};
