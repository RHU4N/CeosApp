import { mathApiUrl } from '../config/env';
import { request } from './apiClient';

async function mathRequestFull(path, data) {
  return request(`${mathApiUrl}${path}`, { method: 'POST', body: data });
}

async function mathRequest(path, data) {
  const payload = await mathRequestFull(path, data);

  if (
    payload
    && typeof payload === 'object'
    && !Array.isArray(payload)
    && Object.prototype.hasOwnProperty.call(payload, 'resultado')
  ) {
    return payload.resultado;
  }

  return payload;
}

export { mathRequestFull };

export const mathService = {
  calculateFunction(tipo, data) {
    const routes = { funcao1: 'linear', funcao2: 'quadratica' };
    return mathRequest(`/funcao/${routes[tipo] || tipo}`, data);
  },
  calculateMatrix(operation, a, b) {
    return mathRequest(`/matriz/${operation}`, { a, b });
  },
  calculateAnalysis(tipo, data) {
    const routes = { permutacao: 'fatorial', arranjoRep: 'arranjorep' };
    return mathRequest(`/analise/${routes[tipo] || tipo}`, data);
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
  calculateStatistics(tipo, data) {
    return mathRequest(`/estatistica/${tipo}`, { valores: data.numeros });
  },
  calculateKinematics(tipo, data) {
    const routes = {
      velocidade: 'velocidade', aceleracao: 'aceleracao', mru: 'mru',
      'mruv-posicao': 'mruv/posicao', 'mruv-velocidade': 'mruv/velocidade',
      torricelli: 'torricelli', 'mcu-velocidade-angular': 'mcu/velocidade-angular',
      'mcu-velocidade-linear': 'mcu/velocidade-linear',
      'lancamento-velocidade': 'lancamento-obliquo/velocidade',
      'lancamento-alcance': 'lancamento-obliquo/alcance',
      'lancamento-altura-maxima': 'lancamento-obliquo/altura-maxima',
      'lancamento-tempo-voo': 'lancamento-obliquo/tempo-voo',
    };
    return mathRequest(`/cinetica/${routes[tipo]}`, data);
  },
  calculateDynamics(tipo, data) {
    return mathRequest(`/dinamica/${tipo}`, data);
  },
  calculateEnergy(tipo, data) {
    return mathRequest(`/energia/${tipo}`, data);
  },
  calculateSolutions(tipo, data) {
    return mathRequest(`/solucoes/${tipo}`, data);
  },
  calculateStoichiometry(action, data) {
    return mathRequestFull(`/estequiometria/${action}`, data);
  },
  calculateThermochemistry(action, data) {
    return mathRequestFull(`/termoquimica/${action}`, data);
  },
  calculateDewPoint(data) {
    return mathRequestFull('/termologia/ponto-de-orvalho', data);
  },
};
