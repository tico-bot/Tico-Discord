'use strict';

const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const { canModerate, fetchTargetMember, buildAuditReason, logModeration, replyEphemeral } = require('../../utils/moderation');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('nick')
    .setDescription('Altera ou remove o apelido de um membro.')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageNicknames)
    .addUserOption(o => o.setName('membro').setDescription('Membro afectado.').setRequired(true))
    .addStringOption(o => o.setName('apelido').setDescription('Deixa vazio para remover o apelido.').setMaxLength(32)),
  async execute(interaction) {
    if (!canModerate(interaction, PermissionFlagsBits.ManageNicknames)) return replyEphemeral(interaction, 'Não tens permissão para gerir apelidos.');
    const user = interaction.options.getUser('membro');
    const nickname = interaction.options.getString('apelido');
    const target = await fetchTargetMember(interaction, user, { allowBots: true });
    if (!target.manageable) throw new Error('O Tico não consegue gerir o apelido deste membro. Verifica a hierarquia dos cargos.');
    const previous = target.nickname || target.user.username;
    await target.setNickname(nickname, buildAuditReason('Alteração de apelido', interaction.user));
    await logModeration(interaction.guild, {
      title: nickname ? '✏️ Apelido alterado' : '✏️ Apelido removido',
      description: `O apelido de **${user.tag}** foi ${nickname ? `alterado para **${nickname}**` : 'removido'}.`,
      targetId: user.id,
      moderatorId: interaction.user.id,
      reason: `Anterior: ${previous} · Novo: ${nickname || user.username}`,
      color: 0x5865F2,
    });
    return replyEphemeral(interaction, nickname ? `✅ Apelido de ${user.tag} alterado para **${nickname}**.` : `✅ Apelido de ${user.tag} removido.`);
  },
};
