'use strict';
const { SlashCommandBuilder } = require('discord.js');
module.exports = {
  data: new SlashCommandBuilder().setName('ping').setDescription('Verifica a latência do Tico.'),
  async execute(interaction) {
    await interaction.reply(`🏓 Pong! API: ${Math.round(interaction.client.ws.ping)} ms.`);
  },
};
