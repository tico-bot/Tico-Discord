'use strict';
const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
module.exports = {
  data: new SlashCommandBuilder().setName('ajuda').setDescription('Mostra um resumo dos recursos administrativos do Tico.'),
  async execute(interaction) {
    const embed = new EmbedBuilder()
      .setColor(0x5865F2)
      .setTitle('🐾 Tico — Administração do servidor')
      .setDescription('Ferramentas de moderação, segurança, gestão de canais, denúncias e registos. A lista completa e actualizada está em /comandos.')
      .addFields(
        { name: 'Moderação', value: '/ban · /unban · /kick · /timeout · /untimeout\n/warn · /warnings · /clearwarns · /nick · /role' },
        { name: 'Canais e mensagens', value: '/purge · /purgeuser · /lock · /unlock · /slowmode' },
        { name: 'Segurança', value: '/antilink · /linkallow · /antiflood' },
        { name: 'Registos e configuração', value: '/reportar · /modlogs · /setlogchannel · /boasvindas · /config' },
        { name: 'Informações', value: '/ping · /server · /user · /ajuda · /comandos' },
      )
      .setFooter({ text: 'Tico Discord • Ferramentas de administração' });
    await interaction.reply({ embeds: [embed], ephemeral: true });
  },
};
