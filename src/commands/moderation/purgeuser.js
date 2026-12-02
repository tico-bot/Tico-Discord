'use strict';

const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const { canModerate, logModeration, replyEphemeral, isTextChannel } = require('../../utils/moderation');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('purgeuser')
    .setDescription('Apaga mensagens recentes de um membro neste canal.')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages)
    .addUserOption(o => o.setName('membro').setDescription('Autor das mensagens.').setRequired(true))
    .addIntegerOption(o => o.setName('quantidade').setDescription('Mensagens a analisar (1–100).').setMinValue(1).setMaxValue(100).setRequired(true))
    .addChannelOption(o => o.setName('canal').setDescription('Canal a analisar.').setRequired(false)),
  async execute(interaction) {
    if (!canModerate(interaction, PermissionFlagsBits.ManageMessages)) return replyEphemeral(interaction, 'Não tens permissão para apagar mensagens.');
    const user = interaction.options.getUser('membro');
    const amount = interaction.options.getInteger('quantidade');
    const channel = interaction.options.getChannel('canal') || interaction.channel;
    if (!isTextChannel(channel) || typeof channel.messages?.fetch !== 'function') throw new Error('Escolhe um canal de texto.');
    const botPermissions = channel.permissionsFor(interaction.guild.members.me);
    if (!botPermissions?.has([PermissionFlagsBits.ViewChannel, PermissionFlagsBits.ReadMessageHistory, PermissionFlagsBits.ManageMessages])) {
      throw new Error('O Tico precisa de Ver Canal, Ler Histórico e Gerir Mensagens nesse canal.');
    }

    const messages = await channel.messages.fetch({ limit: amount });
    const candidates = messages.filter(message => message.author.id === user.id && Date.now() - message.createdTimestamp < 14 * 24 * 60 * 60 * 1000);
    if (!candidates.size) return replyEphemeral(interaction, `Não encontrei mensagens recentes de ${user.tag} neste canal.`);
    const deleted = await channel.bulkDelete(candidates, true);
    await logModeration(interaction.guild, {
      title: '🧹 Mensagens de membro apagadas',
      description: `${deleted.size} mensagem(ns) de **${user.tag}** apagada(s) em <#${channel.id}>.`,
      targetId: user.id,
      moderatorId: interaction.user.id,
      reason: 'Limpeza selectiva de mensagens',
      color: 0x5865F2,
    });
    return replyEphemeral(interaction, `✅ ${deleted.size} mensagem(ns) de ${user.tag} apagada(s). O Discord não permite apagar em massa mensagens com mais de 14 dias.`);
  },
};
