let accessToken = null;
let unauthorizedHandler = null;
let refreshHandler = null;
let refreshPromise = null;
let sessionVersion = 0;

// An explicit login/logout starts a new session. Refresh may update only the
// session that started it, without changing its identity/version.
export function setAccessToken(token, expectedVersion) {
  if (expectedVersion !== undefined && expectedVersion !== sessionVersion)
    return false;
  if (expectedVersion === undefined) {
    sessionVersion++;
    refreshPromise = null;
  }
  accessToken = token;
  return sessionVersion;
}

export function getSessionVersion() {
  return sessionVersion;
}

export function assertSessionVersion(version) {
  if (version !== sessionVersion)
    throw new ApiError("A sessão mudou durante a solicitação.", 0, "SESSION_CHANGED");
}

export function setUnauthorizedHandler(handler) {
  unauthorizedHandler = handler;
}
export function setRefreshHandler(handler) {
  refreshHandler = handler;
}

export class ApiError extends Error {
  // field: campo do formulário com problema, quando a API informa (error.field).
  constructor(message, status, code, field) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    if (field) this.field = field;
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
  const sentVersion = sessionVersion;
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
    if (auth) assertSessionVersion(sentVersion);
    if (error?.name === "AbortError") {
      throw new ApiError(
        "A API demorou para responder. Verifique a conexão e tente novamente.",
        0,
        "TIMEOUT",
      );
    }
    // Em desenvolvimento, o detalhe do destino ajuda a diagnosticar; para o usuário, não.
    let target = url;
    try {
      target = new URL(url).host;
    } catch {}
    const dev = typeof __DEV__ !== "undefined" && __DEV__;
    throw new ApiError(
      dev
        ? `Não foi possível conectar à API (${target}). Confirme que o servidor está ligado e que o celular está na mesma rede.`
        : "Sem conexão com o CEOS. Verifique sua internet e tente novamente.",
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
  if (auth) assertSessionVersion(sentVersion);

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
          if (!refreshPromise) {
            const handler = refreshHandler;
            const pending = Promise.resolve()
              .then(() => {
                assertSessionVersion(sentVersion);
                return handler({ sessionVersion: sentVersion });
              })
              .finally(() => {
                if (refreshPromise === pending) refreshPromise = null;
              });
            refreshPromise = pending;
          }
          await refreshPromise;
        }
        assertSessionVersion(sentVersion);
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
        assertSessionVersion(sentVersion);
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
      payload?.error?.field,
    );
    if (response.status === 401 && notifyUnauthorized && unauthorizedHandler)
      unauthorizedHandler(error);
    throw error;
  }

  return envelope ? payload : (payload?.data ?? payload);
}
