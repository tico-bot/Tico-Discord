'use strict';

const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');

const CATEGORY_LABELS = {
  general: 'Informações e ajuda',
  moderation: 'Administração e moderação',
};

function splitLines(lines, maxLength = 1000) {
  const chunks = [];
  let current = '';
  for (const line of lines) {
    if (current && current.length + line.length + 1 > maxLength) {
      chunks.push(current);
      current = '';
    }
    current += (current ? '\n' : '') + line;
  }
  if (current) chunks.push(current);
  return chunks;
}

module.exports = {
  data: new SlashCommandBuilder()
    .setName('comandos')
    .setDescription('Lista todos os comandos actualmente carregados pelo Tico.'),
  async execute(interaction) {
    const grouped = new Map();
    for (const command of interaction.client.commands.values()) {
      const category = command.category || 'general';
      if (!grouped.has(category)) grouped.set(category, []);
      grouped.get(category).push(command);
    }

    const embed = new EmbedBuilder()
      .setColor(0x5865F2)
      .setTitle('📚 Catálogo de comandos — Tico')
      .setDescription('Lista gerada directamente a partir dos comandos activos. Usa os nomes abaixo com /.');

    for (const [category, commands] of grouped) {
      const lines = commands
        .sort((a, b) => a.data.name.localeCompare(b.data.name, 'pt-BR'))
        .map(command => '**/' + command.data.name + '** — ' + command.data.description);
      const chunks = splitLines(lines);
      chunks.forEach((chunk, index) => {
        embed.addFields({
          name: chunks.length > 1
            ? (CATEGORY_LABELS[category] || category) + ' (' + (index + 1) + '/' + chunks.length + ')'
            : (CATEGORY_LABELS[category] || category),
          value: chunk,
        });
      });
    }

    embed.setFooter({ text: interaction.client.commands.size + ' comandos carregados • /ajuda também está disponível' });
    await interaction.reply({ embeds: [embed], ephemeral: true });
  },
};
