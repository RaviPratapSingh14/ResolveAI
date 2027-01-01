import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useNavigate } from 'react-router-dom';
import { Bell, Building2, ChevronDown, LogOut, Menu, Plus, Search, Settings, UserRound } from 'lucide-react';
import { Avatar } from '../common/Avatar';
import { useAuth } from '../../context/AuthContext';

interface TopbarProps { onToggleMobileSidebar?: () => void; onSearch?: (query: string) => void; }

export const Topbar: React.FC<TopbarProps> = ({ onToggleMobileSidebar, onSearch }) => {
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const reduceMotion = useReducedMotion();
  const [searchValue, setSearchValue] = useState('');
  const [isNotifOpen, setIsNotifOpen] = useState(false);
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const notifRef = useRef<HTMLDivElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);
  const displayName = user?.fullName || `${user?.firstName ?? ''} ${user?.lastName ?? ''}`.trim() || user?.email || 'User';
  const role = user?.role === 'ADMIN' ? 'Admin' : user?.role === 'AGENT' ? 'Support agent' : 'Customer';

  useEffect(() => {
    const outside = (event: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(event.target as Node)) setIsNotifOpen(false);
      if (profileRef.current && !profileRef.current.contains(event.target as Node)) setIsProfileOpen(false);
    };
    document.addEventListener('mousedown', outside);
    return () => document.removeEventListener('mousedown', outside);
  }, []);

  const submitSearch = (event: React.FormEvent) => {
    event.preventDefault();
    const query = searchValue.trim();
    if (onSearch) onSearch(query);
    navigate(query ? `/tickets?search=${encodeURIComponent(query)}` : '/tickets');
  };

  return <header className="relative z-20 flex h-[68px] shrink-0 items-center justify-between gap-3 border-b border-[#e7ebf2] bg-white px-4 sm:px-6">
    <div className="flex min-w-0 flex-1 items-center gap-3">
      <button type="button" onClick={onToggleMobileSidebar} aria-label="Open navigation" className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-800 md:hidden"><Menu className="h-[18px] w-[18px]" /></button>
      <form onSubmit={submitSearch} role="search" className="relative w-full max-w-[430px]">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
        <input aria-label="Search tickets" value={searchValue} onChange={(event) => setSearchValue(event.target.value)} placeholder="Search tickets, customers..." className="h-9 w-full rounded-lg border border-[#e8ebf1] bg-[#f8f9fc] pl-9 pr-12 text-xs text-slate-800 placeholder:text-slate-400 transition focus:border-[#aab8f8] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#4568e8]/10" />
        <kbd className="absolute right-2.5 top-1/2 hidden -translate-y-1/2 rounded border border-slate-200 bg-white px-1.5 py-0.5 text-[10px] text-slate-400 sm:block">↵</kbd>
      </form>
    </div>
    <div className="flex shrink-0 items-center gap-1.5 sm:gap-3">
      {user?.organizationName && <div className="hidden items-center gap-2 border-r border-slate-200 pr-4 text-xs font-medium text-slate-600 lg:flex"><Building2 className="h-4 w-4 text-slate-400" /><span className="max-w-[150px] truncate">{user.organizationName}</span></div>}
      <button type="button" aria-label="Create ticket" onClick={() => navigate('/tickets?create=true')} className="inline-flex h-9 w-9 items-center justify-center gap-2 rounded-lg bg-[#4568e8] text-xs font-semibold text-white shadow-sm transition hover:bg-[#3658d6] sm:w-auto sm:px-3"><Plus className="h-4 w-4" /><span className="sr-only sm:not-sr-only">New ticket</span></button>
      <div className="relative" ref={notifRef}>
        <button type="button" aria-label="Notifications" aria-expanded={isNotifOpen} onClick={() => setIsNotifOpen((value) => !value)} className="relative rounded-lg p-2 text-slate-500 transition hover:bg-slate-100 hover:text-slate-800"><Bell className="h-[17px] w-[17px]" /></button>
        <AnimatePresence>{isNotifOpen && <motion.div initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 5 }} animate={{ opacity: 1, y: 0 }} exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 4 }} transition={{ duration: reduceMotion ? 0 : 0.18 }} className="absolute right-0 mt-2 w-72 rounded-xl border border-slate-200 bg-white p-4 shadow-xl"><div className="flex items-center gap-2 text-sm font-semibold text-slate-800"><Bell className="h-4 w-4 text-slate-400" /> Notifications</div><p className="mt-2 text-xs leading-5 text-slate-500">Notification data is not available in this workspace yet.</p></motion.div>}</AnimatePresence>
      </div>
      <div className="mx-1 h-7 w-px bg-slate-200" />
      <div className="relative" ref={profileRef}>
        <button type="button" aria-expanded={isProfileOpen} onClick={() => setIsProfileOpen((value) => !value)} className="flex items-center gap-2 rounded-lg p-1 transition hover:bg-slate-50">
          <Avatar name={displayName} src={user?.avatarUrl} size="sm" />
          <span className="hidden text-left sm:block"><span className="block max-w-[120px] truncate text-xs font-semibold text-slate-700">{displayName}</span><span className="block text-[10px] text-slate-400">{role}</span></span>
          <ChevronDown className="hidden h-3.5 w-3.5 text-slate-400 sm:block" />
        </button>
        <AnimatePresence>{isProfileOpen && <motion.div initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 5 }} animate={{ opacity: 1, y: 0 }} exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 4 }} transition={{ duration: reduceMotion ? 0 : 0.18 }} className="absolute right-0 mt-2 w-60 rounded-xl border border-slate-200 bg-white p-2 shadow-xl">
          <div className="border-b border-slate-100 px-3 py-2"><p className="truncate text-xs font-semibold text-slate-800">{displayName}</p><p className="truncate text-[11px] text-slate-500">{user?.email}</p><p className="mt-1 text-[10px] font-medium text-indigo-600">{role}</p></div>
          <button type="button" onClick={() => { navigate('/settings'); setIsProfileOpen(false); }} className="mt-1 flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-xs text-slate-600 hover:bg-slate-50"><UserRound className="h-4 w-4" />Account profile</button>
          <button type="button" onClick={() => { navigate('/settings'); setIsProfileOpen(false); }} className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-xs text-slate-600 hover:bg-slate-50"><Settings className="h-4 w-4" />Workspace settings</button>
          <button type="button" onClick={logout} className="mt-1 flex w-full items-center gap-2.5 border-t border-slate-100 px-3 py-2.5 text-xs text-rose-600 hover:bg-rose-50"><LogOut className="h-4 w-4" />Sign out</button>
        </motion.div>}</AnimatePresence>
      </div>
    </div>
  </header>;
};
