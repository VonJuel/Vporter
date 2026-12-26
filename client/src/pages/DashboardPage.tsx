import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertTriangle, ArrowRight, ArrowUpRight, CheckCircle2, Clock3, GitBranch, Plus, Radio, ShieldAlert } from 'lucide-react';
import { api } from '../api';
import type { DashboardStats, VporterOverview } from '../types';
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

  if (!stats) return <Spinner label="Считываем телеметрию..." />;
  const s = stats.summary;
  const closeRate = s.total ? Math.round((s.closed / s.total) * 100) : 0;
  const circumference = 2 * Math.PI * 48;
  const closedDash = (closeRate / 100) * circumference;
  const activeTotal = s.open + s.inProgress;

  const cards = [
    { code: 'ALL', label: user?.role === 'admin' ? 'Всего обращений' : 'Мои обращения', value: s.total, sub: `+${s.createdWeek} за 7 дней`, filter: 'all' },
    { code: 'NEW', label: 'Ожидают реакции', value: s.open, sub: 'Очередь на входе', icon: <Clock3 size={20} />, filter: 'open' },
    { code: 'ACT', label: 'В работе сейчас', value: s.inProgress, sub: `${s.urgent} приоритетных`, icon: <Radio size={20} />, filter: 'in_progress' },
    { code: 'CLS', label: 'Закрыто за неделю', value: s.closedWeek, sub: `Всего решено: ${s.closed}`, icon: <CheckCircle2 size={20} />, filter: 'closed' },
  ];

  return <div className="page-stack dashboard-page">
    <section className="dashboard-command">
      <div className="command-intro">
        <div className="command-meta"><span className="live-tag"><i />LIVE FEED</span><span>КОНТУР ПОДДЕРЖКИ / {new Date().toLocaleDateString('ru-RU')}</span></div>
        <h1>Пульт поддержки<span className="accent-dot">.</span></h1>
        <p>Очередь инцидентов, загрузка операторов и код в одном контуре. Сейчас на связи — <strong>{user?.name}</strong>.</p>
        <div className="command-actions">
          <button className="btn btn-primary" onClick={onNew}><Plus size={18} />Зарегистрировать заявку</button>
          <button className="btn btn-secondary" onClick={() => navigate('/tickets')}>Открыть очередь <ArrowRight size={16} /></button>
        </div>
      </div>
      <div className="pulse-panel">
        <div className="pulse-top"><span><i className="online-dot" />ТЕКУЩАЯ НАГРУЗКА</span><span>Q-STATUS</span></div>
        <div className="pulse-number-row"><strong>{String(activeTotal).padStart(2, '0')}</strong><div>активных<br />обращения<small>в контуре сейчас</small></div></div>
        <div className="pulse-alert-row"><ShieldAlert size={17} /><span>{s.urgent > 0 ? `${s.urgent} требуют повышенного внимания` : 'Критических сигналов нет'}</span><button onClick={() => navigate('/tickets?sort=priority')} aria-label="Открыть приоритетные заявки"><ArrowUpRight size={17} /></button></div>
      </div>
    </section>

    <section className="kpi-grid">
      {cards.map((card, index) => <button key={card.code} className={`kpi-card kpi-${card.code.toLowerCase()}`} onClick={() => navigate(`/tickets?status=${card.filter}`)}>
        <div className="kpi-top"><span>{String(index + 1).padStart(2, '0')} / {card.code}</span>{card.icon || <ArrowUpRight size={19} />}</div>
        <div className="kpi-value">{String(card.value).padStart(2, '0')}</div>
        <div className="kpi-label">{card.label}</div>
        <div className="kpi-sub">{card.sub}</div>
      </button>)}
    </section>

    <div className="dashboard-grid-main">
      <section className="panel queue-panel">
        <div className="panel-head"><div><span className="module-code">MOD.01</span><h3>Топология очереди</h3><p>Структура заявок по статусам и приоритетам</p></div><Link to="/tickets" className="text-link">Полная матрица <ArrowRight size={14} /></Link></div>
        <div className="queue-analytics-body">
          <div className="status-overview">
            <div className="donut-wrap">
              <svg viewBox="0 0 120 120" className="donut-svg">
                <circle cx="60" cy="60" r="48" fill="none" stroke="var(--line-dark)" strokeWidth="9" />
                <circle cx="60" cy="60" r="48" fill="none" stroke="var(--accent)" strokeWidth="9" strokeDasharray={`${closedDash} ${circumference}`} strokeLinecap="butt" transform="rotate(-90 60 60)" />
              </svg>
              <div className="donut-center"><strong>{closeRate}%</strong><span>resolved</span></div>
            </div>
            <div className="status-breakdown">
              <div><span><i className="dot sky" />Открытые</span><strong>{String(s.open).padStart(2, '0')}</strong></div>
              <div><span><i className="dot amber" />В работе</span><strong>{String(s.inProgress).padStart(2, '0')}</strong></div>
              <div><span><i className="dot emerald" />Закрытые</span><strong>{String(s.closed).padStart(2, '0')}</strong></div>
            </div>
          </div>
          <div className="priority-summary">
            <div className="subhead-label">РАСПРЕДЕЛЕНИЕ ПО КРИТИЧНОСТИ</div>
            {(['critical', 'high', 'medium', 'low'] as const).map((p) => {
              const count = stats.byPriority.find((x) => x.priority === p)?.count || 0;
              const pct = s.total ? Math.max(3, (count / s.total) * 100) : 0;
              return <div className="priority-bar-row" key={p}><span>{p === 'critical' ? 'P1 · Критичный' : p === 'high' ? 'P2 · Высокий' : p === 'medium' ? 'P3 · Средний' : 'P4 · Низкий'}</span><div className="bar-track"><div className={`bar-fill prio-bar-${p}`} style={{ width: `${pct}%` }} /></div><b>{String(count).padStart(2, '0')}</b></div>;
            })}
          </div>
        </div>
      </section>

      <section className="panel vporter-mini-card">
        <div className="vporter-mini-head"><div className="github-logo"><GitBranch size={23} /></div><span className={`connection-pill ${vporter && !vporter.warning ? 'ok' : ''}`}>{vporter ? (vporter.warning ? 'API LIMITED' : 'SYNC OK') : 'SYNC...'}</span></div>
        <span className="module-code">MOD.02 / GIT LINK</span>
        <h3>{vporter?.configuredRepo || 'VonJuel/Vporter'}</h3>
        <p>{vporter?.repository.empty ? 'Канал с репозиторием активен. Ожидаем первый push для синхронизации веток и коммитов.' : vporter?.repository.description || 'Контур разработки и операционных заявок соединён.'}</p>
        <div className="repo-mini-stats"><span><strong>{vporter?.repository.openIssues ?? 0}</strong>issues</span><span><strong>{vporter?.branches.length ?? 0}</strong>веток</span><span><strong>{vporter?.pulls.length ?? 0}</strong>PR</span></div>
        <Link to="/integration" className="btn vporter-cta full-width"><GitBranch size={16} />Перейти в инженерный узел <ArrowUpRight size={15} /></Link>
      </section>
    </div>

    <div className="dashboard-grid-bottom">
      <section className="panel recent-panel">
        <div className="panel-head"><div><span className="module-code">LOG.STREAM</span><h3>Последние сигналы</h3><p>Обновлённые обращения в порядке активности</p></div><Link to="/tickets" className="text-link">Все заявки <ArrowRight size={14} /></Link></div>
        <div className="compact-ticket-list">
          {stats.recent.map((t) => <button className="compact-ticket" key={t.id} onClick={() => navigate(`/tickets?open=${t.id}`)}>
            <div className="compact-ticket-main"><span className="ticket-number">SD-{String(t.ticketNumber).padStart(3, '0')}</span><strong>{t.title}</strong><small>{t.requesterName} · {relativeDate(t.updatedAt)}</small></div>
            <div className="compact-badges"><PriorityBadge priority={t.priority} /><StatusBadge status={t.status} /><ArrowUpRight size={15} className="row-arrow" /></div>
          </button>)}
        </div>
      </section>

      <section className="panel workload-panel">
        <div className="panel-head"><div><span className="module-code">CAPACITY</span><h3>{user?.role === 'admin' ? 'Диспетчеры на линии' : 'Зоны ответственности'}</h3><p>{user?.role === 'admin' ? 'Распределение открытой нагрузки' : 'Категории открытых обращений'}</p></div></div>
        {user?.role === 'admin' ? <div className="workload-list">
          {stats.workload.map((w) => <div key={w.id} className="workload-row"><div className="avatar avatar-sm">{w.name.slice(0, 2).toUpperCase()}</div><div className="workload-info"><strong>{w.name}</strong><div className="bar-track"><div className="bar-fill blue" style={{ width: `${Math.min(100, w.active * 16)}%` }} /></div></div><b>{String(w.active).padStart(2, '0')}</b></div>)}
          {s.urgent > 0 && <div className="urgent-note"><AlertTriangle size={17} /><span><strong>P1 / P2:</strong> {s.urgent} срочных обращений ждут решения.</span></div>}
        </div> : <div className="category-chips-grid">
          {(stats.byCategory.length ? stats.byCategory : [{ category: 'general', count: 0 }]).map((c) => <Link key={c.category} to="/tickets" className="category-stat"><span>{c.category}</span><strong>{c.count}</strong></Link>)}
        </div>}
      </section>
    </div>
  </div>;
}
