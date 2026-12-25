import { Router } from 'express';
import bcrypt from 'bcryptjs';
import rateLimit from 'express-rate-limit';
import { pool } from '../db.js';
import { authenticate, signToken } from '../middleware/auth.js';
import { HttpError } from '../types.js';
import { asyncHandler, requiredText } from '../utils.js';

export const authRouter = Router();

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Слишком много попыток входа. Повторите позже.' },
});

authRouter.post('/login', loginLimiter, asyncHandler(async (req, res) => {
  const email = requiredText(req.body.email, 'Email', 3, 255).toLowerCase();
  const password = requiredText(req.body.password, 'Пароль', 6, 200);
  const { rows } = await pool.query(
    'SELECT id, name, email, role, password_hash FROM users WHERE email = $1 AND active = TRUE',
    [email],
  );
  const user = rows[0];
  if (!user || !(await bcrypt.compare(password, user.password_hash))) {
    throw new HttpError(401, 'Неверный email или пароль');
  }
  const publicUser = { id: user.id, name: user.name, email: user.email, role: user.role };
  res.json({ user: publicUser, token: signToken(publicUser) });
}));

authRouter.post('/register', loginLimiter, asyncHandler(async (req, res) => {
  const name = requiredText(req.body.name, 'Имя', 2, 120);
  const email = requiredText(req.body.email, 'Email', 3, 255).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new HttpError(400, 'Некорректный email');
  const password = requiredText(req.body.password, 'Пароль', 8, 200);
  const hash = await bcrypt.hash(password, 10);
  try {
    const { rows } = await pool.query(
      `INSERT INTO users (name, email, password_hash, role) VALUES ($1, $2, $3, 'user')
       RETURNING id, name, email, role`,
      [name, email, hash],
    );
    const user = rows[0];
    res.status(201).json({ user, token: signToken(user) });
  } catch (error: unknown) {
    if ((error as { code?: string }).code === '23505') throw new HttpError(409, 'Пользователь с таким email уже существует');
    throw error;
  }
}));

authRouter.get('/me', authenticate, (req, res) => res.json({ user: req.user }));

authRouter.put('/password', authenticate, asyncHandler(async (req, res) => {
  const current = requiredText(req.body.currentPassword, 'Текущий пароль', 6, 200);
  const next = requiredText(req.body.newPassword, 'Новый пароль', 8, 200);
  const { rows } = await pool.query('SELECT password_hash FROM users WHERE id = $1', [req.user!.id]);
  if (!(await bcrypt.compare(current, rows[0].password_hash))) throw new HttpError(400, 'Текущий пароль указан неверно');
  await pool.query('UPDATE users SET password_hash = $1 WHERE id = $2', [await bcrypt.hash(next, 10), req.user!.id]);
  res.json({ ok: true });
}));
