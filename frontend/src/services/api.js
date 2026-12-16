const DEFAULT_API_URL = 'http://localhost:8000/api';

export const API_BASE_URL = (
  import.meta.env.VITE_API_URL || DEFAULT_API_URL
).replace(/\/+$/, '');

const ACCESS_TOKEN_KEY = 'lr_access_token';
const REFRESH_TOKEN_KEY = 'lr_refresh_token';

const authFailureListeners = new Set();
let activeRefreshPromise = null;

export function getAccessToken() {
  return localStorage.getItem(ACCESS_TOKEN_KEY);
}

export function getRefreshToken() {
  return localStorage.getItem(REFRESH_TOKEN_KEY);
}

export function setTokens({ access, refresh }) {
  if (access) {
    localStorage.setItem(ACCESS_TOKEN_KEY, access);
  }
  if (refresh) {
    localStorage.setItem(REFRESH_TOKEN_KEY, refresh);
  }
}

export function clearTokens() {
  localStorage.removeItem(ACCESS_TOKEN_KEY);
  localStorage.removeItem(REFRESH_TOKEN_KEY);
}

export function onAuthFailure(listener) {
  authFailureListeners.add(listener);
  return () => authFailureListeners.delete(listener);
}

function notifyAuthFailure() {
  clearTokens();
  authFailureListeners.forEach((listener) => {
    try {
      listener();
    } catch {
      // ignora erro de listener isolado
    }
  });
}

export class ApiError extends Error {
  constructor(message, { status = 0, data = null, fieldErrors = {} } = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.data = data;
    this.fieldErrors = fieldErrors;
  }
}

function extractErrors(status, data) {
  const fieldErrors = {};
  let message = '';

  if (data && typeof data === 'object' && !Array.isArray(data)) {
    if (typeof data.detail === 'string' && data.detail.trim()) {
      message = data.detail;
    } else if (Array.isArray(data.non_field_errors) && data.non_field_errors.length) {
      message = data.non_field_errors.join(' ');
    }

    for (const [key, value] of Object.entries(data)) {
      if (key === 'detail' || key === 'non_field_errors') continue;
      if (Array.isArray(value)) {
        fieldErrors[key] = value.map(String);
      } else if (typeof value === 'string') {
        fieldErrors[key] = [value];
      }
    }
  } else if (Array.isArray(data) && data.length) {
    message = data.map(String).join(' ');
  }

  if (!message) {
    if (status === 400) {
      const firstFieldMsg = Object.values(fieldErrors)[0]?.[0];
      message = firstFieldMsg || 'Verifique os dados informados e tente novamente.';
    } else if (status === 401) {
      message = 'Sua sessão expirou. Faça login novamente.';
    } else if (status === 403) {
      message = 'Você não tem permissão para esta ação';
    } else if (status === 404) {
      message = 'Não encontrado';
    } else if (status >= 500) {
      message = 'Erro interno no servidor. Tente novamente em instantes.';
    } else {
      message = 'Não foi possível concluir a requisição.';
    }
  }

  return { message, fieldErrors };
}

function buildUrl(path, params) {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  const url = new URL(`${API_BASE_URL}${normalizedPath}`);

  if (params && typeof params === 'object') {
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== '') {
        url.searchParams.set(key, String(value));
      }
    });
  }

  return url.toString();
}

async function parseResponseBody(response) {
  if (response.status === 204) return null;
  const contentType = response.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    try {
      return await response.json();
    } catch {
      return null;
    }
  }
  const text = await response.text();
  return text || null;
}

async function refreshAccessToken() {
  if (activeRefreshPromise) {
    return activeRefreshPromise;
  }

  const refresh = getRefreshToken();
  if (!refresh) {
    notifyAuthFailure();
    return null;
  }

  activeRefreshPromise = (async () => {
    try {
      const response = await fetch(buildUrl('/auth/renovar/'), {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ refresh }),
      });

      if (!response.ok) {
        notifyAuthFailure();
        return null;
      }

      const data = await parseResponseBody(response);
      if (!data?.access) {
        notifyAuthFailure();
        return null;
      }

      setTokens({ access: data.access, refresh: data.refresh });
      return data.access;
    } catch {
      return null;
    } finally {
      activeRefreshPromise = null;
    }
  })();

  return activeRefreshPromise;
}

export async function apiRequest(
  path,
  {
    method = 'GET',
    body = undefined,
    params = undefined,
    auth = true,
    retryOn401 = true,
    signal = undefined,
  } = {},
) {
  const isFormData = body instanceof FormData;
  const headers = { Accept: 'application/json' };

  if (body !== undefined && !isFormData) {
    headers['Content-Type'] = 'application/json';
  }

  if (auth) {
    const token = getAccessToken();
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
  }

  let response;
  try {
    response = await fetch(buildUrl(path, params), {
      method,
      headers,
      body:
        body === undefined
          ? undefined
          : isFormData
            ? body
            : JSON.stringify(body),
      signal,
    });
  } catch (err) {
    if (err?.name === 'AbortError') {
      throw err;
    }
    throw new ApiError(
      'Não foi possível conectar ao servidor. Verifique sua conexão e tente novamente.',
      { status: 0 },
    );
  }

  const isAuthEndpoint =
    path.startsWith('/auth/login') ||
    path.startsWith('/auth/renovar') ||
    path.startsWith('/auth/cadastro');

  if (response.status === 401 && auth && retryOn401 && !isAuthEndpoint) {
    const newAccess = await refreshAccessToken();
    if (newAccess) {
      return apiRequest(path, {
        method,
        body,
        params,
        auth,
        retryOn401: false,
        signal,
      });
    }
    throw new ApiError('Sua sessão expirou. Faça login novamente.', {
      status: 401,
    });
  }

  const data = await parseResponseBody(response);

  if (!response.ok) {
    const { message, fieldErrors } = extractErrors(response.status, data);
    throw new ApiError(message, {
      status: response.status,
      data,
      fieldErrors,
    });
  }

  return data;
}

export const api = {
  get: (path, options) => apiRequest(path, { ...options, method: 'GET' }),
  post: (path, body, options) =>
    apiRequest(path, { ...options, method: 'POST', body }),
  patch: (path, body, options) =>
    apiRequest(path, { ...options, method: 'PATCH', body }),
  delete: (path, options) => apiRequest(path, { ...options, method: 'DELETE' }),
};

export async function fetchAllCategories({ signal } = {}) {
  const all = [];
  let page = 1;

  while (true) {
    const data = await api.get('/categorias/', { params: { page }, signal });
    if (Array.isArray(data)) {
      return data;
    }
    all.push(...(data?.results || []));
    if (!data?.next) break;
    page += 1;
  }

  return all;
}
