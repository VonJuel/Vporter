import { Router } from 'express';
import { pool } from '../db.js';
import { authenticate, requireRole } from '../middleware/auth.js';
import { asyncHandler } from '../utils.js';

export const usersRouter = Router();
usersRouter.use(authenticate);

usersRouter.get('/', asyncHandler(async (_req, res) => {
  const { rows } = await pool.query(
    `SELECT id, name, email, role,
      (SELECT COUNT(*)::int FROM tickets t WHERE t.assignee_id = users.id AND t.status <> 'closed') AS "openAssigned"
     FROM users WHERE active = TRUE ORDER BY CASE WHEN role = 'admin' THEN 0 ELSE 1 END, name`,
  );
  res.json(rows);
}));

usersRouter.patch('/:id/role', requireRole('admin'), asyncHandler(async (req, res) => {
  const role = req.body.role === 'admin' ? 'admin' : req.body.role === 'user' ? 'user' : null;
  if (!role) return res.status(400).json({ error: 'Роль должна быть user или admin' });
  const id = Number(req.params.id);
  if (id === req.user!.id && role !== 'admin') return res.status(400).json({ error: 'Нельзя снять права администратора с самого себя' });
  const result = await pool.query(
    'UPDATE users SET role = $1 WHERE id = $2 RETURNING id, name, email, role',
    [role, id],
  );
  if (!result.rows[0]) return res.status(404).json({ error: 'Пользователь не найден' });
  res.json(result.rows[0]);
}));
