'use strict';

const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { MongoClient } = require('mongodb');

const DATA_DIR = path.resolve(process.env.TICO_DISCORD_DATA_DIR || path.join(__dirname, '../../data'));
const LEGACY_DATA_FILE = path.join(DATA_DIR, 'state.json');
const MAX_MOD_LOGS = 200;
const MAX_WARNINGS_PER_MEMBER = 200;
const MAX_ALLOWED_DOMAINS = 100;
const DEFAULT_WELCOME_MESSAGE = 'Bem-vindo(a), {user}, ao servidor **{server}**!';

let client = null;
let db = null;
let collections = null;
let connectionPromise = null;

function isRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function boundedInteger(value, fallback, minimum, maximum) {
  if (!Number.isInteger(value)) return fallback;
  return Math.min(maximum, Math.max(minimum, value));
}

function sanitiseGuildSettings(value) {
  const saved = isRecord(value) ? value : {};
  const flood = isRecord(saved.antiFlood) ? saved.antiFlood : {};
  const welcome = isRecord(saved.welcome) ? saved.welcome : {};
  const rawLocks = isRecord(saved.channelLocks) ? saved.channelLocks : {};
  const channelLocks = Object.fromEntries(
    Object.entries(rawLocks)
      .filter(([channelId, status]) => /^\d{5,25}$/.test(channelId)
        && (status === null || ['allow', 'deny', 'inherit'].includes(status)))
      .slice(-500),
  );

  return {
    antiLink: saved.antiLink === true,
    allowedDomains: (Array.isArray(saved.allowedDomains) ? saved.allowedDomains : [])
      .filter(domain => typeof domain === 'string' && domain.trim().length > 0 && domain.length <= 253)
      .slice(0, MAX_ALLOWED_DOMAINS),
    antiFlood: {
      enabled: flood.enabled === true,
      limit: boundedInteger(flood.limit, 5, 2, 20),
      windowSeconds: boundedInteger(flood.windowSeconds, 10, 2, 60),
    },
    logChannelId: typeof saved.logChannelId === 'string' && saved.logChannelId.trim()
      ? saved.logChannelId.trim()
      : null,
    welcome: {
      channelId: typeof welcome.channelId === 'string' && welcome.channelId.trim()
        ? welcome.channelId.trim()
        : null,
      message: typeof welcome.message === 'string'
        ? welcome.message.slice(0, 1000)
        : DEFAULT_WELCOME_MESSAGE,
    },
    channelLocks,
  };
}

function safeConnectionError(error) {
  return String(error?.message || 'Erro desconhecido')
    .replace(/mongodb(?:\+srv)?:\/\/[^@\s]+@/gi, 'mongodb+srv://[credenciais ocultadas]@')
    .slice(0, 500);
}

function requireDatabase() {
  if (!collections) {
    throw new Error('O MongoDB ainda não está conectado. Verifica MONGODB_URI e reinicia o Tico.');
  }
  return collections;
}

function buildSettingsUpdate(patch) {
  const updates = {};
  const directKeys = ['antiLink', 'allowedDomains', 'logChannelId'];

  for (const key of directKeys) {
    if (Object.hasOwn(patch, key)) updates[key] = patch[key];
  }
  if (Object.hasOwn(patch, 'antiFlood')) {
    if (!isRecord(patch.antiFlood)) throw new TypeError('antiFlood precisa de ser um objecto.');
    for (const [key, value] of Object.entries(patch.antiFlood)) {
      if (['enabled', 'limit', 'windowSeconds'].includes(key)) updates[`antiFlood.${key}`] = value;
    }
  }
  if (Object.hasOwn(patch, 'welcome')) {
    if (!isRecord(patch.welcome)) throw new TypeError('welcome precisa de ser um objecto.');
    for (const [key, value] of Object.entries(patch.welcome)) {
      if (['channelId', 'message'].includes(key)) updates[`welcome.${key}`] = value;
    }
  }
  if (Object.hasOwn(patch, 'channelLocks')) {
    if (!isRecord(patch.channelLocks)) throw new TypeError('channelLocks precisa de ser um objecto.');
    for (const [channelId, status] of Object.entries(patch.channelLocks)) {
      if (!/^\d{5,25}$/.test(channelId)) throw new TypeError('ID de canal inválido em channelLocks.');
      if (status !== null && !['allow', 'deny', 'inherit'].includes(status)) {
        throw new TypeError('Estado de bloqueio inválido.');
      }
      updates[`channelLocks.${channelId}`] = status;
    }
  }
  return updates;
}

function createStoreAdapter(databaseCollections) {
  const { guildSettings, warnings, modLogs } = databaseCollections;
  if (!guildSettings || !warnings || !modLogs) {
    throw new TypeError('As colecções guildSettings, warnings e modLogs são obrigatórias.');
  }

  async function getGuildSettings(guildId) {
    if (typeof guildId !== 'string' || !guildId.trim()) throw new TypeError('guildId é obrigatório.');
    const saved = await guildSettings.findOne({ _id: guildId });
    return sanitiseGuildSettings(saved);
  }

  async function updateGuildSettings(guildId, patch) {
    if (typeof guildId !== 'string' || !guildId.trim() || !isRecord(patch)) {
      throw new TypeError('guildId e patch válido são obrigatórios.');
    }
    const updates = buildSettingsUpdate(patch);
    if (!Object.keys(updates).length) return getGuildSettings(guildId);
    updates.updatedAt = new Date();
    await guildSettings.updateOne(
      { _id: guildId },
      { $set: updates },
      { upsert: true },
    );
    return getGuildSettings(guildId);
  }

  async function addWarning(guildId, userId, record = {}) {
    if (!guildId || !userId || !isRecord(record)) {
      throw new TypeError('guildId, userId e registo válido são obrigatórios.');
    }
    const warning = {
      ...record,
      id: `W-${crypto.randomUUID().slice(0, 8).toUpperCase()}`,
      createdAt: new Date().toISOString(),
    };
    await warnings.updateOne(
      { guildId, userId },
      {
        $setOnInsert: { _id: `${guildId}:${userId}`, guildId, userId },
        $push: { entries: { $each: [warning], $slice: -MAX_WARNINGS_PER_MEMBER } },
      },
      { upsert: true },
    );
    return { ...warning };
  }

  async function getWarnings(guildId, userId) {
    const doc = await warnings.findOne({ guildId, userId });
    return Array.isArray(doc?.entries)
      ? doc.entries.filter(isRecord).map(entry => ({ ...entry }))
      : [];
  }

  async function clearWarnings(guildId, userId) {
    const doc = await warnings.findOne({ guildId, userId });
    await warnings.deleteOne({ guildId, userId });
    return Array.isArray(doc?.entries) ? doc.entries.length : 0;
  }

  async function addModLog(guildId, record = {}) {
    if (!guildId || !isRecord(record)) throw new TypeError('guildId e registo válido são obrigatórios.');
    const entry = { ...record, guildId, createdAt: new Date().toISOString() };
    await modLogs.insertOne(entry);

    const oldEntries = await modLogs.find({ guildId })
      .sort({ createdAt: -1, _id: -1 })
      .skip(MAX_MOD_LOGS)
      .project({ _id: 1 })
      .toArray();
    if (oldEntries.length) {
      await modLogs.deleteMany({ _id: { $in: oldEntries.map(item => item._id) } });
    }
    return { ...entry };
  }

  async function getModLogs(guildId, limit = 20) {
    const safeLimit = Math.min(MAX_MOD_LOGS, Math.max(1, Number.isInteger(limit) ? limit : 20));
    const entries = await modLogs.find({ guildId })
      .sort({ createdAt: -1, _id: -1 })
      .limit(safeLimit)
      .toArray();
    return entries.map(({ _id, ...entry }) => entry);
  }

  return {
    getGuildSettings,
    updateGuildSettings,
    addWarning,
    getWarnings,
    clearWarnings,
    addModLog,
    getModLogs,
  };
}

async function importLegacyJson(databaseCollections) {
  if (!fs.existsSync(LEGACY_DATA_FILE)) return { imported: false, reason: 'no-legacy-file' };

  const migrationCollection = db.collection('migrations');
  const migrationId = 'legacy-json-state-v1';
  if (await migrationCollection.findOne({ _id: migrationId })) {
    return { imported: false, reason: 'already-imported' };
  }

  const raw = JSON.parse(fs.readFileSync(LEGACY_DATA_FILE, 'utf8'));
  if (!isRecord(raw)) throw new Error('O arquivo JSON antigo tem um formato inválido.');

  const guilds = isRecord(raw.guilds) ? raw.guilds : {};
  for (const [guildId, settings] of Object.entries(guilds)) {
    await databaseCollections.guildSettings.updateOne(
      { _id: guildId },
      { $setOnInsert: { ...sanitiseGuildSettings(settings) } },
      { upsert: true },
    );
  }

  const warningGuilds = isRecord(raw.warnings) ? raw.warnings : {};
  for (const [guildId, users] of Object.entries(warningGuilds)) {
    if (!isRecord(users)) continue;
    for (const [userId, entries] of Object.entries(users)) {
      if (!Array.isArray(entries)) continue;
      await databaseCollections.warnings.updateOne(
        { guildId, userId },
        {
          $setOnInsert: {
            _id: `${guildId}:${userId}`,
            guildId,
            userId,
            entries: entries.filter(isRecord).slice(-MAX_WARNINGS_PER_MEMBER),
          },
        },
        { upsert: true },
      );
    }
  }

  const logs = isRecord(raw.modLogs) ? raw.modLogs : {};
  for (const [guildId, entries] of Object.entries(logs)) {
    if (!Array.isArray(entries)) continue;
    for (let index = 0; index < entries.length; index++) {
      const entry = entries[index];
      if (!isRecord(entry)) continue;
      const stableId = crypto.createHash('sha256')
        .update(`${guildId}:${index}:${entry.createdAt || ''}:${entry.title || ''}`)
        .digest('hex');
      await databaseCollections.modLogs.updateOne(
        { _id: `legacy:${stableId}` },
        { $setOnInsert: { ...entry, _id: `legacy:${stableId}`, guildId } },
        { upsert: true },
      );
    }
  }

  await migrationCollection.insertOne({
    _id: migrationId,
    importedAt: new Date(),
    source: LEGACY_DATA_FILE,
  });
  return { imported: true };
}

async function connect() {
  if (collections) return { databaseName: db.databaseName, alreadyConnected: true };
  if (connectionPromise) return connectionPromise;

  connectionPromise = (async () => {
    const uri = process.env.MONGODB_URI?.trim();
    if (!uri) {
      throw new Error('MONGODB_URI não está configurada. Coloca a connection string real no .env.');
    }
    if (/\(senha\)|<password>|<senha>|your[-_ ]?password/i.test(uri)) {
      throw new Error('MONGODB_URI ainda contém um marcador de palavra-passe. Substitui-o pela senha real no .env.');
    }
    if (!uri.startsWith('mongodb://') && !uri.startsWith('mongodb+srv://')) {
      throw new Error('MONGODB_URI precisa começar por mongodb:// ou mongodb+srv://.');
    }

    const candidate = new MongoClient(uri, {
      appName: 'Tico-Discord',
      serverSelectionTimeoutMS: 12_000,
      connectTimeoutMS: 12_000,
      maxPoolSize: 10,
      minPoolSize: 0,
      retryReads: true,
      retryWrites: true,
    });

    try {
      await candidate.connect();
      const candidateDb = candidate.db();
      await candidateDb.command({ ping: 1 });

      const databaseCollections = {
        guildSettings: candidateDb.collection('guild_settings'),
        warnings: candidateDb.collection('warnings'),
        modLogs: candidateDb.collection('mod_logs'),
      };
      await Promise.all([
        databaseCollections.guildSettings.createIndex({ updatedAt: -1 }),
        databaseCollections.warnings.createIndex({ guildId: 1, userId: 1 }, { unique: true }),
        databaseCollections.modLogs.createIndex({ guildId: 1, createdAt: -1 }),
      ]);

      client = candidate;
      db = candidateDb;
      collections = databaseCollections;

      const migration = await importLegacyJson(databaseCollections);
      if (migration.imported) console.log('[MongoDB] Dados JSON antigos importados sem apagar o arquivo original.');
      console.log(`[MongoDB] Ligado à base de dados "${db.databaseName}".`);
      return { databaseName: db.databaseName, alreadyConnected: false, migration };
    } catch (error) {
      await candidate.close().catch(() => {});
      throw new Error(`Não foi possível ligar ao MongoDB Atlas: ${safeConnectionError(error)}`);
    }
  })();

  try {
    return await connectionPromise;
  } finally {
    connectionPromise = null;
  }
}

async function close() {
  const current = client;
  client = null;
  db = null;
  collections = null;
  if (current) await current.close();
}

function databaseInfo() {
  return db ? { databaseName: db.databaseName, connected: true } : { databaseName: null, connected: false };
}

function getAdapter() {
  return createStoreAdapter(requireDatabase());
}

const api = {
  connect,
  close,
  databaseInfo,
  createStoreAdapter,
  sanitiseGuildSettings,
};

for (const method of [
  'getGuildSettings',
  'updateGuildSettings',
  'addWarning',
  'getWarnings',
  'clearWarnings',
  'addModLog',
  'getModLogs',
]) {
  api[method] = (...args) => getAdapter()[method](...args);
}

module.exports = api;
