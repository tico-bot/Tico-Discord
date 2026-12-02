'use strict';

module.exports = {
  name: 'interactionCreate',
  async execute(interaction) {
    if (!interaction.isChatInputCommand()) return;

    if (!interaction.inGuild()) {
      await interaction.reply({
        content: '🐾 Os comandos do Tico só podem ser utilizados dentro de um servidor.',
        ephemeral: true,
        allowedMentions: { parse: [] },
      }).catch(() => {});
      return;
    }

    const command = interaction.client.commands.get(interaction.commandName);
    if (!command) {
      await interaction.reply({
        content: 'Este comando não está disponível.',
        ephemeral: true,
        allowedMentions: { parse: [] },
      }).catch(() => {});
      return;
    }

    try {
      await command.execute(interaction);
    } catch (error) {
      console.error(`[Command:${interaction.commandName}] Falha:`, error);
      const content = String(error?.message || 'Ocorreu um erro ao executar este comando.')
        .replace(/@everyone|@here/g, match => `@​${match.slice(1)}`)
        .slice(0, 1900);
      const payload = { content: `❌ ${content}`, ephemeral: true, allowedMentions: { parse: [] } };
      if (interaction.deferred || interaction.replied) {
        await interaction.followUp(payload).catch(() => {});
      } else {
        await interaction.reply(payload).catch(() => {});
      }
    }
  },
};
