import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Toaster } from 'react-hot-toast';

import { useAuthStore } from './store/authStore';
import AppLayout from './components/layout/AppLayout';

import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import VerifyEmailPage from './pages/VerifyEmailPage';
import InfoPage from './pages/InfoPage';
import ForgotPasswordPage from './pages/ForgotPasswordPage';
import ResetPasswordPage from './pages/ResetPasswordPage';
import DashboardPage from './pages/DashboardPage';
import LostReportsPage from './pages/LostReportsPage';
import LostDetailPage from './pages/LostDetailPage';
import FoundReportsPage from './pages/FoundReportsPage';
import FoundDetailPage from './pages/FoundDetailPage';
import MatchesPage from './pages/MatchesPage';
import MatchDetailPage from './pages/MatchDetailPage';
import ReportLostPage from './pages/ReportLostPage';
import ReportFoundPage from './pages/ReportFoundPage';
import AdminUsersPage from './pages/AdminUsersPage';
import AdminStatsPage from './pages/AdminStatsPage';
import AdminInvitePage from './pages/AdminInvitePage';
import AuditLogPage from './pages/AuditLogPage';

const qc = new QueryClient({
  defaultOptions: { queries: { staleTime: 30_000, retry: 1 } },
});

function RequireAuth({ children }) {
  const { isAuthenticated } = useAuthStore();
  return isAuthenticated ? children : <Navigate to="/login" replace />;
}

function RequirePermission({ permission, children }) {
  const { hasPermission } = useAuthStore();
  if (!hasPermission(permission)) return <Navigate to="/dashboard" replace />;
  return children;
}

export default function App() {
  return (
    <QueryClientProvider client={qc}>
      <BrowserRouter>
        <Routes>
          {/* Public */}
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/verify-email" element={<VerifyEmailPage />} />
          <Route path="/info" element={<InfoPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="/reset-password" element={<ResetPasswordPage />} />

          {/* Protected */}
          <Route path="/" element={<RequireAuth><AppLayout /></RequireAuth>}>
            <Route index element={<Navigate to="/dashboard" replace />} />
            <Route path="dashboard" element={<DashboardPage />} />
            <Route path="lost" element={<LostReportsPage />} />
            <Route path="lost/:id" element={<LostDetailPage />} />
            <Route path="found" element={<FoundReportsPage />} />
            <Route path="found/:id" element={<FoundDetailPage />} />
            <Route path="matches" element={<MatchesPage />} />
            <Route path="matches/:id" element={<MatchDetailPage />} />
            <Route path="report/lost" element={<ReportLostPage />} />
            <Route path="report/found" element={<ReportFoundPage />} />
            <Route path="admin/stats" element={
              <RequirePermission permission="view_system_stats"><AdminStatsPage /></RequirePermission>
            } />
            <Route path="admin/users" element={
              <RequirePermission permission="manage_users"><AdminUsersPage /></RequirePermission>
            } />
            <Route path="admin/invite" element={
              <RequirePermission permission="create_invite"><AdminInvitePage /></RequirePermission>
            } />
            <Route path="admin/audit" element={
              <RequirePermission permission="view_audit_logs"><AuditLogPage /></RequirePermission>
            } />
          </Route>
          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
      </BrowserRouter>
      <Toaster
        position="top-right"
        toastOptions={{
          style: { background: '#0f172a', color: '#e2e8f0', border: '1px solid #1e293b', borderRadius: '12px', fontSize: '13px' },
          success: { iconTheme: { primary: '#10b981', secondary: '#0f172a' } },
          error: { iconTheme: { primary: '#ef4444', secondary: '#0f172a' } },
        }}
      />
    </QueryClientProvider>
  );
}
