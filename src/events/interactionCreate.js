'use strict';

const { MessageFlags } = require('discord.js');

module.exports = {
  name: 'interactionCreate',
  async execute(interaction) {
    if (!interaction.isChatInputCommand()) return;

    if (!interaction.inGuild()) {
      await interaction.reply({
        content: '🐾 Os comandos do Tico só podem ser utilizados dentro de um servidor.',
        flags: MessageFlags.Ephemeral,
        allowedMentions: { parse: [] },
      }).catch(() => {});
      return;
    }

    const command = interaction.client.commands.get(interaction.commandName);
    if (!command) {
      await interaction.reply({
        content: 'Este comando não está disponível.',
        flags: MessageFlags.Ephemeral,
        allowedMentions: { parse: [] },
      }).catch(() => {});
      return;
    }

    try {
      await command.execute(interaction);
    } catch (error) {
      console.error('[Command:' + interaction.commandName + '] Falha:', error);
      const content = String(error?.message || 'Ocorreu um erro ao executar este comando.')
        .replace(/@everyone|@here/g, match => '@​' + match.slice(1))
        .slice(0, 1900);
      const payload = { content: '❌ ' + content, allowedMentions: { parse: [] } };

      if (interaction.deferred) {
        await interaction.editReply(payload).catch(() => {});
      } else if (interaction.replied) {
        await interaction.followUp({ ...payload, flags: MessageFlags.Ephemeral }).catch(() => {});
      } else {
        await interaction.reply({ ...payload, flags: MessageFlags.Ephemeral }).catch(() => {});
      }
    }
  },
};