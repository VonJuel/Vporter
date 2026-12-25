import { useEffect, useState } from 'react';
import { Navigate, Route, Routes, useNavigate } from 'react-router-dom';
import type { ReactNode } from 'react';
import { useAuth } from './context/AuthContext';
import { Layout } from './components/Layout';
import { LoginPage } from './pages/LoginPage';
import { DashboardPage } from './pages/DashboardPage';
import { TicketsPage } from './pages/TicketsPage';
import { IntegrationPage } from './pages/IntegrationPage';
import { UsersPage } from './pages/UsersPage';
import { Spinner } from './components/UI';
import { api } from './api';
import type { Ticket, User } from './types';
import { TicketFormModal } from './components/TicketFormModal';

function Protected({ children, adminOnly }: { children: ReactNode; adminOnly?: boolean }) {
  const { user, loading } = useAuth();
  if (loading) return <div className="fullscreen-loader"><Spinner label="Проверка сессии..." /></div>;
  if (!user) return <Navigate to="/login" replace />;
  if (adminOnly && user.role !== 'admin') return <Navigate to="/dashboard" replace />;
  return children;
}

function DashboardRoute() {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [users, setUsers] = useState<User[]>([]);
  const { user } = useAuth();
  useEffect(() => { if (open && user?.role === 'admin') api<User[]>('/users').then(setUsers).catch(() => {}); }, [open, user?.role]);
  return <>
    <DashboardPage onNew={() => setOpen(true)} />
    {open && <TicketFormModal ticket={null} users={users} onClose={() => setOpen(false)} onSaved={(t: Ticket) => { setOpen(false); navigate(`/tickets?open=${t.id}`); }} />}
  </>;
}

export default function App() {
  const { user, loading } = useAuth();
  return <Routes>
    <Route path="/login" element={loading ? <div className="fullscreen-loader"><Spinner /></div> : user ? <Navigate to="/dashboard" replace /> : <LoginPage />} />
    <Route path="/" element={<Protected><Layout /></Protected>}>
      <Route index element={<Navigate to="/dashboard" replace />} />
      <Route path="dashboard" element={<DashboardRoute />} />
      <Route path="tickets" element={<TicketsPage />} />
      <Route path="integration" element={<IntegrationPage />} />
      <Route path="users" element={<Protected adminOnly><UsersPage /></Protected>} />
    </Route>
    <Route path="*" element={<Navigate to="/dashboard" replace />} />
  </Routes>;
}
