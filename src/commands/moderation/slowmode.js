'use strict';
const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const { canModerate, replyEphemeral, isTextChannel, logModeration } = require('../../utils/moderation');
module.exports = {
  data: new SlashCommandBuilder()
    .setName('slowmode').setDescription('Define o intervalo entre mensagens de um canal.')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageChannels)
    .addIntegerOption(o => o.setName('segundos').setDescription('0 desactiva; máximo de 21600 segundos.').setMinValue(0).setMaxValue(21600).setRequired(true))
    .addChannelOption(o => o.setName('canal').setDescription('Canal a configurar.').setRequired(false)),
  async execute(interaction) {
    if (!canModerate(interaction, PermissionFlagsBits.ManageChannels)) return replyEphemeral(interaction, 'Não tens permissão para gerir canais.');
    const channel = interaction.options.getChannel('canal') || interaction.channel;
    const seconds = interaction.options.getInteger('segundos');
    if (!isTextChannel(channel)) throw new Error('Escolhe um canal de texto ou anúncios.');
    if (!channel.permissionsFor(interaction.guild.members.me)?.has(PermissionFlagsBits.ManageChannels)) throw new Error('O Tico precisa da permissão Gerir Canais neste canal.');
    await channel.setRateLimitPerUser(seconds, `Slow mode configurado por ${interaction.user.tag}`);
    await logModeration(interaction.guild, {
      title: seconds === 0 ? '⏱️ Slow mode desactivado' : '⏱️ Slow mode actualizado',
      description: seconds === 0
        ? `O slow mode foi desactivado em <#${channel.id}>.`
        : `O slow mode foi definido para ${seconds} segundo(s) em <#${channel.id}>.`,
      moderatorId: interaction.user.id,
      reason: 'Configuração de intervalo de mensagens',
      color: 0x5865F2,
    });
    return replyEphemeral(interaction, seconds === 0
      ? `✅ Slow mode desactivado em ${channel}.`
      : `⏱️ Slow mode definido para ${seconds} segundo(s) em ${channel}.`);
  },
};
