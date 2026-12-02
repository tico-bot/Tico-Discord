'use strict';
const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const store = require('../../services/store');
const { canModerate, replyEphemeral, logModeration } = require('../../utils/moderation');
module.exports = {
  data: new SlashCommandBuilder()
    .setName('antilink').setDescription('Activa ou desactiva a remoção automática de links.')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
    .addBooleanOption(o => o.setName('activado').setDescription('Activar a protecção contra links.').setRequired(true)),
  async execute(interaction) {
    if (!canModerate(interaction, PermissionFlagsBits.ManageGuild)) return replyEphemeral(interaction, 'Não tens permissão para gerir o servidor.');
    const enabled = interaction.options.getBoolean('activado');
    await store.updateGuildSettings(interaction.guildId, { antiLink: enabled });
    await logModeration(interaction.guild, { title: enabled ? '🛡️ Anti-link activado' : '🛡️ Anti-link desactivado', description: `A protecção contra links foi ${enabled ? 'activada' : 'desactivada'} por <@${interaction.user.id}>.`, moderatorId: interaction.user.id, color: enabled ? 0x57F287 : 0xFEE75C });
    return replyEphemeral(interaction, enabled
      ? '✅ Anti-link activado. Links enviados por membros sem permissão para gerir mensagens serão removidos.'
      : '✅ Anti-link desactivado.');
  },
};
