export type Role = 'user' | 'admin';
export type Priority = 'low' | 'medium' | 'high' | 'critical';
export type TicketStatus = 'open' | 'in_progress' | 'closed';

export interface User {
  id: number;
  name: string;
  email: string;
  role: Role;
  openAssigned?: number;
}

export interface Ticket {
  id: number;
  ticketNumber: number;
  title: string;
  description: string;
  category: string;
  priority: Priority;
  status: TicketStatus;
  requesterId: number;
  assigneeId: number | null;
  requesterName: string;
  requesterEmail?: string;
  assigneeName: string | null;
  createdAt: string;
  updatedAt: string;
  closedAt: string | null;
  commentsCount: number;
  linksCount: number;
}

export interface Comment {
  id: number;
  body: string;
  internal: boolean;
  createdAt: string;
  authorId: number;
  authorName: string;
  authorRole: Role;
}

export interface TicketLink {
  id: number;
  type: 'branch' | 'commit' | 'pull_request' | 'issue' | 'repository';
  title: string;
  url: string;
  reference: string | null;
  externalId: string | null;
  createdAt: string;
  authorName?: string;
}

export interface TicketEvent {
  id: number;
  action: string;
  details: Record<string, string | null>;
  createdAt: string;
  actorName: string | null;
}

export interface TicketDetails extends Ticket {
  comments: Comment[];
  links: TicketLink[];
  events: TicketEvent[];
}

export interface DashboardStats {
  summary: { total: number; open: number; inProgress: number; closed: number; urgent: number; createdWeek: number; closedWeek: number };
  byPriority: Array<{ priority: Priority; count: number }>;
  byCategory: Array<{ category: string; count: number }>;
  recent: Ticket[];
  workload: Array<{ id: number; name: string; active: number; open: number }>;
}

export interface GitBranch { name: string; commit: { sha: string; url: string }; protected?: boolean }
export interface GitCommit { sha: string; html_url: string; commit: { message: string; author?: { name: string; date: string } }; author?: { avatar_url: string; login: string } | null }
export interface GitIssue { number: number; title: string; html_url: string; state: string; labels?: Array<{ name: string; color: string }>; user?: { login: string } }

export interface VporterOverview {
  warning?: string;
  configuredRepo: string;
  htmlUrl: string;
  tokenConfigured: boolean;
  defaultBranch: string;
  repository: {
    name: string; fullName: string; description: string | null; private: boolean; stars: number; forks: number;
    language: string | null; openIssues: number; pushedAt: string | null; updatedAt: string; htmlUrl: string; empty: boolean;
  };
  branches: GitBranch[];
  commits: GitCommit[];
  pulls: GitIssue[];
  issues: GitIssue[];
}
