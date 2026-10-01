import { mathApiUrl } from '../config/env';
import { request } from './apiClient';

const mathRequest = (path, data) => request(`${mathApiUrl}${path}`, { method: 'POST', body: data });

export const mathService = {
  calculateFunction(tipo, data) {
    return mathRequest(`/funcao/${tipo}`, data);
  },
  calculateAnalysis(tipo, data) {
    const route = tipo === 'permutacao' ? 'fatorial' : tipo === 'arranjoRep' ? 'arranjorep' : tipo;
    return mathRequest(`/analise/${route}`, data);
  },
  calculateFinancial(tipo, data) {
    const routes = {
      variacao: 'variacao',
      'variacao-percentual': 'variacao-percentual',
      'juros-simples': 'juros/simples',
      'juros-compostos': 'juros/compostos',
    };
    return mathRequest(`/financeiro/${routes[tipo]}`, data);
  },
};
