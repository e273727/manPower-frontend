import { apiClient } from './client';
import { AuthUser } from '../types';

export const authApi = {
  async login(identifier: string, password: string): Promise<AuthUser> {
    const res = await apiClient.post<{ user: AuthUser }>('/auth/login', { identifier, password });
    return res.data.user;
  },
  async logout(): Promise<void> {
    await apiClient.post('/auth/logout');
  },
  async me(): Promise<AuthUser> {
    const res = await apiClient.get<{ user: AuthUser }>('/auth/me');
    return res.data.user;
  },
};
