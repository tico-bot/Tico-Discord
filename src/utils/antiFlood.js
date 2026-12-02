'use strict';

function recordMessage(recentMessages, key, now, windowMs, limit) {
  if (!(recentMessages instanceof Map)) throw new TypeError('recentMessages deve ser um Map.');
  if (typeof key !== 'string' || !key) throw new TypeError('A chave do membro é obrigatória.');
  if (!Number.isFinite(now) || !Number.isFinite(windowMs) || windowMs <= 0) {
    throw new TypeError('O instante e a janela precisam de ser números válidos.');
  }

  const safeLimit = Number.isInteger(limit) ? Math.max(1, limit) : 1;
  const timestamps = (recentMessages.get(key) || [])
    .filter(timestamp => Number.isFinite(timestamp) && timestamp <= now && now - timestamp <= windowMs);
  timestamps.push(now);

  const triggered = timestamps.length > safeLimit;
  if (triggered) recentMessages.delete(key);
  else recentMessages.set(key, timestamps);

  return { triggered, count: timestamps.length };
}

function cleanupTrackers(recentMessages, floodCooldowns, now, retentionMs = 60_000) {
  if (!(recentMessages instanceof Map) || !(floodCooldowns instanceof Map)) {
    throw new TypeError('Os controladores do Anti-Flood precisam de ser Maps.');
  }
  if (!Number.isFinite(now) || !Number.isFinite(retentionMs) || retentionMs < 0) {
    throw new TypeError('O instante e a retenção precisam de ser números válidos.');
  }

  for (const [key, timestamps] of recentMessages) {
    const lastMessageAt = Array.isArray(timestamps) ? timestamps.at(-1) : null;
    if (!Number.isFinite(lastMessageAt) || now - lastMessageAt > retentionMs) recentMessages.delete(key);
  }
  for (const [key, until] of floodCooldowns) {
    if (!Number.isFinite(until) || until <= now) floodCooldowns.delete(key);
  }
}

module.exports = { recordMessage, cleanupTrackers };
