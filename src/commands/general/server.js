'use strict';

const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('server')
    .setDescription('Exibe informações deste servidor.'),
  async execute(interaction) {
    const guild = interaction.guild;
    if (!guild) throw new Error('Este comando só pode ser utilizado dentro de um servidor.');

    const owner = await guild.fetchOwner().catch(() => null);
    const embed = new EmbedBuilder()
      .setColor(0x5865F2)
      .setTitle(guild.name);

    const icon = guild.iconURL({ size: 256 });
    if (icon) embed.setThumbnail(icon);

    embed.addFields(
      { name: 'Proprietário', value: owner ? owner.user.tag : 'Desconhecido', inline: true },
      { name: 'Membros', value: String(guild.memberCount), inline: true },
      { name: 'Canais', value: String(guild.channels.cache.size), inline: true },
      { name: 'Criado em', value: `<t:${Math.floor(guild.createdTimestamp / 1000)}:D>`, inline: true },
    ).setFooter({ text: `ID: ${guild.id}` });

    await interaction.reply({ embeds: [embed] });
  },
};
