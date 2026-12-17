'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const {
  validateJoinRequestId,
  listPendingJoinRequests,
  reviewJoinRequest,
  bulkReviewJoinRequests,
  getJoinRequestErrorMessage,
} = require('./joinRequests');
const { buildPages } = require('../commands/moderation/pedidos');

test('valida o ID de um pedido de entrada', () => {
  assert.equal(validateJoinRequestId('12345678901234567'), '12345678901234567');
  assert.throws(() => validateJoinRequestId('abc'), /17 a 20 algarismos/);
  assert.throws(() => validateJoinRequestId('123'), /17 a 20 algarismos/);
});

test('lista apenas pedidos submetidos e permite paginação por ID', async () => {
  let captured;
  const guild = {
    id: '987654321098765432',
    client: {
      rest: {
        async get(route, options) {
          captured = { route, query: options.query };
          return {
            total: 1,
            guild_join_requests: [{
              id: '12345678901234567',
              user_id: '11111111111111111',
              application_status: 'SUBMITTED',
            }],
          };
        },
      },
    },
  };

  const result = await listPendingJoinRequests(guild, {
    after: '22222222222222222',
  });

  assert.equal(captured.route, '/guilds/987654321098765432/requests');
  assert.equal(captured.query.get('status'), 'SUBMITTED');
  assert.equal(captured.query.get('limit'), '100');
  assert.equal(captured.query.get('after'), '22222222222222222');
  assert.equal(result.total, 1);
  assert.equal(result.requests[0].id, '12345678901234567');
});

test('devolve lista vazia quando não há pedidos pendentes', async () => {
  const guild = {
    id: '987654321098765432',
    client: {
      rest: {
        get: async () => ({ total: 0, guild_join_requests: [] }),
      },
    },
  };

  const result = await listPendingJoinRequests(guild);
  assert.deepEqual(result, { total: 0, requests: [] });
});

test('descarta entradas sem identificador de pedido válido', async () => {
  const guild = {
    id: '987654321098765432',
    client: {
      rest: {
        get: async () => ({
          total: 2,
          guild_join_requests: [
            { id: '12345678901234567' },
            { id: 'invalid' },
          ],
        }),
      },
    },
  };

  const result = await listPendingJoinRequests(guild);
  assert.equal(result.requests.length, 1);
});

test('formata os IDs dos pedidos e os nomes dos candidatos', () => {
  const pages = buildPages([
    {
      id: '12345678901234567',
      user: { username: 'candidato' },
    },
  ], 1);

  assert.equal(pages.length, 1);
  assert.match(pages[0], /12345678901234567/);
  assert.match(pages[0], /candidato/);
});

test('divide listas longas em mensagens dentro do limite', () => {
  const requests = Array.from({ length: 100 }, (_, index) => ({
    id: String(10000000000000000n + BigInt(index)),
    user: { username: 'candidato-' + index + '-' + 'x'.repeat(40) },
  }));
  const pages = buildPages(requests, 100);

  assert.ok(pages.length > 1);
  assert.ok(pages.every(page => page.length <= 2000));
  assert.ok(pages[0].includes(requests[0].id));
  assert.ok(pages.some(page => page.includes(requests.at(-1).id)));
});

test('envia a acção de aprovação ao endpoint correcto', async () => {
  let captured;
  const guild = {
    id: '987654321098765432',
    client: {
      rest: {
        async patch(route, options) {
          captured = { route, options };
          return { application_status: 'APPROVED' };
        },
      },
    },
  };

  const result = await reviewJoinRequest(guild, '12345678901234567', 'APPROVED');
  assert.equal(result.application_status, 'APPROVED');
  assert.equal(captured.route, '/guilds/987654321098765432/requests/12345678901234567');
  assert.deepEqual(captured.options.body, { action: 'APPROVED' });
});

test('envia a acção de recusa e o motivo opcional', async () => {
  let captured;
  const guild = {
    id: '987654321098765432',
    client: {
      rest: {
        async patch(route, options) {
          captured = { route, options };
          return { application_status: 'REJECTED' };
        },
      },
    },
  };

  await reviewJoinRequest(guild, '12345678901234567', 'REJECTED', 'Pedido incompleto');
  assert.deepEqual(captured.options.body, {
    action: 'REJECTED',
    rejection_reason: 'Pedido incompleto',
  });
});

test('não permite motivos de recusa superiores a 160 caracteres', async () => {
  const guild = { id: '987654321098765432', client: { rest: { patch: async () => ({}) } } };
  await assert.rejects(
    reviewJoinRequest(guild, '12345678901234567', 'REJECTED', 'a'.repeat(161)),
    /160 caracteres/,
  );
});

test('explica erros de permissão e pedidos inexistentes', () => {
  assert.match(getJoinRequestErrorMessage({ status: 403 }), /KICK_MEMBERS/);
  assert.match(getJoinRequestErrorMessage({ status: 404 }), /ID/);
});

test('envia a aprovação em massa ao endpoint de pedidos do servidor', async () => {
  let captured;
  const guild = {
    id: '987654321098765432',
    client: {
      rest: {
        async patch(route, options) {
          captured = { route, options };
          return null;
        },
      },
    },
  };

  await bulkReviewJoinRequests(guild, 'APPROVED');
  assert.equal(captured.route, '/guilds/987654321098765432/requests');
  assert.deepEqual(captured.options.body, { action: 'APPROVED' });
});

test('envia a recusa em massa ao endpoint de pedidos do servidor', async () => {
  let captured;
  const guild = {
    id: '987654321098765432',
    client: {
      rest: {
        async patch(route, options) {
          captured = { route, options };
          return null;
        },
      },
    },
  };

  await bulkReviewJoinRequests(guild, 'REJECTED');
  assert.deepEqual(captured.options.body, { action: 'REJECTED' });
});

test('não permite acções em massa inválidas', async () => {
  const guild = { id: '987654321098765432', client: { rest: { patch: async () => null } } };
  await assert.rejects(
    bulkReviewJoinRequests(guild, 'DELETE'),
    /massa/,
  );
});