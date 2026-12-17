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
    .setName('aceitar')
    .setDescription('Aceita um pedido para entrar neste servidor.')
    .setDefaultMemberPermissions(PermissionFlagsBits.KickMembers)
    .addStringOption(option => option
      .setName('id')
      .setDescription('ID do pedido de entrada no Discord.')
      .setMinLength(17)
      .setMaxLength(20)
      .setRequired(true)),
  async execute(interaction) {
    if (!canModerate(interaction, PermissionFlagsBits.KickMembers)) {
      return replyEphemeral(interaction, 'Não tens permissão para aceitar pedidos de entrada.');
    }

    const requestId = validateJoinRequestId(interaction.options.getString('id'));
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });

    let request;
    try {
      request = await reviewJoinRequest(interaction.guild, requestId, 'APPROVED');
    } catch (error) {
      if (error instanceof TypeError) throw error;
      return replyEphemeral(interaction, '❌ ' + getJoinRequestErrorMessage(error));
    }

    if (request?.application_status && request.application_status !== 'APPROVED') {
      return replyEphemeral(interaction, 'ℹ️ O pedido já não está pendente. Não foi alterado.');
    }

    await logModeration(interaction.guild, {
      title: '✅ Pedido de entrada aceite',
      description: 'O pedido de entrada (ID ' + requestId + ') foi aceite por <@' + interaction.user.id + '>.',
      targetId: request?.user_id || null,
      moderatorId: interaction.user.id,
      reason: 'Pedido de entrada aprovado',
      color: 0x57F287,
    });

    return replyEphemeral(interaction, '✅ Pedido de entrada aceite com sucesso.');
  },
};