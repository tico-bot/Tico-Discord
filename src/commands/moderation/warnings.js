'use strict';
const { SlashCommandBuilder, EmbedBuilder, PermissionFlagsBits } = require('discord.js');
const store = require('../../services/store');
const { canModerate, replyEphemeral } = require('../../utils/moderation');
module.exports = {
  data: new SlashCommandBuilder()
    .setName('warnings').setDescription('Consulta as advertências de um membro.')
    .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers)
    .addUserOption(o => o.setName('membro').setDescription('Membro consultado.').setRequired(true)),
  async execute(interaction) {
    if (!canModerate(interaction, PermissionFlagsBits.ModerateMembers)) return replyEphemeral(interaction, 'Não tens permissão para consultar advertências.');
    const user = interaction.options.getUser('membro');
    const warnings = await store.getWarnings(interaction.guildId, user.id);
    const lines = warnings.slice(-10).reverse().map((warning, index) => {
      const timestamp = Date.parse(warning.createdAt || '');
      const timeLabel = Number.isFinite(timestamp)
        ? `<t:${Math.floor(timestamp / 1000)}:R>`
        : 'data desconhecida';
      const reason = String(warning.reason || 'Sem motivo informado.').slice(0, 350);
      const moderator = warning.moderatorId ? `<@${warning.moderatorId}>` : 'Desconhecido';
      return `**${warnings.length - index}.** ${reason}\n_ID: ${warning.id || 'sem ID'} · ${timeLabel} · Moderador: ${moderator}_`;
    });
    const embed = new EmbedBuilder()
      .setColor(warnings.length ? 0xFEE75C : 0x57F287)
      .setTitle(`Advertências — ${user.tag}`)
      .setDescription(lines.length ? lines.join('\n\n').slice(0, 4000) : 'Este membro não tem advertências registadas.')
      .setFooter({ text: `Total: ${warnings.length} • A mostrar até às últimas 10` });
    await interaction.reply({ embeds: [embed], ephemeral: true, allowedMentions: { parse: [] } });
  },
};
