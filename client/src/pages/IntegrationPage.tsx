import { useEffect, useState } from 'react';
import { AlertCircle, BookOpen, Check, Copy, ExternalLink, GitBranch, GitCommit, GitPullRequest, Github, KeyRound, Link2, Lock, RefreshCw, Star, Webhook } from 'lucide-react';
import { api, jsonBody } from '../api';
import type { VporterOverview } from '../types';
import { useAuth } from '../context/AuthContext';
import { formatDate } from '../utils/format';
import { EmptyState, ErrorBanner, Spinner } from '../components/UI';

export function IntegrationPage() {
  const { user } = useAuth();
  const [data, setData] = useState<VporterOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [tab, setTab] = useState<'commits' | 'branches' | 'issues' | 'pulls'>('commits');
  const [copied, setCopied] = useState('');
  const [notice, setNotice] = useState('');

  const load = async (refresh = false) => {
    setLoading(true); setError('');
    try { setData(await api<VporterOverview>(`/integrations/vporter/overview${refresh ? '?refresh=true' : ''}`)); }
    catch (e) { setError((e as Error).message); }
    finally { setLoading(false); }
  };

  useEffect(() => { load(); }, []);

  const copy = (text: string, key: string) => {
    navigator.clipboard?.writeText(text);
    setCopied(key); setTimeout(() => setCopied(''), 2000);
  };

  const linkToTicket = async (item: { type: string; title: string; url: string; reference: string }) => {
    const value = window.prompt('Номер заявки для привязки (например, 3):', '');
    if (!value) return;
    try {
      await api('/integrations/vporter/link-ticket', jsonBody('POST', { ticketNumber: Number(value), ...item }));
      setNotice(`${item.title} привязан к заявке SD-${Number(value)}`);
      setTimeout(() => setNotice(''), 5000);
    } catch (e) { setError((e as Error).message); }
  };

  const pushCommand = 'git clone https://github.com/VonJuel/Vporter.git\ncd Vporter\n# Скопируйте файлы Mini Service Desk в эту папку\ngit add .\ngit commit -m "feat: Mini Service Desk with Vporter integration"\ngit push origin main';

  return <div className="page-stack">
    <div className="page-header">
      <div><span className="page-kicker">ИНТЕГРАЦИЯ С КОДОМ</span><h1>Vporter · GitHub</h1><p>Связывайте заявки поддержки с ветками, коммитами, задачами и релизами в репозитории.</p></div>
      <div className="flex-gap"><a className="btn btn-secondary" href="https://github.com/VonJuel/Vporter" target="_blank" rel="noreferrer"><Github size={18} />GitHub <ExternalLink size={14} /></a><button className="btn btn-dark" onClick={() => load(true)} disabled={loading}><RefreshCw size={17} className={loading ? 'spin' : ''} />Обновить</button></div>
    </div>

    <ErrorBanner message={error} onClose={() => setError('')} />
    {data?.warning && <div className="warning-banner"><AlertCircle size={18} /><span><strong>GitHub временно работает в ограниченном режиме.</strong> {data.warning}</span></div>}
    {notice && <div className="success-banner"><Check size={17} />{notice}</div>}

    {loading && !data ? <Spinner label="Запрашиваем данные GitHub..." /> : data && <>
      <section className="repo-hero-card">
        <div className="repo-hero-icon"><GitBranch size={32} /></div>
        <div className="repo-hero-main">
          <div className="badge-row"><h2>{data.configuredRepo}</h2>{data.repository.private ? <span className="repo-visibility"><Lock size={12} />Private</span> : <span className="repo-visibility">Public</span>}{data.repository.empty && <span className="empty-repo-tag">Пустой репозиторий</span>}</div>
          <p>{data.repository.description || 'Репозиторий Vporter подключён к Mini Service Desk. Инфраструктура готова к публикации проекта и синхронизации.'}</p>
          <div className="repo-stats-row">
            <span><GitBranch size={15} />Ветки по умолчанию: <strong>{data.defaultBranch}</strong></span>
            <span><Star size={15} />{data.repository.stars}</span>
            <span><GitPullRequest size={15} />Открытых PR: {data.pulls.length}</span>
            <span className="muted-text">Обновлено {formatDate(data.repository.updatedAt)}</span>
          </div>
        </div>
        <div className="token-status-card">
          {data.tokenConfigured ? <><KeyRound size={20} /><div><strong>Запись включена</strong><span>GITHUB_TOKEN настроен</span></div></> : <><KeyRound size={20} /><div><strong>Режим чтения</strong><span>Добавьте GITHUB_TOKEN для записи</span></div></>}
        </div>
      </section>

      {data.repository.empty && <section className="panel onboarding-panel">
        <div className="onboarding-icon"><BookOpen size={24} /></div>
        <div className="onboarding-content">
          <h3>Репозиторий Vporter сейчас пуст — разместите в нём проект</h3>
          <p>Структура Mini Service Desk уже полностью готова к публикации. Инициализируйте git в папке проекта или склонируйте Vporter и выполните push:</p>
          <div className="code-block"><pre>{pushCommand}</pre><button className="copy-btn" onClick={() => copy(pushCommand, 'push')}>{copied === 'push' ? <Check size={15} /> : <Copy size={15} />}</button></div>
          <p className="muted-text small">После первого push здесь появятся ветки, коммиты, PR и Issues. Создание веток из карточки заявки станет доступно автоматически.</p>
        </div>
      </section>}

      <div className="integration-kpis">
        <div className="integration-kpi"><GitBranch size={20} /><div><strong>{data.branches.length}</strong><span>Веток загружено</span></div></div>
        <div className="integration-kpi"><GitCommit size={20} /><div><strong>{data.commits.length}</strong><span>Последних коммитов</span></div></div>
        <div className="integration-kpi"><GitPullRequest size={20} /><div><strong>{data.pulls.length}</strong><span>Открытых Pull Request</span></div></div>
        <div className="integration-kpi"><AlertCircle size={20} /><div><strong>{data.issues.length}</strong><span>Открытых Issues</span></div></div>
      </div>

      <section className="panel">
        <div className="integration-tabs">
          <button className={tab === 'commits' ? 'active' : ''} onClick={() => setTab('commits')}><GitCommit size={16} />Коммиты</button>
          <button className={tab === 'branches' ? 'active' : ''} onClick={() => setTab('branches')}><GitBranch size={16} />Ветки</button>
          <button className={tab === 'pulls' ? 'active' : ''} onClick={() => setTab('pulls')}><GitPullRequest size={16} />Pull Requests</button>
          <button className={tab === 'issues' ? 'active' : ''} onClick={() => setTab('issues')}><AlertCircle size={16} />Issues</button>
        </div>
        <div className="integration-list-body">
          {tab === 'commits' && (data.commits.length ? data.commits.map((c) => <div className="git-row" key={c.sha}>
            <div className="git-row-icon"><GitCommit size={18} /></div>
            <div className="git-row-main"><a href={c.html_url} target="_blank" rel="noreferrer">{c.commit.message.split('\n')[0]}</a><span>{c.commit.author?.name || 'Developer'} · {c.commit.author?.date ? formatDate(c.commit.author.date) : ''}</span></div>
            <code>{c.sha.slice(0, 7)}</code>
            <button className="btn btn-secondary btn-sm" onClick={() => linkToTicket({ type: 'commit', title: c.commit.message.split('\n')[0].slice(0, 200), url: c.html_url, reference: c.sha.slice(0, 7) })}><Link2 size={14} />К заявке</button>
          </div>) : <EmptyState title="Коммитов пока нет" description="Сделайте первый push в ветку main, чтобы увидеть активность." />)}

          {tab === 'branches' && (data.branches.length ? data.branches.map((b) => <div className="git-row" key={b.name}>
            <div className="git-row-icon"><GitBranch size={18} /></div>
            <div className="git-row-main"><a href={`${data.htmlUrl}/tree/${b.name}`} target="_blank" rel="noreferrer">{b.name}</a><span>{b.protected ? 'Защищённая ветка' : 'Ветка репозитория'}</span></div>
            <code>{b.commit.sha.slice(0, 7)}</code>
            <button className="btn btn-secondary btn-sm" onClick={() => linkToTicket({ type: 'branch', title: b.name, url: `${data.htmlUrl}/tree/${b.name}`, reference: b.name })}><Link2 size={14} />К заявке</button>
          </div>) : <EmptyState title="Веток пока нет" description="Репозиторий пуст. Первая ветка создастся после push." />)}

          {tab === 'pulls' && (data.pulls.length ? data.pulls.map((p) => <div className="git-row" key={p.number}>
            <div className="git-row-icon"><GitPullRequest size={18} /></div>
            <div className="git-row-main"><a href={p.html_url} target="_blank" rel="noreferrer">#{p.number} {p.title}</a><span>Автор: {p.user?.login}</span></div>
            <button className="btn btn-secondary btn-sm" onClick={() => linkToTicket({ type: 'pull_request', title: p.title, url: p.html_url, reference: `#${p.number}` })}><Link2 size={14} />К заявке</button>
          </div>) : <EmptyState title="Открытых Pull Request нет" description="Связывайте Pull Request с заявкой, чтобы контролировать исправление инцидента." />)}

          {tab === 'issues' && (data.issues.length ? data.issues.map((i) => <div className="git-row" key={i.number}>
            <div className="git-row-icon"><AlertCircle size={18} /></div>
            <div className="git-row-main"><a href={i.html_url} target="_blank" rel="noreferrer">#{i.number} {i.title}</a><span>Автор: {i.user?.login}</span></div>
            <button className="btn btn-secondary btn-sm" onClick={() => linkToTicket({ type: 'issue', title: i.title, url: i.html_url, reference: `#${i.number}` })}><Link2 size={14} />К заявке</button>
          </div>) : <EmptyState title="Открытых Issues нет" description={user?.role === 'admin' ? 'Вы можете создать GitHub Issue прямо из карточки заявки во вкладке Git / Vporter.' : 'Задачи разработки появятся в этом списке.'} />)}
        </div>
      </section>

      <section className="panel webhook-card">
        <div className="webhook-icon"><Webhook size={24} /></div>
        <div>
          <h3>Автоматическая синхронизация через Webhook</h3>
          <p className="muted-text">Коммиты с меткой <code>SD-номер</code> (например: <code>fix: SD-3 исправлен доступ</code>) автоматически попадают во внутренние заметки и связи заявки. Закрытие связанного GitHub Issue закрывает заявку.</p>
          <div className="webhook-endpoint"><code>{window.location.origin}/api/integrations/vporter/webhook</code><button className="btn btn-secondary btn-sm" onClick={() => copy(`${window.location.origin}/api/integrations/vporter/webhook`, 'webhook')}>{copied === 'webhook' ? 'Скопировано' : 'Копировать'}</button></div>
          <small className="muted-text">GitHub → Settings → Webhooks → Add webhook · Content type: <b>application/json</b> · Events: <b>Push</b>, <b>Issues</b>. Укажите секрет в GITHUB_WEBHOOK_SECRET.</small>
        </div>
      </section>
    </>}

    {!data && !loading && !error && <EmptyState title="Нет данных репозитория" />}
  </div>;
}
