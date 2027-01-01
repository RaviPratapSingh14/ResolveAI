export interface VolumeTrendPoint {
  date: string;
  received: number;
  resolved: number;
  urgent: number;
}

export interface CategoryDistributionPoint {
  name: string;
  count: number;
  percentage: number;
  color: string;
}

export interface RecentActivityItem {
  id: string;
  type: 'ticket_created' | 'ticket_resolved' | 'ai_triage' | 'message_sent' | 'status_changed';
  actor: string;
  actorAvatar?: string;
  target: string;
  targetId: string;
  timeAgo: string;
  details?: string;
}

export interface DashboardOverviewStats {
  totalTickets: number;
  totalTicketsChange: number;
  openTickets: number;
  openTicketsChange: number;
  pendingTickets: number;
  pendingTicketsChange: number;
  resolvedTickets: number;
  resolvedTicketsChange: number;
  urgentTickets: number;
  urgentTicketsChange: number;
  avgResolutionHours: number;
  avgResolutionChangeHours: number;
  slaComplianceRate: number;
}
