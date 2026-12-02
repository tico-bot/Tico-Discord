'use strict';

const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const store = require('../../services/store');
const { canModerate, replyEphemeral, isTextChannel, logModeration } = require('../../utils/moderation');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('unlock').setDescription('Desbloqueia um canal bloqueado pelo Tico.')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageChannels)
    .addChannelOption(o => o.setName('canal').setDescription('Canal a desbloquear.').setRequired(false)),
  async execute(interaction) {
    if (!canModerate(interaction, PermissionFlagsBits.ManageChannels)) return replyEphemeral(interaction, 'Não tens permissão para gerir canais.');
    const channel = interaction.options.getChannel('canal') || interaction.channel;
    if (!isTextChannel(channel)) throw new Error('Escolhe um canal de texto ou anúncios.');
    const botPermissions = channel.permissionsFor(interaction.guild.members.me);
    if (!botPermissions?.has(PermissionFlagsBits.ManageRoles)) throw new Error('O Tico precisa da permissão Gerir Cargos para editar as permissões deste canal.');

    const settings = await store.getGuildSettings(interaction.guildId);
    const previous = settings.channelLocks[channel.id];
    if (previous === undefined || previous === null) {
      return replyEphemeral(interaction, `ℹ️ Não encontrei um bloqueio do Tico em ${channel}. Não alterei as permissões.`);
    }
    if (!['allow', 'deny', 'inherit'].includes(previous)) {
      throw new Error('O registo do bloqueio está inválido. Não alterei as permissões do canal.');
    }

    const restored = previous === 'allow' ? true : previous === 'deny' ? false : null;
    await channel.permissionOverwrites.edit(
      interaction.guild.roles.everyone.id,
      { SendMessages: restored },
      `Canal desbloqueado por ${interaction.user.tag}`,
    );
    await store.updateGuildSettings(interaction.guildId, { channelLocks: { [channel.id]: null } });

    await logModeration(interaction.guild, {
      title: '🔓 Canal desbloqueado',
      description: `O canal <#${channel.id}> foi desbloqueado por <@${interaction.user.id}>.`,
      moderatorId: interaction.user.id,
      reason: 'Restauração da permissão anterior de envio de mensagens',
      color: 0x57F287,
    });
    return replyEphemeral(interaction, `🔓 ${channel} foi desbloqueado e a permissão anterior de @everyone foi restaurada.`);
  },
};
