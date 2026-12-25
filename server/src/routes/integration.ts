import { Router } from 'express';
import crypto from 'node:crypto';
import { config } from '../config.js';
import { pool } from '../db.js';
import { authenticate, requireRole } from '../middleware/auth.js';
import { HttpError } from '../types.js';
import { asyncHandler, requiredText } from '../utils.js';

const [owner, repoName] = config.githubRepo.split('/');
const repoFullName = owner && repoName ? `${owner}/${repoName}` : 'VonJuel/Vporter';
const githubBase = `https://api.github.com/repos/${repoFullName}`;
export const vporterHtmlUrl = `https://github.com/${repoFullName}`;

async function githubRequest(path: string, options: RequestInit = {}, allowStatus: number[] = []) {
  const headers: Record<string, string> = {
    Accept: 'application/vnd.github+json',
    'X-GitHub-Api-Version': '2022-11-28',
    'User-Agent': 'Mini-Service-Desk-Vporter-Integration',
    ...(options.headers as Record<string, string> | undefined),
  };
  if (config.githubToken) headers.Authorization = `Bearer ${config.githubToken}`;
  if (options.body) headers['Content-Type'] = 'application/json';

  let response: Response;
  try {
    response = await fetch(`${githubBase}${path}`, { ...options, headers, signal: AbortSignal.timeout(15_000) });
  } catch {
    throw new HttpError(502, 'GitHub API временно недоступен или не проходит сетевое подключение');
  }
  if (allowStatus.includes(response.status)) return { status: response.status, data: null };
  const data = await response.json().catch(() => null) as { message?: string } | null;
  if (!response.ok) {
    const rateLimited = response.status === 403 && Boolean(data?.message?.toLowerCase().includes('rate limit'));
    throw new HttpError(rateLimited ? 429 : response.status === 401 || response.status === 403 ? 502 : response.status, rateLimited
      ? 'Превышен публичный лимит GitHub API для этого IP. Укажите GITHUB_TOKEN в .env, чтобы повысить лимит и включить запись.'
      : data?.message || `GitHub API вернул ${response.status}`);
  }
  return { status: response.status, data };
}

let overviewCache: { expiresAt: number; value: unknown } | null = null;

export const vporterRouter = Router();
vporterRouter.use(authenticate);

vporterRouter.get('/overview', asyncHandler(async (req, res) => {
  const fresh = req.query.refresh === 'true';
  if (!fresh && overviewCache && overviewCache.expiresAt > Date.now()) {
    return res.json(overviewCache.value);
  }

  let warning: string | undefined;
  let repoResponse: { status: number; data: unknown };
  try {
    repoResponse = await githubRequest('', {}, [404]);
  } catch (error) {
    const httpError = error instanceof HttpError ? error : new HttpError(502, 'GitHub недоступен');
    if (overviewCache) return res.json(overviewCache.value);
    warning = httpError.message;
    return res.json({
      configuredRepo: repoFullName,
      htmlUrl: vporterHtmlUrl,
      tokenConfigured: Boolean(config.githubToken),
      defaultBranch: config.githubDefaultBranch,
      warning,
      repository: { name: repoName || 'Vporter', fullName: repoFullName, description: 'Mini Service Desk подключён к репозиторию Vporter. Ниже приведена инструкция для первого push.', private: false, stars: 0, forks: 0, language: null, openIssues: 0, pushedAt: null, updatedAt: new Date().toISOString(), htmlUrl: vporterHtmlUrl, empty: true },
      branches: [], commits: [], pulls: [], issues: [],
    });
  }
  if (repoResponse.status === 404) {
    throw new HttpError(404, `Репозиторий ${repoFullName} не найден или недоступен`);
  }
  const repository = repoResponse.data as Record<string, unknown>;
  const empty = Boolean(repository.empty) || repository.size === 0;
  const defaultBranch = (repository.default_branch as string) || config.githubDefaultBranch;

  let branches: unknown[] = [];
  let commits: unknown[] = [];
  let pulls: unknown[] = [];
  let issues: unknown[] = [];
  if (!empty) {
    const results = await Promise.allSettled([
      githubRequest('/branches?per_page=20'),
      githubRequest('/commits?per_page=12'),
      githubRequest('/pulls?state=open&per_page=10'),
      githubRequest('/issues?state=open&per_page=10'),
    ]);
    const unwrap = (r: PromiseSettledResult<{ data: unknown }>) => (r.status === 'fulfilled' && Array.isArray(r.value.data) ? r.value.data : []);
    branches = unwrap(results[0]);
    commits = unwrap(results[1]);
    pulls = unwrap(results[2]);
    // GitHub /issues включает pull requests — исключаем их из списка задач.
    issues = unwrap(results[3]).filter((item) => !(item as { pull_request?: unknown }).pull_request);
  }

  const value = {
    ...(warning ? { warning } : {}),
    configuredRepo: repoFullName,
    htmlUrl: vporterHtmlUrl,
    tokenConfigured: Boolean(config.githubToken),
    defaultBranch,
    repository: {
      name: repository.name,
      fullName: repository.full_name,
      description: repository.description,
      private: repository.private,
      stars: repository.stargazers_count,
      forks: repository.forks_count,
      language: repository.language,
      openIssues: repository.open_issues_count,
      pushedAt: repository.pushed_at,
      updatedAt: repository.updated_at,
      htmlUrl: repository.html_url,
      empty,
    },
    branches,
    commits,
    pulls,
    issues,
  };
  overviewCache = { value, expiresAt: Date.now() + 60_000 };
  res.json(value);
}));

vporterRouter.get('/compare/:base/:head', asyncHandler(async (req, res) => {
  const result = await githubRequest(`/compare/${encodeURIComponent(req.params.base)}...${encodeURIComponent(req.params.head)}`);
  const data = result.data as { ahead_by?: number; commits?: Array<{ sha: string; html_url: string; commit: { message: string } }> };
  res.json({ aheadBy: data?.ahead_by ?? 0, commits: data?.commits ?? [] });
}));

vporterRouter.post('/link-ticket', asyncHandler(async (req, res) => {
  const ticketNumber = Number(req.body.ticketNumber);
  const found = await pool.query(
    `SELECT id FROM tickets WHERE ticket_number = $1 ${req.user!.role === 'admin' ? '' : 'AND requester_id = $2'}`,
    req.user!.role === 'admin' ? [ticketNumber] : [ticketNumber, req.user!.id],
  );
  if (!found.rows[0]) throw new HttpError(404, `Заявка SD-${ticketNumber} не найдена или недоступна`);
  const type = String(req.body.type || 'commit');
  if (!['branch', 'commit', 'pull_request', 'issue'].includes(type)) throw new HttpError(400, 'Недопустимый тип связи');
  const title = requiredText(req.body.title, 'Название', 1, 255);
  const url = requiredText(req.body.url, 'URL', 5, 2000);
  const link = await pool.query(
    `INSERT INTO ticket_links (ticket_id, type, title, url, reference, created_by)
     VALUES ($1,$2,$3,$4,$5,$6) RETURNING id, type, title, url, reference`,
    [found.rows[0].id, type, title, url, String(req.body.reference || '').slice(0, 255) || null, req.user!.id],
  ).catch((error) => {
    if (error.code === '23505') throw new HttpError(409, 'Этот элемент уже привязан к заявке');
    throw error;
  });
  await pool.query('INSERT INTO ticket_events (ticket_id, actor_id, action, details) VALUES ($1,$2,$3,$4)',
    [found.rows[0].id, req.user!.id, 'linked', JSON.stringify({ type, title })]);
  res.status(201).json(link.rows[0]);
}));

vporterRouter.post('/tickets/:ticketId/branch', requireRole('admin'), asyncHandler(async (req, res) => {
  const ticketId = Number(req.params.ticketId);
  const ticket = await pool.query('SELECT ticket_number, title FROM tickets WHERE id = $1', [ticketId]);
  if (!ticket.rows[0]) throw new HttpError(404, 'Заявка не найдена');
  const suggested = `sd-${ticket.rows[0].ticket_number}-fix`;
  const rawName = requiredText(req.body.name ?? suggested, 'Имя ветки', 3, 120)
    .toLowerCase().replace(/[^a-z0-9/_-]+/g, '-').replace(/^-|-$/g, '');
  if (!rawName || rawName.includes('..')) throw new HttpError(400, 'Некорректное имя ветки');

  const repoRes = await githubRequest('');
  const baseBranch = (repoRes.data as { default_branch: string }).default_branch;
  const refRes = await githubRequest(`/git/ref/heads/${encodeURIComponent(baseBranch)}`, {}, [404, 409]);
  if (!refRes.data) throw new HttpError(409, 'Репозиторий пуст или базовая ветка ещё не создана. Сделайте первый push в Vporter.');
  const sha = (refRes.data as { object: { sha: string } }).object.sha;

  const created = await githubRequest('/git/refs', {
    method: 'POST',
    body: JSON.stringify({ ref: `refs/heads/${rawName}`, sha }),
  });
  void created;
  const url = `${vporterHtmlUrl}/tree/${rawName.split('/').map(encodeURIComponent).join('/')}`;
  await pool.query(
    `INSERT INTO ticket_links (ticket_id, type, title, url, reference, created_by)
     VALUES ($1, 'branch', $2, $3, $2, $4) ON CONFLICT (ticket_id, type, url) DO NOTHING`,
    [ticketId, rawName, url, req.user!.id],
  );
  await pool.query('INSERT INTO ticket_events (ticket_id, actor_id, action, details) VALUES ($1,$2,$3,$4)',
    [ticketId, req.user!.id, 'branch_created', JSON.stringify({ branch: rawName })]);
  overviewCache = null;
  res.status(201).json({ name: rawName, url });
}));

vporterRouter.post('/tickets/:ticketId/issue', requireRole('admin'), asyncHandler(async (req, res) => {
  const ticketId = Number(req.params.ticketId);
  const result = await pool.query(
    `SELECT t.*, u.name AS requester_name, u.email AS requester_email
     FROM tickets t JOIN users u ON u.id = t.requester_id WHERE t.id = $1`,
    [ticketId],
  );
  const ticket = result.rows[0];
  if (!ticket) throw new HttpError(404, 'Заявка не найдена');
  const labels = Array.isArray(req.body.labels) ? req.body.labels.map(String).slice(0, 5) : [];
  const body = `Синхронизировано из Mini Service Desk — **SD-${ticket.ticket_number}**\n\n### Описание\n${ticket.description || '—'}\n\n### Параметры\n- Приоритет: **${ticket.priority}**\n- Статус: **${ticket.status}**\n- Категория: ${ticket.category}\n- Заявитель: ${ticket.requester_name} (${ticket.requester_email})\n\n---\n<sub>Закрытие этого issue синхронизируется с заявкой при настроенном webhook.</sub>`;
  const created = await githubRequest('/issues', {
    method: 'POST',
    body: JSON.stringify({ title: `[SD-${ticket.ticket_number}] ${ticket.title}`, body, labels }),
  });
  const issue = created.data as { number: number; title: string; html_url: string };
  await pool.query(
    `INSERT INTO ticket_links (ticket_id, type, title, url, reference, external_id, created_by)
     VALUES ($1, 'issue', $2, $3, $4, $5, $6) ON CONFLICT (ticket_id, type, url) DO NOTHING`,
    [ticketId, issue.title, issue.html_url, `#${issue.number}`, String(issue.number), req.user!.id],
  );
  await pool.query('INSERT INTO ticket_events (ticket_id, actor_id, action, details) VALUES ($1,$2,$3,$4)',
    [ticketId, req.user!.id, 'issue_created', JSON.stringify({ number: issue.number, url: issue.html_url })]);
  overviewCache = null;
  res.status(201).json(issue);
}));

// Публичный webhook GitHub: подписывается секретом GITHUB_WEBHOOK_SECRET.
export const vporterWebhookRouter = Router();

function verifySignature(raw: Buffer, signature: string | undefined): boolean {
  if (!config.githubWebhookSecret) return true;
  if (!signature?.startsWith('sha256=')) return false;
  const expected = `sha256=${crypto.createHmac('sha256', config.githubWebhookSecret).update(raw).digest('hex')}`;
  return crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(signature));
}

vporterWebhookRouter.post('/', asyncHandler(async (req, res) => {
  // req.body сохраняется как raw Buffer через express.raw на уровне app.ts
  const raw = Buffer.isBuffer(req.body) ? req.body : Buffer.from(JSON.stringify(req.body ?? {}));
  if (!verifySignature(raw, req.headers['x-hub-signature-256'] as string | undefined)) {
    throw new HttpError(401, 'Неверная подпись webhook');
  }
  const event = req.headers['x-github-event'];
  const payload = JSON.parse(raw.toString('utf8') || '{}') as Record<string, any>;
  let processed = 0;

  if (event === 'issues' && payload.issue && ['closed', 'reopened'].includes(payload.action)) {
    const externalId = String(payload.issue.number);
    const links = await pool.query(
      `SELECT DISTINCT ticket_id FROM ticket_links WHERE type = 'issue' AND external_id = $1`,
      [externalId],
    );
    const admin = await pool.query(`SELECT id FROM users WHERE role = 'admin' ORDER BY id LIMIT 1`);
    const actorId = admin.rows[0]?.id ?? null;
    for (const row of links.rows) {
      const status = payload.action === 'closed' ? 'closed' : 'open';
      await pool.query(
        `UPDATE tickets SET status = $1, closed_at = CASE WHEN $1 = 'closed' THEN COALESCE(closed_at, NOW()) ELSE NULL END, updated_at = NOW() WHERE id = $2`,
        [status, row.ticket_id],
      );
      await pool.query('INSERT INTO ticket_events (ticket_id, actor_id, action, details) VALUES ($1,$2,$3,$4)',
        [row.ticket_id, actorId, 'github_webhook', JSON.stringify({ issue: Number(externalId), status })]);
      processed++;
    }
  }

  if (event === 'push' && Array.isArray(payload.commits)) {
    const admin = await pool.query(`SELECT id FROM users WHERE role = 'admin' ORDER BY id LIMIT 1`);
    const actorId = admin.rows[0]?.id;
    for (const commit of payload.commits as Array<{ id: string; message: string; url: string; author?: { username?: string; name?: string } }>) {
      const matches = [...commit.message.matchAll(/\bSD-(\d+)\b/gi)];
      for (const match of matches) {
        const number = Number(match[1]);
        const ticket = await pool.query('SELECT id FROM tickets WHERE ticket_number = $1', [number]);
        if (!ticket.rows[0]) continue;
        const ticketId = ticket.rows[0].id;
        await pool.query(
          `INSERT INTO ticket_links (ticket_id, type, title, url, reference, created_by)
           VALUES ($1, 'commit', $2, $3, $4, $5) ON CONFLICT (ticket_id, type, url) DO NOTHING`,
          [ticketId, commit.message.split('\n')[0].slice(0, 250), commit.url, commit.id.slice(0, 7), actorId],
        );
        if (actorId) {
          const author = commit.author?.username || commit.author?.name || 'developer';
          await pool.query(
            `INSERT INTO comments (ticket_id, author_id, body, internal)
             VALUES ($1, $2, $3, TRUE)`,
            [ticketId, actorId, `Коммит из ветки **${payload.ref}** от ${author}:\n\`${commit.id.slice(0, 7)}\` — ${commit.message}\n${commit.url}`],
          );
          await pool.query('INSERT INTO ticket_events (ticket_id, actor_id, action, details) VALUES ($1,$2,$3,$4)',
            [ticketId, actorId, 'commit_linked', JSON.stringify({ sha: commit.id.slice(0, 7) })]);
        }
        processed++;
      }
    }
    overviewCache = null;
  }
  res.json({ ok: true, processed });
}));
