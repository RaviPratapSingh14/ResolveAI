import React, { useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { Link, useNavigate } from 'react-router-dom';
import { motion, useReducedMotion } from 'motion/react';
import { AnimatedNumber } from '../../components/common/AnimatedNumber';
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  BarChart,
  Bar,
  CartesianGrid,
} from 'recharts';
import {
  Ticket as TicketIcon,
  Clock,
  CheckCircle2,
  AlertTriangle,
  Flame,
  TrendingUp,
  Sparkles,
  ArrowRight,
  MessageSquare,
  Bot,
  Filter,
} from 'lucide-react';
import { analyticsService } from '../../services/analyticsService';
import { ticketService } from '../../services/ticketService';
import { Card } from '../../components/common/Card';
import { Badge } from '../../components/common/Badge';
import { Button } from '../../components/common/Button';
import { Avatar } from '../../components/common/Avatar';
import { Skeleton } from '../../components/common/Skeleton';
import { getStatusConfig, getPriorityConfig } from '../../utils/theme';
import { useAuth } from '../../context/AuthContext';
import { AlertCircle } from 'lucide-react';
import { getApiErrorMessage } from '../../utils/apiError';
import { aiService } from '../../services/aiService';
import { DEMO_TICKET_PREVIEW } from '../../services/demoData';
import { userService } from '../../services/userService';
import type { TicketStatus } from '../../services/ticketService';

export const DashboardPage: React.FC = () => {
  const navigate = useNavigate();
  const { user, canAccessStaffFeatures } = useAuth();
  const isStaff = canAccessStaffFeatures();
  const shouldReduceMotion = useReducedMotion();
  const [volumeTimeframe, setVolumeTimeframe] = useState<'7d' | '30d'>('7d');

  const { data: aiStatus, isError: aiStatusError } = useQuery({
    queryKey: ['ai-status'], queryFn: () => aiService.status(), staleTime: 60_000, retry: false,
  });

  const { data: stats, isLoading: statsLoading, isError: statsError, error: statsErrorObj } = useQuery({
    queryKey: ['analytics-dashboard'],
    queryFn: () => analyticsService.getDashboardStats(),
    enabled: isStaff,
  });

  const { data: volumeTrends = [], isLoading: volumeLoading, isError: volumeError, error: volumeErrorObj } = useQuery({
    queryKey: ['analytics-volume', volumeTimeframe],
    queryFn: () => analyticsService.getVolumeTrends(volumeTimeframe),
    enabled: isStaff,
  });

  const { data: categoryData, isError: categoryError, error: categoryErrorObj } = useQuery({
    queryKey: ['analytics-categories'],
    queryFn: () => analyticsService.getCategoryDistribution(),
    enabled: isStaff,
  });

  const { data: recentTickets, isLoading: ticketsLoading, isError: ticketsError, error: ticketsErrorObj } = useQuery({
    queryKey: ['tickets-recent', isStaff ? 'staff' : 'customer'],
    queryFn: () => ticketService.getTickets({ size: isStaff ? 5 : 20, sort: 'updatedAt,desc' }),
  });

  const customerStatusQuery = useQuery({
    queryKey: ['customer-dashboard-status-counts', user?.id],
    enabled: !isStaff && Boolean(user?.id),
    queryFn: async () => {
      const statuses: TicketStatus[] = ['OPEN', 'IN_PROGRESS', 'WAITING_FOR_CUSTOMER', 'RESOLVED', 'CLOSED'];
      const counts = await Promise.all(statuses.map(async (status) => {
        const page = await ticketService.getTickets({ status, page: 0, size: 1 });
        return [status, page.totalElements] as const;
      }));
      return Object.fromEntries(counts) as Record<TicketStatus, number>;
    },
  });

  const workloadTicketsQuery = useQuery({
    queryKey: ['dashboard-workload-tickets'],
    queryFn: () => ticketService.getTickets({ page: 0, size: 100, sort: 'updatedAt,desc' }),
    enabled: isStaff,
  });

  const agentsQuery = useQuery({
    queryKey: ['users-agents'],
    queryFn: () => userService.getAgents(),
    enabled: isStaff,
  });

  const aiInsightMutation = useMutation({
    mutationFn: () => aiService.chat([
      'Write a concise support-operations insight using only the verified metrics below.',
      'Do not infer causes, make predictions, mention SLAs, CSAT, or agent performance.',
      'If there is no meaningful pattern, say so plainly.',
      `Total tickets: ${stats?.totalTickets ?? 0}. Open: ${stats?.openTickets ?? 0}. Pending: ${stats?.pendingTickets ?? 0}. Resolved or closed: ${stats?.resolvedTickets ?? 0}. High priority: ${stats?.urgentTickets ?? 0}. Average resolution time: ${stats?.avgResolutionTime ?? 'unavailable'}.`,
    ].join(' ')),
  });

  const customerOpenCount = customerStatusQuery.data?.OPEN ?? 0;
  const customerPendingCount = (customerStatusQuery.data?.IN_PROGRESS ?? 0) + (customerStatusQuery.data?.WAITING_FOR_CUSTOMER ?? 0);
  const customerResolvedCount = (customerStatusQuery.data?.RESOLVED ?? 0) + (customerStatusQuery.data?.CLOSED ?? 0);
  const workloadTickets = workloadTicketsQuery.data?.content ?? [];
  const livePriorityTotal = workloadTicketsQuery.data?.totalElements ?? 0;
  const isDemoPriorityPreview = isStaff && !workloadTicketsQuery.isLoading && !workloadTicketsQuery.isError && livePriorityTotal === 0;
  const prioritySource = isDemoPriorityPreview
    ? DEMO_TICKET_PREVIEW.map((ticket) => ({ priority: ticket.priority.toUpperCase() }))
    : workloadTickets;
  const priorityBreakdown = [
    { name: 'Urgent', key: 'URGENT', color: '#dc4c64' },
    { name: 'High', key: 'HIGH', color: '#d88719' },
    { name: 'Medium', key: 'MEDIUM', color: '#4568e8' },
    { name: 'Low', key: 'LOW', color: '#718096' },
  ].map((priority) => ({
    ...priority,
    count: prioritySource.filter((ticket) => ticket.priority === priority.key).length,
  }));
  const activeAgents = (agentsQuery.data ?? []).filter((agent) => agent.active);
  const agentWorkload = activeAgents.map((agent) => ({
    name: agent.fullName,
    count: workloadTickets.filter((ticket) => ticket.assignedAgentId === agent.id
      && ticket.status !== 'RESOLVED' && ticket.status !== 'CLOSED').length,
  })).sort((a, b) => b.count - a.count).slice(0, 6);
  const unassignedCount = workloadTickets.filter((ticket) => !ticket.assignedAgentId
    && ticket.status !== 'RESOLVED' && ticket.status !== 'CLOSED').length;
  if (unassignedCount > 0) agentWorkload.push({ name: 'Unassigned', count: unassignedCount });

  const statCards = isStaff
    ? [
        {
          title: 'Total Tickets',
          value: statsLoading ? '—' : (stats?.totalTickets ?? 0),
          icon: TicketIcon,
          iconColor: 'text-accent-blue',
          glow: 'from-blue-500/10 to-transparent',
        },
        {
          title: 'Open Tickets',
          value: statsLoading ? '—' : stats?.openTickets ?? 0,
          icon: Clock,
          iconColor: 'text-sky-400',
          glow: 'from-sky-500/10 to-transparent',
        },
        {
          title: 'Pending Tickets',
          value: statsLoading ? '—' : stats?.pendingTickets ?? 0,
          icon: AlertTriangle,
          iconColor: 'text-amber-400',
          glow: 'from-amber-500/10 to-transparent',
        },
        {
          title: 'Resolved',
          value: statsLoading ? '—' : stats?.resolvedTickets ?? 0,
          icon: CheckCircle2,
          iconColor: 'text-emerald-400',
          glow: 'from-emerald-500/10 to-transparent',
        },
        {
          title: 'High or Urgent Tickets',
          value: statsLoading ? '—' : stats?.urgentTickets ?? 0,
          icon: Flame,
          iconColor: 'text-rose-400',
          glow: 'from-rose-500/10 to-transparent',
        },
        {
          title: 'Avg Resolution',
          value: statsLoading ? '—' : stats?.avgResolutionTime ?? '—',
          icon: TrendingUp,
          iconColor: 'text-accent-violet',
          glow: 'from-violet-500/10 to-transparent',
        },
      ]
    : [
        {
          title: 'My Tickets',
          value: ticketsLoading ? '—' : (recentTickets?.totalElements ?? 0),
          icon: TicketIcon,
          iconColor: 'text-accent-blue',
          glow: 'from-blue-500/10 to-transparent',
        },
        {
          title: 'Open',
          value: ticketsLoading ? '—' : customerOpenCount,
          icon: Clock,
          iconColor: 'text-sky-400',
          glow: 'from-sky-500/10 to-transparent',
        },
        {
          title: 'In Progress',
          value: ticketsLoading ? '—' : customerPendingCount,
          icon: AlertTriangle,
          iconColor: 'text-amber-400',
          glow: 'from-amber-500/10 to-transparent',
        },
        {
          title: 'Resolved',
          value: ticketsLoading ? '—' : customerResolvedCount,
          icon: CheckCircle2,
          iconColor: 'text-emerald-400',
          glow: 'from-emerald-500/10 to-transparent',
        },
      ];

  const containerVariants = {
    hidden: { opacity: 0 },
    show: {
      opacity: 1,
      transition: { staggerChildren: shouldReduceMotion ? 0 : 0.05 },
    },
  };

  const itemVariants = {
    hidden: { opacity: 0, y: shouldReduceMotion ? 0 : 10 },
    show: { opacity: 1, y: 0, transition: { duration: 0.25 } },
  };

  const chartXKey = volumeTimeframe === '7d' ? 'day' : 'date';

  return (
    <div className="space-y-8 max-w-7xl mx-auto">
      {(statsError || ticketsError || volumeError || categoryError || customerStatusQuery.isError || workloadTicketsQuery.isError || agentsQuery.isError) && (
        <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-400 text-xs">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>
            {getApiErrorMessage(
              statsErrorObj ?? ticketsErrorObj ?? volumeErrorObj ?? categoryErrorObj
                ?? customerStatusQuery.error ?? workloadTicketsQuery.error ?? agentsQuery.error,
              'Failed to load dashboard data. Please ensure the backend server is running.'
            )}
          </span>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
              {isStaff ? 'Support Operations Overview' : 'Customer Support Portal'}
            </h1>
            <Badge variant={aiStatus?.available ? 'success' : 'warning'} dot>
              {aiStatusError ? 'AI status unavailable' : !aiStatus ? 'Checking AI' : aiStatus.available ? 'AI available' : aiStatus.configured && aiStatus.enabled ? 'AI not verified' : 'AI setup needed'}
            </Badge>
          </div>
          <p className="text-xs sm:text-sm text-slate-400">
            Welcome back, <span className="text-white font-medium">{user?.firstName}</span>.{' '}
            {isStaff ? "Here's your live support queue." : 'Track your support requests and conversations.'}
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => navigate('/tickets')}
            leftIcon={<Filter className="w-3.5 h-3.5" />}
          >
            {isStaff ? 'Manage Queue' : 'View My Tickets'}
          </Button>
          <Button
            variant="primary"
            size="sm"
            onClick={() => navigate('/ai-assistant')}
            leftIcon={<Sparkles className="w-3.5 h-3.5" />}
          >
            Ask AI Assistant
          </Button>
        </div>
      </div>

      {/* Stats Cards */}
      <motion.div
        variants={containerVariants}
        initial="hidden"
        animate="show"
        className={`grid grid-cols-1 sm:grid-cols-2 ${
          isStaff ? 'lg:grid-cols-3 xl:grid-cols-6' : 'lg:grid-cols-4'
        } gap-4`}
      >
        {statCards.map((stat) => {
          const Icon = stat.icon;
          const isCardLoading = isStaff ? statsLoading : ticketsLoading || customerStatusQuery.isLoading;
          return (
            <motion.div key={stat.title} variants={itemVariants}>
              <Card hoverEffect className="flex min-h-[112px] items-start justify-between gap-3 p-4 bg-white">
                <div className="min-w-0">
                  <span className="text-xs font-medium text-slate-500">{stat.title}</span>
                {isCardLoading ? (
                  <Skeleton className="h-7 w-20 mb-1" />
                ) : (
                    <div className="mt-2 text-2xl font-bold tracking-tight text-white">
                    {typeof stat.value === 'number' ? <AnimatedNumber value={stat.value} /> : stat.value}
                  </div>
                )}
                </div>
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-indigo-50"><Icon className={`h-4 w-4 ${stat.iconColor}`} /></span>
              </Card>
            </motion.div>
          );
        })}
      </motion.div>

      {/* Staff-only Charts & AI Ops Summary */}
      {isStaff && (
        <>
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Volume Trend */}
        <Card className="lg:col-span-2 p-5 sm:p-6 bg-slate-900/90">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
            <div>
              <h3 className="text-sm sm:text-base font-bold text-white">
                Ticket activity
              </h3>
              <p className="text-xs text-slate-400">Tickets created and resolved over time · UTC</p>
            </div>

            <div className="flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 p-1 text-xs" aria-label="Activity date range">
              {(['7d', '30d'] as const).map((tf) => (
                <button
                  key={tf}
                  type="button"
                  aria-pressed={volumeTimeframe === tf}
                  onClick={() => setVolumeTimeframe(tf)}
                  className={`px-3 py-1 rounded-lg font-medium transition-colors ${
                    volumeTimeframe === tf
                      ? 'bg-white text-indigo-700 shadow-sm'
                      : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  {tf === '7d' ? '7 Days' : '30 Days'}
                </button>
              ))}
            </div>
          </div>

          <div className="h-64 sm:h-72 w-full">
            {volumeLoading ? (
              <Skeleton className="h-full w-full rounded-xl" />
            ) : (
              !volumeTrends.some((point) => point.incoming > 0 || point.resolved > 0) ? <div className="flex h-full flex-col items-center justify-center text-center text-xs text-slate-500"><Bot className="mb-2 h-8 w-8 text-slate-300" /><span>No ticket activity in this range</span></div> : <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={volumeTrends} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <defs>
                    <linearGradient id="receivedGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#4568E8" stopOpacity={0.25} />
                      <stop offset="95%" stopColor="#4568E8" stopOpacity={0.0} />
                    </linearGradient>
                    <linearGradient id="resolvedGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#10B981" stopOpacity={0.4} />
                      <stop offset="95%" stopColor="#10B981" stopOpacity={0.0} />
                    </linearGradient>
                  </defs>
                  <XAxis
                    dataKey={chartXKey}
                    stroke="#68748A"
                    fontSize={11}
                    tickLine={false}
                    axisLine={{ stroke: '#E2E8F0' }}
                  />
                  <YAxis
                    stroke="#68748A"
                    fontSize={11}
                    tickLine={false}
                    axisLine={{ stroke: '#E2E8F0' }}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#FFFFFF',
                      borderColor: '#E2E8F0',
                      borderRadius: '12px',
                      fontSize: '12px',
                      color: '#1E293B',
                      boxShadow: '0 8px 24px rgba(24,39,75,0.12)',
                    }}
                  />
                  <Area
                    isAnimationActive={!shouldReduceMotion}
                    type="monotone"
                    dataKey="incoming"
                    name="Received"
                    stroke="#4568E8"
                    strokeWidth={2.5}
                    fillOpacity={1}
                    fill="url(#receivedGrad)"
                  />
                  <Area
                    isAnimationActive={!shouldReduceMotion}
                    type="monotone"
                    dataKey="resolved"
                    name="Resolved"
                    stroke="#10B981"
                    strokeWidth={2.5}
                    fillOpacity={1}
                    fill="url(#resolvedGrad)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </div>
          <div className="flex items-center justify-center gap-6 mt-3 text-xs text-slate-400">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-[#4568e8]" />
              <span>Received</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 shadow-[0_0_6px_#10B981]" />
              <span>Resolved</span>
            </div>
          </div>
        </Card>

        {/* Category Distribution Donut */}
        <Card className="p-5 sm:p-6 bg-slate-900/90 flex flex-col justify-between">
          <div>
            <h3 className="text-sm sm:text-base font-bold text-white mb-1">Category Distribution</h3>
            <p className="text-xs text-slate-400">Incoming tickets segmented by domain</p>
          </div>

          <div className="relative h-48 w-full my-2 flex items-center justify-center">
            {categoryData && categoryData.some((item) => item.count > 0) ? (
              <>
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={categoryData}
                      cx="50%"
                      cy="50%"
                      innerRadius={55}
                      outerRadius={80}
                      paddingAngle={4}
                      dataKey="count"
                      nameKey="category"
                    >
                      {categoryData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.color} stroke="#FFFFFF" strokeWidth={2} />
                      ))}
                    </Pie>
                    <Tooltip
                      formatter={(value, name) => [value, name]}
                      contentStyle={{
                        backgroundColor: '#FFFFFF',
                        borderColor: '#E2E8F0',
                        borderRadius: '10px',
                        fontSize: '11px',
                        color: '#1E293B',
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>
                <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                  <span className="text-xl font-bold text-white">{stats?.totalTickets ?? 0}</span>
                  <span className="text-[10px] text-slate-400">Total</span>
                </div>
              </>
            ) : (
              <div className="text-center text-slate-500 text-xs">
                <Bot className="w-10 h-10 mx-auto mb-2 text-slate-600" />
                No ticket data yet
              </div>
            )}
          </div>

          <div className="space-y-1.5 pt-2 border-t border-slate-800">
            {categoryData?.map((item) => (
              <div key={item.category} className="flex items-center justify-between text-xs">
                <div className="flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full" style={{ backgroundColor: item.color }} />
                  <span className="text-slate-300 capitalize">{item.category.replace('_', ' ')}</span>
                </div>
                <div className="flex items-center gap-2 text-slate-400 font-mono text-[11px]">
                  <span>{item.count}</span>
                  <span>({item.percentage}%)</span>
                </div>
              </div>
            ))}
          </div>
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <Card className="p-5 sm:p-6">
          <div className="mb-4 flex flex-wrap items-start justify-between gap-2">
            <div><h3 className="text-sm font-bold text-white">Ticket priority breakdown</h3><p className="mt-1 text-xs text-slate-500">{isDemoPriorityPreview ? 'Sample only · not live workspace data' : `Latest ${workloadTickets.length} updated tickets${livePriorityTotal > workloadTickets.length ? ` of ${livePriorityTotal}` : ''}`}</p></div>
            {isDemoPriorityPreview && <Badge variant="warning" size="sm">Demo data</Badge>}
          </div>
          {workloadTicketsQuery.isLoading ? <Skeleton className="h-48 w-full" /> : workloadTicketsQuery.isError ? <p className="py-14 text-center text-xs text-slate-500">Priority distribution is unavailable.</p> : prioritySource.length === 0 ? <p className="py-14 text-center text-xs text-slate-500">No ticket priorities to display yet.</p> : <ResponsiveContainer width="100%" height={210}>
            <BarChart data={priorityBreakdown} layout="vertical" margin={{ top: 2, right: 18, left: 8, bottom: 2 }}>
              <CartesianGrid horizontal={false} stroke="#E7EBF2" />
              <XAxis type="number" allowDecimals={false} tick={{ fontSize: 10, fill: '#68748A' }} axisLine={{ stroke: '#E7EBF2' }} tickLine={false} />
              <YAxis type="category" dataKey="name" width={64} tick={{ fontSize: 11, fill: '#475569' }} axisLine={false} tickLine={false} />
              <Tooltip cursor={{ fill: '#F5F7FB' }} contentStyle={{ background: '#fff', border: '1px solid #E2E8F0', borderRadius: 8, fontSize: 12 }} />
              <Bar isAnimationActive={!shouldReduceMotion} dataKey="count" name="Tickets" radius={[0, 5, 5, 0]}>{priorityBreakdown.map((item) => <Cell key={item.key} fill={item.color} />)}</Bar>
            </BarChart>
          </ResponsiveContainer>}
        </Card>

        <Card className="p-5 sm:p-6">
          <div className="mb-4"><h3 className="text-sm font-bold text-white">Agent workload</h3><p className="mt-1 text-xs text-slate-500">Unresolved assignments in the latest {workloadTickets.length} updated tickets</p></div>
          {workloadTicketsQuery.isLoading || agentsQuery.isLoading ? <Skeleton className="h-48 w-full" /> : workloadTicketsQuery.isError || agentsQuery.isError ? <p className="py-14 text-center text-xs text-slate-500">Agent workload is unavailable.</p> : activeAgents.length === 0 ? <p className="py-14 text-center text-xs text-slate-500">No active support agents were returned by the team service.</p> : agentWorkload.every((agent) => agent.count === 0) ? <p className="py-14 text-center text-xs text-slate-500">No assigned unresolved tickets in this ticket sample.</p> : <ResponsiveContainer width="100%" height={Math.max(190, agentWorkload.length * 34)}>
            <BarChart data={agentWorkload} layout="vertical" margin={{ top: 2, right: 18, left: 8, bottom: 2 }}>
              <CartesianGrid horizontal={false} stroke="#E7EBF2" />
              <XAxis type="number" allowDecimals={false} tick={{ fontSize: 10, fill: '#68748A' }} axisLine={{ stroke: '#E7EBF2' }} tickLine={false} />
              <YAxis type="category" dataKey="name" width={112} tick={{ fontSize: 10, fill: '#475569' }} axisLine={false} tickLine={false} />
              <Tooltip cursor={{ fill: '#F5F7FB' }} contentStyle={{ background: '#fff', border: '1px solid #E2E8F0', borderRadius: 8, fontSize: 12 }} />
              <Bar isAnimationActive={!shouldReduceMotion} dataKey="count" name="Unresolved tickets" fill="#6179E8" radius={[0, 5, 5, 0]} />
            </BarChart>
          </ResponsiveContainer>}
        </Card>
      </div>

      {/* AI insight is explicitly user-triggered and labeled with the backend response mode. */}
      <Card className="border-indigo-100 bg-gradient-to-br from-white to-indigo-50/50 p-5 sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg border border-indigo-100 bg-indigo-50 text-indigo-700"><Sparkles className="h-4 w-4" /></span>
            <div>
              <div className="flex flex-wrap items-center gap-2"><h3 className="text-sm font-bold text-white">AI operations insight</h3><Badge variant={aiStatus?.available ? 'success' : 'warning'} size="sm">{aiStatus?.available ? 'Gemini available' : 'Fallback may be used'}</Badge></div>
              <p className="mt-1 text-xs text-slate-500">Generated on request from the current workspace ticket metrics.</p>
            </div>
          </div>
          <Button type="button" variant="secondary" size="sm" isLoading={aiInsightMutation.isPending} disabled={statsLoading || !stats} onClick={() => aiInsightMutation.mutate()} leftIcon={<Sparkles className="h-3.5 w-3.5" />}>
            {aiInsightMutation.data ? 'Regenerate insight' : 'Generate insight'}
          </Button>
        </div>
        <div className="mt-4 rounded-lg border border-slate-200 bg-white/90 p-4">
          {aiInsightMutation.isError ? <div role="alert" className="text-xs text-rose-700">{getApiErrorMessage(aiInsightMutation.error, 'The AI insight could not be generated. No response was returned.')}</div>
            : aiInsightMutation.data ? <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2"><Badge variant={aiInsightMutation.data.aiGenerated ? 'purple' : 'warning'} dot>{aiInsightMutation.data.aiGenerated ? aiInsightMutation.data.modelName : 'Rule-based fallback'}</Badge><span className="text-[10px] text-slate-500">AI output can be incomplete; verify against the ticket data.</span></div>
              <p className="whitespace-pre-wrap text-sm leading-6 text-slate-700">{aiInsightMutation.data.reply}</p>
              {aiInsightMutation.data.knowledgeSources?.length ? <div className="border-t border-slate-100 pt-3"><p className="mb-2 text-[10px] font-semibold uppercase tracking-wide text-slate-500">Retrieved knowledge sources</p><div className="flex flex-wrap gap-2">{aiInsightMutation.data.knowledgeSources.map((source) => <Badge key={source.documentId} variant="info" size="sm">{source.fileName}</Badge>)}</div></div> : null}
            </div> : <p className="text-xs text-slate-500">No insight has been generated. Use the action above to request one; if Gemini is unavailable, the response will be labeled as fallback.</p>}
        </div>
      </Card>
        </>
      )}

      {/* Recent Tickets */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-2 p-5 sm:p-6 bg-slate-900/90">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm sm:text-base font-bold text-white">Recent customer conversations</h3>
              <p className="text-xs text-slate-400">Ticket threads with the latest updates</p>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => navigate('/tickets')}
              rightIcon={<ArrowRight className="w-3.5 h-3.5" />}
            >
              View All
            </Button>
          </div>

          <div className="overflow-x-auto -mx-5 sm:mx-0">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-850/60 text-slate-400 uppercase tracking-wider text-[10px] border-b border-slate-800">
                <tr>
                  <th className="py-2.5 px-4 font-semibold">Ticket</th>
                  <th className="py-2.5 px-4 font-semibold">Customer</th>
                  <th className="py-2.5 px-4 font-semibold">Priority</th>
                  <th className="py-2.5 px-4 font-semibold">Status</th>
                  <th className="py-2.5 px-4 font-semibold text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 text-slate-300">
                {ticketsLoading
                  ? Array.from({ length: 4 }).map((_, i) => (
                      <tr key={i}>
                        <td colSpan={5} className="py-3 px-4">
                          <Skeleton className="h-4 w-full" />
                        </td>
                      </tr>
                    ))
                  : (recentTickets?.content ?? []).slice(0, 5).map((ticket) => {
                      const statusCfg = getStatusConfig(ticket.status);
                      const priorityCfg = getPriorityConfig(ticket.priority);
                      return (
                        <tr
                          key={ticket.id}
                          className="hover:bg-slate-850/50 transition-colors group"
                        >
                          <td className="py-3 px-4">
                            <Link to={`/tickets/${ticket.ticketNumber}`} className="font-mono text-accent-violet font-semibold text-[11px]">{ticket.ticketNumber}</Link>
                            <Link to={`/tickets/${ticket.ticketNumber}`} className="block text-slate-200 font-medium truncate max-w-[200px] group-hover:text-accent-blue transition-colors">{ticket.title}</Link>
                            <span className="mt-1 inline-flex items-center gap-1 text-[10px] text-slate-500"><MessageSquare className="h-3 w-3" />{ticket.messagesCount} messages</span>
                          </td>
                          <td className="py-3 px-4">
                            <div className="flex items-center gap-2">
                              <Avatar name={ticket.customerName} size="xs" />
                              <div className="truncate max-w-[110px]">
                                <div className="text-slate-200 font-medium truncate">{ticket.customerName}</div>
                                <div className="text-[10px] text-slate-400 truncate">{ticket.customerEmail}</div>
                              </div>
                            </div>
                          </td>
                          <td className="py-3 px-4">
                            <span
                              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold border ${priorityCfg.bg} ${priorityCfg.border} ${priorityCfg.text}`}
                            >
                              <span className={`w-1.5 h-1.5 rounded-full ${priorityCfg.dot}`} />
                              {priorityCfg.label}
                            </span>
                          </td>
                          <td className="py-3 px-4">
                            <span
                              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold border ${statusCfg.bg} ${statusCfg.border} ${statusCfg.text}`}
                            >
                              <span className={`w-1.5 h-1.5 rounded-full ${statusCfg.dot}`} />
                              {statusCfg.label}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-right">
                            <ArrowRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-white inline-block transition-transform group-hover:translate-x-0.5" />
                          </td>
                        </tr>
                      );
                    })}
                {!ticketsLoading && (recentTickets?.content?.length ?? 0) === 0 && !ticketsError && (
                  isStaff ? <>
                    <tr><td colSpan={5} className="px-4 py-3"><div className="flex flex-wrap items-center justify-between gap-2"><span className="text-xs font-medium text-slate-600">No live tickets yet. Here are sample records to preview the workspace.</span><Badge variant="warning" size="sm">Demo data</Badge></div></td></tr>
                    {DEMO_TICKET_PREVIEW.slice(0, 3).map((ticket) => <tr key={ticket.id} className="bg-amber-50/40">
                      <td className="py-3 px-4"><div className="font-mono text-slate-500 font-semibold text-[11px]">{ticket.id}</div><div className="text-slate-700 font-medium truncate max-w-[200px]">{ticket.subject}</div></td>
                      <td className="py-3 px-4"><div className="flex items-center gap-2"><Avatar name={ticket.customer} size="xs" /><div className="truncate max-w-[110px]"><div className="text-slate-700 font-medium truncate">{ticket.customer}</div><div className="text-[10px] text-slate-500 truncate">{ticket.email}</div></div></div></td>
                      <td className="py-3 px-4 text-xs text-slate-600">{ticket.priority}</td><td className="py-3 px-4 text-xs text-slate-600">{ticket.status}</td><td className="py-3 px-4 text-right text-[11px] text-slate-500">{ticket.updated}</td>
                    </tr>)}
                  </> : <tr><td colSpan={5} className="py-10 text-center text-xs text-slate-500"><TicketIcon className="mx-auto mb-2 h-8 w-8 text-slate-300" />You have no tickets yet. Create a request when you need help.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </Card>

        <Card className="p-5 sm:p-6">
          <div className="mb-4"><h3 className="text-sm sm:text-base font-bold text-white">Recent ticket activity</h3><p className="mt-1 text-xs text-slate-500">Sorted by last update</p></div>
          {isStaff && workloadTicketsQuery.isLoading ? <div className="space-y-3">{Array.from({ length: 4 }).map((_, index) => <Skeleton key={index} className="h-9 w-full" />)}</div>
            : isStaff && workloadTicketsQuery.isError ? <p className="py-8 text-center text-xs text-slate-500">Ticket activity is unavailable.</p>
            : isStaff && workloadTickets.length > 0 ? <div className="space-y-1">{workloadTickets.slice(0, 5).map((ticket) => {
              const status = getStatusConfig(ticket.status);
              return <Link key={ticket.id} to={`/tickets/${ticket.ticketNumber}`} className="flex items-start gap-3 rounded-lg px-2 py-2.5 transition hover:bg-slate-50">
                <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${status.dot}`} />
                <span className="min-w-0 flex-1"><span className="block truncate text-xs font-semibold text-slate-700">{ticket.title}</span><span className="mt-1 flex flex-wrap items-center gap-1.5 text-[10px] text-slate-500">{ticket.ticketNumber}<span aria-hidden="true">·</span>{ticket.assignedAgentName || 'Unassigned'}<span aria-hidden="true">·</span>{new Date(ticket.updatedAt).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}</span></span>
                <Badge variant={ticket.status === 'RESOLVED' || ticket.status === 'CLOSED' ? 'success' : ticket.status === 'WAITING_FOR_CUSTOMER' ? 'warning' : 'info'} size="sm">{status.label}</Badge>
              </Link>;
            })}</div>
            : isStaff ? <p className="py-8 text-center text-xs text-slate-500">No live ticket activity yet.</p>
            : <div className="space-y-2 rounded-lg bg-slate-50 p-4"><p className="text-xs font-semibold text-slate-700">Your ticket status</p><p className="text-xs text-slate-500">{customerOpenCount} open · {customerPendingCount} in progress or waiting · {customerResolvedCount} resolved or closed</p></div>}
        </Card>
      </div>
    </div>
  );
};
