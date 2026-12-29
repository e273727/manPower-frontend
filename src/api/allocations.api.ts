import { apiClient } from './client';
import { AllocationRecord, EligibleEmployeeOption, PaginatedResponse } from '../types';

export const allocationsApi = {
  async list(params: Record<string, unknown>) {
    const res = await apiClient.get<PaginatedResponse<AllocationRecord>>('/allocations', { params });
    return res.data;
  },
  async getById(id: number) {
    const res = await apiClient.get<{ allocation: AllocationRecord }>(`/allocations/${id}`);
    return res.data.allocation;
  },
  async listEligibleEmployees(params?: { skill_id?: number; only_matching?: boolean }) {
    const res = await apiClient.get<{ items: EligibleEmployeeOption[] }>(
      '/allocations/eligible-employees',
      {
        params: {
          ...(params?.skill_id ? { skill_id: params.skill_id } : {}),
          ...(params?.only_matching !== undefined
            ? { only_matching: String(params.only_matching) }
            : {}),
        },
      },
    );
    return res.data.items;
  },
  async create(payload: {
    project_id: number;
    employee_id: number;
    project_role: string;
    remuneration: number | null;
    allocation_start_date: string;
    allocation_end_date: string | null;
    remarks?: string | null;
  }) {
    const res = await apiClient.post<{ allocation: AllocationRecord }>('/allocations', payload);
    return res.data.allocation;
  },
  async update(
    id: number,
    payload: {
      project_role?: string;
      remuneration?: number | null;
      allocation_start_date?: string;
      allocation_end_date?: string | null;
      remarks?: string | null;
    },
  ) {
    const res = await apiClient.patch<{ allocation: AllocationRecord }>(`/allocations/${id}`, payload);
    return res.data.allocation;
  },
  async release(id: number, allocationEndDate: string, remarks?: string | null) {
    const res = await apiClient.post<{ allocation: AllocationRecord }>(`/allocations/${id}/release`, {
      allocation_end_date: allocationEndDate,
      ...(remarks?.trim() ? { remarks: remarks.trim() } : {}),
    });
    return res.data.allocation;
  },
  async reallocate(
    id: number,
    payload: {
      release_end_date: string;
      release_remarks?: string | null;
      target_project_id: number;
      project_role: string;
      remuneration: number | null;
      allocation_start_date: string;
      allocation_end_date: string | null;
      remarks?: string | null;
    },
  ) {
    const res = await apiClient.post<{ released: AllocationRecord; created: AllocationRecord }>(
      `/allocations/${id}/reallocate`,
      payload,
    );
    return res.data;
  },
  async toggleStatus(id: number, isActive: boolean) {
    const res = await apiClient.patch<{ allocation: AllocationRecord }>(`/allocations/${id}/status`, {
      is_active: isActive,
    });
    return res.data.allocation;
  },
};
