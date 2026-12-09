import type {
  AdminAnnouncement,
  AdminOverviewStats,
  AdminSubscriptionItem,
  AdminUserItem,
  PlatformSettings,
  SubscriptionPlanItem,
  SubscriptionResponse,
  SupportMessageItem,
  SupportTicket,
  UserProfile,
  UserSubscription,
  UserWorkspacePayload,
  WorkspaceBackupItem,
} from '../types/finance';

export interface AuthResponse {
  token: string;
  user: UserProfile;
  workspace: UserWorkspacePayload;
  subscription?: UserSubscription | null;
}

export interface RegisterRequest {
  name: string;
  phone: string;
  email: string;
  address: string;
  password: string;
  confirmPassword: string;
  acceptedTerms: boolean;
}

export interface ProfileUpdateRequest {
  name?: string;
  phone?: string;
  email?: string;
  address?: string;
  avatarDataUrl?: string;
  currency?: 'MZN' | 'USD';
}

export interface ChangePasswordRequest {
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
}

export interface CreateSupportTicketRequest {
  subject: string;
  category: string;
  contactChannel: string;
  message: string;
}

const API_BASE = (import.meta.env?.VITE_API_BASE_URL ?? '').replace(/\/+$/, '');

async function apiRequest<T>(
  url: string,
  options: {
    method?: string;
    token?: string | null;
    body?: unknown;
    keepalive?: boolean;
  } = {}
): Promise<T> {
  const headers: Record<string, string> = {};
  if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  if (options.token) {
    headers.Authorization = `Bearer ${options.token}`;
  }

  const targetUrl = url.startsWith('http') ? url : `${API_BASE}${url}`;

  let response: Response;
  try {
    response = await fetch(targetUrl, {
      method: options.method ?? 'GET',
      headers,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
      keepalive: options.keepalive,
    });
  } catch {
    throw new Error(
      'Não foi possível ligar ao servidor. Verifique se o app está a correr em http://localhost:3000 (npm run dev).'
    );
  }

  const payload = (await response.json().catch(() => ({}))) as Record<string, unknown>;
  if (!response.ok) {
    const message =
      typeof payload.error === 'string'
        ? payload.error
        : `Não foi possível concluir a solicitação (HTTP ${response.status}). Tente novamente.`;
    throw new Error(message);
  }

  return payload as T;
}

export const authApi = {
  register: (data: RegisterRequest) =>
    apiRequest<AuthResponse>('/api/auth/register', { method: 'POST', body: data }),

  login: (identifier: string, password: string) =>
    apiRequest<AuthResponse>('/api/auth/login', {
      method: 'POST',
      body: { identifier, password },
    }),

  logout: (token: string) =>
    apiRequest<{ ok: boolean }>('/api/auth/logout', { method: 'POST', token }),

  me: (token: string) =>
    apiRequest<{
      user: UserProfile;
      workspace: UserWorkspacePayload;
      subscription?: UserSubscription | null;
    }>('/api/auth/me', {
      method: 'GET',
      token,
    }),

  updateProfile: (token: string, data: ProfileUpdateRequest) =>
    apiRequest<{ user: UserProfile; workspace?: UserWorkspacePayload }>('/api/profile', {
      method: 'PATCH',
      token,
      body: data,
    }),

  changePassword: (token: string, data: ChangePasswordRequest) =>
    apiRequest<{ ok: boolean; user: UserProfile }>('/api/profile/password', {
      method: 'POST',
      token,
      body: data,
    }),

  saveWorkspace: (
    token: string,
    workspace: UserWorkspacePayload,
    opts?: { keepalive?: boolean }
  ) =>
    apiRequest<{ workspace: UserWorkspacePayload }>('/api/workspace', {
      method: 'PUT',
      token,
      body: workspace,
      keepalive: opts?.keepalive,
    }),

  resetWorkspace: (token: string, password: string) =>
    apiRequest<{ ok: boolean; workspace: UserWorkspacePayload; message: string }>(
      '/api/workspace/reset',
      {
        method: 'POST',
        token,
        body: { password },
      }
    ),

  submitSupportTicket: (token: string, data: CreateSupportTicketRequest) =>
    apiRequest<{ ticket: SupportTicket }>('/api/support', {
      method: 'POST',
      token,
      body: data,
    }),

  listSupportTickets: (token: string) =>
    apiRequest<{ tickets: SupportTicket[] }>('/api/support', {
      method: 'GET',
      token,
    }),
};

export const subscriptionApi = {
  getSubscription: (token: string) =>
    apiRequest<SubscriptionResponse>('/api/subscription', {
      method: 'GET',
      token,
    }),

  upgradeSubscription: (
    token: string,
    data: {
      plan: 'free' | 'pro' | 'business';
      paymentMethod: string;
      phone: string;
      billingCycle?: 'monthly' | 'yearly';
    }
  ) =>
    apiRequest<{ ok: boolean; subscription: UserSubscription; message: string }>(
      '/api/subscription/upgrade',
      {
        method: 'POST',
        token,
        body: data,
      }
    ),

  cancelSubscription: (token: string) =>
    apiRequest<{ ok: boolean; subscription: UserSubscription; message: string }>(
      '/api/subscription/cancel',
      {
        method: 'POST',
        token,
      }
    ),
};

export const backupsApi = {
  list: (token: string) =>
    apiRequest<{ ok: boolean; backups: WorkspaceBackupItem[] }>('/api/backups', {
      method: 'GET',
      token,
    }),

  create: (token: string, label?: string) =>
    apiRequest<{ ok: boolean; backup: WorkspaceBackupItem }>('/api/backups', {
      method: 'POST',
      token,
      body: { label },
    }),

  download: (token: string, backupId: string) =>
    apiRequest<{
      ok: boolean;
      backup?: WorkspaceBackupItem;
      snapshot?: UserWorkspacePayload;
      export?: {
        version: number;
        app: string;
        exportedAt: string;
        label: string;
        workspace: UserWorkspacePayload;
      };
    }>(`/api/backups/${encodeURIComponent(backupId)}/download`, {
      method: 'GET',
      token,
    }),

  restoreCloud: (token: string, backupId: string) =>
    apiRequest<{ ok: boolean; workspace: UserWorkspacePayload; message: string }>(
      `/api/backups/${encodeURIComponent(backupId)}/restore`,
      {
        method: 'POST',
        token,
      }
    ),

  restoreFile: (token: string, workspace: UserWorkspacePayload) =>
    apiRequest<{ ok: boolean; workspace: UserWorkspacePayload; message: string }>(
      '/api/backups/restore-file',
      {
        method: 'POST',
        token,
        body: { workspace },
      }
    ),

  remove: (token: string, backupId: string) =>
    apiRequest<{ ok: boolean }>(`/api/backups/${encodeURIComponent(backupId)}`, {
      method: 'DELETE',
      token,
    }),
};

export const adminApi = {
  getSetupStatus: () =>
    apiRequest<{ ok: boolean; needsSetup: boolean; adminCount: number }>('/api/admin/setup-status'),

  setupAdmin: (payload: {
    name: string;
    email: string;
    phone: string;
    password: string;
    confirmPassword: string;
  }) =>
    apiRequest<AuthResponse>('/api/admin/setup', {
      method: 'POST',
      body: payload,
    }),

  getOverview: (token: string) =>
    apiRequest<{ ok: boolean; stats: AdminOverviewStats }>('/api/admin/overview', {
      method: 'GET',
      token,
    }),

  getUsers: (token: string) =>
    apiRequest<{ ok: boolean; users: AdminUserItem[] }>('/api/admin/users', {
      method: 'GET',
      token,
    }),

  updateUserPlan: (token: string, targetId: string, plan: 'free' | 'pro' | 'business') =>
    apiRequest<{ ok: boolean; subscription: UserSubscription; message: string }>(
      '/api/admin/users/plan',
      {
        method: 'POST',
        token,
        body: { targetId, plan },
      }
    ),

  getTickets: (token: string) =>
    apiRequest<{ ok: boolean; tickets: SupportTicket[] }>('/api/admin/tickets', {
      method: 'GET',
      token,
    }),

  updateTicketStatus: (token: string, ticketId: string, status: string) =>
    apiRequest<{ ok: boolean; message: string }>('/api/admin/tickets/status', {
      method: 'POST',
      token,
      body: { ticketId, status },
    }),

  toggleUserSuspension: (token: string, targetId: string, isSuspended: boolean) =>
    apiRequest<{ ok: boolean; message: string }>('/api/admin/users/status', {
      method: 'POST',
      token,
      body: { targetId, isSuspended },
    }),

  resetUserPassword: (token: string, targetId: string, newPassword: string) =>
    apiRequest<{ ok: boolean; message: string }>('/api/admin/users/reset-password', {
      method: 'POST',
      token,
      body: { targetId, newPassword },
    }),

  createAdmin: (
    token: string,
    payload: { name: string; phone: string; email?: string; password: string }
  ) =>
    apiRequest<{ ok: boolean; message: string }>('/api/admin/create-admin', {
      method: 'POST',
      token,
      body: payload,
    }),

  getSubscriptions: (token: string) =>
    apiRequest<{ ok: boolean; subscriptions: AdminSubscriptionItem[] }>(
      '/api/admin/subscriptions',
      {
        method: 'GET',
        token,
      }
    ),

  approveSubscription: (
    token: string,
    targetId: string,
    plan: 'pro' | 'business',
    billingCycle: 'monthly' | 'yearly' = 'monthly'
  ) =>
    apiRequest<{ ok: boolean; message: string }>('/api/admin/subscriptions/approve', {
      method: 'POST',
      token,
      body: { targetId, plan, billingCycle },
    }),

  getAnnouncements: (token: string) =>
    apiRequest<{ ok: boolean; announcements: AdminAnnouncement[] }>(
      '/api/admin/announcements',
      {
        method: 'GET',
        token,
      }
    ),

  createAnnouncement: (
    token: string,
    data: { title: string; message: string; severity?: string }
  ) =>
    apiRequest<{ ok: boolean; message: string }>('/api/admin/announcements', {
      method: 'POST',
      token,
      body: data,
    }),

  deleteAnnouncement: (token: string, id: string) =>
    apiRequest<{ ok: boolean; message: string }>(`/api/admin/announcements/${id}`, {
      method: 'DELETE',
      token,
    }),

  getClientAnnouncements: () =>
    apiRequest<{ ok: boolean; announcements: AdminAnnouncement[] }>('/api/announcements', {
      method: 'GET',
    }),

  getPlans: (token: string) =>
    apiRequest<{ ok: boolean; plans: SubscriptionPlanItem[] }>('/api/admin/plans', {
      method: 'GET',
      token,
    }),

  createPlan: (
    token: string,
    data: {
      name: string;
      slug?: string;
      description?: string;
      priceMonthly: number;
      priceYearly?: number;
      currency?: string;
      features: string[];
      isPopular?: boolean;
      isActive?: boolean;
      displayOrder?: number;
    }
  ) =>
    apiRequest<{ ok: boolean; message: string; id: string }>('/api/admin/plans', {
      method: 'POST',
      token,
      body: data,
    }),

  updatePlan: (
    token: string,
    id: string,
    data: Partial<SubscriptionPlanItem>
  ) =>
    apiRequest<{ ok: boolean; message: string }>(`/api/admin/plans/${id}`, {
      method: 'PUT',
      token,
      body: data,
    }),

  deletePlan: (token: string, id: string) =>
    apiRequest<{ ok: boolean; message: string }>(`/api/admin/plans/${id}`, {
      method: 'DELETE',
      token,
    }),

  getSettings: (token: string) =>
    apiRequest<{ ok: boolean; settings: PlatformSettings }>('/api/admin/settings', {
      method: 'GET',
      token,
    }),

  updateSettings: (token: string, data: Partial<PlatformSettings>) =>
    apiRequest<{ ok: boolean; message: string; settings: PlatformSettings }>('/api/admin/settings', {
      method: 'PUT',
      token,
      body: data,
    }),

  getMessages: (token: string, recipientId?: string) =>
    apiRequest<{ ok: boolean; messages: SupportMessageItem[] }>(
      recipientId ? `/api/admin/messages?recipientId=${encodeURIComponent(recipientId)}` : '/api/admin/messages',
      { method: 'GET', token }
    ),

  markMessagesRead: (token: string, recipientId: string) =>
    apiRequest<{ ok: boolean }>('/api/admin/messages/read', {
      method: 'POST',
      token,
      body: { recipientId },
    }),

  sendMessage: (
    token: string,
    data: {
      target: 'individual' | 'all' | 'trialing' | 'expiring_soon' | 'pro';
      recipientId?: string;
      category?: string;
      title?: string;
      body: string;
    }
  ) =>
    apiRequest<{ ok: boolean; sentCount: number; message: string }>('/api/admin/messages/send', {
      method: 'POST',
      token,
      body: data,
    }),
};

export const messagesApi = {
  list: (token: string) =>
    apiRequest<{ ok: boolean; messages: SupportMessageItem[]; unreadCount: number }>('/api/messages', {
      method: 'GET',
      token,
    }),

  send: (token: string, data: { body: string; title?: string; category?: string }) =>
    apiRequest<{ ok: boolean; message: SupportMessageItem }>('/api/messages', {
      method: 'POST',
      token,
      body: data,
    }),

  markRead: (token: string) =>
    apiRequest<{ ok: boolean }>('/api/messages/read', {
      method: 'POST',
      token,
    }),
};

export const publicApi = {
  getPlans: () =>
    apiRequest<{ ok: boolean; plans: SubscriptionPlanItem[] }>('/api/public/plans', {
      method: 'GET',
    }),

  getSettings: () =>
    apiRequest<{ ok: boolean; settings: PlatformSettings }>('/api/public/settings', {
      method: 'GET',
    }),
};
