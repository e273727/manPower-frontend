import { apiClient } from './client';
import {
  EmployeeDetail,
  EmployeeOption,
  EmployeeRecord,
  PaginatedResponse,
} from '../types';

export const employeesApi = {
  async list(params: Record<string, unknown>) {
    const res = await apiClient.get<PaginatedResponse<EmployeeRecord>>('/employees', { params });
    return res.data;
  },
  async listOptions() {
    const res = await apiClient.get<{ items: EmployeeOption[] }>('/employees/options');
    return res.data.items;
  },
  async listProjectInchargeOptions() {
    const res = await apiClient.get<{ items: EmployeeOption[] }>('/employees/options', {
      params: { project_incharge: 'true' },
    });
    return res.data.items;
  },
  async getById(id: number) {
    const res = await apiClient.get<{ employee: EmployeeDetail }>(`/employees/${id}`);
    return res.data.employee;
  },
  async create(payload: Record<string, unknown>) {
    const res = await apiClient.post<{ employee: EmployeeRecord }>('/employees', payload);
    return res.data.employee;
  },
  async update(id: number, payload: Record<string, unknown>) {
    const res = await apiClient.put<{ employee: EmployeeRecord }>(`/employees/${id}`, payload);
    return res.data.employee;
  },
  async toggleStatus(id: number, isActive: boolean) {
    const res = await apiClient.patch<{ employee: EmployeeRecord }>(`/employees/${id}/status`, {
      is_active: isActive,
    });
    return res.data.employee;
  },
  async processExit(id: number, payload: { employee_activity_status: 'RESIGNED' | 'TERMINATED'; exit_date: string }) {
    const res = await apiClient.patch<{ employee: EmployeeRecord }>(`/employees/${id}/exit`, payload);
    return res.data.employee;
  },
  async upsertSkill(id: number, payload: { skill_id: number; year_of_experience: number }) {
    await apiClient.post(`/employees/${id}/skills`, payload);
  },
  async toggleSkill(id: number, skillId: number, isActive: boolean) {
    await apiClient.patch(`/employees/${id}/skills/${skillId}/status`, { is_active: isActive });
  },
  async extendContract(
    id: number,
    payload: {
      new_contract_end_date: string;
      extension_months?: number | null;
      extension_reason?: string | null;
    },
  ) {
    await apiClient.post(`/employees/${id}/contract-extensions`, payload);
  },
};
