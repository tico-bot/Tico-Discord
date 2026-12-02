'use strict';
const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const { canModerate, buildAuditReason, fetchTargetMember, logModeration, replyEphemeral } = require('../../utils/moderation');
module.exports = {
  data: new SlashCommandBuilder()
    .setName('kick').setDescription('Expulsa um membro do servidor.')
    .setDefaultMemberPermissions(PermissionFlagsBits.KickMembers)
    .addUserOption(o => o.setName('membro').setDescription('Membro a expulsar.').setRequired(true))
    .addStringOption(o => o.setName('motivo').setDescription('Motivo da expulsão.').setMaxLength(500)),
  async execute(interaction) {
    if (!canModerate(interaction, PermissionFlagsBits.KickMembers)) return replyEphemeral(interaction, 'Não tens permissão para expulsar membros.');
    const user = interaction.options.getUser('membro');
    const reason = interaction.options.getString('motivo') || 'Sem motivo informado.';
    const target = await fetchTargetMember(interaction, user);
    if (!target.kickable) throw new Error('Não consigo expulsar este membro. Verifica a hierarquia de cargos e as permissões do Tico.');
    await target.kick(buildAuditReason(reason, interaction.user));
    await logModeration(interaction.guild, { title: '👢 Membro expulso', description: `**${user.tag}** foi expulso do servidor.`, targetId: user.id, moderatorId: interaction.user.id, reason, color: 0xFEE75C });
    return replyEphemeral(interaction, `✅ ${user.tag} foi expulso. Motivo: ${reason}`);
  },
};
