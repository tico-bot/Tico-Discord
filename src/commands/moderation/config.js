'use strict';
const { SlashCommandBuilder, EmbedBuilder, PermissionFlagsBits } = require('discord.js');
const store = require('../../services/store');
const { canModerate, replyEphemeral } = require('../../utils/moderation');
module.exports = {
  data: new SlashCommandBuilder()
    .setName('config')
    .setDescription('Mostra as configurações administrativas do Tico neste servidor.')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild),
  async execute(interaction) {
    if (!canModerate(interaction, PermissionFlagsBits.ManageGuild)) return replyEphemeral(interaction, 'Não tens permissão para consultar a configuração administrativa.');
    const settings = await store.getGuildSettings(interaction.guildId);
    const welcome = settings.welcome?.channelId ? `<#${settings.welcome.channelId}>` : 'Desactivadas';
    const logs = settings.logChannelId ? `<#${settings.logChannelId}>` : 'Não configurado';
    const locks = Object.entries(settings.channelLocks || {}).filter(([, value]) => value !== null).length;
    const embed = new EmbedBuilder()
      .setColor(0x5865F2)
      .setTitle(`Configuração — ${interaction.guild.name}`)
      .addFields(
        { name: 'Anti-link', value: (settings.antiLink ? '✅ Activo' : '❌ Inactivo') + `\nDomínios permitidos: ${settings.allowedDomains.length}`, inline: true },
        { name: 'Anti-flood', value: settings.antiFlood.enabled ? `✅ ${settings.antiFlood.limit} mensagens / ${settings.antiFlood.windowSeconds}s` : '❌ Inactivo', inline: true },
        { name: 'Boas-vindas', value: welcome, inline: true },
        { name: 'Canal de registos', value: logs, inline: true },
        { name: 'Canais bloqueados pelo Tico', value: String(locks), inline: true },
      )
      .setFooter({ text: 'As configurações são independentes em cada servidor.' });
    await interaction.reply({ embeds: [embed], ephemeral: true });
  },
};
