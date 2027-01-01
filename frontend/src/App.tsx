import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AuthProvider } from './context/AuthContext';
import { ProtectedRoute, PublicOnlyRoute } from './components/auth/ProtectedRoute';
import { AppLayout } from './components/layout/AppLayout';
import { DashboardPage } from './pages/dashboard/DashboardPage';
import { TicketsPage } from './pages/tickets/TicketsPage';
import { TicketDetailsPage } from './pages/tickets/TicketDetailsPage';
import { AiAssistantPage } from './pages/ai-assistant/AiAssistantPage';
import { AnalyticsPage } from './pages/analytics/AnalyticsPage';
import { TeamManagementPage } from './pages/teams/TeamManagementPage';
import { KnowledgeBasePage } from './pages/knowledge-base/KnowledgeBasePage';
import { SettingsPage } from './pages/settings/SettingsPage';
import { LoginPage } from './pages/auth/LoginPage';
import { RegisterPage } from './pages/auth/RegisterPage';
import { PageTransition } from './components/common/PageTransition';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: false,
      staleTime: 1000 * 60 * 2, // 2 minutes
      retry: (failureCount, error: unknown) => {
        // Don't retry on auth errors
        const axiosError = error as { response?: { status?: number } };
        if (axiosError?.response?.status === 401 || axiosError?.response?.status === 403) {
          return false;
        }
        return failureCount < 2;
      },
    },
  },
});

export const App: React.FC = () => {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            {/* Public Auth Routes — redirect to / if already logged in */}
            <Route
              path="/login"
              element={
                <PublicOnlyRoute>
                  <PageTransition><LoginPage /></PageTransition>
                </PublicOnlyRoute>
              }
            />
            <Route
              path="/register"
              element={
                <PublicOnlyRoute>
                  <PageTransition><RegisterPage /></PageTransition>
                </PublicOnlyRoute>
              }
            />

            {/* Protected SaaS Workspace Routes */}
            <Route
              element={
                <ProtectedRoute>
                  <AppLayout />
                </ProtectedRoute>
              }
            >
              <Route path="/" element={<DashboardPage />} />
              <Route path="/tickets" element={<TicketsPage />} />
              <Route path="/tickets/:id" element={<TicketDetailsPage />} />
              <Route path="/ai-assistant" element={<AiAssistantPage />} />

              {/* Staff-only pages — customers are redirected to dashboard */}
              <Route
                path="/analytics"
                element={
                  <ProtectedRoute roles={['ADMIN', 'AGENT']}>
                    <AnalyticsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/teams"
                element={
                  <ProtectedRoute roles={['ADMIN', 'AGENT']}>
                    <TeamManagementPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/knowledge-base"
                element={
                  <ProtectedRoute roles={['ADMIN', 'AGENT']}>
                    <KnowledgeBasePage />
                  </ProtectedRoute>
                }
              />
              <Route path="/settings" element={<SettingsPage />} />
            </Route>

            {/* Catch-all */}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </QueryClientProvider>
  );
};

export default App;
