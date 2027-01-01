import api from './api';
import type { ApiResponse } from '../types/api';

export interface KnowledgeDocument {
  id: string;
  fileName: string;
  mediaType: string;
  sizeBytes: number;
  status: 'PROCESSING' | 'READY' | 'FAILED';
  chunkCount: number;
  errorMessage?: string;
  createdAt: string;
  updatedAt: string;
}

export interface KnowledgeAnswer {
  answer: string;
  grounded: boolean;
  sources: { documentId: string; fileName: string; excerpt: string }[];
}

export const knowledgeService = {
  async list(query = '', status = ''): Promise<KnowledgeDocument[]> {
    const { data } = await api.get<ApiResponse<KnowledgeDocument[]>>('/knowledge/documents', {
      params: { ...(query ? { q: query } : {}), ...(status ? { status } : {}) },
    });
    return data.data;
  },
  async upload(file: File, onProgress: (percent: number) => void): Promise<KnowledgeDocument> {
    const form = new FormData();
    form.append('file', file);
    const { data } = await api.post<ApiResponse<KnowledgeDocument>>('/knowledge/documents', form, {
      headers: { 'Content-Type': undefined },
      onUploadProgress: (event) => onProgress(event.total ? Math.round((event.loaded / event.total) * 100) : 0),
    });
    return data.data;
  },
  async remove(id: string): Promise<void> {
    await api.delete(`/knowledge/documents/${id}`);
  },
  async ask(question: string): Promise<KnowledgeAnswer> {
    const { data } = await api.post<ApiResponse<KnowledgeAnswer>>('/knowledge/ask', { question });
    return data.data;
  },
};
