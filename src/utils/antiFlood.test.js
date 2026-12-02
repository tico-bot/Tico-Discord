'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { recordMessage, cleanupTrackers } = require('./antiFlood');

test('permite exactamente o limite configurado e actua na mensagem seguinte', () => {
  const recent = new Map();
  for (let index = 1; index <= 5; index++) {
    const result = recordMessage(recent, 'guild:user', index * 1000, 10_000, 5);
    assert.equal(result.triggered, false);
    assert.equal(result.count, index);
  }

  const excess = recordMessage(recent, 'guild:user', 6000, 10_000, 5);
  assert.deepEqual(excess, { triggered: true, count: 6 });
  assert.equal(recent.has('guild:user'), false);
});

test('mantém o histórico independente por membro e elimina mensagens fora da janela', () => {
  const recent = new Map();
  recordMessage(recent, 'guild:user-a', 1000, 5000, 2);
  recordMessage(recent, 'guild:user-b', 1000, 5000, 2);
  const result = recordMessage(recent, 'guild:user-a', 7000, 5000, 2);

  assert.deepEqual(result, { triggered: false, count: 1 });
  assert.equal(recent.get('guild:user-b').length, 1);
});

test('limpa históricos inactivos e cooldowns expirados', () => {
  const recent = new Map([['old', [1000]], ['active', [9500]]]);
  const cooldowns = new Map([['expired', 9000], ['active', 11000]]);
  cleanupTrackers(recent, cooldowns, 10_000, 5000);

  assert.equal(recent.has('old'), false);
  assert.equal(recent.has('active'), true);
  assert.equal(cooldowns.has('expired'), false);
  assert.equal(cooldowns.has('active'), true);
});
