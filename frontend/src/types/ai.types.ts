import { TicketCategory } from './ticket.types';

export interface ChatMessage {
  id: string;
  sender: 'user' | 'assistant' | 'system';
  content: string;
  timestamp: string;
  suggestedActions?: {
    label: string;
    action: string;
    payload?: any;
  }[];
  ticketRef?: {
    id: string;
    ticketNumber: string;
    title: string;
  };
}

export interface AiInsight {
  id: string;
  title: string;
  summary: string;
  severity: 'high' | 'medium' | 'low';
  category: TicketCategory;
  affectedCount: number;
  recommendedAction: string;
  timestamp: string;
}

export interface AiPromptTemplate {
  id: string;
  label: string;
  prompt: string;
  category: string;
}
