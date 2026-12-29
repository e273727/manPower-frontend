import { apiClient } from './client';
import { PaginatedResponse, ProjectDocumentRecord, ProjectRecord } from '../types';

export const projectsApi = {
  async list(params: Record<string, unknown>) {
    const res = await apiClient.get<PaginatedResponse<ProjectRecord>>('/projects', { params });
    return res.data;
  },
  async exportExcel(params: Record<string, unknown>) {
    const res = await apiClient.get<Blob>('/projects/export', {
      params,
      responseType: 'blob',
    });
    const disposition = String(res.headers['content-disposition'] || '');
    const match = /filename="([^"]+)"/.exec(disposition);
    const filename = match ? match[1] : `projects-export-${new Date().toISOString().slice(0, 10)}.xlsx`;
    return { blob: res.data, filename };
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
  async assignManager(id: number, projectManagerId: number) {
    const res = await apiClient.patch<{ project: ProjectRecord }>(`/projects/${id}/manager`, {
      project_manager_id: projectManagerId,
    });
    return res.data.project;
  },
  async listDocuments(projectId: number, params?: { is_active?: 'true' | 'false' }) {
    const res = await apiClient.get<{ items: ProjectDocumentRecord[] }>(
      `/projects/${projectId}/documents`,
      { params },
    );
    return res.data.items;
  },
  async uploadDocument(projectId: number, file: File, description?: string) {
    const formData = new FormData();
    formData.append('file', file);
    if (description && description.trim()) {
      formData.append('description', description.trim());
    }
    const res = await apiClient.post<{ document: ProjectDocumentRecord }>(
      `/projects/${projectId}/documents`,
      formData,
      {
        headers: {
          'Content-Type': undefined,
        },
      },
    );
    return res.data.document;
  },
  async fetchDocumentBlob(projectId: number, docId: number, inline = false) {
    const res = await apiClient.get<Blob>(`/projects/${projectId}/documents/${docId}/download`, {
      params: inline ? { inline: 'true' } : undefined,
      responseType: 'blob',
    });
    return res.data;
  },
  async toggleDocumentStatus(projectId: number, docId: number, isActive: boolean) {
    const res = await apiClient.patch<{ document: ProjectDocumentRecord }>(
      `/projects/${projectId}/documents/${docId}/status`,
      { is_active: isActive },
    );
    return res.data.document;
  },
};
