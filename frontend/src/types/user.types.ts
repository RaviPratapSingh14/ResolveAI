export interface Organization {
  id: string;
  name: string;
  slug: string;
  tier: 'Starter' | 'Professional' | 'Enterprise';
  logoUrl?: string;
  totalMembers: number;
}

export interface NotificationItem {
  id: string;
  title: string;
  description: string;
  type: 'urgent' | 'info' | 'ai' | 'success';
  timeAgo: string;
  isRead: boolean;
  link?: string;
}

export interface TeamMember {
  id: string;
  name: string;
  email: string;
  role: 'Support Lead' | 'Senior Specialist' | 'Tier 1 Agent' | 'Billing Specialist';
  avatar: string;
  department: string;
  status: 'online' | 'busy' | 'offline';
  assignedTicketsCount: number;
  avgResolutionTime: string;
  csatScore: number;
}
