import React from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { cn } from '../../utils/cn';

interface TabItem {
  id: string;
  label: string;
  count?: number;
}

interface TabsProps {
  tabs: TabItem[];
  activeTab: string;
  onChange: (id: string) => void;
  className?: string;
}

export const Tabs: React.FC<TabsProps> = ({ tabs, activeTab, onChange, className }) => {
  const reduceMotion = useReducedMotion();
  return (
    <div className={cn('flex items-center gap-1 p-1 bg-slate-50 border border-slate-200 rounded-lg overflow-x-auto', className)}>
      {tabs.map((tab) => {
        const isActive = activeTab === tab.id;
        return (
          <button
            key={tab.id}
            type="button"
            aria-pressed={isActive}
            aria-label={`${tab.label}${tab.count !== undefined ? `, ${tab.count} tickets` : ''}`}
            onClick={() => onChange(tab.id)}
            className={cn(
              'relative px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors shrink-0 flex items-center gap-1.5 cursor-pointer',
              isActive ? 'text-slate-800 font-semibold' : 'text-slate-500 hover:text-slate-800'
            )}
          >
            {isActive && (
              <motion.div
                layoutId="tabs-active-pill"
                className="absolute inset-0 bg-white border border-slate-200 rounded-md shadow-sm"
                transition={reduceMotion ? { duration: 0 } : { type: 'spring', bounce: 0.08, duration: 0.24 }}
              />
            )}
            <span className="relative z-10">{tab.label}</span>
            {tab.count !== undefined && (
              <span
                className={cn(
                  'relative z-10 text-[10px] px-1.5 py-0.2 rounded-full font-mono',
                  isActive ? 'bg-indigo-50 text-indigo-700' : 'bg-slate-100 text-slate-500'
                )}
              >
                {tab.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
};
