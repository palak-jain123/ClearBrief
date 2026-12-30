const API_BASE = (import.meta.env.VITE_API_URL || '/api').replace(/\/+$/, '');
const TOKEN_KEY = 'clearbrief_auth_token';

export function getStoredToken() {
  return localStorage.getItem(TOKEN_KEY) || '';
}

export function setStoredToken(token) {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_KEY);
  }
}

export async function apiRequest(path, options = {}) {
  const token = getStoredToken();
  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {}),
  };
  if (token && !options.skipAuth) {
    headers.Authorization = `Bearer ${token}`;
  }

  let response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      ...options,
      headers,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    });
  } catch {
    const err = new Error(
      'Unable to reach the ClearBrief server. Please verify the backend API is running.'
    );
    err.status = 0;
    throw err;
  }

  const contentType = response.headers.get('content-type') || '';
  const data = contentType.includes('application/json') ? await response.json() : null;

  if (!response.ok) {
    const err = new Error(data?.error || `Request failed (${response.status})`);
    err.status = response.status;
    err.data = data;
    throw err;
  }

  return data;
}

export const api = {
  health: () => apiRequest('/health', { skipAuth: true }),
  aiStatus: () => apiRequest('/analyze/status', { skipAuth: true }),
  register: (payload) => apiRequest('/auth/register', { method: 'POST', body: payload, skipAuth: true }),
  login: (payload) => apiRequest('/auth/login', { method: 'POST', body: payload, skipAuth: true }),
  me: () => apiRequest('/auth/me'),

  analyze: (payload) => apiRequest('/analyze', { method: 'POST', body: payload }),

  getStats: () => apiRequest('/projects/stats'),
  listProjects: (params = {}) => {
    const qs = new URLSearchParams();
    if (params.search) qs.set('search', params.search);
    if (params.status && params.status !== 'all') qs.set('status', params.status);
    if (params.sort) qs.set('sort', params.sort);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return apiRequest(`/projects${suffix}`);
  },
  createProject: (payload) => apiRequest('/projects', { method: 'POST', body: payload }),
  getProject: (id) => apiRequest(`/projects/${id}`),
  updateProject: (id, payload) => apiRequest(`/projects/${id}`, { method: 'PUT', body: payload }),
  deleteProject: (id) => apiRequest(`/projects/${id}`, { method: 'DELETE' }),
  reanalyzeProject: (id, payload = {}) =>
    apiRequest(`/projects/${id}/reanalyze`, { method: 'POST', body: payload }),

  createShareLink: (projectId, payload) =>
    apiRequest(`/projects/${projectId}/share`, { method: 'POST', body: payload }),
  listShareLinks: (projectId) => apiRequest(`/projects/${projectId}/shares`),
  revokeShareLink: (projectId, shareId) =>
    apiRequest(`/projects/${projectId}/shares/${shareId}/revoke`, { method: 'POST' }),

  getPublicShare: (token) => apiRequest(`/share/${encodeURIComponent(token)}`, { skipAuth: true }),
  submitPublicShare: (token, payload) =>
    apiRequest(`/share/${encodeURIComponent(token)}/submit`, {
      method: 'POST',
      body: payload,
      skipAuth: true,
    }),
};
