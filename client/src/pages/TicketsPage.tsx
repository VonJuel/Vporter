import { useCallback, useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ChevronLeft, ChevronRight, Filter, Inbox, Link2, MessageSquare, Plus, RotateCcw, Search, SlidersHorizontal } from 'lucide-react';
import { api } from '../api';
import type { Ticket, User } from '../types';
import { useAuth } from '../context/AuthContext';
import { formatDate, labelCategory } from '../utils/format';
import { EmptyState, PriorityBadge, Spinner, StatusBadge } from '../components/UI';
import { TicketFormModal } from '../components/TicketFormModal';
import { TicketDrawer } from '../components/TicketDrawer';

interface TicketPage { items: Ticket[]; total: number; page: number; pages: number }

export function TicketsPage() {
  const { user } = useAuth();
  const [params, setParams] = useSearchParams();
  const [search, setSearch] = useState(params.get('q') || '');
  const [debouncedSearch, setDebouncedSearch] = useState(search);
  const status = params.get('status') || 'all';
  const priority = params.get('priority') || 'all';
  const category = params.get('category') || 'all';
  const sort = params.get('sort') || 'updated';
  const page = Number(params.get('page') || 1);
  const openId = params.get('open') ? Number(params.get('open')) : null;

  const [data, setData] = useState<TicketPage | null>(null);
  const [users, setUsers] = useState<User[]>([]);
  const [createOpen, setCreateOpen] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedSearch(search);
      setParams((prev) => { const next = new URLSearchParams(prev); if (search) next.set('q', search); else next.delete('q'); next.delete('page'); return next; }, { replace: true });
    }, 350);
    return () => clearTimeout(t);
  }, [search, setParams]);

  useEffect(() => {
    if (user?.role === 'admin') api<User[]>('/users').then(setUsers).catch(() => {});
  }, [user?.role]);
  const urlQuery = params.get('q') || '';
  useEffect(() => { setSearch(urlQuery); }, [urlQuery]);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    const qs = new URLSearchParams({ status, priority, category, sort, page: String(page), limit: '10' });
    if (debouncedSearch) qs.set('q', debouncedSearch);
    api<TicketPage>(`/tickets?${qs}`, { signal: controller.signal })
      .then(setData).catch((e) => { if (e.name !== 'AbortError') console.error(e); }).finally(() => setLoading(false));
    return () => controller.abort();
  }, [status, priority, category, sort, page, debouncedSearch, reloadKey]);

  const setFilter = (key: string, value: string) => {
    setParams((prev) => {
      const next = new URLSearchParams(prev);
      if (!value || value === 'all') next.delete(key); else next.set(key, value);
      next.delete('page');
      return next;
    });
  };

  const closeDrawer = useCallback(() => {
    setParams((prev) => { const next = new URLSearchParams(prev); next.delete('open'); return next; }, { replace: true });
  }, [setParams]);

  const statusTabs = [{ key: 'all', label: 'Все' }, { key: 'open', label: 'Открытые' }, { key: 'in_progress', label: 'В работе' }, { key: 'closed', label: 'Закрытые' }];
  const hasFilters = status !== 'all' || priority !== 'all' || category !== 'all' || Boolean(debouncedSearch);

  return <div className="page-stack">
    <div className="page-header">
      <div><span className="page-kicker">ОБРАЩЕНИЯ</span><h1>{user?.role === 'admin' ? 'Очередь заявок' : 'Мои заявки'}</h1><p>{user?.role === 'admin' ? 'Управление всеми обращениями клиентов и сотрудников' : 'Создавайте обращения и отслеживайте ход их решения'}</p></div>
      <button className="btn btn-primary" onClick={() => setCreateOpen(true)}><Plus size={18} />Новая заявка</button>
    </div>

    <section className="panel tickets-panel">
      <div className="tickets-toolbar-top">
        <div className="status-tabs">{statusTabs.map((t) => <button key={t.key} className={status === t.key ? 'active' : ''} onClick={() => setFilter('status', t.key)}>{t.label}</button>)}</div>
        <div className="sort-select"><SlidersHorizontal size={15} /><select value={sort} onChange={(e) => setFilter('sort', e.target.value)}><option value="updated">Сначала обновлённые</option><option value="created">Сначала новые</option><option value="priority">По приоритету</option><option value="number">По номеру</option></select></div>
      </div>

      <div className="filters-bar">
        <form className="search-input" onSubmit={(e: FormEvent) => e.preventDefault()}><Search size={17} /><input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Поиск по номеру, заголовку или описанию..." />{search && <button type="button" onClick={() => setSearch('')}>×</button>}</form>
        <div className="filter-selects">
          <span className="filter-label"><Filter size={14} />Фильтры:</span>
          <select value={priority} onChange={(e) => setFilter('priority', e.target.value)}><option value="all">Любой приоритет</option><option value="critical">Критичный</option><option value="high">Высокий</option><option value="medium">Средний</option><option value="low">Низкий</option></select>
          <select value={category} onChange={(e) => setFilter('category', e.target.value)}><option value="all">Все категории</option><option value="network">Сеть и VPN</option><option value="access">Доступы</option><option value="infra">Инфраструктура</option><option value="hardware">Оборудование</option><option value="vporter">Vporter / Git</option><option value="general">Общие</option></select>
          {hasFilters && <button className="btn-text" onClick={() => { setSearch(''); setParams({}); }}><RotateCcw size={14} />Сбросить</button>}
        </div>
      </div>

      <div className="table-meta">Найдено заявок: <strong>{data?.total ?? 0}</strong></div>
      {loading && !data ? <Spinner /> : !data?.items.length ? (
        <EmptyState icon={<Inbox size={28} />} title="Заявки не найдены" description={hasFilters ? 'Попробуйте изменить поисковый запрос или сбросить фильтры.' : 'Создайте первую заявку — команда поддержки увидит её сразу.'} action={hasFilters ? <button className="btn btn-secondary" onClick={() => { setSearch(''); setParams({}); }}>Сбросить фильтры</button> : <button className="btn btn-primary" onClick={() => setCreateOpen(true)}>Создать заявку</button>} />
      ) : <>
        <div className="table-wrap">
          <table className="tickets-table">
            <thead><tr><th>№</th><th>Заявка</th><th>Статус</th><th>Приоритет</th><th>Исполнитель</th><th>Обновлена</th></tr></thead>
            <tbody>{data.items.map((t) => <tr key={t.id} onClick={() => setParams((prev) => { const n = new URLSearchParams(prev); n.set('open', String(t.id)); return n; })}>
              <td><span className="ticket-number">#{t.ticketNumber}</span></td>
              <td><div className="ticket-cell-title"><strong>{t.title}</strong><div className="ticket-submeta"><span>{labelCategory(t.category)}</span><span>· от {t.requesterName}</span>{t.commentsCount > 0 && <span className="mini-count"><MessageSquare size={12} />{t.commentsCount}</span>}{t.linksCount > 0 && <span className="mini-count git"><Link2 size={12} />{t.linksCount}</span>}</div></div></td>
              <td><StatusBadge status={t.status} /></td>
              <td><PriorityBadge priority={t.priority} /></td>
              <td><div className="assignee-cell">{t.assigneeName ? <><span className="avatar avatar-xs">{t.assigneeName.slice(0, 1)}</span><span>{t.assigneeName}</span></> : <span className="muted-text">Не назначен</span>}</div></td>
              <td className="nowrap muted-cell">{formatDate(t.updatedAt)}</td>
            </tr>)}</tbody>
          </table>
        </div>
        {data.pages > 1 && <div className="pagination"><span>Страница {data.page} из {data.pages}</span><div><button className="icon-btn" disabled={data.page <= 1} onClick={() => setFilter('page', String(data.page - 1))}><ChevronLeft size={18} /></button><button className="icon-btn" disabled={data.page >= data.pages} onClick={() => setFilter('page', String(data.page + 1))}><ChevronRight size={18} /></button></div></div>}
      </>}
    </section>

    {createOpen && <TicketFormModal ticket={null} users={users} onClose={() => setCreateOpen(false)} onSaved={(t) => { setCreateOpen(false); setReloadKey((k) => k + 1); setParams((prev) => { const n = new URLSearchParams(prev); n.set('open', String(t.id)); return n; }); }} />}
    {openId !== null && <TicketDrawer ticketId={openId} onClose={closeDrawer} onChanged={() => setReloadKey((k) => k + 1)} />}
  </div>;
}
