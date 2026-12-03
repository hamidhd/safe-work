import type {
  ChecklistRecord,
  TrainingRecord,
  RiskAssessmentRecord,
  IncidentRecord,
  PersonnelRecord,
} from '@/data/initialData';

const rawBaseUrl = import.meta.env.BASE_URL || '/';
export const BASE_URL = rawBaseUrl.endsWith('/') ? rawBaseUrl : `${rawBaseUrl}/`;

export function buildApiUrl(path: string): string {
  const cleanPath = path.replace(/^\/+/, '');
  return `${BASE_URL}${cleanPath}`;
}

export async function apiRequest<T = any>(path: string, init?: RequestInit): Promise<T> {
  const url = buildApiUrl(path);
  const res = await fetch(url, {
    credentials: 'same-origin',
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers || {}),
    },
  });

  if (!res.ok) {
    let message = 'خطا در برقراری ارتباط با سرور';
    try {
      const errData = await res.json();
      if (errData?.error && typeof errData.error === 'string') {
        message = errData.error;
      }
    } catch {
      // ignore non-JSON error body
    }
    throw new Error(message);
  }

  if (res.status === 204) {
    return undefined as T;
  }

  return (await res.json()) as T;
}

export interface HealthResponse {
  ok: boolean;
  status: string;
  basePath: string;
  counts: {
    checklists: number;
    trainingRecords: number;
    riskAssessments: number;
    incidents: number;
    personnel: number;
    settings: number;
  };
  timestamp: string;
}

export const healthApi = {
  get: () => apiRequest<HealthResponse>('api/health'),
  resetDatabase: () => apiRequest<{ ok: boolean }>('api/reset', { method: 'POST' }),
};

export const checklistsApi = {
  getAll: () => apiRequest<ChecklistRecord[]>('api/checklists'),
  getById: (id: string) => apiRequest<ChecklistRecord>(`api/checklists/${encodeURIComponent(id)}`),
  create: (data: Omit<ChecklistRecord, 'id' | 'createdAt'> & { id?: string }) =>
    apiRequest<ChecklistRecord>('api/checklists', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  update: (id: string, data: Partial<ChecklistRecord>) =>
    apiRequest<ChecklistRecord>(`api/checklists/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    }),
  remove: (id: string) =>
    apiRequest<{ ok: boolean }>(`api/checklists/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),
};

export const trainingRecordsApi = {
  getAll: () => apiRequest<TrainingRecord[]>('api/training-records'),
  create: (data: Omit<TrainingRecord, 'id'> & { id?: string }) =>
    apiRequest<TrainingRecord>('api/training-records', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  update: (id: string, data: Partial<TrainingRecord>) =>
    apiRequest<TrainingRecord>(`api/training-records/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    }),
  remove: (id: string) =>
    apiRequest<{ ok: boolean }>(`api/training-records/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),
};

export const riskAssessmentsApi = {
  getAll: () => apiRequest<RiskAssessmentRecord[]>('api/risk-assessments'),
  create: (data: Omit<RiskAssessmentRecord, 'id'> & { id?: string }) =>
    apiRequest<RiskAssessmentRecord>('api/risk-assessments', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  update: (id: string, data: Partial<RiskAssessmentRecord>) =>
    apiRequest<RiskAssessmentRecord>(`api/risk-assessments/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    }),
  remove: (id: string) =>
    apiRequest<{ ok: boolean }>(`api/risk-assessments/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),
};

export const incidentsApi = {
  getAll: () => apiRequest<IncidentRecord[]>('api/incidents'),
  create: (data: Omit<IncidentRecord, 'id'> & { id?: string }) =>
    apiRequest<IncidentRecord>('api/incidents', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  update: (id: string, data: Partial<IncidentRecord>) =>
    apiRequest<IncidentRecord>(`api/incidents/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    }),
  remove: (id: string) =>
    apiRequest<{ ok: boolean }>(`api/incidents/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),
};

export const personnelApi = {
  getAll: () => apiRequest<PersonnelRecord[]>('api/personnel'),
  create: (data: Omit<PersonnelRecord, 'id'> & { id?: string }) =>
    apiRequest<PersonnelRecord>('api/personnel', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  update: (id: string, data: Partial<PersonnelRecord>) =>
    apiRequest<PersonnelRecord>(`api/personnel/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    }),
  remove: (id: string) =>
    apiRequest<{ ok: boolean }>(`api/personnel/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),
};

export const settingsApi = {
  get: () => apiRequest<Record<string, string>>('api/settings'),
  update: (data: Record<string, unknown>) =>
    apiRequest<Record<string, string>>('api/settings', {
      method: 'PUT',
      body: JSON.stringify(data),
    }),
};
