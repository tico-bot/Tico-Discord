'use strict';
const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const store = require('../../services/store');
const { canModerate, fetchTargetMember, logModeration, replyEphemeral } = require('../../utils/moderation');
module.exports = {
  data: new SlashCommandBuilder()
    .setName('clearwarns').setDescription('Remove todas as advertências de um membro.')
    .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers)
    .addUserOption(o => o.setName('membro').setDescription('Membro em questão.').setRequired(true)),
  async execute(interaction) {
    if (!canModerate(interaction, PermissionFlagsBits.ModerateMembers)) return replyEphemeral(interaction, 'Não tens permissão para limpar advertências.');
    const user = interaction.options.getUser('membro');
    await fetchTargetMember(interaction, user, { allowBots: false });
    const count = await store.clearWarnings(interaction.guildId, user.id);
    await logModeration(interaction.guild, { title: '🧾 Advertências limpas', description: `Foram removidas ${count} advertência(s) de **${user.tag}**.`, targetId: user.id, moderatorId: interaction.user.id, reason: 'Limpeza manual de advertências', color: 0x57F287 });
    return replyEphemeral(interaction, `✅ ${count} advertência(s) removida(s) de ${user.tag}.`);
  },
};
