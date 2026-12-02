'use strict';
const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const { canModerate, buildAuditReason, fetchTargetMember, logModeration, replyEphemeral } = require('../../utils/moderation');
module.exports = {
  data: new SlashCommandBuilder()
    .setName('timeout').setDescription('Aplica timeout a um membro.')
    .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers)
    .addUserOption(o => o.setName('membro').setDescription('Membro a silenciar.').setRequired(true))
    .addIntegerOption(o => o.setName('minutos').setDescription('Duração entre 1 e 40320 minutos.').setMinValue(1).setMaxValue(40320).setRequired(true))
    .addStringOption(o => o.setName('motivo').setDescription('Motivo do timeout.').setMaxLength(500)),
  async execute(interaction) {
    if (!canModerate(interaction, PermissionFlagsBits.ModerateMembers)) return replyEphemeral(interaction, 'Não tens permissão para aplicar timeout.');
    const user = interaction.options.getUser('membro');
    const minutes = interaction.options.getInteger('minutos');
    const reason = interaction.options.getString('motivo') || 'Sem motivo informado.';
    const target = await fetchTargetMember(interaction, user);
    if (!target.moderatable) throw new Error('Não consigo aplicar timeout a este membro. Verifica a hierarquia de cargos do Tico.');
    await target.timeout(minutes * 60 * 1000, buildAuditReason(reason, interaction.user));
    await logModeration(interaction.guild, { title: '🔇 Timeout aplicado', description: `**${user.tag}** recebeu timeout por **${minutes} minuto(s)**.`, targetId: user.id, moderatorId: interaction.user.id, reason, color: 0xFEE75C });
    return replyEphemeral(interaction, `✅ Timeout aplicado a ${user.tag} por ${minutes} minuto(s).`);
  },
};
