'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const {
  validateJoinRequestId,
  listPendingJoinRequests,
  listAllPendingJoinRequests,
  reviewJoinRequest,
  reviewPendingJoinRequests,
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

test('envia a acção de aprovação ao endpoint individual correcto', async () => {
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
  assert.match(getJoinRequestErrorMessage({ status: 403, code: 50013 }), /KICK_MEMBERS/);
  assert.match(getJoinRequestErrorMessage({ status: 404 }), /ID/);
});

test('percorre todas as páginas de pedidos pendentes', async () => {
  const calls = [];
  const guild = {
    id: '987654321098765432',
    client: {
      rest: {
        async get(route, options) {
          calls.push({ route, query: options.query });
          if (!options.query.has('after')) {
            return {
              total: 3,
              guild_join_requests: [
                { id: '11111111111111111' },
                { id: '22222222222222222' },
              ],
            };
          }
          return {
            total: 1,
            guild_join_requests: [
              { id: '33333333333333333' },
            ],
          };
        },
      },
    },
  };

  const result = await listAllPendingJoinRequests(guild, { pageSize: 2 });
  assert.equal(result.total, 3);
  assert.equal(result.requests.length, 3);
  assert.equal(calls.length, 2);
  assert.equal(calls[1].query.get('after'), '22222222222222222');
});

test('processa cada pedido através do endpoint individual compatível com bots', async () => {
  const routes = [];
  const guild = {
    id: '987654321098765432',
    client: {
      rest: {
        async patch(route, options) {
          routes.push({ route, options });
          return null;
        },
      },
    },
  };
  const requests = [
    { id: '11111111111111111' },
    { id: '22222222222222222' },
    { id: '33333333333333333' },
  ];

  const result = await reviewPendingJoinRequests(guild, requests, 'APPROVED');
  assert.equal(result.succeeded, 3);
  assert.equal(result.failed.length, 0);
  assert.equal(routes.length, 3);
  assert.deepEqual(routes.map(item => item.route), requests.map(request =>
    '/guilds/987654321098765432/requests/' + request.id
  ));
  assert.ok(routes.every(item => item.options.body.action === 'APPROVED'));
});

test('interrompe novas tentativas quando o Discord devolve falta de permissões', async () => {
  let calls = 0;
  const guild = {
    id: '987654321098765432',
    client: {
      rest: {
        async patch() {
          calls += 1;
          const error = new Error('Missing Permissions');
          error.status = 403;
          error.code = 50013;
          throw error;
        },
      },
    },
  };
  const requests = [
    { id: '11111111111111111' },
    { id: '22222222222222222' },
    { id: '33333333333333333' },
  ];

  const result = await reviewPendingJoinRequests(guild, requests, 'REJECTED');
  assert.equal(calls, 1);
  assert.equal(result.succeeded, 0);
  assert.equal(result.failed.length, 1);
  assert.equal(result.notAttempted, 2);
  assert.equal(result.stoppedForPermission, true);
});