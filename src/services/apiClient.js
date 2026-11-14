let accessToken = null;
let unauthorizedHandler = null;
let refreshHandler = null;
let refreshPromise = null;

export function setAccessToken(token) {
  accessToken = token;
}

export function setUnauthorizedHandler(handler) {
  unauthorizedHandler = handler;
}
export function setRefreshHandler(handler) {
  refreshHandler = handler;
}

export class ApiError extends Error {
  constructor(message, status, code) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
  }
}

export async function request(
  url,
  {
    method = "GET",
    body,
    headers = {},
    auth = false,
    notifyUnauthorized = true,
    envelope = false,
    retrySession = true,
  } = {},
) {
  const sentToken = accessToken;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 25000);
  let response;

  try {
    response = await fetch(url, {
      method,
      headers: {
        Accept: "application/json",
        ...(body ? { "Content-Type": "application/json" } : {}),
        ...(auth && accessToken
          ? { Authorization: `Bearer ${accessToken}` }
          : {}),
        ...headers,
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
      signal: controller.signal,
    });
  } catch (error) {
    if (error?.name === "AbortError") {
      throw new ApiError(
        "A API demorou para responder. Verifique a conexão e tente novamente.",
        0,
        "TIMEOUT",
      );
    }
    let target = url;
    try {
      target = new URL(url).host;
    } catch {}
    throw new ApiError(
      `Não foi possível conectar à API (${target}). Confirme que o servidor está ligado e que o celular está na mesma rede.`,
      0,
      "NETWORK_ERROR",
    );
  } finally {
    clearTimeout(timeout);
  }

  const contentType = response.headers.get("content-type") || "";
  const payload = contentType.includes("application/json")
    ? await response.json()
    : null;

  if (!response.ok) {
    if (
      response.status === 401 &&
      auth &&
      notifyUnauthorized &&
      retrySession &&
      refreshHandler
    ) {
      try {
        // Concurrent 401s share one refresh; a late old response retries the token already renewed.
        if (accessToken === sentToken) {
          if (!refreshPromise)
            refreshPromise = Promise.resolve()
              .then(() => refreshHandler())
              .finally(() => {
                refreshPromise = null;
              });
          await refreshPromise;
        }
        return request(url, {
          method,
          body,
          headers,
          auth,
          notifyUnauthorized,
          envelope,
          retrySession: false,
        });
      } catch (renewalError) {
        // A transient refresh failure must not erase a valid persisted refresh token.
        if (renewalError?.status !== 401) throw renewalError;
      }
    }
    const error = new ApiError(
      payload?.error?.message ||
        payload?.error ||
        payload?.message ||
        "Não foi possível concluir a solicitação.",
      response.status,
      payload?.error?.code,
    );
    if (response.status === 401 && notifyUnauthorized && unauthorizedHandler)
      unauthorizedHandler(error);
    throw error;
  }

  return envelope ? payload : (payload?.data ?? payload);
}
