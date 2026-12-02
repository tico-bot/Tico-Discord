'use strict';

require('dotenv').config();

const fs = require('node:fs');
const path = require('node:path');
const { REST, Routes } = require('discord.js');

if (!process.env.TOKEN || !process.env.CLIENT_ID) {
  console.error('❌ Defina TOKEN e CLIENT_ID no ficheiro .env.');
  process.exit(1);
}

function walk(directory) {
  if (!fs.existsSync(directory)) return [];
  return fs.readdirSync(directory, { withFileTypes: true }).flatMap(entry => {
    const fullPath = path.join(directory, entry.name);
    return entry.isDirectory() ? walk(fullPath) : (entry.name.endsWith('.js') && !entry.name.endsWith('.test.js') ? [fullPath] : []);
  });
}

const commandsPath = path.join(__dirname, 'src', 'commands');
const commands = walk(commandsPath).map(file => {
  const command = require(file);
  if (!command?.data?.toJSON) throw new Error(`Comando sem definição SlashCommandBuilder: ${file}`);
  return command.data.toJSON();
});

const names = commands.map(command => command.name);
if (new Set(names).size !== names.length) throw new Error('Existem nomes de comandos duplicados.');

const rest = new REST({ version: '10' }).setToken(process.env.TOKEN);

(async () => {
  try {
    console.log(`🔄 A registar ${commands.length} comando(s)...`);
    const route = process.env.GUILD_ID
      ? Routes.applicationGuildCommands(process.env.CLIENT_ID, process.env.GUILD_ID)
      : Routes.applicationCommands(process.env.CLIENT_ID);
    await rest.put(route, { body: commands });
    console.log(`✅ ${commands.length} comando(s) registados com sucesso.`);
    if (process.env.GUILD_ID) console.log('📍 Registo limitado ao servidor definido em GUILD_ID.');
  } catch (error) {
    console.error('❌ Falha ao registar comandos:', error);
    process.exitCode = 1;
  }
})();
