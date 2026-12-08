import { apiClient } from './client';
import {
  PaginatedResponse,
  RequisitionApprovalRecord,
  RequisitionFieldsPayload,
  RequisitionRecord,
} from '../types';

export const requisitionsApi = {
  async list(params: Record<string, unknown>) {
    const res = await apiClient.get<PaginatedResponse<RequisitionRecord>>('/requisitions', { params });
    return res.data;
  },
  async getById(id: number) {
    const res = await apiClient.get<{ requisition: RequisitionRecord }>(`/requisitions/${id}`);
    return res.data.requisition;
  },
  async create(payload: RequisitionFieldsPayload & { project_id: number }) {
    const res = await apiClient.post<{ requisition: RequisitionRecord }>('/requisitions', payload);
    return res.data.requisition;
  },
  async update(id: number, payload: Partial<RequisitionFieldsPayload>) {
    const res = await apiClient.patch<{ requisition: RequisitionRecord }>(`/requisitions/${id}`, payload);
    return res.data.requisition;
  },
  async cancel(id: number) {
    const res = await apiClient.post<{ requisition: RequisitionRecord }>(`/requisitions/${id}/cancel`);
    return res.data.requisition;
  },
  async decide(id: number, payload: { decision: 'APPROVED' | 'REJECTED'; comments?: string | null }) {
    const res = await apiClient.post<{ requisition: RequisitionRecord }>(`/requisitions/${id}/decision`, payload);
    return res.data.requisition;
  },
  async getApprovals(id: number) {
    const res = await apiClient.get<{ items: RequisitionApprovalRecord[] }>(`/requisitions/${id}/approvals`);
    return res.data.items;
  },
  async toggleStatus(id: number, isActive: boolean) {
    const res = await apiClient.patch<{ requisition: RequisitionRecord }>(`/requisitions/${id}/status`, {
      is_active: isActive,
    });
    return res.data.requisition;
  },
};
