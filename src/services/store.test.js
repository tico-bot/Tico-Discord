'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const mongoStore = require('./store');
const { createStoreAdapter, sanitiseGuildSettings } = mongoStore;

function clone(value) {
  return value === undefined ? undefined : structuredClone(value);
}

function setPath(target, dottedPath, value) {
  const parts = dottedPath.split('.');
  let cursor = target;
  for (const part of parts.slice(0, -1)) {
    cursor[part] ??= {};
    cursor = cursor[part];
  }
  cursor[parts.at(-1)] = clone(value);
}

function makeCollections() {
  const guildDocs = new Map();
  const warningDocs = new Map();
  const logDocs = [];
  let nextLogId = 1;

  const guildSettings = {
    async findOne({ _id }) {
      return clone(guildDocs.get(_id) || null);
    },
    async updateOne({ _id }, update) {
      const doc = guildDocs.get(_id) || { _id };
      for (const [key, value] of Object.entries(update.$set || {})) setPath(doc, key, value);
      guildDocs.set(_id, doc);
      return { acknowledged: true };
    },
  };

  const warnings = {
    async findOne({ guildId, userId }) {
      return clone(warningDocs.get(`${guildId}:${userId}`) || null);
    },
    async updateOne({ guildId, userId }, update) {
      const key = `${guildId}:${userId}`;
      const doc = warningDocs.get(key) || clone(update.$setOnInsert || { guildId, userId });
      const push = update.$push?.entries;
      if (push) {
        const entries = [...(doc.entries || []), ...(push.$each || [])];
        doc.entries = push.$slice < 0 ? entries.slice(push.$slice) : entries.slice(0, push.$slice);
      }
      warningDocs.set(key, doc);
      return { acknowledged: true };
    },
    async deleteOne({ guildId, userId }) {
      const key = `${guildId}:${userId}`;
      const existed = warningDocs.delete(key);
      return { deletedCount: existed ? 1 : 0 };
    },
  };

  const modLogs = {
    async insertOne(entry) {
      logDocs.push({ ...clone(entry), _id: nextLogId++ });
      return { acknowledged: true };
    },
    find({ guildId }) {
      let skipCount = 0;
      let limitCount = Infinity;
      let sortSpec = {};
      let projection = null;
      const cursor = {
        sort(value) { sortSpec = value; return cursor; },
        skip(value) { skipCount = value; return cursor; },
        limit(value) { limitCount = value; return cursor; },
        project(value) { projection = value; return cursor; },
        async toArray() {
          let results = logDocs.filter(entry => entry.guildId === guildId).map(clone);
          const keys = Object.entries(sortSpec);
          results.sort((left, right) => {
            for (const [key, direction] of keys) {
              const a = left[key] instanceof Date ? left[key].getTime() : left[key];
              const b = right[key] instanceof Date ? right[key].getTime() : right[key];
              if (a === b) continue;
              return (a > b ? 1 : -1) * direction;
            }
            return 0;
          });
          results = results.slice(skipCount, skipCount + limitCount);
          if (projection) results = results.map(entry => ({ _id: entry._id }));
          return results;
        },
      };
      return cursor;
    },
    async deleteMany({ _id }) {
      const remove = new Set(_id.$in);
      const before = logDocs.length;
      for (let index = logDocs.length - 1; index >= 0; index--) {
        if (remove.has(logDocs[index]._id)) logDocs.splice(index, 1);
      }
      return { deletedCount: before - logDocs.length };
    },
  };

  return { guildSettings, warnings, modLogs };
}

test('settings são separadas por servidor e actualizações parciais preservam campos', async () => {
  const store = createStoreAdapter(makeCollections());
  await store.updateGuildSettings('guild-a', {
    antiLink: true,
    allowedDomains: ['example.com'],
    antiFlood: { enabled: true, limit: 4, windowSeconds: 12 },
    welcome: { channelId: '12345678901234567', message: 'Olá {user}' },
  });
  await store.updateGuildSettings('guild-a', { antiFlood: { limit: 7 } });

  const settingsA = await store.getGuildSettings('guild-a');
  const settingsB = await store.getGuildSettings('guild-b');
  assert.equal(settingsA.antiLink, true);
  assert.deepEqual(settingsA.allowedDomains, ['example.com']);
  assert.deepEqual(settingsA.antiFlood, { enabled: true, limit: 7, windowSeconds: 12 });
  assert.equal(settingsA.welcome.message, 'Olá {user}');
  assert.equal(settingsB.antiLink, false);
  assert.deepEqual(settingsB.allowedDomains, []);
});

test('advertências são persistentes por membro e limitadas às últimas 200', async () => {
  const store = createStoreAdapter(makeCollections());
  for (let index = 0; index < 205; index++) {
    await store.addWarning('guild-a', 'user-a', { reason: `Motivo ${index}` });
  }

  const warnings = await store.getWarnings('guild-a', 'user-a');
  assert.equal(warnings.length, 200);
  assert.equal(warnings[0].reason, 'Motivo 5');
  assert.equal(warnings.at(-1).reason, 'Motivo 204');
  assert.equal((await store.getWarnings('guild-b', 'user-a')).length, 0);
  assert.equal(await store.clearWarnings('guild-a', 'user-a'), 200);
  assert.deepEqual(await store.getWarnings('guild-a', 'user-a'), []);
});

test('registos guardam apenas os 200 mais recentes por servidor', async () => {
  const store = createStoreAdapter(makeCollections());
  for (let index = 0; index < 205; index++) {
    await store.addModLog('guild-a', { title: `Acção ${index}` });
  }

  const logs = await store.getModLogs('guild-a', 500);
  assert.equal(logs.length, 200);
  assert.equal(logs[0].title, 'Acção 204');
  assert.equal(logs.at(-1).title, 'Acção 5');
  assert.equal((await store.getModLogs('guild-b')).length, 0);
});

test('não inicia uma ligação com URI ausente ou marcador de senha', async () => {
  const previous = process.env.MONGODB_URI;
  try {
    delete process.env.MONGODB_URI;
    await assert.rejects(mongoStore.connect(), /MONGODB_URI não está configurada/);

    process.env.MONGODB_URI = 'mongodb+srv://user:(Senha)@cluster.example.net/db';
    await assert.rejects(mongoStore.connect(), /marcador de palavra-passe/);

    assert.deepEqual(mongoStore.databaseInfo(), { databaseName: null, connected: false });
  } finally {
    if (previous === undefined) delete process.env.MONGODB_URI;
    else process.env.MONGODB_URI = previous;
  }
});

test('normaliza configurações inválidas antes de as devolver', () => {
  const settings = sanitiseGuildSettings({
    antiLink: 'true',
    allowedDomains: ['example.com', null, 'x'.repeat(254)],
    antiFlood: { enabled: 'true', limit: 999, windowSeconds: -10 },
    welcome: { channelId: 12345, message: 'x'.repeat(1200) },
    channelLocks: { invalid: 'deny', '12345678901234567': 'inherit', '12345678901234568': null },
  });

  assert.equal(settings.antiLink, false);
  assert.deepEqual(settings.allowedDomains, ['example.com']);
  assert.equal(settings.antiFlood.enabled, false);
  assert.equal(settings.antiFlood.limit, 20);
  assert.equal(settings.antiFlood.windowSeconds, 2);
  assert.equal(settings.welcome.channelId, null);
  assert.equal(settings.welcome.message.length, 1000);
  assert.deepEqual(settings.channelLocks, {
    '12345678901234567': 'inherit',
    '12345678901234568': null,
  });
});
