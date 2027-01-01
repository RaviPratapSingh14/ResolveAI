import { TicketStatus, TicketPriority, Sentiment, TicketCategory } from '../types/ticket.types';

export const getStatusConfig = (status: TicketStatus) => {
  switch (status) {
    case 'OPEN':
      return {
        label: 'Open',
        bg: 'bg-blue-50',
        border: 'border-blue-200',
        text: 'text-blue-700',
        dot: 'bg-blue-600',
      };
    case 'IN_PROGRESS':
      return {
        label: 'In Progress',
        bg: 'bg-violet-50',
        border: 'border-violet-200',
        text: 'text-violet-700',
        dot: 'bg-violet-600',
      };
    case 'WAITING_FOR_CUSTOMER':
      return {
        label: 'Waiting on Customer',
        bg: 'bg-amber-50',
        border: 'border-amber-200',
        text: 'text-amber-800',
        dot: 'bg-amber-600',
      };
    case 'RESOLVED':
      return {
        label: 'Resolved',
        bg: 'bg-emerald-50',
        border: 'border-emerald-200',
        text: 'text-emerald-700',
        dot: 'bg-emerald-600',
      };
    case 'CLOSED':
      return {
        label: 'Closed',
        bg: 'bg-slate-100',
        border: 'border-slate-200',
        text: 'text-slate-600',
        dot: 'bg-slate-500',
      };
    default:
      return {
        label: status,
        bg: 'bg-slate-100',
        border: 'border-slate-200',
        text: 'text-slate-700',
        dot: 'bg-slate-400',
      };
  }
};

export const getPriorityConfig = (priority: TicketPriority) => {
  switch (priority) {
    case 'URGENT':
      return {
        label: 'Urgent',
        bg: 'bg-rose-50',
        border: 'border-rose-200',
        text: 'text-rose-700',
        dot: 'bg-rose-600',
      };
    case 'HIGH':
      return {
        label: 'High',
        bg: 'bg-amber-50',
        border: 'border-amber-200',
        text: 'text-amber-800',
        dot: 'bg-amber-600',
      };
    case 'MEDIUM':
      return {
        label: 'Medium',
        bg: 'bg-blue-50',
        border: 'border-blue-200',
        text: 'text-blue-700',
        dot: 'bg-blue-600',
      };
    case 'LOW':
      return {
        label: 'Low',
        bg: 'bg-slate-100',
        border: 'border-slate-200',
        text: 'text-slate-600',
        dot: 'bg-slate-500',
      };
    default:
      return {
        label: priority,
        bg: 'bg-slate-100',
        border: 'border-slate-200',
        text: 'text-slate-700',
        dot: 'bg-slate-400',
      };
  }
};

export const getSentimentConfig = (sentiment: Sentiment) => {
  switch (sentiment) {
    case 'POSITIVE':
      return {
        label: 'Positive',
        text: 'text-emerald-700',
        bg: 'bg-emerald-50',
        border: 'border-emerald-200',
        icon: '😊',
      };
    case 'NEUTRAL':
      return {
        label: 'Neutral',
        text: 'text-slate-700',
        bg: 'bg-slate-100',
        border: 'border-slate-200',
        icon: '😐',
      };
    case 'NEGATIVE':
      return {
        label: 'Negative',
        text: 'text-amber-800',
        bg: 'bg-amber-50',
        border: 'border-amber-200',
        icon: '😟',
      };
    case 'FRUSTRATED':
      return {
        label: 'Frustrated',
        text: 'text-orange-800',
        bg: 'bg-orange-50',
        border: 'border-orange-200',
        icon: '😤',
      };
    case 'URGENT':
      return {
        label: 'High Distress',
        text: 'text-rose-700',
        bg: 'bg-rose-50',
        border: 'border-rose-200',
        icon: '🚨',
      };
  }
};

export const getCategoryBadge = (category: TicketCategory) => {
  switch (category) {
    case 'TECHNICAL':
      return { label: 'Technical', text: 'text-cyan-800', bg: 'bg-cyan-50 border-cyan-200' };
    case 'BILLING':
      return { label: 'Billing', text: 'text-emerald-700', bg: 'bg-emerald-50 border-emerald-200' };
    case 'SECURITY':
      return { label: 'Security', text: 'text-rose-700', bg: 'bg-rose-50 border-rose-200' };
    case 'ACCOUNT':
      return { label: 'Account', text: 'text-violet-700', bg: 'bg-violet-50 border-violet-200' };
    case 'FEATURE_REQUEST':
      return { label: 'Feature Request', text: 'text-purple-700', bg: 'bg-purple-50 border-purple-200' };
    case 'GENERAL':
    default:
      return { label: 'General', text: 'text-slate-700', bg: 'bg-slate-100 border-slate-200' };
  }
};
