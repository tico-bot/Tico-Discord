'use strict';

const LINK_PATTERN = /(?:https?:\/\/|www\.)[^\s<>()]+|\b(?:discord\.gg|discord(?:app)?\.com\/invite)\/[^\s<>()]+|(?<![\w@.-])(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}(?::\d{1,5})?(?:\/[^\s<>()]*)?/gi;
const TRAILING_PUNCTUATION = /[.,!?;:]+$/;
const FILE_EXTENSIONS = new Set([
  '7z', 'avi', 'bat', 'c', 'cfg', 'cmd', 'cpp', 'css', 'csv', 'doc', 'docx',
  'dll', 'exe', 'gif', 'gz', 'h', 'html', 'ini', 'java', 'jpeg', 'jpg', 'js',
  'json', 'log', 'md', 'mkv', 'mp3', 'mp4', 'pdf', 'png', 'ppt', 'pptx',
  'ps1', 'py', 'rar', 'sh', 'sql', 'svg', 'tar', 'txt', 'wav', 'webp', 'xls',
  'xlsx', 'xml',
]);

function normaliseDomain(input) {
  if (typeof input !== 'string' || !input.trim()) return null;
  let candidate = input.trim().toLowerCase();
  if (!candidate.includes('://')) candidate = 'https://' + candidate;

  try {
    const url = new URL(candidate);
    if (!['http:', 'https:'].includes(url.protocol)) return null;
    const hostname = url.hostname.toLowerCase().replace(/^www\./, '').replace(/\.$/, '');
    if (!hostname || !hostname.includes('.') || hostname.length > 253) return null;
    if (!hostname.split('.').every(label =>
      label.length >= 1 && label.length <= 63 && /^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/.test(label)
    )) return null;
    return hostname;
  } catch {
    return null;
  }
}

function extractLinks(text) {
  if (typeof text !== 'string' || !text) return [];
  const found = [];
  for (const match of text.matchAll(LINK_PATTERN)) {
    const raw = match[0].replace(TRAILING_PUNCTUATION, '');
    const isExplicitUrl = /^(?:https?:\/\/|www\.)/i.test(raw)
      || /^(?:discord\.gg|discord(?:app)?\.com\/invite)\//i.test(raw);
    const domain = normaliseDomain(raw);
    if (!domain) continue;

    // Evita tratar nomes de ficheiros (ex.: documento.pdf) como endereços.
    if (!isExplicitUrl && FILE_EXTENSIONS.has(domain.split('.').at(-1))) continue;
    found.push({ raw, domain });
  }
  return found;
}

function isDomainAllowed(domain, allowlist = []) {
  const host = normaliseDomain(domain);
  if (!host) return false;
  return (Array.isArray(allowlist) ? allowlist : []).some(entry => {
    const allowed = normaliseDomain(entry);
    return allowed && (host === allowed || host.endsWith('.' + allowed));
  });
}

function findBlockedLinks(text, allowlist = []) {
  return extractLinks(text).filter(link => !isDomainAllowed(link.domain, allowlist));
}

module.exports = { normaliseDomain, extractLinks, isDomainAllowed, findBlockedLinks };
