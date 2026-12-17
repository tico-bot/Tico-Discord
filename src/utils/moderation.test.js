'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { ChannelType } = require('discord.js');

const store = require('../services/store');
const { buildAuditReason, logModeration, replyEphemeral } = require('./moderation');

const originalStoreMethods = {};
const storedLogs = [];
const guildSettings = new Map();

test.beforeEach(() => {
  storedLogs.length = 0;
  guildSettings.clear();
  for (const name of ['addModLog', 'getGuildSettings']) originalStoreMethods[name] = store[name];

  store.addModLog = async (guildId, record) => {
    const entry = { ...record, guildId, createdAt: new Date().toISOString() };
    storedLogs.push(entry);
    return entry;
  };
  store.getGuildSettings = async guildId => ({
    logChannelId: guildSettings.get(guildId) || null,
  });
});

test.afterEach(() => {
  for (const [name, method] of Object.entries(originalStoreMethods)) store[name] = method;
});

test('normaliza quebras de linha no motivo sem remover letras', () => {
  const result = buildAuditReason('linha 1\r\nlinha 2', { tag: 'Moderador#0001' });
  assert.equal(result, 'linha 1 linha 2 | Moderador: Moderador#0001');
});

test('registo normal é guardado no MongoDB mesmo sem canal de logs', async () => {
  const guild = {
    id: 'guild-local-only',
    client: { user: { id: 'bot-id' } },
    channels: { fetch: async () => null },
    members: { me: null, fetch: async () => null },
  };

  await logModeration(guild, { title: 'Acção local' });
  assert.equal(storedLogs.length, 1);
  assert.equal(storedLogs[0].title, 'Acção local');
});

test('denúncia com entrega obrigatória não confirma quando falta canal de logs', async () => {
  const guild = {
    id: 'guild-report-no-channel',
    client: { user: { id: 'bot-id' } },
    channels: { fetch: async () => null },
    members: { me: null, fetch: async () => null },
  };

  await assert.rejects(
    logModeration(guild, { title: 'Denúncia', reason: 'Teste' }, { requireDelivery: true }),
    /canal de registos/,
  );
  assert.equal(storedLogs.length, 1);
});

test('denúncias entregues não permitem que menções do conteúdo façam ping', async () => {
  const sent = [];
  const channel = {
    type: ChannelType.GuildText,
    permissionsFor: () => ({ has: () => true }),
    send: async payload => { sent.push(payload); },
  };
  const guild = {
    id: 'guild-report-delivery',
    client: { user: { id: 'bot-id' } },
    channels: { fetch: async () => channel },
    members: { me: {} },
  };
  guildSettings.set(guild.id, 'channel-id');

  await logModeration(guild, {
    title: 'Denúncia',
    description: 'Texto com @everyone',
    reason: 'Motivo com @here',
  }, { requireDelivery: true });

  assert.equal(sent.length, 1);
  assert.deepEqual(sent[0].allowedMentions, { parse: [] });
});

test('respostas privadas silenciam menções de texto fornecido por utilizadores', async () => {
  let payload;
  await replyEphemeral({ reply: async value => { payload = value; } }, 'Texto @everyone');
  assert.deepEqual(payload.allowedMentions, { parse: [] });
});


test('respostas adiadas são concluídas editando a resposta original', async () => {
  let editedPayload;
  const interaction = {
    deferred: true,
    editReply: async payload => { editedPayload = payload; },
    followUp: async () => assert.fail('Não deveria enviar uma segunda mensagem.'),
  };

  await replyEphemeral(interaction, 'Operação concluída.');
  assert.equal(editedPayload.content, 'Operação concluída.');
  assert.deepEqual(editedPayload.allowedMentions, { parse: [] });
});