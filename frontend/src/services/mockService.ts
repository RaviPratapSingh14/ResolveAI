import {
  MOCK_TICKETS,
  MOCK_MESSAGES_MAP,
  MOCK_ACTIVITIES,
  MOCK_DASHBOARD_STATS,
  MOCK_VOLUME_TRENDS,
  MOCK_CATEGORY_DISTRIBUTION,
  MOCK_AI_INSIGHTS,
  MOCK_RECENT_ACTIVITIES,
  MOCK_CHAT_MESSAGES,
  MOCK_MEMBERS,
  CURRENT_USER,
} from './mockData';
import {
  Ticket,
  TicketFilters,
  TicketMessage,
  TicketActivity,
  CreateTicketPayload,
  TicketStatus,
  AiAnalysis,
} from '../types/ticket.types';
import { ChatMessage, AiInsight } from '../types/ai.types';
import { DashboardOverviewStats, VolumeTrendPoint, CategoryDistributionPoint, RecentActivityItem } from '../types/analytics.types';
import { TeamMember } from '../types/user.types';

// In-memory mutable state for rich interactive UX
let ticketsState: Ticket[] = [...MOCK_TICKETS];
let messagesMap: Record<string, TicketMessage[]> = { ...MOCK_MESSAGES_MAP };
let activitiesState: TicketActivity[] = [...MOCK_ACTIVITIES];
let chatHistory: ChatMessage[] = [...MOCK_CHAT_MESSAGES];

const delay = (ms = 150) => new Promise((resolve) => setTimeout(resolve, ms));

export const mockService = {
  // Ticket API methods
  async getTickets(filters?: TicketFilters): Promise<{ tickets: Ticket[]; total: number }> {
    await delay(120);
    let result = [...ticketsState];

    if (filters) {
      if (filters.search) {
        const q = filters.search.toLowerCase();
        result = result.filter(
          (t) =>
            t.title.toLowerCase().includes(q) ||
            t.ticketNumber.toLowerCase().includes(q) ||
            t.customer.name.toLowerCase().includes(q) ||
            t.customer.email.toLowerCase().includes(q)
        );
      }
      if (filters.status && filters.status !== 'ALL') {
        result = result.filter((t) => t.status === filters.status);
      }
      if (filters.priority && filters.priority !== 'ALL') {
        result = result.filter((t) => t.priority === filters.priority);
      }
      if (filters.category && filters.category !== 'ALL') {
        result = result.filter((t) => t.category === filters.category);
      }
      if (filters.assignedToMe) {
        result = result.filter((t) => t.assignedAgent?.id === CURRENT_USER.id);
      }
    }

    return { tickets: result, total: result.length };
  },

  async getTicketByNumber(ticketNumber: string): Promise<Ticket | null> {
    await delay(100);
    return ticketsState.find((t) => t.ticketNumber === ticketNumber) || ticketsState[0] || null;
  },

  async getMessages(ticketNumber: string): Promise<TicketMessage[]> {
    await delay(100);
    if (!messagesMap[ticketNumber]) {
      // Fallback initial customer message
      const ticket = ticketsState.find((t) => t.ticketNumber === ticketNumber);
      if (ticket) {
        messagesMap[ticketNumber] = [
          {
            id: `msg-${Date.now()}`,
            ticketId: ticket.id,
            sender: ticket.customer,
            body: ticket.description,
            messageType: 'CUSTOMER_MESSAGE',
            isInternal: false,
            createdAt: ticket.createdAt,
          },
        ];
      } else {
        messagesMap[ticketNumber] = [];
      }
    }
    return messagesMap[ticketNumber];
  },

  async addMessage(
    ticketNumber: string,
    body: string,
    isInternal: boolean
  ): Promise<TicketMessage> {
    await delay(150);
    const ticket = ticketsState.find((t) => t.ticketNumber === ticketNumber);
    const newMessage: TicketMessage = {
      id: `msg-${Date.now()}`,
      ticketId: ticket ? ticket.id : 'tick-unknown',
      sender: CURRENT_USER,
      body,
      messageType: isInternal ? 'INTERNAL_NOTE' : 'AGENT_REPLY',
      isInternal,
      createdAt: new Date().toISOString(),
    };

    if (!messagesMap[ticketNumber]) {
      messagesMap[ticketNumber] = [];
    }
    messagesMap[ticketNumber].push(newMessage);

    // Update ticket activity
    activitiesState.unshift({
      id: `act-${Date.now()}`,
      ticketId: ticket?.id || '',
      actor: CURRENT_USER.name,
      action: isInternal ? 'Internal Note Added' : 'Customer Reply Sent',
      details: body.slice(0, 80) + '...',
      timestamp: new Date().toISOString(),
    });

    if (ticket) {
      ticket.messagesCount += 1;
      ticket.updatedAt = new Date().toISOString();
      if (!isInternal && ticket.status === 'OPEN') {
        ticket.status = 'WAITING_FOR_CUSTOMER';
      }
    }

    return newMessage;
  },

  async updateTicketStatus(ticketNumber: string, newStatus: TicketStatus): Promise<Ticket> {
    await delay(120);
    const ticketIndex = ticketsState.findIndex((t) => t.ticketNumber === ticketNumber);
    if (ticketIndex === -1) throw new Error('Ticket not found');

    const updated = {
      ...ticketsState[ticketIndex],
      status: newStatus,
      updatedAt: new Date().toISOString(),
      resolvedAt: newStatus === 'RESOLVED' || newStatus === 'CLOSED' ? new Date().toISOString() : undefined,
    };
    ticketsState[ticketIndex] = updated;

    activitiesState.unshift({
      id: `act-${Date.now()}`,
      ticketId: updated.id,
      actor: CURRENT_USER.name,
      action: 'Status Updated',
      details: `Status transitioned to ${newStatus}`,
      timestamp: new Date().toISOString(),
    });

    return updated;
  },

  async assignTicket(ticketNumber: string, agentId: string): Promise<Ticket> {
    await delay(120);
    const ticketIndex = ticketsState.findIndex((t) => t.ticketNumber === ticketNumber);
    if (ticketIndex === -1) throw new Error('Ticket not found');

    const agent = MOCK_MEMBERS.find((m) => m.id === agentId);
    const updated = {
      ...ticketsState[ticketIndex],
      assignedAgent: agent,
      assignedTeam: agent?.department || ticketsState[ticketIndex].assignedTeam,
      updatedAt: new Date().toISOString(),
    };
    ticketsState[ticketIndex] = updated;

    activitiesState.unshift({
      id: `act-${Date.now()}`,
      ticketId: updated.id,
      actor: CURRENT_USER.name,
      action: 'Agent Assigned',
      details: `Assigned to ${agent?.name || 'Unassigned'}`,
      timestamp: new Date().toISOString(),
    });

    return updated;
  },

  async createTicket(payload: CreateTicketPayload): Promise<Ticket> {
    await delay(200);
    const newNum = `RES-${1043 + ticketsState.length}`;

    // Simulate AI Triage analysis on creation
    const isUrgent = payload.priority === 'URGENT' || payload.description.toLowerCase().includes('down') || payload.description.toLowerCase().includes('fail');
    const aiAnalysis: AiAnalysis = {
      ticketId: `tick-${Date.now()}`,
      sentiment: isUrgent ? 'FRUSTRATED' : 'NEUTRAL',
      sentimentScore: isUrgent ? 0.91 : 0.62,
      predictedCategory: payload.category,
      recommendedPriority: isUrgent ? 'URGENT' : payload.priority,
      executiveSummary: `Customer ${payload.customerName} reported: ${payload.title}. Recommended initial triage routing.`,
      recommendedTeam: payload.category === 'TECHNICAL' ? 'Infrastructure & APIs' : payload.category === 'BILLING' ? 'Finance & Invoicing' : 'Tier 1 Support',
      suggestedReply: `Hello ${payload.customerName},\n\nThank you for reaching out to ResolveAI support. We have received your inquiry regarding "${payload.title}". Our team has begun reviewing the details and will update you shortly.\n\nBest regards,\nResolveAI Support Team`,
      confidenceScore: 0.93,
      keyPhrases: payload.title.split(' ').slice(0, 4),
    };

    const newTicket: Ticket = {
      id: `tick-${Date.now()}`,
      ticketNumber: newNum,
      title: payload.title,
      description: payload.description,
      status: 'OPEN',
      priority: payload.priority,
      category: payload.category,
      customer: {
        id: `cust-${Date.now()}`,
        name: payload.customerName,
        email: payload.customerEmail,
        role: 'CUSTOMER',
      },
      assignedAgent: undefined,
      assignedTeam: aiAnalysis.recommendedTeam,
      sentiment: aiAnalysis.sentiment,
      aiAnalysis,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      slaDueAt: new Date(Date.now() + 4 * 3600 * 1000).toISOString(),
      messagesCount: 1,
    };

    ticketsState.unshift(newTicket);
    messagesMap[newNum] = [
      {
        id: `msg-${Date.now()}`,
        ticketId: newTicket.id,
        sender: newTicket.customer,
        body: payload.description,
        messageType: 'CUSTOMER_MESSAGE',
        isInternal: false,
        createdAt: newTicket.createdAt,
      },
    ];

    activitiesState.unshift({
      id: `act-${Date.now()}`,
      ticketId: newTicket.id,
      actor: payload.customerName,
      action: 'Ticket Created',
      details: `New ticket ${newNum} submitted via Customer Portal`,
      timestamp: new Date().toISOString(),
    });

    return newTicket;
  },

  async getActivities(ticketId?: string): Promise<TicketActivity[]> {
    await delay(80);
    if (ticketId) {
      return activitiesState.filter((a) => a.ticketId === ticketId);
    }
    return activitiesState;
  },

  // AI Assistant Chat methods
  async sendChatMessage(content: string): Promise<ChatMessage> {
    await delay(350); // Simulate Gemini thought generation
    const userMsg: ChatMessage = {
      id: `usr-${Date.now()}`,
      sender: 'user',
      content,
      timestamp: 'Just now',
    };
    chatHistory.push(userMsg);

    let reply = "I analyzed the support workspace. Everything looks normal across active channels.";
    let suggestedActions: any[] | undefined = undefined;
    let ticketRef: any = undefined;

    const lower = content.toLowerCase();
    if (lower.includes('res-1042') || lower.includes('webhook')) {
      reply = `**Triage Analysis for RES-1042**:\n\n• **Issue**: Production webhook 500 errors on \`order.completed\`\n• **Customer**: Sarah Jenkins (HyperFlow)\n• **Current Sentiment**: **Frustrated (92%)**\n• **Root Cause**: Deployment worker connection exhaustion.\n• **Status**: Rollback dispatched by Marcus Vance. Retries underway.\n\n**Recommended Action**: Check with Sarah Jenkins in 10 minutes to verify full ERP backlog drain.`;
      ticketRef = { id: 'tick-001', ticketNumber: 'RES-1042', title: 'Production webhook failures returning 500' };
      suggestedActions = [
        { label: 'Open Ticket RES-1042', action: 'NAVIGATE', payload: '/tickets/RES-1042' },
        { label: 'Generate Progress Follow-up', action: 'GENERATE_FOLLOWUP' },
      ];
    } else if (lower.includes('urgent') || lower.includes('priority')) {
      const urgentCount = ticketsState.filter((t) => t.priority === 'URGENT').length;
      reply = `There are currently **${urgentCount} Urgent tickets** in the queue:\n\n1. **RES-1042** (Webhook 500 failure) — SLA due in 24 mins.\n2. **RES-1038** (Suspicious IP login) — JWT sessions revoked, audit in review.\n\nBoth tickets have assigned agents. Shall I auto-draft customer status updates?`;
      suggestedActions = [
        { label: 'Filter All Urgent Tickets', action: 'FILTER_URGENT' },
        { label: 'Check SLA Timers', action: 'CHECK_SLA' },
      ];
    } else if (lower.includes('churn') || lower.includes('sentiment')) {
      reply = `**Sentiment Telemetry Report**:\n\n• 3 enterprise accounts display elevated frustration this week.\n• Highest churn indicator: **HyperFlow** due to webhook disruption.\n• **Recommendation**: Prompt Account Executive for executive reach-out post-resolution.`;
    } else {
      reply = `I have processed your query: "*${content}*". Based on 1,428 historical tickets in your workspace, your average resolution SLA is **2.4 hours** with a **98.4% compliance rate**. Let me know if you would like me to draft customer replies or query specific ticket IDs!`;
    }

    const aiMsg: ChatMessage = {
      id: `ai-${Date.now()}`,
      sender: 'assistant',
      content: reply,
      timestamp: 'Just now',
      suggestedActions,
      ticketRef,
    };
    chatHistory.push(aiMsg);
    return aiMsg;
  },

  async getChatHistory(): Promise<ChatMessage[]> {
    await delay(100);
    return chatHistory;
  },

  async clearChatHistory(): Promise<void> {
    chatHistory = [...MOCK_CHAT_MESSAGES];
  },

  // Analytics API methods
  async getDashboardOverview(): Promise<DashboardOverviewStats> {
    await delay(80);
    return {
      ...MOCK_DASHBOARD_STATS,
      openTickets: ticketsState.filter((t) => t.status === 'OPEN').length,
      pendingTickets: ticketsState.filter((t) => t.status === 'WAITING_FOR_CUSTOMER' || t.status === 'IN_PROGRESS').length,
      resolvedTickets: ticketsState.filter((t) => t.status === 'RESOLVED' || t.status === 'CLOSED').length,
      urgentTickets: ticketsState.filter((t) => t.priority === 'URGENT').length,
    };
  },

  async getVolumeTrends(_timeframe = '7D'): Promise<VolumeTrendPoint[]> {
    await delay(80);
    return MOCK_VOLUME_TRENDS;
  },

  async getCategoryDistribution(): Promise<CategoryDistributionPoint[]> {
    await delay(80);
    return MOCK_CATEGORY_DISTRIBUTION;
  },

  async getAiInsights(): Promise<AiInsight[]> {
    await delay(80);
    return MOCK_AI_INSIGHTS;
  },

  async getRecentActivities(): Promise<RecentActivityItem[]> {
    await delay(80);
    return MOCK_RECENT_ACTIVITIES;
  },

  async getTeamMembers(): Promise<TeamMember[]> {
    await delay(80);
    return MOCK_MEMBERS;
  },
};
