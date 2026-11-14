import { loginApiUrl } from "../config/env";
import { request } from "./apiClient";
const query = (params = {}) =>
  new URLSearchParams(
    Object.fromEntries(
      Object.entries(params).filter(([, v]) => v !== "" && v !== undefined),
    ),
  ).toString();
export const iotService = {
  measurements: (params) =>
    request(`${loginApiUrl}/iot/measurements?${query(params)}`, {
      auth: true,
      envelope: true,
    }),
  get: (path, params) =>
    request(`${loginApiUrl}${path}?${query(params)}`, { auth: true }),
  post: (path, body = {}, key) =>
    request(`${loginApiUrl}${path}`, {
      auth: true,
      method: "POST",
      body,
      headers: key ? { "Idempotency-Key": key } : {},
    }),
  patch: (path, body = {}) =>
    request(`${loginApiUrl}${path}`, { auth: true, method: "PATCH", body }),
};
