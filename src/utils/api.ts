import { ExamRecord, WorkspaceData } from '../types/morakma';

let memoryToken: string | null = null;

export function setMemoryToken(token: string | null) {
  memoryToken = token;
}

async function apiFetch<T>(url: string, options: RequestInit = {}): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'X-Requested-With': 'MORAKMA',
    ...(options.headers as Record<string, string> | undefined),
  };
  if (memoryToken) {
    headers['Authorization'] = `Bearer ${memoryToken}`;
  }
  const res = await fetch(url, {
    ...options,
    headers,
    credentials: 'include',
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error((data && data.error) || `Request failed (${res.status})`);
  }
  return data as T;
}

export const api = {
  async me(): Promise<{ workspace: WorkspaceData }> {
    return apiFetch('/api/auth/me');
  },
  async login(email: string, password: string): Promise<{ token: string; workspace: WorkspaceData }> {
    const res = await apiFetch<{ token: string; workspace: WorkspaceData }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    setMemoryToken(res.token);
    return res;
  },
  async register(name: string, email: string, password: string, language: 'ar' | 'en'): Promise<{ token: string; workspace: WorkspaceData }> {
    const res = await apiFetch<{ token: string; workspace: WorkspaceData }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({ name, email, password, language }),
    });
    setMemoryToken(res.token);
    return res;
  },
  async loginDemo(): Promise<{ token: string; workspace: WorkspaceData }> {
    const res = await apiFetch<{ token: string; workspace: WorkspaceData }>('/api/auth/demo', {
      method: 'POST',
      body: JSON.stringify({}),
    });
    setMemoryToken(res.token);
    return res;
  },
  async resetPassword(email: string, newPassword: string): Promise<{ ok: boolean }> {
    return apiFetch('/api/auth/reset-password', {
      method: 'POST',
      body: JSON.stringify({ email, newPassword }),
    });
  },
  async changePassword(currentPassword: string, newPassword: string): Promise<{ ok: boolean }> {
    return apiFetch('/api/auth/change-password', {
      method: 'POST',
      body: JSON.stringify({ currentPassword, newPassword }),
    });
  },
  async logout(): Promise<void> {
    await apiFetch('/api/auth/logout', { method: 'POST', body: JSON.stringify({}) });
    setMemoryToken(null);
  },
  async deleteAccount(): Promise<void> {
    await apiFetch('/api/auth/account', { method: 'DELETE' });
    setMemoryToken(null);
  },
  async saveWorkspace(workspace: WorkspaceData): Promise<void> {
    await apiFetch('/api/workspace', {
      method: 'PUT',
      body: JSON.stringify({ workspace }),
    });
  },
  async analyzePlan(workspace: WorkspaceData): Promise<{ planAnalysis: string; dailyNote: string }> {
    return apiFetch('/api/ai/analyze-plan', {
      method: 'POST',
      body: JSON.stringify({ workspace }),
    });
  },
  async analyzeExam(
    exam: ExamRecord,
    workspace: WorkspaceData
  ): Promise<{
    analysis: string;
    needsExtraRevision: boolean;
    suggestedLessonTitle: string;
    suggestedDurationMinutes: number;
    suggestedDaysFromNow: number;
  }> {
    return apiFetch('/api/ai/analyze-exam', {
      method: 'POST',
      body: JSON.stringify({ exam, workspace }),
    });
  },
  async chat(
    message: string,
    workspace: WorkspaceData
  ): Promise<{
    reply: string;
    hasProposal: boolean;
    proposalTitle?: string;
    proposalDescription?: string;
    actionType?: 'add_revision' | 'reorganize_week' | 'adjust_hours';
    subjectName?: string;
    lessonTitle?: string;
    durationMinutes?: number;
    newDailyHours?: number;
  }> {
    return apiFetch('/api/ai/chat', {
      method: 'POST',
      body: JSON.stringify({ message, workspace }),
    });
  },
};
