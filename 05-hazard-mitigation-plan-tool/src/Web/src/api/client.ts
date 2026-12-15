import {
  AuditLogEntry,
  CountyDetail,
  CountyPlanDetail,
  CountyPlanSummary,
  CountySummary,
  CurrentUser,
  MitigationProject,
  StatewideAnalytics,
  StatewideStats,
  UserRoleAssignment
} from '../types';
import {
  STATIC_PERSONAS,
  STATIC_READ_ONLY,
  downloadStaticCountiesCsv,
  downloadStaticReport,
  isStaticDemo,
  staticApi
} from './staticDemo';

const API_BASE = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '');

export interface AuthHeadersProvider {
  getHeaders: () => Promise<Record<string, string>>;
}

let activeHeadersProvider: AuthHeadersProvider = {
  getHeaders: async () => ({})
};

export function setAuthHeadersProvider(provider: AuthHeadersProvider) {
  activeHeadersProvider = provider;
}

async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  if (isStaticDemo()) {
    return staticApi(path, init) as Promise<T>;
  }
  const authHeaders = await activeHeadersProvider.getHeaders();
  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...authHeaders,
      ...(init?.headers || {})
    }
  });

  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    try {
      const err = await res.json();
      if (err?.message) message = err.message;
    } catch {
      // ignore non-json error body
    }
    throw new Error(message);
  }

  if (res.status === 204) {
    return undefined as T;
  }

  return res.json() as Promise<T>;
}

export async function downloadExportFile(path: string, fallbackFilename: string): Promise<void> {
  if (isStaticDemo()) {
    if (path.includes('counties.csv')) {
      await downloadStaticCountiesCsv();
      return;
    }
    if (path.endsWith('.pdf') || path.endsWith('.docx')) {
      await downloadStaticReport(path, fallbackFilename);
      return;
    }
    throw new Error(STATIC_READ_ONLY);
  }
  const authHeaders = await activeHeadersProvider.getHeaders();
  const res = await fetch(`${API_BASE}${path}`, {
    headers: authHeaders
  });

  if (!res.ok) {
    throw new Error(`Export failed (${res.status})`);
  }

  const disposition = res.headers.get('Content-Disposition') || '';
  const match = disposition.match(/filename="?([^";\n]+)"?/i);
  const filename = match?.[1] || fallbackFilename;

  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export const api = {
  getDevPersonas: () =>
    isStaticDemo()
      ? Promise.resolve(STATIC_PERSONAS)
      : fetch(`${API_BASE}/api/auth/dev-personas`).then(async (r) => {
      if (!r.ok) return [] as UserRoleAssignment[];
      return r.json() as Promise<UserRoleAssignment[]>;
    }),

  recordSession: () => apiFetch<CurrentUser>('/api/auth/session', { method: 'POST' }),
  getCurrentUser: () => apiFetch<CurrentUser>('/api/auth/me'),

  getCounties: (params?: { region?: string; hazard?: string; search?: string }) => {
    const qs = new URLSearchParams();
    if (params?.region && params.region !== 'All') qs.set('region', params.region);
    if (params?.hazard && params.hazard !== 'Composite') qs.set('hazard', params.hazard);
    if (params?.search) qs.set('search', params.search);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return apiFetch<CountySummary[]>(`/api/counties${suffix}`);
  },

  getStatewideStats: () => apiFetch<StatewideStats>('/api/counties/stats'),
  getStatewideAnalytics: () => apiFetch<StatewideAnalytics>('/api/counties/analytics'),
  compareCounties: (fipsList: string[]) =>
    apiFetch<CountyDetail[]>(`/api/counties/compare?fips=${encodeURIComponent(fipsList.join(','))}`),
  getCountyDetail: (fips: string) => apiFetch<CountyDetail>(`/api/counties/${fips}`),

  getCountyPlans: (params?: { status?: string; search?: string }) => {
    const qs = new URLSearchParams();
    if (params?.status && params.status !== 'All') qs.set('status', params.status);
    if (params?.search) qs.set('search', params.search);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return apiFetch<CountyPlanSummary[]>(`/api/county-plans${suffix}`);
  },

  getCountyPlan: (fips: string) => apiFetch<CountyPlanDetail>(`/api/county-plans/${fips}`),

  updateCountyPlan: (
    fips: string,
    payload: {
      planTitle: string;
      status: string;
      adoptionDateUtc: string | null;
      expirationDateUtc: string | null;
      planCoordinator: string;
      executiveSummary: string;
    }
  ) =>
    apiFetch<CountyPlanDetail>(`/api/county-plans/${fips}`, {
      method: 'PUT',
      body: JSON.stringify(payload)
    }),

  getProjects: (params?: { countyFips?: string; status?: string; program?: string; search?: string }) => {
    const qs = new URLSearchParams();
    if (params?.countyFips) qs.set('countyFips', params.countyFips);
    if (params?.status && params.status !== 'All') qs.set('status', params.status);
    if (params?.program && params.program !== 'All') qs.set('program', params.program);
    if (params?.search) qs.set('search', params.search);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return apiFetch<MitigationProject[]>(`/api/mitigation-projects${suffix}`);
  },

  createProject: (payload: {
    countyFips: string;
    title: string;
    description: string;
    hazardType: string;
    fundingProgram: string;
    status: string;
    estimatedCostUsd: number;
    federalShareUsd: number;
    benefitCostRatio: number;
    percentComplete: number;
    leadAgency: string;
    targetCompletionDateUtc: string | null;
  }) =>
    apiFetch<MitigationProject>('/api/mitigation-projects', {
      method: 'POST',
      body: JSON.stringify(payload)
    }),

  updateProject: (
    id: string,
    payload: {
      title: string;
      description: string;
      hazardType: string;
      fundingProgram: string;
      status: string;
      estimatedCostUsd: number;
      federalShareUsd: number;
      benefitCostRatio: number;
      percentComplete: number;
      leadAgency: string;
      targetCompletionDateUtc: string | null;
    }
  ) =>
    apiFetch<MitigationProject>(`/api/mitigation-projects/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload)
    }),

  deleteProject: (id: string) =>
    apiFetch<void>(`/api/mitigation-projects/${id}`, { method: 'DELETE' }),

  getAuditLogs: (params?: { action?: string; search?: string; limit?: number }) => {
    const qs = new URLSearchParams();
    if (params?.action && params.action !== 'All') qs.set('action', params.action);
    if (params?.search) qs.set('search', params.search);
    if (params?.limit) qs.set('limit', String(params.limit));
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return apiFetch<AuditLogEntry[]>(`/api/audit-logs${suffix}`);
  },

  getAdminUsers: () => apiFetch<UserRoleAssignment[]>('/api/admin/users'),

  upsertAdminUser: (payload: {
    email: string;
    displayName: string;
    role: string;
    department: string;
    isActive: boolean;
  }) =>
    apiFetch<UserRoleAssignment>('/api/admin/users', {
      method: 'PUT',
      body: JSON.stringify(payload)
    })
};
