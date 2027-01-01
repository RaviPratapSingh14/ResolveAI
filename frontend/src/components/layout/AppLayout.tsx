import React, { useState } from 'react';
import { Outlet } from 'react-router-dom';
import { Sidebar } from './Sidebar';
import { Topbar } from './Topbar';
import { PageTransition } from '../common/PageTransition';

export const AppLayout: React.FC = () => {
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);

  return (
    <div className="flex h-dvh w-full overflow-hidden bg-gray-50 text-slate-800 antialiased">
      <Sidebar
        isMobileOpen={isMobileSidebarOpen}
        onMobileClose={() => setIsMobileSidebarOpen(false)}
        collapsed={isSidebarCollapsed}
        onToggleCollapsed={() => setIsSidebarCollapsed((value) => !value)}
      />

      <div className="flex h-full min-w-0 flex-1 flex-col overflow-hidden">
        <Topbar onToggleMobileSidebar={() => setIsMobileSidebarOpen(true)} />
        <main className="app-content flex-1 overflow-y-auto bg-[#f5f7fb] p-4 sm:p-6 lg:px-8 lg:py-7">
          <PageTransition><Outlet /></PageTransition>
        </main>
      </div>
    </div>
  );
};
