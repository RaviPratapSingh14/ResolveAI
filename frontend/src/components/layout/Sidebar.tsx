import React from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  Activity, BookOpen, Bot, ChevronLeft, CircleHelp, Inbox, LayoutDashboard,
  LogOut, Settings, Sparkles, Ticket, Users, X,
} from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { Avatar } from '../common/Avatar';
import { useAuth } from '../../context/AuthContext';
import { aiService } from '../../services/aiService';
import { cn } from '../../utils/cn';

interface SidebarProps {
  isMobileOpen?: boolean;
  onMobileClose?: () => void;
  collapsed?: boolean;
  onToggleCollapsed?: () => void;
}

const baseNavItems = [
  { label: 'Overview', to: '/', icon: LayoutDashboard },
  { label: 'Inbox', to: '/tickets?status=OPEN', icon: Inbox },
  { label: 'Tickets', to: '/tickets', icon: Ticket },
  { label: 'Knowledge Base', to: '/knowledge-base', icon: BookOpen, staff: true },
  { label: 'AI Assistant', to: '/ai-assistant', icon: Sparkles },
  { label: 'Analytics', to: '/analytics', icon: Activity, staff: true },
  { label: 'Team', to: '/teams', icon: Users, staff: true },
  { label: 'Settings', to: '/settings', icon: Settings },
];

export const Sidebar: React.FC<SidebarProps> = ({ isMobileOpen, onMobileClose, collapsed = false, onToggleCollapsed }) => {
  const { user, canAccessStaffFeatures, logout } = useAuth();
  const reduceMotion = useReducedMotion();
  const location = useLocation();
  const navigate = useNavigate();
  const { data: aiStatus, isError: aiStatusError } = useQuery({
    queryKey: ['ai-status'], queryFn: () => aiService.status(), staleTime: 60_000, retry: false,
  });
  const items = baseNavItems.filter((item) => !item.staff || canAccessStaffFeatures());
  const displayName = user?.fullName || `${user?.firstName ?? ''} ${user?.lastName ?? ''}`.trim() || user?.email || 'Account';
  const isInbox = location.pathname === '/tickets' && new URLSearchParams(location.search).get('status') === 'OPEN';

  const content = (
    <motion.aside
      animate={{ width: collapsed ? 76 : 252 }}
      transition={reduceMotion ? { duration: 0 } : { duration: 0.22, ease: 'easeInOut' }}
      className="flex h-full shrink-0 flex-col overflow-hidden bg-[#111a2b] text-slate-200"
    >
      <div className={cn('flex h-[72px] items-center border-b border-white/[0.08]', collapsed ? 'justify-center px-2' : 'justify-between px-5')}>
        <button type="button" onClick={() => navigate('/')} className="flex min-w-0 items-center gap-3 text-left" aria-label="ResolveAI home">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#6179ee] text-white shadow-lg shadow-blue-950/30"><Bot className="h-[19px] w-[19px]" /></span>
          {!collapsed && <span className="min-w-0"><span className="block font-[Manrope] text-[15px] font-extrabold tracking-[-.04em] text-white">ResolveAI</span><span className="mt-0.5 block text-[10px] tracking-wide text-slate-400">SUPPORT WORKSPACE</span></span>}
        </button>
        {onToggleCollapsed && <button onClick={onToggleCollapsed} type="button" aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'} title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'} className="hidden rounded-md p-1.5 text-slate-400 hover:bg-white/10 hover:text-white md:block">{collapsed ? <ChevronLeft className="h-4 w-4 rotate-180" /> : <ChevronLeft className="h-4 w-4" />}</button>}
        {onMobileClose && <button type="button" aria-label="Close menu" onClick={onMobileClose} className="rounded-md p-1.5 text-slate-400 hover:bg-white/10 hover:text-white md:hidden"><X className="h-4 w-4" /></button>}
      </div>

      {!collapsed && <div className="mx-3 mt-4 rounded-lg border border-white/[0.08] bg-white/[0.045] px-3 py-2.5">
        <div className="flex items-center gap-2.5"><span className="flex h-7 w-7 items-center justify-center rounded-md bg-[#6377de]/20 text-[11px] font-bold text-[#aebcff]">{(user?.organizationName || 'W').slice(0, 1).toUpperCase()}</span><span className="min-w-0 flex-1"><span className="block truncate text-xs font-semibold text-white">{user?.organizationName || 'Your workspace'}</span><span className="mt-0.5 block text-[10px] text-slate-400">{user?.role === 'ADMIN' ? 'Administrator' : user?.role === 'AGENT' ? 'Support team' : 'Customer portal'}</span></span><span className="h-1.5 w-1.5 rounded-full bg-emerald-400" /></div>
      </div>}

      <nav aria-label="Main navigation" className={cn('sidebar-scroll flex-1 space-y-1 overflow-y-auto py-5', collapsed ? 'px-2' : 'px-3')}>
        {!collapsed && <div className="px-3 pb-2 text-[10px] font-semibold uppercase tracking-[.14em] text-slate-500">Workspace</div>}
        {items.map(({ label, to, icon: Icon }) => {
          const active = label === 'Inbox' ? isInbox : label === 'Tickets' ? location.pathname === '/tickets' && !isInbox : undefined;
          return <NavLink key={label} to={to} end={to === '/'} onClick={() => onMobileClose?.()} title={collapsed ? label : undefined} aria-label={collapsed ? label : undefined} className={({ isActive }) => cn('group relative flex h-10 items-center gap-3 rounded-lg px-3 text-[13px] font-medium transition-colors', (active ?? isActive) ? 'bg-[#29375a] text-white' : 'text-slate-400 hover:bg-white/[0.06] hover:text-slate-100', collapsed && 'justify-center px-0')}>
            {(active ?? (location.pathname === new URL(to, window.location.origin).pathname && !isInbox)) && <motion.span layoutId="sidebar-active-indicator" transition={reduceMotion ? { duration: 0 } : { type: 'spring', stiffness: 420, damping: 34 }} className="absolute inset-y-2 left-0 w-[2px] rounded-r bg-[#91a3ff]" />}
            <motion.span whileHover={reduceMotion ? undefined : { scale: 1.08 }} transition={{ duration: 0.16 }} className="flex shrink-0"><Icon className={cn('h-[17px] w-[17px]', (active ?? (location.pathname === new URL(to, window.location.origin).pathname && !isInbox)) ? 'text-[#aab8ff]' : 'text-slate-500 group-hover:text-slate-300')} /></motion.span>
            {!collapsed && <span className="truncate">{label}</span>}
            {!collapsed && label === 'Inbox' && <span className="ml-auto rounded-md bg-white/[0.08] px-1.5 py-0.5 text-[10px] text-slate-300">Open</span>}
          </NavLink>;
        })}
      </nav>

      <div className={cn('border-t border-white/[0.08] py-3', collapsed ? 'px-2' : 'px-3')}>
        {!collapsed && <div className="mb-3 flex items-center gap-2 rounded-lg border border-white/[0.07] bg-white/[0.04] px-3 py-2.5">
          <span className={cn('h-2 w-2 rounded-full', aiStatus?.available ? 'bg-emerald-400' : 'bg-amber-400')} />
          <span className="min-w-0 flex-1"><span className="block text-[11px] font-semibold text-slate-200">AI assistant</span><span className={cn('block truncate text-[10px]', aiStatusError ? 'text-amber-300' : 'text-slate-400')}>{aiStatusError ? 'Status unavailable' : !aiStatus ? 'Checking connection…' : aiStatus.available ? `${aiStatus.modelName} available` : aiStatus.configured && aiStatus.enabled ? 'Configured; not recently verified' : 'Connection needs setup'}</span></span>
          <Sparkles className="h-3.5 w-3.5 text-[#aab8ff]" />
        </div>}
        {canAccessStaffFeatures() && <button type="button" onClick={() => navigate('/knowledge-base')} title={collapsed ? 'Help center' : undefined} className={cn('mb-2 flex h-9 w-full items-center gap-3 rounded-lg px-3 text-xs text-slate-400 hover:bg-white/[0.06] hover:text-white', collapsed && 'justify-center px-0')}><CircleHelp className="h-4 w-4" />{!collapsed && <span>Help center</span>}</button>}
        <div className={cn('flex items-center gap-2 rounded-lg p-2', collapsed && 'justify-center')}>
          <button type="button" onClick={() => navigate('/settings')} className="flex min-w-0 flex-1 items-center gap-2.5 text-left" title={collapsed ? displayName : undefined}>
            <Avatar name={displayName} src={user?.avatarUrl} size="sm" />
            {!collapsed && <span className="min-w-0"><span className="block truncate text-xs font-semibold text-slate-100">{displayName}</span><span className="block truncate text-[10px] text-slate-500">{user?.email}</span></span>}
          </button>
          <button type="button" onClick={logout} aria-label="Sign out" title="Sign out" className="rounded-md p-1.5 text-slate-500 hover:bg-rose-400/10 hover:text-rose-300"><LogOut className="h-4 w-4" /></button>
        </div>
      </div>
    </motion.aside>
  );

  return <>
    <div className="hidden h-full md:block">{content}</div>
    <AnimatePresence>
      {isMobileOpen && <div className="fixed inset-0 z-50 md:hidden"><motion.button aria-label="Close navigation" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: reduceMotion ? 0 : 0.18 }} onClick={onMobileClose} className="absolute inset-0 bg-slate-950/50 backdrop-blur-[2px]" /><motion.div role="dialog" aria-modal="true" aria-label="Workspace navigation" initial={reduceMotion ? { opacity: 0 } : { x: -270 }} animate={reduceMotion ? { opacity: 1 } : { x: 0 }} exit={reduceMotion ? { opacity: 0 } : { x: -270 }} transition={reduceMotion ? { duration: 0 } : { type: 'spring', damping: 28, stiffness: 300 }} className="relative z-10 h-full w-[252px]">{content}</motion.div></div>}
    </AnimatePresence>
  </>;
};
