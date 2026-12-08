import { apiClient } from './client';
import { MasterItem, MasterType } from '../types';

export const mastersApi = {
  async list(type: MasterType, params?: Record<string, unknown>) {
    const res = await apiClient.get<{ items: MasterItem[] }>(`/masters/${type}`, { params });
    return res.data.items;
  },
  async create(type: MasterType, payload: { name: string; department_id?: number }) {
    const res = await apiClient.post<{ item: MasterItem }>(`/masters/${type}`, payload);
    return res.data.item;
  },
  async update(type: MasterType, id: number, payload: { name: string; department_id?: number }) {
    const res = await apiClient.put<{ item: MasterItem }>(`/masters/${type}/${id}`, payload);
    return res.data.item;
  },
  async toggleStatus(type: MasterType, id: number, isActive: boolean) {
    const res = await apiClient.patch<{ item: MasterItem }>(`/masters/${type}/${id}/status`, {
      is_active: isActive,
    });
    return res.data.item;
  },
};
