import React, { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  Search,
  Plus,
  Sparkles,
  MessageSquare,
  ChevronLeft,
  ChevronRight,
  User as UserIcon,
  AlertCircle,
} from 'lucide-react';
import { ticketService } from '../../services/ticketService';
import type { TicketStatus, TicketPriority, TicketCategory, CreateTicketPayload } from '../../services/ticketService';
import { Card } from '../../components/common/Card';
import { Button } from '../../components/common/Button';
import { Avatar } from '../../components/common/Avatar';
import { Modal } from '../../components/common/Modal';
import { Input } from '../../components/common/Input';
import { Select } from '../../components/common/Select';
import { Tabs } from '../../components/common/Tabs';
import { Skeleton } from '../../components/common/Skeleton';
import { getStatusConfig, getPriorityConfig, getSentimentConfig, getCategoryBadge } from '../../utils/theme';
import { useAuth } from '../../context/AuthContext';
import { getApiErrorMessage } from '../../utils/apiError';
import { userService } from '../../services/userService';
import { DEMO_TICKET_PREVIEW } from '../../services/demoData';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';

const PAGE_SIZE = 20;

export const TicketsPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const queryClient = useQueryClient();
  const { user, canAccessStaffFeatures } = useAuth();
  const isStaff = canAccessStaffFeatures();
  const reduceMotion = useReducedMotion();

  // Filter state
  const [searchQuery, setSearchQuery] = useState(searchParams.get('search') ?? '');
  const initialStatus = searchParams.get('status');
  const validStatuses: TicketStatus[] = ['OPEN', 'IN_PROGRESS', 'WAITING_FOR_CUSTOMER', 'RESOLVED', 'CLOSED'];
  const [statusFilter, setStatusFilter] = useState<'ALL' | TicketStatus>(
    validStatuses.includes(initialStatus as TicketStatus) ? initialStatus as TicketStatus : 'ALL'
  );
  const [priorityFilter, setPriorityFilter] = useState<'ALL' | TicketPriority>('ALL');
  const [categoryFilter, setCategoryFilter] = useState<'ALL' | TicketCategory>('ALL');
  const [assignedToMe, setAssignedToMe] = useState(false);
  const [assignedAgentId, setAssignedAgentId] = useState('');
  const [sortOrder, setSortOrder] = useState('createdAt,desc');
  const [currentPage, setCurrentPage] = useState(0); // 0-indexed for backend

  useEffect(() => {
    const paramSearch = searchParams.get('search');
    if (paramSearch !== null) {
      setSearchQuery(paramSearch);
      setCurrentPage(0);
    }
  }, [searchParams]);

  // Create Ticket modal
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newCustomerName, setNewCustomerName] = useState('');
  const [newCustomerEmail, setNewCustomerEmail] = useState('');
  const [newCategory, setNewCategory] = useState<TicketCategory>('TECHNICAL');
  const [newPriority, setNewPriority] = useState<TicketPriority>('MEDIUM');
  const [newDescription, setNewDescription] = useState('');
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [createError, setCreateError] = useState('');

  useEffect(() => {
    const requestedStatus = searchParams.get('status');
    setStatusFilter(validStatuses.includes(requestedStatus as TicketStatus) ? requestedStatus as TicketStatus : 'ALL');
    if (searchParams.get('create') === 'true') {
      setIsCreateModalOpen(true);
      const nextParams = new URLSearchParams(searchParams);
      nextParams.delete('create');
      setSearchParams(nextParams, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  // Query
  const queryKey = ['tickets', statusFilter, priorityFilter, categoryFilter, assignedToMe, currentPage, searchQuery];
  const { data: agents = [] } = useQuery({
    queryKey: ['users-agents'], queryFn: () => userService.getAgents(), enabled: isStaff,
  });
  const { data, isLoading, isError, error } = useQuery({
    queryKey: [...queryKey, assignedAgentId, sortOrder],
    queryFn: () =>
      ticketService.getTickets({
        search: searchQuery || undefined,
        status: statusFilter !== 'ALL' ? statusFilter : undefined,
        priority: priorityFilter !== 'ALL' ? priorityFilter : undefined,
        category: categoryFilter !== 'ALL' ? categoryFilter : undefined,
        assignedAgentId: isStaff ? (assignedAgentId || (assignedToMe && user?.id ? user.id : undefined)) : undefined,
        page: currentPage,
        size: PAGE_SIZE,
        sort: sortOrder,
      }),
  });

  const tickets = data?.content ?? [];
  const totalElements = data?.totalElements ?? 0;
  const totalPages = Math.max(1, data?.totalPages ?? 1);
  const canShowDemoPreview = isStaff && !isLoading && !isError && totalElements === 0 && statusFilter === 'ALL'
    && priorityFilter === 'ALL' && categoryFilter === 'ALL' && !searchQuery.trim()
    && !assignedToMe && !assignedAgentId;

  // Status tabs
  const statusTabs = [
    { id: 'ALL', label: 'All Tickets' },
    { id: 'OPEN', label: 'Open' },
    { id: 'IN_PROGRESS', label: 'In Progress' },
    { id: 'WAITING_FOR_CUSTOMER', label: 'Waiting' },
    { id: 'RESOLVED', label: 'Resolved' },
    { id: 'CLOSED', label: 'Closed' },
  ];

  // Create Ticket Mutation
  const createMutation = useMutation({
    mutationFn: (payload: CreateTicketPayload) => ticketService.createTicket(payload),
    onSuccess: (newTicket) => {
      queryClient.invalidateQueries({ queryKey: ['tickets'] });
      queryClient.invalidateQueries({ queryKey: ['tickets-recent'] });
      queryClient.invalidateQueries({ queryKey: ['analytics-dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['analytics-categories'] });
      queryClient.invalidateQueries({ queryKey: ['analytics-volume'] });
      setIsCreateModalOpen(false);
      resetForm();
      navigate(`/tickets/${newTicket.ticketNumber}`);
    },
    onError: (err) => {
      setCreateError(getApiErrorMessage(err, 'Failed to create ticket. Please try again.'));
    },
  });

  const resetForm = () => {
    setNewTitle('');
    setNewCustomerName('');
    setNewCustomerEmail('');
    setNewCategory('TECHNICAL');
    setNewPriority('MEDIUM');
    setNewDescription('');
    setFormErrors({});
    setCreateError('');
  };

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const errors: Record<string, string> = {};
    if (!newTitle.trim()) errors.title = 'Title is required';
    else if (newTitle.trim().length < 3) errors.title = 'Title must be at least 3 characters';
    if (!newDescription.trim()) errors.description = 'Issue description is required';
    if (isStaff && newCustomerEmail.trim() && !/\S+@\S+\.\S+/.test(newCustomerEmail.trim())) {
      errors.customerEmail = 'Please enter a valid customer email';
    }
    if (Object.keys(errors).length > 0) {
      setFormErrors(errors);
      return;
    }
    setFormErrors({});
    setCreateError('');
    createMutation.mutate({
      title: newTitle.trim(),
      description: newDescription.trim(),
      category: newCategory,
      priority: newPriority,
      customerName: isStaff && newCustomerName.trim() ? newCustomerName.trim() : undefined,
      customerEmail: isStaff && newCustomerEmail.trim() ? newCustomerEmail.trim() : undefined,
    });
  };

  const handleFilterChange = (key: string, value: string) => {
    setCurrentPage(0);
    if (key === 'status') {
      setStatusFilter(value as 'ALL' | TicketStatus);
      const nextParams = new URLSearchParams(searchParams);
      if (value === 'ALL') nextParams.delete('status');
      else nextParams.set('status', value);
      setSearchParams(nextParams, { replace: true });
    }
    if (key === 'priority') setPriorityFilter(value as any);
    if (key === 'category') setCategoryFilter(value as any);
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
              {statusFilter === 'OPEN' ? 'Inbox' : 'Tickets'}
            </h1>
            <span className="text-xs font-mono font-medium px-2 py-0.5 rounded-full bg-slate-800 text-slate-300 border border-slate-700">
              {totalElements} tickets
            </span>
          </div>
          <p className="text-xs sm:text-sm text-slate-400">
            Search, triage, assign, and respond to customer requests
          </p>
        </div>

        <Button
          variant="primary"
          size="md"
          onClick={() => setIsCreateModalOpen(true)}
          leftIcon={<Plus className="w-4 h-4" />}
        >
          Create Ticket
        </Button>
      </div>

      {/* Filters */}
      <Card className="p-4 bg-slate-900/90 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-2 border-b border-slate-800/80">
          <Tabs
            tabs={statusTabs}
            activeTab={statusFilter}
            onChange={(id) => handleFilterChange('status', id)}
          />

          {isStaff && (
            <button
              type="button"
              onClick={() => { setAssignedToMe((prev) => !prev); setAssignedAgentId(''); setCurrentPage(0); }}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium border transition-colors cursor-pointer self-start lg:self-auto ${
                assignedToMe
                  ? 'bg-accent-violet/20 border-accent-violet text-white shadow-glow-violet'
                  : 'bg-slate-850 border-slate-750 text-slate-400 hover:text-white'
              }`}
            >
              <UserIcon className="w-3.5 h-3.5" />
              <span>Assigned to me</span>
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <div className="relative sm:col-span-2">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => { setSearchQuery(e.target.value); setCurrentPage(0); }}
              placeholder="Search by title, ticket #, customer name..."
              className="w-full pl-10 pr-4 py-2 bg-slate-850 border border-slate-750 rounded-xl text-xs text-slate-200 placeholder-slate-400 focus:outline-none focus:border-accent-violet transition-all"
            />
          </div>

          <select
            value={priorityFilter}
            onChange={(e) => handleFilterChange('priority', e.target.value)}
            aria-label="Filter by priority"
            className="w-full bg-slate-850 border border-slate-750 rounded-xl text-xs text-slate-200 px-3 py-2 focus:outline-none focus:border-accent-violet cursor-pointer"
          >
            <option value="ALL">All Priorities</option>
            <option value="URGENT">Urgent</option>
            <option value="HIGH">High</option>
            <option value="MEDIUM">Medium</option>
            <option value="LOW">Low</option>
          </select>

          {isStaff && <select value={assignedAgentId} onChange={(event) => { setAssignedAgentId(event.target.value); setAssignedToMe(false); setCurrentPage(0); }} aria-label="Filter by assignee" className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-700 focus:border-accent-violet focus:outline-none">
            <option value="">All assignees</option>
            {agents.filter((agent) => agent.active).map((agent) => <option key={agent.id} value={agent.id}>{agent.fullName}</option>)}
          </select>}
          <select value={sortOrder} onChange={(event) => { setSortOrder(event.target.value); setCurrentPage(0); }} aria-label="Sort tickets" className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-700 focus:border-accent-violet focus:outline-none">
            <option value="createdAt,desc">Newest created</option>
            <option value="createdAt,asc">Oldest created</option>
            <option value="updatedAt,desc">Recently updated</option>
            <option value="priority,desc">Priority</option>
          </select>

          <select
            value={categoryFilter}
            onChange={(e) => handleFilterChange('category', e.target.value)}
            aria-label="Filter by category"
            className="w-full bg-slate-850 border border-slate-750 rounded-xl text-xs text-slate-200 px-3 py-2 focus:outline-none focus:border-accent-violet cursor-pointer"
          >
            <option value="ALL">All Categories</option>
            <option value="TECHNICAL">Technical Support</option>
            <option value="BILLING">Billing &amp; Invoices</option>
            <option value="ACCOUNT">Account &amp; SSO</option>
            <option value="SECURITY">Security Incident</option>
            <option value="FEATURE_REQUEST">Feature Request</option>
            <option value="GENERAL">General Inquiry</option>
          </select>
        </div>
      </Card>

      {/* Table */}
      <Card className="overflow-hidden bg-slate-900/90 border-slate-800">
        {isError && (
          <div className="flex items-center gap-2 p-4 text-xs text-rose-400 border-b border-slate-800 bg-rose-500/5">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{getApiErrorMessage(error, 'Failed to load tickets. Make sure the backend is running and you are signed in.')}</span>
          </div>
        )}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-850/70 text-slate-400 uppercase tracking-wider text-[10px] border-b border-slate-800">
              <tr>
                <th className="py-3 px-4 font-semibold">Ticket #</th>
                <th className="py-3 px-4 font-semibold">Subject &amp; Category</th>
                <th className="py-3 px-4 font-semibold">Customer</th>
                <th className="py-3 px-4 font-semibold">Priority</th>
                <th className="py-3 px-4 font-semibold">Status</th>
                <th className="py-3 px-4 font-semibold">Sentiment</th>
                <th className="py-3 px-4 font-semibold">Assignee</th>
                <th className="py-3 px-4 font-semibold text-right">Updated</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60 text-slate-300">
              {isLoading ? (
                Array.from({ length: 5 }).map((_, i) => (
                  <tr key={i}>
                    <td colSpan={8} className="py-4 px-4">
                      <Skeleton className="h-5 w-full" />
                    </td>
                  </tr>
                ))
              ) : tickets.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-slate-400">
                    {canShowDemoPreview ? <div className="mx-auto max-w-2xl text-left">
                      <div className="mb-3 flex flex-wrap items-center justify-between gap-2"><div><div className="font-semibold text-slate-700">No live tickets yet</div><p className="mt-1 text-xs text-slate-500">Sample records are shown for preview only and are not saved in your workspace.</p></div><span className="rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-[10px] font-semibold text-amber-800">Demo data</span></div>
                      <div className="divide-y divide-slate-100 rounded-lg border border-slate-200 bg-white text-left">{DEMO_TICKET_PREVIEW.map((ticket) => <div key={ticket.id} className="grid grid-cols-1 gap-1 px-3 py-3 sm:grid-cols-[100px_1fr_140px_120px] sm:items-center sm:gap-3"><span className="font-mono text-[10px] font-semibold text-slate-500">{ticket.id}</span><span className="text-xs font-medium text-slate-700">{ticket.subject}</span><span className="text-[11px] text-slate-500">{ticket.customer}</span><span className="text-[11px] text-slate-500">{ticket.priority} · {ticket.status}</span></div>)}</div>
                    </div> : <><div className="mx-auto mb-2 flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 text-slate-400"><Search className="h-5 w-5" /></div><div className="font-semibold text-slate-700">No tickets match your criteria</div><p className="mt-1 text-xs text-slate-500">Try adjusting filters or create a new ticket</p></>}
                  </td>
                </tr>
              ) : (
                <AnimatePresence initial={false}>
                {tickets.map((ticket, index) => {
                  const statusCfg = getStatusConfig(ticket.status);
                  const priorityCfg = getPriorityConfig(ticket.priority);
                  const sentimentCfg = getSentimentConfig(ticket.sentiment ?? 'NEUTRAL');
                  const categoryBadge = getCategoryBadge(ticket.category);

                  return (
                    <motion.tr
                      key={ticket.id}
                      initial={reduceMotion ? false : { opacity: 0, y: 5 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: -3 }}
                      transition={{ duration: reduceMotion ? 0 : 0.2, delay: reduceMotion ? 0 : Math.min(index * 0.018, 0.18) }}
                      className="hover:bg-slate-850/60 transition-colors group"
                    >
                      <td className="py-3.5 px-4 font-mono font-bold text-accent-violet text-xs group-hover:underline">
                        <Link to={`/tickets/${ticket.ticketNumber}`} aria-label={`Open ticket ${ticket.ticketNumber}`}>{ticket.ticketNumber}</Link>
                      </td>

                      <td className="py-3.5 px-4 max-w-xs">
                        <Link to={`/tickets/${ticket.ticketNumber}`} className="block font-semibold text-slate-100 truncate group-hover:text-accent-blue transition-colors">{ticket.title}</Link>
                        <div className="flex items-center gap-2 mt-1">
                          <span className={`text-[10px] px-2 py-0.5 rounded border font-medium ${categoryBadge.bg} ${categoryBadge.text}`}>
                            {categoryBadge.label}
                          </span>
                          <span className="text-[10px] text-slate-400 flex items-center gap-1">
                            <MessageSquare className="w-3 h-3" />
                            {ticket.messagesCount}
                          </span>
                        </div>
                      </td>

                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-2">
                          <Avatar name={ticket.customerName} size="sm" />
                          <div className="truncate max-w-[130px]">
                            <div className="font-medium text-slate-200 truncate">{ticket.customerName}</div>
                            <div className="text-[10px] text-slate-400 truncate">{ticket.customerEmail}</div>
                          </div>
                        </div>
                      </td>

                      <td className="py-3.5 px-4">
                        <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-semibold border ${priorityCfg.bg} ${priorityCfg.border} ${priorityCfg.text}`}>
                          <span className={`w-1.5 h-1.5 rounded-full ${priorityCfg.dot}`} />
                          {priorityCfg.label}
                        </span>
                      </td>

                      <td className="py-3.5 px-4">
                        <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-semibold border ${statusCfg.bg} ${statusCfg.border} ${statusCfg.text}`}>
                          <span className={`w-1.5 h-1.5 rounded-full ${statusCfg.dot}`} />
                          {statusCfg.label}
                        </span>
                      </td>

                      <td className="py-3.5 px-4">
                        <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-medium border ${sentimentCfg.bg} ${sentimentCfg.border} ${sentimentCfg.text}`}>
                          <span>{sentimentCfg.icon}</span>
                          <span>{sentimentCfg.label}</span>
                        </span>
                      </td>

                      <td className="py-3.5 px-4">
                        {ticket.assignedAgentName ? (
                          <div className="flex items-center gap-2">
                            <Avatar name={ticket.assignedAgentName} size="xs" />
                            <span className="text-slate-300 font-medium truncate max-w-[100px]">
                              {ticket.assignedAgentName.split(' ')[0]}
                            </span>
                          </div>
                        ) : (
                          <span className="text-[11px] text-slate-400 italic">Unassigned</span>
                        )}
                      </td>

                      <td className="py-3.5 px-4 text-right font-mono text-[11px] text-slate-400">
                        {new Date(ticket.updatedAt).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </td>
                    </motion.tr>
                  );
                })}
                </AnimatePresence>
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="px-4 py-3 bg-slate-850/40 border-t border-slate-800 flex items-center justify-between text-xs text-slate-400">
          <div>
            Showing{' '}
            <span className="font-semibold text-slate-200">{totalElements > 0 ? currentPage * PAGE_SIZE + 1 : 0}</span>
            {' '}to{' '}
            <span className="font-semibold text-slate-200">
              {Math.min((currentPage + 1) * PAGE_SIZE, totalElements)}
            </span>
            {' '}of{' '}
            <span className="font-semibold text-slate-200">{totalElements}</span> tickets
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={currentPage <= 0}
              onClick={() => setCurrentPage((p) => Math.max(p - 1, 0))}
              className="p-1.5 rounded-lg border border-slate-750 bg-slate-850 text-slate-300 hover:text-white disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="font-mono text-slate-300">
              Page {currentPage + 1} of {totalPages}
            </span>
            <button
              type="button"
              disabled={currentPage >= totalPages - 1}
              onClick={() => setCurrentPage((p) => Math.min(p + 1, totalPages - 1))}
              className="p-1.5 rounded-lg border border-slate-750 bg-slate-850 text-slate-300 hover:text-white disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </Card>

      {/* Create Ticket Modal */}
      <Modal
        isOpen={isCreateModalOpen}
        onClose={() => { setIsCreateModalOpen(false); resetForm(); }}
        title="Create New Support Ticket"
        description="Submit a ticket to triage queue with automatic AI sentiment & category analysis"
        maxWidth="xl"
      >
        <form onSubmit={handleCreateSubmit} className="space-y-4">
          {createError && (
            <div className="flex items-start gap-2 p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-400 text-xs">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{createError}</span>
            </div>
          )}

          <Input
            label="Ticket Subject"
            placeholder="e.g. Payment webhook timeout during checkout event"
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            error={formErrors.title}
          />

          {isStaff && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Input
                label="Customer Full Name (optional)"
                placeholder="e.g. Sarah Jenkins"
                value={newCustomerName}
                onChange={(e) => setNewCustomerName(e.target.value)}
              />
              <Input
                label="Customer Email (optional)"
                type="email"
                placeholder="sjenkins@hyperflow.io"
                value={newCustomerEmail}
                onChange={(e) => setNewCustomerEmail(e.target.value)}
                error={formErrors.customerEmail}
              />
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Select
              label="Category"
              value={newCategory}
              onChange={(e) => setNewCategory(e.target.value as TicketCategory)}
              options={[
                { value: 'TECHNICAL', label: 'Technical Support' },
                { value: 'BILLING', label: 'Billing & Invoicing' },
                { value: 'ACCOUNT', label: 'Account & SSO' },
                { value: 'SECURITY', label: 'Security & Auth' },
                { value: 'FEATURE_REQUEST', label: 'Feature Request' },
                { value: 'GENERAL', label: 'General Inquiry' },
              ]}
            />
            <Select
              label="Initial Priority"
              value={newPriority}
              onChange={(e) => setNewPriority(e.target.value as TicketPriority)}
              options={[
                { value: 'LOW', label: 'Low (Within 24 hours)' },
                { value: 'MEDIUM', label: 'Medium (Within 8 hours)' },
                { value: 'HIGH', label: 'High (Within 4 hours)' },
                { value: 'URGENT', label: 'Urgent (Within 1 hour)' },
              ]}
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">Issue Description</label>
            <textarea
              rows={4}
              value={newDescription}
              onChange={(e) => setNewDescription(e.target.value)}
              placeholder="Detailed description of customer issue, error logs, or symptoms..."
              className="w-full bg-slate-900 border border-slate-750 rounded-xl text-xs md:text-sm text-slate-100 placeholder-slate-400 p-3 focus:outline-none focus:border-accent-violet focus:ring-1 focus:ring-accent-violet/30 transition-all"
            />
            {formErrors.description && (
              <p className="text-[11px] text-rose-400 font-medium mt-1">{formErrors.description}</p>
            )}
          </div>

          <div className="p-3.5 rounded-xl bg-gradient-to-r from-accent-violet/15 to-accent-blue/10 border border-accent-violet/25 flex items-start gap-3">
            <Sparkles className="w-4 h-4 text-accent-violet shrink-0 mt-0.5" />
            <div className="text-xs text-slate-300">
              <span className="font-semibold text-white">Automated AI Triage:</span> Upon submission,
              Gemini will analyze sentiment, extract keywords, verify priority, and draft a suggested reply.
            </div>
          </div>

          <div className="pt-2 flex items-center justify-end gap-3 border-t border-slate-800">
            <Button
              type="button"
              variant="secondary"
              onClick={() => { setIsCreateModalOpen(false); resetForm(); }}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              isLoading={createMutation.isPending}
              leftIcon={<Plus className="w-4 h-4" />}
            >
              Submit Ticket
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
