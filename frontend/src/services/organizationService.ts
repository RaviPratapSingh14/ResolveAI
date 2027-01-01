import api from './api';
import type { ApiResponse } from '../types/api';

export type SubscriptionTier = 'FREE' | 'PRO' | 'ENTERPRISE';

export interface Organization {
  id: string;
  name: string;
  slug: string;
  tier: SubscriptionTier;
  createdAt: string;
}

export interface UpdateOrganizationPayload {
  name?: string;
  tier?: SubscriptionTier;
}

export const organizationService = {
  async getCurrentOrganization(): Promise<Organization> {
    const { data } = await api.get<ApiResponse<Organization>>('/organizations/current');
    return data.data;
  },

  async updateCurrentOrganization(payload: UpdateOrganizationPayload): Promise<Organization> {
    const { data } = await api.patch<ApiResponse<Organization>>('/organizations/current', payload);
    return data.data;
  },
};
