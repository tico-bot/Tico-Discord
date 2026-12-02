'use strict';
const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const { canModerate, buildAuditReason, fetchTargetMember, logModeration, replyEphemeral } = require('../../utils/moderation');
module.exports = {
  data: new SlashCommandBuilder()
    .setName('untimeout').setDescription('Remove o timeout de um membro.')
    .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers)
    .addUserOption(o => o.setName('membro').setDescription('Membro a libertar.').setRequired(true))
    .addStringOption(o => o.setName('motivo').setDescription('Motivo da remoção.').setMaxLength(500)),
  async execute(interaction) {
    if (!canModerate(interaction, PermissionFlagsBits.ModerateMembers)) return replyEphemeral(interaction, 'Não tens permissão para remover timeout.');
    const user = interaction.options.getUser('membro');
    const reason = interaction.options.getString('motivo') || 'Sem motivo informado.';
    const target = await fetchTargetMember(interaction, user);
    if (!target.moderatable) throw new Error('Não consigo alterar o timeout deste membro devido à hierarquia de cargos.');
    await target.timeout(null, buildAuditReason(reason, interaction.user));
    await logModeration(interaction.guild, { title: '🔊 Timeout removido', description: `O timeout de **${user.tag}** foi removido.`, targetId: user.id, moderatorId: interaction.user.id, reason, color: 0x57F287 });
    return replyEphemeral(interaction, `✅ Timeout removido de ${user.tag}.`);
  },
};
