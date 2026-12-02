'use strict';

const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const store = require('../../services/store');
const { canModerate, replyEphemeral, isTextChannel, logModeration } = require('../../utils/moderation');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('lock').setDescription('Bloqueia o envio de mensagens no canal.')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageChannels)
    .addChannelOption(o => o.setName('canal').setDescription('Canal a bloquear.').setRequired(false)),
  async execute(interaction) {
    if (!canModerate(interaction, PermissionFlagsBits.ManageChannels)) return replyEphemeral(interaction, 'Não tens permissão para gerir canais.');
    const channel = interaction.options.getChannel('canal') || interaction.channel;
    if (!isTextChannel(channel)) throw new Error('Escolhe um canal de texto ou anúncios.');
    const botPermissions = channel.permissionsFor(interaction.guild.members.me);
    if (!botPermissions?.has(PermissionFlagsBits.ManageRoles)) throw new Error('O Tico precisa da permissão Gerir Cargos para editar as permissões deste canal.');

    const settings = await store.getGuildSettings(interaction.guildId);
    const existingLock = settings.channelLocks[channel.id];
    if (existingLock !== undefined && existingLock !== null) {
      return replyEphemeral(interaction, `ℹ️ <#${channel.id}> já está bloqueado pelo Tico.`);
    }

    const everyoneId = interaction.guild.roles.everyone.id;
    const overwrite = channel.permissionOverwrites.cache.get(everyoneId);
    const previous = overwrite?.allow.has(PermissionFlagsBits.SendMessages)
      ? 'allow'
      : overwrite?.deny.has(PermissionFlagsBits.SendMessages) ? 'deny' : 'inherit';

    // Guarda o estado original antes da alteração remota. Assim, uma falha de API
    // ou de rede não deixa um canal bloqueado sem registo para o /unlock.
    await store.updateGuildSettings(interaction.guildId, { channelLocks: { [channel.id]: previous } });
    try {
      await channel.permissionOverwrites.edit(everyoneId, { SendMessages: false }, `Canal bloqueado por ${interaction.user.tag}`);
    } catch (error) {
      try {
        await store.updateGuildSettings(interaction.guildId, { channelLocks: { [channel.id]: null } });
      } catch (rollbackError) {
        console.error('[Lock] Não foi possível reverter o registo local do bloqueio:', rollbackError.message);
      }
      throw error;
    }

    await logModeration(interaction.guild, {
      title: '🔒 Canal bloqueado',
      description: `O canal <#${channel.id}> foi bloqueado por <@${interaction.user.id}>.`,
      moderatorId: interaction.user.id,
      reason: 'Bloqueio de envio de mensagens',
      color: 0xFEE75C,
    });
    return replyEphemeral(interaction, `🔒 ${channel} foi bloqueado. O estado anterior da permissão foi guardado para o desbloqueio.`);
  },
};
