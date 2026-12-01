const apiBaseUrl = (import.meta.env.VITE_API_URL ?? '/api').replace(/\/$/, '');

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

export type User = {
  id: string;
  name: string;
  email: string;
};

export type Service = {
  id: string;
  name: string;
  url: string;
  status: 'pending' | 'online' | 'offline';
  responseTimeMs: number | null;
  lastCheckedAt: string | null;
};

export type Metric = {
  id: string;
  serviceId: string;
  serviceName: string;
  responseTimeMs: number | null;
  httpStatus: number | null;
  available: boolean;
  error: string | null;
  checkedAt: string;
};

export type Incident = {
  id: string;
  serviceId: string;
  serviceName: string;
  message: string;
  httpStatus: number | null;
  startedAt: string;
  resolvedAt: string | null;
  status: 'incident' | 'resolved';
};

export type Summary = {
  serviceCount: number;
  onlineCount: number;
  offlineCount: number;
  pendingCount: number;
  averageResponseTimeMs: number | null;
  uptimePercent: number | null;
  activeIncidents: number;
};

type ApiOptions = Omit<RequestInit, 'headers'> & {
  headers?: HeadersInit;
};

export async function apiRequest<T>(
  path: string,
  options: ApiOptions = {},
): Promise<T> {
  const headers = new Headers(options.headers);
  if (options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  let response: Response;
  try {
    response = await fetch(`${apiBaseUrl}${path}`, {
      ...options,
      headers,
      credentials: 'include',
    });
  } catch {
    throw new ApiError('Não foi possível conectar à API.', 0);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  const payload: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const message =
      typeof payload === 'object' &&
      payload !== null &&
      'error' in payload &&
      typeof payload.error === 'string'
        ? payload.error
        : 'A solicitação não pôde ser concluída.';
    throw new ApiError(message, response.status);
  }

  return payload as T;
}

export function getSocketUrl() {
  const configuredUrl = import.meta.env.VITE_API_URL;
  if (!configuredUrl) {
    return window.location.origin;
  }
  return new URL(configuredUrl, window.location.origin).origin;
}
