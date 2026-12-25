import type { NextFunction, Request, Response } from 'express';
import { HttpError, PRIORITIES, STATUSES } from './types.js';
import type { Priority, TicketStatus } from './types.js';

export const asyncHandler = (fn: (req: Request, res: Response, next: NextFunction) => Promise<unknown>) =>
  (req: Request, res: Response, next: NextFunction) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };

export function requiredText(value: unknown, field: string, min = 2, max = 200): string {
  if (typeof value !== 'string') throw new HttpError(400, `Поле «${field}» обязательно`);
  const clean = value.trim();
  if (clean.length < min || clean.length > max) {
    throw new HttpError(400, `Поле «${field}» должно содержать от ${min} до ${max} символов`);
  }
  return clean;
}

export function optionalText(value: unknown, max = 5000): string | undefined {
  if (value === undefined || value === null) return undefined;
  if (typeof value !== 'string') throw new HttpError(400, 'Некорректный текстовый формат');
  const clean = value.trim();
  if (clean.length > max) throw new HttpError(400, `Текст не должен превышать ${max} символов`);
  return clean;
}

export function parsePriority(value: unknown): Priority {
  if (typeof value !== 'string' || !PRIORITIES.includes(value as Priority)) {
    throw new HttpError(400, 'Недопустимый приоритет');
  }
  return value as Priority;
}

export function parseStatus(value: unknown): TicketStatus {
  if (typeof value !== 'string' || !STATUSES.includes(value as TicketStatus)) {
    throw new HttpError(400, 'Недопустимый статус');
  }
  return value as TicketStatus;
}

export function positiveInt(value: unknown, fallback: number, max = 100): number {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? Math.min(parsed, max) : fallback;
}

export function safeExternalUrl(value: string): string {
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:' && url.protocol !== 'http:') throw new Error();
    return url.toString();
  } catch {
    throw new HttpError(400, 'Ссылка должна начинаться с http:// или https://');
  }
}
