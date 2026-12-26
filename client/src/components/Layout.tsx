import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { Activity, GitBranch, HelpCircle, LayoutDashboard, LogOut, Menu, Moon, Plus, Search, ShieldCheck, Sun, TicketCheck, Users, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { Avatar } from './UI';
import { TicketFormModal } from './TicketFormModal';
import type { Ticket, User } from '../types';
import { api } from '../api';

export function Layout() {
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const location = useLocation();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [users, setUsers] = useState<User[]>([]);
  const [quickSearch, setQuickSearch] = useState('');
  const [clock, setClock] = useState(() => new Date());

  useEffect(() => {
    const timer = setInterval(() => setClock(new Date()), 30_000);
    return () => clearInterval(timer);
  }, []);
  useEffect(() => { setMobileOpen(false); }, [location.pathname]);
  useEffect(() => {
    if (user?.role === 'admin') api<User[]>('/users').then(setUsers).catch(() => {});
  }, [user?.role, createOpen]);

  const onCreated = (ticket: Ticket) => {
    setCreateOpen(false);
    navigate(`/tickets?open=${ticket.id}`);
  };

  const sectionName = location.pathname.startsWith('/tickets') ? 'Очередь заявок'
    : location.pathname.startsWith('/integration') ? 'Инженерный контур / Vporter'
      : location.pathname.startsWith('/users') ? 'Доступ и роли' : 'Оперативный дашборд';

  return <div className="app-shell">
    {mobileOpen && <div className="sidebar-overlay" onClick={() => setMobileOpen(false)} />}
    <aside className={`sidebar ${mobileOpen ? 'sidebar-open' : ''}`}>
      <div className="brand">
        <div className="brand-mark">SD<span>//</span></div>
        <div><strong>SDESK</strong><span>Оперативный контур</span></div>
        <button className="sidebar-close icon-btn" onClick={() => setMobileOpen(false)}><X size={18} /></button>
      </div>

      <div className="workspace-pill">
        <span className="online-dot" />
        <div><strong>УЗЕЛ №01 · ONLINE</strong><small>IT Service Operations</small></div>
        <span className="node-code">RU</span>
      </div>

      <nav className="side-nav">
        <span className="nav-caption">01 / Диспетчерская</span>
        <NavLink to="/dashboard"><span className="nav-index">01</span><LayoutDashboard size={17} />Обзор контура</NavLink>
        <NavLink to="/tickets"><span className="nav-index">02</span><TicketCheck size={17} />Заявки</NavLink>
        {user?.role === 'admin' && <NavLink to="/users"><span className="nav-index">03</span><Users size={17} />Операторы и роли</NavLink>}
        <span className="nav-caption">02 / Инженерия</span>
        <NavLink to="/integration"><span className="nav-index">04</span><GitBranch size={17} />Vporter<em>REPO</em></NavLink>
        <a href="https://github.com/VonJuel/Vporter" target="_blank" rel="noreferrer"><span className="nav-index">↗</span><Activity size={17} />GitHub / внешний</a>
      </nav>

      <div className="sidebar-bottom">
        <div className="role-card">
          {user?.role === 'admin' ? <ShieldCheck size={18} /> : <HelpCircle size={18} />}
          <div><strong>{user?.role === 'admin' ? 'ROOT / АДМИНИСТРАТОР' : 'OPERATOR / USER'}</strong><small>{user?.role === 'admin' ? 'Полный доступ к очереди' : 'Контур личных обращений'}</small></div>
        </div>
        <div className="user-bar">
          <Avatar name={user?.name} />
          <div className="user-meta"><strong>{user?.name}</strong><span>{user?.email}</span></div>
          <button className="icon-btn" title="Выйти" onClick={logout}><LogOut size={17} /></button>
        </div>
      </div>
    </aside>

    <div className="main-area">
      <header className="topbar">
        <div className="topbar-left">
          <button className="mobile-menu icon-btn" onClick={() => setMobileOpen(true)}><Menu size={21} /></button>
          <div className="breadcrumb"><span>SDESK</span><b>/</b><strong>{sectionName}</strong></div>
        </div>
        <div className="topbar-actions">
          <form onSubmit={(e) => { e.preventDefault(); navigate(`/tickets${quickSearch ? `?q=${encodeURIComponent(quickSearch)}` : ''}`); }} className="global-search">
            <Search size={15} />
            <input value={quickSearch} onChange={(e) => setQuickSearch(e.target.value)} placeholder="Поиск SD-ID..." aria-label="Поиск заявок" />
          </form>
          <div className="top-clock">{clock.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })}<span className="hw-cursor" aria-hidden="true" /> LOCAL</div>
          <button className="icon-btn theme-toggle" type="button" onClick={toggleTheme} title={theme === 'dark' ? 'Переключить на светлую тему' : 'Переключить на тёмную тему'} aria-label={theme === 'dark' ? 'Включить светлую тему' : 'Включить тёмную тему'}>
            {theme === 'dark' ? <Sun size={17} /> : <Moon size={17} />}
          </button>
          <button className="btn btn-primary" onClick={() => setCreateOpen(true)}><Plus size={17} />Новая заявка</button>
        </div>
      </header>
      <main className="page-content"><Outlet /></main>
    </div>

    {createOpen && <TicketFormModal ticket={null} users={users} onClose={() => setCreateOpen(false)} onSaved={onCreated} />}
  </div>;
}
