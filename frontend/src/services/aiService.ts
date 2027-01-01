import api from './api';
import type { ApiResponse } from '../types/api';

export interface AiAnalysis {
  id: string;
  ticketId: string;
  summary: string;
  sentiment: 'POSITIVE' | 'NEUTRAL' | 'NEGATIVE';
  recommendedPriority: 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT';
  priorityRationale: string;
  predictedCategory: string;
  suggestedReply: string;
  modelName: string;
  aiGenerated: boolean;
  fallbackReason?: string;
  requiresHumanApproval: boolean;
  approvedAt?: string;
}

export interface AiStatus {
  configured: boolean;
  enabled: boolean;
  available: boolean;
  modelName: string;
  mode: string;
}

export interface AiChatReply {
  reply: string;
  modelName: string;
  aiGenerated: boolean;
  fallbackReason?: string;
  referencedTicket?: { id: string; ticketNumber: string; title: string };
  knowledgeSources?: { documentId: string; fileName: string; excerpt: string }[];
  requiresHumanApproval: boolean;
  timestamp: string;
}

export const aiService = {
  async status(): Promise<AiStatus> {
    const { data } = await api.get<ApiResponse<AiStatus>>('/ai/status');
    return data.data;
  },
  async analyzeTicket(ticketId: string): Promise<AiAnalysis> {
    const { data } = await api.post<ApiResponse<AiAnalysis>>(`/ai/tickets/${ticketId}/analyze`);
    return data.data;
  },
  async suggestReply(ticketId: string): Promise<AiAnalysis> {
    const { data } = await api.post<ApiResponse<AiAnalysis>>(`/ai/tickets/${ticketId}/suggest-reply`, {
      tone: 'PROFESSIONAL',
    });
    return data.data;
  },
  async getAnalysis(ticketId: string): Promise<AiAnalysis | null> {
    const { data } = await api.get<ApiResponse<AiAnalysis | null>>(`/ai/tickets/${ticketId}/analysis`);
    return data.data;
  },
  async applyRecommendations(ticketId: string): Promise<void> {
    await api.post(`/ai/tickets/${ticketId}/apply-recommendations`, {
      applyPriority: true,
      applyCategory: true,
    });
  },
  async chat(message: string): Promise<AiChatReply> {
    const { data } = await api.post<ApiResponse<AiChatReply>>('/ai/assistant/chat', { message });
    return data.data;
  },
  async streamChat(message: string, onToken: (token: string) => void): Promise<AiChatReply> {
    const token = localStorage.getItem('resolveai_token');
    const response = await fetch('/api/v1/ai/assistant/chat/stream', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'text/event-stream',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify({ message }),
    });
    if (!response.ok || !response.body) {
      const body = await response.json().catch(() => null);
      throw new Error(body?.message || `AI request failed (${response.status})`);
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    let meta: Partial<AiChatReply> = {};
    let fullReply = '';
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const events = buffer.split('\n\n');
      buffer = events.pop() || '';
      for (const event of events) {
        const name = event.match(/^event:\s*(.+)$/m)?.[1]?.trim();
        const data = event.match(/^data:\s*(.+)$/m)?.[1];
        if (!name || !data) continue;
        const payload = JSON.parse(data);
        if (name === 'meta') meta = payload;
        if (name === 'token') {
          fullReply += payload.delta || '';
          if (meta.aiGenerated === true) onToken(payload.delta || '');
        }
        if (name === 'done') fullReply = payload.fullReply || fullReply;
      }
    }
    if (!fullReply) throw new Error('AI returned an empty response. Please retry.');
    const aiGenerated = meta.aiGenerated === true;
    return {
      reply: fullReply,
      modelName: meta.modelName || (aiGenerated ? 'AI provider' : 'Unverified response'),
      aiGenerated,
      fallbackReason: meta.fallbackReason || (!aiGenerated ? 'The backend did not confirm a Gemini-generated response.' : undefined),
      referencedTicket: meta.referencedTicket as AiChatReply['referencedTicket'],
      knowledgeSources: (meta.knowledgeSources || []) as AiChatReply['knowledgeSources'],
      requiresHumanApproval: true,
      timestamp: new Date().toISOString(),
    };
  },
};
