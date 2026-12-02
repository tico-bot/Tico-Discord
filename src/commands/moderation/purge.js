'use strict';
const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const { canModerate, logModeration, replyEphemeral } = require('../../utils/moderation');
module.exports = {
  data: new SlashCommandBuilder()
    .setName('purge').setDescription('Apaga entre 2 e 100 mensagens recentes.')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages)
    .addIntegerOption(o => o.setName('quantidade').setDescription('Número de mensagens.').setMinValue(2).setMaxValue(100).setRequired(true)),
  async execute(interaction) {
    if (!canModerate(interaction, PermissionFlagsBits.ManageMessages)) return replyEphemeral(interaction, 'Não tens permissão para apagar mensagens.');
    const amount = interaction.options.getInteger('quantidade');
    if (!interaction.channel?.bulkDelete) throw new Error('Este canal não permite apagar mensagens em massa.');
    const deleted = await interaction.channel.bulkDelete(amount, true);
    await logModeration(interaction.guild, { title: '🧹 Mensagens apagadas', description: `${deleted.size} mensagem(ns) apagada(s) em <#${interaction.channelId}>.`, moderatorId: interaction.user.id, reason: 'Limpeza manual', color: 0x5865F2 });
    return replyEphemeral(interaction, `✅ ${deleted.size} mensagem(ns) apagada(s). Mensagens com mais de 14 dias não podem ser apagadas em massa pelo Discord.`);
  },
};
