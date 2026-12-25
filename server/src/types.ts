export type Role = 'user' | 'admin';
export type Priority = 'low' | 'medium' | 'high' | 'critical';
export type TicketStatus = 'open' | 'in_progress' | 'closed';

export interface AuthUser {
  id: number;
  name: string;
  email: string;
  role: Role;
}

export const PRIORITIES: Priority[] = ['low', 'medium', 'high', 'critical'];
export const STATUSES: TicketStatus[] = ['open', 'in_progress', 'closed'];

export class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}
