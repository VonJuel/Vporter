import { Router } from 'express';
import type { PoolClient } from 'pg';
import { pool } from '../db.js';
import { authenticate, requireRole } from '../middleware/auth.js';
import { HttpError } from '../types.js';
import type { TicketStatus } from '../types.js';
import { asyncHandler, optionalText, parsePriority, parseStatus, positiveInt, requiredText, safeExternalUrl } from '../utils.js';

export const ticketsRouter = Router();
ticketsRouter.use(authenticate);

const ticketSelect = `
  SELECT t.id, t.ticket_number AS "ticketNumber", t.title, t.description, t.category,
         t.priority, t.status, t.requester_id AS "requesterId", t.assignee_id AS "assigneeId",
         u.name AS "requesterName", u.email AS "requesterEmail",
         a.name AS "assigneeName", t.created_at AS "createdAt", t.updated_at AS "updatedAt", t.closed_at AS "closedAt",
         (SELECT COUNT(*)::int FROM comments c WHERE c.ticket_id = t.id) AS "commentsCount",
         (SELECT COUNT(*)::int FROM ticket_links l WHERE l.ticket_id = t.id) AS "linksCount"
  FROM tickets t
  JOIN users u ON u.id = t.requester_id
  LEFT JOIN users a ON a.id = t.assignee_id
`;

async function getAccessibleTicket(id: number, userId: number, role: string, client: PoolClient | typeof pool = pool) {
  const { rows } = await client.query(
    `${ticketSelect} WHERE t.id = $1 ${role === 'admin' ? '' : 'AND t.requester_id = $2'}`,
    role === 'admin' ? [id] : [id, userId],
  );
  if (!rows[0]) throw new HttpError(404, 'Заявка не найдена');
  return rows[0];
}

async function addEvent(ticketId: number, actorId: number, action: string, details: Record<string, unknown> = {}) {
  await pool.query(
    'INSERT INTO ticket_events (ticket_id, actor_id, action, details) VALUES ($1, $2, $3, $4)',
    [ticketId, actorId, action, JSON.stringify(details)],
  );
}

ticketsRouter.get('/', asyncHandler(async (req, res) => {
  const page = positiveInt(req.query.page, 1, 100000);
  const limit = positiveInt(req.query.limit, 12, 100);
  const offset = (page - 1) * limit;
  const conditions: string[] = [];
  const values: unknown[] = [];

  if (req.user!.role !== 'admin') {
    values.push(req.user!.id);
    conditions.push(`t.requester_id = $${values.length}`);
  } else if (req.query.requesterId) {
    values.push(Number(req.query.requesterId));
    conditions.push(`t.requester_id = $${values.length}`);
  }

  if (req.query.status && req.query.status !== 'all') {
    values.push(parseStatus(req.query.status));
    conditions.push(`t.status = $${values.length}`);
  }
  if (req.query.priority && req.query.priority !== 'all') {
    values.push(parsePriority(req.query.priority));
    conditions.push(`t.priority = $${values.length}`);
  }
  if (req.query.category && req.query.category !== 'all') {
    values.push(String(req.query.category));
    conditions.push(`t.category = $${values.length}`);
  }
  if (req.query.assignee === 'unassigned') {
    conditions.push('t.assignee_id IS NULL');
  } else if (req.query.assignee) {
    values.push(Number(req.query.assignee));
    conditions.push(`t.assignee_id = $${values.length}`);
  }
  if (req.query.q && String(req.query.q).trim()) {
    values.push(`%${String(req.query.q).trim()}%`);
    conditions.push(`(t.title ILIKE $${values.length} OR t.description ILIKE $${values.length} OR CAST(t.ticket_number AS TEXT) ILIKE $${values.length})`);
  }
  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const sortMap: Record<string, string> = {
    updated: 't.updated_at DESC',
    created: 't.created_at DESC',
    priority: `CASE t.priority WHEN 'critical' THEN 1 WHEN 'high' THEN 2 WHEN 'medium' THEN 3 ELSE 4 END, t.updated_at DESC`,
    number: 't.ticket_number DESC',
  };
  const orderBy = sortMap[String(req.query.sort)] ?? sortMap.updated;
  const totalResult = await pool.query(`SELECT COUNT(*)::int AS count FROM tickets t ${where}`, values);
  values.push(limit, offset);
  const { rows } = await pool.query(
    `${ticketSelect} ${where} ORDER BY ${orderBy} LIMIT $${values.length - 1} OFFSET $${values.length}`,
    values,
  );
  const total = Number(totalResult.rows[0].count);
  res.json({ items: rows, total, page, limit, pages: Math.max(1, Math.ceil(total / limit)) });
}));

ticketsRouter.post('/', asyncHandler(async (req, res) => {
  const title = requiredText(req.body.title, 'Заголовок', 4, 200);
  const description = optionalText(req.body.description, 10000) ?? '';
  const priority = req.body.priority ? parsePriority(req.body.priority) : 'medium';
  const category = optionalText(req.body.category, 50) || 'general';
  const assigneeId = req.user!.role === 'admin' && req.body.assigneeId ? Number(req.body.assigneeId) : null;

  const { rows } = await pool.query(
    `INSERT INTO tickets (title, description, category, priority, assignee_id, requester_id)
     VALUES ($1, $2, $3, $4, $5, $6) RETURNING id`,
    [title, description, category, priority, assigneeId, req.user!.id],
  );
  await addEvent(rows[0].id, req.user!.id, 'created', { title, priority });
  res.status(201).json(await getAccessibleTicket(rows[0].id, req.user!.id, req.user!.role));
}));

ticketsRouter.get('/:id', asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const ticket = await getAccessibleTicket(id, req.user!.id, req.user!.role);
  const comments = await pool.query(
    `SELECT c.id, c.body, c.internal, c.created_at AS "createdAt", c.author_id AS "authorId", u.name AS "authorName", u.role AS "authorRole"
     FROM comments c JOIN users u ON u.id = c.author_id
     WHERE c.ticket_id = $1 ${req.user!.role === 'admin' ? '' : 'AND c.internal = FALSE'}
     ORDER BY c.created_at ASC`,
    [id],
  );
  const links = await pool.query(
    `SELECT l.id, l.type, l.title, l.url, l.reference, l.external_id AS "externalId", l.created_at AS "createdAt",
            u.name AS "authorName"
     FROM ticket_links l LEFT JOIN users u ON u.id = l.created_by
     WHERE l.ticket_id = $1 ORDER BY l.created_at DESC`,
    [id],
  );
  const events = await pool.query(
    `SELECT e.id, e.action, e.details, e.created_at AS "createdAt", u.name AS "actorName"
     FROM ticket_events e LEFT JOIN users u ON u.id = e.actor_id
     WHERE e.ticket_id = $1 ORDER BY e.created_at DESC LIMIT 30`,
    [id],
  );
  res.json({ ...ticket, comments: comments.rows, links: links.rows, events: events.rows });
}));

ticketsRouter.patch('/:id', asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const current = await getAccessibleTicket(id, req.user!.id, req.user!.role);
  const isAdmin = req.user!.role === 'admin';
  const changes: Record<string, unknown> = {};

  if (req.body.title !== undefined) changes.title = requiredText(req.body.title, 'Заголовок', 4, 200);
  if (req.body.description !== undefined) changes.description = optionalText(req.body.description, 10000) ?? '';
  if (req.body.category !== undefined) changes.category = optionalText(req.body.category, 50) || 'general';
  if (req.body.priority !== undefined) changes.priority = parsePriority(req.body.priority);
  if (req.body.status !== undefined) {
    const status = parseStatus(req.body.status);
    if (!isAdmin && current.status === 'closed' && status !== 'closed') {
      throw new HttpError(403, 'Переоткрыть закрытую заявку может только администратор');
    }
    changes.status = status;
  }
  if (req.body.assigneeId !== undefined) {
    if (!isAdmin) throw new HttpError(403, 'Назначать исполнителя может только администратор');
    changes.assignee_id = req.body.assigneeId ? Number(req.body.assigneeId) : null;
  }

  const columns: Record<string, string> = {
    title: 'title', description: 'description', category: 'category', priority: 'priority',
    status: 'status', assignee_id: 'assignee_id',
  };
  const entries = Object.entries(changes);
  if (!entries.length) return res.json(current);

  const sets: string[] = [];
  const values: unknown[] = [];
  for (const [key, value] of entries) {
    values.push(value);
    sets.push(`${columns[key] ?? key} = $${values.length}`);
    if (key === 'status') {
      sets.push(value === 'closed' ? 'closed_at = COALESCE(closed_at, NOW())' : 'closed_at = NULL');
    }
  }
  sets.push('updated_at = NOW()');
  values.push(id);
  await pool.query(`UPDATE tickets SET ${sets.join(', ')} WHERE id = $${values.length}`, values);

  for (const [key, value] of entries) {
    const field = key === 'assignee_id' ? 'assigneeId' : key;
    if (current[field] !== value) await addEvent(id, req.user!.id, 'updated', { field, from: current[field] ?? null, to: value ?? null });
  }
  res.json(await getAccessibleTicket(id, req.user!.id, req.user!.role));
}));

ticketsRouter.delete('/:id', requireRole('admin'), asyncHandler(async (req, res) => {
  const result = await pool.query('DELETE FROM tickets WHERE id = $1', [Number(req.params.id)]);
  if (!result.rowCount) throw new HttpError(404, 'Заявка не найдена');
  res.status(204).end();
}));

ticketsRouter.post('/:id/comments', asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  await getAccessibleTicket(id, req.user!.id, req.user!.role);
  const body = requiredText(req.body.body, 'Комментарий', 1, 10000);
  const internal = req.user!.role === 'admin' && req.body.internal === true;
  const { rows } = await pool.query(
    `INSERT INTO comments (ticket_id, author_id, body, internal) VALUES ($1, $2, $3, $4)
     RETURNING id, body, internal, created_at AS "createdAt"`,
    [id, req.user!.id, body, internal],
  );
  await pool.query('UPDATE tickets SET updated_at = NOW() WHERE id = $1', [id]);
  await addEvent(id, req.user!.id, internal ? 'internal_comment' : 'commented');
  res.status(201).json({ ...rows[0], authorId: req.user!.id, authorName: req.user!.name, authorRole: req.user!.role });
}));

ticketsRouter.post('/:id/links', asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  await getAccessibleTicket(id, req.user!.id, req.user!.role);
  const type = String(req.body.type ?? '');
  if (!['branch', 'commit', 'pull_request', 'issue', 'repository'].includes(type)) throw new HttpError(400, 'Недопустимый тип связи');
  const title = requiredText(req.body.title, 'Название', 1, 255);
  const url = safeExternalUrl(requiredText(req.body.url, 'URL', 5, 2000));
  const reference = optionalText(req.body.reference, 255) ?? null;
  const externalId = optionalText(req.body.externalId, 64) ?? null;
  try {
    const { rows } = await pool.query(
      `INSERT INTO ticket_links (ticket_id, type, title, url, reference, external_id, created_by)
       VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id, type, title, url, reference, external_id AS "externalId", created_at AS "createdAt"`,
      [id, type, title, url, reference, externalId, req.user!.id],
    );
    await addEvent(id, req.user!.id, 'linked', { type, title });
    res.status(201).json(rows[0]);
  } catch (error: unknown) {
    if ((error as { code?: string }).code === '23505') throw new HttpError(409, 'Эта связь уже добавлена');
    throw error;
  }
}));

ticketsRouter.delete('/:id/links/:linkId', asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  await getAccessibleTicket(id, req.user!.id, req.user!.role);
  await pool.query('DELETE FROM ticket_links WHERE id = $1 AND ticket_id = $2', [Number(req.params.linkId), id]);
  res.status(204).end();
}));
