'use strict';
const { SlashCommandBuilder } = require('discord.js');
const { PermissionFlagsBits, canModerate, buildAuditReason, fetchTargetMember, logModeration, replyEphemeral } = require('../../utils/moderation');
module.exports = {
  data: new SlashCommandBuilder()
    .setName('ban').setDescription('Bane um membro do servidor.')
    .setDefaultMemberPermissions(PermissionFlagsBits.BanMembers)
    .addUserOption(o => o.setName('membro').setDescription('Membro a banir.').setRequired(true))
    .addStringOption(o => o.setName('motivo').setDescription('Motivo do banimento.').setMaxLength(500)),
  async execute(interaction) {
    if (!canModerate(interaction, PermissionFlagsBits.BanMembers)) return replyEphemeral(interaction, 'Não tens permissão para banir membros.');
    const user = interaction.options.getUser('membro');
    const reason = interaction.options.getString('motivo') || 'Sem motivo informado.';
    const target = await fetchTargetMember(interaction, user, { allowBots: true });
    if (!target.bannable) throw new Error('Não consigo banir este membro. Verifica a hierarquia de cargos e as permissões do Tico.');
    await target.ban({ reason: buildAuditReason(reason, interaction.user) });
    await logModeration(interaction.guild, { title: '🔨 Membro banido', description: `**${user.tag}** foi banido do servidor.`, targetId: user.id, moderatorId: interaction.user.id, reason, color: 0xED4245 });
    return replyEphemeral(interaction, `✅ ${user.tag} foi banido. Motivo: ${reason}`);
  },
};
