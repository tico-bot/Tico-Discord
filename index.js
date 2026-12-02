'use strict';

require('dotenv').config();

const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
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

// O Render Web Service exige uma porta HTTP, mesmo quando o processo principal
// trabalha através do Gateway WebSocket do Discord.
const healthServer = http.createServer((request, response) => {
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    response.writeHead(405, { Allow: 'GET, HEAD' });
    response.end();
    return;
  }

  if (request.url === '/healthz') {
    const databaseConnected = store.databaseInfo().connected;
    const discordReady = client.isReady();
    const healthy = databaseConnected && discordReady;
    response.writeHead(healthy ? 200 : 503, { 'Content-Type': 'application/json; charset=utf-8' });
    response.end(JSON.stringify({
      status: healthy ? 'ok' : 'starting',
      discord: discordReady ? 'connected' : 'disconnected',
      mongodb: databaseConnected ? 'connected' : 'disconnected',
    }));
    return;
  }

  response.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
  response.end('Tico-Discord is running.');
});

const port = Number.parseInt(process.env.PORT || '10000', 10);
healthServer.on('error', error => {
  console.error('[HTTP] Não foi possível abrir a porta do Render:', error.message);
  process.exitCode = 1;
  client.destroy();
  void store.close().finally(() => process.exit(1));
});
healthServer.listen(port, '0.0.0.0', () => {
  console.log(`[HTTP] Endpoint de saúde disponível na porta ${port}.`);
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
    await new Promise(resolve => healthServer.close(resolve));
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
    await new Promise(resolve => healthServer.close(resolve)).catch(() => {});
    await store.close().catch(() => {});
    process.exitCode = 1;
  }
}

void start();
