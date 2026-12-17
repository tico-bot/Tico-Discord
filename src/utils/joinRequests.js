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

async function listAllPendingJoinRequests(guild, { pageSize = 100, maxPages = 100 } = {}) {
  const requests = [];
  const seenIds = new Set();
  let after;
  let reportedTotal = 0;
  let pagesRead = 0;

  while (pagesRead < maxPages) {
    const page = await listPendingJoinRequests(guild, {
      after,
      limit: pageSize,
    });
    pagesRead += 1;
    if (pagesRead === 1) reportedTotal = page.total;

    for (const request of page.requests) {
      const id = validateJoinRequestId(request.id || request.join_request_id);
      if (seenIds.has(id)) continue;
      seenIds.add(id);
      requests.push(request);
    }

    if (page.requests.length < pageSize) break;

    const last = page.requests.at(-1);
    const nextAfter = validateJoinRequestId(last.id || last.join_request_id);
    if (nextAfter === after || seenIds.size === 0) break;
    after = nextAfter;
  }

  return {
    total: requests.length,
    reportedTotal,
    requests,
    truncated: pagesRead >= maxPages,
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

function isPermissionDenied(error) {
  return error?.status === 403
    || error?.code === 50013
    || error?.code === 50001;
}

async function reviewPendingJoinRequests(guild, requests, action, rejectionReason) {
  if (!Array.isArray(requests)) throw new TypeError('A lista de pedidos é inválida.');
  if (!['APPROVED', 'REJECTED'].includes(action)) {
    throw new TypeError('A acção do pedido é inválida.');
  }

  const result = {
    attempted: 0,
    succeeded: 0,
    failed: [],
    notAttempted: 0,
    stoppedForPermission: false,
  };

  for (let index = 0; index < requests.length; index += 1) {
    const request = requests[index];
    const requestId = validateJoinRequestId(request?.id || request?.join_request_id);
    result.attempted += 1;

    try {
      await reviewJoinRequest(guild, requestId, action, rejectionReason);
      result.succeeded += 1;
    } catch (error) {
      result.failed.push({
        id: requestId,
        status: error?.status || null,
        code: error?.code || null,
        message: error?.message || 'Erro desconhecido',
      });

      // A permission denial normally applies to the whole guild. Stop instead
      // of sending identical forbidden requests for every remaining applicant.
      if (isPermissionDenied(error)) {
        result.stoppedForPermission = true;
        result.notAttempted = requests.length - index - 1;
        break;
      }
    }
  }

  return result;
}

function getJoinRequestErrorMessage(error) {
  if (error?.code === 50013) {
    return 'O Discord recusou a operação por falta de permissões. Confirma se o próprio Tico tem Expulsar membros (KICK_MEMBERS) no servidor.';
  }
  if (error?.code === 50001) {
    return 'O Tico não tem acesso a este servidor ou à funcionalidade de pedidos de entrada.';
  }
  if (error?.status === 403) {
    return 'O Discord recusou a operação (403). Verifica a permissão do Tico e se a aplicação tem acesso à aprovação manual de membros.';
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
  listAllPendingJoinRequests,
  reviewJoinRequest,
  reviewPendingJoinRequests,
  getJoinRequestErrorMessage,
};