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
  listAllPendingJoinRequests,
  reviewPendingJoinRequests,
  getJoinRequestErrorMessage,
} = require('./joinRequests');

async function executeBulkJoinRequestAction(interaction, action) {
  const approving = action === 'APPROVED';
  if (!approving && action !== 'REJECTED') {
    throw new TypeError('A acção em massa é inválida.');
  }

  if (!canModerate(interaction, PermissionFlagsBits.KickMembers)) {
    return replyEphemeral(interaction, 'Não tens permissão para moderar pedidos de entrada.');
  }

  await interaction.deferReply({ flags: MessageFlags.Ephemeral });

  const botMember = interaction.guild.members.me
    || await interaction.guild.members.fetchMe().catch(() => null);
  if (!botMember?.permissions?.has(PermissionFlagsBits.KickMembers)) {
    return replyEphemeral(
      interaction,
      '❌ O próprio Tico não tem a permissão **Expulsar membros (KICK_MEMBERS)**. Atribui-a ao cargo do bot nas definições do servidor e tenta novamente.',
    );
  }

  let pending;
  try {
    pending = await listAllPendingJoinRequests(interaction.guild);
  } catch (error) {
    console.error('[JoinRequests] Não foi possível consultar pedidos pendentes:', {
      message: error?.message,
      status: error?.status,
      code: error?.code,
      rawError: error?.rawError,
    });
    return replyEphemeral(interaction, '❌ ' + getJoinRequestErrorMessage(error));
  }

  if (pending.requests.length === 0) {
    return replyEphemeral(interaction, 'Não existem pedidos de entrada pendentes neste servidor.');
  }

  const countLabel = String(pending.requests.length) + (pending.truncated ? ' ou mais' : '');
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
      '** pedidos pendentes. O Tico vai analisar cada pedido individualmente e tentar ' +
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
    content: '⏳ A processar os pedidos individualmente através da API do Discord...',
    components: [],
  });

  let result;
  try {
    result = await reviewPendingJoinRequests(
      interaction.guild,
      pending.requests,
      action,
    );
  } catch (error) {
    console.error('[JoinRequests] Falha na operação individual:', {
      message: error?.message,
      status: error?.status,
      code: error?.code,
      rawError: error?.rawError,
    });
    return interaction.editReply({
      content: '❌ ' + getJoinRequestErrorMessage(error),
      components: [],
    });
  }

  const statusText = approving ? 'aceites' : 'recusados';
  const lines = [
    (result.succeeded > 0 ? '✅ ' : 'ℹ️ ') + '**' + result.succeeded + '** pedidos ' + statusText + '.',
  ];

  if (result.failed.length) {
    lines.push('⚠️ **' + result.failed.length + '** pedidos não puderam ser processados.');
    const firstFailure = result.failed[0];
    lines.push('Primeiro erro: ' + getJoinRequestErrorMessage({
      status: firstFailure.status,
      code: firstFailure.code,
    }));
  }
  if (result.notAttempted > 0) {
    lines.push('⏭️ **' + result.notAttempted + '** pedidos não foram tentados porque o Discord recusou uma das operações por permissões.');
  }
  if (pending.truncated) {
    lines.push('⚠️ A consulta atingiu o limite de páginas configurado; poderá haver mais pedidos pendentes.');
  }

  const summary = lines.join('\n');
  await interaction.editReply({
    content: summary,
    components: [],
    allowedMentions: { parse: [] },
  });

  await logModeration(interaction.guild, {
    title: approving ? '✅ Aprovação de pedidos' : '⛔ Recusa de pedidos',
    description: 'O moderador <@' + interaction.user.id + '> executou uma operação individual em ' +
      pending.requests.length + ' pedido(s). Sucesso: ' + result.succeeded +
      '; falhas: ' + result.failed.length + '; não tentados: ' + result.notAttempted + '.',
    moderatorId: interaction.user.id,
    reason: approving
      ? 'Aprovação individual em lote de pedidos de entrada'
      : 'Recusa individual em lote de pedidos de entrada',
    color: approving ? 0x57F287 : 0xED4245,
  }).catch(error => {
    console.error('[JoinRequests] Não foi possível guardar o registo da operação em lote:', error);
  });

  return summary;
}

module.exports = { executeBulkJoinRequestAction };