let accessToken = null;
let unauthorizedHandler = null;

export function setAccessToken(token) {
  accessToken = token;
}

export function setUnauthorizedHandler(handler) {
  unauthorizedHandler = handler;
}

export class ApiError extends Error {
  constructor(message, status, code) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

export async function request(url, { method = 'GET', body, headers = {}, auth = false, notifyUnauthorized = true } = {}) {
  const response = await fetch(url, {
    method,
    headers: {
      Accept: 'application/json',
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      ...(auth && accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
      ...headers,
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });

  const contentType = response.headers.get('content-type') || '';
  const payload = contentType.includes('application/json') ? await response.json() : null;

  if (!response.ok) {
    const error = new ApiError(
      payload?.error?.message || payload?.message || 'Não foi possível concluir a solicitação.',
      response.status,
      payload?.error?.code,
    );
    if (response.status === 401 && notifyUnauthorized && unauthorizedHandler) unauthorizedHandler(error);
    throw error;
  }

  return payload?.data ?? payload;
}
