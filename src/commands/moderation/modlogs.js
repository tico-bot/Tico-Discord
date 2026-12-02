'use strict';

const { SlashCommandBuilder, EmbedBuilder, PermissionFlagsBits } = require('discord.js');
const store = require('../../services/store');
const { canModerate, replyEphemeral } = require('../../utils/moderation');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('modlogs')
    .setDescription('Consulta os registos recentes de moderação deste servidor.')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages)
    .addIntegerOption(o => o.setName('quantidade').setDescription('Registos a consultar (1–15).').setMinValue(1).setMaxValue(15)),
  async execute(interaction) {
    if (!canModerate(interaction, PermissionFlagsBits.ManageMessages)) return replyEphemeral(interaction, 'Não tens permissão para consultar os registos.');
    const limit = interaction.options.getInteger('quantidade') || 10;
    const entries = await store.getModLogs(interaction.guildId, limit);
    const description = entries.length
      ? entries.map((entry, index) => {
          const timestamp = Date.parse(entry.createdAt || '');
          const timeLabel = Number.isFinite(timestamp)
            ? `<t:${Math.floor(timestamp / 1000)}:R>`
            : 'Data indisponível';
          const target = entry.targetId ? ` · Membro: <@${entry.targetId}>` : '';
          const actor = entry.moderatorId ? ` · Autor: <@${entry.moderatorId}>` : '';
          const title = String(entry.title || 'Acção').slice(0, 180);
          const details = String(entry.reason || entry.description || 'Sem detalhes').slice(0, 220);
          return `**${index + 1}. ${title}**${target}${actor}\n${timeLabel} — ${details}`;
        }).join('\n\n')
      : 'Ainda não existem registos neste servidor.';
    const embed = new EmbedBuilder()
      .setColor(0x5865F2)
      .setTitle('📋 Registos de moderação')
      .setDescription(description.slice(0, 4000))
      .setFooter({ text: `A mostrar ${entries.length} de até 200 registos guardados` });
    await interaction.reply({ embeds: [embed], ephemeral: true, allowedMentions: { parse: [] } });
  },
};
