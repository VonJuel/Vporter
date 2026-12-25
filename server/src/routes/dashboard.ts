import { Router } from 'express';
import { pool } from '../db.js';
import { authenticate } from '../middleware/auth.js';
import { asyncHandler } from '../utils.js';

export const dashboardRouter = Router();
dashboardRouter.use(authenticate);

dashboardRouter.get('/stats', asyncHandler(async (req, res) => {
  const ownOnly = req.user!.role !== 'admin';
  const scope = ownOnly ? 'WHERE requester_id = $1' : '';
  const params = ownOnly ? [req.user!.id] : [];
  const andScope = ownOnly ? 'AND requester_id = $1' : '';

  const summary = await pool.query(
    `SELECT COUNT(*)::int AS total,
      COUNT(*) FILTER (WHERE status = 'open')::int AS open,
      COUNT(*) FILTER (WHERE status = 'in_progress')::int AS "inProgress",
      COUNT(*) FILTER (WHERE status = 'closed')::int AS closed,
      COUNT(*) FILTER (WHERE priority IN ('high', 'critical') AND status <> 'closed')::int AS urgent,
      COUNT(*) FILTER (WHERE created_at >= NOW() - INTERVAL '7 days')::int AS "createdWeek",
      COUNT(*) FILTER (WHERE closed_at >= NOW() - INTERVAL '7 days')::int AS "closedWeek"
     FROM tickets ${scope}`,
    params,
  );
  const byPriority = await pool.query(
    `SELECT priority, COUNT(*)::int AS count FROM tickets
     ${ownOnly ? 'WHERE requester_id = $1' : ''}
     GROUP BY priority`,
    params,
  );
  const byCategory = await pool.query(
    `SELECT category, COUNT(*)::int AS count FROM tickets
     WHERE status <> 'closed' ${andScope}
     GROUP BY category ORDER BY count DESC LIMIT 6`,
    params,
  );
  const recent = await pool.query(
    `SELECT t.id, t.ticket_number AS "ticketNumber", t.title, t.status, t.priority, t.category,
            t.updated_at AS "updatedAt", u.name AS "requesterName", a.name AS "assigneeName"
     FROM tickets t JOIN users u ON u.id = t.requester_id LEFT JOIN users a ON a.id = t.assignee_id
     ${ownOnly ? 'WHERE t.requester_id = $1' : ''}
     ORDER BY t.updated_at DESC LIMIT 6`,
    params,
  );
  const workload = await pool.query(
    `SELECT u.id, u.name,
       COUNT(t.id) FILTER (WHERE t.status <> 'closed')::int AS active,
       COUNT(t.id) FILTER (WHERE t.status = 'open')::int AS open
     FROM users u LEFT JOIN tickets t ON t.assignee_id = u.id
     WHERE u.role = 'admin' AND u.active = TRUE
     GROUP BY u.id, u.name ORDER BY active DESC`,
  );
  res.json({
    summary: summary.rows[0],
    byPriority: byPriority.rows,
    byCategory: byCategory.rows,
    recent: recent.rows,
    workload: workload.rows,
  });
}));
