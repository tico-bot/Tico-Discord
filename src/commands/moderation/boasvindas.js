'use strict';
const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const store = require('../../services/store');
const { canModerate, replyEphemeral, isTextChannel, logModeration } = require('../../utils/moderation');
module.exports = {
  data: new SlashCommandBuilder()
    .setName('boasvindas').setDescription('Configura as mensagens de boas-vindas.')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
    .addBooleanOption(o => o.setName('activado').setDescription('Activar ou desactivar boas-vindas.').setRequired(true))
    .addChannelOption(o => o.setName('canal').setDescription('Canal que receberá a mensagem.'))
    .addStringOption(o => o.setName('mensagem').setDescription('Use {user}, {server} e {memberCount}.').setMaxLength(1000)),
  async execute(interaction) {
    if (!canModerate(interaction, PermissionFlagsBits.ManageGuild)) return replyEphemeral(interaction, 'Não tens permissão para gerir o servidor.');
    const enabled = interaction.options.getBoolean('activado');
    const channel = interaction.options.getChannel('canal');
    const message = interaction.options.getString('mensagem');
    const current = (await store.getGuildSettings(interaction.guildId)).welcome;
    if (!enabled) {
      await store.updateGuildSettings(interaction.guildId, { welcome: { channelId: null } });
      await logModeration(interaction.guild, {
        title: '👋 Boas-vindas desactivadas',
        description: 'As mensagens de boas-vindas foram desactivadas.',
        moderatorId: interaction.user.id,
        reason: 'Configuração de boas-vindas',
        color: 0xFEE75C,
      });
      return replyEphemeral(interaction, '✅ Mensagens de boas-vindas desactivadas.');
    }
    const channelId = channel?.id || current.channelId;
    if (!channelId) throw new Error('Indica o canal que receberá as boas-vindas.');
    if (channel && !isTextChannel(channel)) throw new Error('Escolhe um canal de texto ou anúncios.');
    const targetChannel = channel || await interaction.guild.channels.fetch(channelId).catch(() => null);
    if (!targetChannel || !targetChannel.isTextBased()) throw new Error('O canal configurado não está disponível.');
    if (!targetChannel.permissionsFor(interaction.guild.members.me)?.has([PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages])) {
      throw new Error('O Tico precisa de Ver Canal e Enviar Mensagens no canal escolhido.');
    }
    await store.updateGuildSettings(interaction.guildId, { welcome: {
      channelId,
      ...(message !== null ? { message } : {}),
    } });
    await logModeration(interaction.guild, {
      title: '👋 Boas-vindas configuradas',
      description: `As mensagens de boas-vindas foram activadas em <#${channelId}>.`,
      moderatorId: interaction.user.id,
      reason: 'Configuração de boas-vindas',
      color: 0x57F287,
    });
    return replyEphemeral(interaction, `✅ Boas-vindas activadas em ${targetChannel}. Placeholders disponíveis: {user}, {server} e {memberCount}.`);
  },
};
