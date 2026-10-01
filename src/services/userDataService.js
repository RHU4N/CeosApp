import { loginApiUrl } from '../config/env';
import { request } from './apiClient';

export const userDataService = {
  getHistory() { return request(`${loginApiUrl}/historicos`, { auth: true }); },
  saveHistory(entry) { return request(`${loginApiUrl}/historicos`, { method: 'POST', body: entry, auth: true }); },
  removeHistory(id) { return request(`${loginApiUrl}/historicos/${id}`, { method: 'DELETE', auth: true }); },
  clearHistory() { return request(`${loginApiUrl}/historicos?confirmed=true`, { method: 'DELETE', auth: true }); },
  getFavorites() { return request(`${loginApiUrl}/favorites`, { auth: true }); },
  removeFavorite(id) { return request(`${loginApiUrl}/favorites/${id}`, { method: 'DELETE', auth: true }); },
  getCustomFunctions() { return request(`${loginApiUrl}/custom-functions`, { auth: true }); },
  removeCustomFunction(id) { return request(`${loginApiUrl}/custom-functions/${id}`, { method: 'DELETE', auth: true }); },
};
