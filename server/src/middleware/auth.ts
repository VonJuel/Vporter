import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { config } from '../config.js';
import { pool } from '../db.js';
import { HttpError } from '../types.js';
import type { AuthUser, Role } from '../types.js';

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

export function signToken(user: AuthUser): string {
  return jwt.sign({ sub: user.id, role: user.role }, config.jwtSecret, {
    expiresIn: config.jwtExpiresIn as jwt.SignOptions['expiresIn'],
  });
}

export async function authenticate(req: Request, _res: Response, next: NextFunction) {
  try {
    const header = req.headers.authorization;
    if (!header?.startsWith('Bearer ')) throw new HttpError(401, 'Требуется авторизация');
    const payload = jwt.verify(header.slice(7), config.jwtSecret) as jwt.JwtPayload;
    const id = Number(payload.sub);
    const { rows } = await pool.query(
      'SELECT id, name, email, role FROM users WHERE id = $1 AND active = TRUE',
      [id],
    );
    if (!rows[0]) throw new HttpError(401, 'Сессия недействительна');
    req.user = rows[0];
    next();
  } catch (error) {
    if (error instanceof HttpError) next(error);
    else next(new HttpError(401, 'Токен истёк или недействителен'));
  }
}

export function requireRole(...roles: Role[]) {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.user || !roles.includes(req.user.role)) {
      next(new HttpError(403, 'Недостаточно прав для выполнения операции'));
      return;
    }
    next();
  };
}
