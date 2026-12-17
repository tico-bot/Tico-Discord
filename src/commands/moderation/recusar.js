'use strict';

const { SlashCommandBuilder, PermissionFlagsBits, MessageFlags } = require('discord.js');
const { canModerate, logModeration, replyEphemeral } = require('../../utils/moderation');
const {
  validateJoinRequestId,
  reviewJoinRequest,
  getJoinRequestErrorMessage,
} = require('../../utils/joinRequests');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('recusar')
    .setDescription('Recusa um pedido para entrar neste servidor.')
    .setDefaultMemberPermissions(PermissionFlagsBits.KickMembers)
    .addStringOption(option => option
      .setName('id')
      .setDescription('ID do pedido de entrada no Discord.')
      .setMinLength(17)
      .setMaxLength(20)
      .setRequired(true))
    .addStringOption(option => option
      .setName('motivo')
      .setDescription('Motivo da recusa (máximo de 160 caracteres).')
      .setMaxLength(160)),
  async execute(interaction) {
    if (!canModerate(interaction, PermissionFlagsBits.KickMembers)) {
      return replyEphemeral(interaction, 'Não tens permissão para recusar pedidos de entrada.');
    }

    const requestId = validateJoinRequestId(interaction.options.getString('id'));
    const reason = interaction.options.getString('motivo')?.trim() || null;
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });

    let request;
    try {
      request = await reviewJoinRequest(interaction.guild, requestId, 'REJECTED', reason);
    } catch (error) {
      if (error instanceof TypeError) throw error;
      return replyEphemeral(interaction, '❌ ' + getJoinRequestErrorMessage(error));
    }

    if (request?.application_status && request.application_status !== 'REJECTED') {
      return replyEphemeral(interaction, 'ℹ️ O pedido já não está pendente. Não foi alterado.');
    }

    await logModeration(interaction.guild, {
      title: '⛔ Pedido de entrada recusado',
      description: 'O pedido de entrada (ID ' + requestId + ') foi recusado por <@' + interaction.user.id + '>.',
      targetId: request?.user_id || null,
      moderatorId: interaction.user.id,
      reason: reason || 'Pedido de entrada recusado sem motivo indicado',
      color: 0xED4245,
    });

    return replyEphemeral(interaction, '⛔ Pedido de entrada recusado.');
  },
};