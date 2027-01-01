import api from './api';
import type { ApiResponse, PageResponse } from '../types/api';

export type TicketStatus = 'OPEN' | 'IN_PROGRESS' | 'WAITING_FOR_CUSTOMER' | 'RESOLVED' | 'CLOSED';
export type TicketPriority = 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT';
export type TicketCategory = 'BILLING' | 'TECHNICAL' | 'ACCOUNT' | 'FEATURE_REQUEST' | 'SECURITY' | 'GENERAL';
export type Sentiment = 'POSITIVE' | 'NEUTRAL' | 'NEGATIVE' | 'FRUSTRATED' | 'URGENT';

export interface Ticket {
  id: string;
  ticketNumber: string;
  title: string;
  description: string;
  status: TicketStatus;
  priority: TicketPriority;
  category: TicketCategory;
  sentiment: Sentiment;
  customerId: string;
  customerName: string;
  customerEmail: string;
  assignedAgentId?: string;
  assignedAgentName?: string;
  assignedTeam?: string;
  createdAt: string;
  updatedAt: string;
  resolvedAt?: string;
  messagesCount: number;
}

export interface CreateTicketPayload {
  title: string;
  description: string;
  category: TicketCategory;
  priority: TicketPriority;
  customerName?: string;
  customerEmail?: string;
}

export interface TicketFilterParams {
  search?: string;
  status?: TicketStatus;
  priority?: TicketPriority;
  category?: TicketCategory;
  assignedAgentId?: string;
  page?: number;
  size?: number;
  sort?: string;
}

export interface Message {
  id: string;
  ticketId: string;
  sender: {
    id: string;
    email: string;
    firstName: string;
    lastName: string;
    fullName: string;
    role: string;
    avatarUrl?: string;
  };
  messageType: 'CUSTOMER_MESSAGE' | 'AGENT_REPLY' | 'INTERNAL_NOTE' | 'SYSTEM_EVENT';
  body: string;
  isInternal: boolean;
  createdAt: string;
}

export interface AuditLog {
  id: string;
  organizationId: string;
  userId?: string;
  userName?: string;
  entityName: string;
  entityId: string;
  action: string;
  details?: string;
  timestamp: string;
}

export const ticketService = {
  async getTickets(params: TicketFilterParams = {}): Promise<PageResponse<Ticket>> {
    const queryParams: Record<string, string> = {};
    if (params.search) queryParams.search = params.search;
    if (params.status) queryParams.status = params.status;
    if (params.priority) queryParams.priority = params.priority;
    if (params.category) queryParams.category = params.category;
    if (params.assignedAgentId) queryParams.assignedAgentId = params.assignedAgentId;
    queryParams.page = String(params.page ?? 0);
    queryParams.size = String(params.size ?? 20);
    queryParams.sort = params.sort ?? 'createdAt,desc';

    const { data } = await api.get<ApiResponse<PageResponse<Ticket>>>('/tickets', {
      params: queryParams,
    });
    return data.data;
  },

  async getTicketById(id: string): Promise<Ticket> {
    const { data } = await api.get<ApiResponse<Ticket>>(`/tickets/${id}`);
    return data.data;
  },

  async createTicket(payload: CreateTicketPayload): Promise<Ticket> {
    const { data } = await api.post<ApiResponse<Ticket>>('/tickets', payload);
    return data.data;
  },

  async updateStatus(ticketId: string, status: TicketStatus): Promise<Ticket> {
    const { data } = await api.patch<ApiResponse<Ticket>>(`/tickets/${ticketId}/status`, { status });
    return data.data;
  },

  async updatePriority(ticketId: string, priority: TicketPriority): Promise<Ticket> {
    const { data } = await api.patch<ApiResponse<Ticket>>(`/tickets/${ticketId}/priority`, { priority });
    return data.data;
  },

  async assignTicket(ticketId: string, assignedAgentId: string | null, assignedTeam?: string): Promise<Ticket> {
    const { data } = await api.post<ApiResponse<Ticket>>(`/tickets/${ticketId}/assign`, {
      assignedAgentId,
      assignedTeam,
    });
    return data.data;
  },

  async getMessages(ticketId: string): Promise<Message[]> {
    const { data } = await api.get<ApiResponse<Message[]>>(`/tickets/${ticketId}/messages`);
    return data.data;
  },

  async sendMessage(
    ticketId: string,
    body: string,
    isInternal = false
  ): Promise<Message> {
    const { data } = await api.post<ApiResponse<Message>>(`/tickets/${ticketId}/messages`, {
      body,
      isInternal,
    });
    return data.data;
  },

  async getAuditLogs(ticketId: string): Promise<AuditLog[]> {
    const { data } = await api.get<ApiResponse<AuditLog[]>>(`/tickets/${ticketId}/audit-logs`);
    return data.data;
  },
};
