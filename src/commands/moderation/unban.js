'use strict';

const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const { canModerate, buildAuditReason, logModeration, replyEphemeral } = require('../../utils/moderation');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('unban')
    .setDescription('Remove o banimento de um utilizador através do ID.')
    .setDefaultMemberPermissions(PermissionFlagsBits.BanMembers)
    .addStringOption(o => o.setName('id').setDescription('ID numérico da conta Discord.').setMinLength(17).setMaxLength(20).setRequired(true))
    .addStringOption(o => o.setName('motivo').setDescription('Motivo da remoção do banimento.').setMaxLength(500)),
  async execute(interaction) {
    if (!canModerate(interaction, PermissionFlagsBits.BanMembers)) return replyEphemeral(interaction, 'Não tens permissão para remover banimentos.');
    const userId = interaction.options.getString('id').trim();
    const reason = interaction.options.getString('motivo') || 'Sem motivo informado.';
    if (!/^\d{17,20}$/.test(userId)) throw new Error('O ID deve conter apenas 17 a 20 algarismos.');

    const ban = await interaction.guild.bans.fetch(userId).catch(() => null);
    if (!ban) throw new Error('Não encontrei um banimento activo para esse ID.');

    await interaction.guild.members.unban(userId, buildAuditReason(reason, interaction.user));
    await logModeration(interaction.guild, {
      title: '✅ Banimento removido',
      description: `O banimento de **${ban.user.tag}** foi removido.`,
      targetId: userId,
      moderatorId: interaction.user.id,
      reason,
      color: 0x57F287,
    });
    return replyEphemeral(interaction, `✅ O banimento de ${ban.user.tag} foi removido.`);
  },
};
