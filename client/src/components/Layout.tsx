import { useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { Activity, GitBranch, HelpCircle, LayoutDashboard, LogOut, Menu, Plus, Search, ShieldCheck, TicketCheck, Users, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { Avatar } from './UI';
import { TicketFormModal } from './TicketFormModal';
import type { Ticket, User } from '../types';
import { api } from '../api';
import { useEffect } from 'react';

export function Layout() {
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [users, setUsers] = useState<User[]>([]);
  const [quickSearch, setQuickSearch] = useState('');

  useEffect(() => { setMobileOpen(false); }, [location.pathname]);
  useEffect(() => {
    if (user?.role === 'admin') api<User[]>('/users').then(setUsers).catch(() => {});
  }, [user?.role, createOpen]);

  const onCreated = (ticket: Ticket) => {
    setCreateOpen(false);
    navigate(`/tickets?open=${ticket.id}`);
  };

  return <div className="app-shell">
    {mobileOpen && <div className="sidebar-overlay" onClick={() => setMobileOpen(false)} />}
    <aside className={`sidebar ${mobileOpen ? 'sidebar-open' : ''}`}>
      <div className="brand">
        <div className="brand-mark"><TicketCheck size={22} /></div>
        <div><strong>SDesk</strong><span>Service Desk</span></div>
        <button className="sidebar-close icon-btn" onClick={() => setMobileOpen(false)}><X size={18} /></button>
      </div>

      <div className="workspace-pill">
        <span className="online-dot" />
        <div><strong>IT Support</strong><small>Оперативный контур</small></div>
      </div>

      <nav className="side-nav">
        <span className="nav-caption">Рабочее пространство</span>
        <NavLink to="/dashboard" className={({ isActive }) => isActive ? 'active' : ''}><LayoutDashboard size={19} />Дашборд</NavLink>
        <NavLink to="/tickets" className={({ isActive }) => isActive ? 'active' : ''}><TicketCheck size={19} />Заявки</NavLink>
        {user?.role === 'admin' && <NavLink to="/users" className={({ isActive }) => isActive ? 'active' : ''}><Users size={19} />Пользователи</NavLink>}
        <span className="nav-caption">Инженерия</span>
        <NavLink to="/integration" className={({ isActive }) => isActive ? 'active' : ''}><GitBranch size={19} />Vporter<em>Git</em></NavLink>
        <a href="https://github.com/VonJuel/Vporter" target="_blank" rel="noreferrer"><Activity size={19} />Репозиторий ↗</a>
      </nav>

      <div className="sidebar-bottom">
        <div className="role-card">
          {user?.role === 'admin' ? <ShieldCheck size={18} /> : <HelpCircle size={18} />}
          <div><strong>{user?.role === 'admin' ? 'Администратор' : 'Пользователь'}</strong><small>{user?.role === 'admin' ? 'Полный доступ к заявкам' : 'Мои обращения в поддержку'}</small></div>
        </div>
        <div className="user-bar">
          <Avatar name={user?.name} />
          <div className="user-meta"><strong>{user?.name}</strong><span>{user?.email}</span></div>
          <button className="icon-btn" title="Выйти" onClick={logout}><LogOut size={18} /></button>
        </div>
      </div>
    </aside>

    <div className="main-area">
      <header className="topbar">
        <div className="topbar-left">
          <button className="mobile-menu icon-btn" onClick={() => setMobileOpen(true)}><Menu size={21} /></button>
          <form onSubmit={(e) => { e.preventDefault(); navigate(`/tickets${quickSearch ? `?q=${encodeURIComponent(quickSearch)}` : ''}`); }} className="global-search">
            <Search size={17} />
            <input value={quickSearch} onChange={(e) => setQuickSearch(e.target.value)} placeholder="Быстрый поиск заявок..." />
            <kbd>↵</kbd>
          </form>
        </div>
        <div className="topbar-actions">
          <a className="repo-pill" href="https://github.com/VonJuel/Vporter" target="_blank" rel="noreferrer"><GitBranch size={15} /><span>VonJuel/Vporter</span></a>
          <button className="btn btn-primary" onClick={() => setCreateOpen(true)}><Plus size={18} />Новая заявка</button>
        </div>
      </header>
      <main className="page-content"><Outlet /></main>
    </div>

    {createOpen && <TicketFormModal ticket={null} users={users} onClose={() => setCreateOpen(false)} onSaved={onCreated} />}
  </div>;
}
