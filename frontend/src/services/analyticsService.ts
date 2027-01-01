import api from './api';
import type { ApiResponse } from '../types/api';

export interface DashboardStats {
  totalTickets: number;
  openTickets: number;
  pendingTickets: number;
  resolvedTickets: number;
  urgentTickets: number;
  avgResolutionTime: string;
  csatScore: number | null;
  aiAutoResolvedPercent: number;
}

export interface VolumeTrendPoint {
  date: string;
  day: string;
  incoming: number;
  resolved: number;
}

export interface CategoryPoint {
  category: string;
  count: number;
  percentage: number;
  color: string;
}

export const analyticsService = {
  async getDashboardStats(): Promise<DashboardStats> {
    const { data } = await api.get<ApiResponse<DashboardStats>>('/analytics/dashboard');
    return data.data;
  },

  async getVolumeTrends(timeframe = '7d'): Promise<VolumeTrendPoint[]> {
    const { data } = await api.get<ApiResponse<VolumeTrendPoint[]>>('/analytics/volume', {
      params: { timeframe },
    });
    return data.data;
  },

  async getCategoryDistribution(): Promise<CategoryPoint[]> {
    const { data } = await api.get<ApiResponse<CategoryPoint[]>>('/analytics/categories');
    return data.data;
  },
};
