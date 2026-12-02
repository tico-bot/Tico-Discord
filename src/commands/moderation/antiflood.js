'use strict';

const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const store = require('../../services/store');
const { canModerate, replyEphemeral, logModeration } = require('../../utils/moderation');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('antiflood').setDescription('Configura a protecção contra excesso de mensagens.')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
    .addBooleanOption(o => o.setName('activado').setDescription('Activar a protecção.').setRequired(true))
    .addIntegerOption(o => o.setName('limite').setDescription('Mensagens permitidas na janela (2–20).').setMinValue(2).setMaxValue(20))
    .addIntegerOption(o => o.setName('janela').setDescription('Janela em segundos (2–60).').setMinValue(2).setMaxValue(60)),
  async execute(interaction) {
    if (!canModerate(interaction, PermissionFlagsBits.ManageGuild)) return replyEphemeral(interaction, 'Não tens permissão para gerir o servidor.');
    const enabled = interaction.options.getBoolean('activado');
    const limit = interaction.options.getInteger('limite');
    const windowSeconds = interaction.options.getInteger('janela');
    const current = (await store.getGuildSettings(interaction.guildId)).antiFlood;
    const config = {
      enabled,
      limit: limit ?? current.limit ?? 5,
      windowSeconds: windowSeconds ?? current.windowSeconds ?? 10,
    };
    await store.updateGuildSettings(interaction.guildId, { antiFlood: config });
    await logModeration(interaction.guild, {
      title: enabled ? '🛡️ Anti-flood activado' : '🛡️ Anti-flood desactivado',
      description: enabled
        ? `Limite: ${config.limit} mensagens permitidas em ${config.windowSeconds} segundos.`
        : 'A protecção contra flood foi desactivada.',
      moderatorId: interaction.user.id,
      color: enabled ? 0x57F287 : 0xFEE75C,
    });
    return replyEphemeral(interaction, enabled
      ? `✅ Anti-flood activado: ${config.limit} mensagens permitidas em ${config.windowSeconds}s. A acção começa quando o membro ultrapassar esse limite.`
      : '✅ Anti-flood desactivado.');
  },
};
