'use strict';

const {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  PermissionFlagsBits,
  MessageFlags,
} = require('discord.js');
const {
  canModerate,
  logModeration,
  replyEphemeral,
} = require('./moderation');
const {
  listPendingJoinRequests,
  bulkReviewJoinRequests,
  getJoinRequestErrorMessage,
} = require('./joinRequests');

async function executeBulkJoinRequestAction(interaction, action) {
  const approving = action === 'APPROVED';
  const validAction = approving || action === 'REJECTED';
  if (!validAction) throw new TypeError('A acção em massa é inválida.');

  if (!canModerate(interaction, PermissionFlagsBits.KickMembers)) {
    return replyEphemeral(interaction, 'Não tens permissão para moderar pedidos de entrada.');
  }

  await interaction.deferReply({ flags: MessageFlags.Ephemeral });

  let pending;
  try {
    pending = await listPendingJoinRequests(interaction.guild, { limit: 100 });
  } catch (error) {
    console.error('[JoinRequests] Não foi possível consultar pedidos pendentes:', error);
    return replyEphemeral(interaction, '❌ ' + getJoinRequestErrorMessage(error));
  }

  if (pending.total === 0 || pending.requests.length === 0) {
    return replyEphemeral(interaction, 'Não existem pedidos de entrada pendentes neste servidor.');
  }

  const countLabel = pending.requests.length === 100 && pending.total === 100
    ? '100 ou mais'
    : String(pending.total);
  const actionLabel = approving ? 'aceites' : 'recusados';
  const confirmId = 'join-request-bulk:' + interaction.id + ':confirm';
  const cancelId = 'join-request-bulk:' + interaction.id + ':cancel';

  const row = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId(confirmId)
      .setLabel(approving ? 'Aceitar todos' : 'Recusar todos')
      .setStyle(approving ? ButtonStyle.Success : ButtonStyle.Danger),
    new ButtonBuilder()
      .setCustomId(cancelId)
      .setLabel('Cancelar')
      .setStyle(ButtonStyle.Secondary),
  );

  await interaction.editReply({
    content: '⚠️ **Confirmação necessária**\n\nForam encontrados **' + countLabel +
      '** pedidos pendentes. Ao confirmar, todos os pedidos que ainda estiverem pendentes no momento da execução serão ' +
      actionLabel + '. Esta acção não pode ser desfeita.\n\nQueres continuar?',
    components: [row],
    allowedMentions: { parse: [] },
  });

  const reply = await interaction.fetchReply();
  let confirmation;
  try {
    confirmation = await reply.awaitMessageComponent({
      filter: component => component.user.id === interaction.user.id
        && [confirmId, cancelId].includes(component.customId),
      time: 60_000,
    });
  } catch {
    return interaction.editReply({
      content: '⌛ A confirmação expirou. Nenhum pedido foi alterado.',
      components: [],
    });
  }

  if (confirmation.customId === cancelId) {
    return confirmation.update({
      content: 'Operação cancelada. Nenhum pedido foi alterado.',
      components: [],
    });
  }

  await confirmation.update({
    content: '⏳ A enviar a operação em massa ao Discord...',
    components: [],
  });

  try {
    await bulkReviewJoinRequests(interaction.guild, action);

    await logModeration(interaction.guild, {
      title: approving ? '✅ Aprovação em massa de pedidos' : '⛔ Recusa em massa de pedidos',
      description: 'O moderador <@' + interaction.user.id + '> executou uma operação em massa. ' +
        'Pedidos pendentes detectados antes da confirmação: ' + countLabel + '.',
      moderatorId: interaction.user.id,
      reason: approving
        ? 'Aprovação em massa de pedidos de entrada'
        : 'Recusa em massa de pedidos de entrada',
      color: approving ? 0x57F287 : 0xED4245,
    });

    return interaction.editReply({
      content: approving
        ? '✅ O Discord recebeu a operação para aceitar todos os pedidos pendentes.'
        : '⛔ O Discord recebeu a operação para recusar todos os pedidos pendentes.',
      components: [],
    });
  } catch (error) {
    console.error('[JoinRequests] Falha na operação em massa:', error);
    return interaction.editReply({
      content: '❌ ' + getJoinRequestErrorMessage(error),
      components: [],
    });
  }
}

module.exports = { executeBulkJoinRequestAction };