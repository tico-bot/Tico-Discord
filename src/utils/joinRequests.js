'use strict';

const SNOWFLAKE_PATTERN = /^\d{17,20}$/;

function validateJoinRequestId(requestId) {
  if (typeof requestId !== 'string' || !SNOWFLAKE_PATTERN.test(requestId.trim())) {
    throw new TypeError('O ID do pedido deve conter apenas 17 a 20 algarismos.');
  }
  return requestId.trim();
}

async function listPendingJoinRequests(guild, { after, limit = 100 } = {}) {
  if (!guild?.id || typeof guild.client?.rest?.get !== 'function') {
    throw new TypeError('Não foi possível aceder à API do Discord.');
  }

  const safeLimit = Number.isInteger(limit) ? Math.min(100, Math.max(1, limit)) : 100;
  const query = new URLSearchParams({
    status: 'SUBMITTED',
    limit: String(safeLimit),
  });

  if (after) query.set('after', validateJoinRequestId(after));

  const response = await guild.client.rest.get(
    '/guilds/' + guild.id + '/requests',
    { query },
  );

  if (!Array.isArray(response?.guild_join_requests)) {
    if (response?.total === 0) return { total: 0, requests: [] };
    throw new Error('O Discord não devolveu a lista de pedidos no formato esperado.');
  }

  const requests = response.guild_join_requests.filter(request => {
    const requestId = request?.id || request?.join_request_id;
    return typeof requestId === 'string' && SNOWFLAKE_PATTERN.test(requestId);
  });

  return {
    total: Number.isInteger(response.total) && response.total >= 0
      ? response.total
      : requests.length,
    requests,
  };
}

async function reviewJoinRequest(guild, requestId, action, rejectionReason) {
  if (!guild?.id || typeof guild.client?.rest?.patch !== 'function') {
    throw new TypeError('Não foi possível aceder à API do Discord.');
  }
  if (!['APPROVED', 'REJECTED'].includes(action)) {
    throw new TypeError('A acção do pedido é inválida.');
  }

  const id = validateJoinRequestId(requestId);
  const body = { action };

  if (action === 'REJECTED' && typeof rejectionReason === 'string' && rejectionReason.trim()) {
    const reason = rejectionReason.trim();
    if (reason.length > 160) {
      throw new TypeError('O motivo da recusa não pode ultrapassar 160 caracteres.');
    }
    body.rejection_reason = reason;
  }

  return guild.client.rest.patch(
    '/guilds/' + guild.id + '/requests/' + id,
    { body },
  );
}

async function bulkReviewJoinRequests(guild, action) {
  if (!guild?.id || typeof guild.client?.rest?.patch !== 'function') {
    throw new TypeError('Não foi possível aceder à API do Discord.');
  }
  if (!['APPROVED', 'REJECTED'].includes(action)) {
    throw new TypeError('A acção em massa é inválida.');
  }

  return guild.client.rest.patch(
    '/guilds/' + guild.id + '/requests',
    { body: { action } },
  );
}

function getJoinRequestErrorMessage(error) {
  if (error?.status === 403 || error?.code === 50013) {
    return 'O Discord recusou a operação. Confirma se o Tico tem a permissão Expulsar membros (KICK_MEMBERS) e se pode moderar pedidos neste servidor.';
  }
  if (error?.status === 404) {
    return 'Não encontrei esse pedido. Confirma o ID e verifica se ainda está pendente.';
  }
  if (error?.status === 400) {
    return 'O Discord não aceitou este pedido. Confirma se a aprovação manual está configurada no servidor e se o pedido ainda está pendente.';
  }
  return 'Não foi possível consultar ou analisar os pedidos devido a um erro na API do Discord. Tenta novamente mais tarde.';
}

module.exports = {
  validateJoinRequestId,
  listPendingJoinRequests,
  reviewJoinRequest,
  bulkReviewJoinRequests,
  getJoinRequestErrorMessage,
};