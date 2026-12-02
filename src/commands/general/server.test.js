'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const command = require('./server');

test('/server funciona mesmo quando o servidor não tem ícone', async () => {
  let response;
  const guild = {
    name: 'Servidor de teste',
    iconURL: () => null,
    fetchOwner: async () => null,
    memberCount: 3,
    channels: { cache: new Map([['one', {}], ['two', {}]]) },
    createdTimestamp: 1_700_000_000_000,
    id: '12345678901234567',
  };

  await command.execute({
    guild,
    reply: async payload => { response = payload; },
  });

  assert.ok(response);
  assert.equal(response.embeds.length, 1);
  assert.equal(response.embeds[0].data.thumbnail, undefined);
});
