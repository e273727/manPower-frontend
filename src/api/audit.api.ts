import { apiClient } from './client';
import { AuditLogRecord, PaginatedResponse } from '../types';

export const auditApi = {
  async list(params: Record<string, unknown>) {
    const res = await apiClient.get<PaginatedResponse<AuditLogRecord>>('/audit-logs', { params });
    return res.data;
  },
};
