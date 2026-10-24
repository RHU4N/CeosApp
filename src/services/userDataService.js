import { loginApiUrl } from '../config/env';
import { request } from './apiClient';

function normalizeItem(item) {
  if (!item || typeof item !== 'object') return item;
  const id = item.id || item._id;
  return id === undefined || id === null ? item : { ...item, id: String(id) };
}

function normalizeList(items) {
  return Array.isArray(items) ? items.map(normalizeItem) : [];
}

export const userDataService = {
  async getHistory() { return normalizeList(await request(`${loginApiUrl}/historicos`, { auth: true })); },
  async saveHistory(entry) { return normalizeItem(await request(`${loginApiUrl}/historicos`, { method: 'POST', body: entry, auth: true })); },
  removeHistory(id) { return request(`${loginApiUrl}/historicos/${id}`, { method: 'DELETE', auth: true }); },
  clearHistory() { return request(`${loginApiUrl}/historicos?confirmed=true`, { method: 'DELETE', auth: true }); },
  async getFavorites() { return normalizeList(await request(`${loginApiUrl}/favorites`, { auth: true })); },
  removeFavorite(id) { return request(`${loginApiUrl}/favorites/${id}`, { method: 'DELETE', auth: true }); },
  async getCustomFunctions() { return normalizeList(await request(`${loginApiUrl}/custom-functions`, { auth: true })); },
  removeCustomFunction(id) { return request(`${loginApiUrl}/custom-functions/${id}`, { method: 'DELETE', auth: true }); },
};
