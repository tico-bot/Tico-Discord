'use strict';

const { SlashCommandBuilder, PermissionFlagsBits, MessageFlags } = require('discord.js');
const { canModerate, replyEphemeral, isTextChannel, logModeration } = require('../../utils/moderation');
const store = require('../../services/store');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('setlogchannel')
    .setDescription('Define o canal que recebe registos de moderação.')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
    .addChannelOption(option => option
      .setName('canal')
      .setDescription('Canal de texto para os registos.')
      .setRequired(true)),
  async execute(interaction) {
    if (!canModerate(interaction, PermissionFlagsBits.ManageGuild)) {
      return replyEphemeral(interaction, 'Não tens permissão para gerir o servidor.');
    }

    await interaction.deferReply({ flags: MessageFlags.Ephemeral });

    const channel = interaction.options.getChannel('canal');
    if (!isTextChannel(channel)) throw new Error('Escolhe um canal de texto ou anúncios.');
    if (!channel.permissionsFor(interaction.guild.members.me)?.has([
      PermissionFlagsBits.ViewChannel,
      PermissionFlagsBits.SendMessages,
      PermissionFlagsBits.EmbedLinks,
    ])) {
      throw new Error('O Tico precisa de Ver Canal, Enviar Mensagens e Incorporar Links no canal escolhido.');
    }

    await store.updateGuildSettings(interaction.guildId, { logChannelId: channel.id });
    await logModeration(interaction.guild, {
      title: '📋 Canal de registos configurado',
      description: 'O canal de registos foi definido para <#' + channel.id + '>.',
      moderatorId: interaction.user.id,
      reason: 'Configuração do canal de auditoria',
      color: 0x5865F2,
    });

    return replyEphemeral(interaction, '✅ Os registos de moderação serão enviados para ' + channel + '.');
  },
};