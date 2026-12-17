'use strict';

const { SlashCommandBuilder, PermissionFlagsBits, MessageFlags } = require('discord.js');
const { canModerate, replyEphemeral } = require('../../utils/moderation');
const {
  validateJoinRequestId,
  listPendingJoinRequests,
  getJoinRequestErrorMessage,
} = require('../../utils/joinRequests');

const MESSAGE_LIMIT = 1800;

function getApplicantName(request) {
  const name = request.user?.global_name
    || request.user?.username
    || (request.user_id ? 'ID do utilizador: ' + request.user_id : null);
  return typeof name === 'string'
    ? name.replace(/[\r\n]+/g, ' ').slice(0, 80)
    : null;
}

function buildPages(requests, total) {
  const header = '📨 **Pedidos de entrada pendentes — ' + requests.length + ' encontrado(s)**';
  const pages = [];
  let current = header;

  for (const [index, request] of requests.entries()) {
    const requestId = request.id || request.join_request_id;
    const applicant = getApplicantName(request);
    const line = (index + 1) + '. [' + requestId + ']' + (applicant ? ' — ' + applicant : '');

    if (current.length + line.length + 1 > MESSAGE_LIMIT) {
      pages.push(current);
      current = '📨 **Pedidos pendentes — continuação**';
    }
    current += '\n' + line;
  }

  if (total > requests.length || requests.length === 100) {
    const lastRequest = requests.at(-1);
    const lastId = lastRequest?.id || lastRequest?.join_request_id;
    if (lastId) {
      current += '\n\nHá mais resultados ou o limite de 100 foi atingido. Para continuar: /pedidos depois:' + lastId;
    }
  }

  pages.push(current);
  return pages;
}

module.exports = {
  data: new SlashCommandBuilder()
    .setName('pedidos')
    .setDescription('Lista os pedidos pendentes para entrar neste servidor.')
    .setDefaultMemberPermissions(PermissionFlagsBits.KickMembers)
    .addStringOption(option => option
      .setName('depois')
      .setDescription('ID do último pedido da página anterior (opcional).')
      .setMinLength(17)
      .setMaxLength(20)),
  async execute(interaction) {
    if (!canModerate(interaction, PermissionFlagsBits.KickMembers)) {
      return replyEphemeral(interaction, 'Não tens permissão para consultar pedidos de entrada.');
    }

    await interaction.deferReply({ flags: MessageFlags.Ephemeral });

    const afterValue = interaction.options.getString('depois');
    const after = afterValue ? validateJoinRequestId(afterValue) : undefined;

    let result;
    try {
      result = await listPendingJoinRequests(interaction.guild, { after, limit: 100 });
    } catch (error) {
      if (error instanceof TypeError) throw error;
      console.error('[JoinRequests] Não foi possível listar pedidos:', error);
      return replyEphemeral(interaction, '❌ ' + getJoinRequestErrorMessage(error));
    }

    if (!result.requests.length) {
      return replyEphemeral(
        interaction,
        after
          ? 'Não encontrei mais pedidos pendentes depois desse ID.'
          : 'Não existem pedidos de entrada pendentes neste servidor.',
      );
    }

    const pages = buildPages(result.requests, result.total);
    await interaction.editReply({
      content: pages[0],
      allowedMentions: { parse: [] },
    });

    for (const page of pages.slice(1)) {
      await interaction.followUp({
        content: page,
        flags: MessageFlags.Ephemeral,
        allowedMentions: { parse: [] },
      });
    }
  },
};

module.exports.buildPages = buildPages;