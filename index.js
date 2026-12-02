'use strict';

require('dotenv').config();

const fs = require('node:fs');
const path = require('node:path');
const {
  Client,
  Collection,
  GatewayIntentBits,
  Events,
  Partials,
} = require('discord.js');
const store = require('./src/services/store');

if (!process.env.TOKEN) {
  console.error('❌ TOKEN não foi definido no ficheiro .env.');
  process.exit(1);
}

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMembers,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
  ],
  partials: [Partials.Channel, Partials.Message],
});

client.commands = new Collection();

function walk(directory) {
  if (!fs.existsSync(directory)) return [];
  return fs.readdirSync(directory, { withFileTypes: true }).flatMap(entry => {
    const fullPath = path.join(directory, entry.name);
    return entry.isDirectory()
      ? walk(fullPath)
      : (entry.name.endsWith('.js') && !entry.name.endsWith('.test.js') ? [fullPath] : []);
  });
}

const commandsPath = path.join(__dirname, 'src', 'commands');
for (const file of walk(commandsPath)) {
  const command = require(file);
  const commandName = command?.data?.toJSON?.().name;
  if (!commandName || typeof command.execute !== 'function') {
    console.warn(`⚠️ Comando ignorado por formato inválido: ${file}`);
    continue;
  }
  if (client.commands.has(commandName)) {
    throw new Error(`Comando duplicado: ${commandName}`);
  }
  command.category = path.basename(path.dirname(file));
  client.commands.set(commandName, command);
}

const eventsPath = path.join(__dirname, 'src', 'events');
for (const file of walk(eventsPath)) {
  const event = require(file);
  if (!event?.name || typeof event.execute !== 'function') continue;

  const handler = (...args) => {
    Promise.resolve()
      .then(() => event.execute(...args))
      .catch(error => console.error(`[Event:${event.name}] Falha ao processar evento:`, error));
  };
  if (event.once) client.once(event.name, handler);
  else client.on(event.name, handler);
}

client.once(Events.ClientReady, readyClient => {
  const database = store.databaseInfo();
  console.log(`✅ Tico para Discord ligado como ${readyClient.user.tag}`);
  console.log(`📦 ${client.commands.size} comando(s) carregado(s).`);
  console.log(`🌐 Em ${readyClient.guilds.cache.size} servidor(es).`);
  console.log(`🗄️ MongoDB: ${database.databaseName} (ligado)`);
});

client.on(Events.Error, error => console.error('[Discord Client] Erro:', error));
process.on('unhandledRejection', error => console.error('[Process] Promise rejeitada:', error));

let shuttingDown = false;
async function shutdown(signal, exitCode = 0) {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log(`👋 A encerrar o Tico após ${signal}...`);
  client.destroy();
  try {
    await store.close();
  } catch (error) {
    console.error('[Shutdown] Não foi possível fechar o MongoDB correctamente:', error.message);
    exitCode = 1;
  }
  process.exit(exitCode);
}

process.once('SIGINT', () => { void shutdown('SIGINT'); });
process.once('SIGTERM', () => { void shutdown('SIGTERM'); });

process.on('uncaughtException', error => {
  console.error('[Process] Excepção não tratada; a sessão será encerrada:', error);
  void shutdown('uncaughtException', 1);
});

async function start() {
  try {
    const database = await store.connect();
    console.log(`🗄️ MongoDB conectado: ${database.databaseName}`);
    await client.login(process.env.TOKEN);
  } catch (error) {
    console.error('❌ O Tico não foi iniciado:', error.message);
    client.destroy();
    await store.close().catch(() => {});
    process.exitCode = 1;
  }
}

void start();
