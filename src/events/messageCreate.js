'use strict';

const { PermissionFlagsBits } = require('discord.js');
const store = require('../services/store');
const { logModeration } = require('../utils/moderation');
const { findBlockedLinks } = require('../utils/links');
const { recordMessage, cleanupTrackers } = require('../utils/antiFlood');

const recentMessages = new Map();
const floodCooldowns = new Map();
let lastCleanupAt = 0;
const FLOOD_TIMEOUT_MS = 5 * 60 * 1000;
const TRACKER_CLEANUP_MS = 60_000;

module.exports = {
  name: 'messageCreate',
  async execute(message) {
    if (!message.guild || message.author.bot || message.webhookId) return;

    const member = message.member || await message.guild.members.fetch(message.author.id).catch(() => null);
    if (!member) return;

    const settings = await store.getGuildSettings(message.guild.id);
    const channelPermissions = member.permissionsIn(message.channel);
    const isModerator = channelPermissions.has(PermissionFlagsBits.ManageMessages)
      || channelPermissions.has(PermissionFlagsBits.Administrator);

    if (settings.antiLink && !isModerator) {
      const blockedLinks = findBlockedLinks(message.content || '', settings.allowedDomains);
      if (blockedLinks.length) {
        const deleted = await message.delete().then(() => true).catch(() => false);
        await logModeration(message.guild, {
          title: deleted ? 'Anti-link: mensagem removida' : 'Anti-link: falha ao remover mensagem',
          description: deleted
            ? 'Uma mensagem com link fora da lista de permissões foi removida automaticamente.'
            : 'Foi detectado um link não autorizado, mas o Tico não conseguiu remover a mensagem. Verifica a permissão Gerir Mensagens.',
          targetId: message.author.id,
          reason: `Domínio(s): ${blockedLinks.map(link => link.domain).join(', ').slice(0, 300)}`,
          color: deleted ? 0xFEE75C : 0xED4245,
        });
        return;
      }
    }

    if (!settings.antiFlood.enabled || isModerator) return;

    const key = `${message.guild.id}:${message.author.id}`;
    const now = Date.now();

    if (now - lastCleanupAt > TRACKER_CLEANUP_MS) {
      lastCleanupAt = now;
      cleanupTrackers(recentMessages, floodCooldowns, now, TRACKER_CLEANUP_MS);
    }

    const cooldownUntil = floodCooldowns.get(key) || 0;
    if (cooldownUntil > now) {
      await message.delete().catch(() => null);
      return;
    }

    const windowMs = Math.max(2, Number(settings.antiFlood.windowSeconds) || 10) * 1000;
    const limit = Math.max(2, Math.min(20, Number(settings.antiFlood.limit) || 5));
    const decision = recordMessage(recentMessages, key, now, windowMs, limit);
    if (!decision.triggered) return;

    const deleted = await message.delete().then(() => true).catch(() => false);
    const timedOut = member.moderatable
      ? await member.timeout(FLOOD_TIMEOUT_MS, 'Anti-flood: excesso de mensagens').then(() => true).catch(() => false)
      : false;
    floodCooldowns.set(key, now + (timedOut ? FLOOD_TIMEOUT_MS : 60_000));

    await logModeration(message.guild, {
      title: 'Anti-flood: acção automática',
      description: `O membro ultrapassou o limite de ${limit} mensagens em ${Math.round(windowMs / 1000)} segundos (${decision.count} mensagens observadas). ${deleted ? 'A mensagem excedente foi removida.' : 'A remoção da mensagem falhou.'} ${timedOut ? 'Timeout de 5 minutos aplicado.' : 'O timeout não foi aplicado; a contenção local dura 1 minuto.'}`,
      targetId: message.author.id,
      reason: 'Anti-flood',
      color: 0xED4245,
    });
  },
};
