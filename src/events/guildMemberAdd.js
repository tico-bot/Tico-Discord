'use strict';

const { EmbedBuilder } = require('discord.js');
const store = require('../services/store');

module.exports = {
  name: 'guildMemberAdd',
  async execute(member) {
    const settings = await store.getGuildSettings(member.guild.id);
    const welcome = settings.welcome;
    if (!welcome?.channelId) return;

    const channel = await member.guild.channels.fetch(welcome.channelId).catch(() => null);
    if (!channel || !channel.isTextBased() || typeof channel.send !== 'function') return;

    const displayName = member.displayName || member.user.globalName || member.user.username;
    const message = String(welcome.message || 'Bem-vindo(a), {user}, ao servidor **{server}**!')
      .replaceAll('{user}', displayName)
      .replaceAll('{server}', member.guild.name)
      .replaceAll('{memberCount}', String(member.guild.memberCount));

    const embed = new EmbedBuilder()
      .setColor(0x5865F2)
      .setAuthor({ name: 'Novo membro!' })
      .setTitle(displayName)
      .setDescription(message)
      .setThumbnail(member.displayAvatarURL({ extension: 'png', size: 512 }))
      .addFields({
        name: `Você é o membro #${member.guild.memberCount}`,
        value: member.guild.name,
        inline: false,
      })
      .setFooter({
        text: member.guild.name,
        ...(member.guild.iconURL() ? { iconURL: member.guild.iconURL() } : {}),
      })
      .setTimestamp();

    await channel.send({
      content: `<@${member.id}>`,
      embeds: [embed],
      allowedMentions: { users: [member.id], parse: [] },
    }).catch(error => {
      console.error('[Welcome] Não foi possível enviar boas-vindas:', error.message);
    });
  },
};
