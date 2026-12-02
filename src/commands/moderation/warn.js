'use strict';
const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const store = require('../../services/store');
const { canModerate, fetchTargetMember, logModeration, replyEphemeral } = require('../../utils/moderation');
module.exports = {
  data: new SlashCommandBuilder()
    .setName('warn').setDescription('Regista uma advertência para um membro.')
    .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers)
    .addUserOption(o => o.setName('membro').setDescription('Membro advertido.').setRequired(true))
    .addStringOption(o => o.setName('motivo').setDescription('Motivo da advertência.').setMaxLength(500).setRequired(true)),
  async execute(interaction) {
    if (!canModerate(interaction, PermissionFlagsBits.ModerateMembers)) return replyEphemeral(interaction, 'Não tens permissão para advertir membros.');
    const user = interaction.options.getUser('membro');
    const reason = interaction.options.getString('motivo');
    await fetchTargetMember(interaction, user, { allowBots: false });
    const warning = await store.addWarning(interaction.guildId, user.id, { reason, moderatorId: interaction.user.id, moderatorTag: interaction.user.tag });
    await logModeration(interaction.guild, { title: '⚠️ Advertência registada', description: `Foi registada uma advertência para **${user.tag}** (ID ${warning.id}).`, targetId: user.id, moderatorId: interaction.user.id, reason, color: 0xFEE75C });
    return replyEphemeral(interaction, `⚠️ ${user.tag} recebeu uma advertência. Total: ${(await store.getWarnings(interaction.guildId, user.id)).length}.`);
  },
};
