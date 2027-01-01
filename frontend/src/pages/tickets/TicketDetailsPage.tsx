import React, { useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { motion, AnimatePresence, useReducedMotion } from 'motion/react';
import {
  ArrowLeft,
  Lock,
  Send,
  Clock,
  User as UserIcon,
  Bot,
  AlertCircle,
  ChevronDown,
  ShieldCheck,
  Flag,
  Sparkles,
  Copy,
} from 'lucide-react';
import { ticketService } from '../../services/ticketService';
import type { TicketStatus, TicketPriority } from '../../services/ticketService';
import { userService } from '../../services/userService';
import { useAuth } from '../../context/AuthContext';
import { Card } from '../../components/common/Card';
import { Badge } from '../../components/common/Badge';
import { Button } from '../../components/common/Button';
import { Avatar } from '../../components/common/Avatar';
import { Skeleton } from '../../components/common/Skeleton';
import { getStatusConfig, getPriorityConfig, getSentimentConfig, getCategoryBadge } from '../../utils/theme';
import { getApiErrorMessage } from '../../utils/apiError';
import { aiService, type AiAnalysis } from '../../services/aiService';

export const TicketDetailsPage: React.FC = () => {
  const reduceMotion = useReducedMotion();
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { canAccessStaffFeatures } = useAuth();
  const isStaff = canAccessStaffFeatures();

  const ticketNumber = id || '';

  // UI state
  const [replyBody, setReplyBody] = useState('');
  const [isInternalNote, setIsInternalNote] = useState(false);
  const [statusMenuOpen, setStatusMenuOpen] = useState(false);
  const [priorityMenuOpen, setPriorityMenuOpen] = useState(false);
  const [assignMenuOpen, setAssignMenuOpen] = useState(false);
  const [actionError, setActionError] = useState('');
  const [aiError, setAiError] = useState('');
  const [aiAnalysis, setAiAnalysis] = useState<AiAnalysis | null>(null);

  // Fetch ticket by ticketNumber or UUID
  const {
    data: ticket,
    isLoading: ticketLoading,
    isError: ticketError,
    error: ticketErrorObj,
  } = useQuery({
    queryKey: ['ticket-detail', ticketNumber],
    queryFn: () => ticketService.getTicketById(ticketNumber),
    enabled: !!ticketNumber,
  });

  // Fetch messages (uses ticket UUID)
  const {
    data: messages = [],
    isLoading: messagesLoading,
    isError: messagesError,
    error: messagesErrorObj,
  } = useQuery({
    queryKey: ['ticket-messages', ticket?.id],
    queryFn: () => ticketService.getMessages(ticket!.id),
    enabled: !!ticket?.id,
  });

  // Fetch audit logs (staff only)
  const { data: auditLogs = [] } = useQuery({
    queryKey: ['ticket-audit-logs', ticket?.id],
    queryFn: () => ticketService.getAuditLogs(ticket!.id),
    enabled: !!ticket?.id && isStaff,
  });

  // Fetch agents list for assignment dropdown (staff only)
  const { data: agents = [] } = useQuery({
    queryKey: ['users-agents'],
    queryFn: () => userService.getAgents(),
    enabled: isStaff,
  });

  const analysisQuery = useQuery({
    queryKey: ['ai-analysis', ticket?.id],
    queryFn: () => aiService.getAnalysis(ticket!.id),
    enabled: !!ticket?.id && isStaff,
  });
  React.useEffect(() => { if (analysisQuery.data) setAiAnalysis(analysisQuery.data); }, [analysisQuery.data]);
  const analyzeMutation = useMutation({
    mutationFn: () => aiService.analyzeTicket(ticket!.id),
    onSuccess: (analysis) => { setAiAnalysis(analysis); setAiError(''); queryClient.invalidateQueries({ queryKey: ['ticket-detail', ticketNumber] }); },
    onError: (err) => setAiError(getApiErrorMessage(err, 'AI analysis failed. Please retry.')),
  });
  const suggestReplyMutation = useMutation({
    mutationFn: () => aiService.suggestReply(ticket!.id),
    onSuccess: (analysis) => { setAiAnalysis(analysis); setAiError(''); },
    onError: (err) => setAiError(getApiErrorMessage(err, 'Could not generate a reply draft. Please retry.')),
  });
  const applyAiMutation = useMutation({
    mutationFn: () => aiService.applyRecommendations(ticket!.id),
    onSuccess: () => { setAiError(''); queryClient.invalidateQueries({ queryKey: ['ticket-detail', ticketNumber] }); queryClient.invalidateQueries({ queryKey: ['tickets'] }); },
    onError: (err) => setAiError(getApiErrorMessage(err, 'Could not apply the approved recommendations.')),
  });

  // Send message / internal note
  const addMessageMutation = useMutation({
    mutationFn: ({ body, isInternal }: { body: string; isInternal: boolean }) =>
      ticketService.sendMessage(ticket!.id, body, isStaff ? isInternal : false),
    onSuccess: () => {
      setReplyBody('');
      setActionError('');
      queryClient.invalidateQueries({ queryKey: ['ticket-messages', ticket?.id] });
      queryClient.invalidateQueries({ queryKey: ['ticket-detail', ticketNumber] });
      queryClient.invalidateQueries({ queryKey: ['ticket-audit-logs', ticket?.id] });
      queryClient.invalidateQueries({ queryKey: ['tickets'] });
    },
    onError: (err) => {
      setActionError(getApiErrorMessage(err, 'Failed to send message.'));
    },
  });

  // Update status (staff only)
  const statusMutation = useMutation({
    mutationFn: (newStatus: TicketStatus) => ticketService.updateStatus(ticket!.id, newStatus),
    onSuccess: () => {
      setStatusMenuOpen(false);
      setActionError('');
      queryClient.invalidateQueries({ queryKey: ['ticket-detail', ticketNumber] });
      queryClient.invalidateQueries({ queryKey: ['ticket-audit-logs', ticket?.id] });
      queryClient.invalidateQueries({ queryKey: ['tickets'] });
      queryClient.invalidateQueries({ queryKey: ['tickets-recent'] });
      queryClient.invalidateQueries({ queryKey: ['analytics-dashboard'] });
    },
    onError: (err) => {
      setStatusMenuOpen(false);
      setActionError(getApiErrorMessage(err, 'Failed to update ticket status.'));
    },
  });

  // Update priority (staff only)
  const priorityMutation = useMutation({
    mutationFn: (newPriority: TicketPriority) => ticketService.updatePriority(ticket!.id, newPriority),
    onSuccess: () => {
      setPriorityMenuOpen(false);
      setActionError('');
      queryClient.invalidateQueries({ queryKey: ['ticket-detail', ticketNumber] });
      queryClient.invalidateQueries({ queryKey: ['ticket-audit-logs', ticket?.id] });
      queryClient.invalidateQueries({ queryKey: ['tickets'] });
      queryClient.invalidateQueries({ queryKey: ['analytics-dashboard'] });
    },
    onError: (err) => {
      setPriorityMenuOpen(false);
      setActionError(getApiErrorMessage(err, 'Failed to update ticket priority.'));
    },
  });

  // Assign agent (staff only)
  const assignMutation = useMutation({
    mutationFn: (agentId: string | null) => ticketService.assignTicket(ticket!.id, agentId),
    onSuccess: () => {
      setAssignMenuOpen(false);
      setActionError('');
      queryClient.invalidateQueries({ queryKey: ['ticket-detail', ticketNumber] });
      queryClient.invalidateQueries({ queryKey: ['ticket-audit-logs', ticket?.id] });
      queryClient.invalidateQueries({ queryKey: ['tickets'] });
    },
    onError: (err) => {
      setAssignMenuOpen(false);
      setActionError(getApiErrorMessage(err, 'Failed to assign ticket.'));
    },
  });

  if (ticketLoading) {
    return (
      <div className="space-y-6 max-w-7xl mx-auto">
        <Skeleton className="h-8 w-48 rounded-xl" />
        <Skeleton className="h-24 w-full rounded-2xl" />
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <Skeleton className="lg:col-span-2 h-96 rounded-2xl" />
          <Skeleton className="h-96 rounded-2xl" />
        </div>
      </div>
    );
  }

  if (ticketError || !ticket) {
    return (
      <div className="p-12 text-center space-y-4 max-w-lg mx-auto">
        <AlertCircle className="w-12 h-12 text-rose-400 mx-auto" />
        <h2 className="text-xl font-bold text-white">
          {ticketError ? 'Unable to Load Ticket' : 'Ticket Not Found'}
        </h2>
        <p className="text-xs text-slate-400">
          {ticketError
            ? getApiErrorMessage(ticketErrorObj, `Could not load ticket ${ticketNumber}.`)
            : `The requested ticket ${ticketNumber} could not be located in this workspace.`}
        </p>
        <Button variant="primary" onClick={() => navigate('/tickets')}>
          Return to Tickets
        </Button>
      </div>
    );
  }

  const statusCfg = getStatusConfig(ticket.status);
  const priorityCfg = getPriorityConfig(ticket.priority);
  const sentimentCfg = getSentimentConfig(aiAnalysis?.sentiment ?? ticket.sentiment ?? 'NEUTRAL');
  const categoryBadge = getCategoryBadge(ticket.category);

  const handleSendMessage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!replyBody.trim() || !ticket.id) return;
    addMessageMutation.mutate({
      body: replyBody.trim(),
      isInternal: isStaff && isInternalNote,
    });
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12">
      {/* Top Breadcrumb Navigation */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link
          to="/tickets"
          className="inline-flex items-center gap-2 text-xs font-semibold text-slate-400 hover:text-white transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" /> Back to all tickets
        </Link>
        <div className="flex items-center gap-2 text-xs text-slate-400">
          <Clock className="w-3.5 h-3.5 text-slate-400" />
          <span>
            Created:{' '}
            <span className="text-slate-200 font-mono">
              {new Date(ticket.createdAt).toLocaleString([], {
                month: 'short',
                day: 'numeric',
                hour: '2-digit',
                minute: '2-digit',
              })}
            </span>
          </span>
        </div>
      </div>

      {/* Inline Action Error Banner */}
      {actionError && (
        <div className="flex items-start justify-between gap-2 p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-400 text-xs">
          <div className="flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{actionError}</span>
          </div>
          <button
            type="button"
            onClick={() => setActionError('')}
            className="text-rose-300 hover:text-white text-[11px] font-semibold cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Ticket Master Header Card */}
      <Card className="p-5 sm:p-6 bg-slate-900/90 border-slate-800">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="font-mono text-base font-extrabold text-accent-violet">
                {ticket.ticketNumber}
              </span>
              <span
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold border ${statusCfg.bg} ${statusCfg.border} ${statusCfg.text}`}
              >
                <span className={`w-1.5 h-1.5 rounded-full ${statusCfg.dot}`} />
                {statusCfg.label}
              </span>
              <span
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold border ${priorityCfg.bg} ${priorityCfg.border} ${priorityCfg.text}`}
              >
                <span className={`w-1.5 h-1.5 rounded-full ${priorityCfg.dot}`} />
                {priorityCfg.label}
              </span>
              <span
                className={`text-[11px] px-2.5 py-1 rounded-full border font-medium ${categoryBadge.bg} ${categoryBadge.text}`}
              >
                {categoryBadge.label}
              </span>
            </div>
            <h1 className="text-lg sm:text-xl font-bold text-white tracking-tight">
              {ticket.title}
            </h1>
          </div>

          {/* Staff Action Dropdowns: Status, Priority & Assignee */}
          {isStaff && (
            <div className="flex flex-wrap items-center gap-2.5">
              {/* Status Transition Dropdown */}
              <div className="relative">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    setStatusMenuOpen((prev) => !prev);
                    setPriorityMenuOpen(false);
                    setAssignMenuOpen(false);
                  }}
                  isLoading={statusMutation.isPending}
                  rightIcon={<ChevronDown className="w-3.5 h-3.5" />}
                >
                  Status: {statusCfg.label}
                </Button>

                <AnimatePresence>
                  {statusMenuOpen && (
                    <motion.div
                      initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 5 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 5 }}
                      transition={{ duration: reduceMotion ? 0 : 0.18 }}
                      className="absolute right-0 mt-2 w-52 bg-slate-900 border border-slate-750 rounded-xl shadow-2xl p-1.5 z-30 space-y-1"
                    >
                      {(['OPEN', 'IN_PROGRESS', 'WAITING_FOR_CUSTOMER', 'RESOLVED', 'CLOSED'] as TicketStatus[]).map(
                        (st) => {
                          const cfg = getStatusConfig(st);
                          return (
                            <button
                              key={st}
                              type="button"
                              onClick={() => statusMutation.mutate(st)}
                              className={`w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium transition-colors text-left cursor-pointer ${
                                ticket.status === st
                                  ? 'bg-accent-violet/20 text-white'
                                  : 'text-slate-200 hover:bg-slate-800'
                              }`}
                            >
                              <span className={`w-2 h-2 rounded-full ${cfg.dot}`} />
                              <span>{cfg.label}</span>
                            </button>
                          );
                        }
                      )}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              {/* Priority Transition Dropdown */}
              <div className="relative">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    setPriorityMenuOpen((prev) => !prev);
                    setStatusMenuOpen(false);
                    setAssignMenuOpen(false);
                  }}
                  isLoading={priorityMutation.isPending}
                  leftIcon={<Flag className="w-3.5 h-3.5" />}
                  rightIcon={<ChevronDown className="w-3.5 h-3.5" />}
                >
                  {priorityCfg.label}
                </Button>

                <AnimatePresence>
                  {priorityMenuOpen && (
                    <motion.div
                      initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 5 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 5 }}
                      transition={{ duration: reduceMotion ? 0 : 0.18 }}
                      className="absolute right-0 mt-2 w-44 bg-slate-900 border border-slate-750 rounded-xl shadow-2xl p-1.5 z-30 space-y-1"
                    >
                      {(['LOW', 'MEDIUM', 'HIGH', 'URGENT'] as TicketPriority[]).map((pr) => {
                        const cfg = getPriorityConfig(pr);
                        return (
                          <button
                            key={pr}
                            type="button"
                            onClick={() => priorityMutation.mutate(pr)}
                            className={`w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium transition-colors text-left cursor-pointer ${
                              ticket.priority === pr
                                ? 'bg-accent-violet/20 text-white'
                                : 'text-slate-200 hover:bg-slate-800'
                            }`}
                          >
                            <span className={`w-2 h-2 rounded-full ${cfg.dot}`} />
                            <span>{cfg.label}</span>
                          </button>
                        );
                      })}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              {/* Assignee Dropdown */}
              <div className="relative">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setAssignMenuOpen((prev) => !prev);
                    setStatusMenuOpen(false);
                    setPriorityMenuOpen(false);
                  }}
                  isLoading={assignMutation.isPending}
                  leftIcon={<UserIcon className="w-3.5 h-3.5" />}
                  rightIcon={<ChevronDown className="w-3.5 h-3.5" />}
                >
                  {ticket.assignedAgentName || 'Assign Agent'}
                </Button>

                <AnimatePresence>
                  {assignMenuOpen && (
                    <motion.div
                      initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 5 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 5 }}
                      transition={{ duration: reduceMotion ? 0 : 0.18 }}
                      className="absolute right-0 mt-2 w-60 bg-slate-900 border border-slate-750 rounded-xl shadow-2xl p-1.5 z-30 space-y-1 max-h-72 overflow-y-auto"
                    >
                      <div className="px-3 py-1 text-[10px] uppercase font-semibold text-slate-400">
                        Support Team Agents
                      </div>
                      {ticket.assignedAgentId && (
                        <button
                          type="button"
                          onClick={() => assignMutation.mutate(null)}
                          className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg text-xs text-slate-400 hover:text-white hover:bg-slate-800 transition-colors text-left cursor-pointer"
                        >
                          <span>Unassign ticket</span>
                        </button>
                      )}
                      {agents.length === 0 ? (
                        <div className="px-3 py-2 text-xs text-slate-400">No agents available</div>
                      ) : (
                        agents.map((agent) => (
                          <button
                            key={agent.id}
                            type="button"
                            onClick={() => assignMutation.mutate(agent.id)}
                            className={`w-full flex items-center gap-2 px-2.5 py-2 rounded-lg text-xs transition-colors text-left cursor-pointer ${
                              ticket.assignedAgentId === agent.id
                                ? 'bg-accent-violet/20 text-white'
                                : 'text-slate-200 hover:bg-slate-800'
                            }`}
                          >
                            <Avatar src={agent.avatarUrl} name={agent.fullName} size="xs" />
                            <div className="min-w-0">
                              <div className="font-semibold text-slate-100 truncate">{agent.fullName}</div>
                              <div className="text-[10px] text-slate-400 truncate">
                                {agent.department || agent.role}
                              </div>
                            </div>
                          </button>
                        ))
                      )}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </div>
          )}
        </div>
      </Card>

      {/* Main Grid: Left (Thread & Reply) vs Right (Meta & AI Triage) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column: Conversation Thread & Composer */}
        <div className="lg:col-span-2 space-y-6">
          {/* Thread Message Stream */}
          <div className="space-y-4">
            {messagesError && (
              <Card className="p-4 bg-rose-500/10 border-rose-500/30 text-xs text-rose-400 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{getApiErrorMessage(messagesErrorObj, 'Failed to load conversation messages.')}</span>
              </Card>
            )}

            {messagesLoading ? (
              <Skeleton className="h-48 w-full rounded-2xl" />
            ) : messages.length === 0 ? (
              <Card className="p-6 bg-slate-900/90 border-slate-800 space-y-2">
                <div className="text-xs font-semibold text-slate-300">Initial Description</div>
                <p className="text-xs sm:text-sm text-slate-200 leading-relaxed whitespace-pre-wrap">
                  {ticket.description}
                </p>
              </Card>
            ) : (
              messages.map((msg) => {
                const isCustomer = msg.messageType === 'CUSTOMER_MESSAGE';
                const isInternal = msg.isInternal;
                const senderName =
                  msg.sender?.fullName ||
                  `${msg.sender?.firstName ?? ''} ${msg.sender?.lastName ?? ''}`.trim() ||
                  msg.sender?.email ||
                  'User';

                return (
                  <Card
                    key={msg.id}
                    className={`p-5 transition-all ${
                      isInternal
                        ? 'bg-amber-950/15 border-amber-800/40'
                        : isCustomer
                        ? 'bg-slate-900/90 border-slate-800'
                        : 'bg-slate-900 border-accent-violet/30'
                    }`}
                  >
                    {/* Message Header */}
                    <div className="flex items-center justify-between pb-3 mb-3 border-b border-slate-800/60">
                      <div className="flex items-center gap-3">
                        <Avatar src={msg.sender?.avatarUrl} name={senderName} size="sm" />
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-bold text-white">{senderName}</span>
                            {isInternal && (
                              <span className="inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 font-semibold border border-amber-500/30">
                                <Lock className="w-2.5 h-2.5" /> Internal Note
                              </span>
                            )}
                            {!isInternal && !isCustomer && (
                              <span className="text-[10px] px-2 py-0.5 rounded-full bg-accent-violet/20 text-accent-violet font-semibold border border-accent-violet/30">
                                Staff Response
                              </span>
                            )}
                          </div>
                          <span className="text-[10px] text-slate-400">{msg.sender?.email}</span>
                        </div>
                      </div>

                      <span className="text-[11px] font-mono text-slate-400">
                        {new Date(msg.createdAt).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                          month: 'short',
                          day: 'numeric',
                        })}
                      </span>
                    </div>

                    {/* Message Body */}
                    <div className="text-xs sm:text-sm text-slate-200 leading-relaxed whitespace-pre-wrap font-sans">
                      {msg.body}
                    </div>
                  </Card>
                );
              })
            )}
          </div>

          {/* Reply Composer Card */}
          <Card id="ticket-reply-composer" className="p-5 bg-slate-900 border-slate-800 shadow-xl space-y-3">
            {/* Composer Header & Mode Switch (Internal notes hidden for Customers) */}
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setIsInternalNote(false)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                    !isInternalNote
                      ? 'bg-accent-violet text-white shadow-sm'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {isStaff ? 'Public Reply' : 'Reply to Support'}
                </button>
                {isStaff && (
                  <button
                    type="button"
                    onClick={() => setIsInternalNote(true)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                      isInternalNote
                        ? 'bg-amber-500 text-slate-950 font-bold shadow-sm'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    <Lock className="w-3 h-3" />
                    Internal Note
                  </button>
                )}
              </div>
            </div>

            {/* Composer Textarea */}
            <form onSubmit={handleSendMessage} className="space-y-3">
              <textarea
                rows={4}
                value={replyBody}
                onChange={(e) => setReplyBody(e.target.value)}
                placeholder={
                  isStaff && isInternalNote
                    ? 'Add internal note visible only to support team members...'
                    : isStaff
                    ? 'Write a reply to the customer...'
                    : 'Write a follow-up message for our support team...'
                }
                className={`w-full p-3.5 rounded-xl text-xs sm:text-sm text-slate-100 placeholder-slate-400 focus:outline-none transition-all ${
                  isStaff && isInternalNote
                    ? 'bg-amber-950/20 border border-amber-800/40 focus:border-amber-500'
                    : 'bg-slate-850 border border-slate-750 focus:border-accent-violet'
                }`}
              />

              <div className="flex items-center justify-between pt-1">
                <span className="text-[11px] text-slate-400">
                  {isStaff && isInternalNote
                    ? 'Internal notes are hidden from customers'
                    : 'Message will be posted to the ticket thread'}
                </span>

                <Button
                  type="submit"
                  variant={isStaff && isInternalNote ? 'secondary' : 'primary'}
                  size="sm"
                  disabled={!replyBody.trim() || addMessageMutation.isPending}
                  isLoading={addMessageMutation.isPending}
                  leftIcon={isStaff && isInternalNote ? <Lock className="w-3.5 h-3.5" /> : <Send className="w-3.5 h-3.5" />}
                >
                  {isStaff && isInternalNote ? 'Save Internal Note' : 'Send Reply'}
                </Button>
              </div>
            </form>
          </Card>
        </div>

        {/* Right Column: Ticket Intelligence, Customer Info & Audit Timeline */}
        <div className="space-y-6">
          {/* AI Triage Status Card (Staff Only) */}
          {isStaff && (
            <Card className="p-5 bg-gradient-to-b from-slate-900 to-purple-950/25 border-accent-violet/30 space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-slate-800/80">
                <div className="flex items-center gap-2">
                  <div className="w-7 h-7 rounded-lg bg-accent-violet/20 border border-accent-violet/40 flex items-center justify-center text-accent-violet">
                    <Bot className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="text-xs font-bold text-white uppercase tracking-wider">
                      AI Triage Intelligence
                    </h3>
                    <span className="text-[10px] text-slate-400">Spring AI Integration</span>
                  </div>
                </div>
                <Badge variant={aiAnalysis?.aiGenerated ? 'success' : 'warning'} size="sm">{aiAnalysis ? (aiAnalysis.aiGenerated ? aiAnalysis.modelName : 'Fallback analysis') : 'Not analyzed'}</Badge>
              </div>
              {aiError && <div role="alert" className="text-xs text-rose-300">{aiError}</div>}
              {aiAnalysis ? <motion.div initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 5 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: reduceMotion ? 0 : 0.22 }}>
                <div className="p-3 rounded-xl bg-slate-850/80 border border-slate-750/80 space-y-2 text-xs text-slate-300">
                  <div><span className="text-slate-400">Summary</span><p className="mt-1 text-slate-100">{aiAnalysis.summary}</p></div>
                  <div className="flex justify-between gap-2"><span className="text-slate-400">Sentiment</span><b className={sentimentCfg.text}>{aiAnalysis.sentiment}</b></div>
                  <div className="flex justify-between gap-2"><span className="text-slate-400">Recommended priority</span><b className="text-white">{aiAnalysis.recommendedPriority}</b></div>
                  <p className="text-[11px] text-slate-400">{aiAnalysis.priorityRationale}</p>
                  <div className="flex justify-between gap-2"><span className="text-slate-400">Category</span><b className="text-white">{aiAnalysis.predictedCategory}</b></div>
                  {!aiAnalysis.aiGenerated && <p className="text-amber-300">Rule based fallback: {aiAnalysis.fallbackReason}</p>}
                </div>
                {aiAnalysis.suggestedReply && <div className="p-3 rounded-xl bg-slate-850/80 border border-slate-750/80 space-y-2">
                  <div className="text-[11px] text-slate-400">Suggested reply · requires your review</div>
                  <p className="text-xs text-slate-200 whitespace-pre-wrap">{aiAnalysis.suggestedReply}</p>
                  <div className="flex flex-wrap gap-2">
                    <Button size="sm" variant="secondary" onClick={() => navigator.clipboard.writeText(aiAnalysis.suggestedReply)} leftIcon={<Copy className="w-3 h-3" />}>Copy</Button>
                    <Button size="sm" variant="primary" onClick={() => { setIsInternalNote(false); setReplyBody(aiAnalysis.suggestedReply); document.getElementById('ticket-reply-composer')?.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth' }); }}>Review in composer</Button>
                  </div>
                </div>}
              </motion.div> : <p className="text-xs text-slate-400">Generate a ticket summary, classification, sentiment and priority recommendation.</p>}
              <div className="flex flex-wrap gap-2">
                <Button size="sm" variant="primary" isLoading={analyzeMutation.isPending} disabled={analyzeMutation.isPending} onClick={() => analyzeMutation.mutate()} leftIcon={<Sparkles className="w-3.5 h-3.5" />}>{aiAnalysis ? 'Refresh analysis' : 'Analyze ticket'}</Button>
                {aiAnalysis && <Button size="sm" variant="secondary" isLoading={suggestReplyMutation.isPending} disabled={suggestReplyMutation.isPending} onClick={() => suggestReplyMutation.mutate()}>Draft reply</Button>}
                {aiAnalysis && <Button size="sm" variant="secondary" isLoading={applyAiMutation.isPending} disabled={applyAiMutation.isPending} onClick={() => applyAiMutation.mutate()}>Approve priority & category</Button>}
              </div>
              {!aiAnalysis?.aiGenerated && aiAnalysis && <p className="text-[10px] text-amber-700">This analysis used the fallback rules because Gemini is unavailable.</p>}
              {aiAnalysis?.requiresHumanApproval && <p className="text-[10px] text-slate-500">AI recommendations do not change the ticket. Reply drafts are never sent automatically.</p>}
            </Card>
          )}

          {/* Customer & Assignment Profile Card */}
          <Card className="p-5 bg-slate-900/90 border-slate-800 space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 pb-2 border-b border-slate-800">
              Ticket Metadata
            </h3>
            <div className="flex items-center gap-3">
              <Avatar name={ticket.customerName} size="md" />
              <div className="min-w-0">
                <div className="font-bold text-white text-xs truncate">{ticket.customerName}</div>
                <div className="text-[11px] text-slate-400 truncate">{ticket.customerEmail}</div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 pt-2 text-[11px]">
              <div className="p-2.5 rounded-lg bg-slate-850/60 border border-slate-800">
                <div className="text-slate-400">Assigned Agent</div>
                <div className="font-semibold text-slate-200 mt-0.5 truncate">
                  {ticket.assignedAgentName || 'Unassigned'}
                </div>
              </div>
              <div className="p-2.5 rounded-lg bg-slate-850/60 border border-slate-800">
                <div className="text-slate-400">Support Team</div>
                <div className="font-semibold text-accent-blue mt-0.5 truncate">
                  {ticket.assignedTeam || 'General Queue'}
                </div>
              </div>
            </div>
          </Card>

          {/* Audit & Activity Timeline (Staff Only) */}
          {isStaff && (
            <Card className="p-5 bg-slate-900/90 border-slate-800 space-y-3">
              <div className="flex items-center justify-between pb-2 border-b border-slate-800">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  Ticket Timeline
                </h3>
                <ShieldCheck className="w-3.5 h-3.5 text-slate-400" />
              </div>

              {auditLogs.length === 0 ? (
                <div className="text-xs text-slate-400 py-2">No recorded events yet.</div>
              ) : (
                <div className="space-y-3 text-xs max-h-72 overflow-y-auto pr-1">
                  {auditLogs.map((act) => (
                    <div key={act.id} className="flex items-start gap-2.5">
                      <span className="w-1.5 h-1.5 rounded-full bg-accent-violet mt-1.5 shrink-0" />
                      <div className="flex-1 min-w-0">
                        <div className="font-semibold text-slate-200">{act.action}</div>
                        {act.details && (
                          <div className="text-[10px] text-slate-400 break-words">{act.details}</div>
                        )}
                        <div className="text-[9px] font-mono text-slate-400 mt-0.5">
                          {act.userName ? `${act.userName} • ` : ''}
                          {new Date(act.timestamp).toLocaleString([], {
                            month: 'short',
                            day: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          )}
        </div>
      </div>
    </div>
  );
};
