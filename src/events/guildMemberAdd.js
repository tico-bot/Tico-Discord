'use strict';

const store = require('../services/store');

module.exports = {
  name: 'guildMemberAdd',
  async execute(member) {
    const settings = await store.getGuildSettings(member.guild.id);
    const welcome = settings.welcome;
    if (!welcome?.channelId) return;

    const channel = await member.guild.channels.fetch(welcome.channelId).catch(() => null);
    if (!channel || !channel.isTextBased() || typeof channel.send !== 'function') return;

    const content = String(welcome.message || 'Bem-vindo(a), {user}, ao servidor **{server}**!')
      .replaceAll('{user}', `<@${member.id}>`)
      .replaceAll('{server}', member.guild.name)
      .replaceAll('{memberCount}', String(member.guild.memberCount));

    await channel.send({ content, allowedMentions: { users: [member.id], parse: [] } }).catch(error => {
      console.error('[Welcome] Não foi possível enviar boas-vindas:', error.message);
    });
  },
};
