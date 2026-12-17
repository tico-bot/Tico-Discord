'use strict';

const {
  EmbedBuilder,
  PermissionFlagsBits,
  ChannelType,
  MessageFlags,
} = require('discord.js');
const store = require('../services/store');

function isGuildOwner(interaction) {
  return interaction.guild?.ownerId === interaction.user.id;
}

function canModerate(interaction, permission) {
  return isGuildOwner(interaction) || Boolean(interaction.memberPermissions?.has(permission));
}

function buildAuditReason(reason, moderator) {
  const actor = moderator?.tag || String(moderator || 'Moderador desconhecido');
  const detail = String(reason || 'Sem motivo informado.').replace(/[\r\n]+/g, ' ').slice(0, 420);
  return (detail + ' | Moderador: ' + actor).slice(0, 512);
}

async function fetchTargetMember(interaction, user, { allowSelf = false, allowBots = true } = {}) {
  const target = await interaction.guild.members.fetch(user.id).catch(() => null);
  if (!target) throw new Error('Não consegui encontrar esse membro no servidor.');
  if (!allowSelf && target.id === interaction.user.id) throw new Error('Não podes aplicar esta acção a ti próprio.');
  if (target.id === interaction.guild.ownerId) throw new Error('Não é possível moderar o proprietário do servidor.');
  if (!allowBots && target.user.bot) throw new Error('Este comando não aceita contas de bots.');
  if (target.id === interaction.client.user.id) throw new Error('Não podes aplicar esta acção ao próprio Tico.');

  const executor = await interaction.guild.members.fetch(interaction.user.id).catch(() => null);
  if (!isGuildOwner(interaction) && !executor) {
    throw new Error('Não consegui confirmar a tua hierarquia de cargos. Tenta novamente.');
  }
  if (!isGuildOwner(interaction) && target.roles.highest.comparePositionTo(executor.roles.highest) >= 0) {
    throw new Error('O cargo desse membro é igual ou superior ao teu.');
  }
  return target;
}

function buildLogEmbed({ title, description, color = 0x5865F2, fields = [] }) {
  return new EmbedBuilder()
    .setColor(color)
    .setTitle(title)
    .setDescription(description)
    .addFields(fields)
    .setTimestamp();
}

async function logModeration(guild, record, { requireDelivery = false } = {}) {
  let entry = null;
  try {
    entry = await store.addModLog(guild.id, record);
  } catch (error) {
    console.error('[ModLog] Não foi possível guardar o registo no MongoDB:', error.message);
    if (requireDelivery) {
      throw new Error('Não foi possível guardar a denúncia. Verifica a ligação à base de dados e tenta novamente.');
    }
  }

  let settings;
  try {
    settings = await store.getGuildSettings(guild.id);
  } catch (error) {
    console.error('[ModLog] Não foi possível consultar as configurações no MongoDB:', error.message);
    if (requireDelivery) {
      throw new Error('Não foi possível consultar o canal de denúncias. Verifica a ligação à base de dados.');
    }
    return entry;
  }

  const failDelivery = message => {
    if (requireDelivery) throw new Error(message);
    return entry;
  };

  if (!settings.logChannelId) return failDelivery('A equipa ainda não configurou o canal de registos.');
  const channel = await guild.channels.fetch(settings.logChannelId).catch(() => null);
  if (!isTextChannel(channel)) return failDelivery('O canal de registos não está disponível ou não é um canal de texto.');

  const botMember = guild.members.me || await guild.members.fetch(guild.client.user.id).catch(() => null);
  const permissions = botMember ? channel.permissionsFor(botMember) : null;
  if (!permissions?.has([
    PermissionFlagsBits.ViewChannel,
    PermissionFlagsBits.SendMessages,
    PermissionFlagsBits.EmbedLinks,
  ])) {
    console.error('[ModLog] O Tico não tem permissões suficientes no canal de registos.');
    return failDelivery('O Tico precisa de Ver Canal, Enviar Mensagens e Incorporar Links no canal de registos.');
  }

  const embed = buildLogEmbed({
    title: record.title || 'Acção de moderação',
    description: record.description || 'Uma acção de moderação foi registada.',
    color: record.color || 0x5865F2,
    fields: [
      ...(record.targetId ? [{ name: 'Membro', value: '<@' + record.targetId + '> (' + record.targetId + ')', inline: true }] : []),
      ...(record.moderatorId ? [{ name: record.actorLabel || 'Moderador', value: '<@' + record.moderatorId + '>', inline: true }] : []),
      ...(record.reason ? [{ name: 'Motivo', value: String(record.reason).slice(0, 1024) }] : []),
    ],
  });
  const delivered = await channel.send({ embeds: [embed], allowedMentions: { parse: [] } }).then(() => true).catch(error => {
    console.error('[ModLog] Não foi possível enviar para o canal de logs:', error.message);
    return false;
  });
  if (!delivered && requireDelivery) throw new Error('Não foi possível entregar a denúncia à equipa. A mensagem foi preservada na base de dados.');
  return entry;
}

async function replyEphemeral(interaction, content) {
  const payload = {
    content,
    allowedMentions: { parse: [] },
  };

  if (interaction.deferred) return interaction.editReply(payload);
  if (interaction.replied) {
    return interaction.followUp({ ...payload, flags: MessageFlags.Ephemeral });
  }
  return interaction.reply({ ...payload, flags: MessageFlags.Ephemeral });
}

function isTextChannel(channel) {
  return channel && [ChannelType.GuildText, ChannelType.GuildAnnouncement].includes(channel.type);
}

module.exports = {
  PermissionFlagsBits,
  canModerate,
  buildAuditReason,
  fetchTargetMember,
  buildLogEmbed,
  logModeration,
  replyEphemeral,
  isTextChannel,
};