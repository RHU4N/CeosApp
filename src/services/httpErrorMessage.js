// Mensagem para o usuário a partir de uma resposta HTTP com erro (mesma regra da Web): usa a
// mensagem da API quando existe e, sem ela, uma frase clara pelo status.

const BY_STATUS = {
  400: 'Verifique os dados informados.',
  401: 'Sua sessão expirou. Entre novamente.',
  403: 'Você não tem permissão para esta ação.',
  404: 'Não encontramos o que você procurou.',
  409: 'Esta ação conflita com o estado atual. Atualize e tente novamente.',
  413: 'Os dados enviados são grandes demais.',
  429: 'Muitas tentativas seguidas. Aguarde um instante e tente novamente.',
};

export const UNAVAILABLE_MESSAGE = 'O serviço está indisponível no momento. Tente novamente em instantes.';

export function apiMessage(payload) {
  const error = payload?.error;
  if (typeof error === 'string' && error.trim()) return error;
  if (typeof error?.message === 'string' && error.message.trim()) return error.message;
  if (typeof payload?.message === 'string' && payload.message.trim() && payload.success === false) return payload.message;
  return null;
}

export function httpErrorMessage(status, payload) {
  const fromApi = apiMessage(payload);
  if (fromApi) return fromApi;
  if (status >= 500) return UNAVAILABLE_MESSAGE;
  return BY_STATUS[status] || 'Não foi possível concluir a solicitação.';
}
