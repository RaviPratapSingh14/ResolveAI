export type TicketStatus = 'OPEN' | 'IN_PROGRESS' | 'WAITING_FOR_CUSTOMER' | 'RESOLVED' | 'CLOSED';
export type TicketPriority = 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT';
export type TicketCategory = 'BILLING' | 'TECHNICAL' | 'ACCOUNT' | 'FEATURE_REQUEST' | 'SECURITY' | 'GENERAL';
export type Sentiment = 'POSITIVE' | 'NEUTRAL' | 'NEGATIVE' | 'FRUSTRATED' | 'URGENT';

export type MessageType = 'CUSTOMER_MESSAGE' | 'AGENT_REPLY' | 'INTERNAL_NOTE' | 'SYSTEM_EVENT';

export interface User {
  id: string;
  name: string;
  email: string;
  role: string;
  avatar?: string;
  department?: string;
}

export interface TicketMessage {
  id: string;
  ticketId: string;
  sender: User;
  body: string;
  messageType: MessageType;
  isInternal: boolean;
  createdAt: string;
}

export interface TicketActivity {
  id: string;
  ticketId: string;
  actor: string;
  action: string;
  details?: string;
  timestamp: string;
}

export interface AiAnalysis {
  ticketId: string;
  sentiment: Sentiment;
  sentimentScore: number; // 0.0 - 1.0
  predictedCategory: TicketCategory;
  recommendedPriority: TicketPriority;
  executiveSummary: string;
  recommendedTeam: string;
  suggestedReply: string;
  confidenceScore: number; // 0.0 - 1.0
  keyPhrases: string[];
  isFallback?: boolean;
}

export interface Ticket {
  id: string;
  ticketNumber: string;
  title: string;
  description: string;
  status: TicketStatus;
  priority: TicketPriority;
  category: TicketCategory;
  customer: User;
  assignedAgent?: User;
  assignedTeam?: string;
  sentiment: Sentiment;
  aiAnalysis?: AiAnalysis;
  createdAt: string;
  updatedAt: string;
  resolvedAt?: string;
  slaDueAt: string;
  messagesCount: number;
}

export interface TicketFilters {
  search: string;
  status: 'ALL' | TicketStatus;
  priority: 'ALL' | TicketPriority;
  category: 'ALL' | TicketCategory;
  assignedToMe?: boolean;
  sortBy?: 'createdAt' | 'priority' | 'updatedAt';
  sortOrder?: 'asc' | 'desc';
}

export interface CreateTicketPayload {
  title: string;
  description: string;
  category: TicketCategory;
  priority: TicketPriority;
  customerEmail: string;
  customerName: string;
}
