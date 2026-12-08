import { apiClient } from './client';
import { DashboardCounts } from '../types';

export const dashboardApi = {
  async getCounts() {
    const res = await apiClient.get<{ counts: DashboardCounts }>('/dashboard/counts');
    return res.data.counts;
  },
};
