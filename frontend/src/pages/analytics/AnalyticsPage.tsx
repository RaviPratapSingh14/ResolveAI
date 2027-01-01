import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { motion, useReducedMotion } from 'motion/react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  LineChart,
  Line,
  CartesianGrid,
} from 'recharts';
import {
  Clock,
  CheckCircle2,
  TrendingUp,
  Award,
  AlertCircle,
} from 'lucide-react';
import { Card } from '../../components/common/Card';
import { Badge } from '../../components/common/Badge';
import { Avatar } from '../../components/common/Avatar';
import { Skeleton } from '../../components/common/Skeleton';
import { analyticsService } from '../../services/analyticsService';
import { userService } from '../../services/userService';
import { getApiErrorMessage } from '../../utils/apiError';
import { AnimatedNumber } from '../../components/common/AnimatedNumber';

export const AnalyticsPage: React.FC = () => {
  const reduceMotion = useReducedMotion();
  const [volumeRange, setVolumeRange] = useState<'7d' | '30d'>('7d');
  const { data: stats, isLoading: statsLoading, isError: statsError, error: statsErrObj } = useQuery({
    queryKey: ['analytics-dashboard'],
    queryFn: () => analyticsService.getDashboardStats(),
  });

  const { data: volumeTrends = [], isLoading: volumeLoading, isError: volumeError, error: volumeErrObj } = useQuery({
    queryKey: ['analytics-volume', volumeRange],
    queryFn: () => analyticsService.getVolumeTrends(volumeRange),
  });

  const { data: categoryData = [], isLoading: categoriesLoading, isError: categoriesError, error: categoriesErrObj } = useQuery({
    queryKey: ['analytics-categories'],
    queryFn: () => analyticsService.getCategoryDistribution(),
  });

  const { data: agents = [], isLoading: agentsLoading, isError: agentsError, error: agentsErrObj } = useQuery({
    queryKey: ['users-agents'],
    queryFn: () => userService.getAgents(),
  });

  const performanceMetrics = [
    {
      title: 'Total Queue Volume',
      value: statsLoading ? '—' : String(stats?.totalTickets ?? 0),
      numericValue: statsLoading ? undefined : (stats?.totalTickets ?? 0),
      valueSuffix: '',
      target: `${stats?.openTickets ?? 0} currently open`,
      icon: Clock,
      color: 'text-accent-blue',
    },
    {
      title: 'Avg Resolution Time',
      value: statsLoading ? '—' : stats?.avgResolutionTime ?? '—',
      numericValue: undefined,
      valueSuffix: '',
      target: 'Mean time to resolve tickets',
      icon: TrendingUp,
      color: 'text-accent-violet',
    },
    {
      title: 'Resolution Rate',
      value: statsLoading ? '—' : stats?.totalTickets ? `${Math.round((stats.resolvedTickets / stats.totalTickets) * 100)}%` : '—',
      numericValue: !statsLoading && stats?.totalTickets ? Math.round((stats.resolvedTickets / stats.totalTickets) * 100) : undefined,
      valueSuffix: '%',
      target: `${stats?.resolvedTickets ?? 0} resolved or closed tickets`,
      icon: CheckCircle2,
      color: 'text-emerald-400',
    },
    {
      title: 'Customer Satisfaction',
      value: 'Not available',
      numericValue: undefined,
      valueSuffix: '',
      target: 'Survey responses are not collected by the current API',
      icon: Award,
      color: 'text-amber-400',
    },
  ];

  const categoryChartData = categoryData.map((c) => ({
    name: c.category.replace('_', ' '),
    count: c.count,
  }));

  return (
    <div className="space-y-8 max-w-7xl mx-auto">
      {(statsError || volumeError || categoriesError || agentsError) && (
        <div className="flex items-center gap-2 p-4 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-400">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{getApiErrorMessage(statsErrObj ?? volumeErrObj ?? categoriesErrObj ?? agentsErrObj, 'Failed to load analytics data.')}</span>
        </div>
      )}

      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
              Support Analytics
            </h1>
            <Badge variant="info" dot>
              Workspace data
            </Badge>
          </div>
          <p className="text-xs sm:text-sm text-slate-400">
            Resolution velocity, category distribution, and support specialist roster
          </p>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {performanceMetrics.map((metric, index) => {
          const Icon = metric.icon;
          return (
            <motion.div key={metric.title} initial={reduceMotion ? false : { opacity: 0, y: 7 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: reduceMotion ? 0 : 0.22, delay: reduceMotion ? 0 : index * 0.045 }}>
            <Card className="p-5 bg-slate-900/90 border-slate-800">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-medium text-slate-400">{metric.title}</span>
                <Icon className={`w-4 h-4 ${metric.color}`} />
              </div>
              {statsLoading ? (
                <Skeleton className="h-8 w-20 mb-2" />
              ) : (
                <div className="text-2xl font-extrabold text-white mb-1">{metric.numericValue !== undefined ? <AnimatedNumber value={metric.numericValue} format={(n) => `${Math.round(n)}${metric.valueSuffix}`} /> : metric.value}</div>
              )}
              <div className="text-[11px] font-medium text-slate-500 flex items-center gap-1">
                <CheckCircle2 className="w-3 h-3" />
                <span>{metric.target}</span>
              </div>
            </Card>
            </motion.div>
          );
        })}
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Daily Incoming vs Resolved Chart */}
        <Card className="p-5 sm:p-6 bg-slate-900/90 border-slate-800 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h3 className="text-sm sm:text-base font-bold text-white">Ticket Volume vs Resolution</h3>
              <p className="text-xs text-slate-400">Daily incoming and resolved counts · {volumeRange === '7d' ? 'Last 7 days' : 'Last 30 days'}</p>
            </div>
            <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5" aria-label="Ticket trend date range">
              {(['7d', '30d'] as const).map((range) => <button key={range} type="button" aria-pressed={volumeRange === range} onClick={() => setVolumeRange(range)} className={`rounded-md px-2.5 py-1 text-[11px] font-medium ${volumeRange === range ? 'bg-white text-indigo-700 shadow-sm' : 'text-slate-500 hover:text-slate-800'}`}>{range === '7d' ? '7 days' : '30 days'}</button>)}
            </div>
          </div>

          <div className="h-64 w-full">
            {volumeLoading ? (
              <Skeleton className="h-full w-full rounded-xl" />
            ) : !volumeTrends.some((point) => point.incoming > 0 || point.resolved > 0) ? (
              <div className="flex h-full items-center justify-center text-xs text-slate-500">No ticket activity in this date range</div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={volumeTrends}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E7EBF2" />
                  <XAxis dataKey="day" stroke="#68748A" fontSize={11} tickLine={false} />
                  <YAxis stroke="#68748A" fontSize={11} tickLine={false} allowDecimals={false} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#FFFFFF',
                      borderColor: '#E2E8F0',
                      borderRadius: '10px',
                      fontSize: '11px',
                      color: '#1E293B',
                    }}
                  />
                  <Line
                    isAnimationActive={!reduceMotion}
                    type="monotone"
                    dataKey="incoming"
                    name="Incoming"
                    stroke="#8B5CF6"
                    strokeWidth={2.5}
                    dot={{ fill: '#8B5CF6', r: 4 }}
                  />
                  <Line
                    isAnimationActive={!reduceMotion}
                    type="monotone"
                    dataKey="resolved"
                    name="Resolved"
                    stroke="#10B981"
                    strokeWidth={2.5}
                    dot={{ fill: '#10B981', r: 4 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            )}
          </div>
        </Card>

        {/* Category Breakdown */}
        <Card className="p-5 sm:p-6 bg-slate-900/90 border-slate-800 space-y-4">
          <div>
            <h3 className="text-sm sm:text-base font-bold text-white">
              Ticket Volume by Category
            </h3>
            <p className="text-xs text-slate-400">Distribution of tickets across support domains</p>
          </div>

          <div className="h-64 w-full">
            {categoriesLoading ? (
              <Skeleton className="h-full w-full rounded-xl" />
            ) : !categoryChartData.some((point) => point.count > 0) ? (
              <div className="flex h-full items-center justify-center text-xs text-slate-500">No ticket categories to display yet</div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={categoryChartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E7EBF2" />
                  <XAxis dataKey="name" stroke="#68748A" fontSize={11} tickLine={false} />
                  <YAxis stroke="#68748A" fontSize={11} tickLine={false} allowDecimals={false} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#FFFFFF',
                      borderColor: '#E2E8F0',
                      borderRadius: '10px',
                      fontSize: '11px',
                      color: '#1E293B',
                    }}
                  />
                  <Bar isAnimationActive={!reduceMotion} dataKey="count" name="Tickets" fill="#3B82F6" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </Card>
      </div>

      {/* Support Specialist Roster */}
      <Card className="p-5 sm:p-6 bg-slate-900/90 border-slate-800">
        <h3 className="text-sm sm:text-base font-bold text-white mb-4">
          Support Specialist Directory
        </h3>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-850/60 text-slate-400 uppercase tracking-wider text-[10px] border-b border-slate-800">
              <tr>
                <th className="py-2.5 px-4 font-semibold">Specialist</th>
                <th className="py-2.5 px-4 font-semibold">Department</th>
                <th className="py-2.5 px-4 font-semibold">Role</th>
                <th className="py-2.5 px-4 font-semibold">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60 text-slate-300">
              {agentsLoading ? (
                <tr>
                  <td colSpan={4} className="py-4 px-4">
                    <Skeleton className="h-6 w-full" />
                  </td>
                </tr>
              ) : agents.length === 0 ? <tr><td colSpan={4} className="py-8 text-center text-slate-500">No support agent accounts found.</td></tr> : (
                agents.map((member, index) => (
                  <motion.tr key={member.id} initial={reduceMotion ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: reduceMotion ? 0 : 0.2, delay: reduceMotion ? 0 : Math.min(index * 0.025, 0.18) }} className="hover:bg-slate-850/40 transition-colors">
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-2.5">
                        <Avatar
                          src={member.avatarUrl}
                          name={member.fullName}
                          size="sm"
                        />
                        <div>
                          <div className="font-semibold text-slate-100">{member.fullName}</div>
                          <div className="text-[10px] text-slate-400">{member.email}</div>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-4 font-medium text-slate-300">
                      {member.department || 'General Support'}
                    </td>
                    <td className="py-3 px-4 font-mono text-accent-violet">{member.role}</td>
                    <td className="py-3 px-4">
                      <Badge variant={member.active ? 'success' : 'default'} dot size="sm">
                        {member.active ? 'active' : 'inactive'}
                      </Badge>
                    </td>
                  </motion.tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
};
