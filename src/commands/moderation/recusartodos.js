'use strict';

const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const { executeBulkJoinRequestAction } = require('../../utils/joinRequestBulk');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('recusartodos')
    .setDescription('Recusa todos os pedidos de entrada pendentes.')
    .setDefaultMemberPermissions(PermissionFlagsBits.KickMembers),
  async execute(interaction) {
    return executeBulkJoinRequestAction(interaction, 'REJECTED');
  },
};