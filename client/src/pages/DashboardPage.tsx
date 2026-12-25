import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertTriangle, ArrowRight, CheckCircle2, Clock3, FolderGit2, GitBranch, Layers3, Plus, TrendingUp } from 'lucide-react';
import { api } from '../api';
import type { DashboardStats, Ticket, VporterOverview } from '../types';
import { useAuth } from '../context/AuthContext';
import { PriorityBadge, Spinner, StatusBadge } from '../components/UI';
import { relativeDate } from '../utils/format';

export function DashboardPage({ onNew }: { onNew: () => void }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [vporter, setVporter] = useState<VporterOverview | null>(null);

  useEffect(() => {
    api<DashboardStats>('/dashboard/stats').then(setStats).catch(console.error);
    api<VporterOverview>('/integrations/vporter/overview').then(setVporter).catch(() => {});
  }, []);

  if (!stats) return <Spinner label="Собираем статистику..." />;
  const s = stats.summary;
  const closeRate = s.total ? Math.round((s.closed / s.total) * 100) : 0;
  const circumference = 2 * Math.PI * 48;
  const closedDash = (closeRate / 100) * circumference;

  const cards = [
    { label: user?.role === 'admin' ? 'Всего заявок' : 'Мои заявки', value: s.total, sub: `+${s.createdWeek} за неделю`, icon: <Layers3 size={21} />, tone: 'indigo', filter: 'all' },
    { label: 'Ожидают ответа', value: s.open, sub: 'Новые обращения', icon: <Clock3 size={21} />, tone: 'sky', filter: 'open' },
    { label: 'В работе', value: s.inProgress, sub: `${s.urgent} с высоким приоритетом`, icon: <TrendingUp size={21} />, tone: 'amber', filter: 'in_progress' },
    { label: 'Решено за неделю', value: s.closedWeek, sub: `Всего закрыто: ${s.closed}`, icon: <CheckCircle2 size={21} />, tone: 'emerald', filter: 'closed' },
  ];

  return <div className="page-stack">
    <div className="page-header">
      <div><span className="page-kicker">ОБЗОР СИСТЕМЫ</span><h1>Здравствуйте, {user?.name.split(' ')[0]} 👋</h1><p>Актуальная картина по обращениям и нагрузке службы поддержки.</p></div>
      <button className="btn btn-primary" onClick={onNew}><Plus size={18} />Создать заявку</button>
    </div>

    <div className="kpi-grid">
      {cards.map((card) => <button key={card.label} className="kpi-card" onClick={() => navigate(`/tickets?status=${card.filter}`)}>
        <div className={`kpi-icon ${card.tone}`}>{card.icon}</div>
        <div className="kpi-value">{card.value}</div>
        <div className="kpi-label">{card.label}</div>
        <div className="kpi-sub">{card.sub}</div>
      </button>)}
    </div>

    <div className="dashboard-grid-main">
      <section className="panel">
        <div className="panel-head"><div><h3>Состояние очереди</h3><p>Распределение по текущим статусам</p></div><Link to="/tickets" className="text-link">Все заявки <ArrowRight size={15} /></Link></div>
        <div className="status-overview">
          <div className="donut-wrap">
            <svg viewBox="0 0 120 120" className="donut-svg">
              <circle cx="60" cy="60" r="48" fill="none" stroke="#e2e8f0" strokeWidth="12" />
              <circle cx="60" cy="60" r="48" fill="none" stroke="#6366f1" strokeWidth="12" strokeDasharray={`${closedDash} ${circumference}`} strokeLinecap="round" transform="rotate(-90 60 60)" />
            </svg>
            <div className="donut-center"><strong>{closeRate}%</strong><span>закрыто</span></div>
          </div>
          <div className="status-breakdown">
            <div><span><i className="dot sky" />Открытые</span><strong>{s.open}</strong></div>
            <div><span><i className="dot amber" />В работе</span><strong>{s.inProgress}</strong></div>
            <div><span><i className="dot emerald" />Закрытые</span><strong>{s.closed}</strong></div>
          </div>
        </div>
        <div className="priority-summary">
          {(['critical', 'high', 'medium', 'low'] as const).map((p) => {
            const count = stats.byPriority.find((x) => x.priority === p)?.count || 0;
            const pct = s.total ? Math.max(4, (count / s.total) * 100) : 0;
            return <div className="priority-bar-row" key={p}><span>{p === 'critical' ? 'Критичный' : p === 'high' ? 'Высокий' : p === 'medium' ? 'Средний' : 'Низкий'}</span><div className="bar-track"><div className={`bar-fill prio-bar-${p}`} style={{ width: `${pct}%` }} /></div><b>{count}</b></div>;
          })}
        </div>
      </section>

      <section className="panel vporter-mini-card">
        <div className="vporter-mini-head"><div className="github-logo"><GitBranch size={24} /></div><span className={`connection-pill ${vporter && !vporter.warning ? 'ok' : ''}`}>{vporter ? (vporter.warning ? 'Лимит API' : 'GitHub Online') : 'Проверка связи'}</span></div>
        <span className="page-kicker">GIT ИНТЕГРАЦИЯ</span>
        <h3>{vporter?.configuredRepo || 'VonJuel/Vporter'}</h3>
        <p>{vporter?.repository.description || (vporter?.repository.empty ? 'Репозиторий подключён и готов к первому push. Следите за ветками и коммитами из заявок.' : 'Статус репозитория и связь с инженерными задачами.')}</p>
        {vporter && <div className="repo-mini-stats"><span><strong>{vporter.repository.openIssues}</strong> issues</span><span><strong>{vporter.branches.length}</strong> веток</span><span><strong>{vporter.pulls.length}</strong> PR</span></div>}
        <Link to="/integration" className="btn btn-dark full-width"><FolderGit2 size={17} />Открыть модуль Vporter</Link>
      </section>
    </div>

    <div className="dashboard-grid-bottom">
      <section className="panel recent-panel">
        <div className="panel-head"><div><h3>Последняя активность</h3><p>Обновлённые обращения</p></div><Link to="/tickets" className="text-link">Перейти <ArrowRight size={15} /></Link></div>
        <div className="compact-ticket-list">
          {stats.recent.map((t: Ticket) => <button className="compact-ticket" key={t.id} onClick={() => navigate(`/tickets?open=${t.id}`)}>
            <div className="compact-ticket-main"><span className="ticket-number">SD-{t.ticketNumber}</span><strong>{t.title}</strong><small>{t.requesterName} · обновлено {relativeDate(t.updatedAt)}</small></div>
            <div className="compact-badges"><PriorityBadge priority={t.priority} /><StatusBadge status={t.status} /></div>
          </button>)}
        </div>
      </section>

      <section className="panel">
        <div className="panel-head"><div><h3>{user?.role === 'admin' ? 'Нагрузка команды' : 'Открытые категории'}</h3><p>{user?.role === 'admin' ? 'Активные заявки на исполнителях' : 'По чему чаще всего нужна помощь'}</p></div></div>
        {user?.role === 'admin' ? <div className="workload-list">
          {stats.workload.map((w) => <div key={w.id} className="workload-row"><div className="avatar avatar-sm">{w.name.slice(0, 2).toUpperCase()}</div><div className="workload-info"><strong>{w.name}</strong><div className="bar-track"><div className="bar-fill blue" style={{ width: `${Math.min(100, w.active * 14)}%` }} /></div></div><b>{w.active}</b></div>)}
          {s.urgent > 0 && <div className="urgent-note"><AlertTriangle size={17} /><span>Внимание: <strong>{s.urgent} срочных заявок</strong> ждут решения.</span></div>}
        </div> : <div className="category-chips-grid">
          {(stats.byCategory.length ? stats.byCategory : [{ category: 'general', count: 0 }]).map((c) => <Link key={c.category} to="/tickets" className="category-stat"><span>{c.category}</span><strong>{c.count}</strong></Link>)}
        </div>}
      </section>
    </div>
  </div>;
}
