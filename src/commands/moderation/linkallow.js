'use strict';

const { SlashCommandBuilder, EmbedBuilder, PermissionFlagsBits } = require('discord.js');
const store = require('../../services/store');
const { normaliseDomain } = require('../../utils/links');
const { canModerate, replyEphemeral, logModeration } = require('../../utils/moderation');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('linkallow')
    .setDescription('Gere a lista de domínios permitidos pelo anti-link.')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
    .addSubcommand(sub => sub.setName('adicionar').setDescription('Permite um domínio.')
      .addStringOption(o => o.setName('dominio').setDescription('Ex.: example.com').setRequired(true).setMaxLength(253)))
    .addSubcommand(sub => sub.setName('remover').setDescription('Remove um domínio permitido.')
      .addStringOption(o => o.setName('dominio').setDescription('Domínio a remover.').setRequired(true).setMaxLength(253)))
    .addSubcommand(sub => sub.setName('listar').setDescription('Mostra a lista de domínios permitidos.')),
  async execute(interaction) {
    if (!canModerate(interaction, PermissionFlagsBits.ManageGuild)) return replyEphemeral(interaction, 'Não tens permissão para gerir o servidor.');
    const action = interaction.options.getSubcommand();
    const settings = await store.getGuildSettings(interaction.guildId);
    const allowed = [...new Set(settings.allowedDomains.map(normaliseDomain).filter(Boolean))];

    if (action === 'listar') {
      const embed = new EmbedBuilder()
        .setColor(0x5865F2)
        .setTitle('🔗 Domínios permitidos')
        .setDescription(allowed.length ? allowed.map(domain => `• ${domain}`).join('\n') : 'A lista está vazia. Todos os links serão bloqueados quando o anti-link estiver activo.')
        .setFooter({ text: `${allowed.length} domínio(s) • Subdomínios também são permitidos` });
      return interaction.reply({ embeds: [embed], ephemeral: true });
    }

    const rawDomain = interaction.options.getString('dominio');
    const domain = normaliseDomain(rawDomain);
    if (!domain) throw new Error('Domínio inválido. Usa apenas um domínio, como example.com.');

    if (action === 'adicionar') {
      if (allowed.includes(domain)) return replyEphemeral(interaction, `ℹ️ ${domain} já está permitido.`);
      if (allowed.length >= 100) throw new Error('A lista atingiu o limite de 100 domínios permitidos.');
      allowed.push(domain);
    } else {
      if (!allowed.includes(domain)) return replyEphemeral(interaction, `ℹ️ ${domain} não está na lista.`);
      allowed.splice(allowed.indexOf(domain), 1);
    }

    await store.updateGuildSettings(interaction.guildId, { allowedDomains: allowed });
    await logModeration(interaction.guild, {
      title: action === 'adicionar' ? '🔗 Domínio autorizado' : '🔗 Domínio removido da lista',
      description: `${domain} foi ${action === 'adicionar' ? 'adicionado à' : 'removido da'} lista de permissões do anti-link.`,
      moderatorId: interaction.user.id,
      reason: 'Actualização da lista de domínios permitidos',
      color: 0x5865F2,
    });
    return replyEphemeral(interaction, `✅ ${domain} foi ${action === 'adicionar' ? 'adicionado à' : 'removido da'} lista de domínios permitidos.`);
  },
};
