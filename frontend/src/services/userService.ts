import api from './api';
import type { ApiResponse, PageResponse } from '../types/api';

export interface Agent {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  fullName: string;
  role: 'ADMIN' | 'AGENT' | 'CUSTOMER';
  organizationId?: string;
  organizationName?: string;
  department?: string;
  avatarUrl?: string;
  active: boolean;
  createdAt?: string;
}

export interface CreateAgentPayload {
  firstName: string;
  lastName: string;
  email: string;
  password: string;
  role: 'AGENT' | 'ADMIN';
  department?: string;
}

export interface UpdateUserPayload {
  firstName?: string;
  lastName?: string;
  department?: string;
  role?: 'ADMIN' | 'AGENT' | 'CUSTOMER';
  active?: boolean;
}

export const userService = {
  async getAgents(): Promise<Agent[]> {
    const { data } = await api.get<ApiResponse<Agent[]>>('/users/agents');
    return data.data;
  },

  async getUsers(params?: { page?: number; size?: number }): Promise<PageResponse<Agent>> {
    const { data } = await api.get<ApiResponse<PageResponse<Agent>>>('/users', {
      params: { size: params?.size ?? 50, page: params?.page ?? 0 },
    });
    return data.data;
  },

  async createAgent(payload: CreateAgentPayload): Promise<Agent> {
    const { data } = await api.post<ApiResponse<Agent>>('/users/agents', payload);
    return data.data;
  },

  async updateUser(userId: string, payload: UpdateUserPayload): Promise<Agent> {
    const { data } = await api.patch<ApiResponse<Agent>>(`/users/${userId}`, payload);
    return data.data;
  },
};
