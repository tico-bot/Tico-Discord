'use strict';

const { SlashCommandBuilder } = require('discord.js');
const store = require('../../services/store');
const { logModeration, replyEphemeral } = require('../../utils/moderation');

const REPORT_COOLDOWN_MS = 30_000;
const reportCooldowns = new Map();

module.exports = {
  data: new SlashCommandBuilder()
    .setName('reportar')
    .setDescription('Envia uma denúncia privada à equipa de moderação.')
    .addUserOption(o => o.setName('membro').setDescription('Membro denunciado.').setRequired(true))
    .addStringOption(o => o.setName('motivo').setDescription('Explique o que aconteceu.').setMinLength(3).setMaxLength(800).setRequired(true)),
  async execute(interaction) {
    const user = interaction.options.getUser('membro');
    const reason = interaction.options.getString('motivo').trim();
    if (reason.length < 3) throw new Error('Explica o motivo da denúncia com pelo menos 3 caracteres.');
    if (user.id === interaction.user.id) throw new Error('Não podes denunciar a ti próprio.');
    if (user.id === interaction.client.user.id) throw new Error('Não podes denunciar o Tico.');

    const target = await interaction.guild.members.fetch(user.id).catch(() => null);
    if (!target) throw new Error('Só podes denunciar membros que estejam neste servidor.');

    const now = Date.now();
    for (const [key, until] of reportCooldowns) {
      if (until <= now) reportCooldowns.delete(key);
    }
    const cooldownKey = `${interaction.guildId}:${interaction.user.id}`;
    const cooldownUntil = reportCooldowns.get(cooldownKey) || 0;
    if (cooldownUntil > now) {
      const seconds = Math.ceil((cooldownUntil - now) / 1000);
      return replyEphemeral(interaction, `🐾 Já recebemos uma denúncia tua há pouco. Tenta novamente dentro de ${seconds} segundo(s).`);
    }

    await logModeration(interaction.guild, {
      title: '🚨 Nova denúncia',
      description: `Uma denúncia foi enviada por <@${interaction.user.id}>.`,
      targetId: user.id,
      moderatorId: interaction.user.id,
      actorLabel: 'Denunciante',
      reason,
      color: 0xED4245,
    }, { requireDelivery: true });

    reportCooldowns.set(cooldownKey, now + REPORT_COOLDOWN_MS);
    return replyEphemeral(interaction, '✅ A tua denúncia foi encaminhada para a equipa de moderação.');
  },
};
