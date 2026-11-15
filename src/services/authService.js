import { loginApiUrl } from "../config/env";
import { request } from "./apiClient";

const mobileHeaders = { "X-CEOS-Client": "mobile" };

export const authService = {
  login(email, senha) {
    return request(`${loginApiUrl}/auth/login`, {
      method: "POST",
      body: { email, senha },
      headers: mobileHeaders,
    });
  },
  refresh(refreshToken) {
    return request(`${loginApiUrl}/auth/refresh`, {
      method: "POST",
      body: { refreshToken },
      headers: mobileHeaders,
      notifyUnauthorized: false,
    });
  },
  getMe() {
    return request(`${loginApiUrl}/auth/me`, {
      auth: true,
      headers: mobileHeaders,
      notifyUnauthorized: false,
    });
  },
  logout() {
    return request(`${loginApiUrl}/auth/logout`, {
      method: "POST",
      auth: true,
      headers: mobileHeaders,
      retrySession: false,
      notifyUnauthorized: false,
    });
  },
  register(data) {
    return request(`${loginApiUrl}/users`, {
      method: "POST",
      body: data,
      headers: mobileHeaders,
    });
  },
  updateUser(id, data) {
    return request(`${loginApiUrl}/users/${id}`, {
      method: "PATCH",
      body: data,
      auth: true,
      headers: mobileHeaders,
    });
  },
};
